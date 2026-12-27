use crate::fusion::Mode;
use crate::pinceau::{Pinceau, Trait};
use crate::rendu::{fusionner, peindre};
use crate::tuiles::{Cadre, Grille, OCTETS, Tuile, premultiplier};
use serde::Serialize;
use std::collections::HashSet;
use std::rc::Rc;

// [DOC-01]
#[derive(Clone, Debug)]
pub struct Calque {
    pub(crate) id: u32,
    pub(crate) nom: String,
    pub(crate) tuiles: Vec<Option<Tuile>>,
    pub(crate) visible: bool,
    pub(crate) opacite: u8,
    pub(crate) mode: Mode,
}

// [DOC-02]
#[derive(Clone)]
pub(crate) struct Image {
    pub grille: Grille,
    pub calques: Vec<Calque>,
    pub actif: usize,
}

struct Etape {
    id: u32,
    nom: String,
    image: Image,
}

// [DOC-03]
pub struct Document {
    pub(crate) image: Image,
    pub(crate) sales: Vec<Option<Cadre>>,
    trace: Option<Trait>,
    etapes: Vec<Etape>,
    position: usize,
    enregistree: u32,
    numero: u32,
}

#[derive(Debug, PartialEq, Eq, thiserror::Error)]
pub enum Erreur {
    #[error("Les dimensions de l'image ne correspondent pas à son contenu.")]
    Taille,
    #[error("Une image garde au moins un calque.")]
    DernierCalque,
    #[error("Il n'y a pas de calque en dessous.")]
    RienDessous,
    #[error("Ce calque est masqué. Affichez-le pour le modifier.")]
    Masque,
    #[error("Mode de fusion inconnu.")]
    Mode,
}

type Resultat = Result<(), Erreur>;

#[derive(Serialize)]
pub struct VueCalque<'a> {
    id: u32,
    nom: &'a str,
    visible: bool,
    opacite: u8,
    mode: &'static str,
}

// [DOC-04]
#[derive(Serialize)]
pub struct Vue<'a> {
    l: usize,
    h: usize,
    actif: usize,
    modifie: bool,
    position: usize,
    calques: Vec<VueCalque<'a>>,
    etapes: Vec<&'a str>,
}

const ETAPES_MAX: usize = 200;
const MEMOIRE_MAX: usize = 768 << 20;

impl Document {
    // [DOC-05]
    pub fn vide(l: usize, h: usize, nom: &str, couleur: [u8; 4], etape: &str) -> Document {
        let grille = Grille { l, h };
        let tuile = (couleur[3] > 0).then(|| {
            let p = premultiplier(couleur);
            Rc::new(p.iter().copied().cycle().take(OCTETS).collect::<Vec<_>>())
        });
        Document::avec(grille, vec![tuile; grille.total()], nom, etape)
    }

    pub fn importer(
        l: usize,
        h: usize,
        pixels: &[u8],
        nom: &str,
        etape: &str,
    ) -> Result<Document, Erreur> {
        if l == 0 || h == 0 || pixels.len() != l * h * 4 {
            return Err(Erreur::Taille);
        }
        let grille = Grille { l, h };
        Ok(Document::avec(grille, grille.decouper(pixels), nom, etape))
    }

    fn avec(grille: Grille, tuiles: Vec<Option<Tuile>>, nom: &str, etape: &str) -> Document {
        let image = Image {
            grille,
            calques: vec![Calque {
                id: 1,
                nom: nom.into(),
                tuiles,
                visible: true,
                opacite: 255,
                mode: Mode::Normal,
            }],
            actif: 0,
        };
        let mut d = Document {
            sales: Vec::new(),
            trace: None,
            etapes: vec![Etape {
                id: 1,
                nom: etape.into(),
                image: image.clone(),
            }],
            image,
            position: 0,
            enregistree: 1,
            numero: 1,
        };
        d.tout_salir();
        d
    }

    pub fn tout_salir(&mut self) {
        let g = self.image.grille;
        self.sales = (0..g.total()).map(|i| Some(g.cadre(i))).collect();
    }

    pub fn taille(&self) -> (usize, usize) {
        (self.image.grille.l, self.image.grille.h)
    }

    pub fn vue(&self) -> Vue<'_> {
        Vue {
            l: self.image.grille.l,
            h: self.image.grille.h,
            actif: self.image.actif,
            modifie: self.etapes[self.position].id != self.enregistree,
            position: self.position,
            calques: self
                .image
                .calques
                .iter()
                .map(|c| VueCalque {
                    id: c.id,
                    nom: &c.nom,
                    visible: c.visible,
                    opacite: c.opacite,
                    mode: c.mode.nom(),
                })
                .collect(),
            etapes: self.etapes.iter().map(|e| e.nom.as_str()).collect(),
        }
    }

    fn identifiant(&mut self) -> u32 {
        self.numero += 1;
        self.numero
    }

    // [DOC-06]
    fn remplacer(&mut self, image: Image) {
        let avant = std::mem::replace(&mut self.image, image);
        if avant.grille != self.image.grille {
            self.tout_salir();
            return;
        }
        for i in 0..self.sales.len() {
            if !empreinte(&avant, i).eq(empreinte(&self.image, i)) {
                self.sales[i] = Some(self.image.grille.cadre(i));
            }
        }
    }

    // [DOC-07]
    fn inscrire(&mut self, nom: &str) {
        let id = self.identifiant();
        self.etapes.truncate(self.position + 1);
        self.etapes.push(Etape {
            id,
            nom: nom.into(),
            image: self.image.clone(),
        });
        self.elaguer(MEMOIRE_MAX);
        self.position = self.etapes.len() - 1;
    }

    // [DOC-08]
    fn elaguer(&mut self, memoire: usize) {
        let mut vues = HashSet::new();
        let mut gardees = 0;
        for etape in self.etapes.iter().rev() {
            for tuile in etape.image.calques.iter().flat_map(|c| &c.tuiles).flatten() {
                vues.insert(Rc::as_ptr(tuile));
            }
            if gardees > 1 && (gardees == ETAPES_MAX || vues.len() * OCTETS > memoire) {
                break;
            }
            gardees += 1;
        }
        self.etapes.drain(..self.etapes.len() - gardees);
    }

    fn changer(&mut self, etape: &str, f: impl FnOnce(&mut Image)) {
        self.finir_trait();
        let mut image = self.image.clone();
        f(&mut image);
        self.remplacer(image);
        self.inscrire(etape);
    }

    pub fn aller(&mut self, position: usize) {
        self.trace = None;
        if let Some(etape) = self.etapes.get(position) {
            let image = etape.image.clone();
            self.position = position;
            self.remplacer(image);
        }
    }

    pub fn enregistre(&mut self) {
        self.enregistree = self.etapes[self.position].id;
    }

    // [DOC-09]
    pub fn commencer(&mut self, pinceau: Pinceau, p: [f32; 3]) -> Resultat {
        self.abandonner();
        let image = &self.image;
        if !image.calques[image.actif].visible {
            return Err(Erreur::Masque);
        }
        let mut t = Trait::nouveau(pinceau, image.grille.total());
        t.commencer(image.grille, p, &mut self.sales);
        self.trace = Some(t);
        Ok(())
    }

    pub fn vers(&mut self, p: [f32; 3]) {
        if let Some(t) = &mut self.trace {
            t.vers(self.image.grille, p, &mut self.sales);
        }
    }

    pub fn finir(&mut self, etape: &str) {
        if self.finir_trait() {
            self.inscrire(etape);
        }
    }

    // [DOC-10]
    fn finir_trait(&mut self) -> bool {
        let Some(t) = self.trace.take() else {
            return false;
        };
        let actif = self.image.actif;
        let mut change = false;
        for (i, tuile) in self.image.calques[actif].tuiles.iter_mut().enumerate() {
            let Some(couverture) = t.couverture(i) else {
                continue;
            };
            if tuile.is_none() && t.mode() == Mode::Effacer {
                continue;
            }
            let pixels = Rc::make_mut(tuile.get_or_insert_with(|| Rc::new(vec![0; OCTETS])));
            peindre(pixels.as_chunks_mut::<4>().0, couverture, &t);
            change = true;
        }
        change
    }

    // [DOC-11]
    pub fn abandonner(&mut self) {
        let Some(t) = self.trace.take() else { return };
        for i in 0..self.sales.len() {
            if t.couverture(i).is_some() {
                self.sales[i] = Some(self.image.grille.cadre(i));
            }
        }
    }

    pub(crate) fn trace(&self) -> Option<(usize, &Trait)> {
        self.trace.as_ref().map(|t| (self.image.actif, t))
    }

    pub fn choisir(&mut self, n: usize) {
        if n < self.image.calques.len() {
            self.finir_trait();
            self.image.actif = n;
            self.etapes[self.position].image.actif = n;
        }
    }

    // [CAL-01]
    pub fn ajouter(&mut self, nom: &str, etape: &str) {
        let id = self.identifiant();
        self.changer(etape, |i| {
            let calque = Calque {
                id,
                nom: nom.into(),
                tuiles: vec![None; i.grille.total()],
                visible: true,
                opacite: 255,
                mode: Mode::Normal,
            };
            i.actif += 1;
            i.calques.insert(i.actif, calque);
        });
    }

    pub fn dupliquer(&mut self, nom: &str, etape: &str) {
        let id = self.identifiant();
        self.changer(etape, |i| {
            let mut calque = i.calques[i.actif].clone();
            calque.id = id;
            calque.nom = nom.into();
            i.actif += 1;
            i.calques.insert(i.actif, calque);
        });
    }

    pub fn supprimer(&mut self, etape: &str) -> Resultat {
        if self.image.calques.len() < 2 {
            return Err(Erreur::DernierCalque);
        }
        self.changer(etape, |i| {
            i.calques.remove(i.actif);
            i.actif = i.actif.saturating_sub(1);
        });
        Ok(())
    }

    pub fn deplacer(&mut self, de: usize, vers: usize, etape: &str) {
        let n = self.image.calques.len();
        if de == vers || de >= n || vers >= n {
            return;
        }
        self.changer(etape, |i| {
            let calque = i.calques.remove(de);
            i.calques.insert(vers, calque);
            i.actif = vers;
        });
    }

    // [CAL-02]
    pub fn fusionner(&mut self, etape: &str) -> Resultat {
        if self.image.actif == 0 {
            return Err(Erreur::RienDessous);
        }
        self.changer(etape, |i| {
            let haut = i.calques.remove(i.actif);
            i.actif -= 1;
            let total = i.grille.total();
            let bas = &mut i.calques[i.actif];
            let seul = Calque {
                opacite: 255,
                visible: true,
                mode: Mode::Normal,
                ..bas.clone()
            };
            bas.tuiles = fusionner(&[seul, haut], total);
        });
        Ok(())
    }

    pub fn aplatir(&mut self, nom: &str, etape: &str) {
        let id = self.identifiant();
        self.changer(etape, |i| {
            i.calques = vec![Calque {
                id,
                nom: nom.into(),
                tuiles: fusionner(&i.calques, i.grille.total()),
                visible: true,
                opacite: 255,
                mode: Mode::Normal,
            }];
            i.actif = 0;
        });
    }

    pub fn renommer(&mut self, n: usize, nom: &str, etape: &str) {
        self.changer(etape, |i| {
            if let Some(c) = i.calques.get_mut(n) {
                c.nom = nom.into();
            }
        });
    }

    pub fn montrer(&mut self, n: usize, visible: bool, etape: &str) {
        self.changer(etape, |i| {
            if let Some(c) = i.calques.get_mut(n) {
                c.visible = visible;
            }
        });
    }

    pub fn fondre(&mut self, mode: &str, etape: &str) -> Resultat {
        let mode = Mode::lire(mode)
            .filter(|m| *m != Mode::Effacer)
            .ok_or(Erreur::Mode)?;
        self.changer(etape, |i| i.calques[i.actif].mode = mode);
        Ok(())
    }

    // [CAL-03]
    pub fn opacite(&mut self, opacite: u8, etape: Option<&str>) {
        self.finir_trait();
        let mut image = self.image.clone();
        image.calques[image.actif].opacite = opacite;
        self.remplacer(image);
        let avant = &self.etapes[self.position].image;
        if let Some(nom) = etape
            && avant.calques[avant.actif].opacite != opacite
        {
            self.inscrire(nom);
        }
    }
}

fn empreinte(image: &Image, i: usize) -> impl Iterator<Item = (u8, Mode, *const Vec<u8>)> + '_ {
    image
        .calques
        .iter()
        .filter(|c| c.visible)
        .filter_map(move |c| Some((c.opacite, c.mode, Rc::as_ptr(c.tuiles[i].as_ref()?))))
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROUGE: Pinceau = Pinceau {
        taille: 40.0,
        durete: 1.0,
        espacement: 0.12,
        couleur: [255, 0, 0, 255],
        mode: Mode::Normal,
        pixels: false,
    };
    const TOUT: Cadre = Cadre {
        x: 0,
        y: 0,
        l: usize::MAX / 2,
        h: usize::MAX / 2,
    };

    fn blanche(l: usize, h: usize) -> Document {
        Document::vide(l, h, "Fond", [255; 4], "Nouvelle")
    }

    fn pixel(d: &Document, x: usize, y: usize) -> [u8; 4] {
        d.couleur(x, y).unwrap()
    }

    fn appliquer(d: &mut Document, image: &mut [u8]) -> usize {
        let (l, _) = d.taille();
        let mut paquet = Vec::new();
        let n = d.rendre(&mut paquet, usize::MAX, TOUT);
        let mut o = 0;
        while o < paquet.len() {
            let v = [0, 4, 8, 12]
                .map(|i| u32::from_le_bytes(paquet[o + i..o + i + 4].try_into().unwrap()) as usize);
            o += 16;
            for y in 0..v[3] {
                let d = ((v[1] + y) * l + v[0]) * 4;
                image[d..d + v[2] * 4].copy_from_slice(&paquet[o..o + v[2] * 4]);
                o += v[2] * 4;
            }
        }
        n
    }

    fn complet(d: &mut Document) -> Vec<u8> {
        let (l, h) = d.taille();
        d.tout_salir();
        let mut image = vec![0; l * h * 4];
        appliquer(d, &mut image);
        image
    }

    fn trait_(d: &mut Document, p: Pinceau, points: &[[f32; 3]]) {
        d.commencer(p, points[0]).unwrap();
        for q in &points[1..] {
            d.vers(*q);
        }
        d.finir("Pinceau");
    }

    #[test]
    fn peint_au_bord_de_deux_tuiles() {
        let mut d = blanche(600, 300);
        trait_(&mut d, ROUGE, &[[256.0, 150.0, 1.0]]);
        for x in [240, 255, 256, 270] {
            assert_eq!(pixel(&d, x, 150), [255, 0, 0, 255]);
        }
        assert_eq!(pixel(&d, 300, 150), [255; 4]);
    }

    #[test]
    fn l_affichage_partiel_vaut_l_affichage_complet() {
        let mut d = blanche(700, 500);
        d.ajouter("Calque", "Ajouter");
        d.fondre("multiply", "Mode").unwrap();
        let mut image = complet(&mut d);
        let p = Pinceau {
            durete: 0.2,
            couleur: [200, 40, 90, 140],
            ..ROUGE
        };
        d.commencer(p, [20.0, 20.0, 1.0]).unwrap();
        d.vers([650.0, 480.0, 0.4]);
        appliquer(&mut d, &mut image);
        d.finir("Pinceau");
        assert_eq!(appliquer(&mut d, &mut image), 0);
        assert!(image == complet(&mut d));
        d.opacite(90, Some("Opacité"));
        appliquer(&mut d, &mut image);
        assert!(image == complet(&mut d));
        for i in [0, 4, 2, 3] {
            d.aller(i);
            appliquer(&mut d, &mut image);
            assert!(image == complet(&mut d), "étape {i}");
        }
    }

    #[test]
    fn peindre_au_milieu_de_la_pile_vaut_le_resultat_final() {
        let mut d = blanche(600, 400);
        for (nom, mode) in [("A", "multiply"), ("B", "source-over"), ("C", "difference")] {
            d.ajouter(nom, "Ajouter");
            trait_(&mut d, ROUGE, &[[50.0, 200.0, 1.0], [500.0, 220.0, 1.0]]);
            d.fondre(mode, "Mode").unwrap();
            d.opacite(170, Some("Opacité"));
        }
        for actif in [2, 1, 3] {
            d.choisir(actif);
            let mut image = complet(&mut d);
            let bleu = Pinceau {
                couleur: [20, 60, 240, 200],
                ..ROUGE
            };
            d.commencer(bleu, [100.0, 180.0, 1.0]).unwrap();
            appliquer(&mut d, &mut image);
            d.vers([450.0, 300.0, 1.0]);
            appliquer(&mut d, &mut image);
            d.finir("Pinceau");
            assert!(image == complet(&mut d), "calque {actif}");
        }
    }

    #[test]
    fn annuler_ne_redessine_que_le_necessaire() {
        let mut d = blanche(2000, 2000);
        complet(&mut d);
        trait_(&mut d, ROUGE, &[[100.0, 100.0, 1.0]]);
        complet(&mut d);
        d.aller(0);
        let mut s = Vec::new();
        assert_eq!(d.rendre(&mut s, 99, TOUT), 1);
        assert_eq!(pixel(&d, 100, 100), [255; 4]);
        d.aller(1);
        assert_eq!(pixel(&d, 100, 100), [255, 0, 0, 255]);
    }

    #[test]
    fn modifie_suit_l_enregistrement() {
        let modifie = |d: &Document| d.vue().modifie;
        let mut d = blanche(50, 50);
        assert!(!modifie(&d));
        trait_(&mut d, ROUGE, &[[10.0, 10.0, 1.0]]);
        assert!(modifie(&d));
        d.enregistre();
        assert!(!modifie(&d));
        d.aller(0);
        assert!(modifie(&d));
        trait_(&mut d, ROUGE, &[[30.0, 10.0, 1.0]]);
        assert!(modifie(&d));
        assert_eq!(d.vue().etapes.len(), 2);
    }

    #[test]
    fn la_gomme_rend_transparent_et_l_abandon_ne_laisse_rien() {
        let mut d = blanche(100, 100);
        let gomme = Pinceau {
            mode: Mode::Effacer,
            ..ROUGE
        };
        d.commencer(gomme, [50.0, 50.0, 1.0]).unwrap();
        d.abandonner();
        assert_eq!(pixel(&d, 50, 50), [255; 4]);
        assert_eq!(d.vue().etapes.len(), 1);
        trait_(&mut d, gomme, &[[50.0, 50.0, 1.0]]);
        assert_eq!(pixel(&d, 50, 50), [0; 4]);
        d.ajouter("Vide", "Ajouter");
        trait_(&mut d, gomme, &[[50.0, 50.0, 1.0]]);
        assert_eq!(d.vue().etapes.len(), 3);
    }

    #[test]
    fn le_crayon_pose_des_pixels_nets() {
        let mut d = blanche(20, 20);
        let crayon = |taille| Pinceau {
            taille,
            pixels: true,
            ..ROUGE
        };
        let rouges = |d: &Document| {
            (0..400)
                .filter(|i| pixel(d, i % 20, i / 20) == [255, 0, 0, 255])
                .count()
        };
        trait_(&mut d, crayon(1.0), &[[5.9, 5.1, 1.0]]);
        assert_eq!(pixel(&d, 5, 5), [255, 0, 0, 255]);
        assert_eq!(rouges(&d), 1);
        d.aller(0);
        trait_(&mut d, crayon(2.0), &[[5.9, 5.1, 1.0]]);
        assert_eq!(rouges(&d), 4);
        d.aller(0);
        trait_(&mut d, crayon(1.0), &[[2.5, 2.5, 1.0], [12.5, 2.5, 1.0]]);
        assert_eq!(rouges(&d), 11);
    }

    #[test]
    fn la_pression_reduit_le_trait() {
        let mut d = blanche(200, 200);
        trait_(&mut d, ROUGE, &[[100.0, 100.0, 0.5]]);
        assert_eq!(pixel(&d, 105, 100), [255, 0, 0, 255]);
        assert_eq!(pixel(&d, 115, 100), [255; 4]);
    }

    #[test]
    fn meme_trait_en_un_ou_plusieurs_segments() {
        let mut a = blanche(600, 100);
        let mut b = blanche(600, 100);
        trait_(&mut a, ROUGE, &[[50.0, 50.0, 1.0], [530.0, 50.0, 1.0]]);
        let points = (0..=8).map(|x| [50.0 + 60.0 * x as f32, 50.0, 1.0]);
        trait_(&mut b, ROUGE, &points.collect::<Vec<_>>());
        let ecart = complet(&mut a)
            .iter()
            .zip(complet(&mut b))
            .filter(|(x, y)| x.abs_diff(*y) > 8)
            .count();
        assert!(ecart < 200, "{ecart}");
    }

    #[test]
    fn fusionner_et_aplatir_gardent_l_aspect() {
        let mut d = blanche(300, 300);
        d.ajouter("A", "Ajouter");
        trait_(&mut d, ROUGE, &[[100.0, 100.0, 1.0], [280.0, 200.0, 1.0]]);
        d.opacite(120, Some("Opacité"));
        d.fondre("difference", "Mode").unwrap();
        d.ajouter("B", "Ajouter");
        let bleu = Pinceau {
            couleur: [0, 60, 220, 180],
            ..ROUGE
        };
        trait_(&mut d, bleu, &[[120.0, 100.0, 1.0], [20.0, 250.0, 1.0]]);
        let avant = complet(&mut d);
        d.aplatir("Fond", "Aplatir");
        assert!(avant == complet(&mut d));
        let position = d.vue().position;
        d.aller(position - 1);
        d.choisir(1);
        d.fusionner("Fusionner").unwrap();
        assert_eq!(d.vue().calques.len(), 2);
        let ecart = avant
            .iter()
            .zip(complet(&mut d))
            .map(|(a, b)| a.abs_diff(b))
            .max();
        assert!(ecart <= Some(1), "{ecart:?}");
    }

    #[test]
    fn les_calques_se_rangent() {
        let mut d = blanche(10, 10);
        assert_eq!(d.supprimer("x"), Err(Erreur::DernierCalque));
        assert_eq!(d.fusionner("x"), Err(Erreur::RienDessous));
        d.ajouter("A", "x");
        d.ajouter("B", "x");
        d.deplacer(2, 0, "x");
        let noms = |d: &Document| {
            d.image
                .calques
                .iter()
                .map(|c| c.nom.clone())
                .collect::<Vec<_>>()
        };
        assert_eq!(noms(&d), ["B", "Fond", "A"]);
        d.montrer(0, false, "x");
        assert_eq!(d.commencer(ROUGE, [1.0; 3]), Err(Erreur::Masque));
        d.supprimer("x").unwrap();
        assert_eq!(noms(&d), ["Fond", "A"]);
    }

    #[test]
    fn importer_puis_aplatir_redonne_l_image() {
        let (l, h) = (300, 270);
        let pixels = (0..l * h)
            .flat_map(|i| [(i % 251) as u8, (i % 83) as u8, (i / 7 % 256) as u8, 255])
            .collect::<Vec<_>>();
        let d = Document::importer(l, h, &pixels, "Fond", "Ouvrir").unwrap();
        assert!(d.aplatie() == pixels);
        assert!(Document::importer(l, h + 1, &pixels, "Fond", "Ouvrir").is_err());
        assert_eq!(d.vignette(None, 30, 27).len(), 30 * 27 * 4);
    }

    #[test]
    fn l_historique_reste_dans_sa_limite() {
        let mut d = blanche(256, 256);
        for i in 0..6 {
            trait_(&mut d, ROUGE, &[[i as f32 * 20.0, 50.0, 1.0]]);
        }
        assert_eq!(d.etapes.len(), 7);
        d.elaguer(3 * OCTETS);
        assert_eq!(d.etapes.len(), 3);
        for i in 0..ETAPES_MAX + 5 {
            d.renommer(0, &i.to_string(), "Renommer");
        }
        assert_eq!(d.etapes.len(), ETAPES_MAX);
        assert_eq!(d.position, ETAPES_MAX - 1);
    }

    #[test]
    fn hors_image_sans_effet() {
        let mut d = blanche(300, 300);
        complet(&mut d);
        trait_(&mut d, ROUGE, &[[-500.0, 900.0, 1.0]]);
        assert!(d.propre());
    }
}
