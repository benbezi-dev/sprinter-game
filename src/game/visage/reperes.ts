// TROUVER LE VISAGE SUR LA PHOTO, SUR L'APPAREIL (22/12/2026, MON VISAGE). Deux temps, comme MediaPipe : ou est le visage
// (detecteur, 128 x 128), puis ses 468 reperes (192 x 192), relus une seconde fois dans un cadre pris sur les premiers.
// (n'importe que reseau.ts : tools/visage/verifier-modeles.mjs s'en sert avec Node)
import { calculer, type Reseau } from './reseau.ts';

/** Une image en RGBA, ligne par ligne (un ImageData, ou la meme chose cote Node). */
export type Image4 = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
/** Un cadre carre tourne : centre, cote (pixels de l'image), angle (radians). */
type Cadre = { x: number; y: number; cote: number; angle: number };

/** Lire un cadre de l'image en N x N, chaque pixel moyenne sur ce qu'il couvre ; le dehors est noir ou prolonge. */
function extraire(im: Image4, c: Cadre, N: number, bas: number, haut: number, prolonger: boolean): Float32Array {
  const S = new Float32Array(N * N * 3), { data: D, width: W, height: H } = im;
  const cs = Math.cos(c.angle), sn = Math.sin(c.angle), pas = c.cote / N, n = Math.max(1, Math.min(4, Math.round(pas)));
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    let r = 0, v = 0, b = 0;
    for (let a = 0; a < n; a++) for (let e = 0; e < n; e++) {
      const dx = (j + (e + 0.5) / n) * pas - c.cote / 2, dy = (i + (a + 0.5) / n) * pas - c.cote / 2;
      let x = c.x + dx * cs - dy * sn - 0.5, y = c.y + dx * sn + dy * cs - 0.5;
      if (prolonger) { x = Math.max(0, Math.min(W - 1, x)); y = Math.max(0, Math.min(H - 1, y)); } else if (x < 0 || y < 0 || x > W - 1 || y > H - 1) continue;
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
      const p = [(y0 * W + x0) * 4, (y0 * W + x1) * 4, (y1 * W + x0) * 4, (y1 * W + x1) * 4], f = [(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy];
      for (let k = 0; k < 4; k++) { r += D[p[k]] * f[k]; v += D[p[k] + 1] * f[k]; b += D[p[k] + 2] * f[k]; }
    }
    const o = (i * N + j) * 3, q = (haut - bas) / 255 / (n * n);
    S[o] = bas + r * q; S[o + 1] = bas + v * q; S[o + 2] = bas + b * q;
  }
  return S;
}

// les 896 ancres du detecteur : deux par case d'une grille de 16, puis six par case d'une grille de 8
const ANCRES: [number, number][] = [];
for (const [g, n] of [[16, 2], [8, 6]]) for (let i = 0; i < g; i++) for (let j = 0; j < g; j++) for (let k = 0; k < n; k++) ANCRES.push([(j + 0.5) / g, (i + 0.5) / g]);

type Trouve = { note: number; cadre: Cadre };
function detecter(det: Reseau, im: Image4, cote: number): Trouve | null {
  const vue: Cadre = { x: im.width / 2, y: im.height / 2, cote, angle: 0 };
  const [boites, notes] = calculer(det, extraire(im, vue, 128, -1, 1, false));
  let m: Trouve | null = null, mieux = 0;
  for (let i = 0; i < 896; i++) {
    const note = 1 / (1 + Math.exp(-Math.max(-100, Math.min(100, notes[i]))));
    if (note < 0.5) continue;
    const b = i * 16, [ax, ay] = ANCRES[i];
    const px = (k: number) => vue.x + (boites[b + k] / 128 + ax - 0.5) * cote, py = (k: number) => vue.y + (boites[b + k] / 128 + ay - 0.5) * cote;
    const t = Math.max(boites[b + 2], boites[b + 3]) / 128 * cote;
    // le plus grand visage net : celui qui tient le telephone, pas celui qui passe derriere
    if (note * t <= mieux) continue;
    mieux = note * t;
    m = { note, cadre: { x: px(0), y: py(1), cote: t * 1.5, angle: Math.atan2(py(7) - py(5), px(6) - px(4)) } };
  }
  return m;
}

/** Les 468 reperes lus dans ce cadre, en pixels de l'image (x, y, z), et la confiance du reseau. */
function lire(rep: Reseau, im: Image4, c: Cadre): { pts: Float32Array; note: number } {
  const [p, n] = calculer(rep, extraire(im, c, 192, 0, 1, true)), pts = new Float32Array(468 * 3);
  const cs = Math.cos(c.angle), sn = Math.sin(c.angle), k = c.cote / 192;
  for (let i = 0; i < 468; i++) {
    const dx = (p[i * 3] - 96) * k, dy = (p[i * 3 + 1] - 96) * k;
    pts[i * 3] = c.x + dx * cs - dy * sn; pts[i * 3 + 1] = c.y + dx * sn + dy * cs; pts[i * 3 + 2] = p[i * 3 + 2] * k;
  }
  return { pts, note: 1 / (1 + Math.exp(-n[0])) };
}
function cadreDe(pts: Float32Array): Cadre {
  const angle = Math.atan2(pts[263 * 3 + 1] - pts[33 * 3 + 1], pts[263 * 3] - pts[33 * 3]), cs = Math.cos(angle), sn = Math.sin(angle);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;   // (la boite, dans le repere tourne)
  for (let i = 0; i < 468; i++) {
    const x = pts[i * 3] * cs + pts[i * 3 + 1] * sn, y = -pts[i * 3] * sn + pts[i * 3 + 1] * cs;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  const u = (x0 + x1) / 2, v = (y0 + y1) / 2;
  return { x: u * cs - v * sn, y: u * sn + v * cs, cote: Math.max(x1 - x0, y1 - y0) * 1.5, angle };
}

export type Visage = { pts: Float32Array; note: number;
  /** De profil : 0 de face, vers 1 quand une joue disparait. */ tourne: number;
  /** Le cote du visage dans l'image, en pixels. */ taille: number };

/** Le visage le plus grand de l'image, ou null. `souffler` rend la main a l'ecran entre deux calculs. */
export async function trouverVisage(det: Reseau, rep: Reseau, im: Image4, souffler: () => Promise<void> = async () => {}): Promise<Visage | null> {
  const L = Math.max(im.width, im.height), l = Math.min(im.width, im.height);
  // l'image entiere ; puis de plus loin (un visage qui remplit l'ecran sort du cadre du reseau) ; puis le milieu de pres
  for (const cote of [L, L * 1.8, l * 0.6]) {
    const t = detecter(det, im, cote);
    await souffler();
    if (!t) continue;
    let v = lire(rep, im, t.cadre);
    await souffler();
    if (v.note < 0.5) continue;
    v = lire(rep, im, cadreDe(v.pts));
    if (v.note < 0.5) continue;
    const P = v.pts, d = (a: number, b: number) => Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1]);
    const g = d(1, 234), r = d(1, 454);   // le nez vers chaque bord du visage, devant les oreilles
    return { pts: P, note: v.note, tourne: Math.abs(g - r) / (g + r), taille: d(10, 152) };
  }
  return null;
}
/** Le joueur a mis son visage a peu pres en place : on regarde la, et la seulement. null si le reseau n'y lit pas un
 *  visage, ou en lit un ailleurs ; le placement du joueur fait alors foi. */
export function affinerVisage(rep: Reseau, im: Image4, pts: Float32Array): Float32Array | null {
  let v = lire(rep, im, cadreDe(pts));
  if (v.note >= 0.5) v = lire(rep, im, cadreDe(v.pts));
  if (v.note < 0.5) return null;
  const P = v.pts, haut = (p: Float32Array) => Math.hypot(p[30] - p[456], p[31] - p[457]), a = haut(P), b = haut(pts);   // (10 et 152 : front et menton)
  const loin = Math.hypot(P[3] - pts[3], P[4] - pts[4]);   // (1 : le nez)
  return a > b * 0.5 && a < b * 1.8 && loin < b * 0.5 ? P : null;
}
