import { $, S, boite, borne, dire, el, erreur, invoquer, signaler } from "./noyau.js";
import { agir, coller as nouveau } from "./document.js";
import { ajouter, occuper, verifier } from "./fichiers.js";
import { choisirOutil } from "./outils.js";
import { effacer } from "./selection.js";

let copie = null;

// [PRE-01]
async function prendre(fusion) {
  signaler("terminer");
  if (S.geste) return false;
  const o = S.D.page.extraire(fusion);
  if (!o) { dire("Il n'y a rien à copier ici."); return false; }
  const n = o.length - 16, [x, y, l, h] = new Uint32Array(o.slice(n).buffer), corps = o.subarray(0, n + 8);
  corps.set(new Uint8Array(new Uint32Array([l, h]).buffer), n);
  copie = { x, y, l, h, pixels: o.subarray(0, n), seule: false };
  try { await occuper("Copie…", () => invoquer("copier", corps)); } catch (e) { copie.seule = true; dire("Copié dans P.A.L.E.T.T.E. seulement : " + e); return true; }
  return true;
}
export const copier = async () => { if (await prendre(false)) dire("Copié."); };
export const copierTout = async () => { if (await prendre(true)) dire("Image fusionnée copiée."); };
export async function couper() { const D = S.D; if ((await prendre(false)) && S.D === D) effacer(); }

// [PRE-02]
function identique(a, b) {
  if (!b || a.l !== b.l || a.h !== b.h) return false;
  const n = a.l * a.h, pas = Math.max(1, Math.floor(n / 5000));
  for (let i = 0; i < n; i += pas) {
    const o = i * 4;
    if (Math.abs(a.pixels[o + 3] - b.pixels[o + 3]) > 2) return false;
    if (b.pixels[o + 3] > 250) for (let k = 0; k < 3; k++) if (Math.abs(a.pixels[o + k] - b.pixels[o + k]) > 2) return false;
  }
  return true;
}
async function lire() {
  if (copie?.seule) return copie;
  const o = new Uint8Array(await occuper("Lecture du presse-papiers…", () => invoquer("coller"))), n = o.length - 8, v = new DataView(o.buffer, o.byteOffset + n, 8);
  const lue = { l: v.getUint32(0, true), h: v.getUint32(4, true), pixels: o.subarray(0, n) };
  verifier(lue.l, lue.h);
  return identique(lue, copie) ? copie : lue;
}

// [PRE-03]
export async function coller() {
  if (S.occupe || S.geste) return;
  try {
    const i = await lire(), D = S.D;
    if (!D) return ajouter(nouveau(i.l, i.h, i.pixels));
    if (i.l > D.l || i.h > D.h) {
      const v = await boite("L'image collée est plus grande", [el("p", { textContent: `Elle mesure ${i.l} × ${i.h} px, l'image ouverte ${D.l} × ${D.h} px.` })], [["Annuler", 0], ["Garder la taille", 1], ["Agrandir l'image", 2, 1]]);
      if (!v) return;
      if (v === 2) {
        const l = Math.max(D.l, i.l), h = Math.max(D.h, i.h);
        verifier(l, h);
        agir((p) => p.recadrer(0, 0, l, h, "Agrandir la zone de dessin"));
      }
    }
    const scene = $("scene"), centre = (t, o, vue, max) => borne(Math.round((vue / 2 - o) / D.z - t / 2), Math.min(0, max - t), Math.max(0, max - t));
    const [x, y] = i.x !== undefined && i.x + i.l <= D.l && i.y + i.h <= D.h ? [i.x, i.y] : [centre(i.l, D.x, scene.clientWidth, D.l), centre(i.h, D.y, scene.clientHeight, D.h)];
    agir((p) => p.coller(i.l, i.h, i.pixels, x, y, "Collage", "Coller"));
    choisirOutil("deplacer");
  } catch (e) { erreur(e); }
}
export async function collerNouvelle() {
  if (S.occupe || S.geste) return;
  try { const i = await lire(); ajouter(nouveau(i.l, i.h, i.pixels)); } catch (e) { erreur(e); }
}
