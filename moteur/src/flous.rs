use crate::COTE;
use crate::tuiles::{Cadre, Grille, OCTETS, Tuile};
use serde::Deserialize;
use std::rc::Rc;

pub type Large = [u32; 4];
const FINESSE: u32 = 64;

// [FLO-01]
#[derive(Clone, Copy, Debug, PartialEq, Deserialize)]
#[serde(tag = "genre", rename_all = "lowercase")]
pub enum Flou {
    Gaussien { rayon: f32 },
    Mouvement { angle: f32, distance: f32 },
    Pixels { cote: f32 },
    Nettete { force: f32, rayon: f32 },
}

const RAYON_MAX: f32 = 200.0;
const DISTANCE_MAX: f32 = 400.0;

impl Flou {
    // [FLO-02]
    pub fn borner(self) -> Flou {
        let b = |v: f32, max: f32| {
            if v.is_finite() {
                v.clamp(0.0, max)
            } else {
                0.0
            }
        };
        match self {
            Flou::Gaussien { rayon } => Flou::Gaussien {
                rayon: b(rayon, RAYON_MAX),
            },
            Flou::Mouvement { angle, distance } => Flou::Mouvement {
                angle: if angle.is_finite() { angle } else { 0.0 },
                distance: b(distance, DISTANCE_MAX),
            },
            Flou::Pixels { cote } => Flou::Pixels {
                cote: b(cote, RAYON_MAX).round().max(1.0),
            },
            Flou::Nettete { force, rayon } => Flou::Nettete {
                force: b(force, 5.0),
                rayon: b(rayon, 40.0),
            },
        }
    }

    // [FLO-03]
    pub fn portee(self) -> usize {
        match self {
            Flou::Gaussien { rayon } | Flou::Nettete { rayon, .. } => {
                boites(rayon).iter().sum::<usize>() + 2 * facteur(rayon)
            }
            Flou::Mouvement { distance, .. } => distance.ceil() as usize / 2 + 2,
            Flou::Pixels { cote } => cote as usize,
        }
    }
}

// [FLO-04]
fn boites(rayon: f32) -> [usize; 3] {
    let variance = rayon * rayon / 4.0;
    let ideale = (4.0 * variance + 1.0).sqrt();
    let petite = ((ideale - 1.0) / 2.0).floor();
    let l = 2.0 * petite + 1.0;
    let reste = (12.0 * variance - 3.0 * l * l - 12.0 * l - 9.0) / (-4.0 * l - 4.0);
    let petites = reste.round().clamp(0.0, 3.0) as usize;
    std::array::from_fn(|i| petite as usize + usize::from(i >= petites))
}

pub fn facteur(rayon: f32) -> usize {
    match rayon {
        r if r >= 128.0 => 8,
        r if r >= 48.0 => 4,
        _ => 1,
    }
}

// [FLO-05]
pub struct Plan {
    pub l: usize,
    pub h: usize,
    pub pixels: Vec<Large>,
}

fn diviser(somme: Large, inverse: f32) -> Large {
    somme.map(|v| (v as f32 * inverse + 0.5) as u32)
}

impl Plan {
    fn lignes(&mut self, r: usize) {
        if r == 0 {
            return;
        }
        let inverse = 1.0 / (2 * r + 1) as f32;
        let fin = self.l - 1;
        let mut source = vec![[0; 4]; self.l];
        for ligne in self.pixels.chunks_exact_mut(self.l) {
            source.copy_from_slice(ligne);
            let mut somme = [0; 4];
            for i in 0..=2 * r {
                ajouter(&mut somme, &source[i.saturating_sub(r).min(fin)]);
            }
            for (x, p) in ligne.iter_mut().enumerate() {
                *p = diviser(somme, inverse);
                ajouter(&mut somme, &source[(x + r + 1).min(fin)]);
                retirer(&mut somme, &source[x.saturating_sub(r)]);
            }
        }
    }

    fn colonnes(&mut self, r: usize) {
        if r == 0 {
            return;
        }
        let (l, fin) = (self.l, self.h - 1);
        let inverse = 1.0 / (2 * r + 1) as f32;
        let source = self.pixels.clone();
        let ligne = |y: usize| &source[y * l..(y + 1) * l];
        let mut sommes = vec![[0; 4]; l];
        for i in 0..=2 * r {
            let s = ligne(i.saturating_sub(r).min(fin));
            sommes.iter_mut().zip(s).for_each(|(a, b)| ajouter(a, b));
        }
        for (y, cible) in self.pixels.chunks_exact_mut(l).enumerate() {
            let plus = ligne((y + r + 1).min(fin));
            let moins = ligne(y.saturating_sub(r));
            for ((c, s), (p, m)) in cible
                .iter_mut()
                .zip(&mut sommes)
                .zip(plus.iter().zip(moins))
            {
                *c = diviser(*s, inverse);
                ajouter(s, p);
                retirer(s, m);
            }
        }
    }

    pub fn adoucir(&mut self, rayon: f32) {
        for r in boites(rayon) {
            self.lignes(r);
            self.colonnes(r);
        }
    }
}

fn ajouter(a: &mut Large, b: &Large) {
    for (a, b) in a.iter_mut().zip(b) {
        *a += b;
    }
}

fn retirer(a: &mut Large, b: &Large) {
    for (a, b) in a.iter_mut().zip(b) {
        *a -= b;
    }
}

fn elargir(p: &[u8; 4]) -> Large {
    p.map(|v| u32::from(v) * FINESSE)
}

fn serrer(p: Large) -> [u8; 4] {
    p.map(|v| ((v + FINESSE / 2) / FINESSE).min(255) as u8)
}

// [FLO-06]
pub fn region(tuiles: &[Option<Tuile>], g: Grille, x: isize, y: isize, l: usize, h: usize) -> Plan {
    let mut pixels = vec![[0; 4]; l * h];
    let borne = |v: isize, max: usize| v.clamp(0, max as isize - 1) as usize;
    let mut lue = None;
    for j in 0..h {
        let sy = borne(y + j as isize, g.h);
        if let Some((k, _)) = lue.filter(|(_, v)| *v == sy) {
            pixels.copy_within(k * l..(k + 1) * l, j * l);
            continue;
        }
        lue = Some((j, sy));
        let cible = &mut pixels[j * l..(j + 1) * l];
        let mut i = 0;
        while i < l {
            let sx = borne(x + i as isize, g.l);
            let dedans = x + i as isize == sx as isize;
            let n = if dedans {
                (COTE - sx % COTE).min(g.l - sx).min(l - i)
            } else if x + (i as isize) < 0 {
                (-(x + i as isize) as usize).min(l - i)
            } else {
                l - i
            };
            if let Some(t) = &tuiles[sy / COTE * g.colonnes() + sx / COTE] {
                let o = sy % COTE * COTE + sx % COTE;
                let t = t.as_chunks::<4>().0;
                if dedans {
                    for (c, s) in cible[i..i + n].iter_mut().zip(&t[o..o + n]) {
                        *c = elargir(s);
                    }
                } else {
                    cible[i..i + n].fill(elargir(&t[o]));
                }
            }
            i += n;
        }
    }
    Plan { l, h, pixels }
}

// [FLO-07]
pub fn reduire(tuiles: &[Option<Tuile>], g: Grille, f: usize) -> Plan {
    let (l, h) = (g.l.div_ceil(f), g.h.div_ceil(f));
    let mut pixels = vec![[0_u32; 4]; l * h];
    for (i, t) in tuiles.iter().enumerate() {
        let (Some(t), c) = (t, g.cadre(i)) else {
            continue;
        };
        for y in 0..c.h {
            let ligne = &t.as_chunks::<4>().0[y * COTE..y * COTE + c.l];
            let cible = &mut pixels[(c.y + y) / f * l..];
            let mut x = c.x;
            let mut reste = ligne;
            while !reste.is_empty() {
                let n = (f - x % f).min(reste.len());
                let (bloc, suite) = reste.split_at(n);
                let somme = &mut cible[x / f];
                for p in bloc {
                    ajouter(somme, &p.map(u32::from));
                }
                x += n;
                reste = suite;
            }
        }
    }
    for (y, ligne) in pixels.chunks_exact_mut(l).enumerate() {
        let hauteur = f.min(g.h - y * f);
        for (x, p) in ligne.iter_mut().enumerate() {
            let n = hauteur * f.min(g.l - x * f);
            *p = diviser(*p, FINESSE as f32 / n as f32);
        }
    }
    Plan { l, h, pixels }
}

pub fn en_tuiles(plan: &Plan) -> Vec<Option<Tuile>> {
    let octets = plan
        .pixels
        .iter()
        .flat_map(|p| serrer(*p))
        .collect::<Vec<_>>();
    Grille {
        l: plan.l,
        h: plan.h,
    }
    .ranger(&octets)
}

fn tuile(f: impl FnOnce(&mut [[u8; 4]])) -> Option<Tuile> {
    let mut t = vec![0; OCTETS];
    let pixels = t.as_chunks_mut::<4>().0;
    f(pixels);
    let visible = pixels.iter().any(|p| p[3] > 0);
    visible.then(|| Rc::new(t))
}

fn meler(a: Large, b: Large, k: u32) -> Large {
    std::array::from_fn(|i| (a[i] * (256 - k) + b[i] * k + 128) >> 8)
}

// [FLO-08]
pub fn agrandir(plan: &Plan, f: usize, c: Cadre) -> Option<Tuile> {
    let place = |v: usize, max: usize| {
        let p = ((v as f32 + 0.5) / f as f32 - 0.5).clamp(0.0, (max - 1) as f32);
        let i = p as usize;
        (i, (i + 1).min(max - 1), ((p - i as f32) * 256.0) as u32)
    };
    let abscisses = (0..c.l).map(|x| place(c.x + x, plan.l)).collect::<Vec<_>>();
    tuile(|pixels| {
        for (y, ligne) in pixels
            .as_chunks_mut::<COTE>()
            .0
            .iter_mut()
            .take(c.h)
            .enumerate()
        {
            let (a, b, k) = place(c.y + y, plan.h);
            let (haut, bas) = (&plan.pixels[a * plan.l..], &plan.pixels[b * plan.l..]);
            for (p, (g, d, q)) in ligne.iter_mut().zip(&abscisses) {
                let dessus = meler(haut[*g], haut[*d], *q);
                *p = serrer(meler(dessus, meler(bas[*g], bas[*d], *q), k));
            }
        }
    })
}

// [FLO-09]
pub fn gaussien(source: &[Option<Tuile>], g: Grille, c: Cadre, rayon: f32) -> Option<Tuile> {
    let m = boites(rayon).iter().sum::<usize>();
    let mut plan = region(
        source,
        g,
        c.x as isize - m as isize,
        c.y as isize - m as isize,
        c.l + 2 * m,
        c.h + 2 * m,
    );
    plan.adoucir(rayon);
    tuile(|pixels| {
        for (y, ligne) in pixels
            .as_chunks_mut::<COTE>()
            .0
            .iter_mut()
            .take(c.h)
            .enumerate()
        {
            let o = (y + m) * plan.l + m;
            for (p, s) in ligne.iter_mut().zip(&plan.pixels[o..o + c.l]) {
                *p = serrer(*s);
            }
        }
    })
}

// [FLO-10]
pub fn nettete(
    source: &[Option<Tuile>],
    g: Grille,
    i: usize,
    force: f32,
    rayon: f32,
) -> Option<Tuile> {
    let origine = source[i].as_ref()?;
    let floue = gaussien(source, g, g.cadre(i), rayon)?;
    let mut t = origine.as_ref().clone();
    let paires = t.as_chunks_mut::<4>().0.iter_mut();
    for (p, f) in paires.zip(floue.as_chunks::<4>().0) {
        let max = f32::from(p[3]);
        for k in 0..3 {
            let v = f32::from(p[k]);
            p[k] = (v + (v - f32::from(f[k])) * force).round().clamp(0.0, max) as u8;
        }
    }
    Some(Rc::new(t))
}

// [FLO-11]
pub fn pixeliser(source: &[Option<Tuile>], g: Grille, c: Cadre, cote: usize) -> Option<Tuile> {
    let (x0, y0) = (c.x / cote * cote, c.y / cote * cote);
    let x1 = (c.x + c.l).next_multiple_of(cote).min(g.l);
    let y1 = (c.y + c.h).next_multiple_of(cote).min(g.h);
    let plan = region(source, g, x0 as isize, y0 as isize, x1 - x0, y1 - y0);
    let colonnes = plan.l.div_ceil(cote);
    let mut sommes = vec![([0_u32; 4], 0_u32); colonnes * plan.h.div_ceil(cote)];
    for (y, ligne) in plan.pixels.chunks_exact(plan.l).enumerate() {
        for (x, p) in ligne.iter().enumerate() {
            let (somme, n) = &mut sommes[y / cote * colonnes + x / cote];
            ajouter(somme, &p.map(|v| v / FINESSE));
            *n += 1;
        }
    }
    let blocs = sommes
        .iter()
        .map(|(somme, n)| somme.map(|v| ((v + n / 2) / n) as u8))
        .collect::<Vec<_>>();
    tuile(|pixels| {
        for y in 0..c.h {
            for x in 0..c.l {
                let bloc = (c.y + y - y0) / cote * colonnes + (c.x + x - x0) / cote;
                pixels[y * COTE + x] = blocs[bloc];
            }
        }
    })
}

// [FLO-12]
pub fn mouvement(
    source: &[Option<Tuile>],
    g: Grille,
    c: Cadre,
    angle: f32,
    distance: f32,
) -> Option<Tuile> {
    let (sin, cos) = f64::from(-angle).to_radians().sin_cos();
    let droit = cos.abs() >= sin.abs();
    let (long, large) = if droit { (cos, sin) } else { (sin, cos) };
    let pente = large / long;
    let r = (f64::from(distance) * long.abs() / 2.0).round() as usize;
    let (x0, y0, l, h) = if droit {
        (c.x, c.y, c.l, c.h)
    } else {
        (c.y, c.x, c.h, c.l)
    };
    let decalage = |x: isize| {
        let p = x as f64 * pente;
        (p.floor() as isize, ((p - p.floor()) * 256.0) as u32)
    };
    let debut = x0 as isize - r as isize;
    let fuites = (0..l + 2 * r)
        .map(|i| decalage(debut + i as isize))
        .collect::<Vec<_>>();
    let utiles = &fuites[r..r + l];
    let (premier, dernier) = (utiles[0].0, utiles[l - 1].0);
    let bas = y0 as isize - premier.max(dernier) - 1;
    let haut = (y0 + h) as isize - premier.min(dernier) + 1;
    let etroit = (haut - bas) as usize;
    let extremes = (fuites[0].0, fuites[fuites.len() - 1].0);
    let marge = extremes.0.min(extremes.1);
    let hauteur = etroit + 2 + (extremes.0.max(extremes.1) - marge) as usize;
    let lire = |x: isize, y: isize, l: usize, h: usize| {
        if droit {
            region(source, g, x, y, l, h)
        } else {
            transposer(region(source, g, y, x, h, l))
        }
    };
    let plan = lire(debut, bas + marge, l + 2 * r, hauteur);
    let mut penche = Plan {
        l: plan.l,
        h: etroit,
        pixels: vec![[0; 4]; plan.l * etroit],
    };
    for (j, ligne) in penche.pixels.chunks_exact_mut(plan.l).enumerate() {
        for (x, (p, (d, k))) in ligne.iter_mut().zip(&fuites).enumerate() {
            let o = (j + (d - marge) as usize) * plan.l + x;
            *p = meler(plan.pixels[o], plan.pixels[o + plan.l], *k);
        }
    }
    penche.lignes(r);
    tuile(|pixels| {
        for y in 0..h {
            for (x, (d, k)) in utiles.iter().enumerate() {
                let j = ((y0 + y) as isize - d - bas) as usize;
                let o = j * penche.l + r + x;
                let p = meler(penche.pixels[o], penche.pixels[o - penche.l], *k);
                let cible = if droit { y * COTE + x } else { x * COTE + y };
                pixels[cible] = serrer(p);
            }
        }
    })
}

fn transposer(plan: Plan) -> Plan {
    let (l, h) = (plan.h, plan.l);
    let pixels = (0..l * h).map(|i| plan.pixels[i % l * h + i / l]);
    Plan {
        l,
        h,
        pixels: pixels.collect(),
    }
}
