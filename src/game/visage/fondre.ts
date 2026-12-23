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
const PART_DU_CORPS = 0.55;
const lin = new Float32Array(256).map((_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const srgb = (v: number) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);
const mediane = (l: number[]) => l.sort((a, b) => a - b)[l.length >> 1];

/** La peau de la photo (sRGB 0-255) : la mediane autour des reperes de peau nue. */
export function peauDe(im: Image4, pts: Float32Array): [number, number, number] {
  const c: number[][] = [[], [], []], r = Math.max(1, Math.round(Math.hypot(pts[30] - pts[456], pts[31] - pts[457]) * 0.015));   // (10 et 152 : front et menton)
  for (const i of PEAU) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
    const x = Math.round(pts[i * 3]) + b, y = Math.round(pts[i * 3 + 1]) + a;
    if (x < 0 || y < 0 || x >= im.width || y >= im.height) continue;
    for (let k = 0; k < 3; k++) c[k].push(im.data[(y * im.width + x) * 4 + k]);
  }
  return [mediane(c[0]) ?? 150, mediane(c[1]) ?? 110, mediane(c[2]) ?? 80];
}

/** Lire une image agrandie, au plus proche voisin adouci (bilineaire), en x,y de pixels. */
function lire(im: Image4, x: number, y: number, s: Float32Array | number[]) {
  const W = im.width, H = im.height, D = im.data;
  x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y));
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
  for (let k = 0; k < 4; k++) s[k] = (D[(y0 * W + x0) * 4 + k] * (1 - fx) + D[(y0 * W + x1) * 4 + k] * fx) * (1 - fy) + (D[(y1 * W + x0) * 4 + k] * (1 - fx) + D[(y1 * W + x1) * 4 + k] * fx) * fy;
}

export function fondre(im: Image4, pts: Float32Array, T: Tete, cote = 512): Fondu {
  const N = cote, A = new Float32Array(N * N * 3), vu = new Uint8Array(N * N), t4 = [0, 0, 0, 0];
  // 1. LA DEFORMATION : triangle par triangle, chaque pixel du corps va chercher le sien dans la photo
  for (let t = 0; t < TRIANGLES.length; t += 3) {
    const [a, b, c] = [TRIANGLES[t], TRIANGLES[t + 1], TRIANGLES[t + 2]];
    const ax = T.q[a * 2] * N, ay = T.q[a * 2 + 1] * N, bx = T.q[b * 2] * N, by = T.q[b * 2 + 1] * N, cx = T.q[c * 2] * N, cy = T.q[c * 2 + 1] * N;
    const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(d) < 1e-6) continue;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / d, v = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / d, w = 1 - u - v;
      if (u < -1e-3 || v < -1e-3 || w < -1e-3) continue;
      lire(im, u * pts[a * 3] + v * pts[b * 3] + w * pts[c * 3] - 0.5, u * pts[a * 3 + 1] + v * pts[b * 3 + 1] + w * pts[c * 3 + 1] - 0.5, t4);
      const o = y * N + x; A[o * 3] = t4[0]; A[o * 3 + 1] = t4[1]; A[o * 3 + 2] = t4[2]; vu[o] = 1;
    }
  }
  // 2. LA PEAU : le corps fait un bout du chemin vers la photo, borne (une photo trop sombre ne noircit pas le corps)
  const peau = peauDe(im, pts), teinte = [0, 1, 2].map((k) =>
    Math.max(0.55, Math.min(1.8, ((lin[peau[k]] + 0.004) / (lin[T.peau[k]] + 0.004)) ** PART_DU_CORPS))) as [number, number, number];
  // 3. LE FONDU : tout autour du visage, l'ecart entre la peau du corps et la photo est connu ; dedans, il se propage en
  // douceur (une membrane). La photo garde ses traits, et arrive au bord exactement a la couleur du corps.
  const n = 64, P = N / n, ecart = new Float32Array(n * n * 3), sait = new Uint8Array(n * n), dedans = new Uint8Array(n * n), nu = [0, 0, 0, 0];
  const M = T.nue.width / n, alpha = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let r = 0, v = 0, b = 0, k = 0;
    for (let i = 0; i < P; i++) for (let j = 0; j < P; j++) { const o = (y * P + i) * N + x * P + j; if (vu[o]) { r += lin[A[o * 3] | 0]; v += lin[A[o * 3 + 1] | 0]; b += lin[A[o * 3 + 2] | 0]; k++; } }
    const o = y * n + x; lire(T.nue, (x + 0.5) * M - 0.5, (y + 0.5) * M - 0.5, nu); alpha[o] = nu[3] / 255;
    if (k < P * P / 2) continue;
    dedans[o] = 1;
    const c = [r / k, v / k, b / k];
    for (let q = 0; q < 3; q++) ecart[o * 3 + q] = Math.log((lin[nu[q] | 0] * teinte[q] + 0.004) / (c[q] + 0.004));
    // (au bord, la peau seulement : ni les cheveux du corps, ni sa barbe, ni ceux de la photo ne donnent le ton)
    const franc = (z: number[], p: number[]) => { const e = [0, 1, 2].map((q) => Math.log((z[q] + 0.004) / (lin[p[q]] + 0.004))), m = (e[0] + e[1] + e[2]) / 3; return m > -0.75 && m < 0.75 && Math.max(...e.map((g) => Math.abs(g - m))) < 0.4; };
    if (alpha[o] > 0.04 && alpha[o] < 0.6 && franc([lin[nu[0] | 0], lin[nu[1] | 0], lin[nu[2] | 0]], T.peau) && franc(c, peau)) sait[o] = 1;
  }
  const general = [0, 1, 2].map((q) => Math.log((lin[T.peau[q]] * teinte[q] + 0.004) / (lin[peau[q]] + 0.004)));
  for (let o = 0; o < n * n; o++) if (!sait[o]) for (let q = 0; q < 3; q++) ecart[o * 3 + q] = general[q];
  for (let tour = 0; tour < 260; tour++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x; if (sait[o]) continue;
    const g = (y * n + Math.max(0, x - 1)) * 3, d = (y * n + Math.min(n - 1, x + 1)) * 3, h = (Math.max(0, y - 1) * n + x) * 3, b = (Math.min(n - 1, y + 1) * n + x) * 3;
    for (let q = 0; q < 3; q++) { const m = (ecart[g + q] + ecart[d + q] + ecart[h + q] + ecart[b + q]) / 4; ecart[o * 3 + q] += (m - ecart[o * 3 + q]) * 1.7; }
  }
  // 4. L'IMAGE : la photo corrigee, et l'alpha de la zone permise. Hors du visage, la peau du corps (les reductions
  // d'image melangent les pixels voisins : un bord noir ferait un lisere au loin)
  const S = new Uint8ClampedArray(N * N * 4), K = T.nue.width / N, e = [0, 0, 0];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x, s = o * 4; lire(T.nue, (x + 0.5) * K - 0.5, (y + 0.5) * K - 0.5, nu);
    if (!vu[o]) { for (let q = 0; q < 3; q++) S[s + q] = srgb(lin[nu[q] | 0] * teinte[q]); continue; }
    const fx = Math.max(0, Math.min(n - 1.001, (x + 0.5) / P - 0.5)), fy = Math.max(0, Math.min(n - 1.001, (y + 0.5) / P - 0.5)), x0 = fx | 0, y0 = fy | 0, u = fx - x0, v = fy - y0;
    for (let q = 0; q < 3; q++) {
      const i = (y0 * n + x0) * 3 + q;
      e[q] = (ecart[i] * (1 - u) + ecart[i + 3] * u) * (1 - v) + (ecart[i + n * 3] * (1 - u) + ecart[i + n * 3 + 3] * u) * v;
      S[s + q] = srgb((lin[A[o * 3 + q] | 0] + 0.004) * Math.exp(Math.max(-1.6, Math.min(1.6, e[q]))) - 0.004);
    }
    S[s + 3] = nu[3];
  }
  return { image: S, cote: N, teinte };
}
