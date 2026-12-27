import { $, MODES, S, ic, el, appuye, quand, signaler } from "./noyau.js";
import { agir, lireVue, vignette } from "./document.js";
import { abandonner } from "./outils.js";
import { rafraichir } from "./vue.js";

const OEIL = '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', FERME = '<path d="M3 10s3 5 9 5 9-5 9-5M5.500 13.500 4 16M12 15v3M18.500 13.500 20 16"/>';

// [CAQ-01]
const nomLibre = () => { let n = S.D.calques.length + 1; while (S.D.calques.some((k) => k.nom === `Calque ${n}`)) n++; return `Calque ${n}`; };
export const actions = {
  ajouter: () => agir((p) => p.ajouter(nomLibre(), "Ajouter un calque")),
  dupliquer: () => agir((p) => p.dupliquer(S.D.calques[S.D.actif].nom + " (copie)", "Dupliquer le calque")),
  supprimer: () => agir((p) => p.supprimer("Supprimer le calque")),
  fusionner: () => agir((p) => p.fusionner("Fusionner vers le bas")),
  aplatir: () => agir((p) => p.aplatir("Fond", "Aplatir l'image")),
  bouger: (de, vers) => { if (vers >= 0 && vers < S.D.calques.length && de !== vers) agir((p) => p.deplacer(de, vers, "Déplacer dans la pile")); },
  monter: () => actions.bouger(S.D.actif, S.D.actif + 1),
  descendre: () => actions.bouger(S.D.actif, S.D.actif - 1),
};

// [CAQ-02]
function montrerCalques() {
  const D = S.D, l = $("calques");
  l.replaceChildren(...(D?.calques ?? []).map((k, i) => {
    const nom = el("span", { textContent: k.nom, title: k.nom }), v = vignette(D, i, 92, 64);
    const r = el("div", { className: `calque${i === D.actif ? " on" : ""}${k.visible ? "" : " cache"}` }, v, nom);
    r.dataset.i = i;
    if (k.opacite < 255) r.append(el("small", { textContent: Math.round(k.opacite / 2.55) + " %" }));
    const titre = k.visible ? "Masquer" : "Afficher";
    r.append(el("button", { innerHTML: ic(k.visible ? OEIL : FERME), title: titre, ariaLabel: `${titre} ${k.nom}`, onclick: () => agir((p) => p.montrer(i, !k.visible, titre + " un calque")) }));
    nom.ondblclick = () => renommer(r, nom, i, k.nom);
    saisir(r, i);
    return r;
  }).reverse());
  l.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  $("ktete").inert = !D;
  if (D) reglerTete();
}
function renommer(r, nom, i, ancien) {
  const s = el("input", { type: "text", value: ancien, maxLength: 60, ariaLabel: "Nom du calque" });
  s.onblur = () => { const v = s.value.trim(); v && v !== ancien ? agir((p) => p.renommer(i, v, "Renommer le calque")) : montrerCalques(); };
  s.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape") s.value = ancien; if (e.key === "Enter" || e.key === "Escape") s.blur(); };
  nom.replaceWith(s);
  s.select();
}

// [CAQ-03]
function saisir(r, i) {
  let g = null;
  const rangs = () => [...$("calques").children];
  const viser = (y) => rangs().find((x) => { const b = x.getBoundingClientRect(); return y < b.bottom; }) ?? rangs().at(-1);
  r.onpointerdown = (e) => { if (!e.button && !e.target.closest("button,input")) { g = { y: e.clientY }; } };
  r.onpointermove = (e) => {
    if (!g || !(e.buttons & 1)) return;
    if (!g.bouge) {
      if (Math.abs(e.clientY - g.y) < 6) return;
      g.bouge = true;
      r.setPointerCapture(e.pointerId);
      r.classList.add("tire");
    }
    rangs().forEach((x) => x.classList.remove("vise", "sous"));
    const v = viser(e.clientY);
    if (v !== r) v.classList.add("vise", ...(+v.dataset.i < i ? ["sous"] : []));
  };
  r.onpointerup = (e) => {
    if (!g) return;
    const { bouge } = g;
    g = null;
    if (bouge) { const v = +viser(e.clientY).dataset.i; montrerCalques(); actions.bouger(i, v); }
    else if (S.D.actif !== i && !S.geste) { signaler("terminer"); S.D.page.choisir(i); lireVue(S.D); for (const x of rangs()) x.classList.toggle("on", +x.dataset.i === i); reglerTete(); }
  };
  r.onpointercancel = () => { g = null; montrerCalques(); };
}
function reglerTete() {
  const k = S.D.calques[S.D.actif];
  $("kmode").value = k.mode;
  $("kopacite").value = Math.round(k.opacite / 2.55);
  $("kop").textContent = $("kopacite").value + " %";
}

// [CAQ-04]
$("kmode").append(...Object.entries(MODES).map(([value, textContent]) => el("option", { value, textContent })));
$("kmode").onchange = (e) => agir((p) => p.fondre(e.target.value, "Mode de fusion : " + MODES[e.target.value]));
$("kopacite").oninput = (e) => { signaler("terminer"); S.D.page.opacite(Math.round(e.target.value * 2.55), undefined); $("kop").textContent = e.target.value + " %"; rafraichir(); };
$("kopacite").onchange = (e) => agir((p) => p.opacite(Math.round(e.target.value * 2.55), "Opacité du calque"));
$("kboutons").append(...[
  ["Ajouter un calque", '<path d="M12 5v14M5 12h14"/>', actions.ajouter],
  ["Supprimer", '<path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/>', actions.supprimer],
  ["Dupliquer", '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 5.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 5.500 16"/>', actions.dupliquer],
  ["Fusionner vers le bas", '<path d="M12 3v10M8 9.500l4 4 4-4M4 17h16M4 20.500h16"/>', actions.fusionner],
  ["Monter", '<path d="m6 14 6-6 6 6"/>', actions.monter],
  ["Descendre", '<path d="m6 10 6 6 6-6"/>', actions.descendre],
].map(([t, p, f]) => el("button", { innerHTML: ic(p), title: t, ariaLabel: t, onclick: () => S.D && f() })));
$("kboutons").append(el("button", { id: "kprop", innerHTML: ic('<path d="M14.500 6.500a4.500 4.500 0 0 1 5.800-1.700l-2.800 2.800 1 2 2 .8 2-2a4.500 4.500 0 0 1-6.300 5L9 20.500a2.100 2.100 0 0 1-3-3l7.500-7a4.500 4.500 0 0 1 1-4z" transform="translate(-1 0)"/>'), title: "Opacité et fusion du calque (F4)", ariaLabel: "Opacité et fusion du calque", onclick: () => proprietes() }));
export function proprietes(v = $("ktete").hidden) { $("ktete").hidden = !v; appuye($("kprop"), v); }

// [HIS-01]
$("hboutons").append(...["bannuler", "bretablir"].map((i) => { const b = $(i).cloneNode(true); b.id = "h" + i; b.onclick = () => $(i).click(); return b; }));
function montrerHistorique() {
  const D = S.D, h = $("historique");
  h.replaceChildren(...(D?.etapes ?? []).map((nom, i) => el("button", { textContent: nom, className: i === D.position ? "on" : i > D.position ? "apres" : "", onclick: () => agir((p) => p.aller(i)) })));
  h.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  $("bannuler").disabled = $("hbannuler").disabled = !D || D.position < 1;
  $("bretablir").disabled = $("hbretablir").disabled = !D || D.position >= D.etapes.length - 1;
}
export const annuler = () => { if (S.geste) return abandonner(); signaler("terminer"); if (S.D?.position > 0) agir((p) => p.aller(S.D.position - 1)); };
export const retablir = () => { if (S.D && S.D.position < S.D.etapes.length - 1) agir((p) => p.aller(S.D.position + 1)); };
$("bannuler").onclick = annuler;
$("bretablir").onclick = retablir;
quand("document", () => { montrerCalques(); montrerHistorique(); });
