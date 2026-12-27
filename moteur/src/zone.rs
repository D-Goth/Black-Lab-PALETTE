use crate::COTE;
use crate::document::{Document, Image};
use crate::rendu::composer;
use crate::selection::Selection;
use crate::tuiles::{Cadre, Tuile};
use std::rc::Rc;

// [ZON-01]
#[derive(Clone, Copy, Debug)]
pub struct Recherche {
    pub x: usize,
    pub y: usize,
    pub tolerance: u8,
    pub contigu: bool,
    pub image: bool,
}

// [ZON-02]
struct Ressemblance<'a> {
    image: &'a Image,
    recherche: Recherche,
    couleur: [u8; 4],
    tuiles: Vec<Option<Rc<Vec<bool>>>>,
}

fn pixels(image: &Image, entiere: bool, i: usize) -> Option<Tuile> {
    if !entiere {
        return image.calques[image.actif].tuiles[i].clone();
    }
    let cadre = Cadre {
        x: 0,
        y: 0,
        l: COTE,
        h: COTE,
    };
    let mut t = vec![0; COTE * COTE * 4];
    composer(&image.calques, None, i, cadre, t.as_chunks_mut::<4>().0);
    Some(Rc::new(t))
}

impl Ressemblance<'_> {
    fn proche(&self, p: [u8; 4]) -> bool {
        let t = self.recherche.tolerance;
        p.iter().zip(self.couleur).all(|(a, b)| a.abs_diff(b) <= t)
    }

    fn tuile(&mut self, i: usize) -> Rc<Vec<bool>> {
        if let Some(t) = &self.tuiles[i] {
            return t.clone();
        }
        let t = match pixels(self.image, self.recherche.image, i) {
            Some(t) => t
                .as_chunks::<4>()
                .0
                .iter()
                .map(|p| self.proche(*p))
                .collect(),
            None => vec![self.proche([0; 4]); COTE * COTE],
        };
        let t = Rc::new(t);
        self.tuiles[i] = Some(t.clone());
        t
    }
}

// [ZON-03]
pub fn chercher(image: &Image, r: Recherche) -> Option<Selection> {
    let g = image.grille;
    if r.x >= g.l || r.y >= g.h {
        return None;
    }
    let depart = r.y / COTE * g.colonnes() + r.x / COTE;
    let couleur = pixels(image, r.image, depart).map_or([0; 4], |t| {
        t.as_chunks::<4>().0[r.y % COTE * COTE + r.x % COTE]
    });
    let mut proches = Ressemblance {
        image,
        recherche: r,
        couleur,
        tuiles: vec![None; g.total()],
    };
    if !r.contigu {
        return Selection::nouvelle(g, |i| {
            let t = proches.tuile(i);
            Some(Rc::new(t.iter().map(|v| u8::from(*v) * 255).collect()))
        });
    }
    let mut trouvees: Vec<Option<Vec<u8>>> = vec![None; g.total()];
    let mut pile = vec![(depart, r.x % COTE, r.y % COTE)];
    while let Some((i, x, y)) = pile.pop() {
        let t = proches.tuile(i);
        let c = g.cadre(i);
        let fait = trouvees[i].get_or_insert_with(|| vec![0; COTE * COTE]);
        parcourir(&t, fait, c, x, y, |x, y| {
            let tuile = y as usize / COTE * g.colonnes() + x as usize / COTE;
            if x >= 0 && y >= 0 && (x as usize) < g.l && (y as usize) < g.h {
                pile.push((tuile, x as usize % COTE, y as usize % COTE));
            }
        });
    }
    Selection::nouvelle(g, |i| trouvees[i].take().map(Rc::new))
}

// [ZON-04]
fn parcourir(
    proches: &[bool],
    fait: &mut [u8],
    c: Cadre,
    x: usize,
    y: usize,
    mut sortir: impl FnMut(isize, isize),
) {
    let mut pile = vec![(x, y)];
    let (gx, gy) = (c.x as isize, c.y as isize);
    while let Some((x, y)) = pile.pop() {
        let o = y * COTE;
        if fait[o + x] != 0 || !proches[o + x] {
            continue;
        }
        let libre = |fait: &[u8], x: usize| fait[o + x] == 0 && proches[o + x];
        let mut x0 = x;
        while x0 > 0 && libre(fait, x0 - 1) {
            x0 -= 1;
        }
        let mut x1 = x;
        while x1 + 1 < c.l && libre(fait, x1 + 1) {
            x1 += 1;
        }
        fait[o + x0..=o + x1].fill(255);
        if x0 == 0 {
            sortir(gx - 1, gy + y as isize);
        }
        if x1 + 1 == c.l {
            sortir(gx + c.l as isize, gy + y as isize);
        }
        for vers in [y.checked_sub(1), Some(y + 1)] {
            match vers {
                Some(v) if v < c.h => {
                    let mut dedans = false;
                    for x in x0..=x1 {
                        let bon = fait[v * COTE + x] == 0 && proches[v * COTE + x];
                        if bon && !dedans {
                            pile.push((x, v));
                        }
                        dedans = bon;
                    }
                }
                _ => {
                    let dehors = if vers.is_none() { -1 } else { c.h as isize };
                    for x in x0..=x1 {
                        sortir(gx + x as isize, gy + dehors);
                    }
                }
            }
        }
    }
}

impl Document {
    pub(crate) fn zone(&self, r: Recherche) -> Option<Selection> {
        chercher(&self.image, r)
    }
}
