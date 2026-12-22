// LES COULEURS ET LA LUMIERE DU STADE ORDINAIRE ET DES MONDIAUX, EN 3D (22/12/2026).
//
// L'auteur : « les scenes 3D sont assez sombres [...] les couleurs des stades en general ». Mesure faite (REPRISE,
// fiche 2026-12-22_lumiere-stades-3d.md) : seuls `day` et `mondiaux` etaient sombres sans que ce soit voulu. Leurs
// couleurs avaient ete calees sur une image de jeu 2D (THEMES, sprinter-app.js) et la courbe ACES de la 3D les
// creusait encore : piste rgb(142,0,2), pelouse rgb(0,119,0), sans une trace des deux autres couleurs.
//
//   1. LES COULEURS. Une palette pour la 3D seulement : brique, vert de pelouse, ciel de beau temps. THEMES ne bouge
//      pas, le dessin 2D non plus. Les valeurs sont calculees a l'envers de la courbe : ce qu'on veut VOIR a l'ecran en
//      plein jour est note a cote.
//   2. LE SOIR ET LA NUIT. heure-du-jour.js assombrit deja la palette (il le faut en 2D, qui n'a pas de lampes), et
//      stade.ts baissait ENSUITE les lampes : l'obscurite comptait deux fois. Ici les couleurs restent celles du jour et
//      ce sont les lampes, seules, qui disent l'heure. Un stade a ses projecteurs : la piste reste claire, le ciel non.
//   3. LES COINS. Le vignettage tombe de 0,38 a 0,16 (scene.ts).
//
// ?couleurs=avant rend l'ancien rendu, pour comparer. Aucun autre lieu ne passe par ici.

/** Les couleurs propres a la 3D (tout ce qui n'y est pas vient du theme de jour). */
const COMMUN = {
  skyTop: [66, 134, 216], skyBot: [168, 208, 240],   // un ciel de beau temps
  grass: [88, 132, 68], grassEdge: [76, 111, 59],    // se voit rgb(96,150,70) et rgb(74,122,54)
  feuillage: [70, 118, 58],
};
const COULEURS = {
  day: { ...COMMUN, trackA: [164, 80, 63], trackB: [151, 74, 58] },          // se voit rgb(184,82,60) : la brique
  // `tartan` : l'aire de saut (sautoir-decor.ts) ; tiree de la piste, elle melait bleu et brique et sortait violette
  mondiaux: { ...COMMUN, trackA: [56, 102, 192], trackB: [54, 94, 166], tartan: [92, 142, 200] },   // se voit rgb(52,112,200)
};

/** Le ciel du soir et de la nuit : lui seul s'assombrit. */
const CIEL = {
  soir: { skyTop: [92, 108, 192], skyBot: [255, 178, 126] },
  nuit: { skyTop: [14, 24, 66], skyBot: [48, 66, 130] },
};

/**
 * Les lampes, moment par moment : [ambiance, sol, force], [soleil ou projecteurs, force], d'ou il vient, le public.
 * Le soir, le soleil etait 0xffa860 : en lumiere, 12 % de bleu seulement, et une piste bleue y devenait noire. C'est le
 * ciel et les ombres longues qui disent le soir ; la lumiere, elle, reste assez blanche pour garder l'herbe verte.
 */
const LAMPES = {
  jour: { hemi: [0xe6f1ff, 0x6a8050, 1.6], soleil: [0xfff4e0, 2.2], decal: [-10, -18, 30], foule: 1 },
  'apres-midi': { hemi: [0xfff6ec, 0x7a7a58, 1.7], soleil: [0xffecd0, 2.9], decal: [-30, -14, 20], foule: 1 },
  soir: { hemi: [0xf6e6e6, 0x84747a, 1.75], soleil: [0xffd8b0, 2.95], decal: [-40, -12, 20], foule: 0.95 },
  nuit: { hemi: [0xb4c2ee, 0x343c50, 1.25], soleil: [0xf2f5ff, 2.3], decal: [-10, -18, 30], foule: 0.88 },
};
/** Les nappes de lumiere au sol, la nuit : la piste est deja eclairee, elles ne font que la nuancer (0,18 ailleurs). */
export const NAPPE_CLAIRE = 0.07;
/** Ou finit le degrade du ciel, en part de l'ecran : l'horizon tombe vers le quart haut de l'image, il lui faut sa clarte. */
export const HORIZON_CLAIR = 0.55;
/** Le vignettage des coins : partout, et dans ces deux stades. */
export const COINS = 0.38, COINS_CLAIRS = 0.16;

const estCouleur = (v) => Array.isArray(v) && v.length === 3 && v.every(n => typeof n === 'number');
const estPalette = (v) => Array.isArray(v) && v.length > 0 && v.every(estCouleur);

/** `day`, `mondiaux`, ou null pour tous les autres lieux (et si ?couleurs=avant). */
export function stadeClair(th, themes) {
  if (!th || !themes) return null;
  try { if (new URLSearchParams(globalThis.location?.search || '').get('couleurs') === 'avant') return null; } catch { /* harnais Node */ }
  const base = th.base || th;
  return base === themes.day ? 'day' : base === themes.mondiaux ? 'mondiaux' : null;
}

/** Le theme `th` avec ses couleurs de la 3D ; rendu tel quel pour les autres lieux. Ne modifie jamais `th`. */
export function couleurs3D(th, themes) {
  const cle = stadeClair(th, themes);
  if (!cle) return th;
  const base = th.base || th, d = { ...th };
  // les couleurs du jour, que l'heure avait assombries ; les drapeaux du moment (etoiles, projecteurs, LED) restent
  for (const k in base) if (estCouleur(base[k]) || estPalette(base[k])) d[k] = base[k];
  Object.assign(d, COULEURS[cle]);
  if (th.moment === 'apres-midi') d.skyBot = [236, 214, 178];
  Object.assign(d, CIEL[th.moment] || {});
  return d;
}

/** Les lampes de ces deux stades a l'heure du theme. */
export function lampesClaires(th) { return LAMPES[th.moment] || LAMPES.jour; }
