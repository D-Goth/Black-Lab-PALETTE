use crate::document::{Document, Erreur};
use crate::fusion::{Mode, fondre};
use crate::selection::Selection;
use crate::tuiles::{Cadre, Grille, Tuile, mul, tuile_decalee};
use std::rc::Rc;

// [DEP-01]
pub struct Flottant {
    pub etape: u32,
    pub clavier: bool,
    grille: Grille,
    base: Vec<Option<Tuile>>,
    pixels: Option<Vec<Option<Tuile>>>,
    selection: Option<Rc<Selection>>,
    pub dx: isize,
    pub dy: isize,
    depart: (isize, isize),
}

// [DEP-02]
pub fn masquer(t: &Tuile, masque: Option<&Tuile>, garder: bool) -> Option<Tuile> {
    let Some(masque) = masque else {
        return (!garder).then(|| t.clone());
    };
    let mut t = t.as_ref().clone();
    let mut visible = false;
    for (p, m) in t.as_chunks_mut::<4>().0.iter_mut().zip(masque.iter()) {
        let m = u32::from(if garder { *m } else { 255 - *m });
        for v in p.iter_mut() {
            *v = mul(u32::from(*v), m) as u8;
        }
        visible |= p[3] > 0;
    }
    visible.then(|| Rc::new(t))
}

impl Flottant {
    pub fn pixels(&self) -> bool {
        self.pixels.is_some()
    }

    // [DEP-03]
    pub fn tuile(&self, i: usize) -> Option<Tuile> {
        let g = self.grille;
        let base = self.base[i].as_ref();
        let dessus = self
            .pixels
            .as_ref()
            .and_then(|p| tuile_decalee(p, g, g, i, self.dx, self.dy, 4));
        match (base, dessus) {
            (Some(base), Some(dessus)) => {
                let mut t = base.as_ref().clone();
                let source = dessus.as_chunks::<4>().0.iter().map(|p| (*p, 255));
                fondre(t.as_chunks_mut::<4>().0, source, 255, Mode::Normal);
                Some(Rc::new(t))
            }
            (base, dessus) => dessus.or_else(|| base.cloned()),
        }
    }

    pub fn masque(&self, i: usize) -> Option<Tuile> {
        let s = self.selection.as_ref()?;
        tuile_decalee(&s.tuiles, self.grille, self.grille, i, self.dx, self.dy, 1)
    }

    // [DEP-04]
    fn touche(&self, i: usize, (dx, dy): (isize, isize)) -> bool {
        let c = self.grille.cadre(i);
        let z = self.selection.as_ref().map_or(
            Cadre {
                x: 0,
                y: 0,
                l: self.grille.l,
                h: self.grille.h,
            },
            |s| s.cadre,
        );
        let croise = |a: usize, n: usize, b: usize, m: usize, d: isize| {
            (a as isize) < b as isize + d + m as isize && b as isize + d < (a + n) as isize
        };
        croise(c.x, c.l, z.x, z.l, dx) && croise(c.y, c.h, z.y, z.h, dy)
    }
}

impl Document {
    // [DEP-05]
    pub fn saisir(&mut self, pixels: bool, copie: bool) -> Result<(), Erreur> {
        self.abandonner();
        let image = &self.image;
        let calque = &image.calques[image.actif];
        if pixels && !calque.visible {
            return Err(Erreur::Masque);
        }
        if !pixels && image.selection.is_none() {
            return Err(Erreur::SansSelection);
        }
        if let Some(f) = &mut self.flottant
            && f.etape == self.etapes[self.position].id
            && f.pixels() == pixels
            && !copie
        {
            f.depart = (f.dx, f.dy);
            self.tire = true;
            return Ok(());
        }
        let selection = image.selection.clone();
        let couper = |garder: bool| {
            let tuiles = calque.tuiles.iter().enumerate();
            tuiles
                .map(|(i, t)| {
                    let t = t.as_ref()?;
                    match &selection {
                        Some(s) => masquer(t, s.tuiles[i].as_ref(), garder),
                        None => garder.then(|| t.clone()),
                    }
                })
                .collect::<Vec<_>>()
        };
        let flottant = Flottant {
            etape: 0,
            clavier: false,
            grille: image.grille,
            base: if pixels && !copie {
                couper(false)
            } else {
                calque.tuiles.clone()
            },
            pixels: pixels.then(|| couper(true)),
            selection,
            dx: 0,
            dy: 0,
            depart: (0, 0),
        };
        self.flottant = Some(flottant);
        self.tire = true;
        Ok(())
    }

    // [DEP-06]
    pub fn tirer(&mut self, dx: isize, dy: isize) {
        if !self.tire {
            return;
        }
        let Some(f) = &mut self.flottant else { return };
        let avant = (f.dx, f.dy);
        let apres = (f.depart.0 + dx, f.depart.1 + dy);
        if avant == apres {
            return;
        }
        (f.dx, f.dy) = apres;
        for i in 0..self.sales.len() {
            if f.touche(i, avant) || f.touche(i, apres) || f.touche(i, (0, 0)) {
                if f.pixels() {
                    self.sales[i] = Some(f.grille.cadre(i));
                }
                self.masque_sale[i] = true;
            }
        }
    }

    // [DEP-07]
    pub fn lacher(&mut self, etape: &str, clavier: bool) {
        if !std::mem::take(&mut self.tire) {
            return;
        }
        let Some(mut f) = self.flottant.take() else {
            return;
        };
        if (f.dx, f.dy) == f.depart {
            self.flottant = (f.etape != 0).then_some(f);
            return;
        }
        let suite = clavier && f.clavier;
        let mut image = self.image.clone();
        if f.pixels() {
            let actif = image.actif;
            for (i, t) in image.calques[actif].tuiles.iter_mut().enumerate() {
                if f.touche(i, f.depart) || f.touche(i, (f.dx, f.dy)) || f.touche(i, (0, 0)) {
                    *t = f.tuile(i);
                }
            }
        }
        if let Some(s) = &f.selection {
            image.selection = s.decalee(f.grille, f.dx, f.dy).map(Rc::new);
        }
        let change = f.pixels();
        self.remplacer(image);
        if suite {
            self.reculer();
        }
        self.inscrire(etape, change);
        f.etape = self.etapes[self.position].id;
        f.clavier = clavier;
        self.flottant = Some(f);
    }
}
