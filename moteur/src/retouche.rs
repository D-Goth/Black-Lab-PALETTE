use crate::COTE;
use crate::degrade::{Degrade, Rampe};
use crate::document::{Document, Erreur};
use crate::flous::{self, Flou, Plan};
use crate::selection::Selection;
use crate::tons::{Point, Tons};
use crate::tuiles::{Cadre, Grille, Tuile, separer};
use serde::Deserialize;
use std::rc::Rc;

// [RET-01]
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(untagged)]
pub enum Effet {
    Tons(Tons),
    Flou(Flou),
    Degrade(Degrade),
}

enum Pret {
    Point(Point),
    Flou(Flou),
    Ample(usize, Plan),
    Degrade(Rampe),
}

// [RET-02]
pub struct Retouche {
    grille: Grille,
    source: Vec<Option<Tuile>>,
    selection: Option<Rc<Selection>>,
    pret: Pret,
    faites: Vec<Option<Option<Tuile>>>,
    pub cachee: bool,
}

impl Retouche {
    fn nouvelle(
        grille: Grille,
        source: Vec<Option<Tuile>>,
        selection: Option<Rc<Selection>>,
        effet: &Effet,
    ) -> Option<Retouche> {
        let pret = match effet {
            Effet::Degrade(d) => Pret::Degrade(d.preparer()?),
            Effet::Tons(t) => Pret::Point(t.preparer()),
            Effet::Flou(f) => match f.borner() {
                Flou::Gaussien { rayon } if flous::facteur(rayon) > 1 => {
                    let f = flous::facteur(rayon);
                    let mut plan = flous::reduire(&source, grille, f);
                    plan.adoucir(rayon / f as f32);
                    Pret::Ample(f, plan)
                }
                f => Pret::Flou(f),
            },
        };
        Some(Retouche {
            grille,
            faites: vec![None; source.len()],
            source,
            selection,
            pret,
            cachee: false,
        })
    }

    pub fn touche(&self, i: usize) -> bool {
        let dedans = self.selection.as_ref();
        dedans.is_none_or(|s| s.tuiles[i].is_some())
    }

    pub fn tuile(&self, i: usize) -> Option<&Option<Tuile>> {
        self.faites[i].as_ref().filter(|_| !self.cachee)
    }

    // [RET-03]
    pub fn calculer(&mut self, i: usize) -> bool {
        if self.faites[i].is_some() || !self.touche(i) {
            return false;
        }
        let g = self.grille;
        let origine = self.source[i].as_ref();
        let c = g.cadre(i);
        let voisins = |portee: usize| {
            let x = c.x.saturating_sub(portee);
            let y = c.y.saturating_sub(portee);
            let zone = Cadre {
                x,
                y,
                l: c.x + c.l + portee - x,
                h: c.y + c.h + portee - y,
            };
            let mut autres = self.source.iter().enumerate();
            autres.any(|(k, t)| t.is_some() && g.cadre(k).touche(zone))
        };
        let nouvelle = match &self.pret {
            Pret::Point(p) => origine.map(|t| {
                let mut t = t.as_ref().clone();
                p.appliquer(t.as_chunks_mut::<4>().0);
                Rc::new(t)
            }),
            Pret::Degrade(r) => r.appliquer(origine, c),
            Pret::Ample(f, plan) => flous::agrandir(plan, *f, c),
            Pret::Flou(f) if !voisins(f.portee()) => None,
            Pret::Flou(Flou::Gaussien { rayon }) => flous::gaussien(&self.source, g, c, *rayon),
            Pret::Flou(Flou::Mouvement { angle, distance }) => {
                flous::mouvement(&self.source, g, c, *angle, *distance)
            }
            Pret::Flou(Flou::Pixels { cote }) => {
                flous::pixeliser(&self.source, g, c, *cote as usize)
            }
            Pret::Flou(Flou::Nettete { force, rayon }) => {
                flous::nettete(&self.source, g, i, *force, *rayon)
            }
        };
        let masque = self.selection.as_ref().and_then(|s| s.tuiles[i].as_ref());
        self.faites[i] = Some(match masque {
            Some(m) => meler(origine, nouvelle, m),
            None => nouvelle,
        });
        true
    }
}

// [RET-04]
fn meler(avant: Option<&Tuile>, apres: Option<Tuile>, masque: &[u8]) -> Option<Tuile> {
    if masque.iter().all(|m| *m == 255) || (avant.is_none() && apres.is_none()) {
        return apres;
    }
    let vide = [0; 4];
    let lire = |t: Option<&Tuile>, k: usize| t.map_or(vide, |t| t.as_chunks::<4>().0[k]);
    let mut t = vec![0; COTE * COTE * 4];
    for (k, (p, m)) in t.as_chunks_mut::<4>().0.iter_mut().zip(masque).enumerate() {
        let (a, b) = (lire(avant, k), lire(apres.as_ref(), k));
        let m = u32::from(*m);
        *p = std::array::from_fn(|c| {
            ((u32::from(a[c]) * (255 - m) + u32::from(b[c]) * m + 127) / 255) as u8
        });
    }
    Some(Rc::new(t))
}

impl Document {
    // [RET-05]
    pub fn retoucher(&mut self, effet: &Effet) -> Result<(), Erreur> {
        self.verifier_visible()?;
        if self.retouche.is_none() {
            self.abandonner();
        }
        let cachee = self.retouche.take().is_some_and(|r| r.cachee);
        let image = &self.image;
        let mut r = Retouche::nouvelle(
            image.grille,
            image.calques[image.actif].tuiles.clone(),
            image.selection.clone(),
            effet,
        )
        .ok_or(Erreur::Mode)?;
        r.cachee = cachee;
        self.retouche = Some(r);
        self.salir_retouche();
        Ok(())
    }

    pub(crate) fn salir_retouche(&mut self) {
        let Some(r) = &self.retouche else { return };
        for (i, sale) in self.sales.iter_mut().enumerate() {
            if r.touche(i) {
                *sale = Some(self.image.grille.cadre(i));
            }
        }
    }

    pub fn comparer(&mut self, avant: bool) {
        if let Some(r) = &mut self.retouche {
            r.cachee = avant;
            self.salir_retouche();
        }
    }

    // [RET-06]
    pub fn avancer(&mut self, nombre: usize) -> f32 {
        let Some(r) = &mut self.retouche else {
            return 1.0;
        };
        let mut reste = nombre;
        for i in 0..r.faites.len() {
            if reste == 0 {
                return i as f32 / r.faites.len() as f32;
            }
            reste -= usize::from(r.calculer(i));
        }
        1.0
    }

    pub fn valider(&mut self, etape: &str) {
        self.avancer(usize::MAX);
        let Some(r) = self.retouche.take() else {
            return;
        };
        let mut image = self.image.clone();
        let tuiles = &mut image.calques[image.actif].tuiles;
        for (t, faite) in tuiles.iter_mut().zip(r.faites) {
            if let Some(faite) = faite {
                *t = faite;
            }
        }
        self.poser(image, etape);
    }

    // [RET-07]
    pub fn reduite(&self, f: usize) -> Document {
        let g = self.image.grille;
        let f = f.max(1);
        let vers = Grille {
            l: g.l.div_ceil(f),
            h: g.h.div_ceil(f),
        };
        let mut d = Document::pile(vers.l, vers.h, "");
        let mut image = self.image.clone();
        image.grille = vers;
        for c in &mut image.calques {
            c.tuiles = if c.visible {
                flous::en_tuiles(&flous::reduire(&c.tuiles, g, f))
            } else {
                vec![None; vers.total()]
            };
        }
        image.selection = self.image.selection.as_ref().and_then(|s| {
            let masque = s.reduite(g, vers, f)?;
            Some(Rc::new(masque))
        });
        d.image = image;
        d.tout_salir();
        d
    }

    // [RET-08]
    pub fn histogramme(&self) -> Vec<u32> {
        let image = &self.image;
        let mut comptes = vec![0; 4 * 256];
        let pas = (image.grille.l * image.grille.h / 2_000_000).max(1) | 1;
        let masques = image.selection.as_ref().map(|s| &s.tuiles);
        for (i, t) in image.calques[image.actif].tuiles.iter().enumerate() {
            let masque = masques.map(|m| m[i].as_ref());
            let (Some(t), false) = (t, masque == Some(None)) else {
                continue;
            };
            for (k, p) in t.as_chunks::<4>().0.iter().enumerate().step_by(pas) {
                if p[3] < 8 || masque.flatten().is_some_and(|m| m[k] < 128) {
                    continue;
                }
                let [r, v, b, _] = separer(*p).map(usize::from);
                let gris = (r * 77 + v * 151 + b * 28 + 128) >> 8;
                for (canal, valeur) in [gris, r, v, b].into_iter().enumerate() {
                    comptes[canal * 256 + valeur] += 1;
                }
            }
        }
        comptes
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::selection::Combinaison;

    fn image(l: usize, h: usize, f: impl Fn(usize, usize) -> [u8; 4]) -> Document {
        let pixels = (0..l * h).flat_map(|i| f(i % l, i / l)).collect::<Vec<_>>();
        Document::importer(l, h, &pixels, "Fond", "Ouverture").unwrap()
    }

    fn appliquer(d: &mut Document, effet: Flou) -> Vec<u8> {
        d.retoucher(&Effet::Flou(effet)).unwrap();
        d.valider("Effet");
        d.aplatie()
    }

    fn a(pixels: &[u8], l: usize, x: usize, y: usize) -> [u8; 4] {
        pixels.as_chunks::<4>().0[y * l + x]
    }

    const FLOUS: [Flou; 9] = [
        Flou::Gaussien { rayon: 1.0 },
        Flou::Gaussien { rayon: 20.0 },
        Flou::Gaussien { rayon: 60.0 },
        Flou::Gaussien { rayon: 200.0 },
        Flou::Mouvement {
            angle: 25.0,
            distance: 50.0,
        },
        Flou::Mouvement {
            angle: -100.0,
            distance: 300.0,
        },
        Flou::Mouvement {
            angle: 135.0,
            distance: 9.0,
        },
        Flou::Pixels { cote: 37.0 },
        Flou::Nettete {
            force: 1.0,
            rayon: 6.0,
        },
    ];

    #[test]
    fn un_aplat_reste_un_aplat() {
        for f in FLOUS {
            let mut d = image(300, 270, |_, _| [200, 90, 33, 255]);
            let r = appliquer(&mut d, f);
            assert!(
                r.as_chunks::<4>()
                    .0
                    .iter()
                    .all(|p| *p == [200, 90, 33, 255]),
                "{f:?}"
            );
        }
    }

    #[test]
    fn pas_de_couture_entre_les_tuiles() {
        let motif = |x: usize, y: usize| {
            let v = 128.0 + 100.0 * (x as f32 * 0.09 + y as f32 * 0.13).sin();
            [v as u8, 255 - v as u8, (x / 3 % 256) as u8, 255]
        };
        for f in FLOUS
            .into_iter()
            .filter(|f| !matches!(f, Flou::Pixels { .. }))
        {
            let grande = appliquer(&mut image(700, 600, motif), f);
            let ecart = 100;
            let mut d = image(700 - ecart, 600 - ecart, |x, y| motif(x + ecart, y + ecart));
            let petite = appliquer(&mut d, f);
            let (x, y) = (412, 412);
            let tolere = match f {
                Flou::Gaussien { rayon } if rayon > 48.0 => 3,
                _ => 1,
            };
            if f.portee() < 180 {
                for k in 0..200 {
                    let p = a(&grande, 700, x + k / 2, y + k % 7);
                    let q = a(&petite, 600, x + k / 2 - ecart, y + k % 7 - ecart);
                    assert!(
                        (0..4).all(|c| p[c].abs_diff(q[c]) <= tolere),
                        "{f:?} {p:?} {q:?}"
                    );
                }
            }
        }
    }

    #[test]
    fn le_flou_gaussien_est_juste() {
        for rayon in [6.0, 30.0, 47.0, 49.0, 130.0] {
            let mut d = image(
                900,
                40,
                |x, _| if x < 450 { [0, 0, 0, 255] } else { [255; 4] },
            );
            let r = appliquer(&mut d, Flou::Gaussien { rayon });
            let sigma = f64::from(rayon) / 2.0;
            for x in (300..600).step_by(9) {
                let attendu: f64 = (450..1400)
                    .map(|u| (-((f64::from(u) - f64::from(x)) / sigma).powi(2) / 2.0).exp())
                    .sum::<f64>()
                    / (sigma * (2.0 * std::f64::consts::PI).sqrt())
                    * 255.0;
                let lu = f64::from(a(&r, 900, x as usize, 20)[0]);
                assert!((lu - attendu).abs() < 6.0, "{rayon} {x} {lu} {attendu}");
            }
        }
    }

    #[test]
    fn le_mouvement_suit_son_angle() {
        for (angle, dx, dy) in [(0.0, 1, 0), (90.0, 0, -1), (45.0, 1, -1), (-45.0, 1, 1)] {
            let point = |x: usize, y: usize| x.abs_diff(300) < 3 && y.abs_diff(300) < 3;
            let mut d = image(600, 600, |x, y| {
                if point(x, y) {
                    [255; 4]
                } else {
                    [0, 0, 0, 255]
                }
            });
            let r = appliquer(
                &mut d,
                Flou::Mouvement {
                    angle,
                    distance: 80.0,
                },
            );
            let lu = |k: isize, sens: isize| {
                let (x, y) = (300 + k * dx, 300 + k * dy * sens);
                a(&r, 600, x as usize, y as usize)[0]
            };
            assert!(lu(20, 1) > 8 && lu(-20, 1) > 8, "{angle}");
            assert_eq!(lu(70, 1), 0);
            if dx * dy != 0 {
                assert_eq!(lu(20, -1), 0);
            }
        }
    }

    #[test]
    fn la_selection_limite_l_effet_et_l_abandon_rend_l_image() {
        let mut d = image(600, 300, |x, y| [(x % 256) as u8, (y % 256) as u8, 9, 255]);
        let avant = d.aplatie();
        let zone = [[10.0, 10.0], [90.0, 10.0], [90.0, 90.0], [10.0, 90.0]];
        d.selectionner(&zone, Combinaison::Remplacer, "S");
        let mut paquet = Vec::new();
        let tout = Cadre {
            x: 0,
            y: 0,
            l: 600,
            h: 300,
        };
        d.rendre(&mut paquet, 99, tout);
        let inverser = Effet::Tons(Tons::Inverser);
        d.retoucher(&inverser).unwrap();
        assert_eq!(d.rendre(&mut paquet, 99, tout), 1);
        let p = 16 + (20 * 256 + 30) * 4;
        assert_eq!(paquet[p..p + 4], [225, 235, 246, 255]);
        d.comparer(true);
        d.rendre(&mut paquet, 99, tout);
        assert_eq!(paquet[p..p + 4], [30, 20, 9, 255]);
        d.abandonner();
        assert!(d.retouche.is_none() && d.aplatie() == avant && d.sales[0].is_some());
        d.retoucher(&inverser).unwrap();
        d.valider("Inverser");
        let r = d.aplatie();
        assert_eq!(a(&r, 600, 30, 20), [225, 235, 246, 255]);
        assert_eq!(a(&r, 600, 95, 20), [95, 20, 9, 255]);
        d.aller(1);
        assert!(d.aplatie() == avant);
    }

    #[test]
    fn le_flou_deborde_dans_le_vide_sans_casser_les_couleurs() {
        let mut d = image(
            600,
            300,
            |x, _| if x < 250 { [200, 100, 50, 255] } else { [0; 4] },
        );
        assert!(d.image.calques[0].tuiles[1].is_none());
        let r = appliquer(&mut d, Flou::Gaussien { rayon: 20.0 });
        let p = a(&r, 600, 258, 100);
        assert!(p[3] > 5 && p[3] < 100, "{p:?}");
        let t = d.image.calques[0].tuiles[0].as_ref().unwrap();
        assert!(
            t.as_chunks::<4>()
                .0
                .iter()
                .all(|p| p[..3].iter().all(|v| *v <= p[3]))
        );
        assert!(d.image.calques[0].tuiles[2].is_none());
    }

    #[test]
    fn la_vue_reduite_ressemble_a_l_image() {
        let mut d = image(1000, 700, |x, y| [(x / 4) as u8, (y / 3) as u8, 0, 255]);
        d.tout_selectionner("S");
        let p = d.reduite(3);
        assert_eq!(p.taille(), (334, 234));
        let q = p.couleur(100, 100).unwrap();
        assert!(q[0].abs_diff(75) <= 1 && q[1].abs_diff(100) <= 1 && q[3] == 255);
        assert_eq!(p.couleur(333, 233).unwrap()[3], 255);
        let s = p.image.selection.unwrap().cadre;
        assert_eq!((s.l, s.h), (334, 234));
    }

    #[test]
    fn histogramme_de_la_selection() {
        let mut d = image(300, 100, |x, _| [if x < 100 { 10 } else { 200 }, 0, 0, 255]);
        let h = d.histogramme();
        assert_eq!(
            (h[256 + 10], h[256 + 200], h[512]),
            (10_000, 20_000, 30_000)
        );
        let zone = [[0.0, 0.0], [100.0, 0.0], [100.0, 100.0], [0.0, 100.0]];
        d.selectionner(&zone, Combinaison::Remplacer, "S");
        assert_eq!(d.histogramme()[256 + 200], 0);
    }

    #[test]
    fn se_lit_depuis_la_page() {
        for (texte, attendu) in [
            (
                r#"{"genre":"gaussien","rayon":4}"#,
                Effet::Flou(Flou::Gaussien { rayon: 4.0 }),
            ),
            (r#"{"genre":"inverser"}"#, Effet::Tons(Tons::Inverser)),
        ] {
            assert_eq!(serde_json::from_str::<Effet>(texte).unwrap(), attendu);
        }
    }
}
