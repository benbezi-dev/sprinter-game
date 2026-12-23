// UN TOUT PETIT MOTEUR DE RESEAU (22/12/2026, MON VISAGE) : il calcule les deux reseaux de MediaPipe que convertissent
// tools/visage/convertir-modeles.py, sans rien d'autre que ce fichier. La version web de MediaPipe pese 18 Mo et demande
// iOS 16.4 (wasm SIMD) ; le jeu accepte iOS 15. Ici : 1,4 Mo de poids, du JavaScript simple, quelques dixiemes de seconde
// pour UNE photo. Rien ne part de l'appareil.
// (n'importe rien : tools/visage/verifier-modeles.mjs le lit tel quel avec Node)

type Couche = { t: string; e: number[]; s: number; f: number[]; pas?: [number, number]; k?: [number, number]; bord?: string; a?: string; axe?: number };
type Graphe = { entree: number; forme: number[]; sorties: number[]; couches: Couche[];
  poids: Record<string, { o: number; n: number; f: number[] } | { i: number[] }> };
export type Reseau = { g: Graphe; w: Map<number, { v: Float32Array; f: number[] }>; dernier: Map<number, number> };

/** float16 -> float32. */
function demi(h: number): number {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023;
  if (e === 0) return s * m * 2 ** -24;
  return e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
}

export function lireReseau(buf: ArrayBuffer): Reseau {
  const L = new DataView(buf).getUint32(0, true);
  const g: Graphe = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, L)));
  const b = new Uint16Array(buf, 4 + L), w = new Map<number, { v: Float32Array; f: number[] }>();
  for (const [i, p] of Object.entries(g.poids)) {
    if ('i' in p) { w.set(+i, { v: Float32Array.from(p.i), f: [p.i.length] }); continue; }
    const v = new Float32Array(p.n);
    for (let j = 0; j < p.n; j++) v[j] = demi(b[p.o + j]);
    w.set(+i, { v, f: p.f });
  }
  // la derniere couche qui lit chaque tenseur : il est rendu juste apres (un telephone n'a pas 200 images a garder)
  const dernier = new Map<number, number>();
  g.couches.forEach((c, n) => c.e.forEach((e) => dernier.set(e, n)));
  return { g, w, dernier };
}

const marge = (bord: string | undefined, n: number, k: number, s: number) =>
  (bord === 'same' ? Math.max(0, (Math.ceil(n / s) - 1) * s + k - n) >> 1 : 0);

/** Une image (H x L x 3, en ligne) entre, les sorties du reseau en ressortent, dans l'ordre du graphe. */
export function calculer(r: Reseau, entree: Float32Array): Float32Array[] {
  const T = new Map<number, { v: Float32Array; f: number[] }>([[r.g.entree, { v: entree, f: r.g.forme }]]);
  const lire = (i: number) => T.get(i) || r.w.get(i)!;
  r.g.couches.forEach((c, n) => {
    const x = lire(c.e[0]), X = x.v, taille = c.f.reduce((a, b) => a * b, 1);
    let S: Float32Array;
    if (c.t === 'RESHAPE') S = X;
    else if (c.t === 'CONCATENATION') {   // (le detecteur empile ses deux grilles : l'axe 1 d'un lot de 1, donc bout a bout)
      S = new Float32Array(taille); let o = 0;
      for (const e of c.e) { const t = lire(e).v; S.set(t, o); o += t.length; }
    } else if (c.t === 'ADD') {
      const Y = lire(c.e[1]).v; S = new Float32Array(taille);
      for (let i = 0; i < taille; i++) S[i] = X[i] + Y[i];
    } else if (c.t === 'RELU') {
      S = new Float32Array(taille);
      for (let i = 0; i < taille; i++) S[i] = X[i] > 0 ? X[i] : 0;
    } else if (c.t === 'PRELU') {
      const A = lire(c.e[1]).v, C = A.length; S = new Float32Array(taille);
      for (let i = 0, k = 0; i < taille; i++) { S[i] = X[i] >= 0 ? X[i] : X[i] * A[k]; if (++k === C) k = 0; }
    } else if (c.t === 'PAD') {
      const P = lire(c.e[1]).v, [, h, l, C] = x.f, [, H, W, D] = c.f; S = new Float32Array(taille);
      for (let i = 0; i < h; i++) for (let j = 0; j < l; j++) {
        const de = (i * l + j) * C, vers = ((i + P[2]) * W + j + P[4]) * D + P[6];
        for (let k = 0; k < C; k++) S[vers + k] = X[de + k];
      }
      void H;
    } else {
      const [, h, l, C] = x.f, [, H, W, D] = c.f, [sh, sw] = c.pas!;
      S = new Float32Array(taille);
      if (c.t === 'MAX_POOL_2D') {
        const [kh, kw] = c.k!, ph = marge(c.bord, h, kh, sh), pw = marge(c.bord, l, kw, sw);
        S.fill(-Infinity);
        for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) for (let a = 0; a < kh; a++) for (let b = 0; b < kw; b++) {
          const y = i * sh - ph + a, z = j * sw - pw + b;
          if (y < 0 || z < 0 || y >= h || z >= l) continue;
          const de = (y * l + z) * C, vers = (i * W + j) * D;
          for (let k = 0; k < C; k++) if (X[de + k] > S[vers + k]) S[vers + k] = X[de + k];
        }
      } else {
        const K = lire(c.e[1]), B = c.e.length > 2 ? lire(c.e[2]).v : new Float32Array(D), k = K.v, kh = K.f[1], kw = K.f[2];
        const ph = marge(c.bord, h, kh, sh), pw = marge(c.bord, l, kw, sw);
        if (c.t === 'DEPTHWISE_CONV_2D') {
          for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
            const vers = (i * W + j) * D;
            for (let q = 0; q < D; q++) S[vers + q] = B[q];
            for (let a = 0; a < kh; a++) for (let b = 0; b < kw; b++) {
              const y = i * sh - ph + a, z = j * sw - pw + b;
              if (y < 0 || z < 0 || y >= h || z >= l) continue;
              const de = (y * l + z) * C, p = (a * kw + b) * D;
              for (let q = 0; q < D; q++) S[vers + q] += X[de + q] * k[p + q];
            }
          }
        } else if (c.t === 'CONV_2D') {
          for (let i = 0; i < H; i++) for (let j = 0; j < W; j++) {
            const vers = (i * W + j) * D;
            for (let q = 0; q < D; q++) S[vers + q] = B[q];
            for (let a = 0; a < kh; a++) for (let b = 0; b < kw; b++) {
              const y = i * sh - ph + a, z = j * sw - pw + b;
              if (y < 0 || z < 0 || y >= h || z >= l) continue;
              const de = (y * l + z) * C;
              for (let q = 0; q < D; q++) {
                const p = ((q * kh + a) * kw + b) * C; let t = 0;
                for (let u = 0; u < C; u++) t += X[de + u] * k[p + u];
                S[vers + q] += t;
              }
            }
          }
        } else throw new Error('couche inconnue : ' + c.t);
      }
      if (c.a) { const haut = c.a === 'relu6' ? 6 : Infinity; for (let i = 0; i < taille; i++) S[i] = S[i] < 0 ? 0 : S[i] > haut ? haut : S[i]; }
    }
    T.set(c.s, { v: S, f: c.f });
    for (const e of c.e) if (r.dernier.get(e) === n && !r.g.sorties.includes(e)) T.delete(e);
  });
  return r.g.sorties.map((i) => T.get(i)!.v);
}
