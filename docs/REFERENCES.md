# Références du code

Chaque code `[MOD-NN]` présent dans les sources est défini ici, avec la première ligne du bloc concerné.
Mise à jour : `python3 scripts/references.py`. Seules les définitions s'écrivent à la main.

## APP

### APP-01

Le document gardé par l'application, quand le moteur tourne à côté de la page.

`essai/app/src/main.rs`

```rust
struct Etat(Mutex<Option<Document>>);
```

### APP-02

Demande envoyée par la page : réglages du pinceau et points à relier.

`essai/app/src/main.rs`

```rust
struct Demande {
```

### APP-03

Peint et renvoie les zones modifiées, suivies de la durée du calcul.

`essai/app/src/main.rs`

```rust
fn peindre(etat: State<'_, Etat>, demande: Demande) -> Result<Response, String> {
```

## BOU

### BOU-01

Boucle d'affichage : peint les points reçus, met l'image à jour et relève les durées.

`essai/web/essai.js`

```js
const nouvelles = () => ({ images: [], moteur: [], envoi: [], retard: [], partie: false });
```

## CAL

### CAL-01

Un calque : ses tuiles et son opacité. Une tuile vide n'occupe pas de mémoire.

`moteur/src/lib.rs`

```rust
struct Calque {
```

## DOC

### DOC-01

Le document : dimensions, calques, calque actif, trait en cours et zones à redessiner.

`moteur/src/lib.rs`

```rust
pub struct Document {
```

### DOC-02

Crée une image d'essai avec plusieurs calques.

`moteur/src/lib.rs`

```rust
pub fn essai(l: usize, h: usize, calques: usize) -> Document {
```

### DOC-03

Dessine le motif d'une tuile de l'image d'essai.

`moteur/src/lib.rs`

```rust
fn motif(n: usize, tx: usize, ty: usize, l: usize, h: usize) -> Option<Pixels> {
```

## FUS

### FUS-01

Pose une couleur au-dessus d'une autre. Les couleurs sont prémultipliées par leur transparence.

`moteur/src/lib.rs`

```rust
fn fondre(dessous: &mut [u8; 4], source: [u32; 4], force: u32) {
```

## GES

### GES-01

Dessin à la main, à la souris ou au stylet.

`essai/web/essai.js`

```js
const lieu = (e) => { const b = vue.getBoundingClientRect(); return [(e.clientX - b.left - E.x) / E.z, (e.clie
```

## GLO

### GLO-01

Prépare l'affichage de l'image par la carte graphique (WebGL 2).

`essai/web/essai.js`

```js
function preparer() {
```

### GLO-02

Envoie les zones modifiées à la carte graphique.

`essai/web/essai.js`

```js
function envoyer(octets, fin) {
```

### GLO-03

Ouvre une image d'essai avec le moteur choisi.

`essai/web/essai.js`

```js
async function ouvrir() {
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

## MES

### MES-01

Calculs sur les mesures : rang, moyenne et mise en forme.

`essai/web/essai.js`

```js
const rang = (l, q) => { const t = [...l].sort((a, b) => a - b); return t.length ? t[Math.min(t.length - 1, Ma
```

### MES-02

Trace trois traits en spirale et mesure leur fluidité.

`essai/web/essai.js`

```js
async function mesurerTrait(taille) {
```

### MES-03

Test automatique : chaque moteur, avec trois tailles de pinceau, puis le tableau des résultats.

`essai/web/essai.js`

```js
async function lancer() {
```

## PAG

### PAG-01

Le moteur compilé en WebAssembly, utilisé directement dans la page.

`page/src/lib.rs`

```rust
pub struct Page {
```

### PAG-02

Reçoit les points de la souris ou du stylet et peint.

`page/src/lib.rs`

```rust
pub fn peindre(&mut self, taille: f32, durete: f32, debut: bool, fin: bool, points: &[f32]) {
```

## PIN

### PIN-01

Réglages du pinceau : taille, dureté, couleur et opacité.

`moteur/src/lib.rs`

```rust
pub struct Pinceau {
```

### PIN-02

Commence un trait et pose la première empreinte.

`moteur/src/lib.rs`

```rust
pub fn commencer(&mut self, pinceau: Pinceau, x: f32, y: f32) {
```

### PIN-03

Prolonge le trait jusqu'à un point, avec des empreintes à intervalle régulier quelle que soit la vitesse de la main.

`moteur/src/lib.rs`

```rust
pub fn vers(&mut self, x: f32, y: f32) {
```

### PIN-04

Pose une empreinte sur les tuiles touchées et note la zone à redessiner. Le trait garde sa propre couverture : repasser au même endroit ne dépasse pas l'opacité choisie.

`moteur/src/lib.rs`

```rust
fn tamponner(&mut self, x: f32, y: f32) {
```

### PIN-05

Termine le trait et le fond dans le calque actif.

`moteur/src/lib.rs`

```rust
pub fn finir(&mut self) {
```

### PIN-06

Fabrique l'empreinte du pinceau, avec un bord adouci selon la dureté.

`moteur/src/lib.rs`

```rust
fn pointe(p: Pinceau) -> (Vec<u8>, usize) {
```

## REN

### REN-01

Prépare les zones modifiées pour l'affichage. Chaque zone est précédée de sa position et de sa taille.

`moteur/src/lib.rs`

```rust
pub fn rendre(&mut self, sortie: &mut Vec<u8>, limite: usize) -> usize {
```

### REN-02

Empile les calques d'une zone, avec le trait en cours à la hauteur du calque actif.

`moteur/src/lib.rs`

```rust
fn composer(&self, i: usize, cadre: Cadre, sortie: &mut [u8]) {
```

## STY

### STY-01

Styles de l'application d'essai.

`essai/web/style.css`

```css
:root{color-scheme:dark;--tint:#151214;--ink:#f3ecea;--soft:#b9adab;--acc:#ff5c67;--line:#f3ecea22}
```

## TUI

### TUI-01

Pixels d'une tuile de 256 × 256. L'image est découpée en tuiles pour ne garder en mémoire et ne recalculer que ce qui sert.

`moteur/src/lib.rs`

```rust
type Pixels = Vec<u8>;
```
