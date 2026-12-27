import { $, S, O, borne, dire, el, ic, invoquer, quand, signaler } from "./noyau.js";
import { agir } from "./document.js";
import { C, avecAlpha } from "./couleurs.js";
import { rafraichir } from "./vue.js";
import { R } from "./outils.js";

let T = null, liste = null;

// [TXT-01]
export const polices = () => [...new Set(["Figtree", R.texte.police, ...(liste ?? [])])];
export async function chargerPolices() {
  if (liste) return false;
  liste = [];
  liste = await invoquer("polices").catch(() => []);
  return liste.length > 0;
}
const style = (r) => `${r.italique ? "italic " : ""}${r.gras ? 700 : 400} ${r.taille}px ${JSON.stringify(r.police)}, sans-serif`;
const interligne = (r) => Math.max(1, Math.round(r.taille * 1.25));
const calage = (r, l) => (r.aligne === "centre" ? l / 2 : r.aligne === "droite" ? l : 0);

// [TXT-02]
function composer() {
  const r = R.texte, D = S.D, lignes = T.zone.value.split("\n"), c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  c.font = style(r);
  const largeurs = lignes.map((t) => c.measureText(t).width), l = Math.max(...largeurs), h = interligne(r), m = c.measureText("Hg");
  Object.assign(T, { l, h: h * lignes.length, rendu: null });
  if (!T.zone.value.trim()) return;
  const bord = Math.ceil(r.contour + r.taille * 0.4) + 1, gauche = T.x - calage(r, l);
  const x = Math.max(0, Math.floor(gauche - bord)), y = Math.max(0, Math.floor(T.y - bord)), x1 = Math.min(D.l, Math.ceil(gauche + l + bord)), y1 = Math.min(D.h, Math.ceil(T.y + T.h + bord));
  if (x1 <= x || y1 <= y) return;
  const t = c.canvas;
  Object.assign(t, { width: x1 - x, height: y1 - y });
  c.font = style(r);
  c.translate(-x, -y);
  c.lineJoin = "round";
  c.lineWidth = r.contour * 2;
  const base = (h - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent, epais = Math.max(1, Math.round(r.taille / 15));
  const barres = [r.souligne && 0.11, r.barre && -0.3].filter((v) => v !== false);
  const tracer = (texte, barre) => lignes.forEach((ligne, i) => {
    if (!ligne) return;
    const a = T.x - calage(r, largeurs[i]), b = T.y + i * h + base;
    texte(ligne, a, b);
    for (const v of barres) barre(a, Math.round(b + v * r.taille), largeurs[i], epais);
  });
  if (r.contour) { c.strokeStyle = avecAlpha(C.deux, C.adeux); tracer((...a) => c.strokeText(...a), (...a) => c.strokeRect(...a)); }
  c.fillStyle = avecAlpha(C.un, C.aun);
  tracer((...a) => c.fillText(...a), (...a) => c.fillRect(...a));
  if (r.bords === "nets") {
    const d = c.getImageData(0, 0, t.width, t.height), seuil = (r.contour ? Math.max(C.aun, C.adeux) : C.aun) / 2;
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > seuil ? seuil * 2 : 0;
    c.putImageData(d, 0, 0);
  }
  T.rendu = { t, x, y };
}

// [TXT-03]
function placer() {
  if (!T) return;
  const D = S.D, r = R.texte, marge = r.taille, x = T.x - calage(r, T.l + marge), s = T.zone.style, k = T.poignee.style;
  Object.assign(s, { font: style(r), lineHeight: interligne(r) + "px", width: T.l + marge + "px", height: T.h + "px", textAlign: { gauche: "left", centre: "center", droite: "right" }[r.aligne], outlineWidth: 1 / D.z + "px", outlineOffset: 3 / D.z + "px", caretColor: O.accent });
  s.transform = `translate(${D.x + x * D.z}px,${D.y + T.y * D.z}px) scale(${D.z})`;
  k.transform = `translate(${D.x + x * D.z - 34}px,${D.y + T.y * D.z - 6}px)`;
}
function refaire() { if (T) { composer(); placer(); rafraichir(); } }
quand("garder", refaire);
quand("image", placer);

// [TXT-04]
function commencer(p) {
  const r = R.texte, zone = el("textarea", { id: "saisie", spellcheck: false, autocomplete: "off", wrap: "off", ariaLabel: "Texte à écrire dans l'image", oninput: refaire });
  const poignee = el("button", { id: "poignee", title: "Déplacer le texte", ariaLabel: "Déplacer le texte", innerHTML: ic('<path d="M12 3v18M3 12h18M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500M5.500 9.500 3 12l2.500 2.500M18.500 9.500 21 12l-2.500 2.500"/>') });
  zone.onkeydown = (e) => {
    const ctrl = e.ctrlKey || e.metaKey, bascule = ctrl && !e.shiftKey && { b: "gras", i: "italique", u: "souligne" }[e.key.toLowerCase()];
    if (e.key === "Escape" || (ctrl && e.key === "Enter")) { e.preventDefault(); e.stopPropagation(); return terminer(); }
    if (bascule) { e.preventDefault(); e.stopPropagation(); r[bascule] = !r[bascule]; signaler("reglages"); signaler("garder"); }
  };
  let prise = null;
  poignee.onpointerdown = (e) => { e.preventDefault(); poignee.setPointerCapture(e.pointerId); prise = { x: e.clientX, y: e.clientY, ox: T.x, oy: T.y }; };
  poignee.onpointermove = (e) => { if (!prise || !T) return; T.x = Math.round(prise.ox + (e.clientX - prise.x) / S.D.z); T.y = Math.round(prise.oy + (e.clientY - prise.y) / S.D.z); refaire(); };
  poignee.onpointerup = poignee.onpointercancel = () => { prise = null; reprendre(); };
  const h = interligne(r);
  T = { x: Math.round(borne(p.x, 0, S.D.l)), y: Math.round(borne(p.y - h / 2, 0, Math.max(0, S.D.h - h))), zone, poignee, l: 0, h: 0, rendu: null };
  $("dessus").after(zone, poignee);
  refaire();
  zone.focus();
  if (r.taille * S.D.z < 9) dire("Texte très petit dans cette grande image : augmentez la taille.");
  document.fonts.load(style(r)).then(refaire).catch(() => {});
}
export const reprendre = () => T?.zone.focus();

// [TXT-05]
export function terminer() {
  if (!T) return;
  composer();
  const { rendu, zone, poignee } = T, nouveau = R.texte.cible === "nouveau" || !S.D.calques[S.D.actif].visible;
  T = null;
  zone.remove();
  poignee.remove();
  rafraichir();
  if (!rendu) return;
  const { t, x, y } = rendu, nom = zone.value.trim().split("\n")[0].slice(0, 24);
  agir((p) => p.ecrire(t.width, t.height, new Uint8Array(t.getContext("2d").getImageData(0, 0, t.width, t.height).data.buffer), x, y, nouveau ? nom : undefined, "Texte"));
}
quand("terminer", terminer);
export const TEXTE = {
  debut(p) { terminer(); return { p, finit() { commencer(this.p); } }; },
  bouge(g, p) { g.p = p; },
};
export function tracerTexte(c) {
  if (!T?.rendu) return;
  const { t, x, y } = T.rendu, D = S.D;
  c.imageSmoothingEnabled = D.z < 2;
  c.imageSmoothingQuality = "high";
  c.drawImage(t, D.x + x * D.z, D.y + y * D.z, t.width * D.z, t.height * D.z);
}
