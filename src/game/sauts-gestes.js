/* =====================================================================
   LES GESTES DU SAUTEUR, AVANT ET APRES LE SAUT (longueur et triple).

   AVANT : IL DEMANDE LE CLAP. Appele sur la piste, le sauteur leve les
   bras au-dessus de la tete et frappe dans ses mains, lentement ; le public
   repond, et chaque frappe vient un peu plus tot que la precedente — le
   « slow clap » des concours, qui accelere jusqu'a ce que l'athlete baisse
   les bras et s'elance. Le joueur n'attend pas la fin : le premier appui
   lance l'elan, le geste s'efface avec la posture d'attente.

   APRES : IL CELEBRE, mais seulement ce qui le merite (decide le 08/12) :
   prendre la tete du concours, le poing serre du « Yes ! » ; battre son
   record personnel, des bonds sur place, les deux poings au ciel ; battre
   le record du monde, la meme chose, plus haut et plus longtemps. Un saut
   ordinaire ne se fete pas, un essai nul non plus.

   Les angles des bras sont ceux du rig de Sprinter (sprinter-core.js,
   pose) : l'epaule et l'avant-bras en angles absolus, 0 le long du corps,
   PI/2 devant a l'horizontale, PI a la verticale ; le roulis, positif vers
   l'axe du corps, fait sortir les mains du plan de course pour qu'elles se
   rejoignent au-dessus du crane.
   ===================================================================== */

/** Le rythme de la demande : la premiere frappe, l'ecart qui se resserre. */
export const DEMANDE = {
  monte: 0.45,       // les bras montent au-dessus de la tete
  premiere: 0.75,    // la premiere frappe
  ecart: 0.95,       // le premier intervalle, en secondes
  resserre: 0.86,    // chaque intervalle vaut celui d'avant fois ceci
  plancher: 0.30,    // l'intervalle le plus court
  frappes: 10,       // combien de frappes avant de baisser les bras
  descend: 0.55,     // les bras redescendent, apres la derniere
};

/** Les instants des frappes, depuis le debut de l'attente. */
export const FRAPPES = (() => {
  const D = DEMANDE, t = [D.premiere];
  let ecart = D.ecart;
  for (let k = 1; k < D.frappes; k++) {
    t.push(t[k - 1] + ecart);
    ecart = Math.max(D.plancher, ecart * D.resserre);
  }
  return t;
})();

/** La fin de la demande : la derniere frappe, puis les bras qui descendent. */
export const FIN_DEMANDE = FRAPPES[FRAPPES.length - 1] + 0.25 + DEMANDE.descend;

/** Les bras au-dessus de la tete, ouverts puis frappes. */
export const CLAP_HAUT = {
  bras: 2.62, avBras: 2.98,          // les bras leves, un rien devant le visage
  avBrasFrappe: 0.10,                // l'avant-bras se redresse dans la frappe
  rouleBras: 0.16,                   // les bras vers l'axe
  rouleAvOuvert: -0.30,              // les mains grandes ouvertes, en V
  rouleAvFrappe: 0.48,               // et qui se rejoignent
  tete: 0.30,                        // le menton leve vers la tribune
};

const lisse = (x) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

/**
 * Ou en est la demande a l'instant t de l'attente : le poids du geste
 * (0 a 1) et la fermeture des mains (0 ouvertes, 1 jointes).
 */
export function etatDemande(t) {
  const D = DEMANDE, der = FRAPPES[FRAPPES.length - 1];
  const w = lisse(t / D.monte) * (1 - lisse((t - der - 0.25) / D.descend));
  // la frappe est breve, l'ouverture longue : une cloche etroite autour de
  // chaque frappe, plus etroite a mesure que le rythme se resserre
  let ferme = 0;
  for (let k = 0; k < FRAPPES.length; k++) {
    const ec = t - FRAPPES[k];
    const larg = 0.16 * Math.min(1, (k + 1 < FRAPPES.length ? FRAPPES[k + 1] - FRAPPES[k] : D.plancher) / 0.6);
    if (Math.abs(ec) < larg) ferme = Math.max(ferme, Math.pow(Math.cos((ec / larg) * Math.PI / 2), 2));
  }
  return { w, ferme };
}

/**
 * Les bras de la demande, a melanger a la posture d'attente selon `w`.
 * Rend { bras: [gauche, droit], roule: [bras, avant-bras] }.
 */
export function brasDemande(ferme) {
  const C = CLAP_HAUT;
  // les mains descendent un peu en s'ouvrant, remontent dans la frappe :
  // un arc, pas un compas (le meme defaut que le clap de Meba, 02/10)
  const u = C.bras - 0.12 * (1 - ferme);
  const f = C.avBras + C.avBrasFrappe * ferme;
  return {
    bras: [[u, f], [u, f]],
    roule: [C.rouleBras, C.rouleAvOuvert + (C.rouleAvFrappe - C.rouleAvOuvert) * ferme],
  };
}

/* ------------------------------------------------------- la celebration */

/** Les raisons de celebrer, de la plus petite a la plus grande. */
export const RAISONS = ['tete', 'record', 'monde'];

/** De deux raisons, la plus grande (l'une ou l'autre peut manquer). */
export function plusGrande(a, b) {
  return RAISONS.indexOf(a) >= RAISONS.indexOf(b) ? a || b || null : b;
}

/**
 * La celebration que merite un essai. `raison` : ce que l'ecran a reconnu
 * (celebrer(), Longueur.tsx) — 'tete', 'record' ou 'monde', ou rien.
 * Rend 'poing', 'record', 'monde' ou null.
 */
export function celebrationDe(resultat, raison) {
  if (!resultat || resultat.mordu || !raison) return null;
  return raison === 'tete' ? 'poing' : raison === 'monde' ? 'monde' : 'record';
}

/** Quand elle commence dans la reception (il est debout), et combien elle dure. */
export const CELEBRATION = {
  debut: 1.85,
  record: { duree: 2.4, bonds: 3, cadence: 2.2, hauteur: 0.10 },
  monde: { duree: 3.4, bonds: 5, cadence: 2.4, hauteur: 0.15 },
  poing: { duree: 1.6 },
};

/**
 * Les gestes du moteur pour une celebration, `t` secondes apres son debut.
 * Rend les champs a poser sur le coureur : `criHaut` et `criBond` (les poings
 * au ciel, et les bonds sur place), `fete` (le poing serre), `gesteT`.
 */
export function gestesCelebration(sorte, t) {
  const K = CELEBRATION;
  if (sorte === 'record' || sorte === 'monde') {
    const R = K[sorte];
    const w = lisse(t / 0.28) * (1 - lisse((t - R.duree + 0.4) / 0.4));
    // les bonds : des demi-sinus, puis il reste sur la pointe, poings au ciel
    const ph = t * R.cadence * Math.PI;
    const bond = ph < R.bonds * Math.PI ? Math.abs(Math.sin(ph)) * R.hauteur / 0.08 : 0;
    return { criHaut: w, criBond: bond * w, fete: 0, gesteT: t };
  }
  if (sorte === 'poing') {
    const P = K.poing;
    const w = lisse(t / 0.25) * (1 - lisse((t - P.duree + 0.35) / 0.35));
    return { criHaut: 0, criBond: 0, fete: w, gesteT: t };
  }
  return { criHaut: 0, criBond: 0, fete: 0, gesteT: 0 };
}

/* ---------------------------------------------------- le son du public */

/**
 * LE PUBLIC QUI FRAPPE DANS SES MAINS, fabrique une fois par taille de
 * foule : `n` claquements, chacun un souffle de bruit tres bref et un peu
 * colore, decales de quelques centiemes — c'est ce flou qui fait une foule.
 * Au stade scolaire, une poignee de mains ; au mondial, un stade.
 */
export function fabriquerApplaudissement(ctx, n) {
  const sr = ctx.sampleRate, dur = 0.42;
  const buf = ctx.createBuffer(2, (dur * sr) | 0, sr);
  const L = buf.getChannelData(0), R = buf.getChannelData(1);
  let seed = 1234567 + n * 97;
  const alea = () => { seed = (Math.imul(1103515245, seed) + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  const etale = 0.012 + 0.05 * Math.min(1, n / 40);     // plus de monde, plus de flou
  for (let k = 0; k < n; k++) {
    const t0 = (alea() * alea()) * etale * 2;            // la plupart tombent ensemble
    const i0 = (t0 * sr) | 0;
    const decroit = 260 + 220 * alea();                  // des mains seches, d'autres creuses
    const amp = 0.55 + 0.45 * alea();
    const pan = alea();
    const len = (0.05 * sr) | 0;
    let prec = 0;
    for (let i = 0; i < len && i0 + i < L.length; i++) {
      const bruit = alea() * 2 - 1;
      // un passe-haut d'un pole : le claquement, pas le souffle
      const h = bruit - prec * 0.6; prec = bruit;
      const s = h * amp * Math.exp(-decroit * i / sr);
      L[i0 + i] += s * (1 - pan * 0.7);
      R[i0 + i] += s * (0.3 + pan * 0.7);
    }
  }
  let pic = 0;
  for (let i = 0; i < L.length; i++) pic = Math.max(pic, Math.abs(L[i]), Math.abs(R[i]));
  if (pic > 0) for (let i = 0; i < L.length; i++) { L[i] *= 0.9 / pic; R[i] *= 0.9 / pic; }
  return buf;
}

/** Combien de mains selon l'etape (0 scolaire ... 5 inter galactique). */
export function tailleDuPublic(etape) {
  return [5, 14, 26, 42, 60, 70][Math.max(0, Math.min(5, etape | 0))];
}
