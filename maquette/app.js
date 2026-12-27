(() => {
const $ = (i) => document.getElementById(i);
const ic = (p) => `<svg viewBox="0 0 24 24">${p}</svg>`;
const el = (tag, props = {}, ...enfants) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...enfants);
  return e;
};
const appuye = (e, v) => e.setAttribute("aria-pressed", v);
const etroit = matchMedia("(max-width:900px)");
let O = {};
const docs = [];
let D = null, outil = "pinceau", geste = null, edition = null, rogne = null, curseur = null, espace = false, tampon = null, effet = null;
const R = { taille: 28, durete: 75, espacement: 15, opacite: 100, fusion: "source-over", courbure: 0, trace: "fleche", tol: 20, contigu: true, forme: "rect", rempli: "contour", trait: 6, police: "Figtree", ptexte: 64, gras: true, italique: false, ombre: false, contour: 0, degrade: "lineaire", versVide: false, smode: "remplacer" };
const POLICES = { Figtree: "Figtree", Georgia: "Georgia", "Courier New": "Courier New", Impact: "Impact", Arial: "Arial" };

// [COU-01]
const C = { un: "#ff5c67", deux: "#ffffff", aun: 255, adeux: 255, cible: "un", t: 356, s: 0.64, v: 1 };
const versHex = (r, v, b) => "#" + [r, v, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("");
const deHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tsvHex = (t, s, v) => versHex(...[5, 3, 1].map((n) => { const k = (n + t / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); }));
function hexTsv(h) {
  const [r, v, b] = deHex(h).map((n) => n / 255), M = Math.max(r, v, b), d = M - Math.min(r, v, b);
  const t = !d ? C.t : M === r ? 60 * (((v - b) / d + 6) % 6) : M === v ? 60 * ((b - r) / d + 2) : 60 * ((r - v) / d + 4);
  return [t, M ? d / M : 0, M];
}
// [COU-02]
const PALETTE = (() => {
  const l = [], h = [0, 15, 30, 48, 60, 80, 105, 140, 170, 190, 210, 235, 265, 310], g = [["#000000", "#404040"], ["#ffffff", "#808080"], ["#a0a0a0", "#303030"], ["#c0c0c0", "#606060"]];
  [[1, 1], [1, 0.5], [0.5, 1], [0.5, 0.5]].forEach(([s, v], i) => l.push(...g[i].map((k) => [k, 255]), ...h.map((t) => [tsvHex(t, s, v), 255])));
  [[1, 1, 0], [1, 0.5, 1]].forEach(([s, v, i]) => l.push(...g[i].map((k) => [k, 128]), ...h.map((t) => [tsvHex(t, s, v), 128])));
  return l;
})();
const avecAlpha = (h, a) => h + Math.round(a).toString(16).padStart(2, "0");
const CHAMPS = {};
const canal = (cle, lettre, max, lire, ecrireC) => {
  const g = el("input", { type: "range", min: 0, max, ariaLabel: cle }), n = el("input", { type: "number", min: 0, max, ariaLabel: cle + ", valeur" });
  g.oninput = () => { ecrireC(+g.value); majCouleur(); };
  n.oninput = () => { if (n.value !== "") { ecrireC(borne(+n.value, 0, max)); majCouleur(); } };
  n.onblur = () => montrerCouleurs();
  CHAMPS[cle] = { g, n, lire };
  return el("label", { title: cle }, lettre, g, n);
};
const composante = (i) => [() => deHex(C[C.cible])[i], (v) => { const c = deHex(C[C.cible]); c[i] = v; C[C.cible] = versHex(...c); [C.t, C.s, C.v] = hexTsv(C[C.cible]); C.direct = true; }];
const hexa = el("input", { id: "hexa", maxLength: 9, spellcheck: false, autocomplete: "off", ariaLabel: "Code hexadécimal" });
$("cdroite").append(
  el("h3", { textContent: "RVB" }), canal("Rouge", "R", 255, ...composante(0)), canal("Vert", "V", 255, ...composante(1)), canal("Bleu", "B", 255, ...composante(2)), el("label", { className: "hexa" }, "Hexa", hexa),
  el("h3", { textContent: "TSV" }), canal("Teinte", "T", 360, () => C.t, (v) => (C.t = v)), canal("Saturation", "S", 100, () => C.s * 100, (v) => (C.s = v / 100)), canal("Valeur", "V", 100, () => C.v * 100, (v) => (C.v = v / 100)),
  el("h3", { textContent: "Transparence - Alpha" }), canal("Alpha", "A", 255, () => C["a" + C.cible], (v) => { C["a" + C.cible] = v; C.direct = true; }));
function majCouleur() {
  if (!C.direct) C[C.cible] = tsvHex(C.t % 360, C.s, C.v);
  C.direct = false;
  montrerCouleurs();
}
function montrerCouleurs() {
  const h = C[C.cible], [r, v, b] = deHex(h), a = (C.t * Math.PI) / 180, pur = tsvHex(C.t % 360, 1, 1);
  $("roue").firstElementChild.style.cssText = `left:${50 + 50 * C.s * Math.cos(a)}%;top:${50 + 50 * C.s * Math.sin(a)}%`;
  $("roue").setAttribute("aria-valuenow", Math.round(C.t));
  $("roue").setAttribute("aria-valuetext", `Teinte ${Math.round(C.t)}, saturation ${Math.round(C.s * 100)} %`);
  const fonds = { Rouge: [versHex(0, v, b), versHex(255, v, b)], Vert: [versHex(r, 0, b), versHex(r, 255, b)], Bleu: [versHex(r, v, 0), versHex(r, v, 255)], Teinte: ["red", "#ff0", "#0f0", "#0ff", "#00f", "#f0f", "red"], Saturation: [tsvHex(C.t % 360, 0, C.v), tsvHex(C.t % 360, 1, C.v)], Valeur: ["#000", tsvHex(C.t % 360, C.s, 1)], Alpha: [h + "00", h] };
  for (const [k, { g, n, lire }] of Object.entries(CHAMPS)) {
    const x = Math.round(lire());
    g.value = x;
    if (document.activeElement !== n) n.value = x;
    g.style.background = `linear-gradient(90deg,${fonds[k]})` + (k === "Alpha" ? ",repeating-conic-gradient(#8a8a8a 0 25%,#d0d0d0 0 50%) 0 0/8px 8px" : "");
  }
  $("c1").firstElementChild.style.background = avecAlpha(C.un, C.aun);
  $("c2").firstElementChild.style.background = avecAlpha(C.deux, C.adeux);
  appuye($("c1"), C.cible === "un");
  appuye($("c2"), C.cible === "deux");
  $("c1").style.zIndex = C.cible === "un" ? 2 : 1;
  $("c2").style.zIndex = C.cible === "deux" ? 2 : 1;
  if (document.activeElement !== hexa) hexa.value = h.slice(1).toUpperCase();
  if (edition) { Object.assign(edition.texte, { couleur: C.un, bord: C.deux, alpha: C.aun }); majTexte(); }
}
function choisirCouleur(h, cible = C.cible, alpha) {
  C[cible] = h;
  if (alpha !== undefined) C["a" + cible] = alpha;
  if (cible === C.cible) [C.t, C.s, C.v] = hexTsv(h);
  montrerCouleurs();
}
const glisserRoue = (e) => {
  const b = $("roue").getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
  C.t = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  C.s = Math.min(1, Math.hypot(x, y) * 2);
  if (!C.v) C.v = 1;
  majCouleur();
};
$("roue").onpointerdown = (e) => { $("roue").setPointerCapture(e.pointerId); glisserRoue(e); };
$("roue").onpointermove = (e) => e.buttons && glisserRoue(e);
$("roue").onkeydown = (e) => {
  const p = { ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[e.key];
  if (!p) return;
  e.preventDefault();
  C.t = (C.t + p[0] + 360) % 360;
  C.s = borne(C.s + p[1], 0, 1);
  majCouleur();
};
hexa.oninput = () => { const v = hexa.value.trim().replace("#", "").toLowerCase(); if (/^[0-9a-f]{6}([0-9a-f]{2})?$/.test(v)) choisirCouleur("#" + v.slice(0, 6), C.cible, v.length > 6 ? parseInt(v.slice(6), 16) : undefined); };
hexa.onblur = montrerCouleurs;
const viser = (k) => { C.cible = k; [C.t, C.s, C.v] = hexTsv(C[k]); montrerCouleurs(); };
$("c1").onclick = () => viser("un");
$("c2").onclick = () => viser("deux");
const echanger = () => { [C.un, C.deux, C.aun, C.adeux] = [C.deux, C.un, C.adeux, C.aun]; viser(C.cible); };
const noirBlanc = () => { Object.assign(C, { un: "#000000", deux: "#ffffff", aun: 255, adeux: 255 }); viser(C.cible); };
$("cinv").onclick = echanger;
$("cnb").onclick = noirBlanc;
let ajout = false;
const armer = (v) => { ajout = v; appuye($("cajout"), v); };
$("cajout").onclick = () => { armer(!ajout); if (ajout) dire("Cliquez sur la case du nuancier à remplacer."); };
function montrerPalette() {
  $("nuancier").replaceChildren(...PALETTE.map(([h, a], i) => {
    const prendre = (cible) => (e) => { e.preventDefault(); if (ajout) { PALETTE[i] = [C[C.cible], C["a" + C.cible]]; armer(false); montrerPalette(); } else choisirCouleur(h, cible, a); };
    return el("button", { title: h + (a < 255 ? " à moitié transparent" : ""), ariaLabel: h, style: `background:${avecAlpha(h, a)}`, onclick: prendre(undefined), oncontextmenu: prendre("deux") });
  }));
}

// [MSG-01]
let minuteur;
function dire(t) {
  $("message").textContent = t;
  $("message").hidden = false;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => ($("message").hidden = true), 3200);
}
function boite(titre, corps, boutons) {
  const b = $("boite");
  b.replaceChildren(el("h2", { textContent: titre }), ...corps, el("div", { className: "pied" }, ...boutons.map(([nom, f, fort]) => el("button", { textContent: nom, className: fort ? "fort" : "", onclick: () => { b.close(); f?.(); } }))));
  b.showModal();
}
const champ = (nom, e) => el("label", { className: "rang" }, nom, e);

// [VUE-01]
const vue = $("vue"), dessus = $("dessus"), scene = $("scene");
let dpr = 1, demande = false;
const calque = () => D?.calques[D.actif];
const rafraichir = () => { if (!demande) { demande = true; requestAnimationFrame(peindre); } };
function mesurer() {
  dpr = devicePixelRatio || 1;
  for (const t of [vue, dessus]) { t.width = Math.round(scene.clientWidth * dpr); t.height = Math.round(scene.clientHeight * dpr); }
  if (D && (!D.z || D.ajuste)) ajuster();
  rafraichir();
}
function damier(c) {
  const t = nouvelleToile(16, 16), x = t.getContext("2d");
  x.fillStyle = "#b9b9b9"; x.fillRect(0, 0, 16, 16);
  x.fillStyle = "#8f8f8f"; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8);
  return c.createPattern(t, "repeat");
}
function peindre() {
  demande = false;
  const c = vue.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, vue.width, vue.height);
  if (D) {
    if (D.sale) composer(D);
    const x = D.x * dpr, y = D.y * dpr, l = D.l * D.z * dpr, h = D.h * D.z * dpr;
    c.shadowColor = "#0009"; c.shadowBlur = 24 * dpr; c.fillStyle = "#999"; c.fillRect(x, y, l, h);
    c.shadowColor = "transparent"; c.fillStyle = damier(c); c.fillRect(x, y, l, h);
    c.imageSmoothingEnabled = D.z < 2;
    c.imageSmoothingQuality = "high";
    c.drawImage(D.compo, x, y, l, h);
    if (D.z >= 10) {
      c.strokeStyle = "#8886"; c.lineWidth = 1; c.beginPath();
      for (let i = Math.max(0, Math.floor(-D.x / D.z)); i <= D.l && D.x + i * D.z < scene.clientWidth; i++) { const q = Math.round(x + i * D.z * dpr) + 0.5; c.moveTo(q, Math.max(0, y)); c.lineTo(q, Math.min(vue.height, y + h)); }
      for (let i = Math.max(0, Math.floor(-D.y / D.z)); i <= D.h && D.y + i * D.z < scene.clientHeight; i++) { const q = Math.round(y + i * D.z * dpr) + 0.5; c.moveTo(Math.max(0, x), q); c.lineTo(Math.min(vue.width, x + l), q); }
      c.stroke();
    }
    placerSaisie();
  }
  superposer();
}

// [VUE-02]
const calme = matchMedia("(prefers-reduced-motion:reduce)").matches;
function superposer() {
  const c = dessus.getContext("2d");
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, dessus.width, dessus.height);
  if (!D) return;
  const z = D.z * dpr;
  c.setTransform(z, 0, 0, z, D.x * dpr, D.y * dpr);
  const contour = (p) => {
    c.lineWidth = 1.2 / D.z; c.setLineDash([]); c.strokeStyle = "#000c"; c.stroke(p);
    c.setLineDash([5 / D.z, 5 / D.z]); c.lineDashOffset = calme ? 0 : -((performance.now() / 60) % 10) / D.z; c.strokeStyle = "#fff"; c.stroke(p);
    c.setLineDash([]);
  };
  if (D.sel) contour(D.sel.bord);
  if (geste?.apercu) contour(geste.apercu);
  if (rogne) {
    const p = new Path2D(), q = new Path2D();
    p.rect(0, 0, D.l, D.h); p.rect(rogne.x, rogne.y, rogne.w, rogne.h);
    c.fillStyle = "#000a"; c.fill(p, "evenodd");
    q.rect(rogne.x, rogne.y, rogne.w, rogne.h);
    for (const i of [1, 2]) { q.moveTo(rogne.x + (rogne.w * i) / 3, rogne.y); q.lineTo(rogne.x + (rogne.w * i) / 3, rogne.y + rogne.h); q.moveTo(rogne.x, rogne.y + (rogne.h * i) / 3); q.lineTo(rogne.x + rogne.w, rogne.y + (rogne.h * i) / 3); }
    c.strokeStyle = "#fffb"; c.lineWidth = 1 / D.z; c.stroke(q);
  }
  const rond = (x, y, r, k) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.lineWidth = 2.4 / D.z; c.strokeStyle = "#0008"; c.stroke(); c.lineWidth = 1.2 / D.z; c.strokeStyle = k; c.stroke(); };
  if (curseur && OUTILS[outil].rond && !espace) rond(curseur.x, curseur.y, R.taille / 2, "#fff");
  if (regles()) tracerRegles(c);
  if (outil === "tampon" && tampon) { c.setTransform(z, 0, 0, z, D.x * dpr, D.y * dpr); const s = geste?.source ?? tampon; rond(s.x, s.y, 5 / D.z, "#ff5c67"); }
}
if (!calme) setInterval(() => (D?.sel || geste?.apercu) && !document.hidden && superposer(), 90);

// [VUE-04]
const REGLE = 20;
const regles = () => O.regles && !etroit.matches;
function tracerRegles(c) {
  const l = scene.clientWidth, h = scene.clientHeight, s = getComputedStyle(document.documentElement), encre = s.getPropertyValue("--soft"), pas = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((p) => p * D.z >= 55) ?? 10000, fin = pas / (pas % 5 ? 2 : 10);
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = s.getPropertyValue("--tint");
  c.fillRect(0, 0, l, REGLE); c.fillRect(0, 0, REGLE, h);
  c.fillStyle = O.accent; c.globalAlpha = 0.28;
  c.fillRect(Math.max(REGLE, D.x), 0, Math.max(0, Math.min(l, D.x + D.l * D.z) - Math.max(REGLE, D.x)), REGLE);
  c.fillRect(0, Math.max(REGLE, D.y), REGLE, Math.max(0, Math.min(h, D.y + D.h * D.z) - Math.max(REGLE, D.y)));
  c.globalAlpha = 1; c.fillStyle = c.strokeStyle = encre; c.lineWidth = 1; c.font = "11px Figtree";
  for (const [o, bout, vertical] of [[D.x, l, false], [D.y, h, true]]) {
    c.save();
    c.beginPath(); vertical ? c.rect(0, REGLE, REGLE, h) : c.rect(REGLE, 0, l, REGLE); c.clip();
    c.beginPath();
    for (let i = Math.floor((REGLE - o) / D.z / fin) - 10; o + i * fin * D.z < bout; i++) {
      const v = i * fin, q = Math.round(o + v * D.z) + 0.5, gros = Math.abs(v / pas - Math.round(v / pas)) < 1e-6, t = gros ? REGLE : 5;
      if (vertical) { c.moveTo(REGLE - t, q); c.lineTo(REGLE, q); } else { c.moveTo(q, REGLE - t); c.lineTo(q, REGLE); }
      if (!gros) continue;
      if (vertical) { c.save(); c.translate(10, q + 3); c.rotate(-Math.PI / 2); c.textAlign = "right"; c.fillText(Math.round(v), 0, 0); c.restore(); } else c.fillText(Math.round(v), q + 3, 10);
    }
    c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1;
    c.restore();
  }
  if (curseur) { c.fillStyle = O.accent; const x = D.x + curseur.x * D.z, y = D.y + curseur.y * D.z; if (x > REGLE) c.fillRect(x - 0.75, 0, 1.5, REGLE); if (y > REGLE) c.fillRect(0, y - 0.75, REGLE, 1.5); }
  c.fillStyle = s.getPropertyValue("--tint"); c.fillRect(0, 0, REGLE, REGLE); c.fillStyle = encre; c.fillText("px", 4, 13);
}

// [VUE-03]
function ajuster() {
  const l = scene.clientWidth, h = scene.clientHeight, m = l < 600 ? 14 : 24, [g, d] = marges(), t = regles() ? REGLE : 0;
  D.z = Math.min((l - g - d - 2 * m) / D.l, (h - t - 2 * m) / D.h, 8);
  D.x = g + (l - g - d - D.l * D.z) / 2;
  D.y = t + (h - t - D.h * D.z) / 2;
  D.ajuste = true;
  montrerZoom();
}
function zoomer(z, px = scene.clientWidth / 2, py = scene.clientHeight / 2) {
  if (!D) return;
  z = borne(z, 0.03, 40);
  D.x = px - ((px - D.x) * z) / D.z;
  D.y = py - ((py - D.y) * z) / D.z;
  D.z = z;
  D.ajuste = false;
  montrerZoom();
}
function montrerZoom() {
  $("pzoom").textContent = D ? Math.round(D.z * 100) + " %" : "";
  $("zoom").value = D ? Math.log2(D.z) * 10 : 0;
  rafraichir();
}
$("zoom").oninput = (e) => zoomer(2 ** (e.target.value / 10));
$("ajuster").onclick = () => D && ajuster();
$("pzoom").onclick = () => zoomer(1);
scene.addEventListener("wheel", (e) => {
  if (!D) return;
  e.preventDefault();
  const b = scene.getBoundingClientRect();
  if (e.ctrlKey || e.metaKey) return zoomer(D.z * Math.exp(-borne(e.deltaY, -120, 120) * (Math.abs(e.deltaY) < 30 ? 0.01 : 0.0022)), e.clientX - b.left, e.clientY - b.top);
  D.x -= e.shiftKey ? e.deltaY : e.deltaX;
  D.y -= e.shiftKey ? 0 : e.deltaY;
  D.ajuste = false;
  rafraichir();
}, { passive: false });

// [OUT-01]
const boiteDe = (a, b, carre) => {
  let w = b.x - a.x, h = b.y - a.y;
  if (carre) { const m = Math.max(Math.abs(w), Math.abs(h)); w = m * Math.sign(w || 1); h = m * Math.sign(h || 1); }
  return { x: Math.min(a.x, a.x + w), y: Math.min(a.y, a.y + h), w: Math.abs(w), h: Math.abs(h) };
};
const entier = (r) => { const x = Math.round(r.x), y = Math.round(r.y); return { x, y, w: Math.round(r.x + r.w) - x, h: Math.round(r.y + r.h) - y }; };
const dansImage = (r) => { const x = borne(r.x, 0, D.l), y = borne(r.y, 0, D.h); return { x, y, w: borne(r.x + r.w, 0, D.l) - x, h: borne(r.y + r.h, 0, D.h) - y }; };
const modeSel = (e) => (e.shiftKey ? "ajouter" : e.altKey ? "retirer" : R.smode);
function ouvrirGeste(p, e) {
  const k = calque();
  if (!k.visible) { dire("Ce calque est masqué. Affichez-le pour le modifier."); return null; }
  const base = k.toile;
  k.toile = copie(base);
  return { k, base, texte: k.texte, p, couleur: e.button === 2 ? C.deux : C.un, autre: e.button === 2 ? C.un : C.deux, alpha: (e.button === 2 ? C.adeux : C.aun) / 255, aautre: (e.button === 2 ? C.aun : C.adeux) / 255 };
}
const finir = (nom) => { inscrire(D, nom); montrer(); };

// [OUT-02]
function pointe(couleur) {
  const t = Math.max(1, R.taille), s = Math.ceil(t) + 2, b = nouvelleToile(s, s), c = b.getContext("2d");
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, t / 2), d = Math.min(0.97, R.durete / 100), [r, v, n] = deHex(couleur);
  g.addColorStop(0, `rgb(${r} ${v} ${n})`);
  g.addColorStop(d, `rgb(${r} ${v} ${n})`);
  for (let i = 1; i <= 4; i++) g.addColorStop(d + ((1 - d) * i) / 4, `rgb(${r} ${v} ${n} / ${(1 - i / 4) ** 2})`);
  c.fillStyle = g;
  c.fillRect(0, 0, s, s);
  return b;
}
const TRAIT = (nom, plus = {}) => ({
  debut(p, e) {
    if (plus.source && !tampon) { dire("Ctrl + clic pour choisir d'abord l'endroit à copier."); return null; }
    const g = ouvrirGeste(p, e);
    if (!g) return null;
    g.trait = nouvelleToile(D.l, D.h);
    g.pointe = pointe(g.couleur);
    g.der = p;
    g.reste = 0;
    if (plus.source) { g.ecart = { x: tampon.x - p.x, y: tampon.y - p.y }; g.matiere = g.base; }
    if (plus.recolore) {
      const im = ctx2(g.base).getImageData(0, 0, D.l, D.h), q = im.data, de = deHex(g.autre), vers = deHex(g.couleur), t = R.tol * 2.55;
      for (let i = 0; i < q.length; i += 4) {
        if (Math.max(Math.abs(q[i] - de[0]), Math.abs(q[i + 1] - de[1]), Math.abs(q[i + 2] - de[2])) > t) q[i + 3] = 0;
        else for (let k = 0; k < 3; k++) q[i + k] += vers[k] - de[k];
      }
      g.matiere = nouvelleToile(D.l, D.h);
      ctx2(g.matiere).putImageData(im, 0, 0);
      g.ecart = { x: 0, y: 0 };
    }
    tamponner(g, p);
    this.montre(g);
    return g;
  },
  bouge(g, p) {
    const d = Math.hypot(p.x - g.der.x, p.y - g.der.y), pas = Math.max(0.5, (R.taille * R.espacement) / 100);
    let q = pas - g.reste;
    for (; q <= d; q += pas) tamponner(g, { x: g.der.x + ((p.x - g.der.x) * q) / d, y: g.der.y + ((p.y - g.der.y) * q) / d, pression: p.pression });
    g.reste = d - (q - pas);
    g.der = p;
  },
  montre(g) {
    let t = g.trait;
    if (g.ecart) {
      t = copie(g.trait);
      const c = ctx2(t);
      c.globalCompositeOperation = "source-in";
      c.drawImage(g.matiere, -g.ecart.x, -g.ecart.y);
      if (plus.source) g.source = { x: g.der.x + g.ecart.x, y: g.der.y + g.ecart.y };
    }
    poser(D, g.k, g.base, (c) => {
      c.globalAlpha = plus.efface || plus.source ? R.opacite / 100 : g.alpha;
      c.globalCompositeOperation = plus.efface ? "destination-out" : plus.recolore || plus.source ? "source-over" : R.fusion;
      c.drawImage(t, 0, 0);
    });
  },
  fin: () => finir(nom),
});
function tamponner(g, p) {
  const c = g.trait.getContext("2d"), k = p.pression ?? 1, s = g.pointe.width * k;
  c.drawImage(g.pointe, p.x - s / 2, p.y - s / 2, s, s);
}

// [OUT-03]
const SELECTION = (nom, chemin) => ({
  debut: (p, e) => ({ p, pts: [p], mode: modeSel(e), libre: true }),
  bouge(g, p, e) { g.pts.push(p); g.q = p; g.apercu = chemin(g, e); },
  fin(g) {
    if (!g.q || Math.hypot(g.q.x - g.p.x, g.q.y - g.p.y) < 2 / D.z) { if (D.sel && g.mode === "remplacer") { D.sel = null; finir("Désélectionner"); } return; }
    D.sel = combiner(D, deChemin(g.apercu), g.mode);
    finir(nom);
  },
});
const cheminRect = (g, e) => { const r = dansImage(entier(boiteDe(g.p, g.q, e.ctrlKey))), p = new Path2D(); p.rect(r.x, r.y, r.w, r.h); return p; };
const cheminEllipse = (g, e) => { const r = boiteDe(g.p, g.q, e.ctrlKey), p = new Path2D(); p.ellipse(r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2, 0, 0, 7); return p; };
const cheminLasso = (g) => { const p = new Path2D(); g.pts.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y))); p.closePath(); return p; };

function tracerLigne(c, g, a, b, droit) {
  const t = R.trait, d = Math.hypot(b.x - a.x, b.y - a.y);
  let n = Math.atan2(b.y - a.y, b.x - a.x);
  if (droit) n = (Math.round((n * 12) / Math.PI) * Math.PI) / 12;
  const x = a.x + d * Math.cos(n), y = a.y + d * Math.sin(n), k = (R.courbure / 100) * d * 0.6, mx = (a.x + x) / 2 + k * Math.sin(n), my = (a.y + y) / 2 - k * Math.cos(n);
  const u = Math.atan2(y - my, x - mx), fl = R.trace === "fleche", q = Math.min(d, t * 3.4);
  c.strokeStyle = c.fillStyle = g.couleur;
  c.lineWidth = t; c.lineJoin = c.lineCap = "round";
  c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, fl ? x - q * 0.7 * Math.cos(u) : x, fl ? y - q * 0.7 * Math.sin(u) : y); c.stroke();
  if (fl) { c.beginPath(); c.lineWidth = t / 3; c.moveTo(x, y); for (const s of [0.5, -0.5]) c.lineTo(x - q * Math.cos(u + s), y - q * Math.sin(u + s)); c.closePath(); c.fill(); c.stroke(); }
}
function tracerForme(c, g, a, b, carre) {
  const r = boiteDe(a, b, carre), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  const poly = (l) => { l.forEach(([x, y], i) => (i ? c.lineTo(r.x + x * r.w, r.y + y * r.h) : c.moveTo(r.x + x * r.w, r.y + y * r.h))); c.closePath(); };
  c.lineWidth = R.trait; c.lineJoin = "round";
  c.beginPath();
  if (R.forme === "rect") c.rect(r.x, r.y, r.w, r.h);
  else if (R.forme === "arrondi") c.roundRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) * 0.18);
  else if (R.forme === "ellipse") c.ellipse(cx, cy, r.w / 2, r.h / 2, 0, 0, 7);
  else if (R.forme === "triangle") poly([[0.5, 0], [1, 1], [0, 1]]);
  else if (R.forme === "losange") poly([[0.5, 0], [1, 0.5], [0.5, 1], [0, 0.5]]);
  else poly(Array.from({ length: 10 }, (_, i) => { const q = i % 2 ? 0.2 : 0.5, n = (i * Math.PI) / 5 - Math.PI / 2; return [0.5 + q * Math.cos(n), 0.5 + q * Math.sin(n)]; }));
  if (R.rempli !== "contour") { c.fillStyle = R.rempli === "deux" ? avecAlpha(g.autre, g.aautre * 255) : g.couleur; if (R.rempli === "plein") c.globalAlpha = g.alpha; c.fill(); }
  c.globalAlpha = g.alpha; c.strokeStyle = g.couleur;
  if (R.rempli !== "plein") c.stroke();
}

const curs = { taille: ["taille", "Taille", 1, 300, "px"], durete: ["durete", "Dureté", 0, 100, "%"], opacite: ["opacite", "Opacité", 1, 100, "%"], tol: ["tol", "Tolérance", 0, 100, "%"], espacement: ["espacement", "Espacement", 1, 100, "%"], courbure: ["courbure", "Courbure", -100, 100, "%"], trait: ["trait", "Épaisseur", 1, 60, "px"], ptexte: ["ptexte", "Taille", 8, 300, "px"], contour: ["contour", "Contour", 0, 30, "px"] };
const FUSION = ["fusion", "Fusion", MODES, "liste"];
const MODESEL = ["smode", null, { remplacer: "Remplacer", ajouter: "Ajouter", retirer: "Retirer" }];
const FORMES = { rect: "Rectangle", arrondi: "Rectangle arrondi", ellipse: "Ellipse", triangle: "Triangle", losange: "Losange", etoile: "Étoile" };
const TRACE = (dessin, nom, parAlpha) => ({
  debut: ouvrirGeste,
  bouge(g, p, e) { g.q = p; g.carre = e.ctrlKey; },
  montre(g) {
    if (!g.q) return;
    const t = nouvelleToile(D.l, D.h);
    dessin(ctx2(t), g, g.p, g.q, g.carre);
    poser(D, g.k, g.base, (c) => { if (parAlpha) c.globalAlpha = g.alpha; c.globalCompositeOperation = R.fusion; c.drawImage(t, 0, 0); });
  },
  fin(g) { g.q ? finir(nom()) : annulerGeste(g); },
});
// [OUT-04]
const OUTILS = {
  rect: { nom: "Sélection rectangle", touche: "S", ic: '<path d="M4 8V4h4M12 4h.01M16 4h4v4M20 12v.01M20 16v4h-4M12 20h.01M8 20H4v-4M4 12v.01"/>', opts: [MODESEL], aide: "Glissez pour sélectionner. Maj ajoute, Alt retire, Ctrl fait un carré.", ...SELECTION("Sélection rectangle", cheminRect) },
  ellipse: { nom: "Sélection ellipse", ic: '<circle cx="12" cy="12" r="8.500" stroke-dasharray="3.200 3.200"/>', opts: [MODESEL], aide: "Glissez pour sélectionner. Ctrl fait un cercle.", ...SELECTION("Sélection ellipse", cheminEllipse) },
  lasso: { nom: "Lasso", touche: "L", ic: '<path d="M8 16.500C4.500 15.500 3 13 3 10.500 3 7 7 4 12 4s9 2.800 9 6.300-4 6.200-9 6.200c-1 0-2-.1-2.800-.3"/><circle cx="7.500" cy="17" r="2"/><path d="M7 19c0 1.500-1 2.500-2.500 2.500"/>', opts: [MODESEL], aide: "Entourez la zone à sélectionner.", ...SELECTION("Lasso", cheminLasso) },
  baguette: { nom: "Baguette magique", touche: "W", ic: '<path d="M4 20 14.500 9.500M17 3v4M15 5h4M20 11v3M18.500 12.500h3M10 3v2.500M8.800 4.200h2.500"/>', opts: [MODESEL, curs.tol, ["contigu", "Zone contiguë"]], aide: "Cliquez sur une couleur pour sélectionner la zone.",
    debut(p, e) {
      const x = Math.floor(p.x), y = Math.floor(p.y);
      if (x < 0 || y < 0 || x >= D.l || y >= D.h) return null;
      if (D.sale) composer(D);
      const s = deMasque(zone(ctx2(D.compo).getImageData(0, 0, D.l, D.h).data, D.l, D.h, x, y, R.tol, R.contigu), D.l, D.h);
      D.sel = combiner(D, s, modeSel(e));
      finir("Baguette magique");
      return null;
    } },
  deplacer: { nom: "Déplacer les pixels", touche: "M", sep: true, ic: '<path d="M12 3v18M3 12h18M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500M5.500 9.500 3 12l2.500 2.500M18.500 9.500 21 12l-2.500 2.500"/>', opts: [], aide: "Glissez pour déplacer le calque, ou seulement la sélection.",
    debut(p, e) { const g = ouvrirGeste(p, e); if (g) { g.sel = D.sel; g.garde = true; } return g; },
    bouge(g, p) { g.dx = Math.round(p.x - g.p.x); g.dy = Math.round(p.y - g.p.y); },
    montre(g) {
      const c = ctx2(g.k.toile), { dx = 0, dy = 0 } = g;
      c.clearRect(0, 0, D.l, D.h);
      if (g.sel) {
        c.save(); c.drawImage(g.base, 0, 0); c.clip(g.sel.plein, "evenodd"); c.clearRect(0, 0, D.l, D.h); c.restore();
        D.sel = decaler(g.sel, dx, dy);
        c.save(); c.clip(D.sel.plein, "evenodd"); c.drawImage(g.base, dx, dy); c.restore();
      } else if (g.texte) { g.k.texte = { ...g.texte, x: g.texte.x + dx, y: g.texte.y + dy }; dessinerTexte(g.k); }
      else c.drawImage(g.base, dx, dy);
      D.sale = true;
    },
    fin(g) { if (!g.dx && !g.dy) return annulerGeste(g); if (g.sel) g.k.texte = null; finir(g.sel ? "Déplacer la sélection" : "Déplacer le calque"); } },
  rogner: { nom: "Recadrer", touche: "C", ic: '<path d="M7 2v15h15M2 7h15v15"/>', opts: [], aide: "Tracez le nouveau cadre, puis Entrée.",
    debut: (p) => ({ p, libre: true }),
    bouge(g, p, e) { rogne = dansImage(entier(boiteDe(g.p, p, e.ctrlKey))); },
    fin() { if (rogne && (rogne.w < 2 || rogne.h < 2)) rogne = null; montrerRogne(); } },
  main: { nom: "Main", touche: "H", ic: '<path d="M7 12V6.500a1.500 1.500 0 0 1 3 0V11M10 10.500v-6a1.500 1.500 0 0 1 3 0v6M13 10.500V6a1.500 1.500 0 0 1 3 0v6M16 9.500a1.500 1.500 0 0 1 3 0V15a6 6 0 0 1-6 6h-1c-2.500 0-4-1.200-5-3l-3-5a1.500 1.500 0 0 1 2.600-1.500L7 13"/>', opts: [], aide: "Glissez pour vous déplacer dans l'image. Raccourci : Espace." },
  zoom: { nom: "Zoom", touche: "Z", ic: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="m20.500 20.500-5-5M10.500 8v5M8 10.500h5"/>', opts: [], aide: "Clic pour agrandir, clic droit pour réduire. Partout : Ctrl + molette.",
    debut(p, e, v) { zoomer(D.z * (e.button === 2 || e.altKey ? 1 / 1.5 : 1.5), v.x, v.y); return null; } },
  pinceau: { nom: "Pinceau", touche: "B", sep: true, rond: true, ic: '<path d="M20 4 11 13M11 13l-2.500-.5C6 12.500 5 14.500 5 16.500c0 1.500-.8 2.500-2 3 4 1.200 8.500.2 8.500-3.500z"/>', opts: [curs.taille, curs.durete, curs.espacement, FUSION], aide: "Clic gauche : couleur principale. Clic droit : secondaire. Crochets [ ] : taille.", ...TRAIT("Pinceau") },
  crayon: { nom: "Crayon", touche: "P", ic: '<path d="m4 20 1-4.500L16.500 4a2 2 0 0 1 3 0l.5.500a2 2 0 0 1 0 3L8.500 19z M14.500 6l3.500 3.500"/>', opts: [FUSION], aide: "Dessine pixel par pixel.",
    debut(p, e) { const g = ouvrirGeste(p, e); if (!g) return null; g.trait = nouvelleToile(D.l, D.h); g.der = p; this.bouge(g, p); this.montre(g); return g; },
    bouge(g, p) {
      const c = g.trait.getContext("2d"), n = Math.max(1, Math.ceil(Math.max(Math.abs(p.x - g.der.x), Math.abs(p.y - g.der.y))));
      c.fillStyle = g.couleur;
      for (let i = 0; i <= n; i++) c.fillRect(Math.floor(g.der.x + ((p.x - g.der.x) * i) / n), Math.floor(g.der.y + ((p.y - g.der.y) * i) / n), 1, 1);
      g.der = p;
    },
    montre(g) { poser(D, g.k, g.base, (c) => { c.globalAlpha = g.alpha; c.globalCompositeOperation = R.fusion; c.drawImage(g.trait, 0, 0); }); },
    fin: () => finir("Crayon") },
  gomme: { nom: "Gomme", touche: "E", rond: true, ic: '<path d="m8.500 20-5-5a1.500 1.500 0 0 1 0-2L13 3.500a1.500 1.500 0 0 1 2 0l5.500 5.500a1.500 1.500 0 0 1 0 2L11.500 20zM20 20H8.500M8.500 8l7.500 7.500"/>', opts: [curs.taille, curs.durete, curs.opacite], aide: "Efface jusqu'à la transparence.", ...TRAIT("Gomme", { efface: true }) },
  tampon: { nom: "Tampon de clonage", touche: "J", rond: true, ic: '<path d="M4 20h16M5 16.500h14V14a1.500 1.500 0 0 0-1.500-1.500H14c0-2 1.500-3 1.500-5.500a3.500 3.500 0 0 0-7 0c0 2.500 1.500 3.500 1.500 5.500H6.500A1.500 1.500 0 0 0 5 14z"/>', opts: [curs.taille, curs.durete, curs.opacite], aide: "Ctrl + clic choisit la source, puis peignez pour la recopier.", ...TRAIT("Tampon de clonage", { source: true }) },
  remplir: { nom: "Remplissage", touche: "F", ic: '<path d="m11 3 8.500 8.500L12 19a2 2 0 0 1-3 0l-5.500-5.500a2 2 0 0 1 0-3L11 3zM3 12h16M21 16s1.500 2 1.500 3.200a1.500 1.500 0 0 1-3 0C19.500 18 21 16 21 16z"/>', opts: [curs.tol, ["contigu", "Zone contiguë"], FUSION], aide: "Remplit la zone cliquée.",
    debut(p, e) {
      const x = Math.floor(p.x), y = Math.floor(p.y);
      if (x < 0 || y < 0 || x >= D.l || y >= D.h) return null;
      const g = ouvrirGeste(p, e);
      if (!g) return null;
      const m = zone(ctx2(g.base).getImageData(0, 0, D.l, D.h).data, D.l, D.h, x, y, R.tol, R.contigu), t = nouvelleToile(D.l, D.h), c = ctx2(t), im = c.createImageData(D.l, D.h), [r, v, b] = deHex(g.couleur);
      for (let i = 0; i < m.length; i++) if (m[i]) { im.data[i * 4] = r; im.data[i * 4 + 1] = v; im.data[i * 4 + 2] = b; im.data[i * 4 + 3] = 255; }
      c.putImageData(im, 0, 0);
      poser(D, g.k, g.base, (q) => { q.globalAlpha = g.alpha; q.globalCompositeOperation = R.fusion; q.drawImage(t, 0, 0); });
      g.k.texte = null;
      finir("Remplissage");
      return null;
    } },
  degrade: { nom: "Dégradé", touche: "G", ic: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M8 5v14M12 5v14" /><path d="M16 8v.01M16 12v.01M16 16v.01"/>', opts: [["degrade", null, { lineaire: "Linéaire", radial: "Radial" }], ["versVide", "Vers la transparence"], FUSION], aide: "Glissez du début à la fin du dégradé.",
    debut: ouvrirGeste,
    bouge(g, p) { g.q = p; },
    montre(g) {
      if (!g.q) return;
      poser(D, g.k, g.base, (c) => {
        const { p: a, q: b } = g, d = R.degrade === "radial" ? c.createRadialGradient(a.x, a.y, 0, a.x, a.y, Math.max(1, Math.hypot(b.x - a.x, b.y - a.y))) : c.createLinearGradient(a.x, a.y, b.x, b.y);
        d.addColorStop(0, avecAlpha(g.couleur, g.alpha * 255));
        d.addColorStop(1, R.versVide ? g.couleur + "00" : avecAlpha(g.autre, g.aautre * 255));
        c.globalCompositeOperation = R.fusion; c.fillStyle = d; c.fillRect(0, 0, D.l, D.h);
      });
    },
    fin(g) { g.q ? finir("Dégradé") : annulerGeste(g); } },
  pipette: { nom: "Pipette", touche: "K", ic: '<path d="m13 7 4 4M11.500 8.500 4 16v4h4l7.500-7.500M14 6l2.500-2.500a2.100 2.100 0 0 1 3 0l1 1a2.100 2.100 0 0 1 0 3L18 10z"/>', opts: [], aide: "Clic : couleur principale. Clic droit : secondaire.",
    debut(p, e) { const g = { libre: true, cible: e.button === 2 ? "deux" : "un" }; this.bouge(g, p); return g; },
    bouge(g, p) {
      const x = Math.floor(p.x), y = Math.floor(p.y);
      if (x < 0 || y < 0 || x >= D.l || y >= D.h) return;
      if (D.sale) composer(D);
      const q = ctx2(D.compo).getImageData(x, y, 1, 1).data;
      if (q[3]) choisirCouleur(versHex(q[0], q[1], q[2]), g.cible, q[3]);
    },
    fin() {} },
  texte: { nom: "Texte", touche: "T", sep: true, ic: '<path d="M5 7V4.500h14V7M12 4.500v15M9 19.500h6"/>', opts: [["police", "Police", POLICES, "liste"], curs.ptexte, ["gras", "Gras"], ["italique", "Italique"], ["ombre", "Ombre"], curs.contour], aide: "Cliquez pour écrire. Un texte reste modifiable : recliquez dessus. Le contour prend la couleur secondaire.",
    debut(p) {
      const i = D.calques.findLastIndex((k) => k.visible && k.texte && p.x > k.texte.x - 8 && p.y > k.texte.y && p.x < k.texte.x + k.texte.w + 8 && p.y < k.texte.y + k.texte.h);
      ecrire(i, p);
      return null;
    } },
  ligne: { nom: "Ligne et flèche", touche: "I", ic: '<path d="M4 19C8 8 14 17 20 5"/><circle cx="4" cy="19" r="1.600"/><circle cx="20" cy="5" r="1.600"/>', opts: [["trace", null, { fleche: "Flèche", ligne: "Ligne" }], curs.trait, curs.courbure, FUSION], aide: "Glissez pour tracer. Ctrl aligne la ligne.", ...TRACE(tracerLigne, () => (R.trace === "fleche" ? "Flèche" : "Ligne"), true) },
  formes: { nom: "Formes", touche: "O", ic: '<rect x="3" y="3.500" width="10" height="10" rx="1.500"/><circle cx="14.500" cy="15" r="6"/>', opts: [["forme", "Forme", FORMES, "liste"], curs.trait, ["rempli", null, { contour: "Contour", plein: "Plein", deux: "Les deux" }], FUSION], aide: "Glissez pour tracer. Ctrl garde les proportions. « Les deux » remplit avec la couleur secondaire.", ...TRACE(tracerForme, () => FORMES[R.forme]) },
  decalersel: { nom: "Déplacer la sélection", ic: '<path d="m5 3 6.500 15 2-6 6-2z"/><path d="M17 17v5M14.500 19.500h5"/>', opts: [], aide: "Déplace le contour de la sélection, sans toucher à l'image.",
    debut(p) { if (!D.sel) { dire("Faites d'abord une sélection."); return null; } return { p, sel: D.sel, garde: true, libre: true }; },
    bouge(g, p) { g.dx = Math.round(p.x - g.p.x); g.dy = Math.round(p.y - g.p.y); D.sel = decaler(g.sel, g.dx, g.dy); },
    fin(g) { if (g.dx || g.dy) finir("Déplacer la sélection"); } },
  recolorier: { nom: "Recolorier", touche: "R", rond: true, ic: '<circle cx="9" cy="14.500" r="5.500"/><path d="M12 5.500a5.500 5.500 0 1 1 5 8.900M4.500 7.500C4.500 5 6 3.500 8.500 3.500M6.800 1.800l1.700 1.700-1.700 1.700"/>', opts: [curs.taille, curs.durete, curs.tol], aide: "Peint la couleur principale à la place de la couleur secondaire. Prenez celle-ci d'abord avec la pipette, au clic droit.", ...TRAIT("Recolorier", { recolore: true }) },
};

function choisirOutil(o) {
  terminerTexte();
  if (outil !== o) { rogne = null; montrerRogne(); }
  outil = o;
  for (const b of $("outils").querySelectorAll("button")) appuye(b, b.dataset.o === o);
  $("aide").textContent = OUTILS[o].aide;
  dessus.style.cursor = { main: "grab", zoom: "zoom-in", deplacer: "move", texte: "text" }[o] ?? (OUTILS[o].rond ? "none" : "crosshair");
  montrerReglages();
  rafraichir();
}
for (const o of ["rect", "deplacer", "lasso", "decalersel", "ellipse", "zoom", "baguette", "main", "remplir", "degrade", "pinceau", "gomme", "crayon", "pipette", "tampon", "recolorier", "texte", "ligne", "formes", "rogner"]) {
  const d = OUTILS[o];
  const b = el("button", { innerHTML: ic(d.ic), title: d.nom + (d.touche ? ` (${d.touche})` : ""), ariaLabel: d.nom, onclick: () => choisirOutil(o) });
  b.dataset.o = o;
  $("outils").append(b);
}

// [OUT-05]
function changer(k, v) {
  R[k] = v;
  if (edition && ["police", "ptexte", "gras", "italique", "ombre", "contour"].includes(k)) { Object.assign(edition.texte, { police: R.police, taille: R.ptexte, gras: R.gras, italique: R.italique, ombre: R.ombre, contour: R.contour }); majTexte(); }
  rafraichir();
}
function montrerReglages() {
  const d = OUTILS[outil];
  $("reglages").replaceChildren(el("strong", { textContent: d.nom }), ...d.opts.map(([k, nom, a, b, u]) => {
    if (b === "liste") return el("label", {}, nom, el("select", { onchange: (e) => changer(k, e.target.value) }, ...Object.entries(a).map(([v, t]) => el("option", { value: v, textContent: t, selected: R[k] === v }))));
    if (typeof a === "object") return el("div", { className: "segment", role: "group" }, ...Object.entries(a).map(([v, t]) => { const x = el("button", { textContent: t, onclick: () => { changer(k, v); montrerReglages(); } }); appuye(x, R[k] === v); return x; }));
    if (a === undefined) return el("label", {}, el("input", { type: "checkbox", checked: R[k], onchange: (e) => changer(k, e.target.checked) }), nom);
    const o = el("input", { type: "number", min: a, max: b, value: R[k], ariaLabel: nom + " en " + u, title: u }), log = b === 300;
    const vers = (v) => (log ? Math.sqrt((v - a) / (b - a)) * 100 : v), de = (v) => (log ? Math.round(a + (b - a) * (v / 100) ** 2) : +v);
    const i = el("input", { type: "range", min: log ? 0 : a, max: log ? 100 : b, value: vers(R[k]), oninput: (e) => { changer(k, de(+e.target.value)); o.value = R[k]; } });
    o.oninput = () => { if (o.value !== "") { changer(k, borne(Math.round(+o.value), a, b)); i.value = vers(R[k]); } };
    o.onblur = () => (o.value = R[k]);
    return el("label", {}, nom, i, o);
  }));
}

// [TXT-02]
function ecrire(i, p) {
  if (i >= 0) {
    D.actif = i;
    const k = calque();
    edition = k; k.toile = copie(k.toile); k.texte = { ...k.texte };
    Object.assign(R, { police: k.texte.police, ptexte: k.texte.taille, gras: k.texte.gras, italique: !!k.texte.italique, ombre: !!k.texte.ombre, contour: k.texte.contour ?? 0 });
  } else {
    edition = nouveauCalque("Texte", D.l, D.h, { texte: { contenu: "", x: Math.round(p.x), y: Math.round(p.y - R.ptexte * 0.6), taille: R.ptexte, police: R.police, gras: R.gras, italique: R.italique, ombre: R.ombre, contour: R.contour, bord: C.deux, couleur: C.un, alpha: C.aun, w: 0, h: 0 } });
    D.actif = D.calques.push(edition) - 1;
    edition.neuf = true;
  }
  const s = $("saisie");
  s.value = edition.avant = edition.texte.contenu;
  s.hidden = false;
  if (!edition.neuf) { const { couleur, bord, alpha } = edition.texte; C.deux = bord ?? C.deux; choisirCouleur(couleur, "un", alpha ?? 255); }
  montrerReglages(); montrerCalques(); majTexte();
  setTimeout(() => s.focus());
}
function majTexte() {
  edition.texte.contenu = $("saisie").value;
  dessinerTexte(edition);
  D.sale = true;
  rafraichir();
}
function placerSaisie() {
  if (!edition) return;
  const t = edition.texte, z = D.z;
  $("saisie").style.cssText = `left:${D.x + t.x * z}px;top:${D.y + t.y * z}px;width:${Math.max(t.w, t.taille * 1.5) * z + 8}px;height:${Math.max(t.h, t.taille * 1.2) * z}px;font:${t.italique ? "italic " : ""}${t.gras ? 700 : 400} ${t.taille * z}px/1.2 ${t.police};caret-color:${t.couleur}`;
}
function terminerTexte() {
  if (!edition) return;
  const k = edition, t = k.texte.contenu.trim(), neuf = k.neuf;
  edition = null;
  $("saisie").hidden = true;
  delete k.neuf; delete k.avant;
  if (!t) {
    if (D.calques.length > 1) { D.calques.splice(D.calques.indexOf(k), 1); D.actif = Math.max(0, D.actif - 1); }
    neuf ? montrer() : finir("Supprimer le texte");
    return;
  }
  if (neuf || k.nom.startsWith("Texte")) k.nom = "Texte : " + t.split("\n")[0].slice(0, 24);
  finir(neuf ? "Ajouter un texte" : "Modifier le texte");
}
$("saisie").oninput = majTexte;
$("saisie").onkeydown = (e) => { e.stopPropagation(); if (e.key === "Escape" || (e.key === "Enter" && e.ctrlKey)) { e.preventDefault(); terminerTexte(); } };

// [GES-01]
const doigts = new Map();
let pince = null;
const lieu = (e) => { const b = scene.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
const versImage = (e) => { const v = lieu(e); return { x: (v.x - D.x) / D.z, y: (v.y - D.y) / D.z, pression: e.pointerType === "pen" ? borne(0.25 + e.pressure * 1.1, 0.25, 1) : 1 }; };
function annulerGeste(g) {
  if (g.base) { g.k.toile = g.base; g.k.texte = g.texte; }
  if (g.garde) D.sel = g.sel;
  D.sale = true;
  rafraichir();
}
function abandonner() { if (geste) { const g = geste; geste = null; annulerGeste(g); } }
dessus.oncontextmenu = (e) => e.preventDefault();
dessus.onpointerdown = (e) => {
  fermerVolets();
  if (!D || effet) return;
  if (!edition) document.activeElement?.blur();
  doigts.set(e.pointerId, lieu(e));
  try { dessus.setPointerCapture(e.pointerId); } catch {}
  if (doigts.size === 2) { abandonner(); const [a, b] = [...doigts.values()]; pince = { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; return; }
  if (e.button === 1 || espace || outil === "main") { e.preventDefault(); geste = { main: lieu(e) }; dessus.style.cursor = "grabbing"; return; }
  if (edition) return terminerTexte();
  const p = versImage(e);
  if (outil === "tampon" && e.ctrlKey) { tampon = p; return rafraichir(); }
  geste = OUTILS[outil].debut(p, e, lieu(e));
  if (geste?.k && outil !== "deplacer") geste.k.texte = null;
  rafraichir();
};
dessus.onpointermove = (e) => {
  if (!D) return;
  if (doigts.has(e.pointerId)) doigts.set(e.pointerId, lieu(e));
  if (pince && doigts.size === 2) {
    const [a, b] = [...doigts.values()], d = Math.hypot(a.x - b.x, a.y - b.y), x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    D.x += x - pince.x; D.y += y - pince.y;
    zoomer((D.z * d) / Math.max(1, pince.d), x, y);
    pince = { d, x, y };
    return;
  }
  const p = versImage(e);
  curseur = p;
  $("position").textContent = p.x >= 0 && p.y >= 0 && p.x < D.l && p.y < D.h ? `${Math.floor(p.x)}, ${Math.floor(p.y)}` : "";
  if (geste?.main) {
    const v = lieu(e);
    D.x += v.x - geste.main.x; D.y += v.y - geste.main.y; D.ajuste = false; geste.main = v;
  } else if (geste) {
    const o = OUTILS[outil], suite = e.getCoalescedEvents?.() ?? [];
    for (const q of suite.length ? suite : [e]) o.bouge(geste, versImage(q), e);
    if (!geste.libre) o.montre(geste);
  }
  rafraichir();
};
const lacher = (e) => {
  doigts.delete(e.pointerId);
  if (pince) { if (!doigts.size) pince = null; return; }
  if (!geste) return;
  const g = geste;
  geste = null;
  if (g.main) return choisirOutil(outil);
  e.type === "pointercancel" ? annulerGeste(g) : OUTILS[outil].fin(g);
  rafraichir();
};
dessus.onpointerup = dessus.onpointercancel = lacher;
dessus.onpointerleave = () => { curseur = null; $("position").textContent = ""; rafraichir(); };

// [IMG-01]
function transformer(nom, l, h, f) {
  for (const k of D.calques) {
    const t = nouvelleToile(l, h), c = ctx2(t);
    c.imageSmoothingQuality = "high";
    f(c);
    c.drawImage(k.toile, 0, 0);
    k.toile = t;
    k.texte = null;
  }
  Object.assign(D, { l, h, sel: null });
  finir(nom);
  ajuster();
}
function montrerRogne() {
  $("bandeau").hidden = !rogne;
  if (rogne) $("bandeau").firstElementChild.textContent = `${rogne.w} × ${rogne.h} px`;
  rafraichir();
}
function rognerImage() {
  if (!rogne) return;
  const { x, y, w, h } = rogne;
  rogne = null;
  const textes = D.calques.map((k) => k.texte && { ...k.texte, x: k.texte.x - x, y: k.texte.y - y });
  transformer("Recadrer", w, h, (c) => c.translate(-x, -y));
  D.calques.forEach((k, i) => (k.texte = textes[i]));
  D.hist[D.hi].calques.forEach((k, i) => (k.texte = textes[i]));
  montrerRogne();
}
$("roui").onclick = rognerImage;
$("rnon").onclick = () => { rogne = null; montrerRogne(); };
function redimensionner() {
  const r = D.l / D.h, l = el("input", { type: "number", min: 1, max: 4096, value: D.l }), h = el("input", { type: "number", min: 1, max: 4096, value: D.h }), v = el("input", { type: "checkbox", checked: true });
  l.oninput = () => v.checked && (h.value = Math.round(l.value / r));
  h.oninput = () => v.checked && (l.value = Math.round(h.value * r));
  boite("Redimensionner l'image", [champ("Largeur (px)", l), champ("Hauteur (px)", h), champ("Garder les proportions", v)], [["Annuler"], ["Redimensionner", () => {
    const a = borne(Math.round(l.value) || D.l, 1, 4096), b = borne(Math.round(h.value) || D.h, 1, 4096), x = D.l, y = D.h;
    transformer("Redimensionner", a, b, (c) => c.scale(a / x, b / y));
  }, 1]]);
}

// [IMG-02]
function ajouterDocument(d) { terminerTexte(); docs.push(d); activer(d); }
function activer(d) {
  terminerTexte(); fermerEffet(false);
  rogne = null; tampon = null;
  D = d;
  montrerRogne();
  if (D && !D.z) ajuster();
  montrer(); montrerZoom();
}
function nouvelle() {
  const l = el("input", { type: "number", min: 1, max: 4096, value: 1920 }), h = el("input", { type: "number", min: 1, max: 4096, value: 1080 });
  const f = el("select", {}, ...[["#ffffff", "Blanc"], ["", "Transparent"], [C.un, "Couleur principale"]].map(([value, textContent]) => el("option", { value, textContent })));
  const pre = el("select", { onchange: (e) => ([l.value, h.value] = e.target.value.split("x")) }, ...[["1920x1080", "Écran Full HD"], ["1280x720", "Miniature vidéo"], ["1080x1080", "Carré"], ["1200x630", "Image d'article"], ["512x512", "Icône"]].map(([value, textContent]) => el("option", { value, textContent })));
  boite("Nouvelle image", [champ("Modèle", pre), champ("Largeur (px)", l), champ("Hauteur (px)", h), champ("Fond", f)], [["Annuler"], ["Créer", () => {
    const a = borne(Math.round(l.value) || 800, 1, 4096), b = borne(Math.round(h.value) || 600, 1, 4096), k = nouveauCalque("Fond", a, b);
    if (f.value) { const c = ctx2(k.toile); c.fillStyle = f.value; c.fillRect(0, 0, a, b); }
    ajouterDocument(nouveauDocument("Sans titre", a, b, [k]));
  }, 1]]);
}
async function ouvrir(fichiers, enCalque) {
  for (const f of fichiers) {
    try {
      const i = await createImageBitmap(f), r = Math.min(1, 4096 / Math.max(i.width, i.height)), l = Math.max(1, Math.round(i.width * r)), h = Math.max(1, Math.round(i.height * r));
      if (enCalque && D) { const k = nouveauCalque("Image collée", D.l, D.h); ctx2(k.toile).drawImage(i, 0, 0, l, h); D.calques.splice(++D.actif, 0, k); finir("Coller"); choisirOutil("deplacer"); continue; }
      const k = nouveauCalque("Fond", l, h);
      ctx2(k.toile).drawImage(i, 0, 0, l, h);
      ajouterDocument(nouveauDocument(f.name || "Image collée", l, h, [k]));
      if (r < 1) dire(`Image réduite à ${l} × ${h} px, la limite de cette maquette.`);
    } catch { dire(`« ${f.name} » n'est pas une image lisible.`); }
  }
}
const parcourir = () => $("fichier").click();
$("fichier").onchange = (e) => { ouvrir([...e.target.files]); e.target.value = ""; };
$("vouvrir").onclick = parcourir;
$("vnouveau").onclick = nouvelle;
addEventListener("dragover", (e) => e.preventDefault());
addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files.length) ouvrir([...e.dataTransfer.files]); });
addEventListener("paste", (e) => { const f = [...e.clipboardData.files]; if (f.length && !edition) { ouvrir(f, true); } else if (!f.length && presse && !edition && !/INPUT|TEXTAREA/.test(e.target.tagName)) coller(); });
function fermer(d = D) {
  const f = () => { const i = docs.indexOf(d); docs.splice(i, 1); d === D ? activer(docs[Math.min(i, docs.length - 1)] ?? null) : montrer(); };
  if (!d) return;
  terminerTexte();
  d.modifie ? boite(`Fermer « ${d.nom} » ?`, [el("p", { textContent: "Vos modifications ne sont pas enregistrées." })], [["Annuler"], ["Fermer sans enregistrer", f, 1]]) : f();
}
function enregistrer() {
  terminerTexte();
  composer(D);
  const f = el("select", {}, ...[["image/png", "PNG, sans perte"], ["image/jpeg", "JPEG, pour les photos"], ["image/webp", "WebP, pour le web"]].map(([value, textContent]) => el("option", { value, textContent })));
  const q = el("input", { type: "range", min: 10, max: 100, value: 88 }), o = el("output"), poids = el("p"), rang = el("label", { className: "rang" }, "Qualité", o, q);
  const calculer = () => { rang.hidden = f.value === "image/png"; o.textContent = q.value + " %"; D.compo.toBlob((b) => b && (poids.textContent = `Poids du fichier : ${b.size > 1e6 ? (b.size / 1e6).toFixed(2).replace(".", ",") + " Mo" : Math.ceil(b.size / 1000) + " Ko"}`), f.value, q.value / 100); };
  f.onchange = q.oninput = calculer;
  calculer();
  boite("Enregistrer sous", [champ("Format", f), rang, poids, el("p", { textContent: "Ceci est une maquette : aucun fichier ne sera écrit." })], [["Fermer"]]);
}

// [CAL-01]
let presse = null;
function copier(couper) {
  const k = calque(), t = nouvelleToile(D.l, D.h), c = ctx2(t);
  if (D.sel) c.clip(D.sel.plein, "evenodd");
  c.drawImage(k.toile, 0, 0);
  presse = t;
  if (couper) effacer("Couper"); else dire("Copié.");
}
function effacer(nom = "Effacer") {
  const k = calque(), b = k.toile;
  k.toile = copie(b); k.texte = null;
  poser(D, k, b, () => {}, true);
  finir(nom);
}
function coller() {
  if (!presse) return dire("Rien à coller pour l'instant.");
  const k = nouveauCalque("Copie", D.l, D.h);
  ctx2(k.toile).drawImage(presse, 0, 0);
  D.calques.splice(++D.actif, 0, k);
  D.sel = null;
  finir("Coller");
}
const ajouterCalque = () => { D.calques.splice(++D.actif, 0, nouveauCalque(`Calque ${D.calques.length + 1}`, D.l, D.h)); finir("Ajouter un calque"); };
const dupliquer = () => { const k = calque(); D.calques.splice(++D.actif, 0, { ...k, id: ++numero, nom: k.nom + " (copie)" }); finir("Dupliquer le calque"); };
const supprimer = () => { if (D.calques.length < 2) return dire("Une image garde au moins un calque."); D.calques.splice(D.actif, 1); D.actif = Math.max(0, D.actif - 1); finir("Supprimer le calque"); };
function bouger(de, vers) { if (de === vers || vers < 0 || vers >= D.calques.length) return; D.calques.splice(vers, 0, D.calques.splice(de, 1)[0]); D.actif = vers; finir("Déplacer dans la pile"); }
function fusionner() {
  if (!D.actif) return dire("Il n'y a pas de calque en dessous.");
  const k = calque(), b = D.calques[D.actif - 1], t = copie(b.toile), c = ctx2(t);
  c.globalAlpha = k.opacite; c.globalCompositeOperation = k.mode;
  if (k.visible) c.drawImage(k.toile, 0, 0);
  b.toile = t; b.texte = null;
  D.calques.splice(D.actif--, 1);
  finir("Fusionner vers le bas");
}
function aplatir() { composer(D); const k = nouveauCalque("Fond", D.l, D.h); k.toile = copie(D.compo); D.calques = [k]; D.actif = 0; finir("Aplatir l'image"); }

const OEIL = '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', FERME = '<path d="M3 10s3 5 9 5 9-5 9-5M5.500 13.500 4 16M12 15v3M18.500 13.500 20 16"/>';
function vignette(t, l, h) {
  const v = nouvelleToile(l, h), r = Math.min(l / t.width, h / t.height), c = v.getContext("2d");
  c.imageSmoothingQuality = "high";
  c.drawImage(t, (l - t.width * r) / 2, (h - t.height * r) / 2, t.width * r, t.height * r);
  return v;
}
let tire = null;
// [CAL-02]
function montrerCalques() {
  const l = $("calques");
  l.replaceChildren(...(D?.calques ?? []).map((k, i) => {
    const nom = el("span", { textContent: k.nom });
    const r = el("div", { className: `calque${i === D.actif ? " on" : ""}${k.visible ? "" : " cache"}`, draggable: true },
      vignette(k.toile, 92, 64), nom);
    if (k.opacite < 1) r.append(el("small", { textContent: Math.round(k.opacite * 100) + " %" }));
    r.append(el("button", { innerHTML: ic(k.visible ? OEIL : FERME), title: k.visible ? "Masquer" : "Afficher", ariaLabel: k.visible ? "Masquer" : "Afficher", onclick: (e) => { e.stopPropagation(); k.visible = !k.visible; finir(k.visible ? "Afficher un calque" : "Masquer un calque"); } }));
    r.onclick = () => { if (D.actif !== i) { terminerTexte(); D.actif = i; montrerCalques(); } };
    nom.ondblclick = () => {
      const s = el("input", { type: "text", value: k.nom, maxLength: 60 }), ok = () => { if (s.value.trim() && s.value !== k.nom) { k.nom = s.value.trim(); finir("Renommer le calque"); } else montrerCalques(); };
      r.draggable = false; s.onblur = ok; s.onkeydown = (e) => { e.stopPropagation(); if (e.key === "Enter") s.blur(); if (e.key === "Escape") { s.value = k.nom; s.blur(); } };
      nom.replaceWith(s); s.select();
    };
    r.ondragstart = (e) => { tire = i; e.dataTransfer.effectAllowed = "move"; };
    r.ondragover = (e) => { if (tire !== null) { e.preventDefault(); r.classList.add("vise"); } };
    r.ondragleave = () => r.classList.remove("vise");
    r.ondrop = (e) => { if (tire !== null) { e.preventDefault(); e.stopPropagation(); const de = tire; tire = null; r.classList.remove("vise"); bouger(de, i); } };
    r.ondragend = () => (tire = null);
    return r;
  }).reverse());
  l.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  const k = calque();
  $("ktete").inert = !k;
  if (!k) return;
  $("kmode").value = k.mode;
  $("kopacite").value = k.opacite * 100;
  $("kop").textContent = Math.round(k.opacite * 100) + " %";
}
$("kmode").append(...Object.entries(MODES).map(([value, textContent]) => el("option", { value, textContent })));
$("kmode").onchange = (e) => { calque().mode = e.target.value; finir("Mode de fusion : " + MODES[e.target.value]); };
$("kopacite").oninput = (e) => { calque().opacite = e.target.value / 100; $("kop").textContent = e.target.value + " %"; D.sale = true; rafraichir(); };
$("kopacite").onchange = () => finir("Opacité du calque");
$("kboutons").append(...[
  ["Ajouter un calque", '<path d="M12 5v14M5 12h14"/>', ajouterCalque],
  ["Supprimer", '<path d="M4.500 7h15M9 7V4.500h6V7M6.500 7l1 13h9l1-13M10 11v5.500M14 11v5.500"/>', supprimer],
  ["Dupliquer", '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 5.500A2.500 2.500 0 0 0 13.500 4h-7A2.500 2.500 0 0 0 4 6.500v7A2.500 2.500 0 0 0 5.500 16"/>', dupliquer],
  ["Fusionner vers le bas", '<path d="M12 3v10M8 9.500l4 4 4-4M4 17h16M4 20.500h16"/>', fusionner],
  ["Monter", '<path d="m6 14 6-6 6 6"/>', () => bouger(D.actif, D.actif + 1)],
  ["Descendre", '<path d="m6 10 6 6 6-6"/>', () => bouger(D.actif, D.actif - 1)],
].map(([t, p, f]) => el("button", { innerHTML: ic(p), title: t, ariaLabel: t, onclick: () => D && (terminerTexte(), f()) })));

$("kboutons").append(el("button", { id: "kprop", innerHTML: ic('<path d="M14.500 6.500a4.500 4.500 0 0 1 5.800-1.700l-2.800 2.800 1 2 2 .8 2-2a4.500 4.500 0 0 1-6.300 5L9 20.500a2.100 2.100 0 0 1-3-3l7.500-7a4.500 4.500 0 0 1 1-4z" transform="translate(-1 0)"/>'), title: "Propriétés du calque (F4)", ariaLabel: "Propriétés du calque", onclick: () => proprietes() }));
function proprietes(v = $("ktete").hidden) { $("ktete").hidden = !v; appuye($("kprop"), v); montrerCalques(); }

// [PAN-01]
$("hboutons").append(...["bannuler", "bretablir"].map((i) => { const b = $(i).cloneNode(true); b.id = "h" + i; b.onclick = () => $(i).click(); return b; }));
function montrerHistorique() {
  const h = $("historique");
  h.replaceChildren(...(D?.hist ?? []).map((e, i) => el("button", { textContent: e.nom, className: i === D.hi ? "on" : i > D.hi ? "apres" : "", onclick: () => remonter(i) })));
  h.querySelector(".on")?.scrollIntoView({ block: "nearest" });
  $("bannuler").disabled = $("hbannuler").disabled = !D || D.hi < 1;
  $("bretablir").disabled = $("hbretablir").disabled = !D || D.hi >= D.hist.length - 1;
}
function remonter(i) { if (!D || effet) return; terminerTexte(); const l = D.l, h = D.h; allerA(D, i); if (l !== D.l || h !== D.h) ajuster(); montrer(); }
const annuler = () => { terminerTexte(); if (D) remonter(D.hi - 1); }, retablir = () => D && remonter(D.hi + 1);
$("bannuler").onclick = annuler;
$("bretablir").onclick = retablir;
const CROIX = ic('<path d="m6 6 12 12M18 6 6 18"/>');
function montrerOnglets() {
  $("onglets").replaceChildren(...docs.map((d) => {
    if (d.sale) composer(d);
    const o = el("div", { className: `onglet${d === D ? " on" : ""}${d.modifie ? " sale" : ""}` }, el("button", { role: "tab", onclick: () => d !== D && activer(d) }, vignette(d.compo, 52, 36), d.nom), el("button", { innerHTML: CROIX, ariaLabel: "Fermer " + d.nom, onclick: () => fermer(d) }));
    o.onauxclick = (e) => e.button === 1 && fermer(d);
    return o;
  }), el("button", { innerHTML: ic('<path d="M12 5v14M5 12h14"/>'), title: "Nouvelle image (Ctrl+N)", ariaLabel: "Nouvelle image", onclick: nouvelle }));
}
function montrer() {
  $("vide").hidden = !!D;
  $("dim").textContent = D ? `${D.l} × ${D.h} px` : "";
  montrerOnglets(); montrerCalques(); montrerHistorique(); rafraichir();
}
$("dim").onclick = () => D && redimensionner();
for (const [i, k, n, p] of [["poutils", "outils", "Outils", '<path d="m14 6 4-3 3 3-3 4M16 8 5 19.500a1.800 1.800 0 0 1-2.500-2.500L14 6"/>'], ["phist", "historique", "Historique", '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.500 2"/>'], ["pcalques", "calques", "Calques", '<path d="m12 3.500 9 5-9 5-9-5zM3.500 13l8.500 4.700 8.500-4.700"/>'], ["pcouleurs", "couleurs", "Couleurs", '<circle cx="12" cy="12" r="8.500"/><path d="M12 12V3.500M12 12l7.400 4.200M12 12l-7.400 4.200"/>']])
  $("bfens").append(el("button", { id: "b" + i, innerHTML: ic(p), title: n, ariaLabel: "Fenêtre " + n, onclick: () => basculerFen(k) }));
const basculerPanneaux = () => { $("app").classList.toggle("seul"); if (D?.ajuste) ajuster(); };
$("bpanneaux").onclick = basculerPanneaux;

// [FEN-01]
const FEN = { outils: "poutils", couleurs: "pcouleurs", calques: "pcalques", historique: "phist" };
const FLOTTANT = (() => {
  const bas = innerHeight - 62, haut = 184, court = innerHeight < 930, bref = innerWidth < 1320;
  return { outils: { bord: "g", x: 38, y: haut }, couleurs: { bord: "g", x: court ? 126 : 38, y: -62, plus: !bref }, historique: { bord: "d", x: 22, y: haut, l: 232, h: court ? 140 : 180 }, calques: { bord: "d", x: 22, y: -62, l: 232, h: Math.max(190, bas - haut - (court ? 140 : 180) - 10) } };
})();
const ANCRE = { outils: { ancre: "gauche", rang: 0 }, couleurs: { ancre: "droite", rang: 0 }, calques: { ancre: "droite", rang: 1 }, historique: { ancre: "droite", rang: 2 } };
const flottantes = () => structuredClone(FLOTTANT), ancrees = () => structuredClone(ANCRE);
let F = flottantes();
try { F = { ...F, ...JSON.parse(localStorage.getItem("blacklab-image-fenetres-2") ?? "{}") }; } catch {}
const garderFen = () => { try { localStorage.setItem("blacklab-image-fenetres-2", JSON.stringify(F)); } catch {} };
function situer(k) {
  const p = $(FEN[k]), f = F[k], l = p.offsetWidth, h = p.offsetHeight;
  const x = borne(f.bord === "d" ? innerWidth - l - f.x : f.x, 6, Math.max(6, innerWidth - l - 6)), y = borne(f.y < 0 ? innerHeight - h + f.y : f.y, 6, Math.max(6, innerHeight - Math.min(h, 60) - 6));
  p.style.left = x + "px";
  p.style.top = y + "px";
}
// [FEN-02]
function placerFenetres() {
  const petit = etroit.matches;
  for (const [k, i] of Object.entries(FEN).sort((a, b) => (F[a[0]].rang ?? 0) - (F[b[0]].rang ?? 0))) {
    const p = $(i), f = petit ? ANCRE[k] : F[k];
    p.hidden = !petit && !!F[k].ferme;
    if (k === "couleurs") { p.classList.toggle("plus", !!f.plus); $("cplus").textContent = f.plus ? "<< Moins" : "Plus >>"; $("cplus").setAttribute("aria-expanded", !!f.plus); }
    appuye($("b" + FEN[k]), !F[k].ferme);
    p.classList.toggle("replie", !petit && !!F[k].replie);
    p.querySelector(".plier").setAttribute("aria-expanded", !p.classList.contains("replie"));
    const ou = f.ancre ? $(f.ancre) : $("flottants");
    ou.append(p);
    if (f.ancre) p.style.cssText = "";
    else { if (f.l) { p.style.width = f.l + "px"; p.style.height = f.h + "px"; } situer(k); }
  }
  for (const q of ["gauche", "droite"]) $(q).classList.toggle("mince", [...$(q).children].filter((p) => !p.hidden).every((p) => p.id === "poutils"));
}
const disposer = (f) => { F = f; $("app").classList.remove("seul"); placerFenetres(); garderFen(); if (D) ajuster(); };
function marges() {
  const s = scene.getBoundingClientRect(), m = [0, 0];
  if (etroit.matches || $("app").classList.contains("seul")) return m;
  const libreH = s.width, avecC = libreH > 1300 || !F.couleurs.plus;
  for (const p of $("flottants").children) {
    if (p.hidden || (p.id === "pcouleurs" && !avecC)) continue;
    const r = p.getBoundingClientRect();
    if (r.left - s.left < (p.id === "pcouleurs" ? 130 : 60)) m[0] = Math.max(m[0], r.right - s.left);
    else if (s.right - r.right < 60) m[1] = Math.max(m[1], s.right - r.left);
  }
  if (regles()) m[0] = Math.max(m[0], REGLE);
  return s.width - m[0] - m[1] < 320 ? [0, 0] : m;
}
// [FEN-03]
function glisserFenetre(k) {
  const p = $(FEN[k]), t = p.querySelector("h2");
  let g = null;
  t.onpointerdown = (e) => {
    if (e.target.closest("button") || etroit.matches || e.button) return;
    const r = p.getBoundingClientRect();
    g = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, bouge: false };
    t.setPointerCapture(e.pointerId);
  };
  t.onpointermove = (e) => {
    if (!g) return;
    if (!g.bouge) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
      g.bouge = true;
      if (F[k].ancre) { F[k] = { x: 0, y: 0, bord: "g", replie: F[k].replie, plus: F[k].plus }; placerFenetres(); t.setPointerCapture(e.pointerId); }
      p.classList.add("tire");
      $("flottants").append(p);
      t.setPointerCapture(e.pointerId);
    }
    p.style.left = borne(e.clientX - g.dx, 6 - p.offsetWidth / 2, innerWidth - p.offsetWidth / 2) + "px";
    p.style.top = borne(e.clientY - g.dy, 6, innerHeight - 40) + "px";
    g.quai = e.clientX < 34 ? "gauche" : e.clientX > innerWidth - 34 ? "droite" : null;
    const z = $("repere");
    z.hidden = !g.quai;
    if (g.quai) {
      const q = $(g.quai).getBoundingClientRect(), a = $("corps").getBoundingClientRect(), l = q.width || p.offsetWidth;
      z.style.cssText = `top:${a.top}px;height:${a.height}px;width:${l}px;${g.quai === "gauche" ? "left" : "right"}:10px`;
    }
  };
  t.onpointerup = t.onpointercancel = (e) => {
    if (!g) return;
    const { bouge, quai } = g;
    g = null;
    $("repere").hidden = true;
    p.classList.remove("tire");
    if (!bouge) return;
    const r = p.getBoundingClientRect(), { l, h, replie, plus } = F[k];
    if (quai) {
      const autres = Object.keys(F).filter((a) => a !== k && F[a].ancre === quai && !F[a].ferme).sort((a, b) => F[a].rang - F[b].rang);
      const n = autres.findIndex((a) => { const b = $(FEN[a]).getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
      autres.splice(n < 0 ? autres.length : n, 0, k);
      F[k] = { ...F[k], ancre: quai, replie, plus: false };
      autres.forEach((a, i) => (F[a].rang = i));
    } else {
      const droite = r.left + r.width / 2 > innerWidth / 2;
      F[k] = { bord: droite ? "d" : "g", x: Math.round(droite ? innerWidth - r.right : r.left), y: Math.round(r.top + r.height / 2 > innerHeight / 2 ? r.bottom - innerHeight : r.top), l, h, replie, plus };
      if (F[k].y === 0) F[k].y = -1;
    }
    placerFenetres(); garderFen();
  };
  t.ondblclick = (e) => { if (!e.target.closest("button") && k !== "outils") plier(); };
  const plier = () => { F[k].replie = !F[k].replie; placerFenetres(); garderFen(); };
  p.querySelector(".plier").onclick = plier;
  p.querySelector(".clore").onclick = () => { if (etroit.matches) return basculerPanneaux(); F[k].ferme = true; placerFenetres(); garderFen(); };
  p.addEventListener("pointerup", (e) => {
    if (F[k].ancre || F[k].replie || etroit.matches || !p.style.height && !p.style.width) return;
    if (e.target === p && (p.offsetWidth !== F[k].l || p.offsetHeight !== F[k].h)) { const r = p.getBoundingClientRect(); Object.assign(F[k], { l: p.offsetWidth, h: p.offsetHeight, x: Math.round(F[k].bord === "d" ? innerWidth - r.right : r.left), y: Math.round(r.top) }); garderFen(); }
  });
}
$("cplus").onclick = () => { const f = etroit.matches ? ANCRE.couleurs : F.couleurs; f.plus = !f.plus; placerFenetres(); garderFen(); if (D?.ajuste) ajuster(); };
Object.keys(FEN).forEach(glisserFenetre);
const basculerFen = (k) => { $("app").classList.remove("seul"); F[k].ferme = !F[k].ferme; placerFenetres(); garderFen(); };
addEventListener("resize", placerFenetres);
new ResizeObserver(mesurer).observe(scene);

// [EFF-06]
function editeurCourbes(c, source, pret) {
  const t = el("canvas", { id: "courbe", width: 512, height: 512 }), x = t.getContext("2d"), K = { rvb: ["Toutes", "#ffffff"], r: ["Rouge", "#ff6b6b"], v: ["Vert", "#6ee07a"], b: ["Bleu", "#6ea8ff"] };
  const histo = [new Float32Array(64), new Float32Array(64), new Float32Array(64)];
  for (let i = 0; i < source.length; i += 16) if (source[i + 3]) for (let k = 0; k < 3; k++) histo[k][source[i + k] >> 2]++;
  let canal = "rvb", pris = null;
  const seg = el("div", { className: "segment" });
  const dessiner = () => {
    x.fillStyle = "#1b1b1b"; x.fillRect(0, 0, 512, 512);
    x.globalCompositeOperation = "lighter";
    histo.forEach((h, k) => { if (canal !== "rvb" && "rvb".indexOf(canal) !== k) return; const m = [...h].sort((a, b) => b - a)[2] || 1; x.fillStyle = ["#7a2a2a", "#2a6a34", "#2c4a86"][k]; h.forEach((n, i) => { const y = Math.min(1, n / m) * 440; x.fillRect(i * 8, 512 - y, 8, y); }); });
    x.globalCompositeOperation = "source-over";
    x.strokeStyle = "#fff2"; x.lineWidth = 1; x.beginPath();
    for (const i of [128, 256, 384]) { x.moveTo(i, 0); x.lineTo(i, 512); x.moveTo(0, i); x.lineTo(512, i); }
    x.stroke();
    for (const k of Object.keys(K)) {
      if (k !== canal && c[k].length < 3 && c[k][0][1] === 0 && c[k].at(-1)[1] === 255) continue;
      const f = courbe(c[k]);
      x.globalAlpha = k === canal ? 1 : 0.4; x.strokeStyle = K[k][1]; x.lineWidth = 4; x.beginPath();
      for (let i = 0; i < 256; i++) x.lineTo(i * 2, 510 - f(i) * 1.99);
      x.stroke();
    }
    x.globalAlpha = 1;
    for (const [a, b] of c[canal]) { x.beginPath(); x.arc(a * 2, 510 - b * 1.99, 9, 0, 7); x.fillStyle = "#1b1b1b"; x.fill(); x.strokeStyle = K[canal][1]; x.stroke(); }
    seg.replaceChildren(...Object.entries(K).map(([k, [n]]) => { const b = el("button", { textContent: n, onclick: () => { canal = k; dessiner(); } }); appuye(b, k === canal); return b; }));
  };
  const point = (e) => { const r = t.getBoundingClientRect(); return [Math.round(borne(((e.clientX - r.left) / r.width) * 255, 0, 255)), Math.round(borne(255 - ((e.clientY - r.top) / r.height) * 255, 0, 255))]; };
  t.oncontextmenu = (e) => e.preventDefault();
  t.onpointerdown = (e) => {
    const [a, b] = point(e), l = c[canal];
    let i = l.findIndex((q) => Math.hypot(q[0] - a, q[1] - b) < 16);
    if (e.button === 2) { if (i > 0 && i < l.length - 1) { l.splice(i, 1); dessiner(); pret(); } return; }
    if (i < 0) { i = l.findIndex((q) => q[0] > a); if (i < 1) return; l.splice(i, 0, [a, b]); }
    pris = i; t.setPointerCapture(e.pointerId); dessiner(); pret();
  };
  t.onpointermove = (e) => {
    if (pris === null) return;
    const [a, b] = point(e), l = c[canal];
    l[pris] = [borne(a, pris ? l[pris - 1][0] + 2 : 0, pris < l.length - 1 ? l[pris + 1][0] - 2 : 255), b];
    dessiner(); pret();
  };
  t.onpointerup = t.onpointercancel = () => (pris = null);
  dessiner();
  return [seg, t];
}

// [EFF-04]
function lancer([nom, params, f, , note]) {
  terminerTexte(); fermerEffet(false);
  const k = calque();
  if (!k.visible) return dire("Ce calque est masqué. Affichez-le pour le modifier.");
  const base = k.toile, courbes = params === "courbes" ? { rvb: [[0, 0], [255, 255]], r: [[0, 0], [255, 255]], v: [[0, 0], [255, 255]], b: [[0, 0], [255, 255]] } : null, vals = courbes ? [] : params.map((p) => p[3]), source = ctx2(base).getImageData(0, 0, D.l, D.h);
  k.toile = copie(base);
  let attente = false;
  const calculer = () => {
    attente = false;
    const im = new ImageData(new Uint8ClampedArray(source.data), D.l, D.h), t = nouvelleToile(D.l, D.h);
    courbes ? appliquerCourbes(im.data, courbes) : f(im.data, D.l, D.h, vals, deHex(C.un));
    ctx2(t).putImageData(im, 0, 0);
    poser(D, k, base, (c) => c.drawImage(t, 0, 0), true);
    rafraichir();
  };
  calculer();
  if (!params.length) { k.texte = null; return finir(nom); }
  const pret = () => { if (!attente) { attente = true; requestAnimationFrame(() => attente && effet && calculer()); } };
  const curseurs = courbes ? editeurCourbes(courbes, source.data, () => pret()) : params.map(([n, a, b], i) => { const o = el("output", { textContent: vals[i] }); return el("label", { className: "rang" }, n, o, el("input", { type: "range", min: a, max: b, value: vals[i], oninput: (e) => { vals[i] = +e.target.value; o.textContent = vals[i]; pret(); } })); });
  const avant = el("button", { textContent: "Voir l'original", title: "Maintenez appuyé pour comparer" });
  avant.onpointerdown = () => { poser(D, k, base, () => {}); rafraichir(); };
  avant.onpointerup = avant.onpointerleave = pret;
  effet = { k, base, nom };
  $("effet").replaceChildren(el("h2", { textContent: nom }), ...curseurs, el("p", { style: "margin:4px 0;color:var(--soft);font-size:13px", textContent: `${courbes ? "Cliquez pour ajouter un point, clic droit pour le retirer. " : note ? note + " " : ""}S'applique ${D.sel ? "à la sélection, sur le" : "au"} calque « ${k.nom} ».` }), el("div", { className: "pied" }, avant, el("button", { textContent: "Annuler", onclick: () => fermerEffet(false) }), el("button", { className: "fort", textContent: "Appliquer", onclick: () => { calculer(); fermerEffet(true); } })));
  $("effet").hidden = false;
  $("effet").style.cssText = "";
  { const h = $("effet").querySelector("h2"); let g = null; h.onpointerdown = (e) => { const r = $("effet").getBoundingClientRect(); g = [e.clientX - r.left, e.clientY - r.top]; h.setPointerCapture(e.pointerId); }; h.onpointermove = (e) => { if (g) $("effet").style.cssText = `right:auto;bottom:auto;left:${borne(e.clientX - g[0], 6, innerWidth - 80)}px;top:${borne(e.clientY - g[1], 6, innerHeight - 60)}px`; }; h.onpointerup = h.onpointercancel = () => (g = null); }
  $("effet").querySelector("input")?.focus();
}
function fermerEffet(garder) {
  if (!effet) return;
  const { k, base, nom } = effet;
  effet = null;
  $("effet").hidden = true;
  if (garder) { k.texte = null; finir(nom); } else { k.toile = base; D.sale = true; rafraichir(); }
}

// [MEN-01]
const toutSel = () => { const p = new Path2D(); p.rect(0, 0, D.l, D.h); D.sel = deChemin(p); finir("Tout sélectionner"); };
const deselectionner = () => { if (D.sel) { D.sel = null; finir("Désélectionner"); } };
const plein = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => dire("Le plein écran n'est pas disponible ici."));
const libre = 1;
const MENUS = {
  Fichier: [["Nouvelle image…", "Ctrl+N", nouvelle, libre], ["Ouvrir…", "Ctrl+O", parcourir, libre], null, ["Enregistrer sous…", "Ctrl+S", enregistrer], null, ["Fermer l'image", "Ctrl+W", () => fermer()]],
  Édition: [["Annuler", "Ctrl+Z", annuler], ["Rétablir", "Ctrl+Y", retablir], null, ["Couper", "Ctrl+X", () => copier(true)], ["Copier", "Ctrl+C", () => copier()], ["Coller dans un calque", "Ctrl+V", coller], ["Effacer", "Suppr", () => effacer()], null, ["Tout sélectionner", "Ctrl+A", toutSel], ["Désélectionner", "Ctrl+D", deselectionner], ["Inverser la sélection", "Ctrl+Maj+I", () => (D.sel ? ((D.sel = inverser(D)), finir("Inverser la sélection")) : toutSel())]],
  Affichage: [["Agrandir", "Ctrl++", () => zoomer(D.z * 1.25)], ["Réduire", "Ctrl+-", () => zoomer(D.z / 1.25)], ["Ajuster à la fenêtre", "Ctrl+0", ajuster], ["Taille réelle", "Ctrl+1", () => zoomer(1)], ["Règles", "", () => { O.regles = !O.regles; appliquer(); if (D?.ajuste) ajuster(); }, libre], null, ["Plein écran", "F11", plein, libre]],
  Image: [["Redimensionner…", "Ctrl+R", redimensionner], ["Recadrer à la main", "C", () => choisirOutil("rogner")], null, ["Tourner à droite", "", () => { const h = D.h; transformer("Tourner à droite", D.h, D.l, (c) => { c.translate(h, 0); c.rotate(Math.PI / 2); }); }], ["Tourner à gauche", "", () => { const l = D.l; transformer("Tourner à gauche", D.h, D.l, (c) => { c.translate(0, l); c.rotate(-Math.PI / 2); }); }], ["Retourner à l'horizontale", "", () => { const l = D.l; transformer("Retourner à l'horizontale", D.l, D.h, (c) => { c.translate(l, 0); c.scale(-1, 1); }); }], ["Retourner à la verticale", "", () => { const h = D.h; transformer("Retourner à la verticale", D.l, D.h, (c) => { c.translate(0, h); c.scale(1, -1); }); }], null, ["Aplatir l'image", "", aplatir]],
  Calques: [["Ajouter un calque", "Ctrl+Maj+N", ajouterCalque], ["Dupliquer le calque", "Ctrl+Maj+D", dupliquer], ["Fusionner vers le bas", "Ctrl+E", fusionner], ["Supprimer le calque", "", supprimer], ["Propriétés du calque", "F4", () => proprietes()], null, ["Monter le calque", "", () => bouger(D.actif, D.actif + 1)], ["Descendre le calque", "", () => bouger(D.actif, D.actif - 1)]],
  Couleurs: [["Courbes…", "Ctrl+M", () => lancer(["Courbes", "courbes"])], ...Object.values(REGLAGES).map((r) => [r[0] + (r[1].length ? "…" : ""), { Niveaux: "Ctrl+L", "Teinte et saturation": "Ctrl+U" }[r[0]] ?? "", () => lancer(r)])],
  Effets: ["Flous", "Transparence", "Contours et ombres", undefined].flatMap((g) => [null, ...Object.values(EFFETS).filter((r) => r[3] === g).map((r) => [r[0] + "…", "", () => lancer(r)])]).slice(1),
  Fenêtres: [...Object.entries({ outils: "Outils", couleurs: "Couleurs", calques: "Calques", historique: "Historique" }).map(([k, n]) => [n, "", () => basculerFen(k), libre, k]), null, ["Tout laisser flotter", "", () => disposer(flottantes()), libre], ["Tout ancrer sur les côtés", "", () => disposer(ancrees()), libre], ["Afficher ou masquer tout", "Tab", basculerPanneaux, libre]],
};
const agir = ([, , f, l]) => { fermerVolets(); if (!l && !D) return dire("Ouvrez d'abord une image."); if (f !== annuler && f !== retablir && !l) terminerTexte(); if (effet && !l) return dire("Appliquez ou annulez d'abord le réglage en cours."); f(); };
let menuOuvert = null;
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
for (const nom of Object.keys(MENUS)) {
  const b = el("button", { textContent: nom, role: "menuitem" });
  b.setAttribute("aria-haspopup", "menu");
  b.onclick = () => (menuOuvert === nom ? fermerVolets() : derouler(nom, b));
  b.onpointerenter = (e) => e.pointerType === "mouse" && menuOuvert && menuOuvert !== nom && derouler(nom, b);
  $("menus").append(b);
}
$("deroulant").onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const l = [...$("deroulant").querySelectorAll("button")]; l[(l.indexOf(document.activeElement) + d + l.length) % l.length].focus(); };
$("menus").onkeydown = (e) => { if (e.key === "ArrowDown") { e.preventDefault(); if (!menuOuvert) e.target.click(); $("deroulant").querySelector("button").focus(); } const v = { ArrowRight: "nextElementSibling", ArrowLeft: "previousElementSibling" }[e.key]; if (v) e.target[v]?.focus(); };
function fermerVolets() {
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
  const tous = [...Object.entries(OUTILS).map(([o, d]) => [d.nom, d.touche ?? "", () => choisirOutil(o), libre, "Outil"]), ...Object.entries(MENUS).flatMap(([m, l]) => l.filter(Boolean).map((x) => [x[0], x[1], x[2], x[3], m])), ...docs.map((d) => [d.nom, "", () => activer(d), libre, "Image ouverte"])];
  trouves = tous.filter((x) => q.every((m) => sansAccent(x[0] + " " + x[4]).includes(m)));
  choix = borne(choix, 0, Math.max(0, trouves.length - 1));
  $("liste").replaceChildren(...(trouves.length ? trouves.map((x, i) => el("button", { className: i === choix ? "on" : "", onclick: () => agir(x) }, x[0], el("small", { textContent: [x[4], x[1]].filter(Boolean).join(" · ") }))) : [el("p", { textContent: "Aucune commande ne correspond." })]));
  $("liste").querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
function palette() { fermerVolets(); $("palette").hidden = false; $("pq").value = ""; choix = 0; chercher(); $("pq").focus(); }
$("bpalette").onclick = palette;
$("pq").oninput = () => { choix = 0; chercher(); };
$("pq").onkeydown = (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); choix += d; chercher(); } if (e.key === "Enter" && trouves[choix]) { e.preventDefault(); agir(trouves[choix]); } };

// [OPT-01]
const ORIGINE = { theme: "fumee", fond: "cretes", verre: true, op: 58, flou: 9, accent: "#ff5c67", neutre: true, double: true, regles: true };
const THEMES = { fumee: ["Verre fumé", "#151214", "#f3ecea"], gris: ["Gris neutre", "#1e1e1e", "#eeeeee"], nuit: ["Nuit bleue", "#10151f", "#e8edf5"], clair: ["Papier", "#f4efe9", "#241d1b"] };
O = { ...ORIGINE };
try { O = { ...O, ...JSON.parse(localStorage.getItem("blacklab-image") ?? "{}") }; } catch {}
let vu = "";
function appliquer() {
  const s = document.documentElement.style, [, t, i] = THEMES[O.theme] ?? THEMES.fumee, [r, v, b] = deHex(O.accent);
  s.setProperty("--tint", t); s.setProperty("--ink", i); s.setProperty("--acc", O.accent); s.setProperty("--on", gris(r, v, b) > 95 ? "#1b0507" : "#ffffff"); s.setProperty("--op", (O.theme === "clair" ? Math.max(80, O.op) : O.op) + "%");
  document.documentElement.classList.toggle("clair", O.theme === "clair");
  document.body.classList.toggle("plein", !O.verre);
  $("app").classList.toggle("double", O.double);
  scene.classList.toggle("neutre", O.neutre);
  rafraichir();
  if (O.verre && vu !== O.fond + O.flou) {
    vu = O.fond + O.flou;
    $("fond").style.backgroundImage = `url(${Fonds.net(O.fond)})`;
    s.setProperty("--blur", `url(${Fonds.flou(O.fond, O.flou)})`);
  }
  try { localStorage.setItem("blacklab-image", JSON.stringify(O)); } catch {}
}
function montrerOptions() {
  const regler = (k, v) => { O[k] = v; appliquer(); };
  const carte = (k, v, nom, fond) => { const b = el("button", { onclick: () => { regler(k, v); montrerOptions(); } }, el("i", { style: fond }), el("span", { textContent: nom })); appuye(b, O[k] === v); return b; };
  const oui = (nom, k) => champ(nom, el("input", { type: "checkbox", checked: O[k], onchange: (e) => { regler(k, e.target.checked); montrerOptions(); } }));
  const barre = (nom, k, a, b, u) => { const o = el("output", { textContent: O[k] + u }); return el("label", { className: "rang" }, nom, o, el("input", { type: "range", min: a, max: b, value: O[k], oninput: (e) => { regler(k, +e.target.value); o.textContent = O[k] + u; } })); };
  $("apparence").replaceChildren(
    el("h2", { textContent: "Thème" }), el("div", { className: "grille" }, ...Object.entries(THEMES).map(([k, [n, t, i]]) => carte("theme", k, n, `background:linear-gradient(120deg,${t} 60%,${i} 60%)`))),
    el("h2", { textContent: "Fond d'écran" }), el("div", { className: "grille" }, ...Object.entries(Fonds.FONDS).map(([k, [n]]) => carte("fond", k, n, `background-image:url(${Fonds.vignette(k)})`))),
    el("h2", { textContent: "Verre" }), oui("Effet de verre", "verre"), ...(O.verre ? [barre("Teinte des panneaux", "op", 35, 95, " %"), barre("Flou", "flou", 0, 20, "")] : []),
    el("h2", { textContent: "Espace de travail" }), champ("Couleur d'accent", el("input", { type: "color", value: O.accent, oninput: (e) => regler("accent", e.target.value) })), oui("Gris neutre autour de l'image", "neutre"), oui("Outils sur deux colonnes", "double"), oui("Règles", "regles"),
    el("button", { className: "contour", style: "width:100%;margin-top:12px;height:38px", textContent: "Rétablir l'apparence d'origine", onclick: () => { O = { ...ORIGINE }; appliquer(); montrerOptions(); } }));
}
const options = () => { const c = $("apparence").hidden; fermerVolets(); if (c) { montrerOptions(); $("apparence").hidden = false; } };
$("boptions").onclick = options;

// [CLA-01]
const RACC = {};
for (const x of Object.values(MENUS).flat()) if (x?.[1]) RACC[x[1].toLowerCase()] = x;
for (const [o, d] of Object.entries(OUTILS)) if (d.touche) RACC[d.touche.toLowerCase()] = [d.nom, "", () => choisirOutil(o), libre];
Object.assign(RACC, { "ctrl+p": ["", "", palette, libre], "ctrl+,": ["", "", options, libre], x: ["", "", echanger, libre], d: ["", "", noirBlanc, libre], "ctrl+maj+z": ["", "", retablir], "ctrl+=": RACC["ctrl++"] });
addEventListener("keydown", (e) => {
  if ($("boite").open) return;
  if (e.key === "Escape") { if (!$("palette").hidden || !$("apparence").hidden || menuOuvert) return fermerVolets(); if (effet) return fermerEffet(false); if (geste) return abandonner(); if (rogne) { rogne = null; return montrerRogne(); } return D && deselectionner(); }
  const cible = e.target, saisie = cible.matches?.("input:not([type=range],[type=checkbox]),textarea,select");
  const ctrl = e.ctrlKey || e.metaKey;
  if (saisie && !(ctrl && e.key.toLowerCase() === "p")) return;
  if (e.key === " " && !cible.closest?.("button,[type=checkbox]")) { e.preventDefault(); espace = true; dessus.style.cursor = "grab"; return rafraichir(); }
  if (e.key === "Enter" && rogne && !cible.closest?.("button")) return rognerImage();
  if ((e.key === "[" || e.key === "]") && OUTILS[outil].rond) { R.taille = borne(Math.round(R.taille * (e.key === "[" ? 0.85 : 1.18) + (e.key === "[" ? -0.5 : 0.5)), 1, 300); montrerReglages(); return rafraichir(); }
  const p = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (p && outil === "deplacer" && D && !effet && cible === document.body) {
    e.preventDefault();
    const o = OUTILS.deplacer, g = o.debut({ x: 0, y: 0 }, e), n = e.shiftKey ? 10 : 1;
    if (g) { o.bouge(g, { x: p[0] * n, y: p[1] * n }); o.montre(g); o.fin(g); }
    return;
  }
  if (e.key === "Tab" && cible !== document.body) return;
  const t = (ctrl ? "ctrl+" : "") + (e.shiftKey && ctrl && e.key.length === 1 && /[a-z]/i.test(e.key) ? "maj+" : "") + (e.key === "Delete" ? "suppr" : e.key.toLowerCase());
  if (t === "ctrl+v" || !RACC[t] || e.altKey) return;
  e.preventDefault();
  agir(RACC[t]);
});
addEventListener("keyup", (e) => { if (e.key === " " && espace) { espace = false; if (!geste) choisirCurseur(); } });
const choisirCurseur = () => choisirOutil(outil);

// [DEM-01]
function exemples() {
  const { rnd, grad, glow, ridge } = Fonds, r = rnd(77);
  const dessin = (nom, f, plus) => { const k = nouveauCalque(nom, 1280, 800, plus), c = ctx2(k.toile); c.save(); c.scale(0.8, 0.8); f(c); c.restore(); return k; };
  const texte = (l, h, t, plus) => { const k = nouveauCalque("Texte : " + t.contenu.split("\n")[0], l, h, { texte: { police: "Figtree", gras: true, couleur: "#fff0cf", w: 0, h: 0, ...t }, ...plus }); dessinerTexte(k); return k; };
  const a = [
    dessin("Ciel", (c) => { c.fillStyle = grad(c, 0, 720, "#2a2140", "#7d3f5e", "#e5785f", "#f9c58a"); c.fillRect(0, 0, 1600, 1000); }),
    dessin("Halo", (c) => glow(c, 1090, 470, 430, "#ffe0a8dd"), { mode: "screen", opacite: 0.85 }),
    dessin("Soleil", (c) => { c.fillStyle = "#fff0cf"; c.beginPath(); c.arc(1090, 470, 52, 0, 7); c.fill(); }),
    dessin("Crêtes lointaines", (c) => [["#c0686a", 570, 110], ["#8d4a5e", 660, 130], ["#5b334e", 750, 130]].forEach(([k, y, h]) => ridge(c, y, h, r, k))),
    dessin("Premier plan", (c) => [["#35223a", 845, 110], ["#1a1322", 940, 90]].forEach(([k, y, h]) => ridge(c, y, h, r, k))),
    texte(1280, 800, { contenu: "Chambre\nnoire", x: 84, y: 76, taille: 118 }),
  ];
  const b = nouveauCalque("Labo", 1280, 720), bc = ctx2(b.toile);
  bc.scale(0.8, 0.8); Fonds.FONDS.labo[1](bc); bc.setTransform(1, 0, 0, 1, 0, 0);
  const v = nouveauCalque("Bandeau", 1280, 720, { opacite: 0.72 }), vc = ctx2(v.toile);
  vc.fillStyle = "#1c0405"; vc.beginPath(); vc.roundRect(70, 440, 760, 210, 24); vc.fill();
  docs.push(nouveauDocument("cretes.png", 1280, 800, a), nouveauDocument("annonce-live.png", 1280, 720, [b, v, texte(1280, 720, { contenu: "En direct ce soir", x: 110, y: 468, taille: 78 }), texte(1280, 720, { contenu: "21 h, sur la chaîne", x: 112, y: 566, taille: 40, gras: false, couleur: "#ffb27a" })]));
}

montrerPalette();
appliquer();
placerFenetres();
montrerCouleurs();
if (innerWidth <= 900) $("app").classList.add("seul");
document.fonts.load("700 20px Figtree").catch(() => {}).then(() => document.fonts.load("400 20px Figtree")).catch(() => {}).then(() => { exemples(); mesurer(); activer(docs[0]); choisirOutil("pinceau"); });
})();
