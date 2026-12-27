import { $, MODES, S, O, ic, el, appuye, borne, erreur, signaler, quand } from "./noyau.js";
import { agir, couleurDe } from "./document.js";
import { choisirCouleur, versHex } from "./couleurs.js";
import { glisser, rafraichir, zoomer } from "./vue.js";
import { fermerVolets } from "./menus.js";
import { BAGUETTE, COMBINER, ETENDUE, SEAU, SOURCE, TIRE, TRACE } from "./selection.js";
import { recadrer } from "./image.js";
import { DEGRADE } from "./degrade.js";
import { TAMPON } from "./tampon.js";
import { TEXTE, chargerPolices, polices, reprendre } from "./texte.js";

const dessus = $("dessus"), scene = $("scene");

// [OUT-01]
const REGLAGES = { taille: ["Taille", 1, 1000, "px"], durete: ["Dureté", 0, 100, "%"], opacite: ["Opacité", 1, 100, "%"], espacement: ["Espacement", 1, 200, "%"], fusion: ["Fusion", MODES], mode: ["Sélection", COMBINER], tolerance: ["Tolérance", 0, 100, "%"], etendue: ["Étendue", ETENDUE], source: ["Couleurs lues dans", SOURCE],
  police: ["Police", "police"], gras: ["Gras (Ctrl+B)", "bascule", '<path d="M7 4.500h6a3.700 3.700 0 0 1 0 7.500H7zM7 12h7a3.800 3.800 0 0 1 0 7.500H7z"/>'], italique: ["Italique (Ctrl+I)", "bascule", '<path d="M10 4.500h7M7 19.500h7M14 4.500l-4 15"/>'], souligne: ["Souligné (Ctrl+U)", "bascule", '<path d="M7 4v7a5 5 0 0 0 10 0V4M6 20h12"/>'], barre: ["Barré", "bascule", '<path d="M16.500 7.500C16 5.500 14.300 4.500 12 4.500c-2.700 0-4.500 1.400-4.500 3.500 0 1.500 1 2.500 2.500 3M4 12h16M14.500 14c1.300.5 2 1.300 2 2.500 0 1.900-1.900 3-4.500 3-2.500 0-4.300-1-5-3"/>'],
  aligne: ["", { gauche: "Gauche", centre: "Centre", droite: "Droite" }], contour: ["Contour", 0, 100, "px"], bords: ["Bords", { adoucis: "Adoucis", nets: "Nets" }], cible: ["Calque", { nouveau: "Nouveau", actif: "Actif" }],
  forme: ["Forme", { lineaire: "Linéaire", miroir: "Miroir", radial: "Rond", losange: "Losange", conique: "Cône" }], teintes: ["Couleurs", { deux: "Deux couleurs", vide: "Vers transparent", estompe: "Estomper l'image" }], suivi: ["Source", { suit: "Suit le tampon", fixe: "Repart du même point" }] };
const DEPART = { selection: { mode: "remplacer" }, baguette: { mode: "remplacer", tolerance: 20, etendue: "voisine", source: "calque" }, seau: { tolerance: 20, etendue: "voisine", source: "calque", fusion: "source-over" }, texte: { police: "Figtree", taille: 48, gras: false, italique: false, souligne: false, barre: false, aligne: "gauche", contour: 0, bords: "adoucis", cible: "nouveau" }, pinceau: { taille: 28, durete: 75, espacement: 15, fusion: "source-over" }, gomme: { taille: 40, durete: 75, opacite: 100, espacement: 15 }, crayon: { taille: 1, fusion: "source-over" }, tampon: { taille: 60, durete: 50, opacite: 100, suivi: "suit", source: "calque" }, degrade: { forme: "lineaire", teintes: "deux", fusion: "source-over" } };
export const R = structuredClone(DEPART);
export function relireOutils() {
  for (const [o, regles] of Object.entries(DEPART)) for (const k of Object.keys(regles)) {
    const v = O.outils?.[o]?.[k], [, a, b] = REGLAGES[k];
    if (a === "police" ? typeof v === "string" && v && v.length <= 100 : a === "bascule" ? typeof v === "boolean" : typeof a === "object" ? Object.hasOwn(a, v) : Number.isFinite(v) && v >= a && v <= b) R[o][k] = v;
  }
  R.selection.mode = R.baguette.mode = "remplacer";
  O.outils = R;
}

// [OUT-02]
const TRAIT = (cle, nom, plus = {}) => ({
  taille: () => R[cle].taille,
  debut(p, e) {
    const r = R[cle], c = plus.efface ? Math.round(r.opacite * 2.55) : couleurDe(e.button);
    S.D.page.commencer(r.taille, (r.durete ?? 100) / 100, (r.espacement ?? 10) / 100, c, plus.efface ? "destination-out" : r.fusion, !!plus.pixels, p.x, p.y, p.pression);
    return peindre(nom);
  },
  bouge: suivreTrait,
});
export const peindre = (nom) => ({
  points: [],
  avance() { if (this.points.length) S.D.page.vers(new Float32Array(this.points)); this.points = []; },
  abandonne() { S.D.page.abandonner(); },
  finit() { agir((q) => q.finir(nom)); },
});
export function suivreTrait(g, p) { g.points.push(p.x, p.y, p.pression); }
const clicSeul = { debut: () => null };

// [OUT-03]
export const OUTILS = {
  rectangle: { nom: "Sélection rectangulaire", touche: "S", ic: '<path d="M4 7.500V6a2 2 0 0 1 2-2h1.500M11 4h2M16.500 4H18a2 2 0 0 1 2 2v1.500M20 11v2M20 16.500V18a2 2 0 0 1-2 2h-1.500M13 20h-2M7.500 20H6a2 2 0 0 1-2-2v-1.500M4 13v-2"/>', aide: "Glissez pour sélectionner. Maj : carré. Ctrl : ajouter. Clic droit : retirer.", cle: "selection", ...TRACE("rectangle", "Sélection rectangulaire") },
  deplacer: { nom: "Déplacer les pixels", touche: "M", ic: '<path d="M12 3v18M3 12h18M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500M5.500 9.500 3 12l2.500 2.500M18.500 9.500 21 12l-2.500 2.500"/>', aide: "Glissez pour déplacer la sélection, ou tout le calque. Ctrl : copie. Flèches : au pixel près.", curseur: "move", ...TIRE(true, "Déplacer les pixels") },
  lasso: { nom: "Lasso", touche: "S", ic: '<path d="M7 16.500C4.500 15.300 3 13.300 3 11c0-3.900 4-7 9-7s9 3.100 9 7-4 7-9 7c-.8 0-1.500-.1-2.200-.2"/><circle cx="8" cy="16.500" r="2"/><path d="M8 18.500c0 1.500-.8 2.500-2.500 3"/>', aide: "Entourez une zone à main levée. Ctrl : ajouter. Clic droit : retirer.", cle: "selection", ...TRACE(null, "Lasso") },
  contour: { nom: "Déplacer la sélection", touche: "M", ic: '<path d="M4 9V6a2 2 0 0 1 2-2h3M4 13v2M13 4h2M19 4a1 1 0 0 1 1 1v3M6 20a2 2 0 0 1-2-2"/><path d="M15 10.500v9M10.500 15h9M13.500 12l1.500-1.500 1.500 1.500M13.500 18l1.500 1.500 1.500-1.500M12 13.500 10.500 15l1.500 1.500M18 13.500l1.500 1.500-1.500 1.500"/>', aide: "Déplace le contour, sans toucher à l'image. Flèches : au pixel près.", curseur: "move", ...TIRE(false, "Déplacer la sélection") },
  ellipse: { nom: "Sélection elliptique", touche: "S", ic: '<ellipse cx="12" cy="12" rx="9" ry="7.500" stroke-dasharray="3.200 2.600"/>', aide: "Glissez pour sélectionner. Maj : cercle. Ctrl : ajouter. Clic droit : retirer.", cle: "selection", ...TRACE("ellipse", "Sélection elliptique") },
  zoom: { nom: "Zoom", touche: "Z", ic: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m20.500 20.500-5-5M10.500 8v5M8 10.500h5"/>', aide: "Clic pour agrandir, clic droit pour réduire. Partout : Ctrl + molette.",
    debut(p, e, v) { zoomer(S.D.z * (e.button === 2 || e.altKey ? 1 / 1.5 : 1.5), v.x, v.y); return null; } },
  baguette: { nom: "Baguette magique", touche: "W", ic: '<path d="M4 20 14 10M12.500 8.500l3 3M17 3v4M15 5h4M20 11v3M18.500 12.500h3M9 4v2.500M7.800 5.200h2.500"/>', aide: "Clic : sélectionne les couleurs proches. Ctrl : ajouter. Clic droit : retirer.", ...BAGUETTE },
  main: { nom: "Main", touche: "H", ic: '<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500v-6a1.500 1.500 0 0 1 3 0v6M13 10.500V6a1.500 1.500 0 0 1 3 0v6M16 9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1c-2.500 0-4-1.200-5-3l-3-5a1.500 1.500 0 0 1 2.600-1.500L7 13"/>', aide: "Glissez pour vous déplacer dans l'image. Raccourci : Espace.", ...clicSeul },
  seau: { nom: "Pot de peinture", touche: "F", ic: '<path d="m10.500 4.500 8 8-6.500 6.500a2 2 0 0 1-2.800 0L4 13.800A2 2 0 0 1 4 11zM8 2l3.500 3.500M3.600 12.500h14.900M20.500 15.500s1.500 2 1.500 3.200a1.500 1.500 0 0 1-3 0c0-1.200 1.500-3.200 1.500-3.200z"/>', aide: "Remplit la zone touchée. Clic gauche : couleur principale. Clic droit : secondaire.", ...SEAU },
  pinceau: { nom: "Pinceau", touche: "B", rond: true, ic: '<path d="M20 4 11 13M11 13l-2.500-.5C6 12.500 5 14.500 5 16.500c0 1.500-.8 2.500-2 3 4 1.200 8.500.2 8.500-3.500z"/>', aide: "Clic gauche : couleur principale. Clic droit : secondaire. Crochets [ ] : taille.", ...TRAIT("pinceau", "Pinceau") },
  gomme: { nom: "Gomme", touche: "E", rond: true, ic: '<path d="m8.500 20-5-5a1.500 1.500 0 0 1 0-2L13 3.500a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L11.500 20zM20 20H8.500M8.500 8l7.500 7.500"/>', aide: "Efface jusqu'à la transparence. Crochets [ ] : taille.", ...TRAIT("gomme", "Gomme", { efface: true }) },
  tampon: { nom: "Tampon", touche: "L", rond: true, ic: '<path d="M4 20h16M5 16.500h14V14a1.500 1.500 0 0 0-1.500-1.500H14c0-2 1.500-3 1.500-5.500a3.500 3.500 0 0 0-7 0c0 2.500 1.500 3.500 1.500 5.500H6.500A1.500 1.500 0 0 0 5 14z"/>', aide: "Clic droit ou Ctrl + clic : choisir l'endroit à copier. Puis peignez ailleurs.", ...TAMPON },
  crayon: { nom: "Crayon", touche: "P", rond: true, ic: '<path d="m4 20 1-4.500L16.500 4a2 2 0 0 1 3 0l.5.500a2 2 0 0 1 0 3L8.500 19z M14.500 6l3.500 3.500"/>', aide: "Dessine des pixels nets, sans adoucir les bords.", ...TRAIT("crayon", "Crayon", { pixels: true }) },
  degrade: { nom: "Dégradé", touche: "G", ic: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M8 5v14M12 5v14M16 8v.01M16 12v.01M16 16v.01"/>', aide: "Glissez du début à la fin, puis ajustez les deux points. Clic ailleurs ou Entrée : valider. Échap : annuler. Maj : angles réguliers.", ...DEGRADE },
  texte: { nom: "Texte", touche: "T", ic: '<path d="M5 7V4.500h14V7M12 4.500V20M9 20h6"/>', aide: "Cliquez, puis écrivez. Échap ou un clic ailleurs : valider. Contour : couleur secondaire.", curseur: "text", ...TEXTE },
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
  signaler("terminer");
  S.outil = o;
  for (const b of $("outils").querySelectorAll("button")) appuye(b, b.dataset.o === o);
  $("aide").textContent = OUTILS[o].aide;
  poserCurseur();
  montrerReglages();
  if (o === "texte") chargerPolices().then((v) => v && montrerReglages());
  rafraichir();
}
const poserCurseur = () => { dessus.style.cursor = !S.D ? "default" : S.geste?.main ? "grabbing" : S.espace ? "grab" : { main: "grab", zoom: "zoom-in" }[S.outil] ?? OUTILS[S.outil].curseur ?? (OUTILS[S.outil].rond ? "none" : "crosshair"); };
quand("document", poserCurseur);
for (const [o, d] of Object.entries(OUTILS)) {
  const b = el("button", { innerHTML: ic(d.ic), title: d.nom + (d.touche ? ` (${d.touche})` : ""), ariaLabel: d.nom, onclick: () => choisirOutil(o) });
  b.dataset.o = o;
  $("outils").append(b);
}

// [OUT-05]
quand("reglages", montrerReglages);
$("reglages").addEventListener("wheel", (e) => { if (e.deltaY && !e.ctrlKey) $("reglages").scrollLeft += e.deltaY; }, { passive: true });
function montrerReglages() {
  const o = OUTILS[S.outil], r = R[o.cle ?? S.outil] ?? {};
  $("reglages").replaceChildren(el("strong", { textContent: o.nom }), ...Object.keys(r).map((k) => {
    const [nom, a, b, u] = REGLAGES[k], changer = (v) => { r[k] = v; signaler("garder"); rafraichir(); };
    if (a === "bascule") { const x = el("button", { className: "bascule", innerHTML: ic(b), title: nom, ariaLabel: nom, onpointerdown: (e) => e.preventDefault(), onclick: () => { changer(!r[k]); appuye(x, r[k]); reprendre(); } }); appuye(x, r[k]); return x; }
    if (a === "police") return el("label", {}, nom, el("select", { id: "police", onchange: (e) => { changer(e.target.value); reprendre(); } }, ...polices().map((v) => el("option", { value: v, textContent: v, selected: r[k] === v }))));
    if (typeof a === "object") return el("label", {}, nom, el("select", { ariaLabel: nom || "Alignement", title: nom || "Alignement", onchange: (e) => { changer(e.target.value); reprendre(); } }, ...Object.entries(a).map(([v, t]) => el("option", { value: v, textContent: t, selected: r[k] === v }))));
    const large = b >= 1000, vers = (v) => (large ? Math.sqrt((v - a) / (b - a)) * 100 : v), de = (v) => (large ? Math.round(a + (b - a) * (v / 100) ** 2) : +v);
    const o = el("input", { type: "number", min: a, max: b, value: r[k], ariaLabel: nom + " en " + u, title: u });
    const i = el("input", { type: "range", min: large ? 0 : a, max: large ? 100 : b, step: large ? 0.5 : 1, value: vers(r[k]), ariaLabel: nom, oninput: (e) => { changer(de(+e.target.value)); o.value = r[k]; } });
    o.oninput = () => { if (o.value !== "") { changer(borne(Math.round(+o.value), a, b)); i.value = vers(r[k]); } };
    o.onblur = () => (o.value = r[k]);
    return el("label", {}, nom, i, o);
  }), ...(r.mode ? [el("button", { className: "contour", textContent: "Recadrer", title: "Recadrer selon la sélection (Ctrl+Maj+X)", onclick: () => S.D && !S.occupe && recadrer() })] : []));
}
export function grossir(sens) {
  const r = R[S.outil];
  if (!r?.taille) return;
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
quand("image", () => S.geste?.avance?.());
export function abandonner() {
  signaler("terminer");
  const g = S.geste;
  if (!g) return;
  S.geste = null;
  g.abandonne?.();
  poserCurseur();
  rafraichir();
}
function terminer() {
  const g = S.geste;
  if (!g) return;
  g.avance?.();
  S.geste = null;
  g.finit?.();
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
    for (const q of suite.length ? suite : [e]) OUTILS[S.outil].bouge(g, versImage(q), e, lieu(q));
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
export function flecher(dx, dy) {
  if (!S.D || S.geste || S.occupe) return;
  OUTILS[S.outil].fleche?.(dx, dy);
}
export function choisirParTouche(t) {
  const l = Object.keys(OUTILS).filter((o) => OUTILS[o].touche === t);
  choisirOutil(l[(l.indexOf(S.outil) + 1) % l.length]);
}
