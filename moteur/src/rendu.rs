use crate::COTE;
use crate::deplacement::Flottant;
use crate::document::{Calque, Document};
use crate::fusion::fondre;
use crate::pinceau::Trait;
use crate::retouche::Retouche;
use crate::selection::Selection;
use crate::tuiles::{Cadre, mul, separer};

// [REN-01]
fn ligne(tuile: &[u8], o: usize, l: usize) -> &[[u8; 4]] {
    tuile[o * 4..(o + l) * 4].as_chunks::<4>().0
}

// [REN-09]
#[derive(Clone, Copy)]
pub struct Encours<'a> {
    pub actif: usize,
    pub trace: Option<&'a Trait>,
    pub flottant: Option<&'a Flottant>,
    pub retouche: Option<&'a Retouche>,
    pub selection: Option<&'a Selection>,
}

// [REN-02]
pub fn composer(
    calques: &[Calque],
    encours: Option<Encours>,
    i: usize,
    cadre: Cadre,
    sortie: &mut [[u8; 4]],
) {
    let (dx, dy) = (cadre.x % COTE, cadre.y % COTE);
    let mut tampon = vec![[0; 4]; cadre.l];
    for (n, calque) in calques.iter().enumerate().filter(|(_, c)| c.visible) {
        let encours = encours.filter(|e| e.actif == n);
        let deplacee = encours.and_then(|e| e.flottant).map(|f| f.tuile(i));
        let retouchee = encours.and_then(|e| e.retouche).and_then(|r| r.tuile(i));
        let tuile = retouchee.or(deplacee.as_ref());
        let tuile = tuile.unwrap_or(&calque.tuiles[i]).as_ref();
        let trace = encours.and_then(|e| {
            let masque = match e.selection {
                Some(s) => Some(s.tuiles[i].as_ref()?),
                None => None,
            };
            Some((e.trace?.couverture(i)?, masque, e.trace?))
        });
        if tuile.is_none() && trace.is_none() {
            continue;
        }
        let force = u32::from(calque.opacite);
        for (y, cible) in sortie.chunks_exact_mut(cadre.l).enumerate() {
            let o = (dy + y) * COTE + dx;
            let source = tuile.map(|t| ligne(t, o, cadre.l));
            if let Some((couverture, masque, t)) = trace {
                match source {
                    Some(s) => tampon.copy_from_slice(s),
                    None => tampon.fill([0; 4]),
                }
                let masque = masque.map(|m| &m[o..o + cadre.l]);
                let copie = t.copie(i).map(|c| &c[o..o + cadre.l]);
                peindre(&mut tampon, &couverture[o..o + cadre.l], masque, copie, t);
                fondre(cible, tampon.iter().map(|p| (*p, 255)), force, calque.mode);
            } else if let Some(s) = source {
                fondre(cible, s.iter().map(|p| (*p, 255)), force, calque.mode);
            }
        }
    }
}

// [REN-03]
pub fn peindre(
    pixels: &mut [[u8; 4]],
    couverture: &[u8],
    masque: Option<&[u8]>,
    copie: Option<&[[u8; 4]]>,
    t: &Trait,
) {
    let couleur = t.couleur();
    if let Some(copie) = copie {
        let source = copie.iter().zip(couverture).enumerate().map(|(k, (p, c))| {
            let m = masque.map_or(255, |m| u32::from(m[k]));
            (*p, mul(u32::from(*c), m))
        });
        fondre(pixels, source, t.force(), t.mode());
        return;
    }
    let source = couverture.iter().map(|c| (couleur, u32::from(*c)));
    match masque {
        Some(m) => {
            let source = source.zip(m).map(|((p, c), m)| (p, mul(c, u32::from(*m))));
            fondre(pixels, source, t.force(), t.mode());
        }
        None => fondre(pixels, source, t.force(), t.mode()),
    }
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
                if let Some(r) = self.retouche.as_mut().filter(|r| !r.cachee) {
                    r.calculer(i);
                }
                for v in [cadre.x, cadre.y, cadre.l, cadre.h] {
                    sortie.extend_from_slice(&(v as u32).to_le_bytes());
                }
                let debut = sortie.len();
                sortie.resize(debut + cadre.l * cadre.h * 4, 0);
                let zone = sortie[debut..].as_chunks_mut::<4>().0;
                composer(&self.image.calques, self.encours(), i, cadre, zone);
                nombre += 1;
            }
        }
        nombre
    }

    // [REN-10]
    pub fn rendre_masque(&mut self, sortie: &mut Vec<u8>, limite: usize) -> usize {
        sortie.clear();
        let mut nombre = 0;
        for i in 0..self.masque_sale.len() {
            if nombre == limite {
                break;
            }
            if !std::mem::take(&mut self.masque_sale[i]) {
                continue;
            }
            let c = self.image.grille.cadre(i);
            for v in [c.x, c.y, c.l, c.h] {
                sortie.extend_from_slice(&(v as u32).to_le_bytes());
            }
            let masque = match self.flottant.as_ref().filter(|_| self.tire) {
                Some(f) => f.masque(i),
                None => {
                    let s = self.image.selection.as_ref();
                    s.and_then(|s| s.tuiles[i].clone())
                }
            };
            match masque {
                Some(m) => (0..c.h).for_each(|y| {
                    sortie.extend_from_slice(&m[y * COTE..y * COTE + c.l]);
                }),
                None => sortie.resize(sortie.len() + c.l * c.h, 0),
            }
            nombre += 1;
        }
        nombre
    }

    pub fn propre(&self, vue: Cadre) -> bool {
        self.sales.iter().flatten().all(|c| !c.touche(vue))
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
    (0..total).map(|i| reunir(calques, i)).collect()
}

pub fn reunir(calques: &[Calque], i: usize) -> Option<crate::tuiles::Tuile> {
    let cadre = Cadre {
        x: 0,
        y: 0,
        l: COTE,
        h: COTE,
    };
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
}
