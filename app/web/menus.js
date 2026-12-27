import { $, S, el, borne, dire } from "./noyau.js";
import { actions, annuler, proprietes, retablir } from "./calques.js";
import { echanger, noirBlanc } from "./couleurs.js";
import { enregistrer, enregistrerSous, fermer, nouvelle, ouvrir, activer } from "./fichiers.js";
import { F, NOMS, ancrees, basculerFen, basculerPanneaux, disposer, flottantes } from "./fenetres.js";
import { OUTILS, abandonner, choisirOutil, espacer, grossir } from "./outils.js";
import { basculerRegles, options } from "./options.js";
import { ajuster, zoomer } from "./vue.js";
import { pleinEcran, quitter } from "./principal.js";

const libre = 1;
let MENUS = {}, RACC = {}, menuOuvert = null;

// [MEN-01]
export function preparerMenus() {
  MENUS = {
    Fichier: [["Nouvelle image…", "Ctrl+N", nouvelle, libre], ["Ouvrir…", "Ctrl+O", ouvrir, libre], null, ["Enregistrer", "Ctrl+S", enregistrer], ["Enregistrer sous…", "Ctrl+Maj+S", enregistrerSous], null, ["Fermer l'image", "Ctrl+W", () => fermer()], ["Quitter", "Ctrl+Q", quitter, libre]],
    Édition: [["Annuler", "Ctrl+Z", annuler], ["Rétablir", "Ctrl+Y", retablir]],
    Affichage: [["Agrandir", "Ctrl++", () => zoomer(S.D.z * 1.25)], ["Réduire", "Ctrl+-", () => zoomer(S.D.z / 1.25)], ["Ajuster à la fenêtre", "Ctrl+0", ajuster], ["Taille réelle", "Ctrl+1", () => zoomer(1)], ["Règles", "", basculerRegles, libre], null, ["Plein écran", "F11", pleinEcran, libre]],
    Calques: [["Ajouter un calque", "Ctrl+Maj+N", actions.ajouter], ["Dupliquer le calque", "Ctrl+Maj+D", actions.dupliquer], ["Fusionner vers le bas", "Ctrl+E", actions.fusionner], ["Supprimer le calque", "", actions.supprimer], ["Opacité et fusion du calque", "F4", () => proprietes()], null, ["Monter le calque", "", actions.monter], ["Descendre le calque", "", actions.descendre], null, ["Aplatir l'image", "", actions.aplatir]],
    Fenêtres: [...Object.entries(NOMS).map(([k, n]) => [n, "", () => basculerFen(k), libre, k]), null, ["Tout laisser flotter", "", () => disposer(flottantes()), libre], ["Tout ancrer sur les côtés", "", () => disposer(ancrees()), libre], ["Afficher ou masquer tout", "Tab", basculerPanneaux, libre]],
  };
  for (const x of Object.values(MENUS).flat()) if (x?.[1]) RACC[x[1].toLowerCase()] = x;
  for (const [o, d] of Object.entries(OUTILS)) if (d.touche) RACC[d.touche.toLowerCase()] = [d.nom, "", () => choisirOutil(o), libre];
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

// [CLA-01]
addEventListener("keydown", (e) => {
  if ($("boite").open) return;
  if (e.key === "Escape") { if (!$("palette").hidden || !$("apparence").hidden || menuOuvert) return fermerVolets(); return abandonner(); }
  const cible = e.target, saisie = cible.matches?.("input:not([type=range],[type=checkbox]),textarea,select"), ctrl = e.ctrlKey || e.metaKey;
  if (saisie && !(ctrl && /^[psonwq]$/i.test(e.key))) return;
  if (e.key === " " && !cible.closest?.("button,[type=checkbox]")) { e.preventDefault(); return espacer(true); }
  if (!ctrl && (e.key === "[" || e.key === "]")) return grossir(e.key === "]" ? 1 : -1);
  if (e.key === "Tab" && cible !== document.body) return;
  const t = (ctrl ? "ctrl+" : "") + (e.shiftKey && ctrl && /^[a-z]$/i.test(e.key) ? "maj+" : "") + e.key.toLowerCase();
  if (!RACC[t] || (e.altKey && !e.getModifierState("AltGraph"))) return;
  e.preventDefault();
  if (e.repeat && !["ctrl+z", "ctrl+y", "ctrl+maj+z", "ctrl++", "ctrl+-", "ctrl+="].includes(t)) return;
  agir(RACC[t]);
});
addEventListener("keyup", (e) => { if (e.key === " ") espacer(false); });
addEventListener("blur", () => espacer(false));
