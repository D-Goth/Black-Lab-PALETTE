use crate::COTE;
use std::rc::Rc;

// [TUI-01]
pub type Tuile = Rc<Vec<u8>>;

pub const OCTETS: usize = COTE * COTE * 4;

// [TUI-02]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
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
                        *d = premultiplier(*s);
                    }
                }
                visible.then(|| Rc::new(tuile))
            })
            .collect()
    }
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
