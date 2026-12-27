const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const WEB = path.join(__dirname, "../app/web"), TYPES = { html: "text/html", js: "text/javascript", css: "text/css", txt: "text/plain", png: "image/png", wasm: "application/wasm" };
const captures = process.env.CAPTURES;

// [TES-01]
function simuler() {
  const T = (window.T = { appels: [], ecoute: {}, reglages: null, detruite: false });
  const image = (l, h) => {
    const o = new Uint8Array(l * h * 4 + 12), v = new DataView(o.buffer);
    for (let i = 0; i < l * h; i++) o.set([(i % l) * 255 / l, 120, (i / l) * 255 / h, 255], i * 4);
    [l, h, 1].forEach((n, i) => v.setUint32(l * h * 4 + i * 4, n, true));
    return o.buffer;
  };
  const reponses = {
    demarrer: () => ({ version: "test", reglages: T.reglages, fichiers: [], cote_max: 16384, pixels_max: 12e7 }),
    choisir_images: () => [{ id: 0, nom: "photo.jpg" }],
    lire_pile: ({ id }) => (id === 3 ? T.pile : null),
    lire_calque: ({ n }) => T.envois[n].slice(0, T.envois[n].length - T.pile.calques[n].long).buffer,
    ajouter_calque: (c) => { const n = new DataView(c.buffer).getUint32(c.length - 4, true); (T.envois ??= []).push(c.slice()); (T.details ??= []).push({ long: n + 4, ...JSON.parse(new TextDecoder().decode(c.subarray(c.length - 4 - n, c.length - 4))) }); },
    lire_image: ({ id }) => (id ? Promise.reject("Illisible") : image(3000, 2000)),
    preparer_export: (c) => { T.corps = c.length; },
    peser: ({ qualite }) => qualite * 12345,
    enregistrer: () => null,
    enregistrer_sous: ({ propose }) => ({ id: 5, nom: propose }),
    garder_reglages: ({ reglages }) => { T.garde = structuredClone(reglages); },
    oublier_export: () => null,
    polices: () => ["DejaVu Sans", "DejaVu Serif"],
    verifier_maj: () => T.maj ?? null,
    installer_maj: () => { T.ecoute.maj({ payload: 40 }); return Promise.reject("signature invalide"); },
    ouvrir_lien: ({ adresse }) => { T.lien = adresse; },
    copier: (c) => { T.presse = c.slice(); },
    coller: () => (T.presse ? T.presse.slice().buffer : Promise.reject("Le presse-papiers ne contient pas d'image.")),
  };
  const f = { isFullscreen: async () => false, setFullscreen: async (v) => { T.plein = v; }, minimize: async () => {}, toggleMaximize: async () => {}, setTitle: async (t) => { T.titre = t; }, destroy: async () => { T.detruite = true; }, onCloseRequested: async (g) => { T.fermer = g; } };
  window.__TAURI__ = { core: { invoke: async (n, a) => { T.appels.push(n); return reponses[n](a); } }, window: { getCurrentWindow: () => f }, event: { listen: async (n, g) => { T.ecoute[n] = g; } } };
}

(async () => {
  const serveur = http.createServer((q, r) => { const f = path.join(WEB, q.url === "/" ? "index.html" : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.setHeader("content-type", TYPES[f.split(".").pop()]); fs.createReadStream(f).pipe(r); }).listen(0);
  const adresse = `http://localhost:${serveur.address().port}/`, navigateur = await chromium.launch(), erreurs = [];
  const ouvrir = async (l = 1440, h = 900) => {
    const p = await navigateur.newPage({ viewport: { width: l, height: h } });
    p.on("pageerror", (e) => erreurs.push(e.message));
    p.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && erreurs.push(m.text()));
    await p.addInitScript(simuler);
    await p.goto(adresse);
    await p.waitForSelector("#outils [aria-pressed=true]", { timeout: 10000 }).catch(async (e) => { console.log("Démarrage :", erreurs, await p.textContent("#message")); throw e; });
    return p;
  };
  const essais = [];
  const essai = (nom, f) => essais.push([nom, f]);
  const etapes = (p) => p.locator("#historique button").allTextContents();
  const photo = (p, nom) => captures && p.screenshot({ path: `${captures}/${nom}.png` });
  const neuve = async (p, l = 800, h = 600) => {
    await p.keyboard.press("Control+n");
    await p.locator("#boite input").nth(0).fill(String(l));
    await p.locator("#boite input").nth(1).fill(String(h));
    await p.click("#boite .fort");
    await p.waitForSelector(`#dim:text-is("${l} × ${h} px")`);
  };
  const milieu = async (p) => { const b = await p.locator("#dessus").boundingBox(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; };
  const trait = async (p, dx = 0, dy = 0, bouton = "left") => {
    const [x, y] = await milieu(p);
    await p.mouse.move(x - 80 + dx, y + dy);
    await p.mouse.down({ button: bouton });
    await p.mouse.move(x + 80 + dx, y + dy, { steps: 8 });
    await p.mouse.up({ button: bouton });
  };
  const pixel = async (p) => {
    const [x, y] = await milieu(p);
    await p.keyboard.press("k");
    await p.mouse.click(x, y);
    return p.inputValue("#hexa");
  };

  // [TES-02]
  essai("dessiner, annuler, rétablir", async (p) => {
    assert(await p.isVisible("#vide"));
    await neuve(p);
    await trait(p);
    assert.deepEqual(await etapes(p), ["Nouvelle image", "Pinceau"]);
    assert.equal(await pixel(p), "000000");
    await p.keyboard.press("Control+z");
    assert.equal(await pixel(p), "FFFFFF");
    await p.keyboard.press("Control+y");
    assert.equal(await pixel(p), "000000");
    assert((await p.getAttribute(".onglet", "class")).includes("sale"));
    await photo(p, "dessin");
  });
  essai("gomme, crayon et clic droit", async (p) => {
    await neuve(p);
    await p.keyboard.press("e");
    await trait(p);
    await p.keyboard.press("b");
    await p.keyboard.press("x");
    await trait(p, 0, 0, "right");
    assert.equal(await pixel(p), "000000");
    await p.keyboard.press("p");
    await trait(p, 0, 40);
    assert.deepEqual(await etapes(p), ["Nouvelle image", "Gomme", "Pinceau", "Crayon"]);
  });
  essai("échap abandonne le trait", async (p) => {
    await neuve(p);
    const [x, y] = await milieu(p);
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + 50, y, { steps: 4 });
    await p.keyboard.press("Escape");
    await p.mouse.up();
    assert.equal((await etapes(p)).length, 1);
    assert.equal(await pixel(p), "FFFFFF");
  });
  essai("calques", async (p) => {
    await neuve(p);
    await p.click("[title='Ajouter un calque']");
    await trait(p);
    await p.keyboard.press("F4");
    await p.selectOption("#kmode", "multiply");
    await p.locator("#kopacite").fill("50");
    await p.locator("#kopacite").dispatchEvent("change");
    assert.match(await pixel(p), /^(7F|80)/);
    await photo(p, "calques");
    const noms = () => p.locator(".calque span").allTextContents();
    assert.deepEqual(await noms(), ["Calque 2", "Fond"]);
    const a = await p.locator(".calque").nth(0).boundingBox(), b = await p.locator(".calque").nth(1).boundingBox();
    await p.mouse.move(a.x + 80, a.y + 15);
    await p.mouse.down();
    await p.mouse.move(b.x + 80, b.y + b.height - 8, { steps: 6 });
    await p.mouse.up();
    assert.deepEqual(await noms(), ["Fond", "Calque 2"]);
    await p.keyboard.press("Control+z");
    assert.deepEqual(await noms(), ["Calque 2", "Fond"]);
    await p.locator(".calque span").nth(0).dblclick();
    await p.keyboard.type("Ombres");
    await p.keyboard.press("Enter");
    assert.deepEqual(await noms(), ["Ombres", "Fond"]);
    await p.locator(".calque button").nth(0).click();
    await p.keyboard.press("b");
    const n = (await etapes(p)).length;
    await trait(p);
    assert.equal((await etapes(p)).length, n);
    assert.match(await p.textContent("#message"), /masqué/);
    await p.locator(".calque button").nth(0).click();
    await p.keyboard.press("Control+e");
    assert.deepEqual(await noms(), ["Fond"]);
    assert.match(await pixel(p), /^(7F|80)/);
  });
  essai("ouvrir et enregistrer", async (p) => {
    await p.keyboard.press("Control+o");
    await p.waitForSelector(".onglet.on");
    assert.equal(await p.textContent("#dim"), "3000 × 2000 px");
    await photo(p, "photo");
    await trait(p);
    await p.keyboard.press("Control+s");
    await p.waitForSelector("#boite[open]");
    assert.match(await p.textContent("#boite h2"), /photo\.jpg/);
    await p.waitForFunction(() => /Mo/.test(document.querySelector("#boite").textContent));
    await photo(p, "enregistrer");
    await p.click("#boite .fort");
    await p.waitForSelector(".onglet:not(.sale)");
    assert.equal(await p.evaluate(() => T.corps), 3000 * 2000 * 4 + 8);
    await trait(p, 0, 60);
    await p.waitForSelector(".onglet.sale");
    await p.keyboard.press("Control+s");
    await p.waitForSelector(".onglet:not(.sale)");
    assert(!(await p.isVisible("#boite")));
    await p.keyboard.press("Control+Shift+S");
    await p.selectOption("#boite select", "webp");
    await p.click("#boite .fort");
    await p.waitForFunction(() => document.querySelector(".onglet").textContent === "photo.webp");
    assert.match(await p.evaluate(() => T.titre), /^photo\.webp/);
    await p.evaluate(() => T.ecoute.ouvrir({ payload: [{ id: 9, nom: "cassee.png" }] }));
    await p.waitForFunction(() => /cassee/.test(document.querySelector("#message").textContent));
    assert(!(await p.isVisible("#attente")));
  });
  essai("garder les calques en OpenRaster", async (p) => {
    await p.keyboard.press("Control+o");
    await p.waitForSelector(".onglet.on");
    await p.keyboard.press("Control+Shift+n");
    await trait(p);
    await p.selectOption("#kmode", "multiply").catch(() => {});
    await p.keyboard.press("Control+s");
    await p.click("#boite button:has-text('Garder les calques')");
    await p.waitForFunction(() => document.querySelector(".onglet").textContent === "photo.ora");
    await p.waitForSelector(".onglet:not(.sale)");
    const d = await p.evaluate(() => T.details);
    assert.equal(d.length, 2);
    assert.deepEqual([d[0].nom, d[0].x, d[0].y, d[1].actif], ["Fond", 0, 0, true]);
    assert(d[1].x > 0);
    const avant = await p.evaluate(async () => { const { S } = await import("./noyau.js"); return Array.from(S.D.page.vignette(undefined, 60, 40)).join(); });
    await p.evaluate(() => { T.pile = { l: 3000, h: 2000, actif: 0, calques: T.details, avis: ["les groupes de calques ont été défaits"] }; T.ecoute.ouvrir({ payload: [{ id: 3, nom: "travail.ora" }] }); });
    await p.waitForFunction(() => /travail/.test(document.querySelector(".onglet.on")?.textContent));
    assert.equal(await p.locator(".calque").count(), 2);
    assert.match(await p.textContent("#message"), /défaits\.$/);
    assert.equal(await p.evaluate(async () => { const { S } = await import("./noyau.js"); return Array.from(S.D.page.vignette(undefined, 60, 40)).join(); }), avant);
    assert(!(await p.isVisible(".onglet.on.sale")));
    await p.evaluate(() => { T.pile.calques[1].x = -9; T.ecoute.ouvrir({ payload: [{ id: 3, nom: "travail.ora" }] }); });
    await p.keyboard.press("Control+w");
    await p.waitForFunction(() => document.querySelectorAll(".onglet").length === 1);
    await p.evaluate(() => { T.ecoute.ouvrir({ payload: [{ id: 3, nom: "travail.ora" }] }); });
    await p.waitForFunction(() => /coupé/.test(document.querySelector("#message").textContent));
    await p.waitForFunction(() => /travail/.test(document.querySelector(".onglet.on")?.textContent));
    await trait(p, 0, 60);
    await p.keyboard.press("Control+Shift+S");
    await p.selectOption("#boite select", "png");
    await photo(p, "ora");
    await p.click("#boite .fort");
    await p.waitForFunction(() => /exporté/.test(document.querySelector("#message").textContent));
    assert.match(await p.textContent(".onglet.on"), /travail\.ora/);
    assert(await p.isVisible(".onglet.on.sale"));
    await p.keyboard.press("Control+s");
    await p.waitForFunction(() => !document.querySelector(".onglet.on.sale"));
    assert(!(await p.isVisible("#boite")));
  });
  essai("fermer demande confirmation", async (p) => {
    await neuve(p);
    await neuve(p, 300, 200);
    assert.equal(await p.locator(".onglet").count(), 2);
    await trait(p);
    await p.keyboard.press("Control+w");
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".onglet").count(), 2);
    await p.evaluate(() => { T.fermer({ preventDefault() {} }); });
    await p.click("#boite button:has-text('Annuler')");
    assert.equal(await p.evaluate(() => T.detruite), false);
    await p.keyboard.press("Control+w");
    await p.click("#boite button:has-text('Ne pas enregistrer')");
    await p.waitForFunction(() => document.querySelectorAll(".onglet").length === 1);
    await p.evaluate(() => { T.fermer({ preventDefault() {} }); });
    await p.waitForFunction(() => T.detruite);
  });
  essai("zoom, déplacement, fenêtres, options", async (p) => {
    await neuve(p);
    await p.keyboard.press("Control+1");
    assert.equal(await p.textContent("#pzoom"), "100 %");
    const [x, y] = await milieu(p);
    await p.mouse.move(x, y);
    const lu = () => p.textContent("#position"), avant = await lu();
    await p.keyboard.down(" ");
    await p.mouse.down();
    await p.mouse.move(x + 50, y + 30, { steps: 3 });
    await p.mouse.up();
    await p.keyboard.up(" ");
    assert.equal(await lu(), avant);
    await p.keyboard.down("Control");
    for (let i = 0; i < 25; i++) await p.mouse.wheel(0, -120);
    await p.keyboard.up("Control");
    await p.waitForTimeout(150);
    await photo(p, "pixels");
    await p.click("#menus button:has-text('Fenêtres')");
    await p.click("#deroulant button:has-text('Tout ancrer')");
    await p.keyboard.press("Control+0");
    await photo(p, "ancrees");
    await p.keyboard.press("Control+,");
    await p.click("#apparence button:has-text('Papier')");
    await photo(p, "options");
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => T.garde?.theme === "clair" && T.garde.fenetres.calques.ancre === "droite");
    await p.keyboard.press("Control+p");
    await p.keyboard.type("gomm");
    await p.keyboard.press("Enter");
    assert.match(await p.textContent("#reglages"), /Gomme/);
  });
  const tirer = async (p, x0, y0, x1, y1, bouton = "left") => {
    const [x, y] = await milieu(p);
    await p.mouse.move(x + x0, y + y0);
    await p.mouse.down({ button: bouton });
    await p.mouse.move(x + x1, y + y1, { steps: 6 });
    await p.mouse.up({ button: bouton });
  };
  const zone = (p, texte) => p.waitForFunction((t) => document.querySelector("#zsel").textContent === t, texte).catch(async () => { throw new Error(`${texte} attendu, lu : ${await p.textContent("#zsel")}`); });
  const point = async (p, dx, dy) => {
    const [x, y] = await milieu(p);
    await p.keyboard.press("k");
    await p.mouse.click(x + dx, y + dy);
    return p.inputValue("#hexa");
  };
  const reel = async (p) => { await neuve(p, 600, 400); await p.keyboard.press("Control+1"); };
  essai("sélectionner, remplir, déplacer", async (p) => {
    await reel(p);
    await p.fill("#hexa", "ff0000");
    await p.keyboard.press("Tab");
    await p.click("[data-o=rectangle]");
    await tirer(p, -100, -80, 0, 20);
    await zone(p, "Sélection : 100 × 100");
    await photo(p, "selection");
    await p.click("[data-o=seau]");
    const [x, y] = await milieu(p);
    await p.mouse.click(x - 50, y - 30);
    assert.equal(await point(p, -50, -30), "FF0000");
    assert.equal(await point(p, 50, -30), "FFFFFF");
    await p.click("[data-o=deplacer]");
    await tirer(p, -50, -30, 70, 30);
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Shift+ArrowDown");
    await photo(p, "deplacement");
    assert.deepEqual((await etapes(p)).slice(-3), ["Remplissage", "Déplacer les pixels", "Déplacer les pixels"]);
    assert.equal(await point(p, 70, 30), "FF0000");
    await p.keyboard.press("Escape");
    await zone(p, "");
    assert.equal(await point(p, 70, 30), "FF0000");
    await p.keyboard.press("s");
    assert.match(await p.textContent("#reglages"), /rectangulaire/);
    await p.keyboard.press("s");
    assert.match(await p.textContent("#reglages"), /Lasso/);
    await p.click("[data-o=ellipse]");
    await tirer(p, -60, -60, 60, 60);
    await tirer(p, 0, 0, 80, 80, "right");
    await photo(p, "ellipse");
    await p.keyboard.press("Control+i");
    await zone(p, "Sélection : 600 × 400");
    await p.click("[data-o=lasso]");
    const [a, b] = await milieu(p);
    await p.mouse.move(a, b - 50);
    await p.mouse.down();
    for (const [i, j] of [[60, 40], [-20, 70], [-70, 0]]) await p.mouse.move(a + i, b + j, { steps: 5 });
    await photo(p, "lasso");
    await p.mouse.up();
    await p.waitForFunction(() => /^Sélection : 13\d × 12\d$/.test(document.querySelector("#zsel").textContent));
    await p.click("[data-o=baguette]");
    await p.mouse.click(a + 200, b);
    assert.equal((await etapes(p)).at(-1), "Baguette magique");
    await zone(p, "Sélection : 600 × 400");
    await photo(p, "baguette");
    await p.keyboard.press("Control+d");
    await zone(p, "");
  });
  essai("copier, coller, recadrer", async (p) => {
    await reel(p);
    await p.keyboard.press("Control+v");
    await p.waitForFunction(() => /ne contient pas/.test(document.querySelector("#message").textContent));
    await trait(p);
    await p.click("[data-o=rectangle]");
    await tirer(p, -100, -40, 100, 40);
    await p.keyboard.press("Control+c");
    await p.waitForFunction(() => T.presse?.length === 200 * 80 * 4 + 8);
    await p.waitForSelector("#attente", { state: "hidden" });
    await p.keyboard.press("Control+v");
    await p.waitForFunction(() => document.querySelectorAll(".calque").length === 2);
    await p.waitForSelector("#attente", { state: "hidden" });
    assert.match(await p.textContent("#reglages"), /Déplacer les pixels/);
    await tirer(p, 0, 0, 0, 100);
    await photo(p, "collage");
    assert.equal(await point(p, 0, 100), "000000");
    await p.click("[data-o=rectangle]");
    await tirer(p, -50, -50, 50, 150);
    await p.click("#reglages button:has-text('Recadrer')");
    await p.waitForSelector("#dim:text-is('100 × 200 px')");
    await p.keyboard.press("Control+h");
    await p.waitForSelector("#dim:text-is('200 × 100 px')");
    await p.keyboard.press("Control+Shift+V");
    await p.waitForFunction(() => document.querySelectorAll(".onglet").length === 2);
    await p.waitForSelector("#dim:text-is('200 × 80 px')");
    await neuve(p, 100, 50);
    await p.keyboard.press("Control+v");
    await p.click("#boite .fort");
    await p.waitForSelector("#dim:text-is('200 × 80 px')");
  });
  essai("redimensionner et zone de dessin", async (p) => {
    await reel(p);
    await p.keyboard.press("Control+r");
    await p.locator("#boite input").nth(0).fill("300");
    assert.equal(await p.locator("#boite input").nth(1).inputValue(), "200");
    await photo(p, "redimensionner");
    await p.click("#boite .fort");
    await p.waitForSelector("#dim:text-is('300 × 200 px')");
    await p.keyboard.press("Control+Shift+R");
    await p.locator("#boite input").nth(0).fill("400");
    await p.click("#boite [title='À gauche']");
    await photo(p, "zone");
    await p.click("#boite .fort");
    await p.waitForSelector("#dim:text-is('400 × 200 px')");
    await p.keyboard.press("F5");
    await p.keyboard.press("Control+z");
    await p.waitForSelector("#dim:text-is('300 × 200 px')");
  });
  essai("texte", async (p) => {
    await reel(p);
    const [x, y] = await milieu(p);
    await p.keyboard.press("t");
    await p.locator("#reglages input[type=number]").nth(0).fill("80");
    await p.mouse.click(x - 150, y - 40);
    await p.keyboard.type("Bonjour");
    await p.keyboard.press("Enter");
    await p.keyboard.type("le labo");
    await p.waitForFunction(() => document.querySelectorAll("#police option").length === 3);
    await p.click("[title='Gras (Ctrl+B)']");
    await p.keyboard.press("Control+u");
    await p.locator("#reglages input[type=number]").nth(1).fill("6");
    await p.fill("#hexa", "ff5c67");
    await p.click("#c2");
    await p.fill("#hexa", "201020");
    await p.click("#c1");
    await photo(p, "texte");
    const k = await p.locator("#poignee").boundingBox();
    await p.mouse.move(k.x + 10, k.y + 10);
    await p.mouse.down();
    await p.mouse.move(k.x + 30, k.y - 20, { steps: 4 });
    await p.mouse.up();
    assert.equal(await p.evaluate(() => document.activeElement.id), "saisie");
    await p.keyboard.type(" !");
    assert.equal((await etapes(p)).length, 1);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("#saisie").count(), 0);
    assert.deepEqual(await p.locator(".calque span").allTextContents(), ["Bonjour", "Fond"]);
    await photo(p, "texte-pose");
    await p.mouse.click(x - 150, y + 120);
    await p.keyboard.press("Escape");
    assert.equal((await etapes(p)).length, 2);
    await p.mouse.click(x, y - 230);
    await p.keyboard.type("Dehors");
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".calque").count(), 3);
    await p.keyboard.press("Control+z");
    await p.keyboard.press("Control+z");
    assert.equal((await p.locator(".calque").count()), 1);
    await p.selectOption("#reglages label:has-text('Calque') select", "actif");
    await p.mouse.click(x - 100, y);
    await p.keyboard.type("██");
    await p.keyboard.press("Control+w");
    await p.click("#boite button:has-text('Annuler')");
    assert.deepEqual(await etapes(p), ["Nouvelle image", "Texte"]);
    assert.equal(await p.locator(".calque").count(), 1);
    assert.equal(await point(p, -60, 0), "FF5C67");
  });
  essai("couleurs et flous", async (p) => {
    const commande = async (nom) => { await p.keyboard.press("Control+p"); await p.fill("#pq", nom); await p.keyboard.press("Enter"); };
    const fini = (nom) => p.waitForFunction((n) => [...document.querySelectorAll("#historique button")].at(-1)?.textContent === n && document.querySelector("#attente").hidden, nom);
    const au = (x, y) => p.evaluate(async ([x, y]) => { const { S } = await import("./noyau.js"); return Array.from(S.D.page.couleur(x, y)); }, [x, y]);
    const ecran = async (x, y) => { await p.waitForTimeout(250); const i = await p.screenshot({ clip: { x, y, width: 1, height: 1 } }); return p.evaluate(async (u) => { const m = await createImageBitmap(await (await fetch(u)).blob()), c = new OffscreenCanvas(1, 1).getContext("2d"); c.drawImage(m, 0, 0); return Array.from(c.getImageData(0, 0, 1, 1).data); }, "data:image/png;base64," + i.toString("base64")); };
    await p.keyboard.press("Control+o");
    await p.waitForSelector(".onglet.on");
    const [x, y] = await milieu(p), avant = await ecran(x, y), origine = await au(1500, 1000);
    await p.keyboard.press("Control+Shift+I");
    await fini("Inverser les couleurs");
    assert.deepEqual(await au(1500, 1000), [...origine.slice(0, 3).map((v) => 255 - v), 255]);
    await p.keyboard.press("Control+z");
    await commande("luminosite et");
    await p.locator("#boite input[type=number]").nth(0).fill("80");
    await photo(p, "lumiere");
    const clair = await ecran(x, y);
    assert(clair[1] > avant[1] + 25, `${clair} ${avant}`);
    const b = await p.locator("#boite button:has-text('original')").boundingBox();
    await p.mouse.move(b.x + 9, b.y + 9);
    await p.mouse.down();
    assert(Math.abs((await ecran(x, y))[1] - avant[1]) < 4);
    await p.mouse.up();
    await p.mouse.move(x, y);
    await p.keyboard.down("Control");
    await p.mouse.wheel(0, -900);
    await p.keyboard.up("Control");
    assert(Math.abs((await ecran(x, y))[1] - clair[1]) < 6, "aperçu en taille réelle");
    await p.keyboard.press("Escape");
    assert(Math.abs((await ecran(x, y))[1] - avant[1]) < 6);
    assert.equal((await etapes(p)).length, 2);
    await p.keyboard.press("Control+0");
    await p.keyboard.press("Control+Shift+M");
    const c = await p.locator(".courbe").boundingBox();
    await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
    await p.mouse.down();
    await p.mouse.move(c.x + c.width / 2, c.y + c.height / 4, { steps: 4 });
    await p.mouse.up();
    await photo(p, "courbes");
    await p.click("#boite .fort");
    await fini("Courbes");
    assert(Math.abs((await au(1500, 1000))[1] - 184) < 8, String(await au(1500, 1000)));
    await p.waitForTimeout(600);
    assert(Math.abs((await ecran(x, y))[1] - 184) < 10);
    await p.keyboard.press("Control+l");
    await photo(p, "niveaux");
    await p.keyboard.press("Escape");
    await commande("flou gaussien");
    await photo(p, "flou");
    await p.click("#boite .fort");
    await fini("Flou gaussien");
    await p.keyboard.press("Control+f");
    await p.waitForFunction(() => document.querySelectorAll("#historique button").length === 4);
    for (const nom of ["pixeliser", "flou de mouvement", "nettete", "teinte et", "temperature", "posteriser"]) { await commande(nom); await p.waitForSelector("#boite.retouche[open]"); await p.waitForTimeout(80); await p.keyboard.press("Escape"); }
    await p.keyboard.press("Control+Shift+L");
    await fini("Niveaux automatiques");
  });
  essai("mise à jour", async (p) => {
    await p.evaluate(() => { T.maj = { version: "9.0.0", adresse: "https://github.com/D-Goth/Black-Lab-PALETTE/releases/tag/v9.0.0", notes: "- **Flous** et couleurs", installable: true }; });
    await p.waitForSelector("#maj:not([hidden])");
    await photo(p, "maj");
    await neuve(p);
    await trait(p);
    await p.click("#maj button:has-text('Installer')");
    await p.click("#boite .fort");
    await p.keyboard.press("Control+z");
    await p.click("#maj button:has-text('Installer')");
    await p.waitForFunction(() => /signature invalide/.test(document.querySelector("#message").textContent));
    await p.click("#maj button:has-text('Ignorer')");
    await p.waitForFunction(() => T.garde?.majIgnoree === "9.0.0");
    await p.keyboard.press("Control+,");
    await p.click("#apparence button:has-text('Bibliothèques')");
    await p.waitForFunction(() => /Figtree/.test(document.querySelector("#boite").textContent));
  });
  essai("petite fenêtre", async (p) => { await neuve(p); await trait(p); assert.equal((await etapes(p)).length, 2); await photo(p, "petite"); });

  // [TES-03]
  let rates = 0;
  await Promise.all(essais.map(async ([nom, f]) => {
    const p = await ouvrir(...(nom === "petite fenêtre" ? [720, 700] : []));
    p.setDefaultTimeout(15000);
    try { await f(p); console.log("ok   ", nom); } catch (e) { rates++; console.log("RATÉ ", nom, await p.textContent("#message"), "\n", e.stack.split("\n").slice(0, 12).join("\n")); await photo(p, "rate-" + rates); }
  }));
  if (erreurs.length) console.log("Erreurs de page :", [...new Set(erreurs)].join("\n"));
  await navigateur.close();
  serveur.close();
  process.exit(rates || erreurs.length ? 1 : 0);
})();
