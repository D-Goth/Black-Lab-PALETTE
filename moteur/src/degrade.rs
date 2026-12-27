use crate::COTE;
use crate::fusion::{Mode, fondre};
use crate::tuiles::{Cadre, OCTETS, Tuile, premultiplier};
use serde::Deserialize;
use std::rc::Rc;

// [DEG-01]
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Forme {
    Lineaire,
    Miroir,
    Radial,
    Losange,
    Conique,
}

#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Degrade {
    pub forme: Forme,
    pub de: [f32; 2],
    pub a: [f32; 2],
    pub couleurs: [u32; 2],
    pub mode: String,
}

const PAS: usize = 4096;

// [DEG-02]
pub struct Rampe {
    forme: Forme,
    de: [f32; 2],
    axe: [f32; 2],
    mode: Mode,
    table: Vec<[u16; 4]>,
}

impl Degrade {
    pub fn preparer(&self) -> Option<Rampe> {
        let mode = Mode::lire(&self.mode)?;
        let d = [self.a[0] - self.de[0], self.a[1] - self.de[1]];
        let carre = (d[0] * d[0] + d[1] * d[1]).max(1e-6);
        let [un, deux] = self
            .couleurs
            .map(|c| premultiplier(c.to_be_bytes()).map(f32::from));
        let table = (0..=PAS)
            .map(|i| {
                let t = i as f32 / PAS as f32;
                std::array::from_fn(|k| ((un[k] + (deux[k] - un[k]) * t) * 256.0).round() as u16)
            })
            .collect();
        Some(Rampe {
            forme: self.forme,
            de: self.de,
            axe: d.map(|v| v / carre),
            mode,
            table,
        })
    }
}

impl Rampe {
    // [DEG-03]
    fn placer(&self, x: usize, y: usize, ligne: &mut [f32; COTE]) {
        let [ax, ay] = self.axe;
        let py = y as f32 + 0.5 - self.de[1];
        for (i, t) in ligne.iter_mut().enumerate() {
            let px = (x + i) as f32 + 0.5 - self.de[0];
            let u = px * ax + py * ay;
            let v = py * ax - px * ay;
            *t = match self.forme {
                Forme::Lineaire => u,
                Forme::Miroir => u.abs(),
                Forme::Losange => u.abs() + v.abs(),
                Forme::Radial => (px * px + py * py).sqrt() * (ax * ax + ay * ay).sqrt(),
                Forme::Conique => angle(u, v.abs()) / std::f32::consts::PI,
            };
        }
    }

    // [DEG-04]
    pub fn appliquer(&self, origine: Option<&Tuile>, c: Cadre) -> Option<Tuile> {
        if origine.is_none() && self.mode == Mode::Effacer {
            return None;
        }
        let mut tuile = origine.map_or_else(|| vec![0; OCTETS], |t| t.as_ref().clone());
        let mut lieux = [0.0; COTE];
        let mut couleurs = [[0; 4]; COTE];
        let lignes = tuile.as_chunks_mut::<4>().0.as_chunks_mut::<COTE>().0;
        for (y, ligne) in lignes.iter_mut().enumerate().take(c.h) {
            self.placer(c.x, c.y + y, &mut lieux);
            for (x, (p, t)) in couleurs.iter_mut().zip(&lieux).enumerate() {
                let teinte = self.table[(t.clamp(0.0, 1.0) * PAS as f32 + 0.5) as usize];
                let seuil = trame(x, y);
                *p = teinte.map(|v| ((v + seuil) >> 8) as u8);
            }
            let source = couleurs.iter().take(c.l).map(|p| (*p, 255));
            fondre(ligne, source, 255, self.mode);
        }
        Some(Rc::new(tuile))
    }
}

// [DEG-05]
fn angle(x: f32, y: f32) -> f32 {
    let (petit, grand) = (x.abs().min(y), x.abs().max(y));
    if grand == 0.0 {
        return 0.0;
    }
    let r = petit / grand;
    let s = r * r;
    let a = ((-0.046_496_475 * s + 0.159_314_22) * s - 0.327_622_76) * s * r + r;
    let a = if y > x.abs() {
        std::f32::consts::FRAC_PI_2 - a
    } else {
        a
    };
    if x < 0.0 { std::f32::consts::PI - a } else { a }
}

// [DEG-06]
fn trame(x: usize, y: usize) -> u16 {
    const BAYER: [[u8; 8]; 8] = [
        [0, 32, 8, 40, 2, 34, 10, 42],
        [48, 16, 56, 24, 50, 18, 58, 26],
        [12, 44, 4, 36, 14, 46, 6, 38],
        [60, 28, 52, 20, 62, 30, 54, 22],
        [3, 35, 11, 43, 1, 33, 9, 41],
        [51, 19, 59, 27, 49, 17, 57, 25],
        [15, 47, 7, 39, 13, 45, 5, 37],
        [63, 31, 55, 23, 61, 29, 53, 21],
    ];
    u16::from(BAYER[y % 8][x % 8]) * 4 + 2
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::document::Document;
    use crate::retouche::Effet;

    const NOIR: u32 = 0x0000_00ff;
    const BLANC: u32 = 0xffff_ffff;

    fn tracer(d: &mut Document, forme: Forme, couleurs: [u32; 2], mode: &str) {
        let effet = Effet::Degrade(Degrade {
            forme,
            de: [300.0, 200.0],
            a: [400.0, 200.0],
            couleurs,
            mode: mode.into(),
        });
        d.retoucher(&effet).unwrap();
        d.valider("Dégradé");
    }

    fn lu(d: &Document, x: usize, y: usize) -> u8 {
        d.couleur(x, y).unwrap()[0]
    }

    #[test]
    fn chaque_forme_va_du_debut_a_la_fin() {
        for (forme, points) in [
            (
                Forme::Lineaire,
                [(100, 20, 0), (350, 390, 128), (500, 9, 255)],
            ),
            (
                Forme::Miroir,
                [(250, 20, 128), (350, 390, 128), (100, 9, 255)],
            ),
            (
                Forme::Radial,
                [(300, 150, 128), (260, 230, 128), (300, 20, 255)],
            ),
            (
                Forme::Losange,
                [(300, 150, 128), (275, 225, 128), (400, 300, 255)],
            ),
            (
                Forme::Conique,
                [(450, 200, 0), (300, 50, 128), (100, 200, 255)],
            ),
        ] {
            let mut d = Document::vide(600, 400, "Fond", [9, 9, 9, 255], "Nouvelle");
            tracer(&mut d, forme, [NOIR, BLANC], "source-over");
            for (x, y, attendu) in points {
                let v = lu(&d, x, y);
                assert!(v.abs_diff(attendu) <= 3, "{forme:?} {x} {y} {v}");
            }
        }
    }

    #[test]
    fn une_seule_couleur_reste_unie() {
        for c in [0x1234_56ff, 0x8844_2280] {
            let mut d = Document::vide(300, 300, "Fond", [0; 4], "Nouvelle");
            tracer(&mut d, Forme::Radial, [c, c], "source-over");
            let r = d.aplatie();
            let premier = r.as_chunks::<4>().0[0];
            assert_eq!(premier[3], c.to_be_bytes()[3]);
            assert!(r.as_chunks::<4>().0.iter().all(|p| *p == premier));
        }
    }

    #[test]
    fn estomper_enleve_la_couleur_sans_remplir_le_vide() {
        let mut d = Document::vide(600, 400, "Fond", [200, 90, 30, 255], "Nouvelle");
        tracer(&mut d, Forme::Lineaire, [NOIR, 0], "destination-out");
        assert_eq!(d.couleur(10, 10).unwrap()[3], 0);
        let milieu = d.couleur(350, 200).unwrap();
        assert!(milieu[3].abs_diff(128) <= 3 && milieu[0].abs_diff(200) <= 2);
        assert_eq!(d.couleur(550, 10).unwrap(), [200, 90, 30, 255]);
    }

    #[test]
    fn un_mode_inconnu_est_refuse() {
        let json = r#"{"forme":"radial","de":[0,0],"a":[1,1],"couleurs":[0,1],"mode":"?"}"#;
        let effet: Effet = serde_json::from_str(json).unwrap();
        let mut d = Document::vide(10, 10, "Fond", [0; 4], "Nouvelle");
        assert!(d.retoucher(&effet).is_err());
    }
}
