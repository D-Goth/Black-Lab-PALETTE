use crate::tuiles::{premultiplier, separer};
use serde::Deserialize;

pub type Table = [u8; 256];
type Rvb = [f32; 3];

// [TON-01]
#[derive(Clone, Debug, PartialEq, Deserialize)]
#[serde(tag = "genre", rename_all = "lowercase")]
pub enum Tons {
    Lumiere {
        luminosite: f32,
        contraste: f32,
        ombres: f32,
        hautes: f32,
    },
    Niveaux {
        canaux: [[f32; 5]; 4],
    },
    Courbes {
        canaux: [Vec<[f32; 2]>; 4],
    },
    Balance {
        temperature: f32,
        nuance: f32,
    },
    Teinte {
        teinte: f32,
        saturation: f32,
        clarte: f32,
    },
    Gris,
    Sepia,
    Inverser,
    Posteriser {
        paliers: f32,
    },
}

// [TON-02]
pub enum Point {
    Tables(Box<[Table; 3]>),
    Gris(Box<[Table; 3]>),
    Teinte([f32; 3]),
}

fn table(f: impl Fn(f32) -> f32) -> Table {
    std::array::from_fn(|i| (f(i as f32 / 255.0) * 255.0).round().clamp(0.0, 255.0) as u8)
}

fn cent(v: f32) -> f32 {
    if v.is_finite() {
        v.clamp(-100.0, 100.0) / 100.0
    } else {
        0.0
    }
}

// [TON-03]
fn lumiere(v: f32, [luminosite, contraste, ombres, hautes]: [f32; 4]) -> f32 {
    let force = |r: f32| if r > 0.0 { r * 3.0 } else { r * 0.9 };
    let v = v.powf(2_f32.powf(-1.5 * luminosite));
    let v = v + force(ombres) * v * (1.0 - v).powi(3);
    let v = v - force(-hautes) * (1.0 - v) * v.powi(3);
    if contraste > 0.0 {
        let pente = contraste * 8.0;
        let s = |v: f32| (pente * (v - 0.5)).tanh();
        0.5 + s(v) / s(1.0) * 0.5
    } else {
        0.5 + (v - 0.5) * (1.0 + contraste)
    }
}

// [TON-04]
fn niveaux(v: f32, [noir, gamma, blanc, bas, haut]: [f32; 5]) -> f32 {
    let [noir, blanc, bas, haut] = [noir, blanc, bas, haut].map(|v| v.clamp(0.0, 255.0) / 255.0);
    let v = ((v - noir) / (blanc - noir).max(1.0 / 255.0)).clamp(0.0, 1.0);
    bas + (haut - bas) * v.powf(1.0 / gamma.clamp(0.1, 10.0))
}

// [TON-05]
pub fn courbe(points: &[[f32; 2]]) -> Table {
    let mut p = points
        .iter()
        .filter(|p| p.iter().all(|v| v.is_finite()))
        .map(|p| p.map(|v| v.clamp(0.0, 255.0)))
        .collect::<Vec<_>>();
    p.sort_by(|a, b| a[0].total_cmp(&b[0]));
    p.dedup_by(|a, b| a[0] - b[0] < 0.5);
    let (Some(premier), Some(dernier)) = (p.first().copied(), p.last().copied()) else {
        return table(|v| v);
    };
    let pentes = p
        .windows(2)
        .map(|w| (w[1][1] - w[0][1]) / (w[1][0] - w[0][0]))
        .collect::<Vec<_>>();
    let tangente = |i: usize| match (i.checked_sub(1).map(|j| pentes[j]), pentes.get(i)) {
        (Some(a), Some(b)) if a * b > 0.0 => 2.0 * a * b / (a + b),
        (Some(_), Some(_)) => 0.0,
        (a, b) => a.or(b.copied()).unwrap_or(0.0),
    };
    let tangentes = (0..p.len()).map(tangente).collect::<Vec<_>>();
    table(|v| {
        let x = v * 255.0;
        let y = if x <= premier[0] {
            premier[1]
        } else if x >= dernier[0] {
            dernier[1]
        } else {
            let i = p.partition_point(|q| q[0] <= x) - 1;
            let l = p[i + 1][0] - p[i][0];
            let t = (x - p[i][0]) / l;
            let (a, b) = (t * t, t * t * t);
            (2.0 * b - 3.0 * a + 1.0) * p[i][1]
                + (b - 2.0 * a + t) * l * tangentes[i]
                + (3.0 * a - 2.0 * b) * p[i + 1][1]
                + (b - a) * l * tangentes[i + 1]
        };
        y / 255.0
    })
}

fn enchainer(canaux: &[Table; 4]) -> Box<[Table; 3]> {
    let [ensemble, reste @ ..] = canaux;
    Box::new([0, 1, 2].map(|c: usize| reste[c].map(|v| ensemble[usize::from(v)])))
}

impl Tons {
    // [TON-06]
    pub fn preparer(&self) -> Point {
        let trois = |t: Table| Point::Tables(Box::new([t; 3]));
        match self {
            Tons::Lumiere {
                luminosite,
                contraste,
                ombres,
                hautes,
            } => {
                let r = [*luminosite, *contraste, *ombres, *hautes].map(cent);
                trois(table(|v| lumiere(v, r)))
            }
            Tons::Niveaux { canaux } => {
                Point::Tables(enchainer(&canaux.map(|r| table(|v| niveaux(v, r)))))
            }
            Tons::Courbes { canaux } => {
                Point::Tables(enchainer(&canaux.each_ref().map(|p| courbe(p))))
            }
            Tons::Balance {
                temperature,
                nuance,
            } => {
                let (t, n) = (cent(*temperature) * 0.3, cent(*nuance) * 0.2);
                let gains = [1.0 + t + n * 0.5, 1.0 - n, 1.0 - t + n * 0.5];
                let ensemble = 0.3 * gains[0] + 0.59 * gains[1] + 0.11 * gains[2];
                Point::Tables(Box::new(gains.map(|g| table(|v| v * g / ensemble))))
            }
            Tons::Teinte {
                teinte,
                saturation,
                clarte,
            } => {
                let teinte = if teinte.is_finite() { *teinte } else { 0.0 };
                let tour = (teinte / 60.0).rem_euclid(6.0);
                Point::Teinte([tour, cent(*saturation) + 1.0, cent(*clarte)])
            }
            Tons::Gris => Point::Gris(Box::new([table(|v| v); 3])),
            Tons::Sepia => {
                let tons = [0.82, 1.0, 1.28].map(|g: f32| table(|v| v.powf(g)));
                Point::Gris(Box::new(tons))
            }
            Tons::Inverser => trois(table(|v| 1.0 - v)),
            Tons::Posteriser { paliers } => {
                let n = paliers.clamp(2.0, 64.0).round() - 1.0;
                trois(table(|v| (v * n).round() / n))
            }
        }
    }
}

// [TON-07]
fn teinter(p: [u8; 3], [tour, saturation, clarte]: [f32; 3]) -> [u8; 3] {
    let c: Rvb = p.map(|v| f32::from(v) / 255.0);
    let haut = c[0].max(c[1]).max(c[2]);
    let bas = c[0].min(c[1]).min(c[2]);
    let (l, d) = ((haut + bas) / 2.0, haut - bas);
    let mut teinte = 0.0;
    let mut s = 0.0;
    if d > 0.0 {
        s = d / (1.0 - (2.0 * l - 1.0).abs());
        teinte = if haut == c[0] {
            (c[1] - c[2]) / d
        } else if haut == c[1] {
            (c[2] - c[0]) / d + 2.0
        } else {
            (c[0] - c[1]) / d + 4.0
        } + tour;
    }
    let d = (1.0 - (2.0 * l - 1.0).abs()) * (s * saturation).min(1.0);
    let bas = l - d / 2.0;
    [0.0, 4.0, 2.0].map(|ecart| {
        let k = (teinte + ecart).rem_euclid(6.0);
        let v = bas + d * ((k - 3.0).abs() - 1.0).clamp(0.0, 1.0);
        let v = if clarte > 0.0 {
            v + (1.0 - v) * clarte
        } else {
            v * (1.0 + clarte)
        };
        (v * 255.0).round().clamp(0.0, 255.0) as u8
    })
}

impl Point {
    fn un(&self, [r, v, b, a]: [u8; 4]) -> [u8; 4] {
        let c = [r, v, b];
        let [r, v, b] = match self {
            Point::Tables(t) => [0, 1, 2].map(|i| t[i][usize::from(c[i])]),
            Point::Gris(t) => {
                let [r, v, b] = c.map(u32::from);
                let gris = (r * 77 + v * 151 + b * 28 + 128) >> 8;
                [0, 1, 2].map(|i: usize| t[i][gris as usize])
            }
            Point::Teinte(reglage) => teinter(c, *reglage),
        };
        [r, v, b, a]
    }

    // [TON-08]
    pub fn appliquer(&self, pixels: &mut [[u8; 4]]) {
        for p in pixels.iter_mut().filter(|p| p[3] > 0) {
            *p = premultiplier(self.un(separer(*p)));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sur(tons: &Tons, p: [u8; 4]) -> [u8; 4] {
        let mut p = [p];
        tons.preparer().appliquer(&mut p);
        p[0]
    }

    fn tables(tons: &Tons) -> [Table; 3] {
        match tons.preparer() {
            Point::Tables(t) => *t,
            _ => panic!(),
        }
    }

    const NEUTRE: [f32; 5] = [0.0, 1.0, 255.0, 0.0, 255.0];

    #[test]
    fn un_reglage_neutre_ne_change_rien() {
        let droite = vec![[0.0, 0.0], [255.0, 255.0]];
        let zero = 0.0;
        for tons in [
            Tons::Lumiere {
                luminosite: zero,
                contraste: zero,
                ombres: zero,
                hautes: zero,
            },
            Tons::Niveaux {
                canaux: [NEUTRE; 4],
            },
            Tons::Courbes {
                canaux: [droite.clone(), droite, vec![], vec![]],
            },
            Tons::Balance {
                temperature: zero,
                nuance: zero,
            },
            Tons::Teinte {
                teinte: 360.0,
                saturation: zero,
                clarte: zero,
            },
        ] {
            for i in 0..=255_u8 {
                let p = [i, 255 - i, i / 3, 255];
                assert_eq!(sur(&tons, p), p, "{tons:?}");
            }
            assert_eq!(sur(&tons, [10, 60, 0, 90]), [10, 60, 0, 90]);
        }
    }

    #[test]
    fn la_lumiere_reste_croissante_et_garde_les_extremes() {
        for i in 0..81 {
            let r = |k: i32| (i / 3_i32.pow(k as u32) % 3 - 1) as f32 * 100.0;
            let t = tables(&Tons::Lumiere {
                luminosite: r(0),
                contraste: r(1).max(-50.0),
                ombres: r(2),
                hautes: r(3),
            })[0];
            assert!(t.windows(2).all(|w| w[0] <= w[1]), "{i}");
            if r(1) >= 0.0 {
                assert_eq!((t[0], t[255]), (0, 255));
            }
        }
        let t = |ombres, hautes| {
            tables(&Tons::Lumiere {
                luminosite: 0.0,
                contraste: 0.0,
                ombres,
                hautes,
            })[0]
        };
        assert!(t(60.0, 0.0)[40] > 70 && t(60.0, 0.0)[230] < 234);
        assert!(t(0.0, -60.0)[215] < 185 && t(0.0, 60.0)[215] > 215);
    }

    #[test]
    fn niveaux_et_courbes() {
        let mut canaux = [NEUTRE; 4];
        canaux[0] = [50.0, 1.0, 200.0, 0.0, 255.0];
        canaux[1] = [0.0, 1.0, 255.0, 255.0, 0.0];
        let t = tables(&Tons::Niveaux { canaux });
        assert_eq!((t[1][50], t[1][125], t[1][200]), (0, 127, 255));
        assert_eq!((t[0][20], t[0][240]), (255, 0));
        let c = courbe(&[[0.0, 0.0], [64.0, 120.0], [128.0, 130.0], [255.0, 255.0]]);
        assert_eq!((c[0], c[64], c[128], c[255]), (0, 120, 130, 255));
        assert!(c.windows(2).all(|w| w[0] <= w[1]));
        assert_eq!(courbe(&[[100.0, 30.0], [f32::NAN, 2.0]]), [30; 256]);
    }

    #[test]
    fn couleurs_connues() {
        let teinte = |teinte, saturation, clarte| Tons::Teinte {
            teinte,
            saturation,
            clarte,
        };
        let rouge = [255, 0, 0, 255];
        assert_eq!(sur(&teinte(120.0, 0.0, 0.0), rouge), [0, 255, 0, 255]);
        assert_eq!(sur(&teinte(-120.0, 0.0, 0.0), rouge), [0, 0, 255, 255]);
        assert_eq!(sur(&teinte(0.0, -100.0, 0.0), rouge), [128, 128, 128, 255]);
        assert_eq!(sur(&teinte(0.0, 0.0, 100.0), rouge), [255; 4]);
        assert_eq!(sur(&Tons::Gris, [255; 4]), [255; 4]);
        assert_eq!(sur(&Tons::Inverser, [0, 255, 10, 255]), [255, 0, 245, 255]);
        assert_eq!(sur(&Tons::Inverser, [0; 4]), [0; 4]);
        let [r, v, b, _] = sur(&Tons::Sepia, [120, 120, 120, 255]);
        assert!(r > v && v > b);
        let chaud = Tons::Balance {
            temperature: 50.0,
            nuance: 0.0,
        };
        let [r, _, b, _] = sur(&chaud, [120, 120, 120, 255]);
        assert!(r > 125 && b < 115);
        let t = tables(&Tons::Posteriser { paliers: 2.0 })[0];
        assert_eq!((t[127], t[128]), (0, 255));
    }

    #[test]
    fn se_lit_depuis_la_page() {
        let t: Tons = serde_json::from_str(r#"{"genre":"gris"}"#).unwrap();
        assert_eq!(t, Tons::Gris);
        assert!(serde_json::from_str::<Tons>(r#"{"genre":"autre"}"#).is_err());
    }
}
