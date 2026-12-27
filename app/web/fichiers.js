import { $, S, CROIX, PLUS, attendre, boite, borne, champ, dire, el, erreur, invoquer, quand, signaler } from "./noyau.js";
import { depuis, depuisPile, liberer, lireVue, vierge, vignette } from "./document.js";
import { C } from "./couleurs.js";
import { ajuster, limites, montrerZoom } from "./vue.js";
import { abandonner } from "./outils.js";

export const PLAFOND = { cote: 16384, pixels: 12e7 };
const FORMATS = ["png", "jpeg", "webp", "ora"], EXTENSIONS = { png: "png", jpeg: "jpg", webp: "webp", ora: "ora" };
const NOMS = { ora: "OpenRaster, garde les calques", png: "PNG, sans perte", jpeg: "JPEG, pour les photos", webp: "WebP, pour le web" };

// [IMA-01]
export const cote = () => Math.min(PLAFOND.cote, limites.cote);
export function verifier(l, h) {
  if (l > cote() || h > cote()) throw new Error(`Cette image dépasse ${cote()} pixels de côté, la limite de votre carte graphique.`);
  if (l * h > PLAFOND.pixels) throw new Error(`Cette image dépasse ${PLAFOND.pixels / 1e6} mégapixels.`);
}

// [IMA-02]
export function activer(d) {
  abandonner();
  S.D = d;
  S.curseur = null;
  if (d && (!d.z || d.ajuste)) ajuster();
  signaler("document");
  montrerZoom();
}
export function ajouter(d) { S.docs.push(d); activer(d); }

// [IMA-03]
let occupation = 0;
export async function occuper(texte, f) {
  occupation++;
  S.occupe = true;
  $("attente").hidden = false;
  $("attente").lastElementChild.textContent = texte;
  try { await attendre(30); return await f(); } finally { if (!--occupation) { S.occupe = false; $("attente").hidden = true; } }
}

// [IMA-04]
export async function ouvrirFiches(fiches) {
  for (const f of fiches) {
    const deja = S.docs.find((d) => d.fichier === f.id);
    if (deja) { activer(deja); continue; }
    try {
      await occuper(`Ouverture de ${f.nom}…`, async () => {
        const pile = await invoquer("lire_pile", { id: f.id });
        if (pile) {
          verifier(pile.l, pile.h);
          ajouter(await depuisPile(f, pile, (n) => invoquer("lire_calque", { id: f.id, n })));
          if (pile.avis.length) dire(`${f.nom} : ${pile.avis.join(" ; ")}.`);
          return;
        }
        const o = new Uint8Array(await invoquer("lire_image", { id: f.id })), v = new DataView(o.buffer, o.byteOffset + o.length - 12, 12), [l, h, q] = [0, 4, 8].map((i) => v.getUint32(i, true));
        verifier(l, h);
        ajouter(depuis(f, FORMATS[q], l, h, o.subarray(0, o.length - 12)));
      });
    } catch (e) { dire(`${f.nom} : ${e?.message ?? e}`); }
  }
}
export async function ouvrir() {
  if (S.occupe || $("boite").open) return;
  S.occupe = true;
  try { const f = await invoquer("choisir_images"); S.occupe = false; await ouvrirFiches(f); } catch (e) { erreur(e); } finally { S.occupe = occupation > 0; }
}

// [IMA-05]
const MODELES = [["1920x1080", "Écran Full HD"], ["3840x2160", "Écran 4K"], ["1280x720", "Miniature vidéo"], ["1080x1080", "Carré"], ["1200x630", "Image d'article"], ["2480x3508", "Page A4 à 300 ppp"], ["512x512", "Icône"]];
let sansTitre = 0;
export async function nouvelle() {
  if (S.occupe || $("boite").open) return;
  const l = el("input", { type: "number", min: 1, max: cote(), value: 1920 }), h = el("input", { type: "number", min: 1, max: cote(), value: 1080 });
  const f = el("select", {}, ...[["#ffffff", "Blanc"], ["", "Transparent"], [C.un, "Couleur principale"]].map(([value, textContent]) => el("option", { value, textContent })));
  const m = el("select", { onchange: () => m.value && ([l.value, h.value] = m.value.split("x")) }, ...MODELES.map(([value, t]) => el("option", { value, textContent: `${t} (${value.replace("x", " × ")})` })), el("option", { value: "", textContent: "Personnalisé" }));
  l.oninput = h.oninput = () => { const v = `${l.value}x${h.value}`; m.value = MODELES.some(([x]) => x === v) ? v : ""; };
  if (!(await boite("Nouvelle image", [champ("Modèle", m), champ("Largeur (px)", l), champ("Hauteur (px)", h), champ("Fond", f)], [["Annuler", 0], ["Créer", 1, 1]]))) return;
  const a = Math.round(+l.value), b = Math.round(+h.value);
  try {
    if (!(a > 0 && b > 0)) throw new Error("Indiquez une largeur et une hauteur.");
    verifier(a, b);
    ajouter(vierge(`Sans titre${sansTitre++ ? " " + sansTitre : ""}`, a, b, f.value));
  } catch (e) { erreur(e); }
}

// [IMA-06]
export async function fermer(d = S.D) {
  signaler("terminer");
  if (!d || S.occupe || $("boite").open) return false;
  if (d.modifie) {
    if (d !== S.D) activer(d);
    const v = await boite(`Enregistrer « ${d.nom} » avant de fermer ?`, [el("p", { textContent: "Sinon, vos modifications seront perdues." })], [["Annuler", 0], ["Ne pas enregistrer", 1], ["Enregistrer", 2, 1]]);
    if (!v || (v === 2 && !(await enregistrer()))) return false;
  }
  const i = S.docs.indexOf(d);
  if (d === S.D) abandonner();
  S.docs.splice(i, 1);
  liberer(d);
  activer(d === S.D ? S.docs[Math.min(i, S.docs.length - 1)] ?? null : S.D);
  return true;
}

// [ENR-01]
export const enregistrer = () => ecrire(false);
export const enregistrerSous = () => ecrire(true);
const poids = (n) => (n > 1e6 ? (n / 1e6).toFixed(2).replace(".", ",") + " Mo" : Math.ceil(n / 1000) + " Ko");
async function ecrire(ailleurs) {
  const D = S.D;
  if (!D || S.occupe || $("boite").open) return false;
  abandonner();
  try {
    await occuper("Préparation de l'image…", () => invoquer("preparer_export", empaqueter(D.page.aplatie(), D.l, D.h)));
    let sur = !ailleurs && D.fichier !== null, pile = null;
    const plat = D.calques.length < 2, calques = () => (pile ??= envoyerCalques(D));
    let choix = { format: D.format ?? (plat ? "png" : "ora"), qualite: D.qualite ?? 90 };
    const pret = D.format === "ora" || ((D.format === "png" || D.qualite) && (plat || D.aplatir));
    if (!sur || !pret) choix = await demander(D, choix, sur, calques);
    if (choix === "ora") { sur = false; choix = { format: "ora", qualite: D.qualite ?? 90 }; }
    if (!choix) return false;
    if (choix.format === "ora") await occuper("Préparation des calques…", calques);
    const fiche = await occuper("Enregistrement…", () => (sur ? invoquer("enregistrer", { id: D.fichier, ...choix }) : invoquer("enregistrer_sous", { propose: D.nom.replace(/\.(png|jpe?g|webp|ora)$/i, "") + "." + EXTENSIONS[choix.format], presDe: D.fichier, ...choix })));
    if (!sur && !fiche) return false;
    if (!sur && !plat && D.format === "ora" && choix.format !== "ora") {
      dire(`${fiche.nom} exporté. Vos calques restent dans ${D.nom}.`);
      return true;
    }
    if (fiche) Object.assign(D, { fichier: fiche.id, nom: fiche.nom });
    Object.assign(D, choix, { aplatir: true });
    D.page.enregistre();
    lireVue(D);
    signaler("document");
    dire(`${D.nom} enregistré.`);
    return true;
  } catch (e) { erreur(e); return false; } finally { invoquer("oublier_export").catch(() => {}); }
}

// [ENR-03]
function empaqueter(pixels, l, h, details = new Uint8Array()) {
  const n = pixels.length, corps = new Uint8Array(n + 8 + (details.length && details.length + 4)), v = new DataView(corps.buffer);
  corps.set(pixels);
  v.setUint32(n, l, true);
  v.setUint32(n + 4, h, true);
  if (details.length) {
    corps.set(details, n + 8);
    v.setUint32(n + 8 + details.length, details.length, true);
  }
  return corps;
}
async function envoyerCalques(D) {
  for (const [n, { nom, opacite, visible, mode }] of D.calques.entries()) {
    const [x, y, l, h] = D.page.cadre_calque(n), details = { nom, opacite, visible, mode, x, y, actif: n === D.actif };
    await invoquer("ajouter_calque", empaqueter(D.page.pixels_calque(n), l, h, new TextEncoder().encode(JSON.stringify(details))));
  }
}

// [ENR-02]
async function demander(D, { format, qualite }, sur, calques) {
  const f = el("select", {}, ...FORMATS.map((value) => el("option", { value, textContent: NOMS[value] })));
  f.value = format;
  const q = el("input", { type: "range", min: 10, max: 100, value: qualite }), o = el("output"), taille = el("p"), avis = el("p"), rang = el("label", { className: "rang" }, "Qualité", o, q);
  let tour = 0;
  const peser = async () => {
    const n = ++tour;
    rang.hidden = f.value === "png" || f.value === "ora";
    o.textContent = q.value + " %";
    taille.textContent = "Poids du fichier : calcul…";
    avis.textContent = [f.value === "ora" ? "Pour reprendre votre travail plus tard. GIMP et Krita ouvrent aussi ce format." : D.calques.length > 1 && (sur ? "Les calques seront réunis dans le fichier. Ils restent séparés ici tant que l'image est ouverte." : "Les calques seront réunis dans le fichier. Pour les garder, choisissez OpenRaster."), f.value === "jpeg" && "Le JPEG n'a pas de transparence : les zones vides deviennent blanches."].filter(Boolean).join(" ");
    avis.hidden = !avis.textContent;
    await attendre(180);
    if (n !== tour) return;
    try { if (f.value === "ora") await calques(); const p = await invoquer("peser", { format: f.value, qualite: +q.value }); if (n === tour) taille.textContent = "Poids du fichier : " + poids(p); } catch (e) { if (n === tour) taille.textContent = String(e); }
  };
  f.onchange = q.oninput = peser;
  peser();
  const ok = await boite(sur ? `Enregistrer « ${D.nom} »` : "Enregistrer sous", [...(sur ? [] : [champ("Format", f)]), rang, taille, avis], [["Annuler", 0], ...(sur && D.calques.length > 1 ? [["Garder les calques…", 2]] : []), [sur ? "Enregistrer" : "Choisir l'emplacement…", 1, 1]]);
  tour++;
  if (ok === 2) return "ora";
  return ok ? { format: f.value, qualite: borne(+q.value, 1, 100) } : null;
}

// [IMA-07]
function montrerOnglets() {
  $("onglets").replaceChildren(...S.docs.map((d) => {
    d.icone ??= vignette(d, undefined, 52, 36);
    const o = el("div", { className: `onglet${d === S.D ? " on" : ""}${d.modifie ? " sale" : ""}` }, el("button", { role: "tab", ariaSelected: d === S.D, onclick: () => d !== S.D && activer(d) }, d.icone, d.nom), el("button", { innerHTML: CROIX, ariaLabel: "Fermer " + d.nom, onclick: () => fermer(d) }));
    o.onauxclick = (e) => e.button === 1 && fermer(d);
    return o;
  }), el("button", { innerHTML: PLUS, title: "Nouvelle image (Ctrl+N)", ariaLabel: "Nouvelle image", onclick: nouvelle }));
}
quand("document", () => {
  const D = S.D;
  $("vide").hidden = !!D;
  $("dim").textContent = D ? `${D.l} × ${D.h} px` : "";
  montrerOnglets();
  window.__TAURI__?.window.getCurrentWindow().setTitle((D ? D.nom + " · " : "") + "Black-Lab P.A.L.E.T.T.E.").catch(() => {});
});
$("vouvrir").onclick = ouvrir;
$("vnouveau").onclick = nouvelle;
