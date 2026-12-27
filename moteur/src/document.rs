use crate::COTE;
use crate::copie::Modele;
use crate::deplacement::{Flottant, masquer};
use crate::fusion::{Mode, fondre};
use crate::pinceau::{Pinceau, Trait};
use crate::rendu::{Encours, fusionner, peindre};
use crate::retouche::Retouche;
use crate::selection::{Combinaison, Selection};
use crate::tuiles::{Cadre, Grille, OCTETS, Tuile, premultiplier, separer, tuile_decalee};
use crate::zone::Recherche;
use serde::{Deserialize, Serialize};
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
    pub selection: Option<Rc<Selection>>,
}

pub(crate) struct Etape {
    pub(crate) id: u32,
    contenu: u32,
    nom: String,
    image: Image,
}

// [DOC-03]
pub struct Document {
    pub(crate) image: Image,
    pub(crate) sales: Vec<Option<Cadre>>,
    pub(crate) masque_sale: Vec<bool>,
    pub(crate) flottant: Option<Flottant>,
    pub(crate) tire: bool,
    pub(crate) retouche: Option<Retouche>,
    trace: Option<Trait>,
    pub(crate) etapes: Vec<Etape>,
    pub(crate) position: usize,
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
    #[error("Faites d'abord une sélection.")]
    SansSelection,
    #[error("Mode de fusion inconnu.")]
    Mode,
    #[error("Cette image a trop de calques pour la mémoire disponible.")]
    Memoire,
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
    selection: Option<Cadre>,
    calques: Vec<VueCalque<'a>>,
    etapes: Vec<&'a str>,
}

// [DOC-18]
#[derive(Deserialize)]
pub struct Pose {
    pub nom: String,
    pub x: isize,
    pub y: isize,
    pub visible: bool,
    pub opacite: u8,
    pub mode: String,
}

const ETAPES_MAX: usize = 200;
const MEMOIRE_MAX: usize = 768 << 20;
const PILE_MAX: usize = (3 << 30) / OCTETS;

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
            selection: None,
        };
        let mut d = Document {
            sales: Vec::new(),
            masque_sale: Vec::new(),
            flottant: None,
            tire: false,
            retouche: None,
            trace: None,
            etapes: vec![Etape {
                id: 1,
                contenu: 1,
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

    // [DOC-19]
    pub fn pile(l: usize, h: usize, etape: &str) -> Document {
        let mut d = Document::vide(l, h, "Fond", [0; 4], etape);
        d.image.calques.clear();
        d
    }

    pub fn empiler(&mut self, l: usize, h: usize, pixels: &[u8], pose: Pose) -> Resultat {
        if l == 0 || h == 0 || pixels.len() != l * h * 4 {
            return Err(Erreur::Taille);
        }
        let mode = Mode::lire(&pose.mode).ok_or(Erreur::Mode)?;
        let (de, vers) = (Grille { l, h }, self.image.grille);
        let source = de.decouper(pixels);
        let place = |i| tuile_decalee(&source, de, vers, i, pose.x, pose.y, 4);
        let calque = Calque {
            id: self.identifiant(),
            nom: pose.nom,
            tuiles: (0..vers.total()).map(place).collect(),
            visible: pose.visible,
            opacite: pose.opacite,
            mode,
        };
        self.image.calques.push(calque);
        let tuiles = self.image.calques.iter().flat_map(|c| &c.tuiles);
        if tuiles.flatten().count() > PILE_MAX {
            return Err(Erreur::Memoire);
        }
        Ok(())
    }

    pub fn prete(&mut self, actif: usize) {
        if self.image.calques.is_empty() {
            let grille = self.image.grille;
            let vide = Document::vide(grille.l, grille.h, "Fond", [0; 4], "");
            self.image = vide.image;
        }
        self.image.actif = actif.min(self.image.calques.len() - 1);
        self.etapes[0].image = self.image.clone();
        self.tout_salir();
    }

    // [DOC-20]
    pub fn cadre_calque(&self, n: usize) -> Option<Cadre> {
        let g = self.image.grille;
        let tuiles = &self.image.calques.get(n)?.tuiles;
        let pleines = (0..g.total()).filter(|i| tuiles[*i].is_some());
        let bords = pleines
            .map(|i| g.cadre(i))
            .map(|c| [c.x, c.y, c.x + c.l, c.y + c.h]);
        let bords = bords
            .reduce(|a, b| {
                [
                    a[0].min(b[0]),
                    a[1].min(b[1]),
                    a[2].max(b[2]),
                    a[3].max(b[3]),
                ]
            })
            .unwrap_or([0, 0, 1, 1]);
        Some(Cadre {
            x: bords[0],
            y: bords[1],
            l: bords[2] - bords[0],
            h: bords[3] - bords[1],
        })
    }

    pub fn pixels_calque(&self, n: usize) -> Vec<u8> {
        let g = self.image.grille;
        let Some(z) = self.cadre_calque(n) else {
            return Vec::new();
        };
        let mut pixels = vec![0; z.l * z.h * 4];
        for (i, t) in self.image.calques[n].tuiles.iter().enumerate() {
            let Some(t) = t else { continue };
            let c = g.cadre(i);
            for y in 0..c.h {
                let o = ((c.y - z.y + y) * z.l + c.x - z.x) * 4;
                let cible = pixels[o..o + c.l * 4].as_chunks_mut::<4>().0;
                for (d, s) in cible.iter_mut().zip(t[y * COTE * 4..].as_chunks::<4>().0) {
                    *d = separer(*s);
                }
            }
        }
        pixels
    }

    pub fn tout_salir(&mut self) {
        let g = self.image.grille;
        self.sales = (0..g.total()).map(|i| Some(g.cadre(i))).collect();
        self.masque_sale = vec![true; g.total()];
    }

    pub fn taille(&self) -> (usize, usize) {
        (self.image.grille.l, self.image.grille.h)
    }

    pub fn vue(&self) -> Vue<'_> {
        Vue {
            l: self.image.grille.l,
            h: self.image.grille.h,
            actif: self.image.actif,
            modifie: self.etapes[self.position].contenu != self.enregistree,
            position: self.position,
            selection: self.image.selection.as_ref().map(|s| s.cadre),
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
    pub(crate) fn remplacer(&mut self, image: Image) {
        let avant = std::mem::replace(&mut self.image, image);
        if avant.grille != self.image.grille {
            self.tout_salir();
            return;
        }
        for i in 0..self.sales.len() {
            if !empreinte(&avant, i).eq(empreinte(&self.image, i)) {
                self.sales[i] = Some(self.image.grille.cadre(i));
            }
            self.masque_sale[i] |= masque(&avant, i) != masque(&self.image, i);
        }
    }

    // [DOC-07]
    pub(crate) fn inscrire(&mut self, nom: &str, change: bool) {
        let id = self.identifiant();
        let contenu = if change {
            id
        } else {
            self.etapes[self.position].contenu
        };
        self.etapes.truncate(self.position + 1);
        self.etapes.push(Etape {
            id,
            contenu,
            nom: nom.into(),
            image: self.image.clone(),
        });
        self.elaguer(MEMOIRE_MAX);
        self.position = self.etapes.len() - 1;
    }

    pub fn salir_masque(&mut self) {
        self.masque_sale.fill(true);
    }

    pub(crate) fn reculer(&mut self) {
        self.position = self.position.saturating_sub(1);
    }

    // [DOC-08]
    fn elaguer(&mut self, memoire: usize) {
        let mut vues = HashSet::new();
        let mut masques = HashSet::new();
        let mut gardees = 0;
        for etape in self.etapes.iter().rev() {
            for tuile in etape.image.calques.iter().flat_map(|c| &c.tuiles).flatten() {
                vues.insert(Rc::as_ptr(tuile));
            }
            if let Some(s) = &etape.image.selection {
                masques.extend(s.tuiles.iter().flatten().map(Rc::as_ptr));
            }
            let poids = vues.len() * OCTETS + masques.len() * COTE * COTE;
            if gardees > 1 && (gardees == ETAPES_MAX || poids > memoire) {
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
        self.poser(image, etape);
    }

    pub(crate) fn poser(&mut self, image: Image, etape: &str) {
        self.remplacer(image);
        self.inscrire(etape, true);
    }

    pub fn aller(&mut self, position: usize) {
        self.abandonner();
        if let Some(etape) = self.etapes.get(position) {
            let image = etape.image.clone();
            self.position = position;
            self.remplacer(image);
        }
    }

    pub fn enregistre(&mut self) {
        self.enregistree = self.etapes[self.position].contenu;
    }

    // [DOC-09]
    pub fn commencer(&mut self, pinceau: Pinceau, p: [f32; 3]) -> Resultat {
        self.abandonner();
        let image = &self.image;
        if !image.calques[image.actif].visible {
            return Err(Erreur::Masque);
        }
        let modele = pinceau
            .copie
            .map(|c| Modele::nouveau(c, &image.calques, image.actif));
        let mut t = Trait::nouveau(pinceau, image.grille.total(), modele);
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
            self.inscrire(etape, true);
        }
    }

    // [DOC-10]
    fn finir_trait(&mut self) -> bool {
        let Some(t) = self.trace.take() else {
            return false;
        };
        let actif = self.image.actif;
        let selection = self.image.selection.clone();
        let mut change = false;
        for (i, tuile) in self.image.calques[actif].tuiles.iter_mut().enumerate() {
            let Some(couverture) = t.couverture(i) else {
                continue;
            };
            let masque = selection.as_ref().map(|s| s.tuiles[i].as_deref());
            if (tuile.is_none() && t.mode() == Mode::Effacer) || masque == Some(None) {
                continue;
            }
            let pixels = Rc::make_mut(tuile.get_or_insert_with(|| Rc::new(vec![0; OCTETS])));
            let masque = masque.flatten().map(Vec::as_slice);
            peindre(
                pixels.as_chunks_mut::<4>().0,
                couverture,
                masque,
                t.copie(i),
                &t,
            );
            change = true;
        }
        change
    }

    // [DOC-11]
    pub fn abandonner(&mut self) {
        self.salir_retouche();
        self.retouche = None;
        if std::mem::take(&mut self.tire)
            && let Some(f) = self.flottant.take()
        {
            for i in 0..self.sales.len() {
                if f.pixels() {
                    self.sales[i] = Some(self.image.grille.cadre(i));
                }
                self.masque_sale[i] = true;
            }
        }
        let Some(t) = self.trace.take() else { return };
        for i in 0..self.sales.len() {
            if t.couverture(i).is_some() {
                self.sales[i] = Some(self.image.grille.cadre(i));
            }
        }
    }

    pub(crate) fn encours(&self) -> Option<Encours<'_>> {
        let flottant = self.flottant.as_ref().filter(|f| self.tire && f.pixels());
        if self.trace.is_none() && flottant.is_none() && self.retouche.is_none() {
            return None;
        }
        Some(Encours {
            actif: self.image.actif,
            trace: self.trace.as_ref(),
            flottant,
            retouche: self.retouche.as_ref(),
            selection: self.image.selection.as_deref(),
        })
    }

    pub fn choisir(&mut self, n: usize) {
        if n < self.image.calques.len() && n != self.image.actif {
            self.finir_trait();
            self.flottant = None;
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
            self.inscrire(nom, true);
        }
    }

    // [DOC-12]
    fn choisir_zone(&mut self, zone: Option<Selection>, mode: Combinaison, etape: &str) {
        self.abandonner();
        let g = self.image.grille;
        let ancienne = self.image.selection.clone();
        let nouvelle = if mode == Combinaison::Remplacer {
            zone
        } else {
            Selection::combiner(g, ancienne.as_deref(), zone.as_ref(), mode)
        };
        if ancienne.is_none() && nouvelle.is_none() {
            return;
        }
        let mut image = self.image.clone();
        image.selection = nouvelle.map(Rc::new);
        self.remplacer(image);
        self.inscrire(etape, false);
    }

    pub fn selectionner(&mut self, points: &[[f32; 2]], mode: Combinaison, etape: &str) {
        let zone = Selection::polygone(self.image.grille, points);
        self.choisir_zone(zone, mode, etape);
    }

    pub fn baguette(&mut self, r: Recherche, mode: Combinaison, etape: &str) {
        let zone = self.zone(r);
        self.choisir_zone(zone, mode, etape);
    }

    pub fn tout_selectionner(&mut self, etape: &str) {
        let tout = Selection::tout(self.image.grille);
        self.choisir_zone(tout, Combinaison::Remplacer, etape);
    }

    pub fn deselectionner(&mut self, etape: &str) {
        self.choisir_zone(None, Combinaison::Remplacer, etape);
    }

    pub fn inverser(&mut self, etape: &str) {
        let g = self.image.grille;
        let actuelle = self.image.selection.clone();
        let tout = Selection::tout(g);
        let reste =
            Selection::combiner(g, tout.as_ref(), actuelle.as_deref(), Combinaison::Retirer);
        self.choisir_zone(reste, Combinaison::Remplacer, etape);
    }

    // [DOC-13]
    pub fn effacer(&mut self, etape: &str) -> Resultat {
        self.verifier_visible()?;
        self.changer(etape, |i| {
            let selection = i.selection.clone();
            for (n, t) in i.calques[i.actif].tuiles.iter_mut().enumerate() {
                *t = match (&t, &selection) {
                    (Some(t), Some(s)) => masquer(t, s.tuiles[n].as_ref(), false),
                    _ => None,
                };
            }
        });
        Ok(())
    }

    pub(crate) fn verifier_visible(&self) -> Resultat {
        if self.image.calques[self.image.actif].visible {
            Ok(())
        } else {
            Err(Erreur::Masque)
        }
    }

    // [DOC-14]
    fn teinter(&mut self, zone: &Selection, couleur: [u8; 4], mode: Mode, etape: &str) {
        let force = u32::from(couleur[3]);
        let source = premultiplier([couleur[0], couleur[1], couleur[2], 255]);
        let uni = Rc::new(source.repeat(COTE * COTE));
        self.changer(etape, |i| {
            let tuiles = i.calques[i.actif].tuiles.iter_mut();
            for (t, masque) in tuiles.zip(&zone.tuiles) {
                let Some(masque) = masque else { continue };
                let couvre = force == 255 && mode == Mode::Normal;
                if couvre && masque.iter().all(|m| *m == 255) {
                    *t = Some(uni.clone());
                    continue;
                }
                let t = Rc::make_mut(t.get_or_insert_with(|| Rc::new(vec![0; OCTETS])));
                let source = masque.iter().map(|m| (source, u32::from(*m)));
                fondre(t.as_chunks_mut::<4>().0, source, force, mode);
            }
        });
    }

    pub fn remplir(&mut self, r: Recherche, couleur: [u8; 4], mode: Mode, etape: &str) -> Resultat {
        self.verifier_visible()?;
        let zone = self.zone(r);
        let zone = match &self.image.selection {
            Some(s) => Selection::combiner(
                self.image.grille,
                Some(s),
                zone.as_ref(),
                Combinaison::Croiser,
            ),
            None => zone,
        };
        if let Some(zone) = zone {
            self.teinter(&zone, couleur, mode, etape);
        }
        Ok(())
    }

    pub fn remplir_selection(&mut self, couleur: [u8; 4], etape: &str) -> Resultat {
        self.verifier_visible()?;
        let tout = || Selection::tout(self.image.grille).map(Rc::new);
        if let Some(zone) = self.image.selection.clone().or_else(tout) {
            self.teinter(&zone, couleur, Mode::Normal, etape);
        }
        Ok(())
    }

    // [DOC-15]
    pub fn extraire(&self, fusion: bool) -> Option<(Cadre, Vec<u8>)> {
        let g = self.image.grille;
        let i = &self.image;
        let ensemble;
        let tuiles = if fusion {
            ensemble = fusionner(&i.calques, g.total());
            &ensemble
        } else {
            &i.calques[i.actif].tuiles
        };
        let c = i.selection.as_ref().map_or(
            Cadre {
                x: 0,
                y: 0,
                l: g.l,
                h: g.h,
            },
            |s| s.cadre,
        );
        let mut pixels = Vec::with_capacity(c.l * c.h * 4);
        let mut visible = false;
        for y in c.y..c.y + c.h {
            for x in c.x..c.x + c.l {
                let n = y / COTE * g.colonnes() + x / COTE;
                let o = y % COTE * COTE + x % COTE;
                let mut p = tuiles[n]
                    .as_ref()
                    .map_or([0; 4], |t| t.as_chunks::<4>().0[o]);
                if let Some(s) = &i.selection {
                    let m = s.tuiles[n].as_ref().map_or(0, |m| m[o]);
                    p = p.map(|v| crate::tuiles::mul(u32::from(v), u32::from(m)) as u8);
                }
                visible |= p[3] > 0;
                pixels.extend(separer(p));
            }
        }
        visible.then_some((c, pixels))
    }

    // [DOC-16]
    pub fn coller(
        &mut self,
        taille: (usize, usize),
        pixels: &[u8],
        position: (isize, isize),
        nom: &str,
        etape: &str,
    ) -> Resultat {
        self.poser_pixels(taille, pixels, position, Some(nom), false, etape)
    }

    // [DOC-17]
    pub fn ecrire(
        &mut self,
        taille: (usize, usize),
        pixels: &[u8],
        position: (isize, isize),
        nouveau: Option<&str>,
        etape: &str,
    ) -> Resultat {
        self.poser_pixels(taille, pixels, position, nouveau, true, etape)
    }

    fn poser_pixels(
        &mut self,
        (l, h): (usize, usize),
        pixels: &[u8],
        (x, y): (isize, isize),
        nouveau: Option<&str>,
        garder_selection: bool,
        etape: &str,
    ) -> Resultat {
        if l == 0 || h == 0 || pixels.len() != l * h * 4 {
            return Err(Erreur::Taille);
        }
        if nouveau.is_none() {
            self.verifier_visible()?;
        }
        let de = Grille { l, h };
        let source = de.decouper(pixels);
        let id = self.identifiant();
        self.changer(etape, |i| {
            let g = i.grille;
            let posees = (0..g.total()).map(|n| tuile_decalee(&source, de, g, n, x, y, 4));
            if let Some(nom) = nouveau {
                let calque = Calque {
                    id,
                    nom: nom.into(),
                    tuiles: posees.collect(),
                    visible: true,
                    opacite: 255,
                    mode: Mode::Normal,
                };
                i.actif += 1;
                i.calques.insert(i.actif, calque);
            } else {
                for (t, posee) in i.calques[i.actif].tuiles.iter_mut().zip(posees) {
                    match (t.as_mut(), posee) {
                        (Some(t), Some(p)) => {
                            let source = p.as_chunks::<4>().0.iter().map(|p| (*p, 255));
                            let t = Rc::make_mut(t).as_chunks_mut::<4>().0;
                            fondre(t, source, 255, Mode::Normal);
                        }
                        (None, Some(p)) => *t = Some(p),
                        _ => {}
                    }
                }
            }
            if !garder_selection {
                i.selection = None;
            }
        });
        Ok(())
    }
}

fn masque(image: &Image, i: usize) -> Option<*const Vec<u8>> {
    Some(Rc::as_ptr(image.selection.as_ref()?.tuiles[i].as_ref()?))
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
    use crate::transformation::Sens;

    const ROUGE: Pinceau = Pinceau {
        taille: 40.0,
        durete: 1.0,
        espacement: 0.12,
        couleur: [255, 0, 0, 255],
        mode: Mode::Normal,
        pixels: false,
        copie: None,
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
    fn les_calques_font_l_aller_retour() {
        let pose = |x, y, mode: &str| Pose {
            nom: "A".into(),
            x,
            y,
            visible: true,
            opacite: 90,
            mode: mode.into(),
        };
        let pixels = (0..300 * 20)
            .flat_map(|i| [(i % 251) as u8, (i % 83) as u8, 7, (i % 254) as u8 + 1])
            .collect::<Vec<_>>();
        let mut d = Document::pile(700, 600, "Ouverture");
        d.empiler(300, 20, &pixels, pose(290, 400, "multiply"))
            .unwrap();
        d.empiler(300, 20, &pixels, pose(-9000, 0, "hue")).unwrap();
        assert_eq!(
            d.empiler(3, 2, &pixels, pose(0, 0, "hue")),
            Err(Erreur::Taille)
        );
        assert_eq!(
            d.empiler(300, 20, &pixels, pose(0, 0, "x")),
            Err(Erreur::Mode)
        );
        d.prete(9);
        assert_eq!(
            (d.image.actif, d.vue().modifie, d.etapes.len()),
            (1, false, 1)
        );
        let z = d.cadre_calque(0).unwrap();
        assert_eq!((z.x, z.y, z.l, z.h), (256, 256, 444, 256));
        assert_eq!(d.pixels_calque(1), [0; 4]);
        let sortis = d.pixels_calque(0);
        let mut e = Document::pile(700, 600, "Ouverture");
        e.empiler(z.l, z.h, &sortis, pose(256, 256, "multiply"))
            .unwrap();
        e.prete(0);
        assert!(e.pixels_calque(0) == sortis);
        assert_eq!(e.aplatie(), {
            d.image.calques.truncate(1);
            d.aplatie()
        });
        let mut vide = Document::pile(5, 5, "Ouverture");
        vide.prete(0);
        assert_eq!(vide.image.calques.len(), 1);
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

    fn carre(x: f32, y: f32, c: f32) -> [[f32; 2]; 4] {
        [[x, y], [x + c, y], [x + c, y + c], [x, y + c]]
    }

    fn recherche(x: usize, y: usize, contigu: bool) -> Recherche {
        Recherche {
            x,
            y,
            tolerance: 10,
            contigu,
            image: false,
        }
    }

    fn suivre(d: &mut Document, image: &mut [u8], nom: &str) {
        appliquer(d, image);
        assert!(image == complet(d), "{nom}");
    }

    #[test]
    fn la_selection_limite_le_dessin_et_ne_salit_pas_l_image() {
        let mut d = blanche(600, 400);
        let mut image = complet(&mut d);
        d.selectionner(&carre(200.0, 100.0, 100.0), Combinaison::Remplacer, "S");
        assert!(!d.vue().modifie);
        d.commencer(ROUGE, [180.0, 150.0, 1.0]).unwrap();
        d.vers([500.0, 150.0, 1.0]);
        appliquer(&mut d, &mut image);
        d.finir("Pinceau");
        suivre(&mut d, &mut image, "trait");
        assert_eq!(pixel(&d, 199, 150), [255; 4]);
        assert_eq!(pixel(&d, 200, 150), [255, 0, 0, 255]);
        assert_eq!(pixel(&d, 299, 150), [255, 0, 0, 255]);
        assert_eq!(pixel(&d, 300, 150), [255; 4]);
        d.effacer("Effacer").unwrap();
        assert_eq!((pixel(&d, 250, 110)[3], pixel(&d, 310, 110)[3]), (0, 255));
        d.inverser("Inverser");
        d.remplir_selection([0, 0, 255, 255], "Remplir").unwrap();
        assert_eq!(
            (pixel(&d, 250, 110)[3], pixel(&d, 310, 110)),
            (0, [0, 0, 255, 255])
        );
        suivre(&mut d, &mut image, "remplir");
        d.deselectionner("Rien");
        assert!(d.vue().selection.is_none());
        let n = d.vue().etapes.len();
        d.deselectionner("Rien");
        assert_eq!(d.vue().etapes.len(), n);
    }

    #[test]
    fn deplacer_garde_ce_qui_est_dessous() {
        let mut d = blanche(700, 500);
        trait_(&mut d, ROUGE, &[[100.0, 100.0, 1.0]]);
        trait_(&mut d, ROUGE, &[[400.0, 300.0, 1.0]]);
        let mut image = complet(&mut d);
        d.selectionner(&carre(70.0, 70.0, 60.0), Combinaison::Remplacer, "S");
        d.saisir(true, false).unwrap();
        d.tirer(120, 90);
        appliquer(&mut d, &mut image);
        d.tirer(300, 200);
        appliquer(&mut d, &mut image);
        d.lacher("Déplacer", false);
        suivre(&mut d, &mut image, "premier");
        assert_eq!(pixel(&d, 100, 100), [0; 4]);
        assert_eq!(pixel(&d, 372, 272), [255; 4]);
        d.saisir(true, false).unwrap();
        d.tirer(0, 130);
        d.lacher("Déplacer", true);
        suivre(&mut d, &mut image, "second");
        assert_eq!(pixel(&d, 400, 300), [255, 0, 0, 255]);
        assert_eq!(pixel(&d, 400, 430), [255, 0, 0, 255]);
        let c = d.vue().selection.unwrap();
        assert_eq!([c.x, c.y, c.l, c.h], [370, 400, 60, 60]);
        let n = d.vue().etapes.len();
        for _ in 0..3 {
            d.saisir(true, false).unwrap();
            d.tirer(1, 0);
            d.lacher("Déplacer", true);
        }
        assert_eq!(d.vue().etapes.len(), n);
        d.saisir(true, false).unwrap();
        d.tirer(50, 50);
        appliquer(&mut d, &mut image);
        d.abandonner();
        suivre(&mut d, &mut image, "abandon");
        d.aller(0);
        suivre(&mut d, &mut image, "début");
    }

    #[test]
    fn deplacer_un_calque_ou_seulement_la_selection() {
        let mut d = blanche(300, 300);
        assert_eq!(d.saisir(false, false), Err(Erreur::SansSelection));
        d.saisir(true, false).unwrap();
        d.tirer(-20, 280);
        d.lacher("Déplacer", false);
        assert_eq!(
            (pixel(&d, 10, 290), pixel(&d, 285, 290)),
            ([255; 4], [0; 4])
        );
        d.aller(0);
        d.selectionner(&carre(10.0, 10.0, 20.0), Combinaison::Remplacer, "S");
        d.saisir(false, false).unwrap();
        d.tirer(5, 6);
        d.lacher("Sélection", false);
        let c = d.vue().selection.unwrap();
        assert_eq!([c.x, c.y], [15, 16]);
        assert_eq!(pixel(&d, 12, 12), [255; 4]);
        assert!(!d.vue().modifie);
    }

    #[test]
    fn remplir_s_arrete_aux_contours() {
        let mut d = blanche(700, 600);
        let mur = Pinceau {
            taille: 6.0,
            pixels: true,
            couleur: [0, 0, 0, 255],
            ..ROUGE
        };
        let coins = [
            [100.0, 100.0, 1.0],
            [600.0, 100.0, 1.0],
            [600.0, 500.0, 1.0],
        ];
        let fin = [[100.0, 500.0, 1.0], [100.0, 100.0, 1.0]];
        trait_(&mut d, mur, &[&coins[..], &fin[..]].concat());
        let vert = [0, 200, 0, 255];
        d.remplir(recherche(300, 300, true), vert, Mode::Normal, "R")
            .unwrap();
        for (x, y) in [(110, 110), (590, 490), (300, 256), (256, 300)] {
            assert_eq!(pixel(&d, x, y), vert);
        }
        assert_eq!(pixel(&d, 50, 50), [255; 4]);
        assert_eq!(pixel(&d, 100, 300), [0, 0, 0, 255]);
        d.baguette(recherche(0, 0, false), Combinaison::Remplacer, "B");
        let c = d.vue().selection.unwrap();
        assert_eq!([c.x, c.y, c.l, c.h], [0, 0, 700, 600]);
        d.remplir(recherche(300, 300, true), [9, 9, 9, 255], Mode::Normal, "R")
            .unwrap();
        assert_eq!(pixel(&d, 300, 300), vert);
    }

    #[test]
    fn copier_puis_coller() {
        let mut d = blanche(400, 300);
        trait_(&mut d, ROUGE, &[[100.0, 100.0, 1.0]]);
        d.selectionner(&carre(90.0, 90.0, 30.0), Combinaison::Remplacer, "S");
        let (c, pixels) = d.extraire(false).unwrap();
        assert_eq!([c.x, c.y, c.l, c.h], [90, 90, 30, 30]);
        d.coller((30, 30), &pixels, (250, 280), "Copie", "Coller")
            .unwrap();
        assert_eq!(pixel(&d, 260, 290), [255, 0, 0, 255]);
        assert_eq!(d.vue().calques.len(), 2);
        assert!(d.coller((30, 31), &pixels, (0, 0), "x", "x").is_err());
        d.aller(1);
        d.selectionner(&carre(0.0, 0.0, 5.0), Combinaison::Remplacer, "S");
        d.ecrire((30, 30), &pixels, (-20, 200), None, "Texte")
            .unwrap();
        assert_eq!(pixel(&d, 0, 215), [255, 0, 0, 255]);
        assert_eq!(
            (d.vue().calques.len(), d.vue().selection.is_some()),
            (1, true)
        );
        d.ajouter("Vide", "x");
        assert!(d.extraire(false).is_none());
        assert!(d.extraire(true).is_some());
    }

    #[test]
    fn transformer_l_image() {
        let (l, h) = (300, 270);
        let pixels = (0..l * h)
            .flat_map(|i| [(i % l % 256) as u8, (i / l % 256) as u8, (i % 7) as u8, 255])
            .collect::<Vec<_>>();
        let mut d = Document::importer(l, h, &pixels, "Fond", "Ouvrir").unwrap();
        d.tourner(Sens::Droite, "x").unwrap();
        assert_eq!(d.taille(), (h, l));
        assert_eq!(pixel(&d, h - 1, 0), [0, 0, 0, 255]);
        d.tourner(Sens::Gauche, "x").unwrap();
        assert!(d.aplatie() == pixels);
        d.tourner(Sens::Demi, "x").unwrap();
        d.tourner(Sens::Horizontal, "x").unwrap();
        d.retourner_calque(Sens::Vertical, "x").unwrap();
        assert!(d.aplatie() == pixels);
        d.recadrer(20, 30, 100, 90, "x").unwrap();
        assert_eq!(
            (d.taille(), pixel(&d, 0, 0)[..2].to_vec()),
            ((100, 90), vec![20, 30])
        );
        d.recadrer(-10, -10, 300, 200, "x").unwrap();
        assert_eq!((pixel(&d, 5, 5), pixel(&d, 10, 10)[0]), ([0; 4], 20));
        assert_eq!(pixel(&d, 110, 50), [0; 4]);
        assert!(d.recadrer(0, 0, 0, 5, "x").is_err());
    }

    #[test]
    fn redimensionner_garde_l_aspect() {
        let mut d = blanche(400, 200);
        d.ajouter("Rond", "x");
        let grand = Pinceau {
            taille: 120.0,
            ..ROUGE
        };
        trait_(&mut d, grand, &[[200.0, 100.0, 1.0]]);
        for net in [false, true] {
            d.redimensionner(100, 50, net, "x").unwrap();
            assert_eq!(d.taille(), (100, 50));
            assert_eq!(
                (pixel(&d, 50, 25), pixel(&d, 5, 5)),
                ([255, 0, 0, 255], [255; 4])
            );
            let p = d.vue().position;
            d.aller(p - 1);
            assert_eq!(d.taille(), (400, 200));
        }
        d.redimensionner(1200, 600, false, "x").unwrap();
        assert_eq!(pixel(&d, 600, 300), [255, 0, 0, 255]);
    }

    #[test]
    fn hors_image_sans_effet() {
        let mut d = blanche(300, 300);
        complet(&mut d);
        trait_(&mut d, ROUGE, &[[-500.0, 900.0, 1.0]]);
        assert!(d.propre(TOUT));
    }
}
