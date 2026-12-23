// POSER LA PHOTO SUR UN CORPS (22/12/2026, MON VISAGE). Un calcul pur, sans ecran ni reseau : la photo et ses 468
// reperes d'un cote, ceux de la tete du corps de l'autre (tools/visage/calibrer.py). Rend l'image du visage telle que le
// corps le porte vu de face, bords fondus dans sa peau, et l'ecart de teinte a donner au reste de sa peau.
import type { Image4 } from './reperes.ts';
import { TRIANGLES } from './maillage.ts';

/** Ce qu'il faut savoir d'un corps : son cadre (metres : z0, z1, y0, y1), ses reperes (0..1 dans le cadre), sa peau, et ou
 *  elle finit sur le cote, devant l'oreille ou les cheveux (metres vers l'avant). */
export type Tete = { cadre: [number, number, number, number]; q: Float32Array; peau: [number, number, number]; bord: number;
  /** Sa couleur nue vue de face ; l'alpha dit ou la photo a le droit d'aller. */ nue: Image4 };
export type Fondu = { image: Uint8ClampedArray; cote: number;
  /** Par combien multiplier la peau du corps (lineaire), pour aller vers celle de la photo. */ teinte: [number, number, number];
  /** De combien deplacer la tete du corps (formeDe) ; et, pour une barbe, ou elle pousse et sa longueur (poils). */ forme: Uint8Array; /** 0 rase, 1 barbu. */ barbu: number; poils: Poils | null };
/** Les couleurs d'une barbe (lineaire) : ses poils a l'ombre, ses poils au jour. */
export type Poils = { sombre: [number, number, number]; clair: [number, number, number]; /** Le plus long (metres). */ long: number;
  /** Le contour de la barbe vue de face, d'une oreille a l'autre : (vers la droite, vers le bas), 0..1 dans le cadre. */ contour: [number, number][] };

/** Les reperes poses sur de la peau nue : joues, pommettes, front, arete du nez, menton. */
const PEAU = [50, 280, 101, 330, 205, 425, 187, 411, 108, 337, 151, 9, 6, 195, 199];
/** De combien un corps peut s'eclaircir, au plus : au-dela, les cheveux noirs d'un corps a la peau foncee palissent avec elle. */
const PLUS_CLAIR = 4;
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
  const vue = [claire(c[0].slice()) ?? 150, claire(c[1].slice()) ?? 110, claire(c[2].slice()) ?? 80] as [number, number, number];
  // LES REFLETS NE SONT PAS LA PEAU (23/12, une peau foncee sous un plafonnier sortait claire et rosee) : la peau rend sa
  // couleur, plus un voile blanc la ou elle brille. La moitie sombre des releves donne sa vraie teinte ; ce qui est plus
  // blanc qu'elle est du voile. Une peau claire n'est pas touchee (mateDe) : son voile et sa teinte se ressemblent.
  const P = c[0].map((v, i) => [lin[v], lin[c[1][i]], lin[c[2][i]]]), Y = (v: number[]) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  if (P.length < 30) return vue;
  P.sort((a, b) => Y(a) - Y(b));
  const part = mateDe(im, pts), rho = teinteMate(P);
  if (!part) return vue;
  const D = P.map((v) => mat(v, rho, 1)).sort((a, b) => Y(a) - Y(b)), l = D.slice((D.length * 0.4) | 0, (D.length * 0.62) | 0);
  return vue.map((v, k) => Math.round(v * (1 - part) + part * srgb(l.reduce((s, d) => s + d[k], 0) / l.length))) as [number, number, number];
}
/** Le tour des deux yeux, et la peau juste dessous. */
const YEUX = [[33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7], [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249]], CERNES = [230, 231, 229, 450, 451, 449, 101, 330, 118, 347];
/** LA PEAU EST-ELLE FONCEE ? 1 oui, 0 non. Une photo seule ne dit pas si une peau est claire dans l'ombre ou foncee au jour ;
 *  le blanc de l'oeil, sous la meme lumiere, si : la peau d'a cote en fait 0,5 a 0,85 fois la clarte quand elle est mate ou
 *  foncee, plus de 1,1 fois quand elle est claire (releve sur les photos d'essai). */
function mateDe(im: Image4, pts: Float32Array): number {
  const Y = (x: number, y: number) => { const o = (Math.max(0, Math.min(im.height - 1, y)) * im.width + Math.max(0, Math.min(im.width - 1, x))) * 4; return 0.2126 * lin[im.data[o]] + 0.7152 * lin[im.data[o + 1]] + 0.0722 * lin[im.data[o + 2]]; };
  const B: number[] = [], C: number[] = [], r = Math.max(1, Math.round(Math.hypot(pts[30] - pts[456], pts[31] - pts[457]) * 0.015));
  for (const o of YEUX) {
    const X = o.map((i) => pts[i * 3]), H = o.map((i) => pts[i * 3 + 1]);
    for (let y = Math.floor(Math.min(...H)); y <= Math.max(...H); y++) for (let x = Math.floor(Math.min(...X)); x <= Math.max(...X); x++) {
      let d = false; for (let a = 0, b = o.length - 1; a < o.length; b = a++) if ((H[a] > y) !== (H[b] > y) && x < (X[b] - X[a]) * (y - H[a]) / (H[b] - H[a]) + X[a]) d = !d;
      if (d) B.push(Y(x, y));
    }
  }
  if (B.length < 40) return 0;
  for (const i of CERNES) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) C.push(Y(Math.round(pts[i * 3]) + a, Math.round(pts[i * 3 + 1]) + b));
  B.sort((a, b) => a - b); C.sort((a, b) => a - b);
  return pente01(1.1, 0.85, C[C.length >> 1] / Math.max(1e-4, B[(B.length * 0.93) | 0]));
}
/** Le bleu sur le rouge de la peau la ou elle ne brille pas ; `P` trie du sombre au clair (lineaire). */
function teinteMate(P: number[][]): number {
  const l = P.slice((P.length * 0.08) | 0, Math.max(1, (P.length * 0.45) | 0)).map((v) => (v[2] + 0.002) / (v[0] + 0.002)).sort((a, b) => a - b);
  return Math.min(0.75, l[l.length >> 1]);
}
/** Cette couleur sans son voile blanc (une part). */
const mat = (v: ArrayLike<number>, rho: number, part: number) => { const s = part * Math.max(0, Math.min(0.8 * v[2], (v[2] - rho * v[0]) / (1 - rho))); return [v[0] - s, v[1] - s, v[2] - s]; };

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

/** Le menton et la machoire, hors des levres et de la moustache. */
const MENTON = [152, 148, 377, 176, 400, 199, 175, 171, 396, 32, 262, 135, 364, 169, 394, 170, 395, 140, 369, 136, 365, 150, 379, 149, 378, 210, 430, 214, 434, 138, 367];
/** Y A-T-IL UNE BARBE ? 0 non, 1 oui, d'apres le menton et la machoire (l'image N x N deja posee sur le corps). Une ombre
 *  assombrit une peau qui reste lisse ; des poils y mettent du grain (ecart-type du log : 0,3 a 0,5 contre 0,03 a 0,17
 *  releves), ou la rendent presque noire. Dans le doute, plutot oui : une ombre gardee se voit a peine, une barbe palie, si. */
function barbe(A: Float32Array, vu: Uint8Array, N: number, q: Float32Array, blanc: number[], ton: number[]): number {
  const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  let s = 0, k = 0; const r = Math.round(N / 85);
  for (const i of MENTON) {
    const x = Math.round(q[i * 2] * N), y = Math.round(q[i * 2 + 1] * N); let u = 0, uu = 0, c = 0;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const o = (y + b) * N + x + a; if (x + a < 0 || y + b < 0 || x + a >= N || y + b >= N || !vu[o]) continue;
      let l = 0; for (let j = 0; j < 3; j++) l += (Math.log(lin[A[o * 3 + j] | 0] * blanc[j] + 0.004) - ton[j]) / 3;
      u += l; uu += l * l; c++;
    }
    if (c < r * r) continue;
    const m = u / c, grain = Math.sqrt(Math.max(0, uu / c - m * m)); k++;
    s += Math.max(doux(0.13, 0.26, grain) * doux(-0.25, -0.7, m), doux(-1.4, -2.1, m));
  }
  return k ? doux(0.12, 0.45, s / k) : 0;
}

/** LA LUMIERE DE LA PHOTO, par case de la grille (log, un canal apres l'autre) : ce qui, sur la peau, varie avec la place et
 *  l'orientation. Un ajustement qui se mefie de ce qui n'est pas de la peau (barbe, cheveux, yeux, lunettes). */
async function lumiere(c: Float32Array, pente: Float32Array, dedans: Uint8Array, n: number, ton: number[], bas: number, barbu: number, pause: () => Promise<boolean>): Promise<Float32Array | null> {
  const L = new Float32Array(n * n * 3), D = 8;
  const cases: number[] = []; for (let o = 0; o < n * n; o++) if (dedans[o]) cases.push(o);
  const C = cases.length; if (C < 60) return L;
  const B = new Float64Array(C * D), Z = new Float64Array(C * 3), F = new Float64Array(3), sous = new Float32Array(C);
  for (let i = 0; i < C; i++) {
    const o = cases[i], x = (o % n) / n * 2 - 1, v = (o / n) | 0, y = (v > bas ? v + (bas - v) * barbu : v) / n * 2 - 1;   // (sous une barbe, la lumiere est celle des joues)
    sous[i] = v > bas ? 1 - 0.97 * barbu : 1;
    const poil = v > bas ? barbu : 0; B.set([1, x, y, x * x, x * y, y * y, pente[o * 2] * (1 - 0.6 * poil), pente[o * 2 + 1] * (1 - poil)], i * D);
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
      const w = sous[i] / (1 + (m / (m < 0 ? 0.22 : 0.35)) ** 2) / (1 + (gris / 0.2) ** 2);
      for (let j = 0; j < D; j++) { const g = w * B[b + j]; for (let k = 0; k < D; k++) A[j * D + k] += g * B[b + k]; for (let q = 0; q < 3; q++) S[q][j] += g * Z[z + q]; }
    }
    for (let j = 1; j < D; j++) A[j * D + j] += C * (j === 3 || j === 5 ? 0.02 : 0.004);   // (retenue : pas de forme inventee)
    for (let q = 0; q < 3; q++) co[q] = resoudre(A, S[q], D);
  }
  for (let i = 0; i < C; i++) { calculer(i); const m = (F[0] + F[1] + F[2]) / 3; for (let q = 0; q < 3; q++) { const v = Math.max(-1.4, Math.min(1, m + (F[q] - m) * 0.6));   // (sa couleur, a moitie : une joue pres d'une fenetre jaunissait)
    L[cases[i] * 3 + q] = v * (v < 0 ? PART_OMBRE : PART_CLARTE); } }
  return L;
}
/** Les reflets du front, du nez et des pommettes rejoignent la lumiere retiree : le jeu a les siens. Ni les yeux, ni la bouche. */
function matifier(c: Float32Array, lum: Float32Array, dedans: Uint8Array, q: Float32Array, n: number, bas: number, barbu: number, log: number[], mate: number) {
  const ton = log.map((v) => Math.exp(v) - 0.004), clarte = 0.2126 * ton[0] + 0.7152 * ton[1] + 0.0722 * ton[2], part = 0.75 * mate;
  if (part <= 0) return;
  const rho = Math.min(0.75, (ton[2] + 0.002) / (ton[0] + 0.002)) * 1.04, R = new Float32Array(n * n * 3), k = new Float32Array(n * n);
  const loinDe = (x: number, y: number, a: number, b: number, h: number) => { const u = (q[a * 2] + q[b * 2]) / 2, v = (q[a * 2 + 1] + q[b * 2 + 1]) / 2, l = Math.abs(q[a * 2] - q[b * 2]) * 0.62; return ((x - u) / l) ** 2 + ((y - v) / (l * h)) ** 2 > 1; };
  for (let o = 0; o < n * n; o++) {
    const x = (o % n + 0.5) / n, y = (((o / n) | 0) + 0.5) / n; if (!dedans[o]) continue; k[o] = 1;
    if (!loinDe(x, y, 33, 133, 0.55) || !loinDe(x, y, 362, 263, 0.55) || !loinDe(x, y, 61, 291, 0.5) || (y * n > bas && barbu > 0.3)) continue;
    const v = [c[o * 3], c[o * 3 + 1], c[o * 3 + 2]], m = mat(v, rho, part); if (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] < clarte * 0.8) continue;
    for (let j = 0; j < 3; j++) R[o * 3 + j] = Math.max(0, Math.log((v[j] + 0.004) / (m[j] + 0.004)));
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let w = 0; const s = [0, 0, 0]; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n || b >= n || !k[b * n + a]) continue; w++; for (let e = 0; e < 3; e++) s[e] += R[(b * n + a) * 3 + e]; }
    if (w) for (let e = 0; e < 3; e++) lum[(y * n + x) * 3 + e] += s[e] / w;
  }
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
  // 2. LA PEAU : celle du corps prend la teinte exacte de la photo. Seule sa clarte est bornee, pas chaque couleur a part :
  // bornees une a une, une peau foncee virait au mauve sur un corps clair.
  const peau = peauDe(im, pts), blanc = blancs(peau), ton = [0, 1, 2].map((k) => lin[peau[k]] * blanc[k]), brute = [0, 1, 2].map((k) => (ton[k] + 0.004) / (lin[T.peau[k]] + 0.004)),
    clarte = (0.2126 * ton[0] + 0.7152 * ton[1] + 0.0722 * ton[2] + 0.004) / (0.2126 * lin[T.peau[0]] + 0.7152 * lin[T.peau[1]] + 0.0722 * lin[T.peau[2]] + 0.004),
    teinte = brute.map((v) => v * Math.max(0.09, Math.min(PLUS_CLAIR, clarte)) / clarte) as [number, number, number];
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
  // (une meche du joueur laisse voir le front du corps, jamais son sourcil a lui)
  const clair = 0.2126 * lin[T.peau[0]] + 0.7152 * lin[T.peau[1]] + 0.0722 * lin[T.peau[2]];
  for (let o = 0; o < n * n; o++) if (cheveux[o] > 0 && alpha[o] > 0.05) { let m = 1; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const b = o + j * n + i; if (b >= 0 && b < n * n) m = Math.min(m, (0.2126 * nus[b * 3] + 0.7152 * nus[b * 3 + 1] + 0.0722 * nus[b * 3 + 2]) / clair); } cheveux[o] *= pente01(0.35, 0.7, m); }
  for (let o = 0; o < n * n; o++) alpha[o] *= 1 - cheveux[o];
  // (la lumiere, elle, se calcule sur tout le front : une ombre prise pour une meche y laisserait une tache)
  const bas = Math.round((T.q[2 * 2 + 1] * 0.6 + T.q[4 * 2 + 1] * 0.4) * n), barbu = barbe(A, vu, N, T.q, blanc, log), lum = await lumiere(c, pente, dedans, n, log, bas, barbu, pause);
  if (!lum) return null;
  matifier(c, lum, dedans, T.q, n, bas, barbu, log, mateDe(im, pts));
  const forme = formeDe(pts, T), touffe = barbu > 0.5 ? poils(im, pts, T, c, lum, log, blanc, dedans, forme) : null;
  if (!await pause()) return null;
  // 4. HORS DU VISAGE : la joue jusqu'a l'oreille, le dessous de la machoire. La photo ne les voit pas de face ; ce qu'elle
  // montre au bord (de la peau, ou une barbe) s'y prolonge. Les cases du bord meme n'y comptent pas : le fond y passe.
  const general = [0, 1, 2].map((q) => Math.log((lin[T.peau[q]] * teinte[q] + 0.004) / (ton[q] + 0.004)));
  const loin = profondeur(dedans, n), bord = new Float32Array(n * n * 3), poids = new Float32Array(n * n);
  for (let o = 0; o < n * n; o++) {
    if (!dedans[o] || loin[o] < 2 || loin[o] > 5) continue;
    const e = [0, 1, 2].map((q) => Math.log(c[o * 3 + q] + 0.004) - log[q] - lum[o * 3 + q]), m = (e[0] + e[1] + e[2]) / 3, g = Math.max(...e.map((v) => Math.abs(v - m)));
    // (de la peau, ou de la barbe s'il y en a une ; ni meche, ni branche de lunettes, ni fond)
    const w = Math.max(1 / (1 + (m / 0.25) ** 4) / (1 + (g / 0.12) ** 4), ((o / n) | 0) > bas && m < 0 ? barbu * (1 + 6 * m * m) : 0) + 1e-4;   // (vers l'oreille et le cou, une barbe est plus serree que sur la joue)
    poids[o] = w; for (let q = 0; q < 3; q++) bord[o * 3 + q] = w * c[o * 3 + q] * Math.exp(general[q] - lum[o * 3 + q]);
  }
  if (!await pause()) return null;
  await etaler(bord, poids, n, pause); if (!encore()) return null;
  for (let o = 0; o < n * n; o++) {   // (sans barbe, ce prolongement est de la peau : on le ramene pres de celle du corps)
    const e = [0, 1, 2].map((q) => { const p = lin[T.peau[q]] * teinte[q]; return Math.log(((poids[o] > 0 ? bord[o * 3 + q] / poids[o] : p) + 0.004) / (p + 0.004)); }), garde = 0.35 + 0.65 * barbu;
    for (let q = 0; q < 3; q++) bord[o * 3 + q] = Math.max(0, (lin[T.peau[q]] * teinte[q] + 0.004) * Math.exp(e[q] * garde) - 0.004);
  }
  // 5. L'IMAGE : la photo sous une lumiere neutre, puis son prolongement ; l'alpha est celui de la zone permise
  const S = new Uint8ClampedArray(N * N * 4), K = T.nue.width / N;
  for (let y = 0; y < N; y++) { if (!await pause()) return null; for (let x = 0; x < N; x++) {
    const o = y * N + x, s = o * 4; lire(T.nue, (x + 0.5) * K - 0.5, (y + 0.5) * K - 0.5, nu);
    const fx = Math.max(0, Math.min(n - 1.001, (x + 0.5) / P - 0.5)), fy = Math.max(0, Math.min(n - 1.001, (y + 0.5) / P - 0.5)), x0 = fx | 0, y0 = fy | 0, u = fx - x0, v = fy - y0, g = y0 * n + x0;
    const entre = (G: Float32Array, pas = 1, k = 0) => (G[g * pas + k] * (1 - u) + G[(g + 1) * pas + k] * u) * (1 - v) + (G[(g + n) * pas + k] * (1 - u) + G[(g + n + 1) * pas + k] * u) * v;
    // (de trois a sept millimetres du bord, le passage de la photo a son prolongement)
    const f = vu[o] ? Math.max(0, Math.min(1, (entre(loin) - 0.9) / 1.6)) : 0, part = f * f * (3 - 2 * f);
    for (let q = 0; q < 3; q++) {
      const photo = part ? Math.max(0, (lin[A[o * 3 + q] | 0] * blanc[q] + 0.004) * Math.exp(general[q] - entre(lum, 3, q)) - 0.004) : 0;
      S[s + q] = srgb(photo * part + entre(bord, 3, q) * (1 - part));
    }
    S[s + 3] = nu[3] * (1 - Math.min(1, entre(cheveux) * 1.3));
  } }
  return { image: S, cote: N, teinte, forme, barbu, poils: touffe };
}

/** La machoire, d'une oreille a l'autre. */
const MACHOIRE = [234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379, 365, 397, 288, 361, 323, 454];
const LEVRES = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185];
/** La longueur que vaut 255 dans la grille (metres). */
export const COURSE_POIL = 0.045;
const pente01 = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** OU POUSSE LA BARBE, ET SA LONGUEUR. Sur le visage, les cases sombres et grises sous le nez. Autour, ce qui depasse de la
 *  machoire sur la photo : les reperes tombent sur le vrai menton, sous les poils. Ecrit dans les deux voies libres de la
 *  grille de forme (bleu : la pilosite ; alpha : la longueur) ; null si rien ne depasse assez pour avoir du volume. */
function poils(im: Image4, pts: Float32Array, T: Tete, c: Float32Array, lum: Float32Array, ton: number[], blanc: number[], dedans: Uint8Array, forme: Uint8Array): Poils | null {
  const n = 64, q = T.q, M = new Float32Array(n * n), H = T.cadre[3] - T.cadre[2], W = T.cadre[1] - T.cadre[0];
  const ecart = (o: number) => { let m = 0; for (let k = 0; k < 3; k++) m += (Math.log(c[o * 3 + k] + 0.004) - ton[k] - lum[o * 3 + k]) / 3; return m; };
  const dansLevres = (x: number, y: number) => { let d = false; for (let i = 0, j = LEVRES.length - 1; i < LEVRES.length; j = i++) { const a = LEVRES[i] * 2, b = LEVRES[j] * 2; if ((q[a + 1] > y) !== (q[b + 1] > y) && x < (q[b] - q[a]) * (y - q[a + 1]) / (q[b + 1] - q[a + 1]) + q[a]) d = !d; } return d; };
  const narines = q[2 * 2 + 1] + 0.012, ailes = [q[129 * 2], q[358 * 2]].sort((a, b) => a - b), tempe = Math.min(q[234 * 2 + 1], q[454 * 2 + 1]);
  // 1. les cases du visage
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, u = (x + 0.5) / n, v = (y + 0.5) / n; if (!dedans[o]) continue;
    const m = ecart(o), levre = dansLevres(u, v), pres = Math.min(Math.abs(u - q[234 * 2]), Math.abs(u - q[454 * 2]));
    const place = v > narines ? 1 : u > ailes[0] - 0.02 && u < ailes[1] + 0.02 ? 0 : pente01(narines - 0.16, narines, v) + pente01(0.16, 0.05, pres) * pente01(tempe, tempe + 0.08, v);
    M[o] = Math.min(1, place) * (levre ? pente01(-0.75, -1.3, m) : pente01(-0.35, -0.95, m));
  }
  const flou = (G: Float32Array) => G.map((_, o) => { const x = o % n, y = (o / n) | 0; let s = 0, k = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a < 0 || b < 0 || a >= n || b >= n || !dedans[b * n + a]) continue; s += G[b * n + a]; k++; } return k ? s / k : 0; });
  const F = flou(M);
  // 2. sa couleur : les cases les plus velues, dans l'ombre et au jour
  const P: number[][] = [], e = Math.hypot(pts[30] - pts[456], pts[31] - pts[457]);
  for (const i of [...MACHOIRE.slice(4, -4), ...MENTON]) {
    const g = Math.min(n - 1, (q[i * 2 + 1] * n) | 0) * n + Math.min(n - 1, (q[i * 2] * n) | 0); if (F[g] < 0.5 && dedans[g]) continue;
    const r = Math.max(1, Math.round(e * 0.012)); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = Math.round(pts[i * 3]) + a, y = Math.round(pts[i * 3 + 1]) + b; if (x >= 0 && y >= 0 && x < im.width && y < im.height) P.push([0, 1, 2].map((k) => lin[im.data[(y * im.width + x) * 4 + k]] * blanc[k])); }
  }
  if (P.length < 60) return null;
  P.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]);
  const tranche = (a: number, b: number) => { const l = P.slice((P.length * a) | 0, Math.max(1, (P.length * b) | 0)); return [0, 1, 2].map((k) => l.reduce((s, v) => s + v[k], 0) / l.length) as [number, number, number]; };
  const sombre = tranche(0.05, 0.4), clair = tranche(0.9, 0.99), milieu = tranche(0.2, 0.8);
  // 3. ce qui depasse de la machoire, tout autour : on s'eloigne de la bouche tant que ce sont des poils
  const metre = Math.hypot((q[10 * 2] - q[152 * 2]) * W, (q[10 * 2 + 1] - q[152 * 2 + 1]) * H) / e, clarte = (v: number[]) => Math.log(0.3 * v[0] + 0.5 * v[1] + 0.2 * v[2] + 0.004), teinte = (v: number[]) => Math.log((v[0] + 0.004) / (v[2] + 0.004));
  const peau = ton.map((v) => Math.exp(v)), noir = clarte(milieu), limite = noir + 0.55 * (clarte(peau) - noir), gris = teinte(milieu), rose = teinte(peau);
  const pas = 0.0015, R = Math.max(1, Math.round(0.0022 / metre)), saut = Math.max(1, Math.round(R / 3));
  const L = MACHOIRE.map((i) => {
    const dx = pts[i * 3] - pts[39], dy = pts[i * 3 + 1] - pts[40], l = Math.hypot(dx, dy) || 1; let somme = 0, haut = 0, long = 0;
    for (let s = pas; s < COURSE_POIL; s += pas) {
      const X = Math.round(pts[i * 3] + dx / l * s / metre), Y = Math.round(pts[i * 3 + 1] + dy / l * s / metre), v = [0, 0, 0]; let k = 0, a1 = 0, a2 = 0;
      if (X < R || Y < R || X >= im.width - R || Y >= im.height - R) return long > s - 0.006 ? NaN : long;   // (coupee par le bord de la photo)
      for (let b = -R; b <= R; b += saut) for (let a = -R; a <= R; a += saut) { const p = [0, 1, 2].map((j) => lin[im.data[((Y + b) * im.width + X + a) * 4 + j]] * blanc[j]), t = clarte(p); for (let j = 0; j < 3; j++) v[j] += p[j]; a1 += t; a2 += t * t; k++; }
      for (let j = 0; j < 3; j++) v[j] /= k;
      // (sombre, et avec du grain ou plus gris que la peau : une ombre au cou garde la teinte de la peau, un manteau est lisse)
      const grain = Math.sqrt(Math.max(0, a2 / k - (a1 / k) ** 2)), ecart = Math.abs(teinte(v) - gris) / Math.max(0.2, Math.abs(rose - gris));
      somme += pente01(limite + 0.4, limite - 0.1, clarte(v)) * Math.max(pente01(0.16, 0.3, grain), pente01(0.75, 0.4, ecart)) - 0.5;
      if (somme > haut) { haut = somme; long = s; }   // (la ou l'on quitte les poils dans l'ensemble : une boucle claire n'arrete rien)
    }
    return long > COURSE_POIL - 0.004 ? NaN : long;   // (un fond aussi sombre que la barbe : on ne sait pas)
  });
  const connus = L.filter((v) => !Number.isNaN(v)).sort((a, b) => a - b), median = connus.length > 5 ? connus[connus.length >> 1] : 0.006;
  const lisse = L.map((_, i) => { const v = L.slice(Math.max(0, i - 2), i + 3).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b); return v.length ? (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2 : median; });
  // (une barbe courte se lit sur la photo elle-meme : du volume l'epaissirait. Au-dela d'un centimetre et demi, il en faut)
  const long = lisse.slice(7, 14).sort((a, b) => a - b)[3], force = pente01(0.013, 0.024, long); if (force < 0.05) return null;
  // 4. sur la grille, plus large que le visage : la pilosite du bord se prolonge vers l'oreille et sous le menton
  const bordees: [number, number, number][] = []; const loin = profondeur(dedans, n);
  for (let o = 0; o < n * n; o++) if (loin[o] >= 2.5 && loin[o] <= 4.5) bordees.push([(o % n + 0.5) / n, (((o / n) | 0) + 0.5) / n, F[o]]);
  const bouche = q[13 * 2 + 1], coins = [q[61 * 2], q[291 * 2]].sort((a, b) => a - b);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const o = y * n + x, u = ((x + 0.5) / n - 0.5) * CADRE_FORME + 0.5, v = ((y + 0.5) / n - 0.5) * CADRE_FORME + 0.5, gx = u * n - 0.5, gy = v * n - 0.5, i = Math.round(gx), j = Math.round(gy);
    let f = 0;
    if (i >= 0 && j >= 0 && i < n && j < n && dedans[j * n + i] && loin[j * n + i] >= 2.5) f = F[j * n + i];
    else { let w = 0; for (const [a, b, g] of bordees) { const d = ((a - u) * W) ** 2 + ((b - v) * H) ** 2 + 4e-6, k = 1 / (d * d); w += k; f += k * g; } f = w ? f / w : 0;
      // (elle suit la machoire : ni le cou, ni la nuque)
      let d = 1; for (let k = 1; k < MACHOIRE.length; k++) { const a = MACHOIRE[k - 1] * 2, b = MACHOIRE[k] * 2, ax = (u - q[a]) * W, ay = (v - q[a + 1]) * H, bx = (q[b] - q[a]) * W, by = (q[b + 1] - q[a + 1]) * H, t = Math.max(0, Math.min(1, (ax * bx + ay * by) / (bx * bx + by * by || 1))); d = Math.min(d, Math.hypot(ax - t * bx, ay - t * by)); }
      if (v > narines && !(i >= 0 && j >= 0 && i < n && j < n && dedans[j * n + i])) f *= pente01(0.015, 0.005, d); }
    // (les favoris tiennent dans les deux cases du bord, que le reste evite a cause du fond de la photo)
    if (v < narines && v > tempe) { let g = 0; const jj = Math.max(0, Math.min(n - 1, j)); for (let k = -3; k <= 3; k++) { const a = Math.max(0, Math.min(n - 1, i)) + k, b = jj * n + a; if (a >= 0 && a < n && dedans[b] && loin[b] >= 1 && loin[b] < 3) g = Math.max(g, F[b]); } const pres = Math.min(u - q[234 * 2], q[454 * 2] - u); f = Math.max(f, 0.9 * g * pente01(0.07, 0.01, pres) * pente01(tempe, tempe + 0.05, v)); }
    let w = 0, s = 0; MACHOIRE.forEach((p, k) => { const d = ((q[p * 2] - u) * W) ** 2 + ((q[p * 2 + 1] - v) * H) ** 2 + 2e-5, z = 1 / (d * d); w += z; s += z * lisse[k]; });
    // (la moustache et le tour de la bouche sont plus courts que ce qui pend de la machoire)
    const face = pente01(0.0, 0.035, Math.min(...MACHOIRE.map((p) => Math.hypot((q[p * 2] - u) * W, (q[p * 2 + 1] - v) * H)))), moustache = v < bouche + 0.02 && u > coins[0] - 0.05 && u < coins[1] + 0.05 ? 0.4 : 1;
    forme[o * 4 + 2] = Math.round(255 * Math.min(1, f) * (0.4 + 0.6 * force)); forme[o * 4 + 3] = Math.round(255 * Math.min(1, Math.max(0.003, s / w) * (1 - 0.35 * face) * moustache / COURSE_POIL));
  }
  // (le contour : chaque point de la machoire du corps, pousse de sa longueur en s'eloignant de la bouche)
  const contour = MACHOIRE.map((p, k) => { const x = (q[p * 2] - q[13 * 2]) * W, y = (q[p * 2 + 1] - q[13 * 2 + 1]) * H, l = Math.hypot(x, y) || 1, s = 1 + lisse[k] / l; return [q[13 * 2] + x * s / W, q[13 * 2 + 1] + y * s / H] as [number, number]; });
  return { sombre, clair, long, contour };
}

/** A combien de cases du bord est chaque case du visage (0 dehors), dans les huit directions. */
function profondeur(dedans: Uint8Array, n: number): Float32Array {
  const D = new Float32Array(n * n).map((_, o) => (dedans[o] ? 99 : 0)), au = (x: number, y: number) => (x < 0 || y < 0 || x >= n || y >= n ? 0 : D[y * n + x]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) D[y * n + x] = Math.min(D[y * n + x], au(x - 1, y) + 1, au(x, y - 1) + 1, au(x - 1, y - 1) + 1.4, au(x + 1, y - 1) + 1.4);
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--) D[y * n + x] = Math.min(D[y * n + x], au(x + 1, y) + 1, au(x, y + 1) + 1, au(x + 1, y + 1) + 1.4, au(x - 1, y + 1) + 1.4);
  return D;
}
/** Etaler des couleurs ponderees sur toute la grille : chaque case prend celles du bord, les plus proches bien plus fort. */
async function etaler(C: Float32Array, W: Float32Array, n: number, pause: () => Promise<boolean>) {
  const S: number[] = []; for (let o = 0; o < n * n; o++) if (W[o] > 0) S.push(o % n, (o / n) | 0, W[o], C[o * 3] / W[o], C[o * 3 + 1] / W[o], C[o * 3 + 2] / W[o]);
  for (let o = 0; o < n * n; o++) {
    if (o % 64 === 0 && !await pause()) return;
    const x = o % n, y = (o / n) | 0; let w = 0, r = 0, g = 0, b = 0;
    for (let i = 0; i < S.length; i += 6) { const d = (S[i] - x) ** 2 + (S[i + 1] - y) ** 2 + 5, k = S[i + 2] / (d * d * d); w += k; r += k * S[i + 3]; g += k * S[i + 4]; b += k * S[i + 5]; }
    W[o] = w; C[o * 3] = r; C[o * 3 + 1] = g; C[o * 3 + 2] = b;
  }
}

/** Le cadre de la forme : celui du visage, agrandi autour de son centre (le cou et les tempes suivent en douceur). */
export const CADRE_FORME = 1.7;
/** De combien une couleur de 0 a 255 deplace la tete, au plus (metres). */
export const COURSE_FORME = 0.016;
/** LA FORME DU VISAGE. La photo est etiree sur les reperes du corps : ses traits y sont, mais a l'ecartement du corps. Rend
 *  de combien deplacer chaque point de la tete (vers la droite de l'image, vers le bas ; 64 x 64, 128 = immobile) pour
 *  que les yeux, le nez, la bouche et la machoire reprennent les proportions de la photo. */
export function formeDe(pts: Float32Array, T: Tete): Uint8Array {
  const n = 64, L = T.cadre[1] - T.cadre[0], H = T.cadre[3] - T.cadre[2], q = new Float64Array(468 * 2);
  for (let i = 0; i < 468; i++) { q[i * 2] = T.q[i * 2] * L; q[i * 2 + 1] = T.q[i * 2 + 1] * H; }
  // 1. la photo vue de face : la pose de la tete (rotation, taille, place) qui colle le mieux aux reperes du corps
  const A = new Float64Array(16), S = [new Float64Array(4), new Float64Array(4)], m = [0, 1, 2].map((k) => { let s = 0; for (let i = 0; i < 468; i++) s += pts[i * 3 + k]; return s / 468; });
  const e = Math.hypot(pts[30] - pts[456], pts[31] - pts[457]) || 1, P = (i: number) => [0, 1, 2].map((k) => (pts[i * 3 + k] - m[k]) / e);
  for (let i = 0; i < 468; i++) { const b = [...P(i), 1]; for (let j = 0; j < 4; j++) { for (let k = 0; k < 4; k++) A[j * 4 + k] += b[j] * b[k]; for (let k = 0; k < 2; k++) S[k][j] += b[j] * q[i * 2 + k]; } }
  let [X, Y] = S.map((s) => [...resoudre(A, s, 4)].slice(0, 3));
  // (les deux axes de l'image, remis d'equerre et a la meme echelle : l'ecart, c'est justement la forme)
  for (let t = 0; t < 30; t++) {
    const lx = Math.hypot(...X), ly = Math.hypot(...Y), g = (lx + ly) / 2, d = (X[0] * Y[0] + X[1] * Y[1] + X[2] * Y[2]) / (lx * ly);
    [X, Y] = [X.map((v, k) => (v / lx - Y[k] / ly * d / 2) * g), Y.map((v, k) => (v / ly - X[k] / lx * d / 2) * g)];
  }
  const F = new Float64Array(468 * 2); for (let i = 0; i < 468; i++) { const p = P(i); F[i * 2] = p[0] * X[0] + p[1] * X[1] + p[2] * X[2]; F[i * 2 + 1] = p[0] * Y[0] + p[1] * Y[1] + p[2] * Y[2]; }
  // (sa taille et sa place : au mieux sur ce corps)
  const c = [0, 0, 0, 0]; for (let i = 0; i < 468; i++) { c[0] += F[i * 2] / 468; c[1] += F[i * 2 + 1] / 468; c[2] += q[i * 2] / 468; c[3] += q[i * 2 + 1] / 468; }
  let ab = 0, aa = 0; for (let i = 0; i < 936; i++) { const a = F[i] - c[i & 1], b = q[i] - c[2 + (i & 1)]; ab += a * b; aa += a * a; }
  const D = new Float64Array(936), k = ab / aa;
  const yeux = (q[159 * 2 + 1] + q[386 * 2 + 1]) / 2, front = q[10 * 2 + 1];
  for (let i = 0; i < 468; i++) {
    let dx = (F[i * 2] - c[0]) * k + c[2] - q[i * 2], dy = (F[i * 2 + 1] - c[1]) * k + c[3] - q[i * 2 + 1];
    // (le haut du front est sous les cheveux du corps : il ne bouge presque pas ; et personne ne bouge de plus de 13 mm)
    const h = Math.max(0, Math.min(1, (q[i * 2 + 1] - front) / Math.max(1e-6, yeux - front))), r = (0.2 + 0.8 * h * h * (3 - 2 * h)) / Math.sqrt(1 + (dx * dx + dy * dy) / 0.013 ** 2);
    dx *= r; dy *= r; D[i * 2] = dx; D[i * 2 + 1] = dy;
  }
  // 2. sur une grille : connu dans le visage, puis en pente douce jusqu'a zero au bord du cadre
  const G = new Float32Array(n * n * 2), su = new Uint8Array(n * n), au = (v: number) => ((v - 0.5) / CADRE_FORME + 0.5) * n;
  for (let t = 0; t < TRIANGLES.length; t += 3) {
    const I = [TRIANGLES[t], TRIANGLES[t + 1], TRIANGLES[t + 2]], x = I.map((i) => au(T.q[i * 2])), y = I.map((i) => au(T.q[i * 2 + 1])), d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2]);
    if (Math.abs(d) < 1e-9) continue;
    for (let v = Math.max(0, Math.floor(Math.min(...y))); v <= Math.min(n - 1, Math.ceil(Math.max(...y))); v++) for (let u = Math.max(0, Math.floor(Math.min(...x))); u <= Math.min(n - 1, Math.ceil(Math.max(...x))); u++) {
      const a = ((y[1] - y[2]) * (u + 0.5 - x[2]) + (x[2] - x[1]) * (v + 0.5 - y[2])) / d, b = ((y[2] - y[0]) * (u + 0.5 - x[2]) + (x[0] - x[2]) * (v + 0.5 - y[2])) / d, w = [a, b, 1 - a - b];
      if (Math.min(...w) < -1e-3) continue;
      su[v * n + u] = 1; for (let z = 0; z < 2; z++) G[(v * n + u) * 2 + z] = w[0] * D[I[0] * 2 + z] + w[1] * D[I[1] * 2 + z] + w[2] * D[I[2] * 2 + z];
    }
  }
  const lisser = (libre: (o: number) => boolean, force: number) => { for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const o = y * n + x; if (libre(o)) for (let z = 0; z < 2; z++) { const i = o * 2 + z; G[i] += ((G[i - 2] + G[i + 2] + G[i - n * 2] + G[i + n * 2]) / 4 - G[i]) * force; } } };
  for (let tour = 0; tour < 160; tour++) lisser((o) => !su[o], 1.75);
  for (let tour = 0; tour < 6; tour++) lisser(() => true, 0.8);   // (les reperes tremblent d'un demi-millimetre : la peau, non)
  const R = new Uint8Array(n * n * 4);
  for (let o = 0; o < n * n; o++) { for (let z = 0; z < 2; z++) R[o * 4 + z] = Math.max(1, Math.min(255, Math.round(128 + G[o * 2 + z] / COURSE_FORME * 127))); R[o * 4 + 3] = 255; }
  return R;
}
