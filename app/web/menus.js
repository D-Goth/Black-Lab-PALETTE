import { $, S, el, borne, dire } from "./noyau.js";
import { actions, annuler, proprietes, retablir } from "./calques.js";
import { echanger, noirBlanc } from "./couleurs.js";
import { enregistrer, enregistrerSous, fermer, nouvelle, ouvrir, activer } from "./fichiers.js";
import { F, NOMS, ancrees, basculerFen, basculerPanneaux, disposer, flottantes } from "./fenetres.js";
import { OUTILS, abandonner, choisirOutil, choisirParTouche, espacer, flecher, grossir } from "./outils.js";
import { basculerRegles, options } from "./options.js";
import { ajuster, zoomer } from "./vue.js";
import { deselectionner, effacer, inverser, remplir, toutSelectionner } from "./selection.js";
import { agrandirZone, recadrer, redimensionner, retournerCalque, tourner } from "./image.js";
import { coller, collerNouvelle, copier, copierTout, couper } from "./presse.js";
import { direct, niveauxAuto, regler, repeter } from "./effets.js";
import { pleinEcran, quitter } from "./principal.js";

const libre = 1;
let MENUS = {}, RACC = {}, menuOuvert = null;

// [MEN-01]
export function preparerMenus() {
  MENUS = {
    Fichier: [["Nouvelle image…", "Ctrl+N", nouvelle, libre], ["Ouvrir…", "Ctrl+O", ouvrir, libre], null, ["Enregistrer", "Ctrl+S", enregistrer], ["Enregistrer sous…", "Ctrl+Maj+S", enregistrerSous], null, ["Fermer l'image", "Ctrl+W", () => fermer()], ["Quitter", "Ctrl+Q", quitter, libre]],
    Édition: [["Annuler", "Ctrl+Z", annuler], ["Rétablir", "Ctrl+Y", retablir], null, ["Couper", "Ctrl+X", couper], ["Copier", "Ctrl+C", copier], ["Copier l'image fusionnée", "Ctrl+Maj+C", copierTout], ["Coller", "Ctrl+V", coller, libre], ["Coller dans une nouvelle image", "Ctrl+Maj+V", collerNouvelle, libre], null, ["Tout sélectionner", "Ctrl+A", toutSelectionner], ["Désélectionner", "Ctrl+D", deselectionner], ["Inverser la sélection", "Ctrl+I", inverser], ["Effacer la sélection", "Suppr", effacer], ["Remplir la sélection", "Retour arrière", remplir]],
    Affichage: [["Agrandir", "Ctrl++", () => zoomer(S.D.z * 1.25)], ["Réduire", "Ctrl+-", () => zoomer(S.D.z / 1.25)], ["Ajuster à la fenêtre", "Ctrl+0", ajuster], ["Taille réelle", "Ctrl+1", () => zoomer(1)], ["Règles", "", basculerRegles, libre], null, ["Plein écran", "F11", pleinEcran, libre]],
    Image: [["Recadrer selon la sélection", "Ctrl+Maj+X", recadrer], ["Redimensionner…", "Ctrl+R", redimensionner], ["Taille de la zone de dessin…", "Ctrl+Maj+R", agrandirZone], null, ["Pivoter à droite", "Ctrl+H", tourner("droite", "Pivoter à droite")], ["Pivoter à gauche", "Ctrl+G", tourner("gauche", "Pivoter à gauche")], ["Pivoter de 180°", "Ctrl+J", tourner("demi", "Pivoter de 180°")], ["Retourner horizontalement", "", tourner("horizontal", "Retourner horizontalement")], ["Retourner verticalement", "", tourner("vertical", "Retourner verticalement")], null, ["Aplatir l'image", "Ctrl+Maj+F", actions.aplatir]],
    Calques: [["Ajouter un calque", "Ctrl+Maj+N", actions.ajouter], ["Dupliquer le calque", "Ctrl+Maj+D", actions.dupliquer], ["Fusionner vers le bas", "Ctrl+E", actions.fusionner], ["Supprimer le calque", "", actions.supprimer], ["Opacité et fusion du calque", "F4", () => proprietes()], null, ["Monter le calque", "", actions.monter], ["Descendre le calque", "", actions.descendre], null, ["Retourner le calque horizontalement", "", retournerCalque("horizontal", "Retourner le calque")], ["Retourner le calque verticalement", "", retournerCalque("vertical", "Retourner le calque")]],
    Ajustements: [["Niveaux automatiques", "Ctrl+Maj+L", niveauxAuto], null, ["Luminosité et contraste…", "Ctrl+Maj+T", regler("lumiere")], ["Teinte et saturation…", "Ctrl+Maj+U", regler("teinte")], ["Température et nuance…", "", regler("balance")], ["Niveaux…", "Ctrl+L", regler("niveaux")], ["Courbes…", "Ctrl+Maj+M", regler("courbes")], null, ["Noir et blanc", "Ctrl+Maj+G", direct("gris")], ["Sépia", "Ctrl+Maj+E", direct("sepia")], ["Inverser les couleurs", "Ctrl+Maj+I", direct("inverser")], ["Postériser…", "Ctrl+Maj+P", regler("posteriser")]],
    Effets: [["Refaire le dernier effet", "Ctrl+F", repeter], null, ["Flou gaussien…", "", regler("gaussien")], ["Flou de mouvement…", "", regler("mouvement")], ["Pixeliser…", "", regler("pixels")], ["Netteté…", "", regler("nettete")]],
    Fenêtres: [...Object.entries(NOMS).map(([k, n]) => [n, "", () => basculerFen(k), libre, k]), null, ["Tout laisser flotter", "", () => disposer(flottantes()), libre], ["Tout ancrer sur les côtés", "", () => disposer(ancrees()), libre], ["Afficher ou masquer tout", "Tab", basculerPanneaux, libre]],
  };
  for (const x of Object.values(MENUS).flat()) if (x?.[1]) RACC[x[1].toLowerCase()] = x;
  for (const d of Object.values(OUTILS)) if (d.touche) RACC[d.touche.toLowerCase()] = [d.nom, "", () => choisirParTouche(d.touche), libre];
  Object.assign(RACC, { "ctrl+p": ["", "", commandes, libre], "ctrl+,": ["", "", options, libre], x: ["", "", echanger, libre], d: ["", "", noirBlanc, libre], "ctrl+maj+z": ["", "", retablir], "ctrl+=": RACC["ctrl++"] });
  for (const nom of Object.keys(MENUS)) {
    const b = el("button", { textContent: nom, role: "menuitem" });
    b.setAttribute("aria-haspopup", "menu");
    b.onclick = () => (menuOuvert === nom ? fermerVolets() : derouler(nom, b));
    b.onpointerenter = (e) => e.pointerType === "mouse" && menuOuvert && menuOuvert !== nom && derouler(nom, b);
    $("menus").append(b);
  }
}
function agir([, , f, l]) {
  fermerVolets();
  if (S.occupe) return;
  if (!l && !S.D) return dire("Ouvrez d'abord une image.");
  f();
}

// [MEN-02]
function derouler(nom, b) {
  fermerVolets();
  menuOuvert = nom;
  b.setAttribute("aria-expanded", true);
  const m = $("deroulant"), r = b.getBoundingClientRect();
  m.replaceChildren(...MENUS[nom].map((x) => (x ? el("button", { role: "menuitem", onclick: () => agir(x) }, x[0], el("small", { textContent: x[4] ? (F[x[4]].ferme ? "" : "✓") : x[1] })) : el("hr"))));
  m.hidden = false;
  m.style.left = Math.max(10, Math.min(r.left, innerWidth - m.offsetWidth - 10)) + "px";
  m.style.top = r.bottom + 10 + "px";
}
$("deroulant").onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...$("deroulant").querySelectorAll("button")]; l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); };
$("menus").onkeydown = (e) => { if (e.key === "ArrowDown") { e.preventDefault(); if (!menuOuvert) e.target.click(); $("deroulant").querySelector("button").focus(); } const v = { ArrowRight: "nextElementSibling", ArrowLeft: "previousElementSibling" }[e.key]; if (v) e.target[v]?.focus(); };
export function fermerVolets() {
  menuOuvert = null;
  for (const b of $("menus").children) b.setAttribute("aria-expanded", false);
  for (const i of ["deroulant", "palette", "apparence"]) $(i).hidden = true;
}
addEventListener("pointerdown", (e) => { if (!e.target.closest(".volet,#menus,#bpalette,#boptions,#dessus")) fermerVolets(); });

// [PAL-01]
let choix = 0, trouves = [];
const sansAccent = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function chercher() {
  const q = sansAccent($("pq").value).split(/\s+/);
  const tous = [...Object.entries(OUTILS).map(([o, d]) => [d.nom, d.touche ?? "", () => choisirOutil(o), libre, "Outil"]), ...Object.entries(MENUS).flatMap(([m, l]) => l.filter(Boolean).map((x) => [x[0], x[1], x[2], x[3], m])), ...S.docs.map((d) => [d.nom, "", () => activer(d), libre, "Image ouverte"])];
  trouves = tous.filter((x) => q.every((m) => sansAccent(x[0] + " " + x[4]).includes(m)));
  choix = borne(choix, 0, Math.max(0, trouves.length - 1));
  $("liste").replaceChildren(...(trouves.length ? trouves.map((x, i) => el("button", { className: i === choix ? "on" : "", onclick: () => agir(x) }, x[0], el("small", { textContent: [x[4], x[1]].filter(Boolean).join(" · ") }))) : [el("p", { textContent: "Aucune commande ne correspond." })]));
  $("liste").querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
function commandes() { fermerVolets(); $("palette").hidden = false; $("pq").value = ""; choix = 0; chercher(); $("pq").focus(); }
$("bpalette").onclick = commandes;
$("pq").oninput = () => { choix = 0; chercher(); };
$("pq").onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); choix += d; chercher(); } if (e.key === "Enter" && trouves[choix]) { e.preventDefault(); agir(trouves[choix]); } };

// [CLA-02]
const RESERVEES = /^(f3|f5|f7|(ctrl|meta)\+(shift\+)?[rfghjup])$/i;
addEventListener("keydown", (e) => { if (RESERVEES.test((e.ctrlKey ? "ctrl+" : e.metaKey ? "meta+" : "") + (e.shiftKey ? "shift+" : "") + e.key)) e.preventDefault(); }, true);

// [CLA-01]
const TOUCHES = { delete: "suppr", backspace: "retour arrière" };
const FLECHES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener("keydown", (e) => {
  if ($("boite").open) return;
  if (e.key === "Escape") { if (!$("palette").hidden || !$("apparence").hidden || menuOuvert) return fermerVolets(); return S.geste ? abandonner() : e.target.matches?.("input") || S.occupe ? undefined : deselectionner(); }
  const cible = e.target, saisie = cible.matches?.("input:not([type=range],[type=checkbox]),textarea,select"), ctrl = e.ctrlKey || e.metaKey;
  if (saisie && !(ctrl && /^[psonwq]$/i.test(e.key))) return;
  if (e.key === " " && !cible.closest?.("button,[type=checkbox]")) { e.preventDefault(); return espacer(true); }
  if (!ctrl && (e.key === "[" || e.key === "]")) return grossir(e.key === "]" ? 1 : -1);
  if (FLECHES[e.key]) { if (cible.closest?.("input,select,[role=slider],[role=menu],[role=menubar]")) return; e.preventDefault(); const k = e.shiftKey || ctrl ? 10 : 1; return flecher(...FLECHES[e.key].map((v) => v * k)); }
  if (e.key === "Tab" && cible !== document.body) return;
  const t = (ctrl ? "ctrl+" : "") + (e.shiftKey && ctrl && /^[a-z]$/i.test(e.key) ? "maj+" : "") + (TOUCHES[e.key.toLowerCase()] ?? e.key.toLowerCase());
  if (!RACC[t] || (e.altKey && !e.getModifierState("AltGraph"))) return;
  e.preventDefault();
  if (e.repeat && !["ctrl+z", "ctrl+y", "ctrl+maj+z", "ctrl++", "ctrl+-", "ctrl+="].includes(t)) return;
  agir(RACC[t]);
});
addEventListener("keyup", (e) => { if (e.key === " ") espacer(false); });
addEventListener("blur", () => espacer(false));
