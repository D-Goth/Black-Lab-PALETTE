import { S, appuye, boite, champ, dire, el, erreur } from "./noyau.js";
import { agir } from "./document.js";
import { cote, occuper, verifier } from "./fichiers.js";

const nombre = (value, max = cote()) => el("input", { type: "number", min: 1, max, value });
const lent = (f) => (S.D.l * S.D.h * S.D.calques.length > 4e6 ? occuper("Traitement de l'image…", () => agir(f)) : agir(f));

// [TAI-01]
export function recadrer() {
  const s = S.D.selection;
  if (!s) return dire("Faites d'abord une sélection.");
  lent((p) => p.recadrer(s.x, s.y, s.l, s.h, "Recadrer"));
}
export const tourner = (sens, nom) => () => lent((p) => p.tourner(sens, nom));
export const retournerCalque = (sens, nom) => () => lent((p) => p.retourner_calque(sens, nom));

function taille(l, h) {
  const a = Math.round(+l.value), b = Math.round(+h.value);
  if (!(a > 0 && b > 0)) throw new Error("Indiquez une largeur et une hauteur.");
  verifier(a, b);
  return [a, b];
}

// [TAI-02]
export async function redimensionner() {
  const D = S.D, l = nombre(D.l), h = nombre(D.h), lie = el("input", { type: "checkbox", checked: true }), pour = nombre(100, 6400);
  const m = el("select", {}, el("option", { value: "", textContent: "Lisse, pour les photos" }), el("option", { value: "net", textContent: "Pixels nets" }));
  const suivre = () => { pour.value = Math.round((l.value / D.l) * 100); };
  l.oninput = () => { if (lie.checked) h.value = Math.max(1, Math.round((l.value * D.h) / D.l)); suivre(); };
  h.oninput = () => { if (lie.checked) l.value = Math.max(1, Math.round((h.value * D.l) / D.h)); suivre(); };
  pour.oninput = () => { l.value = Math.max(1, Math.round((D.l * pour.value) / 100)); h.value = Math.max(1, Math.round((D.h * pour.value) / 100)); };
  lie.onchange = () => lie.checked && l.oninput();
  if (!(await boite("Redimensionner l'image", [champ("Largeur (px)", l), champ("Hauteur (px)", h), champ("Pourcentage", pour), champ("Garder les proportions", lie), champ("Méthode", m)], [["Annuler", 0], ["Redimensionner", 1, 1]]))) return;
  try {
    const [a, b] = taille(l, h);
    if (a !== D.l || b !== D.h) lent((p) => p.redimensionner(a, b, !!m.value, "Redimensionner"));
  } catch (e) { erreur(e); }
}

// [TAI-03]
const PLACES = ["En haut à gauche", "En haut", "En haut à droite", "À gauche", "Au centre", "À droite", "En bas à gauche", "En bas", "En bas à droite"];
export async function agrandirZone() {
  const D = S.D, l = nombre(D.l), h = nombre(D.h);
  let place = 4;
  const grille = el("div", { className: "ancres", role: "group", ariaLabel: "Position de l'image" });
  grille.append(...PLACES.map((nom, i) => { const b = el("button", { title: nom, ariaLabel: nom, onclick: () => { place = i; [...grille.children].forEach((x, k) => appuye(x, k === i)); } }); appuye(b, i === place); return b; }));
  if (!(await boite("Taille de la zone de dessin", [champ("Largeur (px)", l), champ("Hauteur (px)", h), el("div", { className: "rang" }, "Position de l'image", grille), el("p", { textContent: "L'image n'est pas étirée. La partie ajoutée est transparente." })], [["Annuler", 0], ["Appliquer", 1, 1]]))) return;
  try {
    const [a, b] = taille(l, h);
    if (a !== D.l || b !== D.h) lent((p) => p.recadrer(Math.floor(((D.l - a) * (place % 3)) / 2), Math.floor(((D.h - b) * Math.floor(place / 3)) / 2), a, b, "Taille de la zone de dessin"));
  } catch (e) { erreur(e); }
}
