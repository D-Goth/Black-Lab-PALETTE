use crate::COTE;
use crate::copie::{Copie, Modele};
use crate::fusion::Mode;
use crate::tuiles::{Cadre, Grille, mul, premultiplier};
use std::collections::HashMap;
use std::rc::Rc;

// [PIN-01]
#[derive(Clone, Copy, Debug)]
pub struct Pinceau {
    pub taille: f32,
    pub durete: f32,
    pub espacement: f32,
    pub couleur: [u8; 4],
    pub mode: Mode,
    pub pixels: bool,
    pub copie: Option<Copie>,
}

type Pointe = (Rc<Vec<u8>>, usize);

// [PIN-02]
pub struct Trait {
    pinceau: Pinceau,
    pointes: HashMap<(u8, u8, u8), Pointe>,
    couverture: Vec<Option<Vec<u8>>>,
    dernier: [f32; 3],
    reste: f32,
    modele: Option<Modele>,
}

const NIVEAUX: f32 = 64.0;
const FRACTIONS: f32 = 4.0;

impl Trait {
    pub fn nouveau(pinceau: Pinceau, total: usize, modele: Option<Modele>) -> Trait {
        Trait {
            pinceau,
            pointes: HashMap::new(),
            couverture: vec![None; total],
            dernier: [0.0; 3],
            reste: 0.0,
            modele,
        }
    }

    pub fn couleur(&self) -> [u8; 4] {
        let c = self.pinceau.couleur;
        premultiplier([c[0], c[1], c[2], 255])
    }

    pub fn force(&self) -> u32 {
        u32::from(self.pinceau.couleur[3])
    }

    pub fn mode(&self) -> Mode {
        self.pinceau.mode
    }

    pub fn couverture(&self, i: usize) -> Option<&[u8]> {
        let vide = self.modele.as_ref().is_some_and(|m| m.tuile(i).is_none());
        self.couverture[i].as_deref().filter(|_| !vide)
    }

    pub fn copie(&self, i: usize) -> Option<&[[u8; 4]]> {
        let t = self.modele.as_ref()?.tuile(i)?;
        Some(t.as_chunks::<4>().0)
    }

    pub fn commencer(&mut self, g: Grille, p: [f32; 3], sales: &mut [Option<Cadre>]) {
        self.dernier = p;
        self.tamponner(g, p, sales);
    }

    // [PIN-03]
    pub fn vers(&mut self, g: Grille, p: [f32; 3], sales: &mut [Option<Cadre>]) {
        let de = self.dernier;
        let distance = (p[0] - de[0]).hypot(p[1] - de[1]);
        let pas = if self.pinceau.pixels {
            0.5
        } else {
            (self.pinceau.taille * p[2] * self.pinceau.espacement).max(0.5)
        };
        let mut q = (pas - self.reste).max(0.0);
        while q <= distance && distance > 0.0 {
            let k = q / distance;
            self.tamponner(g, [0, 1, 2].map(|i| de[i] + (p[i] - de[i]) * k), sales);
            q += pas;
        }
        self.reste = distance - (q - pas);
        self.dernier = p;
    }

    // [PIN-04]
    fn tamponner(&mut self, g: Grille, p: [f32; 3], sales: &mut [Option<Cadre>]) {
        let (pointe, cote, gauche, haut) = self.pointe(p);
        let cote_i = cote as isize;
        let (x0, y0) = (gauche.max(0), haut.max(0));
        let x1 = (gauche + cote_i).min(g.l as isize);
        let y1 = (haut + cote_i).min(g.h as isize);
        if x0 >= x1 || y0 >= y1 {
            return;
        }
        let (x0, y0, x1, y1) = (x0 as usize, y0 as usize, x1 as usize, y1 as usize);
        for ty in y0 / COTE..=(y1 - 1) / COTE {
            for tx in x0 / COTE..=(x1 - 1) / COTE {
                let i = ty * g.colonnes() + tx;
                let ax = x0.max(tx * COTE);
                let ay = y0.max(ty * COTE);
                let bx = x1.min((tx + 1) * COTE);
                let by = y1.min((ty + 1) * COTE);
                if let Some(m) = self
                    .modele
                    .as_mut()
                    .filter(|_| self.couverture[i].is_none())
                {
                    m.preparer(g, i);
                }
                let tuile = self.couverture[i].get_or_insert_with(|| vec![0; COTE * COTE]);
                for y in ay..by {
                    let o = (y as isize - haut) as usize * cote + (ax as isize - gauche) as usize;
                    let d = (y - ty * COTE) * COTE + ax - tx * COTE;
                    let source = &pointe[o..o + bx - ax];
                    for (c, m) in tuile[d..d + bx - ax].iter_mut().zip(source) {
                        let c0 = u32::from(*c);
                        *c = (c0 + mul(u32::from(*m), 255 - c0)) as u8;
                    }
                }
                let cadre = Cadre {
                    x: ax,
                    y: ay,
                    l: bx - ax,
                    h: by - ay,
                };
                sales[i] = Some(sales[i].map_or(cadre, |c| c.union(cadre)));
            }
        }
    }

    // [PIN-05]
    fn pointe(&mut self, [x, y, pression]: [f32; 3]) -> (Rc<Vec<u8>>, usize, isize, isize) {
        let niveau = (pression.clamp(0.02, 1.0) * NIVEAUX).ceil();
        let rayon = (self.pinceau.taille * niveau / NIVEAUX / 2.0).max(0.5);
        let caler = |v: f32| {
            if !self.pinceau.pixels {
                (v * FRACTIONS).round() / FRACTIONS
            } else if (rayon * 2.0).round() as u32 % 2 == 1 {
                v.floor() + 0.5
            } else {
                v.round()
            }
        };
        let (x, y) = (caler(x), caler(y));
        let (fx, fy) = (x - x.floor(), y - y.floor());
        let marge = rayon.ceil() + 1.0;
        let cote = marge as usize * 2 + 1;
        let cle = (niveau as u8, (fx * FRACTIONS) as u8, (fy * FRACTIONS) as u8);
        let pinceau = self.pinceau;
        let (pointe, cote) = self
            .pointes
            .entry(cle)
            .or_insert_with(|| {
                (
                    Rc::new(dessiner(pinceau, rayon, marge + fx, marge + fy, cote)),
                    cote,
                )
            })
            .clone();
        let bord = |v: f32| (v.floor() - marge) as isize;
        (pointe, cote, bord(x), bord(y))
    }
}

// [PIN-06]
fn dessiner(p: Pinceau, rayon: f32, cx: f32, cy: f32, cote: usize) -> Vec<u8> {
    let coeur = p.durete.clamp(0.0, 1.0) * rayon;
    let fondu = rayon - coeur;
    let mut pointe = Vec::with_capacity(cote * cote);
    for y in 0..cote {
        for x in 0..cote {
            let d = (x as f32 + 0.5 - cx).hypot(y as f32 + 0.5 - cy);
            let v = if p.pixels {
                f32::from(u8::from(d <= rayon))
            } else if fondu < 1.0 {
                (rayon + 0.5 - d).clamp(0.0, 1.0)
            } else {
                let v = ((rayon - d) / fondu).clamp(0.0, 1.0);
                v * v * (3.0 - 2.0 * v)
            };
            pointe.push((v * 255.0).round() as u8);
        }
    }
    pointe
}
