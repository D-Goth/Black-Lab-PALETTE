// [MOT-01]
const nouvelleToile = (l, h) => Object.assign(document.createElement("canvas"), { width: l, height: h });
const ctx2 = (t) => t.getContext("2d", { willReadFrequently: true });
const copie = (t) => {
  const n = nouvelleToile(t.width, t.height);
  ctx2(n).drawImage(t, 0, 0);
  return n;
};
const borne = (v, a, b) => Math.min(b, Math.max(a, v));

const MODES = {
  "source-over": "Normal", multiply: "Produit", screen: "Écran", overlay: "Superposition", darken: "Assombrir", lighten: "Éclaircir",
  "color-dodge": "Densité −", "color-burn": "Densité +", "hard-light": "Lumière crue", "soft-light": "Lumière douce", lighter: "Addition",
  difference: "Différence", exclusion: "Exclusion", hue: "Teinte", saturation: "Saturation", color: "Couleur", luminosity: "Luminosité",
};

// [MOT-02]
let numero = 0;
const nouveauCalque = (nom, l, h, plus = {}) => ({ id: ++numero, nom, toile: nouvelleToile(l, h), visible: true, opacite: 1, mode: "source-over", texte: null, ...plus });

function nouveauDocument(nom, l, h, calques) {
  const d = { nom, l, h, calques, actif: calques.length - 1, sel: null, hist: [], hi: -1, z: 0, x: 0, y: 0, compo: nouvelleToile(l, h), sale: true, modifie: false };
  inscrire(d, "Ouverture");
  d.modifie = false;
  return d;
}

// [MOT-03]
function inscrire(d, nom) {
  d.hist.length = d.hi + 1;
  d.hist.push({ nom, l: d.l, h: d.h, actif: d.actif, sel: d.sel, calques: d.calques.map((k) => ({ ...k })) });
  if (d.hist.length > 40) d.hist.shift();
  d.hi = d.hist.length - 1;
  d.sale = d.modifie = true;
}

function allerA(d, i) {
  if (i < 0 || i >= d.hist.length) return;
  const e = d.hist[i];
  Object.assign(d, { hi: i, l: e.l, h: e.h, actif: e.actif, sel: e.sel, calques: e.calques.map((k) => ({ ...k })), sale: true, modifie: true });
}

// [MOT-04]
function composer(d) {
  if (d.compo.width !== d.l || d.compo.height !== d.h) d.compo = nouvelleToile(d.l, d.h);
  const c = ctx2(d.compo);
  c.globalAlpha = 1;
  c.globalCompositeOperation = "source-over";
  c.clearRect(0, 0, d.l, d.h);
  for (const k of d.calques) {
    if (!k.visible) continue;
    c.globalAlpha = k.opacite;
    c.globalCompositeOperation = k.mode;
    c.drawImage(k.toile, 0, 0);
  }
  d.sale = false;
}

// [MOT-05]
function poser(d, k, base, action, remplace) {
  const c = ctx2(k.toile);
  c.save();
  c.clearRect(0, 0, d.l, d.h);
  c.drawImage(base, 0, 0);
  if (d.sel) c.clip(d.sel.plein, "evenodd");
  if (remplace) c.clearRect(0, 0, d.l, d.h);
  action(c);
  c.restore();
  d.sale = true;
}

// [SEL-01]
const deChemin = (p) => ({ plein: p, bord: p });

function deMasque(m, l, h) {
  const plein = new Path2D(), bord = new Path2D();
  const en = (x, y) => (x >= 0 && y >= 0 && x < l && y < h ? m[y * l + x] : 0);
  let vide = true;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < l; x++)
      if (m[y * l + x]) {
        const x0 = x;
        while (x < l && m[y * l + x]) x++;
        plein.rect(x0, y, x - x0, 1);
        vide = false;
      }
  if (vide) return null;
  for (let y = 0; y <= h; y++)
    for (let x = 0; x < l; x++)
      if (en(x, y) !== en(x, y - 1)) {
        const x0 = x;
        while (x < l && en(x, y) !== en(x, y - 1)) x++;
        bord.moveTo(x0, y);
        bord.lineTo(x, y);
      }
  for (let x = 0; x <= l; x++)
    for (let y = 0; y < h; y++)
      if (en(x, y) !== en(x - 1, y)) {
        const y0 = y;
        while (y < h && en(x, y) !== en(x - 1, y)) y++;
        bord.moveTo(x, y0);
        bord.lineTo(x, y);
      }
  return { plein, bord };
}

function masque(sel, l, h) {
  const t = nouvelleToile(l, h), c = ctx2(t);
  c.fill(sel.plein, "evenodd");
  const p = c.getImageData(0, 0, l, h).data, m = new Uint8Array(l * h);
  for (let i = 0; i < m.length; i++) m[i] = p[i * 4 + 3] > 127 ? 1 : 0;
  return m;
}

// [SEL-02]
function combiner(d, sel, mode) {
  if (!d.sel || mode === "remplacer") return mode === "retirer" ? d.sel : sel;
  const a = masque(d.sel, d.l, d.h), b = masque(sel, d.l, d.h);
  for (let i = 0; i < a.length; i++) a[i] = mode === "ajouter" ? a[i] | b[i] : a[i] & (b[i] ^ 1);
  return deMasque(a, d.l, d.h);
}

function inverser(d) {
  const p = new Path2D(), b = new Path2D();
  p.rect(0, 0, d.l, d.h);
  b.rect(0, 0, d.l, d.h);
  p.addPath(d.sel.plein);
  b.addPath(d.sel.bord);
  return { plein: p, bord: b };
}

function decaler(sel, dx, dy) {
  const m = new DOMMatrix().translate(dx, dy), p = new Path2D(), b = new Path2D();
  p.addPath(sel.plein, m);
  b.addPath(sel.bord, m);
  return { plein: p, bord: b };
}

// [MOT-06]
function zone(p, l, h, x, y, tolerance, contigu) {
  const m = new Uint8Array(l * h), o = (y * l + x) * 4;
  const [r, v, b, a] = [p[o], p[o + 1], p[o + 2], p[o + 3]], t = tolerance * 2.55;
  const pareil = (i) => {
    i *= 4;
    return Math.max(Math.abs(p[i] - r), Math.abs(p[i + 1] - v), Math.abs(p[i + 2] - b), Math.abs(p[i + 3] - a)) <= t;
  };
  if (!contigu) {
    for (let i = 0; i < m.length; i++) m[i] = pareil(i) ? 1 : 0;
    return m;
  }
  const pile = new Int32Array(l * h);
  let n = 0;
  const voir = (i) => {
    if (!m[i] && pareil(i)) {
      m[i] = 1;
      pile[n++] = i;
    }
  };
  voir(y * l + x);
  while (n) {
    const i = pile[--n], cx = i % l;
    if (cx > 0) voir(i - 1);
    if (cx < l - 1) voir(i + 1);
    if (i >= l) voir(i - l);
    if (i < l * (h - 1)) voir(i + l);
  }
  return m;
}

// [EFF-01]
function flouter(p, l, h, rayon) {
  const a = new Float32Array(p.length), t = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 4) {
    const f = p[i + 3] / 255;
    a[i] = p[i] * f;
    a[i + 1] = p[i + 1] * f;
    a[i + 2] = p[i + 2] * f;
    a[i + 3] = p[i + 3];
  }
  const passe = (de, vers, n, m, pn, pm) => {
    for (let j = 0; j < m; j++)
      for (let k = 0; k < 4; k++) {
        const o = j * pm * 4 + k, s = pn * 4, fin = o + (n - 1) * s;
        let somme = de[o] * (rayon + 1);
        for (let i = 1; i <= rayon; i++) somme += de[Math.min(fin, o + i * s)];
        for (let i = 0; i < n; i++) {
          vers[o + i * s] = somme / (2 * rayon + 1);
          somme += de[Math.min(fin, o + (i + rayon + 1) * s)] - de[Math.max(o, o + (i - rayon) * s)];
        }
      }
  };
  for (let i = 0; i < 2; i++) {
    passe(a, t, l, h, 1, l);
    passe(t, a, h, l, l, 1);
  }
  for (let i = 0; i < p.length; i += 4) {
    const f = a[i + 3] ? 255 / a[i + 3] : 0;
    p[i] = a[i] * f;
    p[i + 1] = a[i + 1] * f;
    p[i + 2] = a[i + 2] * f;
    p[i + 3] = a[i + 3];
  }
}

const parCanal = (p, f) => {
  const t = new Uint8ClampedArray(256).map((_, i) => borne(Math.round(f(i)), 0, 255));
  for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = t[p[i + k]];
};
const parPixel = (p, f) => {
  for (let i = 0; i < p.length; i += 4) [p[i], p[i + 1], p[i + 2]] = f(p[i], p[i + 1], p[i + 2]);
};
const gris = (r, v, b) => 0.2126 * r + 0.7152 * v + 0.0722 * b;

// [EFF-02]
const REGLAGES = {
  lumiere: ["Luminosité et contraste", [["Luminosité", -100, 100, 0], ["Contraste", -100, 100, 0]], (p, l, h, [a, b]) => {
    const f = Math.tan(((b / 100 + 1) * Math.PI) / 4 * 0.98);
    parCanal(p, (i) => (i - 128) * f + 128 + a * 1.2);
  }],
  niveaux: ["Niveaux", [["Noirs", 0, 200, 0], ["Tons moyens", 10, 300, 100], ["Blancs", 55, 255, 255]], (p, l, h, [n, g, b]) =>
    parCanal(p, (i) => 255 * borne((i - n) / Math.max(1, b - n), 0, 1) ** (100 / g))],
  teinte: ["Teinte et saturation", [["Teinte", -180, 180, 0], ["Saturation", 0, 200, 100]], (p, l, h, [t, s]) => {
    const a = (t * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), k = s / 100;
    parPixel(p, (r, v, b) => {
      const x = r * (0.213 + c * 0.787 - n * 0.213) + v * (0.715 - c * 0.715 - n * 0.715) + b * (0.072 - c * 0.072 + n * 0.928);
      const y = r * (0.213 - c * 0.213 + n * 0.143) + v * (0.715 + c * 0.285 + n * 0.14) + b * (0.072 - c * 0.072 - n * 0.283);
      const z = r * (0.213 - c * 0.213 - n * 0.787) + v * (0.715 - c * 0.715 + n * 0.715) + b * (0.072 + c * 0.928 + n * 0.072);
      const g = gris(x, y, z);
      return [g + (x - g) * k, g + (y - g) * k, g + (z - g) * k];
    });
  }],
  temperature: ["Température", [["Froid ou chaud", -100, 100, 25], ["Vert ou magenta", -100, 100, 0]], (p, l, h, [a, b]) =>
    parPixel(p, (r, v, c) => [r + a * 0.5 + b * 0.2, v - b * 0.4, c - a * 0.5 + b * 0.2])],
  nb: ["Noir et blanc", [], (p) => parPixel(p, (r, v, b) => Array(3).fill(gris(r, v, b)))],
  sepia: ["Sépia", [], (p) => parPixel(p, (r, v, b) => { const g = gris(r, v, b); return [g * 1.08 + 18, g * 0.94 + 6, g * 0.74]; })],
  posteriser: ["Postériser", [["Niveaux par couleur", 2, 16, 5]], (p, l, h, [n]) => parCanal(p, (i) => (Math.round((i / 255) * (n - 1)) * 255) / (n - 1))],
  negatif: ["Inverser les couleurs", [], (p) => parCanal(p, (i) => 255 - i)],
};

// [EFF-05]
function courbe(points) {
  const n = points.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((points[i + 1][1] - points[i][1]) / Math.max(1, points[i + 1][0] - points[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (x) => {
    if (x <= points[0][0]) return points[0][1];
    if (x >= points[n - 1][0]) return points[n - 1][1];
    const i = points.findLastIndex((p) => p[0] <= x), h = points[i + 1][0] - points[i][0], t = (x - points[i][0]) / h;
    return borne((2 * t ** 3 - 3 * t ** 2 + 1) * points[i][1] + (t ** 3 - 2 * t ** 2 + t) * h * m[i] + (3 * t ** 2 - 2 * t ** 3) * points[i + 1][1] + (t ** 3 - t ** 2) * h * m[i + 1], 0, 255);
  };
}
function appliquerCourbes(p, c) {
  const t = ["rvb", "r", "v", "b"].map((k) => { const f = courbe(c[k]); return Uint8ClampedArray.from({ length: 256 }, (_, i) => Math.round(f(i))); });
  for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = t[0][t[k + 1][p[i + k]]];
}
function echantillon(s, l, h, x, y, r) {
  const o = (borne(Math.round(y), 0, h - 1) * l + borne(Math.round(x), 0, l - 1)) * 4, a = s[o + 3];
  r[0] += s[o] * a; r[1] += s[o + 1] * a; r[2] += s[o + 2] * a; r[3] += a;
}
function flouSuivant(p, l, h, n, chemin) {
  const s = p.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const r = [0, 0, 0, 0], o = (y * l + x) * 4;
    for (let i = 0; i < n; i++) { const [a, b] = chemin(x, y, i / (n - 1) - 0.5); echantillon(s, l, h, a, b, r); }
    const a = r[3] || 1;
    p[o] = r[0] / a; p[o + 1] = r[1] / a; p[o + 2] = r[2] / a; p[o + 3] = r[3] / n;
  }
}
function sous(p, l, h, rayon, dx, dy, force, couleur, etendre) {
  const f = new Uint8ClampedArray(p.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
    const a = x - dx, b = y - dy;
    if (a >= 0 && b >= 0 && a < l && b < h) f[(y * l + x) * 4 + 3] = p[(b * l + a) * 4 + 3];
  }
  if (rayon) flouter(f, l, h, rayon);
  for (let i = 0; i < p.length; i += 4) {
    const a = p[i + 3] / 255, b = (Math.min(255, f[i + 3] * etendre) / 255) * force, t = a + b * (1 - a);
    if (!t) continue;
    for (let k = 0; k < 3; k++) p[i + k] = (p[i + k] * a + couleur[k] * b * (1 - a)) / t;
    p[i + 3] = t * 255;
  }
}

// [EFF-03]
const EFFETS = {
  flou: ["Flou gaussien", [["Rayon", 1, 60, 8]], (p, l, h, [r]) => flouter(p, l, h, r), "Flous"],
  mouvement: ["Flou de mouvement", [["Angle", -90, 90, 0], ["Longueur", 2, 120, 30]], (p, l, h, [a, d]) => {
    const c = Math.cos((a * Math.PI) / 180) * d, s = -Math.sin((a * Math.PI) / 180) * d;
    flouSuivant(p, l, h, 13, (x, y, t) => [x + c * t, y + s * t]);
  }, "Flous"],
  zoom: ["Flou de zoom", [["Force", 1, 60, 16]], (p, l, h, [f]) => flouSuivant(p, l, h, 13, (x, y, t) => [x + ((x - l / 2) * f * (t - 0.5)) / 100, y + ((y - h / 2) * f * (t - 0.5)) / 100]), "Flous"],
  transparence: ["Couleur vers transparence", [["Tolérance", 0, 100, 12], ["Adoucir les bords", 0, 60, 12]], (p, l, h, [t, d], [r, v, b]) => {
    for (let i = 0; i < p.length; i += 4) p[i + 3] *= borne((Math.max(Math.abs(p[i] - r), Math.abs(p[i + 1] - v), Math.abs(p[i + 2] - b)) - t * 2.55) / Math.max(1, d * 2.55), 0, 1);
  }, "Transparence", "Retire la couleur principale du calque. Prenez-la d'abord avec la pipette."],
  fondu: ["Opacité des pixels", [["Opacité", 0, 100, 50]], (p, l, h, [o]) => { for (let i = 3; i < p.length; i += 4) p[i] *= o / 100; }, "Transparence"],
  ombre: ["Ombre portée", [["Décalage horizontal", -60, 60, 8], ["Décalage vertical", -60, 60, 10], ["Flou", 0, 40, 9], ["Force", 0, 100, 65]], (p, l, h, [x, y, r, f]) => sous(p, l, h, r, x, y, f / 100, [0, 0, 0], 1), "Contours et ombres", "Demande un calque avec des zones transparentes : texte, forme, découpe."],
  contour: ["Contour et halo", [["Épaisseur", 1, 30, 5], ["Force", 0, 100, 100]], (p, l, h, [r, f], c) => sous(p, l, h, r, 0, 0, f / 100, c, 5), "Contours et ombres", "Utilise la couleur principale. Demande un calque avec des zones transparentes."],
  nettete: ["Netteté", [["Force", 0, 200, 70], ["Rayon", 1, 10, 2]], (p, l, h, [f, r]) => {
    const n = p.slice();
    flouter(n, l, h, r);
    for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] += ((p[i + k] - n[i + k]) * f) / 50;
  }],
  pixels: ["Pixelliser", [["Taille des blocs", 2, 80, 14]], (p, l, h, [t]) => {
    for (let y = 0; y < h; y += t)
      for (let x = 0; x < l; x += t) {
        const s = [0, 0, 0, 0], x1 = Math.min(l, x + t), y1 = Math.min(h, y + t);
        for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) {
          const o = (j * l + i) * 4, a = p[o + 3];
          s[0] += p[o] * a; s[1] += p[o + 1] * a; s[2] += p[o + 2] * a; s[3] += a;
        }
        const n = (x1 - x) * (y1 - y), a = s[3] || 1;
        for (let j = y; j < y1; j++) for (let i = x; i < x1; i++) {
          const o = (j * l + i) * 4;
          p[o] = s[0] / a; p[o + 1] = s[1] / a; p[o + 2] = s[2] / a; p[o + 3] = s[3] / n;
        }
      }
  }],
  grain: ["Grain photo", [["Force", 0, 100, 30]], (p, l, h, [f]) => {
    const r = Fonds.rnd(4242);
    for (let i = 0; i < p.length; i += 4) { const n = (r() - 0.5) * f * 1.6; p[i] += n; p[i + 1] += n; p[i + 2] += n; }
  }],
  vignettage: ["Vignettage", [["Force", 0, 100, 55], ["Étendue", 10, 100, 60]], (p, l, h, [f, e]) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const q = Math.hypot(x / l - 0.5, y / h - 0.5) * 1.414, k = 1 - (f / 100) * borne((q - (1 - e / 100)) / (e / 100), 0, 1) ** 1.6, o = (y * l + x) * 4;
      p[o] *= k; p[o + 1] *= k; p[o + 2] *= k;
    }
  }],
};

// [TXT-01]
function dessinerTexte(k) {
  const t = k.texte, c = ctx2(k.toile);
  c.clearRect(0, 0, k.toile.width, k.toile.height);
  c.font = `${t.italique ? "italic " : ""}${t.gras ? 700 : 400} ${t.taille}px ${t.police}`;
  c.lineJoin = "round";
  c.globalAlpha = (t.alpha ?? 255) / 255;
  const m = c.measureText("Hg"), haut = m.fontBoundingBoxAscent, bas = m.fontBoundingBoxDescent, pas = t.taille * 1.2;
  t.w = 0;
  const lignes = t.contenu.split("\n");
  lignes.forEach((s, i) => {
    const y = t.y + i * pas + (pas - haut - bas) / 2 + haut;
    if (t.ombre) Object.assign(c, { shadowColor: "#000a", shadowBlur: t.taille / 7, shadowOffsetX: t.taille / 28, shadowOffsetY: t.taille / 16 });
    if (t.contour) { c.lineWidth = t.contour * 2; c.strokeStyle = t.bord; c.strokeText(s, t.x, y); c.shadowColor = "transparent"; }
    c.fillStyle = t.couleur;
    c.fillText(s, t.x, y);
    c.shadowColor = "transparent";
    t.w = Math.max(t.w, c.measureText(s).width);
  });
  c.globalAlpha = 1;
  t.h = lignes.length * pas;
}
