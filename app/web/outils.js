import { $, MODES, S, O, ic, el, appuye, borne, erreur, signaler, quand } from "./noyau.js";
import { couleurDe, lireVue } from "./document.js";
import { choisirCouleur, versHex } from "./couleurs.js";
import { glisser, rafraichir, zoomer } from "./vue.js";
import { fermerVolets } from "./menus.js";

const dessus = $("dessus"), scene = $("scene");

// [OUT-01]
const REGLAGES = { taille: ["Taille", 1, 1000, "px"], durete: ["Dureté", 0, 100, "%"], opacite: ["Opacité", 1, 100, "%"], espacement: ["Espacement", 1, 200, "%"], fusion: ["Fusion", MODES] };
const DEPART = { pinceau: { taille: 28, durete: 75, espacement: 15, fusion: "source-over" }, gomme: { taille: 40, durete: 75, opacite: 100, espacement: 15 }, crayon: { taille: 1, fusion: "source-over" } };
export const R = structuredClone(DEPART);
export function relireOutils() {
  for (const [o, regles] of Object.entries(DEPART)) for (const k of Object.keys(regles)) {
    const v = O.outils?.[o]?.[k], [, a, b] = REGLAGES[k];
    if (typeof a === "object" ? Object.hasOwn(a, v) : Number.isFinite(v) && v >= a && v <= b) R[o][k] = v;
  }
  O.outils = R;
}

// [OUT-02]
const TRAIT = (cle, nom, plus = {}) => ({
  taille: () => R[cle].taille,
  debut(p, e) {
    const r = R[cle], c = plus.efface ? Math.round(r.opacite * 2.55) : couleurDe(e.button);
    S.D.page.commencer(r.taille, (r.durete ?? 100) / 100, (r.espacement ?? 10) / 100, c, plus.efface ? "destination-out" : r.fusion, !!plus.pixels, p.x, p.y, p.pression);
    return { trait: true, nom, points: [] };
  },
  bouge(g, p) { g.points.push(p.x, p.y, p.pression); },
});
const clicSeul = { debut: () => null };

// [OUT-03]
export const OUTILS = {
  zoom: { nom: "Zoom", touche: "Z", ic: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m20.500 20.500-5-5M10.500 8v5M8 10.500h5"/>', aide: "Clic pour agrandir, clic droit pour réduire. Partout : Ctrl + molette.",
    debut(p, e, v) { zoomer(S.D.z * (e.button === 2 || e.altKey ? 1 / 1.5 : 1.5), v.x, v.y); return null; } },
  main: { nom: "Main", touche: "H", ic: '<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500v-6a1.500 1.500 0 0 1 3 0v6M13 10.500V6a1.500 1.500 0 0 1 3 0v6M16 9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1c-2.500 0-4-1.200-5-3l-3-5a1.500 1.500 0 0 1 2.600-1.500L7 13"/>', aide: "Glissez pour vous déplacer dans l'image. Raccourci : Espace.", ...clicSeul },
  pinceau: { nom: "Pinceau", touche: "B", rond: true, ic: '<path d="M20 4 11 13M11 13l-2.500-.5C6 12.500 5 14.500 5 16.500c0 1.500-.8 2.500-2 3 4 1.200 8.500.2 8.500-3.500z"/>', aide: "Clic gauche : couleur principale. Clic droit : secondaire. Crochets [ ] : taille.", ...TRAIT("pinceau", "Pinceau") },
  gomme: { nom: "Gomme", touche: "E", rond: true, ic: '<path d="m8.500 20-5-5a1.500 1.500 0 0 1 0-2L13 3.500a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L11.500 20zM20 20H8.500M8.500 8l7.500 7.500"/>', aide: "Efface jusqu'à la transparence. Crochets [ ] : taille.", ...TRAIT("gomme", "Gomme", { efface: true }) },
  crayon: { nom: "Crayon", touche: "P", rond: true, ic: '<path d="m4 20 1-4.500L16.500 4a2 2 0 0 1 3 0l.5.500a2 2 0 0 1 0 3L8.500 19z M14.500 6l3.500 3.500"/>', aide: "Dessine des pixels nets, sans adoucir les bords.", ...TRAIT("crayon", "Crayon", { pixels: true }) },
  pipette: { nom: "Pipette", touche: "K", ic: '<path d="m13 7 4 4M11.500 8.500 4 16v4h4l7.500-7.500M14 6l2.500-2.500a2.100 2.100 0 0 1 3 0l1 1a2.100 2.100 0 0 1 0 3L18 10z"/>', aide: "Clic : couleur principale. Clic droit : secondaire.",
    debut(p, e) { const g = { cible: e.button === 2 ? "deux" : "un" }; this.bouge(g, p); return g; },
    bouge(g, p) {
      if (p.x < 0 || p.y < 0) return;
      const q = S.D.page.couleur(Math.floor(p.x), Math.floor(p.y));
      if (q?.[3]) choisirCouleur(versHex(q[0], q[1], q[2]), g.cible, q[3]);
    } },
};

// [OUT-04]
export function choisirOutil(o) {
  abandonner();
  S.outil = o;
  for (const b of $("outils").querySelectorAll("button")) appuye(b, b.dataset.o === o);
  $("aide").textContent = OUTILS[o].aide;
  poserCurseur();
  montrerReglages();
  rafraichir();
}
const poserCurseur = () => { dessus.style.cursor = !S.D ? "default" : S.geste?.main ? "grabbing" : S.espace ? "grab" : { main: "grab", zoom: "zoom-in" }[S.outil] ?? (OUTILS[S.outil].rond ? "none" : "crosshair"); };
quand("document", poserCurseur);
for (const [o, d] of Object.entries(OUTILS)) {
  const b = el("button", { innerHTML: ic(d.ic), title: d.nom + (d.touche ? ` (${d.touche})` : ""), ariaLabel: d.nom, onclick: () => choisirOutil(o) });
  b.dataset.o = o;
  $("outils").append(b);
}

// [OUT-05]
function montrerReglages() {
  const r = R[S.outil] ?? {};
  $("reglages").replaceChildren(el("strong", { textContent: OUTILS[S.outil].nom }), ...Object.keys(r).map((k) => {
    const [nom, a, b, u] = REGLAGES[k], changer = (v) => { r[k] = v; signaler("garder"); rafraichir(); };
    if (typeof a === "object") return el("label", {}, nom, el("select", { onchange: (e) => changer(e.target.value) }, ...Object.entries(a).map(([v, t]) => el("option", { value: v, textContent: t, selected: r[k] === v }))));
    const large = b >= 1000, vers = (v) => (large ? Math.sqrt((v - a) / (b - a)) * 100 : v), de = (v) => (large ? Math.round(a + (b - a) * (v / 100) ** 2) : +v);
    const o = el("input", { type: "number", min: a, max: b, value: r[k], ariaLabel: nom + " en " + u, title: u });
    const i = el("input", { type: "range", min: large ? 0 : a, max: large ? 100 : b, step: large ? 0.5 : 1, value: vers(r[k]), ariaLabel: nom, oninput: (e) => { changer(de(+e.target.value)); o.value = r[k]; } });
    o.oninput = () => { if (o.value !== "") { changer(borne(Math.round(+o.value), a, b)); i.value = vers(r[k]); } };
    o.onblur = () => (o.value = r[k]);
    return el("label", {}, nom, i, o);
  }));
}
export function grossir(sens) {
  const r = R[S.outil];
  if (!r) return;
  r.taille = borne(Math.round(r.taille * (sens > 0 ? 1.18 : 0.85) + sens * 0.5), 1, 1000);
  signaler("garder");
  montrerReglages();
  rafraichir();
}

// [GES-01]
const doigts = new Map();
let pince = null;
const lieu = (e) => { const b = scene.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const versImage = (e) => { const v = lieu(e), D = S.D; return { x: (v.x - D.x) / D.z, y: (v.y - D.y) / D.z, pression: e.pointerType === "pen" && e.pressure ? borne(e.pressure * 1.1, 0.05, 1) : 1 }; };

// [GES-02]
function avancer(g) {
  if (!g?.trait || !g.points.length) return;
  S.D.page.vers(new Float32Array(g.points));
  g.points = [];
}
quand("image", () => avancer(S.geste));
export function abandonner() {
  const g = S.geste;
  if (!g) return;
  S.geste = null;
  if (g.trait) S.D.page.abandonner();
  poserCurseur();
  rafraichir();
}
function terminer() {
  const g = S.geste;
  if (!g) return;
  avancer(g);
  S.geste = null;
  if (g.trait) {
    S.D.page.finir(g.nom);
    lireVue(S.D);
    signaler("document");
  }
  poserCurseur();
  rafraichir();
}

// [GES-03]
dessus.oncontextmenu = (e) => e.preventDefault();
dessus.onpointerdown = (e) => {
  fermerVolets();
  if (!S.D || S.occupe) return;
  document.activeElement?.blur();
  if (S.geste && e.pointerType === "mouse") return;
  if (e.pointerType === "touch") doigts.set(e.pointerId, lieu(e));
  try { dessus.setPointerCapture(e.pointerId); } catch {}
  if (doigts.size === 2) {
    abandonner();
    const [a, b] = [...doigts.values()];
    pince = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    return;
  }
  if (S.geste || pince) return;
  if (e.button === 1 || S.espace || S.outil === "main") { e.preventDefault(); S.geste = { main: lieu(e), id: e.pointerId }; return poserCurseur(); }
  if (e.button > 2) return;
  try { S.geste = OUTILS[S.outil].debut(versImage(e), e, lieu(e)); } catch (x) { return erreur(x); }
  if (S.geste) Object.assign(S.geste, { id: e.pointerId, bouton: e.button });
  rafraichir();
};
dessus.onpointermove = (e) => {
  if (!S.D) return;
  if (doigts.has(e.pointerId)) doigts.set(e.pointerId, lieu(e));
  if (pince && doigts.size === 2) {
    const [a, b] = [...doigts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    glisser(x - pince.x, y - pince.y);
    zoomer((S.D.z * d) / Math.max(1, pince.d), x, y);
    pince = { d, x, y };
    return;
  }
  const g = S.geste;
  if (g && g.id !== e.pointerId) return;
  if (g?.main) {
    const v = lieu(e);
    glisser(v.x - g.main.x, v.y - g.main.y);
    g.main = v;
  } else if (g) {
    const suite = e.getCoalescedEvents?.() ?? [];
    for (const q of suite.length ? suite : [e]) OUTILS[S.outil].bouge(g, versImage(q));
  }
  const p = (S.curseur = versImage(e));
  $("position").textContent = p.x >= 0 && p.y >= 0 && p.x < S.D.l && p.y < S.D.h ? `${Math.floor(p.x)}, ${Math.floor(p.y)}` : "";
  rafraichir();
};
dessus.onpointerup = (e) => {
  doigts.delete(e.pointerId);
  if (pince) { if (!doigts.size) pince = null; return; }
  if (S.geste?.id === e.pointerId) terminer();
};
dessus.onpointercancel = (e) => {
  doigts.delete(e.pointerId);
  if (!doigts.size) pince = null;
  if (S.geste?.id === e.pointerId) abandonner();
};
dessus.onpointerleave = () => { S.curseur = null; $("position").textContent = ""; rafraichir(); };

// [GES-04]
export function espacer(v) {
  if (S.espace === v) return;
  S.espace = v;
  poserCurseur();
  rafraichir();
}
