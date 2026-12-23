// POSER LA PHOTO SUR UN CORPS (22/12/2026, MON VISAGE). Un calcul pur, sans ecran ni reseau : la photo et ses 468
// reperes d'un cote, ceux de la tete du corps de l'autre (tools/visage/calibrer.py). Rend l'image du visage telle que le
// corps le porte vu de face, bords fondus dans sa peau, et l'ecart de teinte a donner au reste de sa peau.
import type { Image4 } from './reperes.ts';
import { TRIANGLES } from './maillage.ts';

/** Ce qu'il faut savoir d'un corps : son cadre (metres : z0, z1, y0, y1), ses reperes (0..1 dans le cadre), sa peau. */
export type Tete = { cadre: [number, number, number, number]; q: Float32Array; peau: [number, number, number];
  /** Sa couleur nue vue de face ; l'alpha dit ou la photo a le droit d'aller. */ nue: Image4 };
export type Fondu = { image: Uint8ClampedArray; cote: number;
  /** Par combien multiplier la peau du corps (lineaire), pour aller vers celle de la photo. */ teinte: [number, number, number] };

/** Les reperes poses sur de la peau nue : joues, pommettes, front, arete du nez, menton. */
const PEAU = [50, 280, 101, 330, 205, 425, 187, 411, 108, 337, 151, 9, 6, 195, 199];
/** Quelle part de l'ecart de peau le corps prend a sa charge ; le reste, c'est la photo qui le fait. */
const PART_DU_CORPS = 0.75;
/** Quelle part de la lumiere de la photo on retire : les ombres presque en entier (elles resteraient collees au visage),
 *  les clartes moins (un cote surexpose n'a plus de matiere dessous). */
const PART_OMBRE = 0.95, PART_CLARTE = 0.7;
const lin = new Float32Array(256).map((_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const srgb = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
/** Un peu au-dessus du milieu : dans l'ombre ou a contre-jour, le milieu serait plus sombre que la peau. */
const claire = (l: number[]) => l.sort((a, b) => a - b)[Math.floor(l.length * 0.66)];

/** La peau de la photo (sRGB 0-255) : relevee autour des reperes de peau nue. */
export function peauDe(im: Image4, pts: Float32Array): [number, number, number] {
  const c: number[][] = [[], [], []], r = Math.max(1, Math.round(Math.hypot(pts[30] - pts[456], pts[31] - pts[457]) * 0.015));   // (10 et 152 : front et menton)
  for (const i of PEAU) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    const x = Math.round(pts[i * 3]) + b, y = Math.round(pts[i * 3 + 1]) + a;
    if (x < 0 || y < 0 || x >= im.width || y >= im.height) continue;
    for (let k = 0; k < 3; k++) c[k].push(im.data[(y * im.width + x) * 4 + k]);
  }
  return [claire(c[0]) ?? 150, claire(c[1]) ?? 110, claire(c[2]) ?? 80];
}

/** LA BALANCE DES BLANCS, PAR LA PEAU. Une peau humaine a toujours a peu pres les memes rapports rouge/vert et bleu/vert
 *  pour une clarte donnee (droites relevees sur les 16 corps) : une lampe jaune ou un ecran bleu s'en ecarte. Rend le gain
 *  de chaque canal (lineaire) qui ramene la photo pres de cette droite ; un ecart ordinaire (0,12) est une vraie carnation. */
export function blancs(peau: readonly number[]): [number, number, number] {
  const [r, g, b] = [0, 1, 2].map((k) => lin[peau[k] | 0] + 0.002), Y = Math.log(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const tirer = (e: number) => -Math.sign(e) * Math.max(0, Math.abs(e) - 0.12) * 0.9;
  const R = Math.exp(tirer(Math.log(r / g) - (0.596 - 0.111 * Y))), B = Math.exp(tirer(Math.log(b / g) - (0.085 * Y - 0.415)));
  const c = Math.exp(Y) / (0.2126 * r * R + 0.7152 * g + 0.0722 * b * B);
  return [R * c, c, B * c];
}
/** La peau de la photo sous une lumiere blanche (sRGB 0-255). */
export function peauNaturelle(im: Image4, pts: Float32Array): [number, number, number] {
  const p = peauDe(im, pts), g = blancs(p);
  return [0, 1, 2].map((k) => Math.min(255, Math.max(0, srgb(lin[p[k]] * g[k])))) as [number, number, number];
}

/** L'orientation de la peau en chaque repere (vers la droite, vers le bas), d'apres leur relief sur la photo. */
function pentes(pts: Float32Array): Float32Array {
  const V = new Float32Array(468 * 3);
  for (let t = 0; t < TRIANGLES.length; t += 3) {
    const [a, b, c] = [TRIANGLES[t] * 3, TRIANGLES[t + 1] * 3, TRIANGLES[t + 2] * 3];
    const ux = pts[b] - pts[a], uy = pts[b + 1] - pts[a + 1], uz = pts[b + 2] - pts[a + 2], vx = pts[c] - pts[a], vy = pts[c + 1] - pts[a + 1], vz = pts[c + 2] - pts[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    if (z < 0) { x = -x; y = -y; z = -z; }   // (toutes vers l'objectif)
    for (const i of [a, b, c]) { V[i] += x; V[i + 1] += y; V[i + 2] += z; }
  }
  for (let i = 0; i < V.length; i += 3) { const l = Math.hypot(V[i], V[i + 1], V[i + 2]) || 1; V[i] /= l; V[i + 1] /= l; V[i + 2] /= l; }
  return V;
}

/** Le dessus des sourcils, de gauche a droite ; entre les deux, le haut du nez (168) : une frange y descend plus bas. */
const SOURCILS = [70, 63, 105, 66, 107, 168, 336, 296, 334, 293, 300];
/** LES CHEVEUX SUR LE FRONT (une frange, une meche), par case : 1 la ou la photo ne doit pas aller, bords adoucis. Une ombre
 *  assombrit la peau sans la griser ; un cheveu fait les deux. Au-dessus des sourcils seulement : dessous, ce serait un oeil. */
function frange(c: Float32Array, dedans: Uint8Array, q: Float32Array, n: number, ton: number[]): Float32Array {
  const H = new Float32Array(n * n), P = SOURCILS.map((i) => [q[i * 2] * n, q[i * 2 + 1] * n]).sort((a, b) => a[0] - b[0]);
  for (let x = 0; x < n; x++) {
    let k = 0; while (k < P.length - 2 && P[k + 1][0] < x + 0.5) k++;
    const u = Math.max(0, Math.min(1, (x + 0.5 - P[k][0]) / Math.max(1e-6, P[k + 1][0] - P[k][0]))), bas = P[k][1] + (P[k + 1][1] - P[k][1]) * u - 0.7;
    for (let y = 0; y + 0.5 < bas; y++) {
      const o = y * n + x; if (!dedans[o]) continue;
      const e = [0, 1, 2].map((k) => Math.log(c[o * 3 + k] + 0.004) - ton[k]), m = (e[0] + e[1] + e[2]) / 3;
      if (m < -1.5 || (m < -0.6 && e[2] - e[0] > 0.16)) H[o] = 1;
    }
  }
  // (une case isolee est un grain de beaute ; un groupe s'elargit d'une case, puis s'adoucit)
  const voisins = (G: Float32Array, f: (l: number[]) => number) => G.map((_, o) => { const x = o % n, y = (o / n) | 0, l: number[] = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) l.push(G[Math.max(0, Math.min(n - 1, y + j)) * n + Math.max(0, Math.min(n - 1, x + i))]); return f(l); });
  const somme = (l: number[]) => l.reduce((a, b) => a + b, 0);
  let G = voisins(H, (l) => (l[4] && somme(l) >= 4 ? 1 : 0)); if (!G.some((v) => v)) return G;
  G = voisins(G, (l) => Math.max(...l)); G = voisins(G, (l) => somme(l) / 9);
  return voisins(G, (l) => somme(l) / 9);   // (il mord un peu sur le haut des sourcils : coupe net, le bas de la frange leur ferait un bloc)
}

/** LA LUMIERE DE LA PHOTO, par case de la grille (log, un canal apres l'autre) : ce qui, sur la peau, varie avec la place et
 *  l'orientation. Un ajustement qui se mefie de ce qui n'est pas de la peau (barbe, cheveux, yeux, lunettes). */
async function lumiere(c: Float32Array, pente: Float32Array, dedans: Uint8Array, n: number, ton: number[], pause: () => Promise<boolean>): Promise<Float32Array | null> {
  const L = new Float32Array(n * n * 3), D = 8;
  const cases: number[] = []; for (let o = 0; o < n * n; o++) if (dedans[o]) cases.push(o);
  const C = cases.length; if (C < 60) return L;
  const B = new Float64Array(C * D), Z = new Float64Array(C * 3), F = new Float64Array(3);
  for (let i = 0; i < C; i++) {
    const o = cases[i], x = (o % n) / n * 2 - 1, y = ((o / n) | 0) / n * 2 - 1;
    B.set([1, x, y, x * x, x * y, y * y, pente[o * 2], pente[o * 2 + 1]], i * D);
    for (let q = 0; q < 3; q++) Z[i * 3 + q] = Math.log(c[o * 3 + q] + 0.004) - ton[q];
  }
  const co: Float64Array[] = [0, 1, 2].map(() => new Float64Array(D));
  const calculer = (i: number) => { for (let q = 0; q < 3; q++) { let s = 0; for (let j = 0; j < D; j++) s += B[i * D + j] * co[q][j]; F[q] = s; } };
  for (let tour = 0; tour < 14; tour++) {
    if (!await pause()) return null;
    const A = new Float64Array(D * D), S = [0, 1, 2].map(() => new Float64Array(D));
    for (let i = 0; i < C; i++) {
      calculer(i);
      const z = i * 3, b = i * D, m = (Z[z] - F[0] + Z[z + 1] - F[1] + Z[z + 2] - F[2]) / 3;
      const gris = (Z[z + 2] - Z[z + 1]) - (F[2] - F[1]);   // (un poil est plus gris que la peau)
      const w = 1 / (1 + (m / (m < 0 ? 0.22 : 0.35)) ** 2) / (1 + (gris / 0.2) ** 2);
      for (let j = 0; j < D; j++) { const g = w * B[b + j]; for (let k = 0; k < D; k++) A[j * D + k] += g * B[b + k]; for (let q = 0; q < 3; q++) S[q][j] += g * Z[z + q]; }
    }
    for (let j = 1; j < D; j++) A[j * D + j] += C * (j === 3 || j === 5 ? 0.02 : 0.004);   // (retenue : pas de forme inventee)
    for (let q = 0; q < 3; q++) co[q] = resoudre(A, S[q], D);
  }
  for (let i = 0; i < C; i++) { calculer(i); for (let q = 0; q < 3; q++) { const v = Math.max(-1.4, Math.min(1, F[q])); L[cases[i] * 3 + q] = v * (v < 0 ? PART_OMBRE : PART_CLARTE); } }
  return L;
}
function resoudre(A0: Float64Array, S0: Float64Array, D: number): Float64Array {
  const A = A0.slice(), S = S0.slice();
  for (let i = 0; i < D; i++) {
    let p = i; for (let j = i + 1; j < D; j++) if (Math.abs(A[j * D + i]) > Math.abs(A[p * D + i])) p = j;
    if (Math.abs(A[p * D + i]) < 1e-9) continue;
    if (p !== i) { for (let k = 0; k < D; k++) { const t = A[i * D + k]; A[i * D + k] = A[p * D + k]; A[p * D + k] = t; } const t = S[i]; S[i] = S[p]; S[p] = t; }
    for (let j = 0; j < D; j++) if (j !== i) { const f = A[j * D + i] / A[i * D + i]; for (let k = i; k < D; k++) A[j * D + k] -= f * A[i * D + k]; S[j] -= f * S[i]; }
  }
  return S.map((v, i) => (Math.abs(A[i * D + i]) < 1e-9 ? 0 : v / A[i * D + i]));
}

/** Lire une image agrandie, au plus proche voisin adouci (bilineaire), en x,y de pixels. */
function lire(im: Image4, x: number, y: number, s: Float32Array | number[]) {
  const W = im.width, H = im.height, D = im.data;
  x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
  for (let k = 0; k < 4; k++) s[k] = (D[(y0 * W + x0) * 4 + k] * (1 - fx) + D[(y0 * W + x1) * 4 + k] * fx) * (1 - fy) + (D[(y1 * W + x0) * 4 + k] * (1 - fx) + D[(y1 * W + x1) * 4 + k] * fx) * fy;
}

/** Rendre la main au jeu toutes les 8 ms : ce calcul tombe parfois pendant qu'une course se prepare. */
const canal = typeof MessageChannel === 'undefined' ? null : new MessageChannel(), suite: (() => void)[] = [];
if (canal) canal.port1.onmessage = () => suite.shift()?.();
const souffle = () => new Promise<void>((ok) => { if (canal) { suite.push(ok); canal.port2.postMessage(0); } else setTimeout(ok, 0); });

/** null : `encore` a dit non en route. */
export async function fondre(im: Image4, pts: Float32Array, T: Tete, cote = 512, encore = () => true): Promise<Fondu | null> {
  let debut = performance.now();
  const pause = async () => { if (performance.now() - debut > 8) { await souffle(); debut = performance.now(); } return encore(); };
  const N = cote, A = new Float32Array(N * N * 3), vu = new Uint8Array(N * N), t4 = [0, 0, 0, 0];
  const n = 64, P = N / n, V = pentes(pts), pente = new Float32Array(n * n * 2);
  // 1. LA DEFORMATION : triangle par triangle, chaque pixel du corps va chercher le sien dans la photo
  for (let t = 0; t < TRIANGLES.length; t += 3) {
    if (t % 30 === 0 && !await pause()) return null;
    const [a, b, c] = [TRIANGLES[t], TRIANGLES[t + 1], TRIANGLES[t + 2]];
    const ax = T.q[a * 2] * N, ay = T.q[a * 2 + 1] * N, bx = T.q[b * 2] * N, by = T.q[b * 2 + 1] * N, cx = T.q[c * 2] * N, cy = T.q[c * 2 + 1] * N;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, w = 1 - u - v;
      if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
      const sx = u * pts[a * 3] + v * pts[b * 3] + w * pts[c * 3], sy = u * pts[a * 3 + 1] + v * pts[b * 3 + 1] + w * pts[c * 3 + 1];
      if (sx < -1 || sy < -1 || sx > im.width + 1 || sy > im.height + 1) continue;   // (un menton coupe : le corps garde le sien)
      lire(im, sx - 0.5, sy - 0.5, t4);
      const o = y * N + x; A[o * 3] = t4[0]; A[o * 3 + 1] = t4[1]; A[o * 3 + 2] = t4[2]; vu[o] = 1;
      const g = ((y / P) | 0) * n + ((x / P) | 0); for (let k = 0; k < 2; k++) pente[g * 2 + k] = u * V[a * 3 + k] + v * V[b * 3 + k] + w * V[c * 3 + k];
    }
  }
  // 2. LA PEAU : le corps fait un bout du chemin vers la photo, borne (une photo trop sombre ne noircit pas le corps)
  const peau = peauDe(im, pts), blanc = blancs(peau), ton = [0, 1, 2].map((k) => lin[peau[k]] * blanc[k]), teinte = [0, 1, 2].map((k) =>
    Math.max(0.45, Math.min(2.2, ((ton[k] + 0.004) / (lin[T.peau[k]] + 0.004)) ** PART_DU_CORPS))) as [number, number, number];
  // 3. LA LUMIERE DE LA PHOTO, retiree : le jeu a la sienne
  const M = T.nue.width / n, alpha = new Float32Array(n * n), c = new Float32Array(n * n * 3), dedans = new Uint8Array(n * n), nus = new Float32Array(n * n * 3), nu = [0, 0, 0, 0];
  if (!await pause()) return null;
  for (let y = 0; y < n; y++) { if (!await pause()) return null; for (let x = 0; x < n; x++) {
    const o = y * n + x; let k = 0;
    for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) { const p = (y * P + i) * N + x * P + j; if (vu[p]) { for (let q = 0; q < 3; q++) c[o * 3 + q] += lin[A[p * 3 + q] | 0] * blanc[q]; k++; } }
    if (k >= P * P / 2) { dedans[o] = 1; for (let q = 0; q < 3; q++) c[o * 3 + q] /= k; }
    lire(T.nue, (x + 0.5) * M - 0.5, (y + 0.5) * M - 0.5, nu); alpha[o] = nu[3] / 255; for (let q = 0; q < 3; q++) nus[o * 3 + q] = lin[nu[q] | 0];
  } }
  if (!await pause()) return null;
  const log = ton.map((v) => Math.log(v + 0.004)), cheveux = frange(c, dedans, T.q, n, log);
  for (let o = 0; o < n * n; o++) alpha[o] *= 1 - cheveux[o];
  // (la lumiere, elle, se calcule sur tout le front : une ombre prise pour une meche y laisserait une tache)
  const lum = await lumiere(c, pente, dedans, n, log, pause);
  if (!lum) return null;
  // 4. LE FONDU : tout autour du visage, l'ecart entre la peau du corps et la photo est connu ; dedans, il se propage en
  // douceur (une membrane). La photo garde ses traits, et arrive au bord exactement a la couleur du corps.
  const ecart = new Float32Array(n * n * 3), sait = new Uint8Array(n * n), refl = T.peau.map((v) => lin[v]);
  const general = [0, 1, 2].map((q) => Math.log((refl[q] * teinte[q] + 0.004) / (ton[q] + 0.004)));
  // (au bord, la peau seulement : ni les cheveux du corps, ni sa barbe, ni ceux de la photo ne donnent le ton)
  const franc = (z: number[], p: number[], bas: number) => { const e = [0, 1, 2].map((q) => Math.log((z[q] + 0.004) / (p[q] + 0.004))), m = (e[0] + e[1] + e[2]) / 3; return m > -bas && m < 0.6 && Math.max(...e.map((g) => Math.abs(g - m))) < 0.35; };
  for (let o = 0; o < n * n; o++) {
    for (let q = 0; q < 3; q++) ecart[o * 3 + q] = general[q];
    if (!dedans[o] || alpha[o] <= 0.04 || alpha[o] >= 0.6) continue;
    const f = [0, 1, 2].map((q) => c[o * 3 + q] * Math.exp(-lum[o * 3 + q])), z = [0, 1, 2].map((q) => nus[o * 3 + q]);
    if (!franc(z, refl, 0.6) || !franc(f, ton, 0.35)) continue;
    sait[o] = 1; for (let q = 0; q < 3; q++) ecart[o * 3 + q] = Math.log((z[q] * teinte[q] + 0.004) / (f[q] + 0.004));
  }
  for (let tour = 0; tour < 260; tour++) { if (!await pause()) return null; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x; if (sait[o]) continue;
    const g = (y * n + Math.max(0, x - 1)) * 3, d = (y * n + Math.min(n - 1, x + 1)) * 3, h = (Math.max(0, y - 1) * n + x) * 3, b = (Math.min(n - 1, y + 1) * n + x) * 3;
    for (let q = 0; q < 3; q++) { const m = (ecart[g + q] + ecart[d + q] + ecart[h + q] + ecart[b + q]) / 4; ecart[o * 3 + q] += (m - ecart[o * 3 + q]) * 1.7; }
  } }
  for (let i = 0; i < ecart.length; i++) ecart[i] = general[i % 3] + Math.max(-0.7, Math.min(0.7, ecart[i] - general[i % 3])) - lum[i];
  // 5. L'IMAGE : la photo corrigee, et l'alpha de la zone permise. Hors du visage, la peau du corps (les reductions
  // d'image melangent les pixels voisins : un bord noir ferait un lisere au loin)
  const S = new Uint8ClampedArray(N * N * 4), K = T.nue.width / N, e = [0, 0, 0];
  for (let y = 0; y < N; y++) { if (!await pause()) return null; for (let x = 0; x < N; x++) {
    const o = y * N + x, s = o * 4; lire(T.nue, (x + 0.5) * K - 0.5, (y + 0.5) * K - 0.5, nu);
    if (!vu[o]) { for (let q = 0; q < 3; q++) S[s + q] = srgb(lin[nu[q] | 0] * teinte[q]); continue; }
    const fx = Math.max(0, Math.min(n - 1.001, (x + 0.5) / P - 0.5)), fy = Math.max(0, Math.min(n - 1.001, (y + 0.5) / P - 0.5)), x0 = fx | 0, y0 = fy | 0, u = fx - x0, v = fy - y0;
    for (let q = 0; q < 3; q++) {
      const i = (y0 * n + x0) * 3 + q;
      e[q] = (ecart[i] * (1 - u) + ecart[i + 3] * u) * (1 - v) + (ecart[i + n * 3] * (1 - u) + ecart[i + n * 3 + 3] * u) * v;
      S[s + q] = srgb(Math.max(0, (lin[A[o * 3 + q] | 0] * blanc[q] + 0.004) * Math.exp(e[q]) - 0.004));
    }
    const ch = (cheveux[y0 * n + x0] * (1 - u) + cheveux[y0 * n + x0 + 1] * u) * (1 - v) + (cheveux[(y0 + 1) * n + x0] * (1 - u) + cheveux[(y0 + 1) * n + x0 + 1] * u) * v;
    S[s + 3] = nu[3] * (1 - Math.min(1, ch * 1.3));
  } }
  return { image: S, cote: N, teinte };
}
