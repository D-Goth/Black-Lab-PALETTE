use crate::tuiles::mul;

// [FUS-01]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    Normal,
    Produit,
    Ecran,
    Superposition,
    Assombrir,
    Eclaircir,
    DensiteMoins,
    DensitePlus,
    LumiereCrue,
    LumiereDouce,
    Addition,
    Difference,
    Exclusion,
    Teinte,
    Saturation,
    Couleur,
    Luminosite,
    Effacer,
}

const NOMS: [(&str, Mode); 18] = [
    ("source-over", Mode::Normal),
    ("multiply", Mode::Produit),
    ("screen", Mode::Ecran),
    ("overlay", Mode::Superposition),
    ("darken", Mode::Assombrir),
    ("lighten", Mode::Eclaircir),
    ("color-dodge", Mode::DensiteMoins),
    ("color-burn", Mode::DensitePlus),
    ("hard-light", Mode::LumiereCrue),
    ("soft-light", Mode::LumiereDouce),
    ("lighter", Mode::Addition),
    ("difference", Mode::Difference),
    ("exclusion", Mode::Exclusion),
    ("hue", Mode::Teinte),
    ("saturation", Mode::Saturation),
    ("color", Mode::Couleur),
    ("luminosity", Mode::Luminosite),
    ("destination-out", Mode::Effacer),
];

impl Mode {
    pub fn lire(nom: &str) -> Option<Mode> {
        NOMS.iter().find(|(n, _)| *n == nom).map(|(_, m)| *m)
    }

    pub fn nom(self) -> &'static str {
        NOMS.iter()
            .find(|(_, m)| *m == self)
            .map_or("source-over", |(n, _)| n)
    }
}

type Rvb = [f32; 3];

// [FUS-02]
fn normal(dessous: &mut [u8; 4], source: [u8; 4], force: u32) {
    let a = mul(u32::from(source[3]), force);
    if a == 255 {
        *dessous = source;
        return;
    }
    let garde = 255 - a;
    for (d, s) in dessous.iter_mut().zip(source) {
        *d = (mul(u32::from(s), force) + mul(u32::from(*d), garde)).min(255) as u8;
    }
}

fn effacer(dessous: &mut [u8; 4], source: [u8; 4], force: u32) {
    let garde = 255 - mul(u32::from(source[3]), force);
    for d in dessous {
        *d = mul(u32::from(*d), garde) as u8;
    }
}

// [FUS-03]
fn melange(d: &mut [u8; 4], s: [u8; 4], force: u32, f: impl Fn(Rvb, Rvb) -> Rvb) {
    let ab = f32::from(d[3]) / 255.0;
    let pleine = f32::from(s[3]) / 255.0;
    let k = force as f32 / 255.0;
    let sa = pleine * k;
    if ab == 0.0 || pleine == 0.0 {
        normal(d, s, force);
        return;
    }
    let cb = [0, 1, 2].map(|i| (f32::from(d[i]) / 255.0 / ab).min(1.0));
    let cs = [0, 1, 2].map(|i| (f32::from(s[i]) / 255.0 / pleine).min(1.0));
    let b = f(cb, cs);
    for i in 0..3 {
        let v = cs[i] * sa * (1.0 - ab) + cb[i] * ab * (1.0 - sa) + b[i] * sa * ab;
        d[i] = (v * 255.0 + 0.5) as u8;
    }
    d[3] = ((sa + ab - sa * ab) * 255.0 + 0.5) as u8;
}

fn par_canal(f: impl Fn(f32, f32) -> f32) -> impl Fn(Rvb, Rvb) -> Rvb {
    move |b, s| [f(b[0], s[0]), f(b[1], s[1]), f(b[2], s[2])]
}

fn crue(b: f32, s: f32) -> f32 {
    if s <= 0.5 {
        2.0 * b * s
    } else {
        1.0 - 2.0 * (1.0 - b) * (1.0 - s)
    }
}

fn douce(b: f32, s: f32) -> f32 {
    if s <= 0.5 {
        return b - (1.0 - 2.0 * s) * b * (1.0 - b);
    }
    let d = if b <= 0.25 {
        ((16.0 * b - 12.0) * b + 4.0) * b
    } else {
        b.sqrt()
    };
    b + (2.0 * s - 1.0) * (d - b)
}

fn moins(b: f32, s: f32) -> f32 {
    if b == 0.0 {
        0.0
    } else if s >= 1.0 {
        1.0
    } else {
        (b / (1.0 - s)).min(1.0)
    }
}

fn plus(b: f32, s: f32) -> f32 {
    if b >= 1.0 {
        1.0
    } else if s <= 0.0 {
        0.0
    } else {
        1.0 - ((1.0 - b) / s).min(1.0)
    }
}

// [FUS-04]
fn lum(c: Rvb) -> f32 {
    0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
}

fn sat(c: Rvb) -> f32 {
    c[0].max(c[1]).max(c[2]) - c[0].min(c[1]).min(c[2])
}

fn poser_lum(c: Rvb, l: f32) -> Rvb {
    let e = l - lum(c);
    let c = c.map(|v| v + e);
    let bas = c[0].min(c[1]).min(c[2]);
    let haut = c[0].max(c[1]).max(c[2]);
    c.map(|v| {
        let mut v = v;
        if bas < 0.0 {
            v = l + (v - l) * l / (l - bas);
        }
        if haut > 1.0 {
            v = l + (v - l) * (1.0 - l) / (haut - l);
        }
        v.clamp(0.0, 1.0)
    })
}

fn poser_sat(c: Rvb, s: f32) -> Rvb {
    let bas = c[0].min(c[1]).min(c[2]);
    let ecart = sat(c);
    if ecart == 0.0 {
        return [0.0; 3];
    }
    c.map(|v| (v - bas) * s / ecart)
}

// [FUS-05]
pub fn fondre(
    dessous: &mut [[u8; 4]],
    sources: impl Iterator<Item = ([u8; 4], u32)>,
    force: u32,
    mode: Mode,
) {
    let paires = dessous
        .iter_mut()
        .zip(sources)
        .map(|(d, (s, k))| (d, s, if force == 255 { k } else { mul(k, force) }))
        .filter(|(_, s, k)| s[3] != 0 && *k != 0);
    macro_rules! tous {
        ($f:expr) => {{
            let f = $f;
            paires.for_each(|(d, s, k)| melange(d, s, k, &f))
        }};
    }
    match mode {
        Mode::Normal => paires.for_each(|(d, s, k)| normal(d, s, k)),
        Mode::Effacer => paires.for_each(|(d, s, k)| effacer(d, s, k)),
        Mode::Produit => tous!(par_canal(|b, s| b * s)),
        Mode::Ecran => tous!(par_canal(|b, s| b + s - b * s)),
        Mode::Superposition => tous!(par_canal(|b, s| crue(s, b))),
        Mode::Assombrir => tous!(par_canal(f32::min)),
        Mode::Eclaircir => tous!(par_canal(f32::max)),
        Mode::DensiteMoins => tous!(par_canal(moins)),
        Mode::DensitePlus => tous!(par_canal(plus)),
        Mode::LumiereCrue => tous!(par_canal(crue)),
        Mode::LumiereDouce => tous!(par_canal(douce)),
        Mode::Addition => tous!(par_canal(|b, s| (b + s).min(1.0))),
        Mode::Difference => tous!(par_canal(|b, s| (b - s).abs())),
        Mode::Exclusion => tous!(par_canal(|b, s| b + s - 2.0 * b * s)),
        Mode::Teinte => tous!(|b, s| poser_lum(poser_sat(s, sat(b)), lum(b))),
        Mode::Saturation => tous!(|b, s| poser_lum(poser_sat(b, sat(s)), lum(b))),
        Mode::Couleur => tous!(|b, s| poser_lum(s, lum(b))),
        Mode::Luminosite => tous!(|b, s| poser_lum(b, lum(s))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn un(mode: Mode, dessous: [u8; 4], source: [u8; 4], force: u32) -> [u8; 4] {
        let mut d = [dessous];
        fondre(&mut d, std::iter::once((source, 255)), force, mode);
        d[0]
    }

    #[test]
    fn valeurs_connues() {
        let (gris, orange) = ([128, 128, 128, 255], [200, 100, 50, 255]);
        for (mode, attendu) in [
            (Mode::Normal, [200, 100, 50]),
            (Mode::Produit, [100, 50, 25]),
            (Mode::Ecran, [228, 178, 153]),
            (Mode::Assombrir, [128, 100, 50]),
            (Mode::Eclaircir, [200, 128, 128]),
            (Mode::Addition, [255, 228, 178]),
            (Mode::Difference, [72, 28, 78]),
            (Mode::Exclusion, [127, 128, 128]),
            (Mode::Saturation, [128, 128, 128]),
        ] {
            let r = un(mode, gris, orange, 255);
            for i in 0..3 {
                assert!(r[i].abs_diff(attendu[i]) <= 1, "{mode:?} {r:?}");
            }
            assert_eq!(r[3], 255);
        }
    }

    #[test]
    fn sur_du_vide_la_source_reste_intacte() {
        for (_, mode) in NOMS.iter().filter(|(_, m)| *m != Mode::Effacer) {
            assert_eq!(un(*mode, [0; 4], [60, 30, 10, 90], 255), [60, 30, 10, 90]);
        }
    }

    #[test]
    fn le_resultat_reste_premultiplie() {
        for (_, mode) in NOMS {
            for a in [1, 40, 128, 254] {
                for b in [3, 77, 200, 255] {
                    let r = un(mode, [b, b / 2, 0, b], [a, 0, a / 3, a], 190);
                    assert!(r[..3].iter().all(|v| *v <= r[3]), "{mode:?} {r:?}");
                }
            }
        }
    }

    #[test]
    fn les_noms_font_l_aller_retour() {
        for (nom, mode) in NOMS {
            assert_eq!(Mode::lire(nom), Some(mode));
            assert_eq!(mode.nom(), nom);
        }
        assert_eq!(Mode::lire("inconnu"), None);
    }
}
