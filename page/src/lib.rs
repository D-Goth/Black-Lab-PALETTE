use moteur::{Cadre, Combinaison, Copie, Document, Effet, Erreur, Mode, Pinceau, Recherche, Sens};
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

    // [PAG-15]
    pub fn pile(l: usize, h: usize, etape: &str) -> Page {
        Page {
            document: Document::pile(l.max(1), h.max(1), etape),
            sortie: Vec::new(),
        }
    }

    pub fn empiler(&mut self, l: usize, h: usize, pixels: &[u8], pose: &str) -> Resultat {
        let pose = serde_json::from_str(pose).map_err(|e| e.to_string())?;
        self.document.empiler(l, h, pixels, pose).map_err(dire)
    }

    pub fn prete(&mut self, actif: usize) {
        self.document.prete(actif);
    }

    // [PAG-16]
    pub fn cadre_calque(&self, n: usize) -> Vec<u32> {
        let c = self.document.cadre_calque(n);
        c.map_or_else(Vec::new, |c| {
            [c.x, c.y, c.l, c.h].map(|v| v as u32).to_vec()
        })
    }

    pub fn pixels_calque(&self, n: usize) -> Vec<u8> {
        self.document.pixels_calque(n)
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
            copie: None,
        };
        self.document
            .commencer(pinceau, borner([x, y, pression]))
            .map_err(dire)
    }

    // [PAG-19]
    #[allow(clippy::too_many_arguments)]
    pub fn cloner(
        &mut self,
        taille: f32,
        durete: f32,
        espacement: f32,
        force: u8,
        dx: i32,
        dy: i32,
        image: bool,
        x: f32,
        y: f32,
        pression: f32,
    ) -> Resultat {
        let ecart = |v: i32| v.clamp(-64_000, 64_000) as isize;
        let pinceau = Pinceau {
            taille: taille.clamp(1.0, 2000.0),
            durete,
            espacement: espacement.clamp(0.01, 4.0),
            couleur: [0, 0, 0, force],
            mode: Mode::Normal,
            pixels: false,
            copie: Some(Copie {
                dx: ecart(dx),
                dy: ecart(dy),
                image,
            }),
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

    // [PAG-08]
    pub fn rendre_masque(&mut self, limite: usize) -> usize {
        self.document.rendre_masque(&mut self.sortie, limite)
    }

    pub fn salir_masque(&mut self) {
        self.document.salir_masque();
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

    // [PAG-09]
    pub fn selectionner(&mut self, points: &[f32], mode: &str, etape: &str) {
        let points = points.as_chunks::<2>().0;
        let points = points.iter().map(|[x, y]| {
            let [x, y, _] = borner([*x, *y, 1.0]);
            [x, y]
        });
        self.document
            .selectionner(&points.collect::<Vec<_>>(), Combinaison::lire(mode), etape);
    }

    #[allow(clippy::too_many_arguments)]
    pub fn baguette(
        &mut self,
        x: usize,
        y: usize,
        tolerance: u8,
        contigu: bool,
        image: bool,
        mode: &str,
        etape: &str,
    ) {
        let r = Recherche {
            x,
            y,
            tolerance,
            contigu,
            image,
        };
        self.document.baguette(r, Combinaison::lire(mode), etape);
    }

    pub fn tout_selectionner(&mut self, etape: &str) {
        self.document.tout_selectionner(etape);
    }

    pub fn deselectionner(&mut self, etape: &str) {
        self.document.deselectionner(etape);
    }

    pub fn inverser(&mut self, etape: &str) {
        self.document.inverser(etape);
    }

    // [PAG-10]
    pub fn saisir(&mut self, pixels: bool, copie: bool) -> Resultat {
        self.document.saisir(pixels, copie).map_err(dire)
    }

    pub fn tirer(&mut self, dx: i32, dy: i32) {
        let borne = |v: i32| v.clamp(-64_000, 64_000) as isize;
        self.document.tirer(borne(dx), borne(dy));
    }

    pub fn lacher(&mut self, etape: &str, clavier: bool) {
        self.document.lacher(etape, clavier);
    }

    // [PAG-11]
    #[allow(clippy::too_many_arguments)]
    pub fn remplir(
        &mut self,
        x: usize,
        y: usize,
        tolerance: u8,
        contigu: bool,
        image: bool,
        teinte: u32,
        mode: &str,
        etape: &str,
    ) -> Resultat {
        let r = Recherche {
            x,
            y,
            tolerance,
            contigu,
            image,
        };
        let mode = Mode::lire(mode).ok_or(Erreur::Mode).map_err(dire)?;
        self.document
            .remplir(r, couleur(teinte), mode, etape)
            .map_err(dire)
    }

    pub fn remplir_selection(&mut self, teinte: u32, etape: &str) -> Resultat {
        self.document
            .remplir_selection(couleur(teinte), etape)
            .map_err(dire)
    }

    pub fn effacer(&mut self, etape: &str) -> Resultat {
        self.document.effacer(etape).map_err(dire)
    }

    // [PAG-12]
    pub fn extraire(&self, fusion: bool) -> Option<Vec<u8>> {
        let (c, mut pixels) = self.document.extraire(fusion)?;
        for v in [c.x, c.y, c.l, c.h] {
            pixels.extend((v as u32).to_le_bytes());
        }
        Some(pixels)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn coller(
        &mut self,
        l: usize,
        h: usize,
        pixels: &[u8],
        x: i32,
        y: i32,
        nom: &str,
        etape: &str,
    ) -> Resultat {
        self.document
            .coller((l, h), pixels, (x as isize, y as isize), nom, etape)
            .map_err(dire)
    }

    // [PAG-14]
    #[allow(clippy::too_many_arguments)]
    pub fn ecrire(
        &mut self,
        l: usize,
        h: usize,
        pixels: &[u8],
        x: i32,
        y: i32,
        nouveau: Option<String>,
        etape: &str,
    ) -> Resultat {
        let position = (x as isize, y as isize);
        self.document
            .ecrire((l, h), pixels, position, nouveau.as_deref(), etape)
            .map_err(dire)
    }

    // [PAG-17]
    pub fn retoucher(&mut self, effet: &str) -> Resultat {
        let effet: Effet = serde_json::from_str(effet).map_err(|e| e.to_string())?;
        self.document.retoucher(&effet).map_err(dire)
    }

    pub fn comparer(&mut self, avant: bool) {
        self.document.comparer(avant);
    }

    pub fn avancer(&mut self, nombre: usize) -> f32 {
        self.document.avancer(nombre)
    }

    pub fn valider(&mut self, etape: &str) {
        self.document.valider(etape);
    }

    // [PAG-18]
    pub fn reduite(&self, f: usize) -> Page {
        Page {
            document: self.document.reduite(f),
            sortie: Vec::new(),
        }
    }

    pub fn histogramme(&self) -> Vec<u32> {
        self.document.histogramme()
    }

    pub fn propre(&self, x: usize, y: usize, l: usize, h: usize) -> bool {
        self.document.propre(Cadre { x, y, l, h })
    }

    pub fn courbe(points: &[f32]) -> Vec<u8> {
        moteur::courbe(points.as_chunks::<2>().0).to_vec()
    }

    // [PAG-13]
    pub fn recadrer(&mut self, x: i32, y: i32, l: usize, h: usize, etape: &str) -> Resultat {
        self.document
            .recadrer(x as isize, y as isize, l, h, etape)
            .map_err(dire)
    }

    pub fn redimensionner(&mut self, l: usize, h: usize, net: bool, etape: &str) -> Resultat {
        self.document.redimensionner(l, h, net, etape).map_err(dire)
    }

    pub fn tourner(&mut self, sens: &str, etape: &str) -> Resultat {
        self.document.tourner(lire_sens(sens)?, etape).map_err(dire)
    }

    pub fn retourner_calque(&mut self, sens: &str, etape: &str) -> Resultat {
        self.document
            .retourner_calque(lire_sens(sens)?, etape)
            .map_err(dire)
    }
}

fn lire_sens(sens: &str) -> Result<Sens, String> {
    Sens::lire(sens).ok_or_else(|| "Sens inconnu.".into())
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
