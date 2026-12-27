use crate::erreurs::{Erreur, Resultat};
use crate::images::{self, Format};
use image::{RgbaImage, imageops};
use roxmltree::{Document, Node};
use serde::{Deserialize, Serialize};
use std::fmt::Write as _;
use std::io::{Cursor, Read, Seek, Write};
use zip::write::SimpleFileOptions;
use zip::{CompressionMethod, ZipArchive, ZipWriter};

const TYPE: &str = "image/openraster";
const PILE_MAX: u64 = 4 << 20;
const CALQUE_MAX: u64 = 512 << 20;
const DECALAGE_MAX: f64 = 100_000.0;

// [ORA-01]
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Calque {
    pub nom: String,
    pub x: i32,
    pub y: i32,
    pub opacite: u8,
    pub visible: bool,
    pub mode: String,
    #[serde(default, skip_serializing)]
    pub actif: bool,
    #[serde(skip)]
    source: String,
}

#[derive(Debug, Serialize)]
pub struct Pile {
    pub l: u32,
    pub h: u32,
    pub actif: usize,
    pub calques: Vec<Calque>,
    pub avis: Vec<&'static str>,
}

// [ORA-02]
const MODES: [(&str, &str); 17] = [
    ("source-over", "svg:src-over"),
    ("multiply", "svg:multiply"),
    ("screen", "svg:screen"),
    ("overlay", "svg:overlay"),
    ("darken", "svg:darken"),
    ("lighten", "svg:lighten"),
    ("color-dodge", "svg:color-dodge"),
    ("color-burn", "svg:color-burn"),
    ("hard-light", "svg:hard-light"),
    ("soft-light", "svg:soft-light"),
    ("lighter", "svg:plus"),
    ("difference", "svg:difference"),
    ("exclusion", "krita:exclusion"),
    ("hue", "svg:hue"),
    ("saturation", "svg:saturation"),
    ("color", "svg:color"),
    ("luminosity", "svg:luminosity"),
];

fn mode(operation: &str) -> Option<&'static str> {
    let court = |o: &str| o.split_once(':').map_or(o, |(_, n)| n).to_owned();
    let cherche = court(operation);
    MODES
        .iter()
        .find(|(_, o)| court(o) == cherche)
        .map(|(m, _)| *m)
}

// [ORA-03]
pub fn reconnaitre(fichier: &mut (impl Read + Seek)) -> Resultat<bool> {
    let mut debut = Vec::new();
    fichier.by_ref().take(4).read_to_end(&mut debut)?;
    fichier.rewind()?;
    Ok(debut == b"PK\x03\x04")
}

fn extraire<R: Read + Seek>(zip: &mut ZipArchive<R>, nom: &str, max: u64) -> Resultat<Vec<u8>> {
    let mut octets = Vec::new();
    let entree = zip.by_name(nom).map_err(|_| Erreur::Illisible)?;
    entree
        .take(max + 1)
        .read_to_end(&mut octets)
        .map_err(|_| Erreur::Illisible)?;
    if octets.len() as u64 > max {
        return Err(Erreur::Illisible);
    }
    Ok(octets)
}

fn nombre(n: &Node, nom: &str, defaut: f64) -> f64 {
    n.attribute(nom)
        .and_then(|v| v.trim().parse::<f64>().ok())
        .filter(|v| v.is_finite())
        .unwrap_or(defaut)
}

// [ORA-04]
pub fn pile<R: Read + Seek>(fichier: R) -> Resultat<Pile> {
    let mut zip = ZipArchive::new(fichier).map_err(|_| Erreur::Illisible)?;
    analyser(&extraire(&mut zip, "stack.xml", PILE_MAX)?)
}

fn analyser(xml: &[u8]) -> Resultat<Pile> {
    let texte = std::str::from_utf8(xml).map_err(|_| Erreur::Illisible)?;
    let arbre = Document::parse(texte).map_err(|_| Erreur::Illisible)?;
    let racine = arbre.root_element();
    if !racine.has_tag_name("image") {
        return Err(Erreur::Illisible);
    }
    let (l, h) = (
        nombre(&racine, "w", 0.0) as u32,
        nombre(&racine, "h", 0.0) as u32,
    );
    images::verifier(l, h)?;
    let (mut calques, mut groupes, mut inconnus) = (Vec::new(), false, false);
    for n in arbre.descendants().filter(|n| n.has_tag_name("layer")) {
        let source = n.attribute("src").ok_or(Erreur::Illisible)?;
        let (mut opacite, mut visible) = (1.0, true);
        for a in n.ancestors().filter(Node::is_element) {
            opacite *= nombre(&a, "opacity", 1.0).clamp(0.0, 1.0);
            visible &= a.attribute("visibility") != Some("hidden");
        }
        groupes |= n.ancestors().filter(|a| a.has_tag_name("stack")).count() > 1;
        let connu = mode(n.attribute("composite-op").unwrap_or("svg:src-over"));
        inconnus |= connu.is_none();
        let place = |nom| nombre(&n, nom, 0.0).clamp(-DECALAGE_MAX, DECALAGE_MAX) as i32;
        calques.push(Calque {
            nom: n.attribute("name").unwrap_or("Calque").into(),
            x: place("x"),
            y: place("y"),
            opacite: (opacite * 255.0).round() as u8,
            visible,
            mode: connu.unwrap_or("source-over").into(),
            actif: n.attribute("selected") == Some("true"),
            source: source.into(),
        });
    }
    calques.reverse();
    let mut avis = Vec::new();
    if groupes {
        avis.push("les groupes de calques ont été défaits");
    }
    if inconnus {
        avis.push("certains modes de fusion ont été remplacés par « Normal »");
    }
    Ok(Pile {
        l,
        h,
        actif: calques
            .iter()
            .position(|c| c.actif)
            .unwrap_or(calques.len().saturating_sub(1)),
        calques,
        avis,
    })
}

// [ORA-05]
pub fn calque<R: Read + Seek>(fichier: R, n: usize) -> Resultat<RgbaImage> {
    let mut zip = ZipArchive::new(fichier).map_err(|_| Erreur::Illisible)?;
    let pile = analyser(&extraire(&mut zip, "stack.xml", PILE_MAX)?)?;
    let source = &pile.calques.get(n).ok_or(Erreur::Illisible)?.source;
    Ok(images::lire(&extraire(&mut zip, source, CALQUE_MAX)?)?.0)
}

fn texte(valeur: &str) -> String {
    let mut sortie = String::with_capacity(valeur.len());
    for c in valeur.chars().filter(|c| !c.is_control()) {
        match c {
            '&' => sortie.push_str("&amp;"),
            '<' => sortie.push_str("&lt;"),
            '>' => sortie.push_str("&gt;"),
            '"' => sortie.push_str("&quot;"),
            '\u{fffe}' | '\u{ffff}' => {}
            c => sortie.push(c),
        }
    }
    sortie
}

// [ORA-06]
fn decrire(l: u32, h: u32, calques: &[(Calque, Vec<u8>)]) -> String {
    let mut xml = format!(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<image version=\"0.0.3\" w=\"{l}\" h=\"{h}\">\n<stack>\n"
    );
    for (n, (c, _)) in calques.iter().enumerate().rev() {
        let operation = MODES
            .iter()
            .find(|(m, _)| *m == c.mode)
            .map_or("svg:src-over", |(_, o)| *o);
        let _ = writeln!(
            xml,
            "<layer name=\"{}\" src=\"data/layer{n}.png\" x=\"{}\" y=\"{}\" opacity=\"{:.4}\" visibility=\"{}\" composite-op=\"{operation}\"{}/>",
            texte(&c.nom),
            c.x,
            c.y,
            f64::from(c.opacite) / 255.0,
            if c.visible { "visible" } else { "hidden" },
            if c.actif { " selected=\"true\"" } else { "" },
        );
    }
    xml.push_str("</stack>\n</image>\n");
    xml
}

// [ORA-07]
pub fn ecrire(pixels: &[u8], l: u32, h: u32, calques: &[(Calque, Vec<u8>)]) -> Resultat<Vec<u8>> {
    let systeme = |e: zip::result::ZipError| Erreur::Systeme(e.to_string());
    if calques.is_empty() {
        return Err(Erreur::RienAEnregistrer);
    }
    let (a, b) = apercu(l, h);
    let vue = image::ImageBuffer::<image::Rgba<u8>, &[u8]>::from_raw(l, h, pixels)
        .ok_or(Erreur::RienAEnregistrer)?;
    let vignette = imageops::thumbnail(&vue, a, b);
    let xml = decrire(l, h, calques);
    let vignette = images::ecrire(&vignette, a, b, Format::Png, 100)?;
    let ensemble = images::png_rapide(pixels, l, h)?;
    let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
    let brut = SimpleFileOptions::default().compression_method(CompressionMethod::Stored);
    let mut ajouter = |nom: &str, octets: &[u8]| -> Resultat<()> {
        zip.start_file(nom, brut).map_err(systeme)?;
        Ok(zip.write_all(octets)?)
    };
    ajouter("mimetype", TYPE.as_bytes())?;
    ajouter("stack.xml", xml.as_bytes())?;
    for (n, (_, png)) in calques.iter().enumerate() {
        ajouter(&format!("data/layer{n}.png"), png)?;
    }
    ajouter("mergedimage.png", &ensemble)?;
    ajouter("Thumbnails/thumbnail.png", &vignette)?;
    Ok(zip.finish().map_err(systeme)?.into_inner())
}

fn apercu(l: u32, h: u32) -> (u32, u32) {
    let r = (256.0 / f64::from(l.max(h))).min(1.0);
    let cote = |v: u32| ((f64::from(v) * r).round() as u32).max(1);
    (cote(l), cote(h))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn couche(nom: &str, mode: &str, opacite: u8, actif: bool) -> Calque {
        Calque {
            nom: nom.into(),
            x: -3,
            y: 5,
            opacite,
            visible: !actif,
            mode: mode.into(),
            actif,
            source: String::new(),
        }
    }

    fn decrit(corps: &str) -> Resultat<Pile> {
        analyser(format!("<image w=\"9\" h=\"8\"><stack>{corps}</stack></image>").as_bytes())
    }

    #[test]
    fn aller_retour_des_calques() {
        let pixels = [10, 20, 30, 128].repeat(6 * 4);
        let png = images::png_rapide(&pixels, 6, 4).unwrap();
        for (n, (m, _)) in MODES.iter().enumerate() {
            let calques = [
                (
                    couche("Été <\"&'>\u{1} 🎨", m, (n * 15) as u8, true),
                    png.clone(),
                ),
                (couche("Haut", "source-over", 255, false), png.clone()),
            ];
            let octets = ecrire(&pixels, 6, 4, &calques).unwrap();
            assert_eq!(&octets[30..54], b"mimetypeimage/openraster");
            assert!(reconnaitre(&mut Cursor::new(&octets)).unwrap());
            let p = pile(Cursor::new(&octets)).unwrap();
            assert_eq!((p.l, p.h, p.actif, p.avis.len()), (6, 4, 0, 0));
            assert_eq!(p.calques[0].nom, "Été <\"&'> 🎨");
            for (lu, (ecrit, _)) in p.calques.iter().zip(&calques) {
                assert_eq!((lu.x, lu.y), (-3, 5));
                assert_eq!((lu.opacite, lu.visible), (ecrit.opacite, ecrit.visible));
                assert_eq!((&lu.mode, lu.actif), (&ecrit.mode, ecrit.actif));
            }
            assert!(calque(Cursor::new(&octets), 1).unwrap().into_raw() == pixels);
            assert!(calque(Cursor::new(&octets), 2).is_err());
        }
    }

    #[test]
    fn les_groupes_sont_defaits() {
        let p = decrit(
            "<layer src=\"a\" name=\"A\"/><stack opacity=\"0.5\" visibility=\"hidden\">\
             <layer src=\"b\" opacity=\"0.5\" composite-op=\"krita:reflect\" x=\"1e99\"/></stack>",
        )
        .unwrap();
        let bas = &p.calques[0];
        assert_eq!((bas.opacite, bas.visible, bas.x), (64, false, 100_000));
        assert_eq!(
            (p.calques[1].nom.as_str(), p.actif, p.avis.len()),
            ("A", 1, 2)
        );
    }

    #[test]
    fn un_fichier_abime_est_refuse() {
        let faux = |r: Resultat<Pile>| assert!(matches!(r, Err(Erreur::Illisible)));
        faux(pile(Cursor::new(b"PK\x03\x04bonjour")));
        faux(analyser(b"<image w=\"0\" h=\"4\"/>"));
        faux(analyser(
            b"<!DOCTYPE a [<!ENTITY b \"c\">]><image w=\"4\" h=\"4\"/>",
        ));
        faux(decrit("<layer/>"));
        let geante = analyser(b"<image w=\"90000\" h=\"4\"/>");
        assert!(matches!(geante, Err(Erreur::TropGrande(..))));
        assert!(!reconnaitre(&mut Cursor::new(b"PN")).unwrap());
        let creux = "<stack>".repeat(300_000);
        let _ = decrit(&creux);
        let _ = decrit(&format!("{creux}{}", "</stack>".repeat(300_000)));
    }
}
