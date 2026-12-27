import { $, O, S, boite, dire, el, erreur, invoquer, signaler } from "./noyau.js";
import { garderToutDeSuite } from "./options.js";

let trouvee = null;

// [NOU-01]
export async function verifierMaj(auto) {
  if (!auto) dire("Recherche d'une nouvelle version…");
  try { trouvee = await invoquer("verifier_maj"); } catch (e) { if (!auto) erreur(e); return; }
  if (!trouvee) { if (!auto) dire("Vous avez la dernière version."); return; }
  if (auto && trouvee.version === O.majIgnoree) return;
  montrer();
}
const cacher = () => { $("maj").hidden = true; };
function montrer() {
  const bouton = (textContent, onclick, className = "contour") => el("button", { textContent, onclick, className });
  $("maj").replaceChildren(
    el("h2", { textContent: `Version ${trouvee.version} disponible` }),
    el("div", { className: "notes", textContent: trouvee.notes.replace(/\*\*/g, "").replace(/^#+ /gm, "") }),
    el("progress", { max: 100, value: 0, hidden: true }),
    el("div", { className: "pied" }, bouton("Ignorer", () => { O.majIgnoree = trouvee.version; signaler("garder"); cacher(); }), bouton("Plus tard", cacher), trouvee.installable ? bouton("Installer", installer, "fort") : bouton("Voir la page", () => invoquer("ouvrir_lien", { adresse: trouvee.adresse }).catch(erreur), "fort")));
  $("maj").hidden = false;
}

// [NOU-02]
async function installer() {
  signaler("terminer");
  if (S.occupe || $("boite").open) return;
  if (S.docs.some((d) => d.modifie)) return boite("Enregistrez d'abord vos images", [el("p", { textContent: "L'application va se fermer pour se mettre à jour. Enregistrez ou fermez les images modifiées, puis recommencez." })], [["Compris", 0, 1]]);
  S.occupe = true;
  $("maj").querySelector("progress").hidden = false;
  $("maj").querySelector(".pied").inert = true;
  try { await garderToutDeSuite(); await invoquer("installer_maj"); } catch (e) { erreur(e); montrer(); } finally { S.occupe = false; }
}
export const suivreMaj = () => window.__TAURI__.event.listen("maj", (e) => { const p = $("maj").querySelector("progress"); if (p) p.value = e.payload; });

// [NOU-03]
export async function licences() {
  const t = await fetch("licences.txt").then((r) => (r.ok ? r.text() : "Liste absente de cette version.")).catch(() => "Liste illisible.");
  await boite("Bibliothèques utilisées", [el("pre", { className: "licences", textContent: t, tabIndex: 0 })], [["Fermer", 0, 1]]);
}
