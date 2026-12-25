// LE MONT OLYMPE VU DE DION, SOUS L'ORAGE — le fond du stade « Dion » de la Legende (25/12/2026).
//
// Un relief calcule (bruit en cretes), parcouru colonne par colonne depuis la plaine : ni photo, ni image generee. Deux
// sorties, a refaire en changeant une constante puis en relancant ce script :
//   olympe.webp  le tour d'horizon complet, 4096 x 768, ciel transparent en haut (src/game/dion-3d.ts l'enroule autour du stade).
//                Les colonnes sont serrees devant et larges derriere (`angle`, la meme loi que dion-3d.ts) : la montagne a 25
//                points par degre, le dos du stade cinq. Quatre fils se partagent les colonnes.
//   dion.webp    la montagne seule, detouree : le monument du lieu en 2D et a l'arrivee du voyage (decors.ts)
//
//   node tools/olympe-rendu.mjs tour & node tools/olympe-rendu.mjs mont & wait        (quinze secondes)
//   ... --brouillon sortie.png : un apercu rapide, sans toucher aux images du jeu
import sharp from 'sharp';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ICI = dirname(fileURLToPath(import.meta.url)), OU = join(ICI, '../src/assets/legende/decors');
const RAD = Math.PI / 180, PAS = process.argv.includes('--brouillon') ? 2 : 1;

// --- le bruit -------------------------------------------------------------------------------
const P = new Uint8Array(512);
{ let s = 20261225; const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const G2 = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const f5 = t => t * t * t * (t * (t * 6 - 15) + 10);
function bruit(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), a = x - X, b = y - Y, u = f5(a), v = f5(b);
  const g = (i, j) => { const q = G2[P[P[(X + i) & 255] + ((Y + j) & 255)] & 15]; return q[0] * (a - i) + q[1] * (b - j); };
  const n0 = g(0, 0) + u * (g(1, 0) - g(0, 0)), n1 = g(0, 1) + u * (g(1, 1) - g(0, 1));
  return (n0 + v * (n1 - n0)) * 1.5;
}
const fbm = (x, y, n) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * bruit(x, y); x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; a *= 0.5; } return s; };
/** Des cretes vives, des ravins : le relief calcaire de l'Olympe. */
function cretes(x, y, n) {
  let s = 0, a = 0.55, poids = 1;
  for (let i = 0; i < n; i++) {
    let r = 1 - Math.abs(bruit(x, y)); r *= r;
    s += a * r * poids; poids = Math.min(1, Math.max(0, r * 1.7));
    const x2 = x * 1.62 + y * 1.24 + 5.3; y = y * 1.62 - x * 1.24 - 3.1; x = x2; a *= 0.5;
  }
  return s;
}
const lisse = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// --- le relief : le massif droit devant (x), ses epaules, et une chaine basse tout autour -------
const SOMMETS = [   // x, y, hauteur, etalement (m) : Mytikas, le trone de Zeus, Skolio, les epaules
  [4300, 0, 1900, 980], [4500, 460, 1480, 620], [4450, -600, 1560, 700], [4700, 1450, 1060, 950], [4650, -1600, 1120, 1000],
  [5000, 2800, 680, 1150], [5000, -3000, 720, 1250],
];
function hauteur(x, y, n = 8) {
  let m = 0;
  const dx = fbm(x / 900, y / 900, 3) * 420, dy = fbm(x / 900 + 40, y / 900 - 7, 3) * 420;
  for (const [a, b, h, e] of SOMMETS) { const d = Math.hypot(x + dx - a, (y + dy - b) * 0.92) / e; m = Math.max(m, h * Math.exp(-Math.pow(d, 1.25) * 0.85)); }
  const r = Math.hypot(x, y), loin = lisse(3000, 5200, r) * (330 + 260 * fbm(x / 2600 + 3, y / 2600, 2));
  const base = Math.max(m, loin), c = cretes(x / 1050 + 2.2, y / 1050 + 0.7, n);
  return base * (0.42 + 0.78 * c) * lisse(1200, 3000, r) + 26 * fbm(x / 260, y / 260, 4);
}

/** L'angle (degres) d'une colonne du tour, u de 0 a 1. LA MEME LOI dans src/game/dion-3d.ts (angleDuTour). */
const SERRE = 0.45;
const angle = u => { const s = 2 * u - 1; return 180 * (SERRE * s + (1 - SERRE) * s * s * s); };

/** Rend une fenetre d'angles. `nuages` : le ciel d'orage peint derriere, qui s'efface vers le haut. */
function rendre({ W, H, a0, a1, bas, pxDeg, nuages, foret, tour, i0 = 0, tout = W }) {
  const o = new Float32Array(W * H * 4);
  const lune = [-0.45, -0.55, 0.70];
  for (let i = 0; i < W; i++) {
    const th = (tour ? angle((i0 + i + 0.5) / tout) : a0 + (a1 - a0) * (i + 0.5) / W) * RAD, ct = Math.cos(th), st = Math.sin(th), deg = th / RAD;
    // LE CIEL : la braise a l'horizon, des nuages d'orage, l'or qui tombe du sommet
    if (nuages) for (let j = 0; j < H; j++) {
      const el = bas + (H - 1 - j) / pxDeg, k = (j * W + i) * 4;
      if (el < -0.5) { o[k + 3] = 1; o[k] = 0.05; o[k + 1] = 0.02; o[k + 2] = 0.03; continue; }
      const e = Math.max(0.2, el), n = fbm(ct * 3.1 + 9, st * 3.1 + e * 0.13, 6), n2 = fbm(ct * 7 + e * 0.22 + 31, st * 7 - e * 0.1, 5);
      const dense = lisse(-0.28, 0.34, n + 0.45 * n2);
      let c = mel([0.17, 0.026, 0.022], [0.020, 0.010, 0.028], lisse(0, 15, e));
      c = mel(c, mel([0.27, 0.045, 0.030], [0.062, 0.030, 0.056], lisse(2, 20, e)), Math.pow(dense, 1.5) * 0.9);
      const feu = Math.exp(-e / 3.2); c = [c[0] + 0.50 * feu, c[1] + 0.075 * feu, c[2] + 0.012 * feu];
      // la lumiere des dieux : une trouee d'or au-dessus du sommet
      const da = deg * 0.75, de = (e - 27) * 1.05, q = Math.hypot(da, de), halo = Math.exp(-q * q / 34) + 0.24 * Math.exp(-q / 11);
      const t = halo * (0.18 + 1.15 * dense * dense);
      c = [c[0] + 1.05 * t, c[1] + 0.60 * t, c[2] + 0.19 * t];
      const alpha = 1 - lisse(29, 42, e + 4 * n);
      o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = alpha;
    }
    // LA MONTAGNE, de pres en loin : chaque pas ne peint que ce qui depasse des precedents
    let haut = H;   // la premiere ligne deja peinte
    for (let r = 1300; r < 7600 && haut > 0; r += PAS * (3 + r * 0.0011)) {
      const x = r * ct, y = r * st, h = hauteur(x, y), el = Math.atan2(h - 6, r) / RAD, j1 = Math.max(0, Math.round(H - 1 - (el - bas) * pxDeg));
      if (j1 >= haut) continue;
      const d = 7, hx = hauteur(x + d, y), hy = hauteur(x, y + d);
      let nx = -(hx - h) / d, ny = -(hy - h) / d; const l = Math.hypot(nx, ny, 1); nx /= l; ny /= l; const nz = 1 / l;
      const grain = fbm(x / 38, y / 38 + h / 60, 4);
      const roche = 0.034 + 0.026 * grain, neige = lisse(620, 1050, h + 260 * grain) * lisse(0.42, 0.72, nz + 0.12 * grain);
      let a = mel([roche * 1.15, roche * 0.95, roche * 1.12], [0.30, 0.31, 0.42], neige);
      const kl = Math.max(0, nx * lune[0] + ny * lune[1] + nz * lune[2]);
      // l'or vient du sommet et eclaire les faces qui le regardent ; la braise monte de la plaine
      const vs = [4300 - x, -y, 1900 - h], lv = Math.hypot(...vs), ko = Math.max(0, (nx * vs[0] + ny * vs[1] + nz * vs[2]) / lv) * Math.exp(-lv / 900) * 2.6;
      const kr = Math.max(0, -nx * ct - ny * st + 0.15) * Math.exp(-h / 420);
      const kl2 = Math.pow(kl, 1.7), L = [0.12 + 1.15 * kl2 + 5.0 * ko + 3.0 * kr, 0.11 + 1.25 * kl2 + 3.2 * ko + 0.36 * kr, 0.2 + 1.9 * kl2 + 1.1 * ko + 0.24 * kr];
      let c = [a[0] * L[0], a[1] * L[1], a[2] * L[2]];
      // la brume de la vallee, rouge ; et l'air qui bleuit le lointain
      const brume = (1 - Math.exp(-(r - 1300) / 5200)) * 0.30 + 0.6 * Math.exp(-h / 190) * lisse(1500, 4200, r);
      c = mel(c, mel([0.20, 0.028, 0.024], [0.040, 0.020, 0.038], lisse(80, 700, h)), Math.min(0.9, brume));
      for (let j = j1; j < haut; j++) { const k = (j * W + i) * 4; o[k] = c[0]; o[k + 1] = c[1]; o[k + 2] = c[2]; o[k + 3] = 1; }
      haut = j1;
    }
    // LA FORET, au pied : des cypres et des pins, noirs, serres
    if (foret) {
      const lar = 0.55; let e = -9;
      for (let q = -2; q <= 2; q++) {
        const id = Math.floor(deg / lar) + q, s = P[(id & 255)] / 255, s2 = P[(id + 91) & 255] / 255, cx = (id + 0.5 + (s2 - 0.5) * 0.8) * lar;
        const ht = 0.9 + 1.15 * s, ll = s2 > 0.55 ? 0.20 : 0.42, u = Math.abs(deg - cx) / ll;
        if (u < 1) e = Math.max(e, s2 > 0.55 ? ht * 1.25 * Math.sqrt(1 - u * u) : ht * 0.8 * (1 - u) + 0.1);
      }
      e = Math.max(e, 0.55 + 0.35 * fbm(ct * 30, st * 30, 4));
      const j1 = Math.max(0, Math.round(H - 1 - (e - bas) * pxDeg));
      for (let j = j1; j < H; j++) { const k = (j * W + i) * 4; o[k] = 0.006; o[k + 1] = 0.003; o[k + 2] = 0.005; o[k + 3] = 1; }
    }
  }
  const b = Buffer.alloc(W * H * 4);
  for (let k = 0; k < W * H; k++) {
    for (let c = 0; c < 3; c++) { const v = 1 - Math.exp(-o[k * 4 + c] * 1.45); b[k * 4 + c] = Math.round(255 * Math.min(1, Math.pow(v, 1 / 2.05))); }
    b[k * 4 + 3] = Math.round(255 * o[k * 4 + 3]);
  }
  return b;
}
const enImage = (b, W, H) => sharp(b, { raw: { width: W, height: H, channels: 4 }, limitInputPixels: false });

if (!isMainThread) { const b = rendre(workerData); parentPort.postMessage(b, [b.buffer]); }
/** La meme chose, partagee entre plusieurs fils : chacun rend sa bande de colonnes, reduite puis recollee. */
async function aPlusieurs(o, X, n = 4) {
  const lar = o.W / n, bandes = await Promise.all([...Array(n).keys()].map(k => new Promise((ok, ko) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { ...o, W: lar, i0: k * lar, tout: o.W } });
    w.on('message', ok); w.on('error', ko);
  })));
  const L = lar * 4, b = Buffer.alloc(o.W * o.H * 4);
  bandes.forEach((q, k) => { const s = Buffer.from(q.buffer, q.byteOffset, q.byteLength); for (let j = 0; j < o.H; j++) s.copy(b, j * o.W * 4 + k * L, j * L, (j + 1) * L); });
  return enImage(b, o.W, o.H);
}

if (isMainThread) {
const vue = process.argv.indexOf('--brouillon'), X = vue > 0 ? 1 : 2;   // (le surechantillonnage)
const veut = (n) => vue > 0 || !['tour', 'mont'].some(a => process.argv.includes(a)) || process.argv.includes(n);
const images = {
  // (en brouillon, un quart du tour, face a la montagne)
  tour: async () => (vue > 0 ? enImage(rendre({ W: 1024, H: 512, a0: -45, a1: 45, bas: -2, pxDeg: 4096 / 360, nuages: true, foret: true }), 1024, 512)
    : (await aPlusieurs({ W: 4096 * X, H: 768 * X, tour: true, bas: -2, pxDeg: 768 * X / 45, nuages: true, foret: true }, X)).resize(4096, 768, { kernel: 'lanczos3' }))
    .webp({ quality: 80, alphaQuality: 90, effort: 6 }).toBuffer(),
  mont: () => enImage(rendre({ W: 1500 * X, H: 760 * X, a0: -30, a1: 30, bas: 0, pxDeg: 1500 * X / 60, nuages: false, foret: true }), 1500 * X, 760 * X)
    .resize(1500, 760, { kernel: 'lanczos3' }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer(),
};
if (vue > 0) {
  await sharp({ create: { width: 1024, height: 512, channels: 3, background: '#0a0714' } }).composite([{ input: await images.tour() }]).png().toFile(process.argv[vue + 1]);
} else for (const [n, f] of [['tour', 'olympe.webp'], ['mont', 'dion.webp']]) if (veut(n)) {
  const b = await images[n]();
  await sharp(b).toFile(join(OU, f));
  console.log(f, b.length);
}
}
