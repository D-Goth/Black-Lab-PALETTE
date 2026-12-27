use crate::COTE;
use crate::document::{Calque, Document};
use crate::fusion::fondre;
use crate::pinceau::Trait;
use crate::tuiles::{Cadre, separer};

// [REN-01]
fn ligne(tuile: &[u8], o: usize, l: usize) -> &[[u8; 4]] {
    tuile[o * 4..(o + l) * 4].as_chunks::<4>().0
}

// [REN-02]
pub fn composer(
    calques: &[Calque],
    trace: Option<(usize, &Trait)>,
    i: usize,
    cadre: Cadre,
    sortie: &mut [[u8; 4]],
) {
    let (dx, dy) = (cadre.x % COTE, cadre.y % COTE);
    let mut tampon = vec![[0; 4]; cadre.l];
    for (n, calque) in calques.iter().enumerate().filter(|(_, c)| c.visible) {
        let tuile = calque.tuiles[i].as_ref();
        let encours = trace
            .filter(|(actif, _)| *actif == n)
            .and_then(|(_, t)| Some((t.couverture(i)?, t)));
        if tuile.is_none() && encours.is_none() {
            continue;
        }
        let force = u32::from(calque.opacite);
        for (y, cible) in sortie.chunks_exact_mut(cadre.l).enumerate() {
            let o = (dy + y) * COTE + dx;
            let source = tuile.map(|t| ligne(t, o, cadre.l));
            if let Some((couverture, t)) = encours {
                match source {
                    Some(s) => tampon.copy_from_slice(s),
                    None => tampon.fill([0; 4]),
                }
                peindre(&mut tampon, &couverture[o..o + cadre.l], t);
                fondre(cible, tampon.iter().map(|p| (*p, 255)), force, calque.mode);
            } else if let Some(s) = source {
                fondre(cible, s.iter().map(|p| (*p, 255)), force, calque.mode);
            }
        }
    }
}

// [REN-03]
pub fn peindre(pixels: &mut [[u8; 4]], couverture: &[u8], t: &Trait) {
    let couleur = t.couleur();
    fondre(
        pixels,
        couverture.iter().map(|c| (couleur, u32::from(*c))),
        t.force(),
        t.mode(),
    );
}

impl Document {
    // [REN-04]
    pub fn rendre(&mut self, sortie: &mut Vec<u8>, limite: usize, vue: Cadre) -> usize {
        sortie.clear();
        let mut nombre = 0;
        for hors in [false, true] {
            for i in 0..self.sales.len() {
                if nombre == limite {
                    return nombre;
                }
                let Some(cadre) = self.sales[i] else { continue };
                if !hors && !cadre.touche(vue) {
                    continue;
                }
                self.sales[i] = None;
                for v in [cadre.x, cadre.y, cadre.l, cadre.h] {
                    sortie.extend_from_slice(&(v as u32).to_le_bytes());
                }
                let debut = sortie.len();
                sortie.resize(debut + cadre.l * cadre.h * 4, 0);
                let zone = sortie[debut..].as_chunks_mut::<4>().0;
                composer(&self.image.calques, self.trace(), i, cadre, zone);
                nombre += 1;
            }
        }
        nombre
    }

    pub fn propre(&self) -> bool {
        self.sales.iter().all(Option::is_none)
    }

    // [REN-05]
    pub fn aplatie(&self) -> Vec<u8> {
        let g = self.image.grille;
        let mut pixels = vec![0; g.l * g.h * 4];
        for i in 0..g.total() {
            let c = g.cadre(i);
            let mut zone = vec![[0; 4]; c.l * c.h];
            composer(&self.image.calques, None, i, c, &mut zone);
            for (y, ligne) in zone.chunks_exact(c.l).enumerate() {
                let o = ((c.y + y) * g.l + c.x) * 4;
                let cible = pixels[o..o + c.l * 4].as_chunks_mut::<4>().0;
                for (d, s) in cible.iter_mut().zip(ligne) {
                    *d = separer(*s);
                }
            }
        }
        pixels
    }

    // [REN-06]
    pub fn couleur(&self, x: usize, y: usize) -> Option<[u8; 4]> {
        let g = self.image.grille;
        if x >= g.l || y >= g.h {
            return None;
        }
        let cadre = Cadre { x, y, l: 1, h: 1 };
        let mut p = [[0; 4]];
        let i = y / COTE * g.colonnes() + x / COTE;
        composer(&self.image.calques, None, i, cadre, &mut p);
        Some(separer(p[0]))
    }

    // [REN-07]
    pub fn vignette(&self, calque: Option<usize>, l: usize, h: usize) -> Vec<u8> {
        let g = self.image.grille;
        let choisis = match calque {
            Some(n) => self.image.calques.get(n..=n).unwrap_or_default(),
            None => &self.image.calques[..],
        };
        let seul = calque.is_some();
        let mut pixels = Vec::with_capacity(l * h * 4);
        let point = |i: usize, sur: usize, n: usize| (i * 2 + 1) * n / (sur * 2);
        for y in 0..h {
            for x in 0..l {
                let mut somme = [0_u32; 4];
                for q in 0..9 {
                    let px = point(x * 3 + q % 3, l * 3, g.l);
                    let py = point(y * 3 + q / 3, h * 3, g.h);
                    let i = py / COTE * g.colonnes() + px / COTE;
                    let o = py % COTE * COTE + px % COTE;
                    let mut p = [[0; 4]];
                    for k in choisis.iter().filter(|k| seul || k.visible) {
                        let Some(t) = &k.tuiles[i] else { continue };
                        let s = ligne(t, o, 1)[0];
                        if seul {
                            p[0] = s;
                        } else {
                            let force = u32::from(k.opacite);
                            fondre(&mut p, std::iter::once((s, 255)), force, k.mode);
                        }
                    }
                    for (a, b) in somme.iter_mut().zip(p[0]) {
                        *a += u32::from(b);
                    }
                }
                pixels.extend(separer(somme.map(|v| ((v + 4) / 9) as u8)));
            }
        }
        pixels
    }
}

// [REN-08]
pub fn fusionner(calques: &[Calque], total: usize) -> Vec<Option<crate::tuiles::Tuile>> {
    let cadre = Cadre {
        x: 0,
        y: 0,
        l: COTE,
        h: COTE,
    };
    (0..total)
        .map(|i| {
            let pleins = calques
                .iter()
                .filter(|c| c.visible && c.tuiles[i].is_some())
                .collect::<Vec<_>>();
            match pleins[..] {
                [] => None,
                [seul] if seul.opacite == 255 => seul.tuiles[i].clone(),
                _ => {
                    let mut tuile = vec![0; crate::tuiles::OCTETS];
                    let zone = tuile.as_chunks_mut::<4>().0;
                    composer(calques, None, i, cadre, zone);
                    Some(tuile.into())
                }
            }
        })
        .collect()
}
