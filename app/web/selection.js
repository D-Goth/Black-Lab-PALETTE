import { $, S, O, borne, quand } from "./noyau.js";
import { agir, couleurDe } from "./document.js";
import { R } from "./outils.js";

export const COMBINER = { remplacer: "Remplacer", ajouter: "Ajouter", retirer: "Retirer", croiser: "Croiser" };
export const ETENDUE = { voisine: "Zone touchée", partout: "Toute l'image" };
export const SOURCE = { calque: "Calque actif", image: "Image entière" };

// [ZSE-01]
const combinaison = (e, cle) => (e.button === 2 || e.altKey ? "retirer" : e.ctrlKey || e.metaKey ? "ajouter" : R[cle].mode);
export const rectangle = (a, b) => {
  const x = Math.round(Math.min(a.x, b.x)), y = Math.round(Math.min(a.y, b.y));
  return [x, y, Math.max(1, Math.round(Math.max(a.x, b.x)) - x), Math.max(1, Math.round(Math.max(a.y, b.y)) - y)];
};
const carre = (a, b) => { const c = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y)); return { x: a.x + c * (b.x < a.x ? -1 : 1), y: a.y + c * (b.y < a.y ? -1 : 1) }; };
const FORMES = {
  rectangle: (x, y, l, h) => [x, y, x + l, y, x + l, y + h, x, y + h],
  ellipse: (x, y, l, h) => { const n = borne(Math.round((l + h) / 2), 64, 720); return Array.from({ length: n }, (_, i) => { const a = (i * 2 * Math.PI) / n; return [x + (l / 2) * (1 + Math.cos(a)), y + (h / 2) * (1 + Math.sin(a))]; }).flat(); },
};

// [ZSE-02]
export const TRACE = (forme, nom) => ({
  debut(p, e, v) {
    const mode = combinaison(e, "selection");
    return {
      depart: p, ecran: v, contour: null, libre: [p.x, p.y],
      finit() {
        if (this.contour) agir((q) => q.selectionner(new Float32Array(this.contour), mode, nom));
        else if (mode === "remplacer") deselectionner();
      },
    };
  },
  bouge(g, p, e, v) {
    if (!g.contour && Math.hypot(v.x - g.ecran.x, v.y - g.ecran.y) < 3) return;
    if (forme) {
      const c = rectangle(g.depart, e.shiftKey ? carre(g.depart, p) : p);
      g.contour = FORMES[forme](...c);
      g.taille = [c[2], c[3]];
    } else {
      g.libre.push(p.x, p.y);
      g.contour = g.libre;
    }
  },
});

// [ZSE-03]
export const TIRE = (pixels, nom) => ({
  debut(p, e) {
    S.D.page.saisir(pixels, pixels && (e.ctrlKey || e.metaKey));
    return {
      depart: p, dx: 0, dy: 0,
      avance() { S.D.page.tirer(this.dx, this.dy); },
      abandonne() { S.D.page.abandonner(); },
      finit() { agir((q) => q.lacher(nom, false)); },
    };
  },
  bouge(g, p, e) {
    g.dx = Math.round(p.x - g.depart.x);
    g.dy = Math.round(p.y - g.depart.y);
    if (e.shiftKey) Math.abs(g.dx) > Math.abs(g.dy) ? (g.dy = 0) : (g.dx = 0);
  },
  fleche: (dx, dy) => agir((q) => { q.saisir(pixels, false); q.tirer(dx, dy); q.lacher(nom, true); }),
});

// [ZSE-04]
const dedans = (p) => p.x >= 0 && p.y >= 0 && p.x < S.D.l && p.y < S.D.h;
const recherche = (p, r) => [Math.floor(p.x), Math.floor(p.y), Math.round(r.tolerance * 2.55), r.etendue === "voisine", r.source === "image"];
export const BAGUETTE = {
  debut(p, e) {
    const mode = combinaison(e, "baguette");
    if (dedans(p)) agir((q) => q.baguette(...recherche(p, R.baguette), mode, "Baguette magique"));
    return null;
  },
};
export const SEAU = {
  debut(p, e) {
    if (dedans(p)) agir((q) => q.remplir(...recherche(p, R.seau), couleurDe(e.button), R.seau.fusion, "Remplissage"));
    return null;
  },
};

// [ZSE-05]
export const toutSelectionner = () => agir((p) => p.tout_selectionner("Tout sélectionner"));
export const deselectionner = () => S.D?.selection && agir((p) => p.deselectionner("Désélectionner"));
export const inverser = () => agir((p) => p.inverser("Inverser la sélection"));
export const effacer = () => agir((p) => p.effacer(S.D.selection ? "Effacer la sélection" : "Effacer le calque"));
export const remplir = () => agir((p) => p.remplir_selection(couleurDe(0), S.D.selection ? "Remplir la sélection" : "Remplir le calque"));

// [ZSE-06]
export function tracerContour(c, dpr) {
  const g = S.geste, D = S.D;
  if (!g?.contour) return;
  c.beginPath();
  for (let i = 0; i < g.contour.length; i += 2) c.lineTo(D.x + g.contour[i] * D.z, D.y + g.contour[i + 1] * D.z);
  c.closePath();
  c.fillStyle = O.accent; c.globalAlpha = 0.14; c.fill(); c.globalAlpha = 1;
  c.lineWidth = Math.max(1, 1 / dpr); c.strokeStyle = "#000"; c.stroke();
  c.setLineDash([4, 4]); c.strokeStyle = "#fff"; c.stroke(); c.setLineDash([]);
}
quand("image", () => {
  const s = S.geste?.taille ?? (S.D?.selection && [S.D.selection.l, S.D.selection.h]), t = s ? `Sélection : ${s[0]} × ${s[1]}` : "";
  if ($("zsel").textContent !== t) $("zsel").textContent = t;
});
