import { $, S, O, borne, etroit, quand, signaler } from "./noyau.js";
import { transferer, transfererMasque } from "./document.js";
import { marges } from "./fenetres.js";
import { OUTILS } from "./outils.js";
import { tracerContour } from "./selection.js";
import { tracerTexte } from "./texte.js";
import { apercu } from "./effets.js";

const toile = $("vue"), dessus = $("dessus"), scene = $("scene");
let gl = null, U = {}, dpr = 1, demande = false, fond = [0.169, 0.169, 0.169];
export const limites = { cote: 4096 };

// [VUE-01]
const SOMMETS = `#version 300 es
uniform vec4 cadre; out vec2 uv;
void main(){ vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); uv=c; gl_Position=vec4(cadre.xy+c*cadre.zw,0.,1.); }`;
const POINTS = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D image; uniform sampler2D masque; uniform float fourmis; uniform vec2 taille; uniform float zoom; uniform float damier; in vec2 uv; out vec4 sortie;
bool pris(vec2 p){ return all(greaterThanEqual(p,vec2(0.)))&&all(lessThan(p,vec2(1.)))&&texelFetch(masque,ivec2(p*taille),0).r>=.5; }
void main(){
  vec4 c=vec4(0.);
  if(zoom>=2.) c=texelFetch(image,ivec2(clamp(uv*taille,vec2(0.),taille-1.)),0);
  else {
    int n=clamp(int(ceil(.5/zoom)),1,8);
    vec2 pas=1./(taille*zoom);
    for(int j=0;j<n;j++) for(int i=0;i<n;i++) c+=texture(image,uv+pas*((vec2(i,j)+.5)/float(n)-.5));
    c/=float(n*n);
  }
  vec2 q=floor(gl_FragCoord.xy/damier);
  float d=mod(q.x+q.y,2.)<.5?.725:.561;
  sortie=vec4(c.rgb+d*(1.-c.a),1.);
  if(fourmis>=0.&&pris(uv)){
    float e=damier/8.; vec2 t=e/(taille*zoom);
    if(!(pris(uv+vec2(t.x,0.))&&pris(uv-vec2(t.x,0.))&&pris(uv+vec2(0.,t.y))&&pris(uv-vec2(0.,t.y))))
      sortie=vec4(vec3(step(4.,mod((gl_FragCoord.x+gl_FragCoord.y)/e+fourmis,8.))),1.);
  }
}`;
export function preparer() {
  gl = toile.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("La carte graphique ne prend pas en charge WebGL 2.");
  const nuanceur = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, nuanceur(gl.VERTEX_SHADER, SOMMETS));
  gl.attachShader(p, nuanceur(gl.FRAGMENT_SHADER, POINTS));
  gl.linkProgram(p);
  gl.useProgram(p);
  for (const u of ["cadre", "taille", "zoom", "damier", "masque", "fourmis"]) U[u] = gl.getUniformLocation(p, u);
  gl.uniform1i(U.masque, 1);
  gl.bindVertexArray(gl.createVertexArray());
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  limites.cote = gl.getParameter(gl.MAX_TEXTURE_SIZE);
}

// [VUE-02]
toile.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; });
toile.addEventListener("webglcontextrestored", () => {
  for (const d of S.docs) { d.texture = d.masque = null; d.page.salir(); }
  preparer();
  rafraichir();
});
export function oublier(d) { for (const k of ["texture", "masque"]) { if (gl && d[k]) gl.deleteTexture(d[k]); d[k] = null; } }

// [VUE-03]
function texturer(d) {
  if (d.texture && d.tl === d.l && d.th === d.h) return gl.bindTexture(gl.TEXTURE_2D, d.texture);
  oublier(d);
  Object.assign(d, { texture: creer(d, gl.RGBA8, "LINEAR"), tl: d.l, th: d.h });
}
function creer(d, format, filtre) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, format, d.l, d.h);
  for (const [k, v] of [["MIN_FILTER", filtre], ["MAG_FILTER", filtre], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]);
  return t;
}
const envoyer = (octets) => ranger(octets, gl.RGBA, 4);
function ranger(octets, format, n) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.length);
  for (let o = 0; o < octets.length;) {
    const [x, y, l, h] = [0, 4, 8, 12].map((i) => v.getUint32(o + i, true));
    o += 16;
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, l, h, format, gl.UNSIGNED_BYTE, octets, o);
    o += l * h * n;
  }
}

// [VUE-08]
const calme = matchMedia("(prefers-reduced-motion:reduce)");
let marche = 0;
function masquer(d) {
  if (!d.selection) {
    if (d.masque) gl.deleteTexture(d.masque);
    d.masque = null;
    return -1;
  }
  gl.activeTexture(gl.TEXTURE1);
  if (d.masque) gl.bindTexture(gl.TEXTURE_2D, d.masque);
  else { d.masque = creer(d, gl.R8, "NEAREST"); d.page.salir_masque(); }
  transfererMasque(d, (o) => ranger(o, gl.RED, 1));
  gl.activeTexture(gl.TEXTURE0);
  if (!marche && !calme.matches && document.hasFocus()) marche = setTimeout(() => { marche = 0; rafraichir(); }, 120);
  return calme.matches ? 0 : (performance.now() / 60) % 8;
}
addEventListener("focus", () => rafraichir());
const zoneVisible = (d) => {
  const x = borne(Math.floor(-d.x / d.z), 0, d.l), y = borne(Math.floor(-d.y / d.z), 0, d.h);
  return [x, y, borne(Math.ceil((scene.clientWidth - d.x) / d.z), 0, d.l) - x, borne(Math.ceil((scene.clientHeight - d.y) / d.z), 0, d.h) - y];
};

// [VUE-04]
export const rafraichir = () => { if (!demande) { demande = true; requestAnimationFrame(peindre); } };
function peindre() {
  demande = false;
  signaler("image");
  const D = S.D;
  if (gl) {
    gl.viewport(0, 0, toile.width, toile.height);
    gl.clearColor(...fond, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (D) {
      const zone = zoneVisible(D), V = apercu(D, D.z * dpr, zone), f = V.f ?? 1, l = scene.clientWidth, h = scene.clientHeight;
      let reste = false;
      if (V !== D && D.lot === undefined) { texturer(D); reste = transferer(D, 14, zone, envoyer) || true; }
      texturer(V);
      reste = transferer(V, S.geste || f > 1 ? 40 : 14, f > 1 ? [0, 0, V.l, V.h] : zone, envoyer) || reste;
      gl.uniform4f(U.cadre, (D.x / l) * 2 - 1, 1 - (D.y / h) * 2, ((V.l * f * D.z) / l) * 2, (-(V.h * f * D.z) / h) * 2);
      gl.uniform2f(U.taille, V.l, V.h);
      gl.uniform1f(U.zoom, D.z * dpr * f);
      gl.uniform1f(U.damier, 8 * dpr);
      gl.uniform1f(U.fourmis, masquer(V));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (reste) rafraichir();
    }
  }
  superposer();
}
export function mesurer() {
  dpr = devicePixelRatio || 1;
  for (const t of [toile, dessus]) { t.width = Math.max(1, Math.round(scene.clientWidth * dpr)); t.height = Math.max(1, Math.round(scene.clientHeight * dpr)); }
  if (S.D && (!S.D.z || S.D.ajuste)) ajuster();
  rafraichir();
}
export function teinterFond() {
  const m = getComputedStyle(document.documentElement), h = O.neutre ? (O.theme === "clair" ? "#c9c9c9" : "#2b2b2b") : m.getPropertyValue("--tint").trim();
  fond = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  rafraichir();
}

// [VUE-05]
function superposer() {
  const c = dessus.getContext("2d"), D = S.D;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, dessus.width, dessus.height);
  if (!D) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (D.z >= 10) {
    const [x, y, l, h] = zoneVisible(D);
    c.strokeStyle = "#8886"; c.lineWidth = 1 / dpr; c.beginPath();
    for (let i = x; i <= x + l; i++) { c.moveTo(D.x + i * D.z, D.y + y * D.z); c.lineTo(D.x + i * D.z, D.y + (y + h) * D.z); }
    for (let i = y; i <= y + h; i++) { c.moveTo(D.x + x * D.z, D.y + i * D.z); c.lineTo(D.x + (x + l) * D.z, D.y + i * D.z); }
    c.stroke();
  }
  tracerTexte(c);
  tracerContour(c, dpr);
  const o = OUTILS[S.outil], p = S.curseur;
  o.tracer?.(c);
  if (p && o.rond && !S.espace && !S.geste?.main) {
    const r = (o.taille() / 2) * D.z, x = D.x + p.x * D.z, y = D.y + p.y * D.z;
    c.beginPath(); c.arc(x, y, r, 0, 7);
    if (r < 3) { c.moveTo(x - 7, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + 7); }
    c.lineWidth = 2.6; c.strokeStyle = "#0009"; c.stroke();
    c.lineWidth = 1.2; c.strokeStyle = "#fff"; c.stroke();
  }
  if (regles()) tracerRegles(c);
}

// [VUE-06]
export const REGLE = 20;
export const regles = () => O.regles && !etroit.matches;
function tracerRegles(c) {
  const D = S.D, l = scene.clientWidth, h = scene.clientHeight, s = getComputedStyle(document.documentElement), encre = s.getPropertyValue("--soft"), pas = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((p) => p * D.z >= 55) ?? 10000, fin = pas === 1 ? 1 : pas / (pas % 5 ? 2 : 10);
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
  if (S.curseur) { c.fillStyle = O.accent; const x = D.x + S.curseur.x * D.z, y = D.y + S.curseur.y * D.z; if (x > REGLE) c.fillRect(x - 0.75, 0, 1.5, REGLE); if (y > REGLE) c.fillRect(0, y - 0.75, REGLE, 1.5); }
  c.fillStyle = s.getPropertyValue("--tint"); c.fillRect(0, 0, REGLE, REGLE); c.fillStyle = encre; c.fillText("px", 4, 13);
}

// [VUE-07]
export function ajuster() {
  const D = S.D;
  if (!D) return;
  const l = scene.clientWidth, h = scene.clientHeight, m = l < 600 ? 14 : 24, [g, d] = marges(), t = regles() ? REGLE : 0;
  D.z = borne(Math.min((l - g - d - 2 * m) / D.l, (h - t - 2 * m) / D.h, 8), 0.01, 8);
  D.x = Math.round(g + (l - g - d - D.l * D.z) / 2);
  D.y = Math.round(t + (h - t - D.h * D.z) / 2);
  D.ajuste = true;
  montrerZoom();
}
export function zoomer(z, px = scene.clientWidth / 2, py = scene.clientHeight / 2) {
  const D = S.D;
  if (!D) return;
  z = borne(z, 0.01, 64);
  D.x = px - ((px - D.x) * z) / D.z;
  D.y = py - ((py - D.y) * z) / D.z;
  D.z = z;
  if (Number.isInteger(z)) for (const k of ["x", "y"]) D[k] = Math.round(D[k] * dpr) / dpr;
  D.ajuste = false;
  retenir();
  montrerZoom();
}
function retenir() {
  const D = S.D, g = 40;
  D.x = borne(D.x, g - D.l * D.z, scene.clientWidth - g);
  D.y = borne(D.y, g - D.h * D.z, scene.clientHeight - g);
}
export function glisser(dx, dy) {
  S.D.x += dx;
  S.D.y += dy;
  S.D.ajuste = false;
  retenir();
  rafraichir();
}
export function montrerZoom() {
  const D = S.D, p = D ? D.z * 100 : 0;
  $("pzoom").textContent = D ? (p < 10 ? p.toFixed(1).replace(".", ",") : Math.round(p)) + " %" : "";
  $("zoom").value = D ? Math.log2(D.z) * 10 : 0;
  rafraichir();
}
$("zoom").oninput = (e) => zoomer(2 ** (e.target.value / 10));
$("ajuster").onclick = ajuster;
$("pzoom").onclick = () => zoomer(1);
export function roulette(e) {
  const b = scene.getBoundingClientRect(), k = e.deltaMode === 1 ? 33 : 1, dx = e.deltaX * k, dy = e.deltaY * k;
  if (e.ctrlKey || e.metaKey) return zoomer(S.D.z * Math.exp(-borne(dy, -120, 120) * (Math.abs(dy) < 30 ? 0.01 : 0.0022)), e.clientX - b.left, e.clientY - b.top);
  e.shiftKey && !dx ? glisser(-dy, 0) : glisser(-dx, -dy);
}
scene.addEventListener("wheel", (e) => { e.preventDefault(); if (S.D) roulette(e); }, { passive: false });
new ResizeObserver(mesurer).observe(scene);
quand("apparence", teinterFond);
