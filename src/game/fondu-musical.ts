// PASSER D'UN MORCEAU A L'AUTRE SANS QUITTER L'AIR (24/12/2026, demande de l'auteur : « au meme endroit que l'autre,
// sur les memes notes que l'autre […] pas une coupure seche »).
//
// Les deux morceaux jouent le meme air a deux vitesses differentes. Pendant le fondu, ils avancent COLLES TEMPS PAR
// TEMPS sur une grille commune, dont la duree glisse de l'une a l'autre : le premier s'efface, le second monte.
//
// Changer la vitesse de lecture changerait la hauteur des notes (un demi-ton et demi entre Sprinter et Hurdlers). On
// recolle donc de petits morceaux de son lus a leur vitesse normale, chacun pris a l'endroit ou son onde prolonge le
// mieux la precedente (WSOLA). Le premier et le dernier sont pris exactement sur leur temps : le fondu prolonge le
// morceau qui jouait, et celui qui suit le prolonge, a l'echantillon pres.
//
// Ce fichier n'importe rien : tools/musique-accueil-fondu.mjs le charge hors du navigateur.

export type Extrait = {
  /** Le son, une voie par oreille. Il deborde de `MARGE_EXTRAIT` avant le premier temps et apres le dernier. */
  voies: Float32Array[];
  /** L'echantillon du premier temps. */
  origine: number;
  /** L'instant de chaque temps, en secondes depuis le premier : un de plus que de temps joues. */
  temps: number[];
};

/** Ce qu'un extrait doit avoir de plus de chaque cote, en secondes. */
export const MARGE_EXTRAIT = 0.08;
/** Ce que le fondu joue de plus apres son dernier temps, pour se croiser avec la suite. */
export const QUEUE = 0.01;

/** Le pas entre deux recollages, et jusqu'ou l'on cherche le meilleur endroit : plus loin, les frappes se dedoublent (mesure le 24/12). */
const PAS = 0.021;
const ECART = 0.004;
/** Sur un temps, l'attaque doit rester a sa place : on cherche a peine. */
const ECART_SUR_LE_TEMPS = 0.002;
/** La recherche se fait sur un son reduit d'autant. */
const REDUIT = 8;

/** Ou lire chaque recollage dans l'extrait, pour suivre la grille `sortie` (en echantillons). */
function recollages(e: Extrait, sortie: number[], sr: number): { c: number; p: number }[] {
  const v0 = e.voies[0], v1 = e.voies[1] || v0;
  const petit = new Float32Array(Math.floor(v0.length / REDUIT));
  for (let i = 0; i < petit.length; i++) {
    let s = 0;
    for (let j = i * REDUIT; j < (i + 1) * REDUIT; j++) s += v0[j] + v1[j];
    petit[i] = s;
  }
  const n = e.temps.length - 1;
  const points = [{ c: 0, p: e.origine }];
  for (let k = 0; k < n; k++) {
    const nb = Math.max(1, Math.round((sortie[k + 1] - sortie[k]) / (PAS * sr)));
    for (let i = 1; i <= nb; i++) {
      const c = Math.round(sortie[k] + (sortie[k + 1] - sortie[k]) * i / nb);
      const vise = e.origine + (e.temps[k] + (e.temps[k + 1] - e.temps[k]) * i / nb) * sr;
      const avant = points[points.length - 1];
      const fini = k === n - 1 && i === nb;
      points.push({ c, p: fini ? Math.round(vise) : chercher(petit, avant.p + c - avant.c, vise, c - avant.c, (i === nb ? ECART_SUR_LE_TEMPS : ECART) * sr) });
    }
  }
  return points;
}

/** L'endroit proche de `vise` dont les `long` echantillons precedents ressemblent le plus a ceux d'avant `suite`. */
function chercher(petit: Float32Array, suite: number, vise: number, long: number, ecart: number): number {
  const L = Math.round(long / REDUIT), a0 = Math.round(suite / REDUIT) - L, max = Math.floor(ecart / REDUIT);
  let mieux = Math.round(vise), note = -Infinity;
  for (let d = -max; d <= max; d++) {
    const b0 = Math.round(vise / REDUIT) + d - L;
    let ab = 0, bb = 1e-9;
    for (let i = 0; i < L; i++) { const b = petit[b0 + i]; ab += petit[a0 + i] * b; bb += b * b; }
    const r = ab / Math.sqrt(bb);
    // (a egalite, le plus proche du temps juste)
    const s = r - Math.abs(r) * 0.3 * Math.abs(d) / (max || 1);
    if (s > note) { note = s; mieux = Math.round(vise) + d * REDUIT; }
  }
  return mieux;
}

/**
 * La part du second son, de 0 a 1, dans un recollage de `long` echantillons. Ils n'ont que quelques longueurs : les
 * refaire a chaque echantillon figeait l'image une demi-seconde sur un telephone (mesure le 24/12).
 */
function croisement(long: number): Float32Array {
  let f = croisements.get(long);
  if (!f) {
    f = Float32Array.from({ length: long }, (_, i) => 0.5 - 0.5 * Math.cos(Math.PI * i / long));
    croisements.set(long, f);
  }
  return f;
}
const croisements = new Map<number, Float32Array>();

/**
 * Le fondu de `a` vers `b`, sur le meme nombre de temps. `duree` est l'instant de son dernier temps : la suite de `b`
 * part la ; le son continue `QUEUE` secondes de plus.
 */
export function fonduMusical(a: Extrait, b: Extrait, sr: number): { voies: Float32Array[]; duree: number } {
  const n = a.temps.length - 1;
  const sortie = [0];
  for (let k = 0; k < n; k++) {
    const da = a.temps[k + 1] - a.temps[k], db = b.temps[k + 1] - b.temps[k];
    sortie.push(sortie[k] + (da + (db - da) * (k + 0.5) / n) * sr);
  }
  const fin = Math.round(sortie[n]), queue = Math.round(QUEUE * sr);
  sortie[n] = fin;
  const voies = [new Float32Array(fin + queue), new Float32Array(fin + queue)];
  for (const [e, monte] of [[a, false], [b, true]] as [Extrait, boolean][]) {
    const pts = recollages(e, sortie, sr);
    voies.forEach((v, o) => {
      const son = e.voies[o] || e.voies[0];
      for (let j = 0; j + 1 < pts.length; j++) {
        const { c, p } = pts[j], suiv = pts[j + 1], long = suiv.c - c;
        const fondu = croisement(long), q = suiv.p - long;
        // Le volume va droit d'un recollage au suivant : 21 ms d'un arc de deux secondes, l'ecart est sous -90 dB.
        const x0 = Math.PI / 2 * c / fin, x1 = Math.PI / 2 * suiv.c / fin;
        const g0 = monte ? Math.sin(x0) : Math.cos(x0), pente = ((monte ? Math.sin(x1) : Math.cos(x1)) - g0) / long;
        for (let i = 0; i < long; i++) {
          const y = son[p + i];
          v[c + i] += (y + (son[q + i] - y) * fondu[i]) * (g0 + pente * i);
        }
      }
      if (monte) for (let i = 0; i < queue; i++) v[fin + i] = son[pts[pts.length - 1].p + i];
    });
  }
  return { voies, duree: fin / sr };
}
