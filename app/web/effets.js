import { $, S, attendre, boite, borne, champ, dire, el, erreur, signaler } from "./noyau.js";
import { Page } from "./wasm/page.js";
import { lireVue } from "./document.js";
import { occuper } from "./fichiers.js";
import { glisser, oublier, rafraichir, roulette } from "./vue.js";

const CANAUX = { 0: "Rouge, vert et bleu", 1: "Rouge", 2: "Vert", 3: "Bleu" };
const ENCRES = ["#9a9a9a", "#ff5c5c", "#4ccb6b", "#5b9dff"];
const DROITE = () => [[0, 0], [255, 255]], NEUTRE = () => [0, 1, 255, 0, 255];
const quatre = (f) => [0, 1, 2, 3].map(f);

// [AJU-01]
const EFFETS = {
  lumiere: { nom: "Luminosité et contraste", curseurs: { luminosite: ["Luminosité", -100, 100, 0], contraste: ["Contraste", -100, 100, 0], ombres: ["Ombres", -100, 100, 0], hautes: ["Hautes lumières", -100, 100, 0] } },
  teinte: { nom: "Teinte et saturation", curseurs: { teinte: ["Teinte", -180, 180, 0], saturation: ["Saturation", -100, 100, 0], clarte: ["Clarté", -100, 100, 0] } },
  balance: { nom: "Température et nuance", curseurs: { temperature: ["Température (froid, chaud)", -100, 100, 0], nuance: ["Nuance (vert, magenta)", -100, 100, 0] } },
  posteriser: { nom: "Postériser", curseurs: { paliers: ["Nombre de tons", 2, 64, 6] } },
  niveaux: { nom: "Niveaux", canaux: NEUTRE, corps: corpsNiveaux },
  courbes: { nom: "Courbes", canaux: DROITE, corps: corpsCourbes },
  gris: { nom: "Noir et blanc" },
  sepia: { nom: "Sépia" },
  inverser: { nom: "Inverser les couleurs" },
  gaussien: { nom: "Flou gaussien", garde: true, curseurs: { rayon: ["Rayon (px)", 1, 200, 8] } },
  mouvement: { nom: "Flou de mouvement", garde: true, curseurs: { angle: ["Angle (°)", -180, 180, 25], distance: ["Distance (px)", 1, 400, 30] } },
  pixels: { nom: "Pixeliser", garde: true, curseurs: { cote: ["Taille des carrés (px)", 2, 200, 12] } },
  nettete: { nom: "Netteté", garde: true, curseurs: { force: ["Force (%)", 0, 300, 80], rayon: ["Rayon (px)", 1, 40, 2] } },
};
const depart = (genre) => {
  const { curseurs = {}, canaux } = EFFETS[genre];
  return canaux ? { genre, canaux: quatre(canaux) } : { genre, ...Object.fromEntries(Object.entries(curseurs).map(([k, v]) => [k, v[3]])) };
};
const gardes = {};
let dernier = null;

// [AJU-02]
let E = null;
const traduire = (e, f = 1) => {
  const r = { ...e };
  for (const k of ["rayon", "distance", "cote"]) if (r[k]) r[k] /= f;
  if (r.de) for (const k of ["de", "a"]) r[k] = r[k].map((v) => v / f);
  if (r.genre === "nettete") r.force /= 100;
  return JSON.stringify(r);
};
function lacherVue() {
  if (!E?.reduite) return;
  oublier(E.reduite);
  E.reduite.page.free();
  E.reduite = null;
}

// [AJU-03]
export function apercu(D, echelle, zone) {
  if (E?.D !== D) return D;
  if (E.fini) {
    if (S.geste || !E.reduite || D.page.propre(...zone)) { lacherVue(); E = null; return D; }
    return E.reduite;
  }
  const f = 2 ** Math.floor(Math.log2(1 / echelle));
  let vue = D;
  if (f >= 2) {
    if (E.reduite?.f !== f) {
      lacherVue();
      E.reduite = { f, l: Math.ceil(D.l / f), h: Math.ceil(D.h / f), page: D.page.reduite(f), selection: D.selection, texture: null, masque: null, lot: 2 };
    }
    vue = E.reduite;
  }
  const voulu = traduire(E.effet, vue.f), z = vue.f ? zone.map((v, i) => (i < 2 ? Math.floor(v / f) : Math.ceil(v / f) + 1)) : zone;
  if (vue.voulu !== voulu) {
    if (!vue.voulu || vue.page.propre(...z) || performance.now() - vue.depuis > 600) {
      vue.page.retoucher(voulu);
      Object.assign(vue, { voulu, depuis: performance.now() });
    } else rafraichir();
  }
  if (!!vue.cachee !== E.cachee) { vue.page.comparer(E.cachee); vue.cachee = E.cachee; }
  return vue;
}
const oublierVoulu = (D) => { for (const k of ["voulu", "depuis", "cachee", "lot"]) delete D[k]; };

// [AJU-04]
async function appliquer(D, effet, nom, garder = true) {
  try {
    await occuper(nom + "…", async () => {
      D.page.comparer(false);
      const voulu = traduire(effet);
      if (D.voulu !== voulu) D.page.retoucher(voulu);
      for (let fait = 0; fait < 1;) {
        const t0 = performance.now();
        do fait = D.page.avancer(1); while (fait < 1 && performance.now() - t0 < 60);
        $("attente").lastElementChild.textContent = `${nom}… ${Math.round(fait * 100)} %`;
        await attendre(0);
      }
      D.page.valider(nom);
    });
    lireVue(D);
    if (garder) dernier = structuredClone(effet);
    if (E) E.fini = true;
  } catch (e) { D.page.abandonner(); lacherVue(); E = null; erreur(e); }
  oublierVoulu(D);
  signaler("document");
  rafraichir();
}

// [AJU-11]
export function suivre(D, lire) {
  lacherVue();
  D.lot = 2;
  E = { D, get effet() { return lire(); }, cachee: false, fini: false, reduite: null };
  rafraichir();
}
export function poserSuivi(nom, patient) {
  const { D } = E;
  if (patient && D.l * D.h > 6e6) return appliquer(D, E.effet, nom, false);
  try {
    const voulu = traduire(E.effet);
    if (D.voulu !== voulu) D.page.retoucher(voulu);
    D.page.valider(nom);
    lireVue(D);
    E.fini = true;
  } catch (e) { D.page.abandonner(); lacherVue(); E = null; erreur(e); }
  oublierVoulu(D);
  signaler("document");
  rafraichir();
}
export function renoncer() {
  const { D } = E;
  D.page.abandonner();
  oublierVoulu(D);
  lacherVue();
  E = null;
  rafraichir();
}

// [AJU-05]
function pret() {
  signaler("terminer");
  if (S.geste || S.occupe || $("boite").open) return null;
  const D = S.D;
  if (!D.calques[D.actif].visible) { dire("Ce calque est masqué. Affichez-le pour le modifier."); return null; }
  lacherVue();
  E = null;
  return D;
}
export const direct = (genre) => () => { const D = pret(); if (D) return appliquer(D, depart(genre), EFFETS[genre].nom); };
export function repeter() {
  if (!dernier) return dire("Aucun effet à refaire pour l'instant.");
  const D = pret();
  if (D) return appliquer(D, dernier, EFFETS[dernier.genre].nom);
}
export const regler = (genre) => async () => {
  const D = pret(), { nom, garde, curseurs, corps } = EFFETS[genre];
  if (!D) return;
  const effet = (garde && structuredClone(gardes[genre])) || depart(genre);
  D.lot = 2;
  const mien = (E = { D, effet, cachee: false, fini: false, reduite: null });
  const zone = el("div"), monter = () => zone.replaceChildren(...(corps ? corps(D, effet, monter) : Object.entries(curseurs).map(([k, r]) => curseur(r, effet[k], (v) => { effet[k] = v; rafraichir(); }))));
  const avant = el("button", { className: "contour", textContent: "Voir l'original", title: "Maintenez appuyé pour comparer" });
  const comparer = (v) => () => { if (E) E.cachee = v; rafraichir(); };
  avant.onpointerdown = comparer(true);
  avant.onpointerup = avant.onpointerleave = avant.onpointercancel = avant.onblur = comparer(false);
  avant.onkeydown = (e) => { if (e.key === " ") comparer(true)(); };
  avant.onkeyup = comparer(false);
  const remise = el("button", { className: "contour", textContent: "Réinitialiser", onclick: () => { Object.assign(effet, depart(genre)); monter(); rafraichir(); } });
  monter();
  rafraichir();
  const ok = await boite(nom, [zone, el("div", { className: "duo" }, avant, remise)], [["Annuler", 0], ["Appliquer", 1, 1]], "retouche");
  if (E !== mien) return;
  E.cachee = false;
  if (ok) {
    if (garde) gardes[genre] = structuredClone(effet);
    return appliquer(D, effet, nom);
  }
  renoncer();
};

// [AJU-06]
function curseur([nom, a, b], valeur, changer, pas = 1) {
  const large = b >= 200 && a > 0, vers = (v) => (large ? Math.sqrt((v - a) / (b - a)) * 100 : v), de = (v) => (large ? Math.round(a + (b - a) * (v / 100) ** 2) : +v);
  const n = el("input", { type: "number", min: a, max: b, step: pas, value: valeur, ariaLabel: nom });
  const r = el("input", { type: "range", min: large ? 0 : a, max: large ? 100 : b, step: large ? 0.5 : pas, value: vers(valeur), ariaLabel: nom });
  r.oninput = () => { n.value = de(+r.value); changer(+n.value); };
  n.oninput = () => { if (n.value === "") return; const v = borne(+n.value, a, b); r.value = vers(v); changer(v); };
  n.onblur = () => { n.value = borne(+n.value || 0, a, b); };
  const rang = el("label", { className: "rang" }, nom, n, r);
  rang.poser = (v) => { n.value = v; r.value = vers(v); };
  return rang;
}

// [AJU-07]
let canal = 0;
const choixCanal = (monter) => {
  const s = el("select", { onchange: () => { canal = +s.value; monter(); } }, ...Object.entries(CANAUX).map(([value, textContent]) => el("option", { value, textContent, selected: +value === canal })));
  return champ("Couleur", s);
};
function histogramme(D) {
  E.histogramme ??= D.page.histogramme();
  return E.histogramme.subarray(canal * 256, canal * 256 + 256);
}
function dessinerHistogramme(c, h, l, haut) {
  const tri = [...h].sort((a, b) => b - a), max = Math.max(1, tri[4]);
  c.fillStyle = ENCRES[canal];
  c.globalAlpha = 0.45;
  h.forEach((v, i) => { const t = Math.min(1, Math.sqrt(v / max)) * haut; c.fillRect((i * l) / 256, haut - t, l / 256 + 0.5, t); });
  c.globalAlpha = 1;
}
const toileFine = (l, h, props) => { const k = devicePixelRatio || 1, t = el("canvas", { width: l * k, height: h * k, ...props }); t.style.aspectRatio = `${l}/${h}`; t.getContext("2d").scale(k, k); return t; };

// [AJU-08]
function automatique(h) {
  return quatre((c) => {
    if (!c) return NEUTRE();
    const v = h.subarray(c * 256, c * 256 + 256), seuil = v.reduce((a, b) => a + b, 0) / 1000;
    let noir = 0, blanc = 255;
    for (let s = v[0]; s <= seuil && noir < 254; s += v[noir]) noir++;
    for (let s = v[255]; s <= seuil && blanc > noir + 1; s += v[blanc]) blanc--;
    return blanc - noir < 8 ? NEUTRE() : [noir, 1, blanc, 0, 255];
  });
}
export const niveauxAuto = () => { const D = pret(); if (D) return appliquer(D, { genre: "niveaux", canaux: automatique(D.page.histogramme()) }, "Niveaux automatiques"); };
function corpsNiveaux(D, effet, monter) {
  const r = effet.canaux[canal], t = toileFine(256, 80, { className: "histo" });
  dessinerHistogramme(t.getContext("2d"), histogramme(D), 256, 80);
  const lignes = [["Noir", 0, 254], ["Tons moyens", 0.1, 5, 0, 0.05], ["Blanc", 1, 255], ["Noir obtenu", 0, 255], ["Blanc obtenu", 0, 255]].map((d, i) => curseur(d, r[i], (v) => {
    r[i] = v;
    if (i === 0 && r[2] <= v) lignes[2].poser((r[2] = v + 1));
    if (i === 2 && r[0] >= v) lignes[0].poser((r[0] = v - 1));
    rafraichir();
  }, d[4]));
  return [choixCanal(monter), t, ...lignes, el("button", { className: "contour rangee", textContent: "Régler automatiquement", onclick: () => { effet.canaux = automatique(D.page.histogramme()); monter(); rafraichir(); } })];
}

// [AJU-09]
function corpsCourbes(D, effet, monter) {
  const t = toileFine(256, 256, { className: "courbe", tabIndex: 0, ariaLabel: "Courbe. Flèches : déplacer le point. Suppr : le retirer." }), c = t.getContext("2d"), h = histogramme(D);
  t.setAttribute("role", "application");
  let pris = null;
  const points = () => effet.canaux[canal];
  const tracer = () => {
    c.clearRect(0, 0, 256, 256);
    dessinerHistogramme(c, h, 256, 256);
    c.strokeStyle = "#8885"; c.lineWidth = 1; c.beginPath();
    for (const v of [64, 128, 192]) { c.moveTo(v, 0); c.lineTo(v, 256); c.moveTo(0, v); c.lineTo(256, v); }
    c.moveTo(0, 256); c.lineTo(256, 0); c.stroke();
    for (const k of [0, 1, 2, 3].filter((k) => k !== canal).concat(canal)) {
      if (k !== canal && effet.canaux[k].join() === DROITE().join()) continue;
      c.strokeStyle = k || canal ? ENCRES[k] : getComputedStyle(t).color; c.globalAlpha = k === canal ? 1 : 0.4; c.lineWidth = 2; c.beginPath();
      Page.courbe(new Float32Array(effet.canaux[k].flat())).forEach((y, x) => c.lineTo(x + 0.5, 255.5 - y));
      c.stroke();
    }
    c.globalAlpha = 1;
    for (const p of points()) { c.beginPath(); c.arc(p[0] + 0.5, 255.5 - p[1], p === pris ? 6 : 4.5, 0, 7); c.fillStyle = p === pris ? getComputedStyle(t).accentColor : "#fff"; c.fill(); c.strokeStyle = "#000"; c.lineWidth = 1.5; c.stroke(); }
    rafraichir();
  };
  const lieu = (e) => { const b = t.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 256, 256 - ((e.clientY - b.top) / b.height) * 256]; };
  const poser = (x, y) => {
    const l = points(), i = l.indexOf(pris);
    pris[0] = Math.round(borne(x, i ? l[i - 1][0] + 1 : 0, i < l.length - 1 ? l[i + 1][0] - 1 : 255));
    pris[1] = Math.round(borne(y, 0, 255));
    tracer();
  };
  const retirer = () => { const l = points(), i = l.indexOf(pris); if (i > 0 && i < l.length - 1) { l.splice(i, 1); pris = null; tracer(); } };
  const proche = ([x, y]) => points().find((p) => Math.hypot(p[0] - x, p[1] - y) < 12);
  t.onpointerdown = (e) => {
    const q = lieu(e);
    pris = proche(q);
    if (e.button === 2) return pris && retirer();
    if (e.button) return;
    t.setPointerCapture(e.pointerId);
    if (!pris) {
      const l = points(), x = Math.round(borne(q[0], 0, 255));
      if (l.length > 15 || l.some((p) => Math.abs(p[0] - x) < 2)) return;
      pris = [x, 0];
      l.push(pris);
      l.sort((a, b) => a[0] - b[0]);
    }
    poser(...q);
  };
  t.onpointermove = (e) => {
    if (!(e.buttons & 1) || !pris) return;
    const [x, y] = lieu(e);
    if (x < -30 || x > 286 || y < -30 || y > 286) return retirer();
    poser(x, y);
  };
  t.oncontextmenu = (e) => e.preventDefault();
  t.ondblclick = (e) => { pris = proche(lieu(e)); if (pris) retirer(); };
  t.onkeydown = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], k = e.shiftKey ? 10 : 1;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return pris && retirer(); }
    if (!d) return;
    e.preventDefault();
    pris ??= points()[0];
    poser(pris[0] + d[0] * k, pris[1] + d[1] * k);
  };
  requestAnimationFrame(tracer);
  return [choixCanal(monter), t, el("p", { className: "discret", textContent: "Clic : ajouter un point. Clic droit : le retirer." })];
}

// [AJU-10]
const b = $("boite");
let main = null;
const dehors = (e) => { const r = b.getBoundingClientRect(); return E && b.open && e.target === b && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); };
b.addEventListener("wheel", (e) => { if (dehors(e)) { e.preventDefault(); if (S.D) roulette(e); } }, { passive: false });
b.addEventListener("pointerdown", (e) => {
  if (e.button > 1 || !E) return;
  const titre = e.target.closest("h2");
  if (!titre && !dehors(e)) return;
  e.preventDefault();
  b.setPointerCapture(e.pointerId);
  const r = b.getBoundingClientRect();
  main = { x: e.clientX, y: e.clientY, titre, gx: r.left, gy: r.top };
});
b.addEventListener("pointermove", (e) => {
  if (!main) return;
  const dx = e.clientX - main.x, dy = e.clientY - main.y;
  if (main.titre) {
    const l = borne(main.gx + dx, 60 - b.offsetWidth, innerWidth - 60), h = borne(main.gy + dy, 0, innerHeight - 50);
    Object.assign(b.style, { margin: 0, left: l + "px", top: h + "px", right: "auto", bottom: "auto" });
  } else if (S.D) {
    glisser(dx, dy);
    main.x = e.clientX;
    main.y = e.clientY;
  }
});
for (const n of ["pointerup", "pointercancel", "close"]) b.addEventListener(n, () => { main = null; });
