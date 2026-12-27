pub const COTE: usize = 256;

// [TUI-01]
type Pixels = Vec<u8>;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Cadre {
    pub x: usize,
    pub y: usize,
    pub l: usize,
    pub h: usize,
}

impl Cadre {
    fn union(self, autre: Cadre) -> Cadre {
        let x = self.x.min(autre.x);
        let y = self.y.min(autre.y);
        Cadre {
            x,
            y,
            l: (self.x + self.l).max(autre.x + autre.l) - x,
            h: (self.y + self.h).max(autre.y + autre.h) - y,
        }
    }
}

// [CAL-01]
struct Calque {
    tuiles: Vec<Option<Pixels>>,
    opacite: u32,
}

// [PIN-01]
#[derive(Clone, Copy, Debug)]
pub struct Pinceau {
    pub taille: f32,
    pub durete: f32,
    pub couleur: [u8; 3],
    pub opacite: u8,
}

struct Trait {
    pinceau: Pinceau,
    pointe: Vec<u8>,
    cote: usize,
    couverture: Vec<Option<Pixels>>,
    dernier: (f32, f32),
    reste: f32,
}

// [DOC-01]
pub struct Document {
    l: usize,
    h: usize,
    colonnes: usize,
    calques: Vec<Calque>,
    actif: usize,
    trace: Option<Trait>,
    sales: Vec<Option<Cadre>>,
}

fn mul(a: u32, b: u32) -> u32 {
    let t = a * b + 128;
    (t + (t >> 8)) >> 8
}

// [FUS-01]
fn fondre(dessous: &mut [u8; 4], source: [u32; 4], force: u32) {
    let a = mul(source[3], force);
    if a == 0 {
        return;
    }
    let garde = 255 - a;
    for (d, s) in dessous.iter_mut().zip(source) {
        *d = (mul(s, force) + mul(u32::from(*d), garde)).min(255) as u8;
    }
}

impl Document {
    // [DOC-02]
    pub fn essai(l: usize, h: usize, calques: usize) -> Document {
        let colonnes = l.div_ceil(COTE);
        let lignes = h.div_ceil(COTE);
        let total = colonnes * lignes;
        let calques = (0..calques.max(1))
            .map(|n| Calque {
                opacite: if n == 0 { 255 } else { 150 },
                tuiles: (0..total)
                    .map(|i| motif(n, i % colonnes, i / colonnes, l, h))
                    .collect(),
            })
            .collect::<Vec<_>>();
        Document {
            l,
            h,
            colonnes,
            actif: calques.len() / 2,
            calques,
            trace: None,
            sales: vec![None; total],
        }
    }

    pub fn taille(&self) -> (usize, usize) {
        (self.l, self.h)
    }

    // [PIN-02]
    pub fn commencer(&mut self, pinceau: Pinceau, x: f32, y: f32) {
        self.finir();
        let (pointe, cote) = pointe(pinceau);
        self.trace = Some(Trait {
            pinceau,
            pointe,
            cote,
            couverture: vec![None; self.sales.len()],
            dernier: (x, y),
            reste: 0.0,
        });
        self.tamponner(x, y);
    }

    // [PIN-03]
    pub fn vers(&mut self, x: f32, y: f32) {
        let Some(t) = &self.trace else { return };
        let pas = (t.pinceau.taille * 0.12).max(0.5);
        let (x0, y0) = t.dernier;
        let distance = (x - x0).hypot(y - y0);
        let mut q = pas - t.reste;
        while q <= distance {
            let k = q / distance;
            self.tamponner(x0 + (x - x0) * k, y0 + (y - y0) * k);
            q += pas;
        }
        if let Some(t) = &mut self.trace {
            t.reste = distance - (q - pas);
            t.dernier = (x, y);
        }
    }

    // [PIN-04]
    fn tamponner(&mut self, x: f32, y: f32) {
        let Some(t) = &mut self.trace else { return };
        let cote = t.cote as isize;
        let gauche = x.round() as isize - cote / 2;
        let haut = y.round() as isize - cote / 2;
        let x0 = gauche.max(0);
        let y0 = haut.max(0);
        let x1 = (gauche + cote).min(self.l as isize);
        let y1 = (haut + cote).min(self.h as isize);
        if x0 >= x1 || y0 >= y1 {
            return;
        }
        let (x0, y0, x1, y1) = (x0 as usize, y0 as usize, x1 as usize, y1 as usize);
        for ty in y0 / COTE..=(y1 - 1) / COTE {
            for tx in x0 / COTE..=(x1 - 1) / COTE {
                let i = ty * self.colonnes + tx;
                let ax = x0.max(tx * COTE);
                let ay = y0.max(ty * COTE);
                let bx = x1.min((tx + 1) * COTE);
                let by = y1.min((ty + 1) * COTE);
                let tuile = t.couverture[i].get_or_insert_with(|| vec![0; COTE * COTE]);
                for y in ay..by {
                    let p = (y as isize - haut) as usize * t.cote + (ax as isize - gauche) as usize;
                    let d = (y - ty * COTE) * COTE + ax - tx * COTE;
                    let source = &t.pointe[p..p + bx - ax];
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
                self.sales[i] = Some(self.sales[i].map_or(cadre, |c| c.union(cadre)));
            }
        }
    }

    // [PIN-05]
    pub fn finir(&mut self) {
        let Some(t) = self.trace.take() else { return };
        let couleur = premultiplier(t.pinceau.couleur);
        let force = u32::from(t.pinceau.opacite);
        let calque = &mut self.calques[self.actif];
        for (tuile, couverture) in calque.tuiles.iter_mut().zip(t.couverture) {
            let Some(couverture) = couverture else {
                continue;
            };
            let tuile = tuile.get_or_insert_with(|| vec![0; COTE * COTE * 4]);
            for (p, c) in tuile.as_chunks_mut().0.iter_mut().zip(couverture) {
                fondre(p, couleur, mul(u32::from(c), force));
            }
        }
    }

    pub fn tout_salir(&mut self) {
        for i in 0..self.sales.len() {
            let x = i % self.colonnes * COTE;
            let y = i / self.colonnes * COTE;
            self.sales[i] = Some(Cadre {
                x,
                y,
                l: COTE.min(self.l - x),
                h: COTE.min(self.h - y),
            });
        }
    }

    // [REN-01]
    pub fn rendre(&mut self, sortie: &mut Vec<u8>, limite: usize) -> usize {
        sortie.clear();
        let mut nombre = 0;
        for i in 0..self.sales.len() {
            if nombre == limite {
                break;
            }
            let Some(cadre) = self.sales[i].take() else {
                continue;
            };
            for v in [cadre.x, cadre.y, cadre.l, cadre.h] {
                sortie.extend_from_slice(&(v as u32).to_le_bytes());
            }
            let debut = sortie.len();
            sortie.resize(debut + cadre.l * cadre.h * 4, 0);
            self.composer(i, cadre, &mut sortie[debut..]);
            nombre += 1;
        }
        nombre
    }

    // [REN-02]
    fn composer(&self, i: usize, cadre: Cadre, sortie: &mut [u8]) {
        let (dx, dy) = (cadre.x % COTE, cadre.y % COTE);
        for (n, calque) in self.calques.iter().enumerate() {
            let tuile = calque.tuiles[i].as_deref();
            let encours = self
                .trace
                .as_ref()
                .filter(|_| n == self.actif)
                .and_then(|t| Some((t.couverture[i].as_deref()?, t.pinceau)));
            if tuile.is_none() && encours.is_none() {
                continue;
            }
            for (y, ligne) in sortie.chunks_exact_mut(cadre.l * 4).enumerate() {
                let o = (dy + y) * COTE + dx;
                let source = tuile.map(|t| &t[o * 4..(o + cadre.l) * 4]);
                match (source, encours) {
                    (Some(source), None) => {
                        for (d, s) in ligne.as_chunks_mut().0.iter_mut().zip(source.as_chunks().0) {
                            fondre(d, lire(s), calque.opacite);
                        }
                    }
                    (source, Some((couverture, pinceau))) => {
                        let couleur = premultiplier(pinceau.couleur);
                        let force = u32::from(pinceau.opacite);
                        for (x, d) in ligne.as_chunks_mut().0.iter_mut().enumerate() {
                            let mut p = [0; 4];
                            if let Some(s) = source {
                                p.copy_from_slice(&s[x * 4..x * 4 + 4]);
                            }
                            fondre(&mut p, couleur, mul(u32::from(couverture[o + x]), force));
                            fondre(d, lire(&p), calque.opacite);
                        }
                    }
                    (None, None) => {}
                }
            }
        }
    }
}

fn lire(p: &[u8; 4]) -> [u32; 4] {
    [
        u32::from(p[0]),
        u32::from(p[1]),
        u32::from(p[2]),
        u32::from(p[3]),
    ]
}

fn premultiplier(c: [u8; 3]) -> [u32; 4] {
    [u32::from(c[0]), u32::from(c[1]), u32::from(c[2]), 255]
}

// [PIN-06]
fn pointe(p: Pinceau) -> (Vec<u8>, usize) {
    let rayon = (p.taille / 2.0).max(0.5);
    let cote = p.taille.ceil() as usize + 2;
    let centre = (cote / 2) as f32;
    let dur = p.durete.clamp(0.0, 1.0) * rayon;
    let fondu = (rayon - dur).max(1.0);
    let mut pointe = Vec::with_capacity(cote * cote);
    for y in 0..cote {
        for x in 0..cote {
            let d = (x as f32 - centre).hypot(y as f32 - centre);
            let v = ((rayon - d) / fondu).clamp(0.0, 1.0);
            pointe.push((v * v * (3.0 - 2.0 * v) * 255.0).round() as u8);
        }
    }
    (pointe, cote)
}

// [DOC-03]
fn motif(n: usize, tx: usize, ty: usize, l: usize, h: usize) -> Option<Pixels> {
    if n > 0 && (tx + ty * 2 + n).is_multiple_of(3) {
        return None;
    }
    let mut t = Vec::with_capacity(COTE * COTE * 4);
    for y in 0..COTE {
        for x in 0..COTE {
            let u = (tx * COTE + x) as f32 / l as f32;
            let v = (ty * COTE + y) as f32 / h as f32;
            let (r, g, b, a) = if n == 0 {
                (
                    42.0 + 200.0 * v,
                    33.0 + 100.0 * v,
                    64.0 + 60.0 * (1.0 - u),
                    255.0,
                )
            } else {
                let k = n as f32;
                let onde = ((u * 9.0 * k).sin() * (v * 7.0 + k).cos()).abs();
                (30.0 * onde, 120.0 * onde, 150.0 * onde, 255.0 * onde)
            };
            t.extend([r as u8, g as u8, b as u8, a as u8]);
        }
    }
    Some(t)
}

#[cfg(test)]
mod tests {
    use super::*;

    const ROUGE: Pinceau = Pinceau {
        taille: 40.0,
        durete: 1.0,
        couleur: [255, 0, 0],
        opacite: 255,
    };

    fn image(d: &mut Document) -> Vec<u8> {
        d.tout_salir();
        let (l, h) = d.taille();
        let mut paquet = Vec::new();
        d.rendre(&mut paquet, usize::MAX);
        let mut image = vec![0; l * h * 4];
        let mut o = 0;
        while o < paquet.len() {
            let v: Vec<usize> = (0..4)
                .map(|i| {
                    let mut b = [0; 4];
                    b.copy_from_slice(&paquet[o + i * 4..o + i * 4 + 4]);
                    u32::from_le_bytes(b) as usize
                })
                .collect();
            o += 16;
            for y in 0..v[3] {
                let d = ((v[1] + y) * l + v[0]) * 4;
                image[d..d + v[2] * 4].copy_from_slice(&paquet[o..o + v[2] * 4]);
                o += v[2] * 4;
            }
        }
        image
    }

    #[test]
    fn peint_au_bord_de_deux_tuiles() {
        let mut d = Document::essai(600, 300, 1);
        d.commencer(ROUGE, 256.0, 150.0);
        let i = image(&mut d);
        for x in [245, 255, 256, 266] {
            assert_eq!(i[(150 * 600 + x) * 4..][..4], [255, 0, 0, 255]);
        }
    }

    #[test]
    fn finir_ne_change_pas_le_rendu() {
        let mut d = Document::essai(700, 500, 3);
        let p = Pinceau {
            durete: 0.2,
            opacite: 140,
            ..ROUGE
        };
        d.commencer(p, 20.0, 20.0);
        d.vers(650.0, 480.0);
        let avant = image(&mut d);
        d.finir();
        assert_eq!(avant, image(&mut d));
    }

    #[test]
    fn hors_image_sans_effet() {
        let mut d = Document::essai(300, 300, 1);
        d.commencer(ROUGE, -500.0, 900.0);
        let mut s = Vec::new();
        assert_eq!(d.rendre(&mut s, 10), 0);
    }

    #[test]
    fn rendu_limite_garde_le_reste() {
        let mut d = Document::essai(600, 600, 1);
        d.tout_salir();
        let mut s = Vec::new();
        assert_eq!(d.rendre(&mut s, 4), 4);
        assert_eq!(d.rendre(&mut s, 100), 5);
        assert_eq!(d.rendre(&mut s, 100), 0);
    }

    #[test]
    fn meme_trait_en_un_ou_plusieurs_segments() {
        let mut a = Document::essai(600, 100, 1);
        let mut b = Document::essai(600, 100, 1);
        a.commencer(ROUGE, 50.0, 50.0);
        b.commencer(ROUGE, 50.0, 50.0);
        a.vers(530.0, 50.0);
        for x in 1..=8 {
            b.vers(50.0 + 60.0 * x as f32, 50.0);
        }
        let ecart = image(&mut a)
            .iter()
            .zip(image(&mut b))
            .filter(|(x, y)| x.abs_diff(*y) > 8)
            .count();
        assert!(ecart < 200, "{ecart}");
    }
}
