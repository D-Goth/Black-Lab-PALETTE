import initialiser, { Page } from "./wasm/page.js";
import { S, signaler, erreur } from "./noyau.js";
import { C, teinte } from "./couleurs.js";
import * as vue from "./vue.js";

let memoire = null;
export const chargerMoteur = async () => { memoire = (await initialiser()).memory; };

// [DOJ-01]
function creer(nom, page, plus = {}) {
  const d = { nom, page, z: 0, x: 0, y: 0, ajuste: true, texture: null, masque: null, icone: null, fichier: null, format: null, qualite: null, ...plus };
  lireVue(d);
  return d;
}
export const vierge = (nom, l, h, fond) => creer(nom, Page.vide(l, h, fond ? teinte(fond, 255) : 0, "Fond", "Nouvelle image"));
export const depuis = (fiche, format, l, h, pixels) => creer(fiche.nom, Page.importer(l, h, pixels, "Fond", "Ouverture"), { fichier: fiche.id, format });
export async function depuisPile(fiche, pile, lire) {
  const page = Page.pile(pile.l, pile.h, "Ouverture");
  let depasse = false;
  try {
    for (let n = 0; n < pile.calques.length; n++) {
      const o = new Uint8Array(await lire(n)), v = new DataView(o.buffer, o.byteOffset + o.length - 8, 8), [l, h] = [v.getUint32(0, true), v.getUint32(4, true)], k = pile.calques[n];
      page.empiler(l, h, o.subarray(0, o.length - 8), JSON.stringify(k));
      depasse ||= k.x < 0 || k.y < 0 || k.x + l > pile.l || k.y + h > pile.h;
    }
    if (depasse) pile.avis.push("ce qui dépassait de l'image a été coupé");
    page.prete(pile.actif);
  } catch (e) { page.free(); throw e; }
  return creer(fiche.nom, page, { fichier: fiche.id, format: "ora" });
}
export const coller = (l, h, pixels) => creer("Image collée", Page.importer(l, h, pixels, "Fond", "Coller"));
export function lireVue(d) {
  Object.assign(d, JSON.parse(d.page.vue()));
  d.icone = null;
}
export function liberer(d) {
  vue.oublier(d);
  d.page.free();
  d.page = null;
}

// [DOJ-02]
export function agir(f) {
  if (!S.D || S.geste) return;
  signaler("terminer");
  const { l, h } = S.D;
  try { f(S.D.page); } catch (e) { return erreur(e); }
  lireVue(S.D);
  if (l !== S.D.l || h !== S.D.h) vue.ajuster();
  signaler("document");
  vue.rafraichir();
}

// [DOJ-03]
const LOT = 12;
export function transferer(d, duree, zone, recevoir) {
  const t0 = performance.now();
  do {
    const lot = d.lot ?? LOT, n = d.page.rendre(lot, ...zone);
    if (!n) return false;
    recevoir(new Uint8Array(memoire.buffer, d.page.adresse(), d.page.longueur()));
    if (n < lot) return false;
  } while (performance.now() - t0 < duree);
  return true;
}

export function transfererMasque(d, recevoir) {
  while (d.page.rendre_masque(LOT * 4)) recevoir(new Uint8Array(memoire.buffer, d.page.adresse(), d.page.longueur()));
}

// [DOJ-04]
export function toile(octets, l, h) {
  const t = Object.assign(document.createElement("canvas"), { width: l, height: h });
  t.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(octets), l, h), 0, 0);
  return t;
}
export function vignette(d, calque, l, h) {
  const r = Math.min(l / d.l, h / d.h), a = Math.max(1, Math.round(d.l * r)), b = Math.max(1, Math.round(d.h * r));
  return toile(d.page.vignette(calque, a, b), a, b);
}
export const couleurDe = (bouton) => (bouton === 2 ? teinte(C.deux, C.adeux) : teinte(C.un, C.aun));
