import { $, O, S, dire, quand } from "./noyau.js";
import { couleurDe } from "./document.js";
import { poserSuivi, renoncer, suivre } from "./effets.js";
import { R } from "./outils.js";
import { rafraichir } from "./vue.js";

// [DEJ-01]
let G = null;
function lire() {
  const r = R.degrade, un = couleurDe(G.bouton), deux = couleurDe(2 - G.bouton), ordre = (a, b) => (G.bouton ? [b, a] : [a, b]);
  const couleurs = { deux: [un, deux], vide: [un, (un & 0xffffff00) >>> 0], estompe: ordre(255, 0) }[r.teintes];
  return { forme: r.forme, de: [G.de.x, G.de.y], a: [G.a.x, G.a.y], couleurs, mode: r.teintes === "estompe" ? "destination-out" : r.fusion };
}

// [DEJ-02]
function terminer() {
  if (!G || S.geste?.bout || S.occupe) return;
  poserSuivi("Dégradé");
  G = null;
}
async function valider() {
  if (!G) return;
  await poserSuivi("Dégradé", true);
  G = null;
}
function annuler() {
  G = null;
  renoncer();
}
quand("terminer", terminer);
quand("couleurs", () => G && rafraichir());
addEventListener("keydown", (e) => {
  if (!G || S.geste || S.occupe || $("boite").open || !["Escape", "Enter"].includes(e.key)) return;
  if (["deroulant", "palette", "apparence"].some((i) => !$(i).hidden) || e.target.closest?.("input:not([type=range]),select,textarea" + (e.key === "Enter" ? ",button" : ""))) return;
  e.preventDefault();
  e.stopPropagation();
  e.key === "Enter" ? valider() : annuler();
}, true);

// [DEJ-03]
const regulier = (o, p) => { const r = Math.hypot(p.x - o.x, p.y - o.y), a = (Math.round((Math.atan2(p.y - o.y, p.x - o.x) * 12) / Math.PI) * Math.PI) / 12; return { x: o.x + r * Math.cos(a), y: o.y + r * Math.sin(a) }; };
export const DEGRADE = {
  debut(p, e, v) {
    const D = S.D, loin = (q) => Math.hypot(D.x + q.x * D.z - v.x, D.y + q.y * D.z - v.y);
    if (!D.calques[D.actif].visible) { dire("Ce calque est masqué. Affichez-le pour le modifier."); return null; }
    const bout = G && e.button !== 1 && ["a", "de"].find((k) => loin(G[k]) < 14), avant = G && { ...G };
    return {
      bout: bout || "nouveau", depart: p, ecran: v, avant, bouton: e.button === 2 ? 2 : 0,
      abandonne() { if (!avant) { if (G) annuler(); } else { Object.assign(G, avant); rafraichir(); } },
      finit() { if (!this.bouge && this.bout === "nouveau") valider(); },
    };
  },
  bouge(g, p, e, v) {
    if (!g.bouge && Math.hypot(v.x - g.ecran.x, v.y - g.ecran.y) < 3) return;
    g.bouge = true;
    const q = { x: p.x, y: p.y };
    if (g.bout === "nouveau") {
      const neuf = !G;
      G = { de: g.depart, a: q, bouton: g.bouton };
      if (neuf) suivre(S.D, lire);
      g.bout = "a";
    }
    G[g.bout] = e.shiftKey ? regulier(G[g.bout === "a" ? "de" : "a"], q) : q;
  },
  // [DEJ-04]
  tracer(c) {
    if (!G) return;
    const D = S.D, [a, b] = [G.de, G.a].map((q) => [D.x + q.x * D.z, D.y + q.y * D.z]);
    for (const [l, t] of [[3.4, "#0009"], [1.6, "#fff"]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineWidth = l; c.strokeStyle = t; c.stroke(); }
    for (const [q, t] of [[a, O.accent], [b, "#fff"]]) { c.beginPath(); c.arc(...q, 7, 0, 7); c.fillStyle = t; c.fill(); c.lineWidth = 4; c.strokeStyle = "#0009"; c.stroke(); c.lineWidth = 2; c.strokeStyle = "#fff"; c.stroke(); }
  },
};
