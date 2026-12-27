import { S, dire } from "./noyau.js";
import { R, peindre, suivreTrait } from "./outils.js";
import { rafraichir } from "./vue.js";

// [TAM-01]
export const TAMPON = {
  taille: () => R.tampon.taille,
  debut(p, e) {
    const D = S.D, r = R.tampon;
    if (e.button === 2 || e.ctrlKey || e.metaKey) {
      if (p.x < 0 || p.y < 0 || p.x >= D.l || p.y >= D.h) dire("Choisissez un endroit dans l'image.");
      else Object.assign(D, { modele: { x: p.x, y: p.y }, ecart: null });
      rafraichir();
      return null;
    }
    if (!D.modele) { dire("Choisissez d'abord l'endroit à copier : clic droit ou Ctrl + clic."); return null; }
    if (r.suivi === "fixe" || !D.ecart) D.ecart = { x: Math.round(p.x - D.modele.x), y: Math.round(p.y - D.modele.y) };
    D.page.cloner(r.taille, r.durete / 100, 0.1, Math.round(r.opacite * 2.55), D.ecart.x, D.ecart.y, r.source === "image", p.x, p.y, p.pression);
    return peindre("Tampon");
  },
  bouge: suivreTrait,
  // [TAM-02]
  tracer(c) {
    const D = S.D, p = S.curseur;
    if (!D.modele) return;
    const suit = p && D.ecart && (S.geste?.points || R.tampon.suivi === "suit"), q = suit ? { x: p.x - D.ecart.x, y: p.y - D.ecart.y } : D.modele;
    const x = D.x + q.x * D.z, y = D.y + q.y * D.z, r = Math.max(4, (R.tampon.taille / 2) * D.z);
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.lineWidth = 2.6; c.strokeStyle = "#0009"; c.stroke();
    c.setLineDash([4, 4]);
    c.lineWidth = 1.2; c.strokeStyle = "#fff"; c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.moveTo(x - 6, y); c.lineTo(x + 6, y); c.moveTo(x, y - 6); c.lineTo(x, y + 6);
    c.lineWidth = 2.6; c.strokeStyle = "#0009"; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = "#fff"; c.stroke();
  },
};
