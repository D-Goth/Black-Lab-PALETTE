use crate::COTE;
use std::rc::Rc;

// [TUI-01]
pub type Tuile = Rc<Vec<u8>>;

pub const OCTETS: usize = COTE * COTE * 4;

// [TUI-02]
#[derive(Clone, Copy, Debug, PartialEq, Eq, serde::Serialize)]
pub struct Cadre {
    pub x: usize,
    pub y: usize,
    pub l: usize,
    pub h: usize,
}

impl Cadre {
    pub fn union(self, autre: Cadre) -> Cadre {
        let x = self.x.min(autre.x);
        let y = self.y.min(autre.y);
        Cadre {
            x,
            y,
            l: (self.x + self.l).max(autre.x + autre.l) - x,
            h: (self.y + self.h).max(autre.y + autre.h) - y,
        }
    }

    pub fn touche(self, autre: Cadre) -> bool {
        self.x < autre.x + autre.l
            && autre.x < self.x + self.l
            && self.y < autre.y + autre.h
            && autre.y < self.y + self.h
    }
}

// [TUI-03]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Grille {
    pub l: usize,
    pub h: usize,
}

impl Grille {
    pub fn colonnes(self) -> usize {
        self.l.div_ceil(COTE)
    }

    pub fn total(self) -> usize {
        self.colonnes() * self.h.div_ceil(COTE)
    }

    pub fn cadre(self, i: usize) -> Cadre {
        let x = i % self.colonnes() * COTE;
        let y = i / self.colonnes() * COTE;
        Cadre {
            x,
            y,
            l: COTE.min(self.l - x),
            h: COTE.min(self.h - y),
        }
    }

    // [TUI-04]
    pub fn decouper(self, pixels: &[u8]) -> Vec<Option<Tuile>> {
        self.repartir(pixels, premultiplier)
    }

    pub fn ranger(self, pixels: &[u8]) -> Vec<Option<Tuile>> {
        self.repartir(pixels, |p| p)
    }

    fn repartir(self, pixels: &[u8], f: impl Fn([u8; 4]) -> [u8; 4]) -> Vec<Option<Tuile>> {
        (0..self.total())
            .map(|i| {
                let c = self.cadre(i);
                let mut tuile = vec![0; OCTETS];
                let mut visible = false;
                for y in 0..c.h {
                    let o = ((c.y + y) * self.l + c.x) * 4;
                    let source = pixels[o..o + c.l * 4].as_chunks::<4>().0;
                    let cible = tuile[y * COTE * 4..].as_chunks_mut::<4>().0;
                    for (d, s) in cible.iter_mut().zip(source) {
                        visible |= s[3] > 0;
                        *d = f(*s);
                    }
                }
                visible.then(|| Rc::new(tuile))
            })
            .collect()
    }
}

// [TUI-06]
pub fn tuile_decalee(
    source: &[Option<Tuile>],
    de: Grille,
    vers: Grille,
    i: usize,
    dx: isize,
    dy: isize,
    octets: usize,
) -> Option<Tuile> {
    let c = vers.cadre(i);
    let gauche = c.x as isize - dx;
    let haut = c.y as isize - dy;
    let borne = |v: isize, max: usize| v.clamp(0, max as isize) as usize;
    let (x0, x1) = (borne(gauche, de.l), borne(gauche + c.l as isize, de.l));
    let (y0, y1) = (borne(haut, de.h), borne(haut + c.h as isize, de.h));
    let mut sortie: Option<Vec<u8>> = None;
    if x0 >= x1 || y0 >= y1 {
        return None;
    }
    for ty in y0 / COTE..=(y1 - 1) / COTE {
        for tx in x0 / COTE..=(x1 - 1) / COTE {
            let Some(t) = &source[ty * de.colonnes() + tx] else {
                continue;
            };
            let (ax, bx) = (x0.max(tx * COTE), x1.min((tx + 1) * COTE));
            let (ay, by) = (y0.max(ty * COTE), y1.min((ty + 1) * COTE));
            let s = sortie.get_or_insert_with(|| vec![0; COTE * COTE * octets]);
            let n = (bx - ax) * octets;
            for y in ay..by {
                let o = ((y - ty * COTE) * COTE + ax - tx * COTE) * octets;
                let cx = (ax as isize - gauche) as usize;
                let d = ((y as isize - haut) as usize * COTE + cx) * octets;
                s[d..d + n].copy_from_slice(&t[o..o + n]);
            }
        }
    }
    let visible = |s: &Vec<u8>| s.as_chunks::<4>().0.iter().any(|p| *p != [0; 4]);
    sortie.filter(visible).map(Rc::new)
}

pub fn mul(a: u32, b: u32) -> u32 {
    let t = a * b + 128;
    (t + (t >> 8)) >> 8
}

// [TUI-05]
pub fn premultiplier(p: [u8; 4]) -> [u8; 4] {
    let a = u32::from(p[3]);
    if a == 255 {
        return p;
    }
    let c = |v: u8| mul(u32::from(v), a) as u8;
    [c(p[0]), c(p[1]), c(p[2]), p[3]]
}

pub fn separer(p: [u8; 4]) -> [u8; 4] {
    let a = u32::from(p[3]);
    if a == 255 {
        return p;
    }
    if a == 0 {
        return [0; 4];
    }
    let c = |v: u8| ((u32::from(v) * 255 + a / 2) / a).min(255) as u8;
    [c(p[0]), c(p[1]), c(p[2]), p[3]]
}
