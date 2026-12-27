import { $, O, S, el, appuye, champ, dire, invoquer, quand, signaler } from "./noyau.js";
import { Fonds } from "./fonds.js";
import { deHex, remettreNuancier } from "./couleurs.js";
import { fermerVolets } from "./menus.js";
import { ajuster } from "./vue.js";
import { licences, verifierMaj } from "./maj.js";

// [OPT-01]
const ORIGINE = { theme: "fumee", fond: "cretes", verre: true, op: 58, flou: 9, accent: "#ff5c67", neutre: true, double: true, regles: true, majAuto: true };
const THEMES = { fumee: ["Verre fumé", "#151214", "#f3ecea"], gris: ["Gris neutre", "#1e1e1e", "#eeeeee"], nuit: ["Nuit bleue", "#10151f", "#e8edf5"], clair: ["Papier", "#f4efe9", "#241d1b"] };
let vu = "", pret = false, version = "";

// [OPT-02]
export function relireOptions(gardees, v) {
  version = v;
  Object.assign(O, ORIGINE, gardees && typeof gardees === "object" ? gardees : {});
  for (const [k, d] of Object.entries(ORIGINE)) if (typeof O[k] !== typeof d) O[k] = d;
  if (!THEMES[O.theme]) O.theme = ORIGINE.theme;
  if (!Fonds.FONDS[O.fond]) O.fond = ORIGINE.fond;
  if (!/^#[0-9a-f]{6}$/i.test(O.accent)) O.accent = ORIGINE.accent;
}
export const optionsPretes = () => { pret = true; };

// [OPT-03]
let attente = null;
const ecrire = () => { attente = null; return invoquer("garder_reglages", { reglages: O }).catch((e) => dire("Réglages non enregistrés : " + e)); };
quand("garder", () => { if (pret) { clearTimeout(attente); attente = setTimeout(ecrire, 500); } });
export const garderToutDeSuite = async () => { if (attente) { clearTimeout(attente); await ecrire(); } };

// [OPT-04]
export function appliquer() {
  const s = document.documentElement.style, [, t, i] = THEMES[O.theme], [r, v, b] = deHex(O.accent);
  s.setProperty("--tint", t); s.setProperty("--ink", i); s.setProperty("--acc", O.accent); s.setProperty("--on", 0.299 * r + 0.587 * v + 0.114 * b > 95 ? "#1b0507" : "#ffffff"); s.setProperty("--op", (O.theme === "clair" ? Math.max(80, O.op) : O.op) + "%");
  document.documentElement.classList.toggle("clair", O.theme === "clair");
  document.body.classList.toggle("plein", !O.verre);
  $("app").classList.toggle("double", O.double);
  if (O.verre && vu !== O.fond + O.flou) {
    vu = O.fond + O.flou;
    $("fond").style.backgroundImage = `url(${Fonds.net(O.fond)})`;
    s.setProperty("--blur", `url(${Fonds.flou(O.fond, O.flou)})`);
  }
  signaler("apparence");
  signaler("garder");
}
export const basculerRegles = () => { O.regles = !O.regles; appliquer(); if (S.D?.ajuste) ajuster(); };

// [OPT-05]
function montrerOptions() {
  const regler = (k, v) => { O[k] = v; appliquer(); };
  const carte = (k, v, nom, fond) => { const b = el("button", { onclick: () => { regler(k, v); montrerOptions(); } }, el("i", { style: fond }), el("span", { textContent: nom })); appuye(b, O[k] === v); return b; };
  const oui = (nom, k) => champ(nom, el("input", { type: "checkbox", checked: O[k], onchange: (e) => { regler(k, e.target.checked); montrerOptions(); } }));
  const barre = (nom, k, a, b, u) => { const o = el("output", { textContent: O[k] + u }); return el("label", { className: "rang" }, nom, o, el("input", { type: "range", min: a, max: b, value: O[k], oninput: (e) => { regler(k, +e.target.value); o.textContent = O[k] + u; } })); };
  $("apparence").replaceChildren(
    el("h2", { textContent: "Thème" }), el("div", { className: "grille" }, ...Object.entries(THEMES).map(([k, [n, t, i]]) => carte("theme", k, n, `background:linear-gradient(120deg,${t} 60%,${i} 60%)`))),
    ...(O.verre ? [el("h2", { textContent: "Fond d'écran" }), el("div", { className: "grille" }, ...Object.entries(Fonds.FONDS).map(([k, [n]]) => carte("fond", k, n, `background-image:url(${Fonds.vignette(k)})`)))] : []),
    el("h2", { textContent: "Verre" }), oui("Effet de verre", "verre"), ...(O.verre ? [barre("Teinte des panneaux", "op", 35, 95, " %"), barre("Flou", "flou", 0, 20, "")] : []),
    el("h2", { textContent: "Espace de travail" }), champ("Couleur d'accent", el("input", { type: "color", value: O.accent, oninput: (e) => regler("accent", e.target.value) })), oui("Gris neutre autour de l'image", "neutre"), oui("Outils sur deux colonnes", "double"), oui("Règles", "regles"),
    el("button", { className: "contour rangee", textContent: "Rétablir l'apparence d'origine", onclick: () => { Object.assign(O, ORIGINE); appliquer(); montrerOptions(); } }),
    el("button", { className: "contour rangee", textContent: "Rétablir le nuancier d'origine", onclick: () => { remettreNuancier(); dire("Nuancier d'origine rétabli."); } }),
    el("h2", { textContent: "Mises à jour" }), oui("Vérifier au démarrage", "majAuto"), el("p", { className: "discret", textContent: "La vérification demande à GitHub le numéro de la dernière version. Rien d'autre n'est envoyé." }),
    el("button", { className: "contour rangee", textContent: "Vérifier maintenant", onclick: () => verifierMaj(false) }),
    el("button", { className: "contour rangee", textContent: "Bibliothèques utilisées", onclick: () => { fermerVolets(); licences(); } }),
    el("p", { className: "pied-page", textContent: `Black-Lab P.A.L.E.T.T.E. ${version} · licence GPL-3.0` }));
}
export const options = () => { const c = $("apparence").hidden; fermerVolets(); if (c) { montrerOptions(); $("apparence").hidden = false; } };
$("boptions").onclick = options;
