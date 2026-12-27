import { $, S, O, ic, el, appuye, borne, etroit, signaler } from "./noyau.js";
import { REGLE, ajuster, regles } from "./vue.js";

const scene = $("scene");

// [FEN-04]
export const NOMS = { outils: "Outils", historique: "Historique", calques: "Calques", couleurs: "Couleurs" };
const ICONES = { outils: '<path d="m14 6 4-3 3 3-3 4M16 8 5 19.500a1.800 1.800 0 0 1-2.500-2.500L14 6"/>', historique: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>', calques: '<path d="m12 3.500 9 5-9 5-9-5zM3.500 13l8.500 4.700 8.500-4.700"/>', couleurs: '<circle cx="12" cy="12" r="8.500"/><path d="M12 12V3.500M12 12l7.400 4.200M12 12l-7.400 4.200"/>' };
export const basculerPanneaux = () => { $("app").classList.toggle("seul"); if (S.D?.ajuste) ajuster(); };
$("bpanneaux").onclick = basculerPanneaux;

// [FEN-01]
const FEN = { outils: "poutils", couleurs: "pcouleurs", calques: "pcalques", historique: "phist" };
const FLOTTANT = (() => {
  const bas = innerHeight - 62, haut = 184, court = innerHeight < 930, bref = innerWidth < 1320;
  return { outils: { bord: "g", x: 38, y: haut }, couleurs: { bord: "g", x: court ? 126 : 38, y: -62, plus: !bref }, historique: { bord: "d", x: 22, y: haut, l: 232, h: court ? 140 : 180 }, calques: { bord: "d", x: 22, y: -62, l: 232, h: Math.max(190, bas - haut - (court ? 140 : 180) - 10) } };
})();
const ANCRE = { outils: { ancre: "gauche", rang: 0 }, couleurs: { ancre: "droite", rang: 0 }, calques: { ancre: "droite", rang: 1 }, historique: { ancre: "droite", rang: 2 } };
export const flottantes = () => structuredClone(FLOTTANT);
export const ancrees = () => structuredClone(ANCRE);
for (const [k, n] of Object.entries(NOMS)) $("bfens").append(el("button", { id: "b" + FEN[k], innerHTML: ic(ICONES[k]), title: n, ariaLabel: "Fenêtre " + n, onclick: () => basculerFen(k) }));
export let F = flottantes();
const garderFen = () => { O.fenetres = F; signaler("garder"); };
export function relireFenetres() {
  for (const k of Object.keys(FEN)) if (O.fenetres?.[k] && typeof O.fenetres[k] === "object") F[k] = O.fenetres[k];
}
function situer(k) {
  const p = $(FEN[k]), f = F[k], l = p.offsetWidth, h = p.offsetHeight;
  const x = borne(f.bord === "d" ? innerWidth - l - f.x : f.x, 6, Math.max(6, innerWidth - l - 6)), y = borne(f.y < 0 ? innerHeight - h + f.y : f.y, 6, Math.max(6, innerHeight - Math.min(h, 60) - 6));
  p.style.left = x + "px";
  p.style.top = y + "px";
}
// [FEN-02]
export function placerFenetres() {
  const petit = etroit.matches;
  for (const [k, i] of Object.entries(FEN).sort((a, b) => (F[a[0]].rang ?? 0) - (F[b[0]].rang ?? 0))) {
    const p = $(i), f = petit ? ANCRE[k] : F[k];
    p.hidden = !petit && !!F[k].ferme;
    if (k === "couleurs") { p.classList.toggle("plus", !!f.plus); $("cplus").textContent = f.plus ? "<< Moins" : "Plus >>"; $("cplus").setAttribute("aria-expanded", !!f.plus); }
    appuye($("b" + FEN[k]), !F[k].ferme);
    p.classList.toggle("replie", !petit && !!F[k].replie);
    p.querySelector(".plier").setAttribute("aria-expanded", !p.classList.contains("replie"));
    const ou = f.ancre ? $(f.ancre) : $("flottants");
    ou.append(p);
    if (f.ancre) p.style.cssText = "";
    else { if (f.l) { p.style.width = f.l + "px"; p.style.height = f.h + "px"; } situer(k); }
  }
  for (const q of ["gauche", "droite"]) $(q).classList.toggle("mince", [...$(q).children].filter((p) => !p.hidden).every((p) => p.id === "poutils"));
}
export const disposer = (f) => { F = f; $("app").classList.remove("seul"); placerFenetres(); garderFen(); if (S.D) ajuster(); };
export function marges() {
  const s = scene.getBoundingClientRect(), m = [0, 0];
  if (etroit.matches || $("app").classList.contains("seul")) return m;
  const libreH = s.width, avecC = libreH > 1300 || !F.couleurs.plus;
  for (const p of $("flottants").children) {
    if (p.hidden || (p.id === "pcouleurs" && !avecC)) continue;
    const r = p.getBoundingClientRect();
    if (r.left - s.left < (p.id === "pcouleurs" ? 130 : 60)) m[0] = Math.max(m[0], r.right - s.left);
    else if (s.right - r.right < 60) m[1] = Math.max(m[1], s.right - r.left);
  }
  if (regles()) m[0] = Math.max(m[0], REGLE);
  return s.width - m[0] - m[1] < 320 ? [0, 0] : m;
}
// [FEN-03]
function glisserFenetre(k) {
  const p = $(FEN[k]), t = p.querySelector("h2");
  let g = null;
  t.onpointerdown = (e) => {
    if (e.target.closest("button") || etroit.matches || e.button) return;
    const r = p.getBoundingClientRect();
    g = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, bouge: false };
    t.setPointerCapture(e.pointerId);
  };
  t.onpointermove = (e) => {
    if (!g) return;
    if (!g.bouge) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
      g.bouge = true;
      if (F[k].ancre) { F[k] = { x: 0, y: 0, bord: "g", replie: F[k].replie, plus: F[k].plus }; placerFenetres(); t.setPointerCapture(e.pointerId); }
      p.classList.add("tire");
      $("flottants").append(p);
      t.setPointerCapture(e.pointerId);
    }
    p.style.left = borne(e.clientX - g.dx, 6 - p.offsetWidth / 2, innerWidth - p.offsetWidth / 2) + "px";
    p.style.top = borne(e.clientY - g.dy, 6, innerHeight - 40) + "px";
    g.quai = e.clientX < 34 ? "gauche" : e.clientX > innerWidth - 34 ? "droite" : null;
    const z = $("repere");
    z.hidden = !g.quai;
    if (g.quai) {
      const q = $(g.quai).getBoundingClientRect(), a = $("corps").getBoundingClientRect(), l = q.width || p.offsetWidth;
      z.style.cssText = `top:${a.top}px;height:${a.height}px;width:${l}px;${g.quai === "gauche" ? "left" : "right"}:10px`;
    }
  };
  t.onpointerup = t.onpointercancel = (e) => {
    if (!g) return;
    const { bouge, quai } = g;
    g = null;
    $("repere").hidden = true;
    p.classList.remove("tire");
    if (!bouge) return;
    const r = p.getBoundingClientRect(), { l, h, replie, plus } = F[k];
    if (quai) {
      const autres = Object.keys(F).filter((a) => a !== k && F[a].ancre === quai && !F[a].ferme).sort((a, b) => F[a].rang - F[b].rang);
      const n = autres.findIndex((a) => { const b = $(FEN[a]).getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
      autres.splice(n < 0 ? autres.length : n, 0, k);
      F[k] = { ...F[k], ancre: quai, replie, plus: false };
      autres.forEach((a, i) => (F[a].rang = i));
    } else {
      const droite = r.left + r.width / 2 > innerWidth / 2;
      F[k] = { bord: droite ? "d" : "g", x: Math.round(droite ? innerWidth - r.right : r.left), y: Math.round(r.top + r.height / 2 > innerHeight / 2 ? r.bottom - innerHeight : r.top), l, h, replie, plus };
      if (F[k].y === 0) F[k].y = -1;
    }
    placerFenetres(); garderFen();
  };
  t.ondblclick = (e) => { if (!e.target.closest("button") && k !== "outils") plier(); };
  const plier = () => { F[k].replie = !F[k].replie; placerFenetres(); garderFen(); };
  p.querySelector(".plier").onclick = plier;
  p.querySelector(".clore").onclick = () => { if (etroit.matches) return basculerPanneaux(); F[k].ferme = true; placerFenetres(); garderFen(); };
  p.addEventListener("pointerup", (e) => {
    if (F[k].ancre || F[k].replie || etroit.matches || !p.style.height && !p.style.width) return;
    if (e.target === p && (p.offsetWidth !== F[k].l || p.offsetHeight !== F[k].h)) { const r = p.getBoundingClientRect(); Object.assign(F[k], { l: p.offsetWidth, h: p.offsetHeight, x: Math.round(F[k].bord === "d" ? innerWidth - r.right : r.left), y: Math.round(r.top) }); garderFen(); }
  });
}
$("cplus").onclick = () => { const f = etroit.matches ? ANCRE.couleurs : F.couleurs; f.plus = !f.plus; placerFenetres(); garderFen(); if (S.D?.ajuste) ajuster(); };
Object.keys(FEN).forEach(glisserFenetre);
export const basculerFen = (k) => { $("app").classList.remove("seul"); F[k].ferme = !F[k].ferme; placerFenetres(); garderFen(); };
addEventListener("resize", placerFenetres);

