use crate::COTE;
use crate::tuiles::{Cadre, Grille, Tuile, mul, tuile_decalee};
use std::rc::Rc;

// [SEL-01]
#[derive(Clone, Debug)]
pub struct Selection {
    pub tuiles: Vec<Option<Tuile>>,
    pub cadre: Cadre,
}

// [SEL-02]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Combinaison {
    Remplacer,
    Ajouter,
    Retirer,
    Croiser,
}

impl Combinaison {
    pub fn lire(nom: &str) -> Combinaison {
        match nom {
            "ajouter" => Combinaison::Ajouter,
            "retirer" => Combinaison::Retirer,
            "croiser" => Combinaison::Croiser,
            _ => Combinaison::Remplacer,
        }
    }
}

const BANDES: usize = 4;
const AIRE: usize = COTE * COTE;

impl Selection {
    // [SEL-03]
    pub fn nouvelle(g: Grille, mut tuile: impl FnMut(usize) -> Option<Tuile>) -> Option<Selection> {
        let plein: Tuile = Rc::new(vec![255; AIRE]);
        let mut cadre: Option<Cadre> = None;
        let tuiles = (0..g.total())
            .map(|i| {
                let t = tuile(i)?;
                let c = bornes(&t, g.cadre(i))?;
                cadre = Some(cadre.map_or(c, |a| a.union(c)));
                let entiere = c.l * c.h == AIRE && t.iter().all(|v| *v == 255);
                Some(if entiere { plein.clone() } else { t })
            })
            .collect();
        Some(Selection {
            tuiles,
            cadre: cadre?,
        })
    }

    // [SEL-04]
    pub fn polygone(g: Grille, points: &[[f32; 2]]) -> Option<Selection> {
        let mut tuiles: Vec<Option<Vec<u8>>> = vec![None; g.total()];
        let bas = points.iter().map(|p| p[1]).fold(f32::MAX, f32::min);
        let haut = points.iter().map(|p| p[1]).fold(f32::MIN, f32::max);
        let y0 = bas.floor().max(0.0) as usize;
        let y1 = (haut.ceil().max(0.0) as usize).min(g.h);
        let cotes = points
            .iter()
            .zip(points.iter().cycle().skip(1))
            .map(|(a, b)| if a[1] <= b[1] { [*a, *b] } else { [*b, *a] })
            .collect::<Vec<_>>();
        let mut ligne = vec![0.0_f32; g.l + 2];
        let mut croisements = Vec::new();
        for y in y0..y1 {
            let (haut, bas) = (y as f32, y as f32 + 1.0);
            let proches = cotes.iter().filter(|c| c[0][1] <= bas && c[1][1] >= haut);
            let proches = proches.collect::<Vec<_>>();
            ligne.fill(0.0);
            let mut touche = false;
            for b in 0..BANDES {
                croiser(
                    &proches,
                    haut + (b as f32 + 0.5) / BANDES as f32,
                    &mut croisements,
                );
                for [a, b] in croisements.as_chunks::<2>().0 {
                    let (a, b) = (a.max(0.0), b.min(g.l as f32));
                    if a < b {
                        marquer(&mut ligne, a, 1.0);
                        marquer(&mut ligne, b, -1.0);
                        touche = true;
                    }
                }
            }
            if touche {
                let mut somme = 0.0;
                for v in &mut ligne {
                    somme += *v;
                    *v = somme;
                }
                poser_ligne(g, &mut tuiles, y, &ligne[..g.l]);
            }
        }
        Selection::nouvelle(g, |i| tuiles[i].take().map(Rc::new))
    }

    pub fn tout(g: Grille) -> Option<Selection> {
        let plein: Tuile = Rc::new(vec![255; AIRE]);
        Selection::nouvelle(g, |_| Some(plein.clone()))
    }

    // [SEL-05]
    pub fn combiner(
        g: Grille,
        a: Option<&Selection>,
        b: Option<&Selection>,
        mode: Combinaison,
    ) -> Option<Selection> {
        let tuile = |s: Option<&Selection>, i: usize| s.and_then(|s| s.tuiles[i].clone());
        Selection::nouvelle(g, |i| {
            let (a, b) = (tuile(a, i), tuile(b, i));
            let meler = |a: &Tuile, b: &Tuile, f: fn(u32, u32) -> u32| {
                let v = a.iter().zip(b.iter());
                Rc::new(
                    v.map(|(a, b)| f(u32::from(*a), u32::from(*b)) as u8)
                        .collect::<Vec<_>>(),
                )
            };
            match (mode, a, b) {
                (Combinaison::Remplacer, _, b) => b,
                (Combinaison::Ajouter, Some(a), Some(b)) => {
                    Some(meler(&a, &b, |a, b| a + mul(b, 255 - a)))
                }
                (Combinaison::Ajouter, a, b) => a.or(b),
                (Combinaison::Retirer, Some(a), Some(b)) => {
                    Some(meler(&a, &b, |a, b| mul(a, 255 - b)))
                }
                (Combinaison::Retirer, a, _) => a,
                (Combinaison::Croiser, Some(a), Some(b)) => Some(meler(&a, &b, mul)),
                (Combinaison::Croiser, _, _) => None,
            }
        })
    }

    // [SEL-08]
    pub fn reduite(&self, de: Grille, vers: Grille, f: usize) -> Option<Selection> {
        Selection::nouvelle(vers, |i| {
            let c = vers.cadre(i);
            let mut t = vec![0; AIRE];
            for y in 0..c.h {
                for x in 0..c.l {
                    let px = ((c.x + x) * f + f / 2).min(de.l - 1);
                    let py = ((c.y + y) * f + f / 2).min(de.h - 1);
                    if let Some(m) = &self.tuiles[py / COTE * de.colonnes() + px / COTE] {
                        t[y * COTE + x] = m[py % COTE * COTE + px % COTE];
                    }
                }
            }
            Some(Rc::new(t))
        })
    }

    pub fn decalee(&self, g: Grille, dx: isize, dy: isize) -> Option<Selection> {
        Selection::nouvelle(g, |i| tuile_decalee(&self.tuiles, g, g, i, dx, dy, 1))
    }
}

// [SEL-06]
fn bornes(t: &[u8], c: Cadre) -> Option<Cadre> {
    let ligne = |y: usize| &t[y * COTE..y * COTE + c.l];
    let plein = |v: &u8| *v > 0;
    let y0 = (0..c.h).find(|y| ligne(*y).iter().any(plein))?;
    let y1 = (0..c.h).rfind(|y| ligne(*y).iter().any(plein))?;
    let mut x0 = c.l;
    let mut x1 = 0;
    for y in y0..=y1 {
        if let Some(x) = ligne(y).iter().position(plein) {
            x0 = x0.min(x);
        }
        if let Some(x) = ligne(y).iter().rposition(plein) {
            x1 = x1.max(x);
        }
    }
    Some(Cadre {
        x: c.x + x0,
        y: c.y + y0,
        l: x1 + 1 - x0,
        h: y1 + 1 - y0,
    })
}

// [SEL-07]
fn croiser(cotes: &[&[[f32; 2]; 2]], v: f32, sortie: &mut Vec<f32>) {
    sortie.clear();
    for [a, b] in cotes {
        if a[1] <= v && b[1] > v {
            sortie.push(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
        }
    }
    sortie.sort_by(f32::total_cmp);
}

fn marquer(ligne: &mut [f32], x: f32, sens: f32) {
    let i = x as usize;
    let reste = x - i as f32;
    ligne[i] += sens * (1.0 - reste);
    ligne[i + 1] += sens * reste;
}

fn poser_ligne(g: Grille, tuiles: &mut [Option<Vec<u8>>], y: usize, ligne: &[f32]) {
    for (tx, morceau) in ligne.chunks(COTE).enumerate() {
        if morceau.iter().all(|v| *v < 0.01) {
            continue;
        }
        let i = y / COTE * g.colonnes() + tx;
        let t = tuiles[i].get_or_insert_with(|| vec![0; AIRE]);
        for (d, v) in t[y % COTE * COTE..].iter_mut().zip(morceau) {
            *d = (v * 255.0 / BANDES as f32).round().min(255.0) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const G: Grille = Grille { l: 600, h: 400 };

    fn rect(x: f32, y: f32, l: f32, h: f32) -> Option<Selection> {
        Selection::polygone(G, &[[x, y], [x + l, y], [x + l, y + h], [x, y + h]])
    }

    fn valeur(s: &Selection, x: usize, y: usize) -> u8 {
        s.tuiles[y / COTE * G.colonnes() + x / COTE]
            .as_ref()
            .map_or(0, |t| t[y % COTE * COTE + x % COTE])
    }

    fn cadre(s: &Selection) -> [usize; 4] {
        [s.cadre.x, s.cadre.y, s.cadre.l, s.cadre.h]
    }

    #[test]
    fn un_rectangle_entier_est_net() {
        let s = rect(200.0, 100.0, 300.0, 200.0).unwrap();
        assert_eq!(cadre(&s), [200, 100, 300, 200]);
        let total: u64 = (0..G.l * G.h)
            .map(|i| u64::from(valeur(&s, i % G.l, i / G.l)))
            .sum();
        assert_eq!(total, 300 * 200 * 255);
        assert_eq!(valeur(&s, 199, 100), 0);
    }

    #[test]
    fn un_cercle_a_des_bords_adoucis_et_la_bonne_aire() {
        let points = (0..200)
            .map(|i| {
                let a = i as f32 * std::f32::consts::TAU / 200.0;
                [300.0 + 90.0 * a.cos(), 200.0 + 90.0 * a.sin()]
            })
            .collect::<Vec<_>>();
        let s = Selection::polygone(G, &points).unwrap();
        let v = || (0..G.l * G.h).map(|i| valeur(&s, i % G.l, i / G.l));
        let aire = v().map(f64::from).sum::<f64>() / 255.0;
        assert!(
            (aire - std::f64::consts::PI * 8100.0).abs() < 40.0,
            "{aire}"
        );
        assert!(v().filter(|v| (1..255).contains(v)).count() > 200);
    }

    #[test]
    fn les_selections_se_combinent() {
        let a = rect(0.0, 0.0, 100.0, 100.0).unwrap();
        let b = rect(50.0, 50.0, 300.0, 100.0).unwrap();
        let c = |mode| Selection::combiner(G, Some(&a), Some(&b), mode);
        assert_eq!(cadre(&c(Combinaison::Ajouter).unwrap()), [0, 0, 350, 150]);
        let r = c(Combinaison::Retirer).unwrap();
        assert_eq!((valeur(&r, 60, 60), valeur(&r, 10, 60)), (0, 255));
        assert_eq!(cadre(&c(Combinaison::Croiser).unwrap()), [50, 50, 50, 50]);
        assert_eq!(cadre(&c(Combinaison::Remplacer).unwrap()), cadre(&b));
        assert!(Selection::combiner(G, Some(&a), Some(&a), Combinaison::Retirer).is_none());
    }

    #[test]
    fn decaler_coupe_au_bord() {
        let s = rect(200.0, 100.0, 100.0, 50.0).unwrap();
        assert_eq!(cadre(&s.decalee(G, 57, -30).unwrap()), [257, 70, 100, 50]);
        assert_eq!(cadre(&s.decalee(G, -250, 0).unwrap()), [0, 100, 50, 50]);
        assert!(s.decalee(G, 900, 0).is_none());
        assert!(rect(-50.0, -50.0, 20.0, 20.0).is_none());
    }
}
