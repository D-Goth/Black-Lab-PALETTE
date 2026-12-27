use crate::erreurs::{Erreur, Resultat};
use crate::fichiers::{Fiche, Fichiers, nom};
use crate::images::{self, Format};
use crate::ora::{self, Calque, Pile};
use crate::stockage;
use serde::Serialize;
use std::fs::File;
use std::path::PathBuf;
use std::sync::{Arc, Mutex, PoisonError};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{State, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

pub struct Lieux {
    pub reglages: PathBuf,
}

// [COM-01]
#[derive(Default)]
pub struct EnAttente(pub Mutex<Vec<Fiche>>);

#[derive(Serialize)]
pub struct Demarrage {
    version: &'static str,
    reglages: serde_json::Value,
    fichiers: Vec<Fiche>,
    cote_max: u32,
    pixels_max: u64,
}

#[tauri::command]
pub fn demarrer(attente: State<'_, EnAttente>, lieux: State<'_, Lieux>) -> Demarrage {
    let mut attente = attente.0.lock().unwrap_or_else(PoisonError::into_inner);
    Demarrage {
        version: env!("CARGO_PKG_VERSION"),
        reglages: stockage::relire(&lieux.reglages),
        fichiers: std::mem::take(&mut attente),
        cote_max: images::COTE_MAX,
        pixels_max: images::PIXELS_MAX,
    }
}

const REGLAGES_MAX: usize = 64 * 1024;

// [COM-02]
#[tauri::command(async)]
pub fn garder_reglages(lieux: State<'_, Lieux>, reglages: serde_json::Value) -> Resultat<()> {
    if !reglages.is_object() || reglages.to_string().len() > REGLAGES_MAX {
        return Err(Erreur::Systeme("réglages refusés".into()));
    }
    stockage::garder(&lieux.reglages, &reglages)
}

// [COM-03]
#[tauri::command(async)]
pub fn choisir_images(fenetre: WebviewWindow, fichiers: State<'_, Fichiers>) -> Vec<Fiche> {
    let choisis = fenetre
        .dialog()
        .file()
        .set_parent(&fenetre)
        .set_title("Ouvrir une image")
        .add_filter("Images", &["png", "jpg", "jpeg", "webp", "ora"])
        .blocking_pick_files()
        .unwrap_or_default();
    let chemins = choisis
        .into_iter()
        .filter_map(|c| c.into_path().ok())
        .collect::<Vec<_>>();
    fichiers.autoriser(&chemins)
}

// [COM-04]
#[tauri::command(async)]
pub fn lire_image(fichiers: State<'_, Fichiers>, id: usize) -> Resultat<Response> {
    let octets = std::fs::read(fichiers.chemin(id)?)?;
    let (image, format) = images::lire(&octets)?;
    drop(octets);
    let (l, h) = image.dimensions();
    let mut sortie = image.into_raw();
    for v in [l, h, format as u32] {
        sortie.extend(v.to_le_bytes());
    }
    Ok(Response::new(sortie))
}

// [COM-13]
#[tauri::command(async)]
pub fn lire_pile(fichiers: State<'_, Fichiers>, id: usize) -> Resultat<Option<Pile>> {
    let mut fichier = File::open(fichiers.chemin(id)?)?;
    if !ora::reconnaitre(&mut fichier)? {
        return Ok(None);
    }
    ora::pile(fichier).map(Some)
}

#[tauri::command(async)]
pub fn lire_calque(fichiers: State<'_, Fichiers>, id: usize, n: usize) -> Resultat<Response> {
    let image = ora::calque(File::open(fichiers.chemin(id)?)?, n)?;
    let (l, h) = image.dimensions();
    let mut sortie = image.into_raw();
    for v in [l, h] {
        sortie.extend(v.to_le_bytes());
    }
    Ok(Response::new(sortie))
}

// [COM-05]
#[derive(Default)]
pub struct Export(Mutex<Option<Arc<Attente>>>);

type Encodee = (Format, u8, Arc<Vec<u8>>);

struct Attente {
    l: u32,
    h: u32,
    pixels: Vec<u8>,
    calques: Mutex<Vec<(Calque, Vec<u8>)>>,
    encodee: Mutex<Option<Encodee>>,
}

impl Export {
    fn attente(&self) -> Resultat<Arc<Attente>> {
        self.0
            .lock()
            .unwrap_or_else(PoisonError::into_inner)
            .clone()
            .ok_or(Erreur::RienAEnregistrer)
    }

    // [COM-06]
    fn encoder(&self, format: Format, qualite: u8) -> Resultat<Arc<Vec<u8>>> {
        let a = self.attente()?;
        let mut encodee = a.encodee.lock().unwrap_or_else(PoisonError::into_inner);
        if let Some((f, q, octets)) = &*encodee
            && *f == format
            && (*q == qualite || matches!(format, Format::Png | Format::Ora))
        {
            return Ok(octets.clone());
        }
        let octets = Arc::new(if format == Format::Ora {
            let calques = a.calques.lock().unwrap_or_else(PoisonError::into_inner);
            ora::ecrire(&a.pixels, a.l, a.h, &calques)?
        } else {
            images::ecrire(&a.pixels, a.l, a.h, format, qualite)?
        });
        *encodee = Some((format, qualite, octets.clone()));
        Ok(octets)
    }
}

// [COM-07]
#[tauri::command(async)]
pub fn preparer_export(export: State<'_, Export>, requete: Request<'_>) -> Resultat<()> {
    let (l, h, pixels) = lire_corps(corps(&requete)?)?;
    *export.0.lock().unwrap_or_else(PoisonError::into_inner) = Some(Arc::new(Attente {
        l,
        h,
        pixels: pixels.to_vec(),
        calques: Mutex::default(),
        encodee: Mutex::default(),
    }));
    Ok(())
}

// [COM-14]
#[tauri::command(async)]
pub fn ajouter_calque(export: State<'_, Export>, requete: Request<'_>) -> Resultat<()> {
    let (octets, taille) = corps(&requete)?.split_last_chunk::<4>().ok_or_else(refus)?;
    let debut = octets
        .len()
        .checked_sub(u32::from_le_bytes(*taille) as usize);
    let (image, details) = octets.split_at(debut.ok_or_else(refus)?);
    let calque = serde_json::from_slice(details)?;
    let (l, h, pixels) = lire_corps(image)?;
    let png = images::png_rapide(pixels, l, h)?;
    let a = export.attente()?;
    let mut calques = a.calques.lock().unwrap_or_else(PoisonError::into_inner);
    calques.push((calque, png));
    Ok(())
}

fn refus() -> Erreur {
    Erreur::Systeme("image incomplète".into())
}

fn corps<'a>(requete: &'a Request<'_>) -> Resultat<&'a [u8]> {
    match requete.body() {
        InvokeBody::Raw(octets) => Ok(octets),
        InvokeBody::Json(_) => Err(refus()),
    }
}

fn lire_corps(octets: &[u8]) -> Resultat<(u32, u32, &[u8])> {
    let (pixels, taille) = octets.split_last_chunk::<8>().ok_or_else(refus)?;
    let [a, b, c, d, e, f, g, i] = *taille;
    let l = u32::from_le_bytes([a, b, c, d]);
    let h = u32::from_le_bytes([e, f, g, i]);
    images::verifier(l, h)?;
    if pixels.len() as u64 != u64::from(l) * u64::from(h) * 4 {
        return Err(refus());
    }
    Ok((l, h, pixels))
}

// [COM-11]
#[derive(Default)]
pub struct Presse(Mutex<Option<arboard::Clipboard>>);

impl Presse {
    fn avec<T>(
        &self,
        f: impl FnOnce(&mut arboard::Clipboard) -> Result<T, arboard::Error>,
    ) -> Resultat<T> {
        let mut presse = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        let ouvert = match presse.take() {
            Some(p) => p,
            None => arboard::Clipboard::new()?,
        };
        Ok(f(presse.insert(ouvert))?)
    }
}

// [COM-12]
#[tauri::command(async)]
pub fn copier(presse: State<'_, Presse>, requete: Request<'_>) -> Resultat<()> {
    let (l, h, pixels) = lire_corps(corps(&requete)?)?;
    presse.avec(|p| {
        p.set_image(arboard::ImageData {
            width: l as usize,
            height: h as usize,
            bytes: pixels.into(),
        })
    })
}

#[tauri::command(async)]
pub fn coller(presse: State<'_, Presse>) -> Resultat<Response> {
    let image = presse.avec(arboard::Clipboard::get_image)?;
    let (l, h) = (image.width as u32, image.height as u32);
    images::verifier(l, h)?;
    let mut sortie = image.bytes.into_owned();
    for v in [l, h] {
        sortie.extend(v.to_le_bytes());
    }
    Ok(Response::new(sortie))
}

#[tauri::command(async)]
pub fn peser(export: State<'_, Export>, format: Format, qualite: u8) -> Resultat<usize> {
    Ok(export.encoder(format, qualite)?.len())
}

#[tauri::command]
pub fn oublier_export(export: State<'_, Export>) {
    *export.0.lock().unwrap_or_else(PoisonError::into_inner) = None;
}

// [COM-08]
#[tauri::command(async)]
pub fn enregistrer(
    fichiers: State<'_, Fichiers>,
    export: State<'_, Export>,
    id: usize,
    format: Format,
    qualite: u8,
) -> Resultat<()> {
    let chemin = fichiers.chemin(id)?;
    stockage::ecrire(&chemin, &export.encoder(format, qualite)?)
}

// [COM-09]
#[tauri::command(async)]
pub fn enregistrer_sous(
    fenetre: WebviewWindow,
    fichiers: State<'_, Fichiers>,
    export: State<'_, Export>,
    propose: String,
    pres_de: Option<usize>,
    format: Format,
    qualite: u8,
) -> Resultat<Option<Fiche>> {
    let octets = export.encoder(format, qualite)?;
    let mut boite = fenetre
        .dialog()
        .file()
        .set_parent(&fenetre)
        .set_title("Enregistrer l'image")
        .set_file_name(propose)
        .add_filter(format.nom(), format.extensions());
    let voisin = pres_de.and_then(|id| fichiers.chemin(id).ok());
    if let Some(dossier) = voisin.as_deref().and_then(|c| c.parent()) {
        boite = boite.set_directory(dossier);
    }
    let Some(choix) = boite.blocking_save_file() else {
        return Ok(None);
    };
    let choix = choix
        .into_path()
        .map_err(|e| Erreur::Systeme(e.to_string()))?;
    let cible = completer(choix.clone(), format);
    if cible != choix && cible.exists() {
        return Err(Erreur::Existe(nom(&cible)));
    }
    stockage::ecrire(&cible, &octets)?;
    Ok(Some(fichiers.ajouter(&cible)))
}

// [COM-10]
fn completer(chemin: PathBuf, format: Format) -> PathBuf {
    let connue = chemin
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| format.extensions().contains(&e.to_lowercase().as_str()));
    if connue {
        return chemin;
    }
    let mut nom = chemin.into_os_string();
    nom.push(".");
    nom.push(format.extensions()[0]);
    nom.into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn l_extension_suit_le_format() {
        for (donne, format, attendu) in [
            ("a", Format::Png, "a.png"),
            ("a.JPEG", Format::Jpeg, "a.JPEG"),
            ("a.v2", Format::Webp, "a.v2.webp"),
            ("a.png", Format::Jpeg, "a.png.jpg"),
            ("a.b", Format::Ora, "a.b.ora"),
        ] {
            assert_eq!(completer(donne.into(), format), PathBuf::from(attendu));
        }
    }
}
