export const $ = (i) => document.getElementById(i);
export const ic = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
export const el = (tag, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...enfants);
  return e;
};
export const appuye = (e, v) => e.setAttribute("aria-pressed", v);
export const borne = (v, a, b) => Math.min(b, Math.max(a, v));
export const etroit = matchMedia("(max-width:900px)");
export const invoquer = (nom, args, options) => window.__TAURI__.core.invoke(nom, args, options);
export const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const CROIX = ic('<path d="m6 6 12 12M18 6 6 18"/>');
export const PLUS = ic('<path d="M12 5v14M5 12h14"/>');

// [NOY-01]
export const S = { docs: [], D: null, outil: "pinceau", geste: null, curseur: null, espace: false, occupe: false };
export const O = {};

// [NOY-02]
const suivis = {};
export const quand = (nom, f) => (suivis[nom] ??= []).push(f);
export const signaler = (nom, ...a) => suivis[nom]?.forEach((f) => f(...a));

// [MSG-01]
let minuteur;
export function dire(t) {
  $("message").textContent = t;
  $("message").hidden = !t;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => ($("message").hidden = true), 3600);
}
export const erreur = (e) => dire(String(e?.message ?? e));

// [MSG-02]
export function boite(titre, corps, boutons, classe = "") {
  const b = $("boite");
  b.className = "verre " + classe;
  b.removeAttribute("style");
  return new Promise((ok) => {
    const rendre = (v) => { b.onclose = null; b.close(); ok(v); };
    b.replaceChildren(el("h2", { textContent: titre }), ...corps, el("div", { className: "pied" }, ...boutons.map(([nom, valeur, fort]) => el("button", { textContent: nom, className: fort ? "fort" : "", onclick: () => rendre(valeur) }))));
    b.onclose = () => { if (!b.open) ok(null); };
    b.onkeydown = (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); b.querySelector(".pied .fort")?.click(); } };
    if (!b.open) b.showModal();
    const premier = b.querySelector("input[type=number],input[type=text]");
    premier ? premier.select() : b.querySelector(".pied .fort")?.focus();
  });
}
export const champ = (nom, e) => el("label", { className: "rang" }, nom, e);

// [NOY-03]
export const MODES = {
  "source-over": "Normal", multiply: "Produit", screen: "Écran", overlay: "Superposition", darken: "Assombrir", lighten: "Éclaircir",
  "color-dodge": "Densité −", "color-burn": "Densité +", "hard-light": "Lumière crue", "soft-light": "Lumière douce", lighter: "Addition",
  difference: "Différence", exclusion: "Exclusion", hue: "Teinte", saturation: "Saturation", color: "Couleur", luminosity: "Luminosité",
};
