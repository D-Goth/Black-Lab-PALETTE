# Références du code

Chaque code `[MOD-NN]` présent dans les sources est défini ici, avec la première ligne du bloc concerné.
Mise à jour : `python3 scripts/references.py`. Seules les définitions s'écrivent à la main.

## AJU

### AJU-01

Liste des réglages et effets, avec leurs limites et leurs valeurs de départ.

`app/web/effets.js`

```js
const EFFETS = {
```

### AJU-02

Effet en cours, et valeurs envoyées au moteur. Les distances sont réduites avec l'aperçu.

`app/web/effets.js`

```js
let E = null;
```

### AJU-03

Choisit ce qui est affiché : copie réduite de loin, image réelle de près. Un nouveau réglage attend que le précédent soit affiché.

`app/web/effets.js`

```js
export function apercu(D, echelle, zone) {
```

### AJU-04

Applique l'effet à l'image entière, avec la progression.

`app/web/effets.js`

```js
async function appliquer(D, effet, nom, garder = true) {
```

### AJU-05

Ouvre la fenêtre d'un réglage. Les flous gardent leurs dernières valeurs, les couleurs repartent de zéro.

`app/web/effets.js`

```js
function pret() {
```

### AJU-06

Curseur et champ de saisie liés.

`app/web/effets.js`

```js
function curseur([nom, a, b], valeur, changer, pas = 1) {
```

### AJU-07

Choix de la couleur et dessin de l'histogramme.

`app/web/effets.js`

```js
let canal = 0;
```

### AJU-08

Niveaux, à la main ou automatiques.

`app/web/effets.js`

```js
function automatique(h) {
```

### AJU-09

Éditeur de courbes, à la souris ou au clavier.

`app/web/effets.js`

```js
function corpsCourbes(D, effet, monter) {
```

### AJU-10

Déplacement de la fenêtre par son titre. Autour d'elle, on peut toujours zoomer et déplacer l'image.

`app/web/effets.js`

```js
const b = $("boite");
```

### AJU-11

Aperçu d'un effet réglé directement sur l'image, sans fenêtre : il suit les réglages jusqu'à sa validation ou son abandon.

`app/web/effets.js`

```js
export function suivre(D, lire) {
```

## APP

### APP-01

Transforme les arguments de lancement en chemins complets.

`app/src/main.rs`

```rust
fn arguments(liste: impl IntoIterator<Item = String>, depuis: &Path) -> Vec<PathBuf> {
```

### APP-02

Autorise des fichiers et demande à l'interface de les ouvrir.

`app/src/main.rs`

```rust
fn ouvrir(app: &AppHandle, chemins: &[PathBuf]) {
```

### APP-03

Bloque toute navigation hors de l'application.

`app/src/main.rs`

```rust
fn navigation_permise(adresse: &tauri::Url) -> bool {
```

### APP-04

Prépare l'application : instance unique, fenêtre, réglages et fichiers donnés au lancement.

`app/src/main.rs`

```rust
fn lancer() -> tauri::Result<()> {
```

## CAL

### CAL-01

Ajoute, duplique, supprime ou déplace un calque.

`moteur/src/document.rs`

```rust
pub fn ajouter(&mut self, nom: &str, etape: &str) {
```

### CAL-02

Fusionne un calque avec celui du dessous.

`moteur/src/document.rs`

```rust
pub fn fusionner(&mut self, etape: &str) -> Resultat {
```

### CAL-03

Change l'opacité. Sans nom d'étape, c'est un aperçu pendant le glissement du curseur.

`moteur/src/document.rs`

```rust
pub fn opacite(&mut self, opacite: u8, etape: Option<&str>) {
```

## CAQ

### CAQ-01

Actions sur les calques.

`app/web/calques.js`

```js
const nomLibre = () => { let n = S.D.calques.length + 1; while (S.D.calques.some((k) => k.nom === `Calque ${n}
```

### CAQ-02

Liste des calques, avec miniatures et noms modifiables.

`app/web/calques.js`

```js
function montrerCalques() {
```

### CAQ-03

Réordonne les calques en les faisant glisser. Fait à la main : l'application réserve le glisser-déposer du système à l'ouverture de fichiers.

`app/web/calques.js`

```js
function saisir(r, i) {
```

### CAQ-04

Opacité, mode de fusion et boutons.

`app/web/calques.js`

```js
$("kmode").append(...Object.entries(MODES).map(([value, textContent]) => el("option", { value, textContent }))
```

## CLA

### CLA-01

Raccourcis clavier.

`app/web/menus.js`

```js
const TOUCHES = { delete: "suppr", backspace: "retour arrière" };
```

### CLA-02

Bloque les raccourcis du navigateur intégré, comme F5, qui rechargerait l'application et ferait perdre les images ouvertes.

`app/web/menus.js`

```js
const RESERVEES = /^(f3|f5|f7|(ctrl|meta)\+(shift\+)?[rfghjup])$/i;
```

## CLO

### CLO-01

Décalage entre l'endroit copié et l'endroit peint, et choix entre le calque actif et l'image entière.

`moteur/src/copie.rs`

```rust
pub struct Copie {
```

### CLO-02

Image copiée par le tampon, telle qu'elle était au début du trait : le tampon ne recopie jamais ce qu'il vient de peindre.

`moteur/src/copie.rs`

```rust
pub struct Modele {
```

### CLO-03

Prépare une tuile à copier, au moment où le trait l'atteint.

`moteur/src/copie.rs`

```rust
pub fn preparer(&mut self, g: Grille, i: usize) {
```

## COM

### COM-01

Fichiers donnés au lancement, en attente de l'interface.

`app/src/commandes.rs`

```rust
pub struct EnAttente(pub Mutex<Vec<Fiche>>);
```

### COM-02

Enregistre les réglages, avec une taille limitée.

`app/src/commandes.rs`

```rust
pub fn garder_reglages(lieux: State<'_, Lieux>, reglages: serde_json::Value) -> Resultat<()> {
```

### COM-03

Boîte de dialogue d'ouverture.

`app/src/commandes.rs`

```rust
pub fn choisir_images(fenetre: WebviewWindow, fichiers: State<'_, Fichiers>) -> Vec<Fiche> {
```

### COM-04

Lit une image et renvoie ses pixels, suivis de sa largeur, sa hauteur et son format.

`app/src/commandes.rs`

```rust
pub fn lire_image(fichiers: State<'_, Fichiers>, id: usize) -> Resultat<Response> {
```

### COM-05

Image prête à être enregistrée, gardée le temps de choisir le format et la qualité.

`app/src/commandes.rs`

```rust
pub struct Export(Mutex<Option<Arc<Attente>>>);
```

### COM-06

Encode l'image et garde le résultat : le poids affiché est celui du fichier écrit, sans second calcul.

`app/src/commandes.rs`

```rust
fn encoder(&self, format: Format, qualite: u8) -> Resultat<Arc<Vec<u8>>> {
```

### COM-07

Reçoit les pixels de l'interface et vérifie que leur nombre correspond aux dimensions.

`app/src/commandes.rs`

```rust
pub fn preparer_export(export: State<'_, Export>, requete: Request<'_>) -> Resultat<()> {
```

### COM-08

Enregistre dans un fichier déjà connu.

`app/src/commandes.rs`

```rust
pub fn enregistrer(
```

### COM-09

Boîte de dialogue « Enregistrer sous ». Si l'extension ajoutée désigne un fichier existant, rien n'est écrit.

`app/src/commandes.rs`

```rust
pub fn enregistrer_sous(
```

### COM-10

Ajoute l'extension du format si elle manque.

`app/src/commandes.rs`

```rust
fn completer(chemin: PathBuf, format: Format) -> PathBuf {
```

### COM-11

Presse-papiers du système. Il reste ouvert : sous Linux, c'est l'application qui fournit l'image copiée tant qu'elle tourne.

`app/src/commandes.rs`

```rust
pub struct Presse(Mutex<Option<arboard::Clipboard>>);
```

### COM-12

Copie une image vers le presse-papiers, ou lit celle qui s'y trouve après avoir vérifié sa taille.

`app/src/commandes.rs`

```rust
pub fn copier(presse: State<'_, Presse>, requete: Request<'_>) -> Resultat<()> {
```

### COM-13

Pile de calques d'un fichier OpenRaster, ou rien pour une image ordinaire. Les calques sont ensuite demandés un par un.

`app/src/commandes.rs`

```rust
pub fn lire_pile(fichiers: State<'_, Fichiers>, id: usize) -> Resultat<Option<Pile>> {
```

### COM-14

Reçoit un calque et le compresse aussitôt. Le corps contient les pixels, les dimensions, la description, puis sa longueur.

`app/src/commandes.rs`

```rust
pub fn ajouter_calque(export: State<'_, Export>, requete: Request<'_>) -> Resultat<()> {
```

## COU

### COU-01

Couleur principale et secondaire, et conversions entre RVB, TSV et hexadécimal.

`app/web/couleurs.js`

```js
export const C = { un: "#000000", deux: "#ffffff", aun: 255, adeux: 255, cible: "un", t: 0, s: 0, v: 0 };
```

### COU-02

Nuancier d'origine.

`app/web/couleurs.js`

```js
const ORIGINE = (() => {
```

### COU-03

Curseurs et champs de couleur.

`app/web/couleurs.js`

```js
const CHAMPS = {};
```

### COU-04

Roue de teinte et de saturation, à la souris et au clavier.

`app/web/couleurs.js`

```js
const glisserRoue = (e) => {
```

### COU-05

Nuancier, avec remplacement d'une case.

`app/web/couleurs.js`

```js
let ajout = false;
```

### COU-06

Relit les couleurs et le nuancier enregistrés, après vérification.

`app/web/couleurs.js`

```js
const bonne = (h, a) => /^#[0-9a-f]{6}$/.test(h) && Number.isInteger(a) && a >= 0 && a <= 255;
```

## DEG

### DEG-01

Dégradé demandé par la page : forme, début, fin, deux couleurs et mode de fusion.

`moteur/src/degrade.rs`

```rust
pub enum Forme {
```

### DEG-02

Dégradé prêt à calculer. Les 4 097 teintes sont préparées une seule fois, plus finement que les 256 niveaux de l'image.

`moteur/src/degrade.rs`

```rust
pub struct Rampe {
```

### DEG-03

Position de chaque pixel d'une ligne entre le début (0) et la fin (1), selon la forme.

`moteur/src/degrade.rs`

```rust
fn placer(&self, x: usize, y: usize, ligne: &mut [f32; COTE]) {
```

### DEG-04

Pose le dégradé sur une tuile du calque.

`moteur/src/degrade.rs`

```rust
pub fn appliquer(&self, origine: Option<&Tuile>, c: Cadre) -> Option<Tuile> {
```

### DEG-05

Angle approché, à moins d'un dixième de degré, bien plus rapide que le calcul exact.

`moteur/src/degrade.rs`

```rust
fn angle(x: f32, y: f32) -> f32 {
```

### DEG-06

Trame qui répartit les arrondis entre pixels voisins, pour éviter les bandes visibles dans les dégradés doux.

`moteur/src/degrade.rs`

```rust
fn trame(x: usize, y: usize) -> u16 {
```

## DEJ

### DEJ-01

Dégradé en cours d'ajustement. Les couleurs et les options restent modifiables.

`app/web/degrade.js`

```js
let G = null;
```

### DEJ-02

Validation et abandon. Changer d'outil ou lancer une commande valide le dégradé.

`app/web/degrade.js`

```js
function terminer() {
```

### DEJ-03

Outil Dégradé : tracer, ou déplacer l'un des deux points. Un nouveau tracé remplace celui qui n'est pas validé.

`app/web/degrade.js`

```js
const regulier = (o, p) => { const r = Math.hypot(p.x - o.x, p.y - o.y), a = (Math.round((Math.atan2(p.y - o.y
```

### DEJ-04

Dessine les deux points et la ligne qui les relie.

`app/web/degrade.js`

```js
tracer(c) {
```

## DEP

### DEP-01

Pixels ou sélection en cours de déplacement. Ce qui était dessous est gardé à part.

`moteur/src/deplacement.rs`

```rust
pub struct Flottant {
```

### DEP-02

Garde ou retire la partie sélectionnée d'une tuile.

`moteur/src/deplacement.rs`

```rust
pub fn masquer(t: &Tuile, masque: Option<&Tuile>, garder: bool) -> Option<Tuile> {
```

### DEP-03

Aspect d'une tuile pendant le déplacement : le dessous, puis les pixels déplacés.

`moteur/src/deplacement.rs`

```rust
pub fn tuile(&self, i: usize) -> Option<Tuile> {
```

### DEP-04

Dit si une tuile est touchée, pour ne redessiner que le nécessaire.

`moteur/src/deplacement.rs`

```rust
fn touche(&self, i: usize, (dx, dy): (isize, isize)) -> bool {
```

### DEP-05

Commence un déplacement. S'il suit directement un autre, les mêmes pixels sont repris : rien n'est perdu, même après être sorti de l'image.

`moteur/src/deplacement.rs`

```rust
pub fn saisir(&mut self, pixels: bool, copie: bool) -> Result<(), Erreur> {
```

### DEP-06

Déplace, sans encore modifier le calque.

`moteur/src/deplacement.rs`

```rust
pub fn tirer(&mut self, dx: isize, dy: isize) {
```

### DEP-07

Valide le déplacement. Une suite de flèches du clavier ne fait qu'une étape dans l'historique.

`moteur/src/deplacement.rs`

```rust
pub fn lacher(&mut self, etape: &str, clavier: bool) {
```

## DOC

### DOC-01

Un calque : ses tuiles, son opacité, son mode de fusion et sa visibilité.

`moteur/src/document.rs`

```rust
pub struct Calque {
```

### DOC-02

Contenu complet de l'image à un instant donné. En faire une copie coûte peu : les tuiles sont partagées.

`moteur/src/document.rs`

```rust
pub(crate) struct Image {
```

### DOC-03

Le document : image, trait en cours, zones à redessiner et étapes de l'historique.

`moteur/src/document.rs`

```rust
pub struct Document {
```

### DOC-04

Description du document envoyée à l'interface, sans les pixels.

`moteur/src/document.rs`

```rust
pub struct Vue<'a> {
```

### DOC-05

Crée un document vide ou à partir de pixels.

`moteur/src/document.rs`

```rust
pub fn vide(l: usize, h: usize, nom: &str, couleur: [u8; 4], etape: &str) -> Document {
```

### DOC-06

Remplace l'image et marque seulement les tuiles dont l'aspect change.

`moteur/src/document.rs`

```rust
pub(crate) fn remplacer(&mut self, image: Image) {
```

### DOC-07

Ajoute une étape à l'historique et oublie les étapes annulées.

`moteur/src/document.rs`

```rust
pub(crate) fn inscrire(&mut self, nom: &str, change: bool) {
```

### DOC-08

Limite l'historique à 200 étapes et 768 Mo, en retirant les plus anciennes.

`moteur/src/document.rs`

```rust
fn elaguer(&mut self, memoire: usize) {
```

### DOC-09

Commence un trait, le prolonge et le termine.

`moteur/src/document.rs`

```rust
pub fn commencer(&mut self, pinceau: Pinceau, p: [f32; 3]) -> Resultat {
```

### DOC-10

Fond le trait terminé dans le calque actif. Gommer une zone déjà vide ne crée pas d'étape.

`moteur/src/document.rs`

```rust
fn finir_trait(&mut self) -> bool {
```

### DOC-11

Abandonne le trait et redessine les zones qu'il touchait.

`moteur/src/document.rs`

```rust
pub fn abandonner(&mut self) {
```

### DOC-12

Change la sélection. C'est une étape de l'historique, mais l'image n'est pas marquée comme modifiée.

`moteur/src/document.rs`

```rust
fn choisir_zone(&mut self, zone: Option<Selection>, mode: Combinaison, etape: &str) {
```

### DOC-13

Efface la sélection, ou tout le calque s'il n'y en a pas.

`moteur/src/document.rs`

```rust
pub fn effacer(&mut self, etape: &str) -> Resultat {
```

### DOC-14

Pose une couleur sur une zone. Les tuiles entièrement couvertes partagent la même mémoire.

`moteur/src/document.rs`

```rust
fn teinter(&mut self, zone: &Selection, couleur: [u8; 4], mode: Mode, etape: &str) {
```

### DOC-15

Extrait la partie sélectionnée d'un calque ou de l'image, pour la copier.

`moteur/src/document.rs`

```rust
pub fn extraire(&self, fusion: bool) -> Option<(Cadre, Vec<u8>)> {
```

### DOC-16

Colle des pixels dans un nouveau calque, au-dessus du calque actif.

`moteur/src/document.rs`

```rust
pub fn coller(
```

### DOC-17

Pose des pixels sur un nouveau calque ou sur le calque actif, sans toucher à la sélection. Sert à l'outil texte.

`moteur/src/document.rs`

```rust
pub fn ecrire(
```

### DOC-18

Place et réglages d'un calque ajouté à une pile.

`moteur/src/document.rs`

```rust
pub struct Pose {
```

### DOC-19

Construit une image calque par calque, sans remplir l'historique. Au-delà de 3 Gio, l'ouverture est refusée.

`moteur/src/document.rs`

```rust
pub fn pile(l: usize, h: usize, etape: &str) -> Document {
```

### DOC-20

Zone utile d'un calque et ses pixels, pour ne pas enregistrer le vide.

`moteur/src/document.rs`

```rust
pub fn cadre_calque(&self, n: usize) -> Option<Cadre> {
```

## DOJ

### DOJ-01

Crée un document pour l'interface à partir du moteur.

`app/web/document.js`

```js
function creer(nom, page, plus = {}) {
```

### DOJ-02

Lance une action du moteur sur l'image active, puis met l'interface à jour.

`app/web/document.js`

```js
export function agir(f) {
```

### DOJ-03

Récupère les zones modifiées par lots, dans la limite du temps donné.

`app/web/document.js`

```js
const LOT = 12;
```

### DOJ-04

Miniatures.

`app/web/document.js`

```js
export function toile(octets, l, h) {
```

## ENR

### ENR-01

Enregistre. La question sur la qualité ou les calques n'est posée qu'une fois par image.

`app/web/fichiers.js`

```js
export const enregistrer = () => ecrire(false);
```

### ENR-02

Format, qualité et poids réel du fichier avant d'enregistrer.

`app/web/fichiers.js`

```js
async function demander(D, { format, qualite }, sur, calques) {
```

### ENR-03

Prépare les pixels et les réglages envoyés à l'application, calque par calque.

`app/web/fichiers.js`

```js
function empaqueter(pixels, l, h, details = new Uint8Array()) {
```

## ERR

### ERR-01

Erreurs montrées à l'utilisateur.

`app/src/erreurs.rs`

```rust
pub enum Erreur {
```

### ERR-02

Traduit les erreurs du système en messages compréhensibles.

`app/src/erreurs.rs`

```rust
impl From<std::io::Error> for Erreur {
```

### ERR-03

Envoie une erreur à l'interface sous forme de texte.

`app/src/erreurs.rs`

```rust
impl Serialize for Erreur {
```

## FEN

### FEN-01

Place de chaque fenêtre et disposition d'origine.

`app/web/fenetres.js`

```js
const FEN = { outils: "poutils", couleurs: "pcouleurs", calques: "pcalques", historique: "phist" };
```

### FEN-02

Affiche les fenêtres, flottantes ou ancrées.

`app/web/fenetres.js`

```js
export function placerFenetres() {
```

### FEN-03

Déplace, ancre et redimensionne une fenêtre.

`app/web/fenetres.js`

```js
function glisserFenetre(k) {
```

### FEN-04

Boutons des fenêtres dans la barre du haut.

`app/web/fenetres.js`

```js
export const NOMS = { outils: "Outils", historique: "Historique", calques: "Calques", couleurs: "Couleurs" };
```

## FIC

### FIC-01

Fichiers que l'utilisateur a ouverts ou enregistrés lui-même. L'interface ne connaît que leur numéro et ne peut atteindre aucun autre fichier.

`app/src/fichiers.rs`

```rust
pub struct Fichiers(Mutex<Vec<PathBuf>>);
```

### FIC-02

Numéro et nom d'un fichier, envoyés à l'interface.

`app/src/fichiers.rs`

```rust
pub struct Fiche {
```

### FIC-03

Donne un numéro à des fichiers choisis, déposés ou passés au lancement.

`app/src/fichiers.rs`

```rust
pub fn autoriser(&self, chemins: &[PathBuf]) -> Vec<Fiche> {
```

### FIC-04

Retrouve le chemin d'un numéro, ou refuse.

`app/src/fichiers.rs`

```rust
pub fn chemin(&self, id: usize) -> Resultat<PathBuf> {
```

## FLO

### FLO-01

Flous, pixelisation et netteté, tels que la page les envoie.

`moteur/src/flous.rs`

```rust
pub enum Flou {
```

### FLO-02

Limite les valeurs reçues.

`moteur/src/flous.rs`

```rust
pub fn borner(self) -> Flou {
```

### FLO-03

Distance à laquelle un pixel peut en influencer un autre.

`moteur/src/flous.rs`

```rust
pub fn portee(self) -> usize {
```

### FLO-04

Le flou gaussien est remplacé par trois moyennes, dont le temps de calcul ne dépend pas du rayon. Les grands rayons passent par une image réduite.

`moteur/src/flous.rs`

```rust
fn boites(rayon: f32) -> [usize; 3] {
```

### FLO-05

Moyennes glissantes en lignes puis en colonnes, en nombres entiers pour que deux tuiles voisines donnent le même résultat.

`moteur/src/flous.rs`

```rust
pub struct Plan {
```

### FLO-06

Copie une zone de l'image. Au-delà du bord, le dernier pixel est répété.

`moteur/src/flous.rs`

```rust
pub fn region(tuiles: &[Option<Tuile>], g: Grille, x: isize, y: isize, l: usize, h: usize) -> Plan {
```

### FLO-07

Réduit un calque en faisant la moyenne de carrés de pixels.

`moteur/src/flous.rs`

```rust
pub fn reduire(tuiles: &[Option<Tuile>], g: Grille, f: usize) -> Plan {
```

### FLO-08

Agrandit une image réduite et floutée.

`moteur/src/flous.rs`

```rust
pub fn agrandir(plan: &Plan, f: usize, c: Cadre) -> Option<Tuile> {
```

### FLO-09

Flou gaussien d'une tuile.

`moteur/src/flous.rs`

```rust
pub fn gaussien(source: &[Option<Tuile>], g: Grille, c: Cadre, rayon: f32) -> Option<Tuile> {
```

### FLO-10

Netteté : ajoute l'écart entre l'image et sa version floue.

`moteur/src/flous.rs`

```rust
pub fn nettete(
```

### FLO-11

Pixelisation. Les carrés partent du coin de l'image.

`moteur/src/flous.rs`

```rust
pub fn pixeliser(source: &[Option<Tuile>], g: Grille, c: Cadre, cote: usize) -> Option<Tuile> {
```

### FLO-12

Flou de mouvement : penche l'image selon l'angle, fait une moyenne en ligne, puis la redresse.

`moteur/src/flous.rs`

```rust
pub fn mouvement(
```

## FON

### FON-01

Fonds d'écran dessinés par le code, repris de Black L.U.X.

`app/web/fonds.js`

```js
const FONDS = {
```

### FON-02

Outils de dessin des fonds.

`app/web/fonds.js`

```js
const W=1600,H=1000;
```

### FON-03

Fond d'écran personnel.

`app/web/fonds.js`

```js
async function importer(octets) {
```

### FON-04

Fond flouté calculé une seule fois, pour un effet de verre sans coût à l'affichage.

`app/web/fonds.js`

```js
function flou(cle, rayon) {
```

## FUS

### FUS-01

Modes de fusion et leur nom côté interface. « Effacer » est réservé à la gomme.

`moteur/src/fusion.rs`

```rust
pub enum Mode {
```

### FUS-02

Fusion normale et effacement, en nombres entiers pour rester rapides.

`moteur/src/fusion.rs`

```rust
fn normal(dessous: &mut [u8; 4], source: [u8; 4], force: u32) {
```

### FUS-03

Formule commune aux autres modes, celle de la norme W3C Compositing. Seule la fonction de mélange change.

`moteur/src/fusion.rs`

```rust
fn melange(d: &mut [u8; 4], s: [u8; 4], force: u32, f: impl Fn(Rvb, Rvb) -> Rvb) {
```

### FUS-04

Luminosité et saturation, pour les modes Teinte, Saturation, Couleur et Luminosité.

`moteur/src/fusion.rs`

```rust
fn lum(c: Rvb) -> f32 {
```

### FUS-05

Fond une ligne de pixels sur une autre. Le mode est choisi une seule fois par ligne, pas par pixel.

`moteur/src/fusion.rs`

```rust
pub fn fondre(
```

## GES

### GES-01

Position de la souris, du stylet ou des doigts, et pression du stylet.

`app/web/outils.js`

```js
const doigts = new Map();
```

### GES-02

Peint les points reçus une fois par image affichée, puis termine ou abandonne le trait.

`app/web/outils.js`

```js
quand("image", () => S.geste?.avance?.());
```

### GES-03

Souris, stylet et gestes à deux doigts.

`app/web/outils.js`

```js
dessus.oncontextmenu = (e) => e.preventDefault();
```

### GES-04

Barre d'espace : déplace l'image quel que soit l'outil.

`app/web/outils.js`

```js
export function espacer(v) {
```

## HIS

### HIS-01

Historique, annuler et rétablir.

`app/web/calques.js`

```js
$("hboutons").append(...["bannuler", "bretablir"].map((i) => { const b = $(i).cloneNode(true); b.id = "h" + i;
```

## ICO

### ICO-01

Version resserrée du logo, sans le cadre ni les repères, pour rester lisible en petit.

`scripts/icones.py`

```python
cote = 420
```

### ICO-02

Choisit la version resserrée jusqu'à 48 pixels, le logo complet au-delà.

`scripts/icones.py`

```python
def taille(n):
```

## IMA

### IMA-01

Vérifie la taille d'une image, y compris la limite de la carte graphique.

`app/web/fichiers.js`

```js
export const cote = () => Math.min(PLAFOND.cote, limites.cote);
```

### IMA-02

Affiche une image ouverte.

`app/web/fichiers.js`

```js
export function activer(d) {
```

### IMA-03

Montre une attente pendant un travail long et bloque les autres actions.

`app/web/fichiers.js`

```js
let occupation = 0;
```

### IMA-04

Ouvre des fichiers. Un fichier déjà ouvert est simplement affiché.

`app/web/fichiers.js`

```js
export async function ouvrirFiches(fiches) {
```

### IMA-05

Nouvelle image.

`app/web/fichiers.js`

```js
const MODELES = [["1920x1080", "Écran Full HD"], ["3840x2160", "Écran 4K"], ["1280x720", "Miniature vidéo"], [
```

### IMA-06

Ferme une image, en proposant de l'enregistrer.

`app/web/fichiers.js`

```js
export async function fermer(d = S.D) {
```

### IMA-07

Onglets.

`app/web/fichiers.js`

```js
function montrerOnglets() {
```

## IMG

### IMG-01

Formats pris en charge et leurs extensions.

`app/src/images.rs`

```rust
pub enum Format {
```

### IMG-02

Limites de taille : 16384 pixels de côté et 120 mégapixels.

`app/src/images.rs`

```rust
pub fn verifier(l: u32, h: u32) -> Resultat<()> {
```

### IMG-03

Lit une image. Le format vient du contenu, pas de l'extension. La taille est vérifiée avant le décodage et l'orientation de l'appareil photo est appliquée.

`app/src/images.rs`

```rust
pub fn lire(octets: &[u8]) -> Resultat<(RgbaImage, Format)> {
```

### IMG-04

Convertit les couleurs en sRGB si le fichier a un profil RVB, comme les photos de téléphone en Display P3.

`app/src/images.rs`

```rust
fn convertir(image: &mut RgbaImage, profil: &[u8]) {
```

### IMG-05

Encode l'image. Un PNG sans transparence est écrit sans canal alpha.

`app/src/images.rs`

```rust
pub fn ecrire(pixels: &[u8], l: u32, h: u32, format: Format, qualite: u8) -> Resultat<Vec<u8>> {
```

### IMG-06

Pose l'image sur du blanc, pour les formats sans transparence.

`app/src/images.rs`

```rust
fn sans_alpha(pixels: &[u8]) -> Vec<u8> {
```

### IMG-07

PNG compressé vite, pour les calques d'un fichier de travail.

`app/src/images.rs`

```rust
pub fn png_rapide(pixels: &[u8], l: u32, h: u32) -> Resultat<Vec<u8>> {
```

## LIC

### LIC-01

Réunit les licences des bibliothèques dans un seul fichier, affiché dans les options. Les textes identiques ne sont écrits qu'une fois.

`scripts/licences.py`

```python
def main():
```

## MAJ

### MAJ-01

Dernière version publiée, d'après GitHub.

`app/src/maj.rs`

```rust
struct Publication {
```

### MAJ-02

Compare les versions et ignore brouillons, préversions et anciennes versions.

`app/src/maj.rs`

```rust
fn plus_recente(candidate: &str, actuelle: &str) -> bool {
```

### MAJ-03

Dit si cette copie peut s'installer toute seule : paquet reconnu et clé publique présente.

`app/src/maj.rs`

```rust
pub fn installee() -> bool {
```

### MAJ-04

Demande à GitHub la dernière version. Seul le nom de l'application et sa version sont transmis.

`app/src/maj.rs`

```rust
pub async fn verifier_maj(app: AppHandle) -> Resultat<Option<Nouveaute>> {
```

### MAJ-05

Télécharge, vérifie la signature, installe et relance.

`app/src/maj.rs`

```rust
pub async fn installer_maj(app: AppHandle) -> Resultat<()> {
```

### MAJ-06

Ouvre une page dans le navigateur, seulement si elle appartient au dépôt du projet.

`app/src/maj.rs`

```rust
pub async fn ouvrir_lien(adresse: String) -> Resultat<()> {
```

## MEN

### MEN-01

Contenu des menus et raccourcis.

`app/web/menus.js`

```js
export function preparerMenus() {
```

### MEN-02

Ouvre et ferme les menus, à la souris et au clavier.

`app/web/menus.js`

```js
function derouler(nom, b) {
```

## MSG

### MSG-01

Message court en bas de la fenêtre.

`app/web/noyau.js`

```js
let minuteur;
```

### MSG-02

Boîte de dialogue. Renvoie la valeur du bouton choisi, ou rien si elle est fermée.

`app/web/noyau.js`

```js
export function boite(titre, corps, boutons, classe = "") {
```

## NOU

### NOU-01

Annonce d'une nouvelle version. « Ignorer » la fait taire jusqu'à la suivante.

`app/web/maj.js`

```js
export async function verifierMaj(auto) {
```

### NOU-02

Installe la mise à jour, une fois toutes les images enregistrées.

`app/web/maj.js`

```js
async function installer() {
```

### NOU-03

Licences des bibliothèques utilisées.

`app/web/maj.js`

```js
export async function licences() {
```

## NOY

### NOY-01

État de l'interface : images ouvertes, image active, outil, geste en cours. `O` contient les réglages.

`app/web/noyau.js`

```js
export const S = { docs: [], D: null, outil: "pinceau", geste: null, curseur: null, espace: false, occupe: fal
```

### NOY-02

Signaux entre modules, par exemple « document » quand l'image a changé.

`app/web/noyau.js`

```js
const suivis = {};
```

### NOY-03

Modes de fusion et leur nom affiché.

`app/web/noyau.js`

```js
export const MODES = {
```

## OPT

### OPT-01

Réglages d'apparence d'origine et thèmes.

`app/web/options.js`

```js
const ORIGINE = { theme: "fumee", fond: "cretes", verre: true, op: 58, flou: 9, accent: "#ff5c67", neutre: tru
```

### OPT-02

Relit les réglages. Une valeur inattendue reprend celle d'origine.

`app/web/options.js`

```js
export function relireOptions(gardees, v) {
```

### OPT-03

Enregistre les réglages une demi-seconde après le dernier changement.

`app/web/options.js`

```js
let attente = null;
```

### OPT-04

Applique l'apparence.

`app/web/options.js`

```js
export function appliquer() {
```

### OPT-05

Volet des options.

`app/web/options.js`

```js
function montrerOptions() {
```

## ORA

### ORA-01

Calque et pile de calques d'un fichier OpenRaster, du bas vers le haut.

`app/src/ora.rs`

```rust
pub struct Calque {
```

### ORA-02

Correspondance entre nos modes de fusion et ceux d'OpenRaster. Un mode inconnu devient « Normal ».

`app/src/ora.rs`

```rust
const MODES: [(&str, &str); 17] = [
```

### ORA-03

Reconnaît le fichier à ses premiers octets, puis lit une entrée de l'archive avec une taille limite.

`app/src/ora.rs`

```rust
pub fn reconnaitre(fichier: &mut (impl Read + Seek)) -> Resultat<bool> {
```

### ORA-04

Lit la description des calques. Les groupes sont défaits, avec leur opacité et leur visibilité reportées sur chaque calque.

`app/src/ora.rs`

```rust
pub fn pile<R: Read + Seek>(fichier: R) -> Resultat<Pile> {
```

### ORA-05

Lit un seul calque, pour ne jamais garder toutes les images en mémoire.

`app/src/ora.rs`

```rust
pub fn calque<R: Read + Seek>(fichier: R, n: usize) -> Resultat<RgbaImage> {
```

### ORA-06

Écrit la description des calques.

`app/src/ora.rs`

```rust
fn decrire(l: u32, h: u32, calques: &[(Calque, Vec<u8>)]) -> String {
```

### ORA-07

Compose le fichier : type en premier, calques, image réunie et vignette, comme le demande le format.

`app/src/ora.rs`

```rust
pub fn ecrire(pixels: &[u8], l: u32, h: u32, calques: &[(Calque, Vec<u8>)]) -> Resultat<Vec<u8>> {
```

## OUT

### OUT-01

Réglages de chaque outil, gardés d'une session à l'autre.

`app/web/outils.js`

```js
const REGLAGES = { taille: ["Taille", 1, 1000, "px"], durete: ["Dureté", 0, 100, "%"], opacite: ["Opacité", 1,
```

### OUT-02

Base commune au pinceau, à la gomme et au crayon.

`app/web/outils.js`

```js
const TRAIT = (cle, nom, plus = {}) => ({
```

### OUT-03

Les outils : nom, raccourci, icône, aide et comportement.

`app/web/outils.js`

```js
export const OUTILS = {
```

### OUT-04

Change d'outil et adapte le curseur.

`app/web/outils.js`

```js
export function choisirOutil(o) {
```

### OUT-05

Barre de réglages de l'outil.

`app/web/outils.js`

```js
quand("reglages", montrerReglages);
```

## PAG

### PAG-01

Le moteur compilé en WebAssembly, utilisé directement dans la page.

`page/src/lib.rs`

```rust
pub struct Page {
```

### PAG-02

Description du document au format JSON.

`page/src/lib.rs`

```rust
pub fn vue(&self) -> Result<String, String> {
```

### PAG-03

Commence un trait. Les réglages reçus de l'interface sont bornés ici.

`page/src/lib.rs`

```rust
pub fn commencer(
```

### PAG-04

Prépare les zones à afficher. L'interface les lit ensuite dans la mémoire du moteur, sans copie.

`page/src/lib.rs`

```rust
pub fn rendre(&mut self, limite: usize, x: usize, y: usize, l: usize, h: usize) -> usize {
```

### PAG-05

Pipette, miniatures et image complète.

`page/src/lib.rs`

```rust
pub fn couleur(&self, x: usize, y: usize) -> Option<Vec<u8>> {
```

### PAG-06

Historique et calques.

`page/src/lib.rs`

```rust
pub fn aller(&mut self, position: usize) {
```

### PAG-07

Ramène un point dans des limites raisonnables avant de peindre.

`page/src/lib.rs`

```rust
fn borner([x, y, pression]: [f32; 3]) -> [f32; 3] {
```

### PAG-08

Zones de la sélection à afficher.

`page/src/lib.rs`

```rust
pub fn rendre_masque(&mut self, limite: usize) -> usize {
```

### PAG-09

Outils de sélection.

`page/src/lib.rs`

```rust
pub fn selectionner(&mut self, points: &[f32], mode: &str, etape: &str) {
```

### PAG-10

Déplacement des pixels ou de la sélection.

`page/src/lib.rs`

```rust
pub fn saisir(&mut self, pixels: bool, copie: bool) -> Resultat {
```

### PAG-11

Remplissage et effacement.

`page/src/lib.rs`

```rust
pub fn remplir(
```

### PAG-12

Copier et coller. La position et la taille suivent les pixels copiés.

`page/src/lib.rs`

```rust
pub fn extraire(&self, fusion: bool) -> Option<Vec<u8>> {
```

### PAG-13

Recadrage, taille, rotations et retournements.

`page/src/lib.rs`

```rust
pub fn recadrer(&mut self, x: i32, y: i32, l: usize, h: usize, etape: &str) -> Resultat {
```

### PAG-14

Pose le texte dessiné par l'interface.

`page/src/lib.rs`

```rust
pub fn ecrire(
```

### PAG-15

Ouverture d'une image à plusieurs calques.

`page/src/lib.rs`

```rust
pub fn pile(l: usize, h: usize, etape: &str) -> Page {
```

### PAG-16

Zone et pixels d'un calque, pour l'enregistrement.

`page/src/lib.rs`

```rust
pub fn cadre_calque(&self, n: usize) -> Vec<u32> {
```

### PAG-17

Aperçu, comparaison et validation d'un effet.

`page/src/lib.rs`

```rust
pub fn retoucher(&mut self, effet: &str) -> Resultat {
```

### PAG-18

Copie réduite, histogramme et courbe pour les fenêtres de réglage.

`page/src/lib.rs`

```rust
pub fn reduite(&self, f: usize) -> Page {
```

### PAG-19

Commence un trait de tampon.

`page/src/lib.rs`

```rust
pub fn cloner(
```

## PAL

### PAL-01

Recherche d'un outil, d'une commande ou d'une image ouverte.

`app/web/menus.js`

```js
let choix = 0, trouves = [];
```

## PIN

### PIN-01

Réglages du pinceau. `pixels` donne des bords nets, pour le crayon.

`moteur/src/pinceau.rs`

```rust
pub struct Pinceau {
```

### PIN-02

Trait en cours. Il garde sa propre couverture : repasser au même endroit ne dépasse pas l'opacité choisie.

`moteur/src/pinceau.rs`

```rust
pub struct Trait {
```

### PIN-03

Prolonge le trait jusqu'à un point, avec des empreintes à intervalle régulier quelle que soit la vitesse de la main.

`moteur/src/pinceau.rs`

```rust
pub fn vers(&mut self, g: Grille, p: [f32; 3], sales: &mut [Option<Cadre>]) {
```

### PIN-04

Pose une empreinte sur les tuiles touchées et note la zone à redessiner.

`moteur/src/pinceau.rs`

```rust
fn tamponner(&mut self, g: Grille, p: [f32; 3], sales: &mut [Option<Cadre>]) {
```

### PIN-05

Donne l'empreinte pour une pression et une position au quart de pixel près. Chaque variante est calculée une fois puis réutilisée.

`moteur/src/pinceau.rs`

```rust
fn pointe(&mut self, [x, y, pression]: [f32; 3]) -> (Rc<Vec<u8>>, usize, isize, isize) {
```

### PIN-06

Dessine l'empreinte du pinceau, avec un bord adouci selon la dureté.

`moteur/src/pinceau.rs`

```rust
fn dessiner(p: Pinceau, rayon: f32, cx: f32, cy: f32, cote: usize) -> Vec<u8> {
```

## POL

### POL-01

Noms des polices installées, triés et sans doublon. Aucun fichier de police n'est transmis.

`app/src/polices.rs`

```rust
pub fn polices() -> Vec<String> {
```

## PRE

### PRE-01

Copier et couper. Si le presse-papiers du système est refusé, la copie reste utilisable dans l'application.

`app/web/presse.js`

```js
async function prendre(fusion) {
```

### PRE-02

Lit le presse-papiers et reconnaît une image copiée depuis l'application, pour la recoller à sa place.

`app/web/presse.js`

```js
function identique(a, b) {
```

### PRE-03

Colle dans un nouveau calque ou une nouvelle image. Propose d'agrandir l'image si le collage est plus grand.

`app/web/presse.js`

```js
export async function coller() {
```

## PRI

### PRI-01

Plein écran et fermeture de l'application, avec les images non enregistrées.

`app/web/principal.js`

```js
export const pleinEcran = async () => fenetre.setFullscreen(!(await fenetre.isFullscreen()));
```

### PRI-02

Boutons de la fenêtre et erreurs imprévues.

`app/web/principal.js`

```js
$("breduire").onclick = () => fenetre.minimize();
```

### PRI-03

Démarrage.

`app/web/principal.js`

```js
async function demarrer() {
```

## PUB

### PUB-01

Version du projet et notes tirées du journal des versions.

`scripts/publication.py`

```python
def version():
```

### PUB-02

Vérifie le tag, la clé publique et les notes avant de construire.

`scripts/publication.py`

```python
def verifier(tag):
```

### PUB-03

Renomme les paquets et relève leur signature.

`scripts/publication.py`

```python
def ranger():
```

### PUB-04

Écrit `latest.json`, lu par les applications installées pour se mettre à jour.

`scripts/publication.py`

```python
def assembler():
```

### PUB-05

Arrête la publication si la clé privée ne correspond pas à la clé publique de l'application.

`scripts/publication.py`

```python
def numero(texte):
```

## REN

### REN-01

Lit une portion de ligne d'une tuile comme une suite de pixels.

`moteur/src/rendu.rs`

```rust
fn ligne(tuile: &[u8], o: usize, l: usize) -> &[[u8; 4]] {
```

### REN-02

Empile les calques visibles d'une zone, avec le trait en cours à la hauteur du calque actif.

`moteur/src/rendu.rs`

```rust
pub fn composer(
```

### REN-03

Applique un trait à des pixels. Sert à l'affichage et à la validation du trait : les deux donnent donc le même résultat.

`moteur/src/rendu.rs`

```rust
pub fn peindre(
```

### REN-04

Prépare les zones modifiées, celles de la partie visible d'abord. Chaque zone est précédée de sa position et de sa taille.

`moteur/src/rendu.rs`

```rust
pub fn rendre(&mut self, sortie: &mut Vec<u8>, limite: usize, vue: Cadre) -> usize {
```

### REN-05

Réunit tous les calques en une image complète, pour l'enregistrement.

`moteur/src/rendu.rs`

```rust
pub fn aplatie(&self) -> Vec<u8> {
```

### REN-06

Couleur de l'image à un endroit, pour la pipette.

`moteur/src/rendu.rs`

```rust
pub fn couleur(&self, x: usize, y: usize) -> Option<[u8; 4]> {
```

### REN-07

Miniature d'un calque ou de l'image, avec neuf points de mesure par pixel.

`moteur/src/rendu.rs`

```rust
pub fn vignette(&self, calque: Option<usize>, l: usize, h: usize) -> Vec<u8> {
```

### REN-08

Réunit plusieurs calques en un seul. Une tuile présente dans un seul calque opaque est réutilisée telle quelle.

`moteur/src/rendu.rs`

```rust
pub fn fusionner(calques: &[Calque], total: usize) -> Vec<Option<crate::tuiles::Tuile>> {
```

### REN-09

Ce qui est en cours sur le calque actif : trait, déplacement et sélection qui limite le trait.

`moteur/src/rendu.rs`

```rust
pub struct Encours<'a> {
```

### REN-10

Prépare les zones de la sélection à envoyer à l'affichage.

`moteur/src/rendu.rs`

```rust
pub fn rendre_masque(&mut self, sortie: &mut Vec<u8>, limite: usize) -> usize {
```

## RET

### RET-01

Effet demandé par la page : couleurs ou flou.

`moteur/src/retouche.rs`

```rust
pub enum Effet {
```

### RET-02

Effet en cours d'aperçu. L'image d'origine reste intacte jusqu'à la validation.

`moteur/src/retouche.rs`

```rust
pub struct Retouche {
```

### RET-03

Calcule une tuile à la demande, seulement si la sélection la touche.

`moteur/src/retouche.rs`

```rust
pub fn calculer(&mut self, i: usize) -> bool {
```

### RET-04

Mélange l'effet et l'original selon la sélection.

`moteur/src/retouche.rs`

```rust
fn meler(avant: Option<&Tuile>, apres: Option<Tuile>, masque: &[u8]) -> Option<Tuile> {
```

### RET-05

Commence ou remplace l'aperçu d'un effet.

`moteur/src/retouche.rs`

```rust
pub fn retoucher(&mut self, effet: &Effet) -> Result<(), Erreur> {
```

### RET-06

Calcule le reste par petits lots, puis inscrit le résultat dans l'historique.

`moteur/src/retouche.rs`

```rust
pub fn avancer(&mut self, nombre: usize) -> f32 {
```

### RET-07

Copie réduite de l'image, pour un aperçu immédiat sur les grandes photos.

`moteur/src/retouche.rs`

```rust
pub fn reduite(&self, f: usize) -> Document {
```

### RET-08

Histogramme du calque actif, dans la sélection s'il y en a une.

`moteur/src/retouche.rs`

```rust
pub fn histogramme(&self) -> Vec<u32> {
```

## SEL

### SEL-01

Une sélection : pour chaque pixel, une valeur de 0 à 255. Les valeurs intermédiaires donnent des bords adoucis. `cadre` est le rectangle qui l'entoure.

`moteur/src/selection.rs`

```rust
pub struct Selection {
```

### SEL-02

Façon de combiner une nouvelle sélection avec l'ancienne.

`moteur/src/selection.rs`

```rust
pub enum Combinaison {
```

### SEL-03

Construit une sélection à partir de ses tuiles, calcule son cadre et partage les tuiles pleines. Une sélection vide devient `None`.

`moteur/src/selection.rs`

```rust
pub fn nouvelle(g: Grille, mut tuile: impl FnMut(usize) -> Option<Tuile>) -> Option<Selection> {
```

### SEL-04

Sélectionne l'intérieur d'un contour. Chaque ligne est coupée en quatre bandes et la largeur couverte est calculée exactement : les bords droits restent nets, les courbes sont adoucies.

`moteur/src/selection.rs`

```rust
pub fn polygone(g: Grille, points: &[[f32; 2]]) -> Option<Selection> {
```

### SEL-05

Combine deux sélections, tuile par tuile.

`moteur/src/selection.rs`

```rust
pub fn combiner(
```

### SEL-06

Plus petit rectangle contenant les pixels sélectionnés d'une tuile.

`moteur/src/selection.rs`

```rust
fn bornes(t: &[u8], c: Cadre) -> Option<Cadre> {
```

### SEL-07

Points où le contour croise une ligne horizontale, de gauche à droite.

`moteur/src/selection.rs`

```rust
fn croiser(cotes: &[&[[f32; 2]; 2]], v: f32, sortie: &mut Vec<f32>) {
```

### SEL-08

Copie réduite d'une sélection.

`moteur/src/selection.rs`

```rust
pub fn reduite(&self, de: Grille, vers: Grille, f: usize) -> Option<Selection> {
```

## STO

### STO-01

Écrit un fichier sans jamais laisser une version à moitié écrite : fichier temporaire à côté, puis remplacement. Garde les droits du fichier et suit les liens.

`app/src/stockage.rs`

```rust
pub fn ecrire(cible: &Path, octets: &[u8]) -> Resultat<()> {
```

### STO-02

Crée le fichier temporaire, avec les droits habituels d'un nouveau fichier.

`app/src/stockage.rs`

```rust
fn creer(dossier: &Path) -> std::io::Result<tempfile::NamedTempFile> {
```

### STO-03

Enregistre les réglages.

`app/src/stockage.rs`

```rust
pub fn garder(cible: &Path, valeur: &serde_json::Value) -> Resultat<()> {
```

### STO-04

Relit les réglages. Un fichier abîmé est mis de côté, pas effacé.

`app/src/stockage.rs`

```rust
pub fn relire(cible: &Path) -> serde_json::Value {
```

## STY

### STY-01

Couleurs et éléments de base.

`app/web/style.css`

```css
:root{color-scheme:dark;--tint:#151214;--ink:#f3ecea;--soft:#b9adab;--acc:#ff5c67;--on:#1b0507;--op:58%;--code
```

### STY-02

Fond, verre et grille de la fenêtre.

`app/web/style.css`

```css
#fond{position:fixed;inset:0;background:center/cover no-repeat}
```

### STY-03

Barre du haut.

`app/web/style.css`

```css
#barre{grid-column:1/-1;display:flex;align-items:center;gap:2px;padding:0 6px 0 14px}
```

### STY-04

Outils.

`app/web/style.css`

```css
#outils{display:flex;flex-direction:column;gap:2px;padding:2px 6px 7px;overflow:auto;scrollbar-width:none}
```

### STY-05

Onglets, réglages et image.

`app/web/style.css`

```css
#corps{display:flex;flex-direction:column;overflow:hidden}
```

### STY-06

Fenêtres flottantes ou ancrées.

`app/web/style.css`

```css
.panneau{flex:none;display:flex;flex-direction:column;overflow:hidden}
```

### STY-07

Barre du bas, menus, options et boîtes de dialogue.

`app/web/style.css`

```css
#etat{grid-column:1/-1;display:flex;align-items:center;gap:2px;padding:0 6px;font-size:13px;color:var(--soft);
```

### STY-08

Petites fenêtres et animations réduites.

`app/web/style.css`

```css
@media(max-width:1380px){#bpalette{width:auto}#bpalette span{display:none}}
```

## TAI

### TAI-01

Recadrage, rotations et retournements. Une attente s'affiche pour les grandes images.

`app/web/image.js`

```js
export function recadrer() {
```

### TAI-02

Boîte de dialogue de redimensionnement.

`app/web/image.js`

```js
export async function redimensionner() {
```

### TAI-03

Boîte de dialogue de la zone de dessin.

`app/web/image.js`

```js
const PLACES = ["En haut à gauche", "En haut", "En haut à droite", "À gauche", "Au centre", "À droite", "En ba
```

## TAM

### TAM-01

Outil Tampon : choix de l'endroit à copier, puis peinture. L'écart est gardé d'un trait à l'autre, sauf si on demande de repartir du même point.

`app/web/tampon.js`

```js
export const TAMPON = {
```

### TAM-02

Montre l'endroit copié pendant qu'on peint.

`app/web/tampon.js`

```js
tracer(c) {
```

## TES

### TES-01

Remplace la partie native par une simulation, pour tester l'interface dans un navigateur.

`tests/interface.cjs`

```js
function simuler() {
```

### TES-02

Scénarios.

`tests/interface.cjs`

```js
essai("dessiner, annuler, rétablir", async (p) => {
```

### TES-03

Lance tous les scénarios en parallèle.

`tests/interface.cjs`

```js
let rates = 0;
```

### TES-04

Essai de l'application réelle sous Windows : ouvre une image, dessine, appuie sur F5, copie, enregistre, puis vérifie le presse-papiers et le fichier.

`tests/essai_windows.py`

```python
def photo(nom):
```

### TES-05

Sous Windows, dans l'application installée : inverse les couleurs, pose un dégradé, utilise le tampon, et vérifie le fichier enregistré après chaque étape.

`tests/essai_windows.py`

```python
pyautogui.hotkey("ctrl", "shift", "f")
```

## TON

### TON-01

Réglages de couleurs, tels que la page les envoie.

`moteur/src/tons.rs`

```rust
pub enum Tons {
```

### TON-02

Réglage prêt à calculer : une table de 256 valeurs par couleur quand c'est possible, sinon un calcul par pixel.

`moteur/src/tons.rs`

```rust
pub enum Point {
```

### TON-03

Luminosité, ombres, hautes lumières et contraste. Le noir et le blanc purs ne bougent pas, sauf si on baisse le contraste.

`moteur/src/tons.rs`

```rust
fn lumiere(v: f32, [luminosite, contraste, ombres, hautes]: [f32; 4]) -> f32 {
```

### TON-04

Niveaux : noir, tons moyens et blanc d'entrée, puis noir et blanc obtenus.

`moteur/src/tons.rs`

```rust
fn niveaux(v: f32, [noir, gamma, blanc, bas, haut]: [f32; 5]) -> f32 {
```

### TON-05

Courbe qui passe par tous les points sans jamais dépasser leurs hauteurs.

`moteur/src/tons.rs`

```rust
pub fn courbe(points: &[[f32; 2]]) -> Table {
```

### TON-06

Prépare le réglage.

`moteur/src/tons.rs`

```rust
pub fn preparer(&self) -> Point {
```

### TON-07

Teinte, saturation et clarté d'un pixel.

`moteur/src/tons.rs`

```rust
fn teinter(p: [u8; 3], [tour, saturation, clarte]: [f32; 3]) -> [u8; 3] {
```

### TON-08

Applique le réglage. La transparence n'est jamais modifiée.

`moteur/src/tons.rs`

```rust
pub fn appliquer(&self, pixels: &mut [[u8; 4]]) {
```

## TRA

### TRA-01

Sens d'une rotation ou d'un retournement.

`moteur/src/transformation.rs`

```rust
pub enum Sens {
```

### TRA-02

Pour un pixel du résultat, donne sa place dans l'image de départ.

`moteur/src/transformation.rs`

```rust
fn origine(self, g: Grille, x: usize, y: usize) -> (usize, usize) {
```

### TRA-03

Tourne ou retourne un calque, sans perte.

`moteur/src/transformation.rs`

```rust
fn tourner(tuiles: &[Option<Tuile>], de: Grille, sens: Sens) -> Vec<Option<Tuile>> {
```

### TRA-04

Change la taille d'un calque : filtre Lanczos pour les photos, plus proche voisin pour garder des pixels nets.

`moteur/src/transformation.rs`

```rust
fn redessiner(
```

### TRA-05

Recadre l'image. Un cadre plus grand que l'image ajoute des bords transparents.

`moteur/src/transformation.rs`

```rust
pub fn recadrer(
```

### TRA-06

Retourne seulement le calque actif.

`moteur/src/transformation.rs`

```rust
pub fn retourner_calque(&mut self, sens: Sens, etape: &str) -> Result<(), Erreur> {
```

## TUI

### TUI-01

Pixels d'une tuile de 256 × 256. L'image est découpée en tuiles partagées entre les étapes de l'historique : seules celles qui changent sont recopiées.

`moteur/src/tuiles.rs`

```rust
pub type Tuile = Rc<Vec<u8>>;
```

### TUI-02

Rectangle en pixels, avec sa réunion et son intersection.

`moteur/src/tuiles.rs`

```rust
pub struct Cadre {
```

### TUI-03

Passe d'un numéro de tuile à sa place dans l'image, pour des dimensions données.

`moteur/src/tuiles.rs`

```rust
pub struct Grille {
```

### TUI-04

Découpe une image complète en tuiles. Une tuile entièrement transparente n'est pas gardée.

`moteur/src/tuiles.rs`

```rust
pub fn decouper(self, pixels: &[u8]) -> Vec<Option<Tuile>> {
```

### TUI-05

Multiplie une couleur par sa transparence, ou fait l'inverse. Le moteur travaille en couleurs multipliées, les fichiers non.

`moteur/src/tuiles.rs`

```rust
pub fn premultiplier(p: [u8; 4]) -> [u8; 4] {
```

### TUI-06

Donne une tuile d'une image décalée, ou `None` si elle est vide. Sert au déplacement, au collage et au recadrage.

`moteur/src/tuiles.rs`

```rust
pub fn tuile_decalee(
```

## TXT

### TXT-01

Liste des polices, demandée au système à la première utilisation de l'outil.

`app/web/texte.js`

```js
export const polices = () => [...new Set(["Figtree", R.texte.police, ...(liste ?? [])])];
```

### TXT-02

Dessine le texte aux dimensions réelles de l'image. L'aperçu et le résultat sont la même image. Seule la partie visible est calculée.

`app/web/texte.js`

```js
function composer() {
```

### TXT-03

Superpose la zone de saisie au texte dessiné. Elle ne montre que le curseur et la partie choisie.

`app/web/texte.js`

```js
function placer() {
```

### TXT-04

Ouvre la saisie : poignée de déplacement et raccourcis Ctrl+B, Ctrl+I, Ctrl+U, Échap.

`app/web/texte.js`

```js
function commencer(p) {
```

### TXT-05

Valide le texte. Toute autre action (changer d'outil, enregistrer, fermer) le valide aussi, pour ne rien perdre.

`app/web/texte.js`

```js
export function terminer() {
```

## VUE

### VUE-01

Affichage par la carte graphique (WebGL 2) : damier, pixels nets au-delà de 200 %, moyenne de plusieurs points quand l'image est réduite.

`app/web/vue.js`

```js
const SOMMETS = `#version 300 es
```

### VUE-02

Reprise après une perte de la carte graphique, par exemple à la sortie de veille.

`app/web/vue.js`

```js
toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; });
```

### VUE-03

Garde chaque image dans une texture et n'y envoie que les zones modifiées.

`app/web/vue.js`

```js
function texturer(d) {
```

### VUE-04

Dessine une image de l'interface, uniquement quand quelque chose a changé.

`app/web/vue.js`

```js
export const rafraichir = () => { if (!demande) { demande = true; requestAnimationFrame(peindre); } };
```

### VUE-05

Grille de pixels et contour du pinceau.

`app/web/vue.js`

```js
function superposer() {
```

### VUE-06

Règles.

`app/web/vue.js`

```js
export const REGLE = 20;
```

### VUE-07

Zoom, ajustement à la fenêtre et déplacement. L'image ne peut pas sortir entièrement de l'écran.

`app/web/vue.js`

```js
export function ajuster() {
```

### VUE-08

Contour animé de la sélection, calculé par la carte graphique. L'animation s'arrête quand la fenêtre n'est pas active ou si le système demande moins d'animations.

`app/web/vue.js`

```js
const calme = matchMedia("(prefers-reduced-motion:reduce)");
```

## ZON

### ZON-01

Point de départ et réglages d'une recherche de couleurs proches.

`moteur/src/zone.rs`

```rust
pub struct Recherche {
```

### ZON-02

Pixels ressemblants, calculés une fois par tuile et seulement si la recherche y passe.

`moteur/src/zone.rs`

```rust
struct Ressemblance<'a> {
```

### ZON-03

Cherche les pixels proches, dans la zone touchée ou dans toute l'image. Sert à la baguette magique et au pot de peinture.

`moteur/src/zone.rs`

```rust
pub fn chercher(image: &Image, r: Recherche) -> Option<Selection> {
```

### ZON-04

Remplit une tuile ligne par ligne et signale les pixels voisins à visiter dans les tuiles d'à côté.

`moteur/src/zone.rs`

```rust
fn parcourir(
```

## ZSE

### ZSE-01

Choix entre remplacer, ajouter ou retirer, selon la touche ou le bouton. Calcul du cadre et des formes.

`app/web/selection.js`

```js
const combinaison = (e, cle) => (e.button === 2 || e.altKey ? "retirer" : e.ctrlKey || e.metaKey ? "ajouter" :
```

### ZSE-02

Outils rectangle, ellipse et lasso. Un simple clic désélectionne.

`app/web/selection.js`

```js
export const TRACE = (forme, nom) => ({
```

### ZSE-03

Outils de déplacement des pixels et de la sélection.

`app/web/selection.js`

```js
export const TIRE = (pixels, nom) => ({
```

### ZSE-04

Baguette magique et pot de peinture.

`app/web/selection.js`

```js
const dedans = (p) => p.x >= 0 && p.y >= 0 && p.x < S.D.l && p.y < S.D.h;
```

### ZSE-05

Commandes de sélection des menus.

`app/web/selection.js`

```js
export const toutSelectionner = () => agir((p) => p.tout_selectionner("Tout sélectionner"));
```

### ZSE-06

Contour affiché pendant le tracé, et taille de la sélection dans la barre du bas.

`app/web/selection.js`

```js
export function tracerContour(c, dpr) {
```
