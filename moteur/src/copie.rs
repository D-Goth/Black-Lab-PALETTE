use crate::COTE;
use crate::document::Calque;
use crate::rendu::reunir;
use crate::tuiles::{Grille, Tuile, tuile_decalee};

// [CLO-01]
#[derive(Clone, Copy, Debug)]
pub struct Copie {
    pub dx: isize,
    pub dy: isize,
    pub image: bool,
}

// [CLO-02]
pub struct Modele {
    copie: Copie,
    calques: Vec<Calque>,
    lues: Vec<bool>,
    source: Vec<Option<Tuile>>,
    tuiles: Vec<Option<Tuile>>,
}

impl Modele {
    pub fn nouveau(copie: Copie, calques: &[Calque], actif: usize) -> Modele {
        let calques = if copie.image {
            calques.to_vec()
        } else {
            let mut seul = calques[actif].clone();
            seul.opacite = 255;
            vec![seul]
        };
        let total = calques[0].tuiles.len();
        Modele {
            copie,
            calques,
            lues: vec![false; total],
            source: vec![None; total],
            tuiles: vec![None; total],
        }
    }

    // [CLO-03]
    pub fn preparer(&mut self, g: Grille, i: usize) {
        let c = g.cadre(i);
        let Copie { dx, dy, .. } = self.copie;
        let bandes = |debut: usize, d: isize, max: usize| {
            let a = (debut as isize - d).clamp(0, max as isize) as usize;
            let b = (debut as isize - d + COTE as isize).clamp(0, max as isize) as usize;
            a / COTE..b.div_ceil(COTE)
        };
        for ty in bandes(c.y, dy, g.h) {
            for tx in bandes(c.x, dx, g.l) {
                let k = ty * g.colonnes() + tx;
                if !std::mem::replace(&mut self.lues[k], true) {
                    self.source[k] = reunir(&self.calques, k);
                }
            }
        }
        self.tuiles[i] = tuile_decalee(&self.source, g, g, i, dx, dy, 4);
    }

    pub fn tuile(&self, i: usize) -> Option<&Tuile> {
        self.tuiles[i].as_ref()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::document::Document;
    use crate::fusion::Mode;
    use crate::pinceau::Pinceau;

    fn tampon(dx: isize, dy: isize, image: bool, force: u8) -> Pinceau {
        Pinceau {
            taille: 60.0,
            durete: 1.0,
            espacement: 0.1,
            couleur: [0, 0, 0, force],
            mode: Mode::Normal,
            pixels: false,
            copie: Some(Copie { dx, dy, image }),
        }
    }

    fn motif(l: usize, h: usize) -> Document {
        let pixels = (0..l * h)
            .flat_map(|i| [(i % l / 3) as u8, (i / l / 3) as u8, 77, 255])
            .collect::<Vec<_>>();
        Document::importer(l, h, &pixels, "Fond", "Ouverture").unwrap()
    }

    fn poser(d: &mut Document, p: Pinceau, points: &[[f32; 2]]) {
        d.commencer(p, [points[0][0], points[0][1], 1.0]).unwrap();
        for q in &points[1..] {
            d.vers([q[0], q[1], 1.0]);
        }
        d.finir("Tampon");
    }

    #[test]
    fn recopie_la_source_a_travers_les_tuiles() {
        let mut d = motif(700, 600);
        poser(
            &mut d,
            tampon(300, -220, false, 255),
            &[[500.0, 256.0], [530.0, 256.0]],
        );
        for (x, y) in [(500, 250), (511, 256), (513, 270), (530, 240)] {
            let attendu = [((x - 300) / 3) as u8, ((y + 220) / 3) as u8, 77, 255];
            assert_eq!(d.couleur(x, y).unwrap(), attendu);
        }
        assert_eq!(d.couleur(600, 256).unwrap()[0], 200);
    }

    #[test]
    fn la_copie_ne_se_recopie_pas_elle_meme() {
        let mut d = motif(700, 300);
        poser(
            &mut d,
            tampon(20, 0, false, 255),
            &[[100.0, 100.0], [400.0, 100.0]],
        );
        assert_eq!(d.couleur(399, 100).unwrap()[0], (379 / 3) as u8);
    }

    #[test]
    fn lit_le_calque_ou_l_image_entiere() {
        for (image, force, attendu) in [(false, 255, 0), (true, 255, 255), (true, 128, 128)] {
            let mut d = motif(600, 300);
            d.ajouter("Calque", "Ajouter");
            poser(&mut d, tampon(200, 0, image, force), &[[400.0, 100.0]]);
            let pixels = d.pixels_calque(1);
            let c = d.cadre_calque(1).unwrap();
            let alpha = if pixels.len() > 4 {
                pixels[((100 - c.y) * c.l + 400 - c.x) * 4 + 3]
            } else {
                0
            };
            assert_eq!(alpha, attendu, "{image} {force}");
        }
    }

    #[test]
    fn hors_de_l_image_rien_n_est_copie() {
        let mut d = motif(300, 300);
        let avant = d.aplatie();
        poser(&mut d, tampon(290, 0, false, 255), &[[200.0, 100.0]]);
        assert!(d.aplatie() == avant);
    }
}
