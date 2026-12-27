import initialiser, { Page } from "./wasm/page.js";

const $ = (i) => document.getElementById(i);
const invoquer = window.__TAURI__?.core.invoke;
const CALQUES = 5;
const vue = $("vue");
const gl = vue.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
const E = { mode: "page", l: 0, h: 0, page: null, points: [], debut: false, fin: false, occupe: false, paquets: [], pret: false, sale: true, auto: null, curseur: null, dernier: 0, mesures: null };

// [GLO-01]
function preparer() {
  const nuanceur = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, nuanceur(gl.VERTEX_SHADER, `#version 300 es
uniform vec4 cadre; out vec2 uv;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); uv=c; gl_Position=vec4(cadre.xy+c*cadre.zw,0.,1.); }`));
  gl.attachShader(p, nuanceur(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; uniform sampler2D image; uniform vec4 rond; uniform vec2 taille; in vec2 uv; out vec4 c;
void main(){ c=vec4(texture(image,uv).rgb,1.); float d=abs(distance(uv*taille,rond.xy)-rond.z); if(d<rond.w) c=vec4(1.); }`));
  gl.linkProgram(p);
  gl.useProgram(p);
  for (const u of ["cadre", "rond", "taille"]) E[u + "U"] = gl.getUniformLocation(p, u);
  gl.bindVertexArray(gl.createVertexArray());
}
function cadrer() {
  const b = vue.getBoundingClientRect(), d = devicePixelRatio || 1;
  vue.width = Math.round(b.width * d);
  vue.height = Math.round(b.height * d);
  E.z = Math.min((b.width - 40) / E.l, (b.height - 40) / E.h);
  E.x = (b.width - E.l * E.z) / 2;
  E.y = (b.height - E.h * E.z) / 2;
  E.sale = true;
}
function afficher() {
  const b = vue.getBoundingClientRect();
  gl.viewport(0, 0, vue.width, vue.height);
  gl.clearColor(0.169, 0.169, 0.169, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4f(E.cadreU, (E.x / b.width) * 2 - 1, 1 - (E.y / b.height) * 2, ((E.l * E.z) / b.width) * 2, (-(E.h * E.z) / b.height) * 2);
  gl.uniform2f(E.tailleU, E.l, E.h);
  const c = E.curseur ?? [-9999, -9999];
  gl.uniform4f(E.rondU, c[0], c[1], E.taille / 2, 0.7 / E.z);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  E.sale = false;
}

// [GLO-02]
function envoyer(octets, fin) {
  const v = new DataView(octets.buffer, octets.byteOffset);
  let o = 0;
  while (o < fin) {
    const [x, y, l, h] = [0, 4, 8, 12].map((i) => v.getUint32(o + i, true));
    o += 16;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, l, h, gl.RGBA, gl.UNSIGNED_BYTE, octets, o);
    o += l * h * 4;
  }
}
const demander = async (points, debut, fin, limite) => new Uint8Array(await invoquer("peindre", { demande: { taille: E.taille, durete: 0.6, debut, fin, limite, points } }));

// [GLO-03]
async function ouvrir() {
  E.pret = false;
  dire("Chargement de l'image…");
  await new Promise((ok) => setTimeout(ok, 60));
  const [l, h] = $("image").value.split("x").map(Number), t0 = performance.now();
  if (Math.max(l, h) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error("Cette image dépasse la taille acceptée par la carte graphique.");
  Object.assign(E, { l, h, mode: $("mode").value, points: [], paquets: [], debut: false, fin: false, occupe: false });
  gl.deleteTexture(E.texture);
  E.texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, E.texture);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, l, h);
  for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]);
  E.page?.free();
  E.page = null;
  if (E.mode === "natif") {
    await invoquer("ouvrir", { l, h, calques: CALQUES });
    for (;;) {
      const p = await demander([], false, false, 48);
      if (p.length <= 4) break;
      envoyer(p, p.length - 4);
    }
  } else {
    if (invoquer) await invoquer("fermer");
    E.page = new Page(l, h, CALQUES);
    E.page.salir();
    for (;;) {
      const p = E.page.rendre(48);
      if (!p.length) break;
      envoyer(p, p.length);
    }
  }
  E.chargement = performance.now() - t0;
  cadrer();
  E.pret = true;
  dire("");
}

// [BOU-01]
const nouvelles = () => ({ images: [], moteur: [], envoi: [], retard: [], partie: false });
function tour(t) {
  requestAnimationFrame(tour);
  const M = E.mesures, dt = t - E.dernier;
  E.dernier = t;
  if (M && dt > 0) { if (M.partie) M.images.push(dt); M.partie = true; }
  if (!E.pret) return;
  E.auto?.(performance.now());
  if (E.points.length || E.fin) {
    if (E.mode === "page") {
      const lot = prendre(), a = performance.now();
      E.page.peindre(E.taille, 0.6, lot.debut, lot.fin, new Float32Array(lot.points.flat()));
      const p = E.page.rendre(100000), b = performance.now();
      envoyer(p, p.length);
      if (M && !lot.fin) { M.moteur.push(b - a); M.envoi.push(performance.now() - b); M.retard.push(performance.now() - lot.date); }
      E.sale = true;
    } else if (!E.occupe) {
      const lot = prendre(), a = performance.now();
      E.occupe = true;
      demander(lot.points, lot.debut, lot.fin, 100000).then((p) => { E.paquets.push({ p, lot, aller: performance.now() - a }); }).catch((e) => dire("Erreur : " + e)).finally(() => (E.occupe = false));
    }
  }
  for (const { p, lot, aller } of E.paquets.splice(0)) {
    const a = performance.now(), fin = p.length - 4;
    envoyer(p, fin);
    const moteur = new DataView(p.buffer, p.byteOffset).getUint32(fin, true) / 1000;
    if (M && !lot.fin) { M.moteur.push(moteur); M.envoi.push(performance.now() - a + aller - moteur); M.retard.push(performance.now() - lot.date); }
    E.sale = true;
  }
  if (E.sale || M) afficher();
}
function prendre() {
  const lot = { points: E.points.map((p) => [p[0], p[1]]), debut: E.debut, fin: E.fin, date: E.points[0]?.[2] ?? performance.now() };
  E.points = [];
  E.debut = E.fin = false;
  return lot;
}

// [MES-01]
const rang = (l, q) => { const t = [...l].sort((a, b) => a - b); return t.length ? t[Math.min(t.length - 1, Math.floor(t.length * q))] : 0; };
const moyenne = (l) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
const nb = (n) => n.toFixed(1).replace(".", ",");
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));
function dire(t) { $("avis").textContent = t; $("avis").hidden = !t; }

// [MES-02]
async function mesurerTrait(taille) {
  E.taille = taille;
  E.mesures = nouvelles();
  for (let n = 0; n < 3; n++) {
    const debut = performance.now();
    let avant = debut;
    E.debut = true;
    await new Promise((ok) => {
      E.auto = (t) => {
        for (let q = avant; q < t; q += 4) {
          const s = (q - debut) / 1000, a = s * 5 + n * 2, r = Math.min(E.l, E.h) * (0.12 + 0.3 * s);
          E.curseur = [E.l * (0.3 + 0.2 * n) + r * Math.cos(a), E.h / 2 + r * 0.9 * Math.sin(a)];
          E.points.push([...E.curseur, q]);
        }
        avant = t;
        if (t - debut > 1100) { E.auto = null; E.fin = true; ok(); }
      };
    });
    while (E.fin || E.occupe || E.paquets.length) await attendre(10);
    await attendre(60);
  }
  const m = E.mesures;
  E.mesures = null;
  E.curseur = null;
  return m;
}

// [MES-03]
async function lancer() {
  const commandes = [$("lancer"), $("image"), $("mode"), $("taille")];
  commandes.forEach((c) => (c.disabled = true));
  try {
    E.mesures = nouvelles();
    await attendre(1200);
    const repos = 1000 / rang(E.mesures.images, 0.5), lignes = [], charges = [];
    E.mesures = null;
    for (const mode of invoquer ? ["page", "natif"] : ["page"]) {
      $("mode").value = mode;
      await ouvrir();
      charges.push([mode, E.chargement]);
      await attendre(300);
      for (const taille of [40, 200, 600]) {
        $("direct").textContent = `Test en cours : ${mode === "page" ? "Rust dans la page" : "Rust à côté de la page"}, pinceau de ${taille} px`;
        const m = await mesurerTrait(taille);
        lignes.push({ mode, taille, ips: 1000 / moyenne(m.images), pire: rang(m.images, 0.95), moteur: rang(m.moteur, 0.95), envoi: rang(m.envoi, 0.95), retard: rang(m.retard, 0.5), retard95: rang(m.retard, 0.95) });
      }
    }
    await montrerBilan(repos, lignes, charges);
  } catch (e) {
    dire("Erreur : " + (e.message ?? e));
  } finally {
    E.taille = +$("taille").value;
    commandes.forEach((c) => (c.disabled = false));
    $("direct").textContent = "Dessinez dans l'image pour voir les mesures.";
  }
}
async function montrerBilan(repos, lignes, charges) {
  const info = gl.getExtension("WEBGL_debug_renderer_info"), carte = gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
  const avis = (r) => (r.ips > repos * 0.9 && r.retard95 < 34 ? "Fluide" : r.ips > repos * 0.55 && r.retard95 < 70 ? "Correct" : "Saccadé");
  const nom = { page: "Dans la page", natif: "À côté" };
  const entetes = ["Moteur", "Pinceau", "Images/s", "Image lente (ms)", "Calcul (ms)", "Transfert (ms)", "Retard (ms)", "Retard max (ms)", "Avis"];
  const rangs = lignes.map((r) => [nom[r.mode], r.taille + " px", nb(r.ips), nb(r.pire), nb(r.moteur), nb(r.envoi), nb(r.retard), nb(r.retard95), avis(r)]);
  const t = document.createElement("table");
  for (const [i, r] of [entetes, ...rangs].entries()) { const tr = t.insertRow(); for (const v of r) { const c = document.createElement(i ? "td" : "th"); c.textContent = v; tr.append(c); } }
  $("tableau").replaceChildren(t);
  $("texte").value = [`Système : ${invoquer ? await invoquer("systeme") : "navigateur"}`, `Carte graphique : ${carte === "Apple GPU" ? "nom masqué par WebKit" : carte}`, `Affichage : ${vue.width} × ${vue.height}, échelle ${devicePixelRatio}, ${nb(repos)} images/s au repos`, `Image : ${E.l} × ${E.h}, ${CALQUES} calques`, `Chargement : ${charges.map(([m, c]) => `${nom[m]} ${Math.round(c)} ms`).join(", ")}`, `Moteur web : ${navigator.userAgent}`, "", entetes.join(" | "), ...rangs.map((r) => r.join(" | "))].join("\n");
  $("bilan").showModal();
}

// [GES-01]
const lieu = (e) => { const b = vue.getBoundingClientRect(); return [(e.clientX - b.left - E.x) / E.z, (e.clientY - b.top - E.y) / E.z, e.timeStamp]; };
let trace = false;
vue.onpointerdown = (e) => {
  if (!E.pret || E.auto || $("lancer").disabled) return;
  vue.setPointerCapture(e.pointerId);
  trace = E.debut = true;
  E.points = [lieu(e)];
  E.mesures = nouvelles();
};
vue.onpointermove = (e) => {
  if (!E.pret || $("lancer").disabled) return;
  E.curseur = lieu(e);
  E.sale = true;
  if (!trace) return;
  const suite = e.getCoalescedEvents?.() ?? [];
  E.points.push(...(suite.length ? suite : [e]).map(lieu));
};
vue.onpointerup = vue.onpointercancel = () => {
  if (!trace) return;
  trace = false;
  E.fin = true;
  const m = E.mesures;
  E.mesures = null;
  $("direct").textContent = `Dernier trait : ${nb(1000 / moyenne(m.images))} images/s · calcul ${nb(rang(m.moteur, 0.95))} ms · transfert ${nb(rang(m.envoi, 0.95))} ms · retard ${nb(rang(m.retard, 0.5))} ms, au pire ${nb(rang(m.retard, 0.95))} ms`;
};
$("taille").oninput = (e) => { E.taille = +e.target.value; $("otaille").textContent = E.taille + " px"; E.sale = true; };
const rouvrir = () => ouvrir().catch((e) => dire("Erreur : " + (e.message ?? e)));
$("image").onchange = $("mode").onchange = rouvrir;
$("lancer").onclick = lancer;
$("fermer").onclick = () => $("bilan").close();
$("copier").onclick = () => { $("texte").select(); const ok = document.execCommand("copy"); $("copier").textContent = ok ? "Copié" : "Sélectionné : Ctrl+C"; setTimeout(() => ($("copier").textContent = "Copier les résultats"), 2000); };

E.taille = 200;
if (!invoquer) $("mode").querySelector("[value=natif]").disabled = true;
try {
  if (!gl) throw new Error("WebGL 2 n'est pas disponible sur cette machine.");
  await initialiser();
  preparer();
  new ResizeObserver(cadrer).observe(vue);
  requestAnimationFrame(tour);
  await ouvrir();
  if (location.hash === "#auto") lancer();
} catch (e) {
  dire("Erreur : " + (e.message ?? e));
}
