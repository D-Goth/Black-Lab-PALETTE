import { $, el, appuye, borne, dire, O, signaler } from "./noyau.js";

// [COU-01]
export const C = { un: "#000000", deux: "#ffffff", aun: 255, adeux: 255, cible: "un", t: 0, s: 0, v: 0 };
export const versHex = (r, v, b) => "#" + [r, v, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
export const deHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tsvHex = (t, s, v) => versHex(...[5, 3, 1].map((n) => { const k = (n + t / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }));
function hexTsv(h) {
  const [r, v, b] = deHex(h).map((n) => n / 255), M = Math.max(r, v, b), d = M - Math.min(r, v, b);
  const t = !d ? C.t : M === r ? 60 * (((v - b) / d + 6) % 6) : M === v ? 60 * ((b - r) / d + 2) : 60 * ((r - v) / d + 4);
  return [t, M ? d / M : 0, M];
}
export const teinte = (h, a) => ((parseInt(h.slice(1), 16) << 8) | a) >>> 0;
export const avecAlpha = (h, a) => h + Math.round(a).toString(16).padStart(2, "0");

// [COU-02]
const ORIGINE = (() => {
  const l = [], h = [0, 15, 30, 48, 60, 80, 105, 140, 170, 190, 210, 235, 265, 310], g = [["#000000", "#404040"], ["#ffffff", "#808080"], ["#a0a0a0", "#303030"], ["#c0c0c0", "#606060"]];
  [[1, 1], [1, 0.5], [0.5, 1], [0.5, 0.5]].forEach(([s, v], i) => l.push(...g[i].map((k) => [k, 255]), ...h.map((t) => [tsvHex(t, s, v), 255])));
  [[1, 1, 0], [1, 0.5, 1]].forEach(([s, v, i]) => l.push(...g[i].map((k) => [k, 128]), ...h.map((t) => [tsvHex(t, s, v), 128])));
  return l;
})();
let nuancier = structuredClone(ORIGINE);

// [COU-03]
const CHAMPS = {};
const canal = (cle, lettre, max, lire, ecrire) => {
  const g = el("input", { type: "range", min: 0, max, ariaLabel: cle }), n = el("input", { type: "number", min: 0, max, ariaLabel: cle + ", valeur" });
  g.oninput = () => { ecrire(+g.value); majCouleur(); };
  n.oninput = () => { if (n.value !== "") { ecrire(borne(+n.value, 0, max)); majCouleur(); } };
  n.onblur = () => montrerCouleurs();
  CHAMPS[cle] = { g, n, lire };
  return el("label", { title: cle }, lettre, g, n);
};
const composante = (i) => [() => deHex(C[C.cible])[i], (v) => { const c = deHex(C[C.cible]); c[i] = v; C[C.cible] = versHex(...c); [C.t, C.s, C.v] = hexTsv(C[C.cible]); C.direct = true; }];
const hexa = el("input", { id: "hexa", maxLength: 9, spellcheck: false, autocomplete: "off", ariaLabel: "Code hexadécimal" });
$("cdroite").append(
  el("h3", { textContent: "RVB" }), canal("Rouge", "R", 255, ...composante(0)), canal("Vert", "V", 255, ...composante(1)), canal("Bleu", "B", 255, ...composante(2)), el("label", { className: "hexa" }, "Hexa", hexa),
  el("h3", { textContent: "TSV" }), canal("Teinte", "T", 360, () => C.t, (v) => (C.t = v)), canal("Saturation", "S", 100, () => C.s * 100, (v) => (C.s = v / 100)), canal("Valeur", "V", 100, () => C.v * 100, (v) => (C.v = v / 100)),
  el("h3", { textContent: "Transparence - Alpha" }), canal("Alpha", "A", 255, () => C["a" + C.cible], (v) => { C["a" + C.cible] = v; C.direct = true; }));
function majCouleur() {
  if (!C.direct) C[C.cible] = tsvHex(C.t % 360, C.s, C.v);
  C.direct = false;
  montrerCouleurs();
}
export function montrerCouleurs() {
  const h = C[C.cible], [r, v, b] = deHex(h), a = (C.t * Math.PI) / 180;
  $("roue").firstElementChild.style.cssText = `left:${50 + 50 * C.s * Math.cos(a)}%;top:${50 + 50 * C.s * Math.sin(a)}%`;
  $("roue").setAttribute("aria-valuenow", Math.round(C.t));
  $("roue").setAttribute("aria-valuetext", `Teinte ${Math.round(C.t)}, saturation ${Math.round(C.s * 100)} %`);
  const fonds = { Rouge: [versHex(0, v, b), versHex(255, v, b)], Vert: [versHex(r, 0, b), versHex(r, 255, b)], Bleu: [versHex(r, v, 0), versHex(r, v, 255)], Teinte: ["red", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "red"], Saturation: [tsvHex(C.t % 360, 0, C.v), tsvHex(C.t % 360, 1, C.v)], Valeur: ["#000", tsvHex(C.t % 360, C.s, 1)], Alpha: [h + "00", h] };
  for (const [k, { g, n, lire }] of Object.entries(CHAMPS)) {
    const x = Math.round(lire());
    g.value = x;
    if (document.activeElement !== n) n.value = x;
    g.style.background = `linear-gradient(90deg,${fonds[k]})` + (k === "Alpha" ? ",repeating-conic-gradient(#8a8a8a 0 25%,#d0d0d0 0 50%) 0 0/8px 8px" : "");
  }
  $("c1").firstElementChild.style.background = avecAlpha(C.un, C.aun);
  $("c2").firstElementChild.style.background = avecAlpha(C.deux, C.adeux);
  appuye($("c1"), C.cible === "un");
  appuye($("c2"), C.cible === "deux");
  $("c1").style.zIndex = C.cible === "un" ? 2 : 1;
  $("c2").style.zIndex = C.cible === "deux" ? 2 : 1;
  if (document.activeElement !== hexa) hexa.value = h.slice(1).toUpperCase();
  Object.assign(O, { couleurs: [C.un, C.aun, C.deux, C.adeux] });
  signaler("couleurs");
  signaler("garder");
}
export function choisirCouleur(h, cible = C.cible, alpha) {
  C[cible] = h;
  if (alpha !== undefined) C["a" + cible] = alpha;
  if (cible === C.cible) [C.t, C.s, C.v] = hexTsv(h);
  montrerCouleurs();
}

// [COU-04]
const glisserRoue = (e) => {
  const b = $("roue").getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
  C.t = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  C.s = Math.min(1, Math.hypot(x, y) * 2);
  if (!C.v) C.v = 1;
  majCouleur();
};
$("roue").onpointerdown = (e) => { $("roue").setPointerCapture(e.pointerId); glisserRoue(e); };
$("roue").onpointermove = (e) => e.buttons && glisserRoue(e);
$("roue").onkeydown = (e) => {
  const p = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
  if (!p) return;
  e.preventDefault();
  C.t = (C.t + p[0] + 360) % 360;
  C.s = borne(C.s + p[1], 0, 1);
  majCouleur();
};
hexa.oninput = () => { const v = hexa.value.trim().replace("#", "").toLowerCase(); if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(v)) choisirCouleur("#" + v.slice(0, 6), C.cible, v.length > 6 ? parseInt(v.slice(6), 16) : undefined); };
hexa.onblur = montrerCouleurs;
const viser = (k) => { C.cible = k; [C.t, C.s, C.v] = hexTsv(C[k]); montrerCouleurs(); };
$("c1").onclick = () => viser("un");
$("c2").onclick = () => viser("deux");
export const echanger = () => { [C.un, C.deux, C.aun, C.adeux] = [C.deux, C.un, C.adeux, C.aun]; viser(C.cible); };
export const noirBlanc = () => { Object.assign(C, { un: "#000000", deux: "#ffffff", aun: 255, adeux: 255 }); viser(C.cible); };
$("cinv").onclick = echanger;
$("cnb").onclick = noirBlanc;

// [COU-05]
let ajout = false;
const armer = (v) => { ajout = v; appuye($("cajout"), v); };
$("cajout").onclick = () => { armer(!ajout); if (ajout) dire("Cliquez sur la case du nuancier à remplacer."); };
function montrerNuancier() {
  $("nuancier").replaceChildren(...nuancier.map(([h, a], i) => {
    const prendre = (cible) => (e) => {
      e.preventDefault();
      if (!ajout) return choisirCouleur(h, cible, a);
      nuancier[i] = [C[C.cible], C["a" + C.cible]];
      O.nuancier = nuancier;
      armer(false);
      montrerNuancier();
      signaler("garder");
    };
    return el("button", { title: h + (a < 255 ? " à moitié transparent" : ""), ariaLabel: h, style: `background:${avecAlpha(h, a)}`, onclick: prendre(undefined), oncontextmenu: prendre("deux") });
  }));
}
export function remettreNuancier() { nuancier = structuredClone(ORIGINE); delete O.nuancier; montrerNuancier(); signaler("garder"); }

// [COU-06]
const bonne = (h, a) => /^#[0-9a-f]{6}$/.test(h) && Number.isInteger(a) && a >= 0 && a <= 255;
export function relireCouleurs() {
  const n = O.nuancier, [un, aun, deux, adeux] = Array.isArray(O.couleurs) ? O.couleurs : [];
  if (Array.isArray(n) && n.length === ORIGINE.length && n.every((x) => Array.isArray(x) && bonne(...x))) nuancier = n;
  if (bonne(un, aun) && bonne(deux, adeux)) Object.assign(C, { un, aun, deux, adeux });
  montrerNuancier();
  viser("un");
}
