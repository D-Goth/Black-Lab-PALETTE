import { $, O, S, CROIX, boite, dire, el, erreur, invoquer, signaler } from "./noyau.js";
import { chargerMoteur } from "./document.js";
import { relireCouleurs } from "./couleurs.js";
import { PLAFOND, fermer, ouvrirFiches } from "./fichiers.js";
import { placerFenetres, relireFenetres } from "./fenetres.js";
import { appliquer, garderToutDeSuite, optionsPretes, relireOptions } from "./options.js";
import { choisirOutil, relireOutils } from "./outils.js";
import { mesurer, preparer } from "./vue.js";
import { preparerMenus } from "./menus.js";
import { suivreMaj, verifierMaj } from "./maj.js";

const fenetre = window.__TAURI__.window.getCurrentWindow();

// [PRI-01]
export const pleinEcran = async () => fenetre.setFullscreen(!(await fenetre.isFullscreen()));
let depart = false;
export async function quitter() {
  if (depart || S.occupe || $("boite").open) return;
  depart = true;
  signaler("terminer");
  try {
    const sales = S.docs.filter((d) => d.modifie);
    if (sales.length > 1) {
      const v = await boite(`${sales.length} images ne sont pas enregistrées`, [el("p", { textContent: sales.map((d) => d.nom).join(", ") })], [["Annuler", 0], ["Tout abandonner", 1], ["Les voir une par une", 2, 1]]);
      if (!v) return;
      if (v === 2) for (const d of sales) if (!(await fermer(d))) return;
    } else if (sales.length && !(await fermer(sales[0]))) return;
    await garderToutDeSuite();
    await fenetre.destroy();
  } finally { depart = false; }
}

// [PRI-02]
$("breduire").onclick = () => fenetre.minimize();
$("bagrandir").onclick = () => fenetre.toggleMaximize();
$("bfermer").onclick = quitter;
for (const b of document.querySelectorAll(".clore")) b.innerHTML = CROIX;
addEventListener("contextmenu", (e) => { if (!e.target.closest("input,textarea")) e.preventDefault(); });
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => e.preventDefault());
addEventListener("unhandledrejection", (e) => erreur(e.reason));
addEventListener("error", (e) => e.message && dire("Erreur : " + e.message));

// [PRI-03]
async function demarrer() {
  const { version, reglages, fichiers, cote_max, pixels_max } = await invoquer("demarrer");
  Object.assign(PLAFOND, { cote: cote_max, pixels: pixels_max });
  relireOptions(reglages, version);
  relireFenetres();
  relireOutils();
  relireCouleurs();
  preparerMenus();
  appliquer();
  placerFenetres();
  if (innerWidth <= 900) $("app").classList.add("seul");
  preparer();
  await chargerMoteur();
  mesurer();
  choisirOutil("pinceau");
  signaler("document");
  optionsPretes();
  document.fonts.load("400 20px Figtree").then(mesurer).catch(() => {});
  await window.__TAURI__.event.listen("ouvrir", (e) => ouvrirFiches(e.payload));
  await fenetre.onCloseRequested((e) => { e.preventDefault(); quitter(); });
  await suivreMaj();
  if (O.majAuto) setTimeout(() => verifierMaj(true), 3000);
  await ouvrirFiches(fichiers);
}
demarrer().catch(erreur);
