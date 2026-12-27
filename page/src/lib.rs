use moteur::{Cadre, Document, Erreur, Mode, Pinceau};
use wasm_bindgen::prelude::*;

// [PAG-01]
#[wasm_bindgen]
pub struct Page {
    document: Document,
    sortie: Vec<u8>,
}

type Resultat = Result<(), String>;

fn dire(e: Erreur) -> String {
    e.to_string()
}

fn couleur(c: u32) -> [u8; 4] {
    c.to_be_bytes()
}

#[wasm_bindgen]
impl Page {
    pub fn vide(l: usize, h: usize, fond: u32, nom: &str, etape: &str) -> Page {
        Page {
            document: Document::vide(l.max(1), h.max(1), nom, couleur(fond), etape),
            sortie: Vec::new(),
        }
    }

    pub fn importer(
        l: usize,
        h: usize,
        pixels: &[u8],
        nom: &str,
        etape: &str,
    ) -> Result<Page, String> {
        Ok(Page {
            document: Document::importer(l, h, pixels, nom, etape).map_err(dire)?,
            sortie: Vec::new(),
        })
    }

    // [PAG-02]
    pub fn vue(&self) -> Result<String, String> {
        serde_json::to_string(&self.document.vue()).map_err(|e| e.to_string())
    }

    // [PAG-03]
    #[allow(clippy::too_many_arguments)]
    pub fn commencer(
        &mut self,
        taille: f32,
        durete: f32,
        espacement: f32,
        teinte: u32,
        mode: &str,
        pixels: bool,
        x: f32,
        y: f32,
        pression: f32,
    ) -> Resultat {
        let pinceau = Pinceau {
            taille: taille.clamp(1.0, 2000.0),
            durete,
            espacement: espacement.clamp(0.01, 4.0),
            couleur: couleur(teinte),
            mode: Mode::lire(mode).ok_or(Erreur::Mode).map_err(dire)?,
            pixels,
        };
        self.document
            .commencer(pinceau, borner([x, y, pression]))
            .map_err(dire)
    }

    pub fn vers(&mut self, points: &[f32]) {
        for p in points.as_chunks::<3>().0 {
            self.document.vers(borner(*p));
        }
    }

    pub fn finir(&mut self, etape: &str) {
        self.document.finir(etape);
    }

    pub fn abandonner(&mut self) {
        self.document.abandonner();
    }

    // [PAG-04]
    pub fn rendre(&mut self, limite: usize, x: usize, y: usize, l: usize, h: usize) -> usize {
        let vue = Cadre { x, y, l, h };
        self.document.rendre(&mut self.sortie, limite, vue)
    }

    pub fn adresse(&self) -> *const u8 {
        self.sortie.as_ptr()
    }

    pub fn longueur(&self) -> usize {
        self.sortie.len()
    }

    pub fn salir(&mut self) {
        self.document.tout_salir();
    }

    // [PAG-05]
    pub fn couleur(&self, x: usize, y: usize) -> Option<Vec<u8>> {
        self.document.couleur(x, y).map(Vec::from)
    }

    pub fn vignette(&self, calque: Option<usize>, l: usize, h: usize) -> Vec<u8> {
        self.document.vignette(calque, l, h)
    }

    pub fn aplatie(&self) -> Vec<u8> {
        self.document.aplatie()
    }

    // [PAG-06]
    pub fn aller(&mut self, position: usize) {
        self.document.aller(position);
    }

    pub fn enregistre(&mut self) {
        self.document.enregistre();
    }

    pub fn choisir(&mut self, n: usize) {
        self.document.choisir(n);
    }

    pub fn ajouter(&mut self, nom: &str, etape: &str) {
        self.document.ajouter(nom, etape);
    }

    pub fn dupliquer(&mut self, nom: &str, etape: &str) {
        self.document.dupliquer(nom, etape);
    }

    pub fn supprimer(&mut self, etape: &str) -> Resultat {
        self.document.supprimer(etape).map_err(dire)
    }

    pub fn deplacer(&mut self, de: usize, vers: usize, etape: &str) {
        self.document.deplacer(de, vers, etape);
    }

    pub fn fusionner(&mut self, etape: &str) -> Resultat {
        self.document.fusionner(etape).map_err(dire)
    }

    pub fn aplatir(&mut self, nom: &str, etape: &str) {
        self.document.aplatir(nom, etape);
    }

    pub fn renommer(&mut self, n: usize, nom: &str, etape: &str) {
        self.document.renommer(n, nom, etape);
    }

    pub fn montrer(&mut self, n: usize, visible: bool, etape: &str) {
        self.document.montrer(n, visible, etape);
    }

    pub fn fondre(&mut self, mode: &str, etape: &str) -> Resultat {
        self.document.fondre(mode, etape).map_err(dire)
    }

    pub fn opacite(&mut self, opacite: u8, etape: Option<String>) {
        self.document.opacite(opacite, etape.as_deref());
    }
}

// [PAG-07]
fn borner([x, y, pression]: [f32; 3]) -> [f32; 3] {
    let lieu = |v: f32| {
        if v.is_finite() {
            v.clamp(-32_000.0, 64_000.0)
        } else {
            0.0
        }
    };
    [lieu(x), lieu(y), pression.clamp(0.0, 1.0)]
}
