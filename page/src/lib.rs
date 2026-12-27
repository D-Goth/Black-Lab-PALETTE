use moteur::{Document, Pinceau};
use wasm_bindgen::prelude::*;

// [PAG-01]
#[wasm_bindgen]
pub struct Page {
    document: Document,
    sortie: Vec<u8>,
}

#[wasm_bindgen]
impl Page {
    #[wasm_bindgen(constructor)]
    pub fn new(l: usize, h: usize, calques: usize) -> Page {
        Page {
            document: Document::essai(l, h, calques),
            sortie: Vec::new(),
        }
    }

    pub fn salir(&mut self) {
        self.document.tout_salir();
    }

    // [PAG-02]
    pub fn peindre(&mut self, taille: f32, durete: f32, debut: bool, fin: bool, points: &[f32]) {
        peindre(&mut self.document, taille, durete, debut, fin, points);
    }

    pub fn rendre(&mut self, limite: usize) -> Vec<u8> {
        self.document.rendre(&mut self.sortie, limite);
        self.sortie.clone()
    }
}

fn peindre(d: &mut Document, taille: f32, durete: f32, debut: bool, fin: bool, points: &[f32]) {
    let mut suite = points.as_chunks::<2>().0.iter();
    if debut && let Some(p) = suite.next() {
        let pinceau = Pinceau {
            taille,
            durete,
            couleur: [255, 92, 103],
            opacite: 210,
        };
        d.commencer(pinceau, p[0], p[1]);
    }
    for p in suite {
        d.vers(p[0], p[1]);
    }
    if fin {
        d.finir();
    }
}
