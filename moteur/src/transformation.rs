use crate::COTE;
use crate::document::{Document, Erreur, Image};
use crate::tuiles::{Grille, OCTETS, Tuile, tuile_decalee};
use fast_image_resize::images::{Image as Toile, ImageRef};
use fast_image_resize::{FilterType, PixelType, ResizeAlg, ResizeOptions, Resizer};
use std::rc::Rc;

// [TRA-01]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Sens {
    Droite,
    Gauche,
    Demi,
    Horizontal,
    Vertical,
}

impl Sens {
    pub fn lire(nom: &str) -> Option<Sens> {
        Some(match nom {
            "droite" => Sens::Droite,
            "gauche" => Sens::Gauche,
            "demi" => Sens::Demi,
            "horizontal" => Sens::Horizontal,
            "vertical" => Sens::Vertical,
            _ => return None,
        })
    }

    fn grille(self, g: Grille) -> Grille {
        match self {
            Sens::Droite | Sens::Gauche => Grille { l: g.h, h: g.l },
            _ => g,
        }
    }

    // [TRA-02]
    fn origine(self, g: Grille, x: usize, y: usize) -> (usize, usize) {
        match self {
            Sens::Droite => (y, g.h - 1 - x),
            Sens::Gauche => (g.l - 1 - y, x),
            Sens::Demi => (g.l - 1 - x, g.h - 1 - y),
            Sens::Horizontal => (g.l - 1 - x, y),
            Sens::Vertical => (x, g.h - 1 - y),
        }
    }
}

// [TRA-03]
fn tourner(tuiles: &[Option<Tuile>], de: Grille, sens: Sens) -> Vec<Option<Tuile>> {
    let vers = sens.grille(de);
    (0..vers.total())
        .map(|i| {
            let c = vers.cadre(i);
            let mut t: Option<Vec<u8>> = None;
            for y in 0..c.h {
                for x in 0..c.l {
                    let (sx, sy) = sens.origine(de, c.x + x, c.y + y);
                    let Some(s) = &tuiles[sy / COTE * de.colonnes() + sx / COTE] else {
                        continue;
                    };
                    let p = s.as_chunks::<4>().0[sy % COTE * COTE + sx % COTE];
                    if p[3] > 0 {
                        let t = t.get_or_insert_with(|| vec![0; OCTETS]);
                        t.as_chunks_mut::<4>().0[y * COTE + x] = p;
                    }
                }
            }
            t.map(Rc::new)
        })
        .collect()
}

// [TRA-04]
fn redessiner(
    tuiles: &[Option<Tuile>],
    de: Grille,
    vers: Grille,
    net: bool,
) -> Result<Vec<Option<Tuile>>, Erreur> {
    if tuiles.iter().all(Option::is_none) {
        return Ok(vec![None; vers.total()]);
    }
    let mut pixels = vec![0; de.l * de.h * 4];
    for (i, t) in tuiles.iter().enumerate() {
        let (Some(t), c) = (t, de.cadre(i)) else {
            continue;
        };
        for y in 0..c.h {
            let d = ((c.y + y) * de.l + c.x) * 4;
            let o = y * COTE * 4;
            pixels[d..d + c.l * 4].copy_from_slice(&t[o..o + c.l * 4]);
        }
    }
    let source = ImageRef::new(de.l as u32, de.h as u32, &pixels, PixelType::U8x4);
    let mut cible = Toile::new(vers.l as u32, vers.h as u32, PixelType::U8x4);
    let methode = if net {
        ResizeAlg::Nearest
    } else {
        ResizeAlg::Convolution(FilterType::Lanczos3)
    };
    let options = ResizeOptions::new().resize_alg(methode).use_alpha(false);
    Resizer::new()
        .resize(&source.map_err(|_| Erreur::Taille)?, &mut cible, &options)
        .map_err(|_| Erreur::Taille)?;
    let mut pixels = cible.into_vec();
    for p in pixels.as_chunks_mut::<4>().0 {
        for k in 0..3 {
            p[k] = p[k].min(p[3]);
        }
    }
    Ok(vers.ranger(&pixels))
}

impl Document {
    fn refondre(
        &mut self,
        grille: Grille,
        etape: &str,
        f: impl Fn(&[Option<Tuile>], Grille) -> Result<Vec<Option<Tuile>>, Erreur>,
    ) -> Result<(), Erreur> {
        let mut image: Image = self.image.clone();
        for calque in &mut image.calques {
            calque.tuiles = f(&calque.tuiles, self.image.grille)?;
        }
        image.grille = grille;
        image.selection = None;
        self.poser(image, etape);
        Ok(())
    }

    // [TRA-05]
    pub fn recadrer(
        &mut self,
        x: isize,
        y: isize,
        l: usize,
        h: usize,
        etape: &str,
    ) -> Result<(), Erreur> {
        if l == 0 || h == 0 {
            return Err(Erreur::Taille);
        }
        let vers = Grille { l, h };
        self.refondre(vers, etape, |t, de| {
            let decalee = |i| tuile_decalee(t, de, vers, i, -x, -y, 4);
            Ok((0..vers.total()).map(decalee).collect())
        })
    }

    pub fn tourner(&mut self, sens: Sens, etape: &str) -> Result<(), Erreur> {
        let vers = sens.grille(self.image.grille);
        self.refondre(vers, etape, |t, de| Ok(tourner(t, de, sens)))
    }

    // [TRA-06]
    pub fn retourner_calque(&mut self, sens: Sens, etape: &str) -> Result<(), Erreur> {
        if !matches!(sens, Sens::Horizontal | Sens::Vertical) {
            return Err(Erreur::Taille);
        }
        let mut image = self.image.clone();
        let calque = &mut image.calques[image.actif];
        calque.tuiles = tourner(&calque.tuiles, image.grille, sens);
        self.poser(image, etape);
        Ok(())
    }

    pub fn redimensionner(
        &mut self,
        l: usize,
        h: usize,
        net: bool,
        etape: &str,
    ) -> Result<(), Erreur> {
        if l == 0 || h == 0 {
            return Err(Erreur::Taille);
        }
        let vers = Grille { l, h };
        self.refondre(vers, etape, |t, de| redessiner(t, de, vers, net))
    }
}
