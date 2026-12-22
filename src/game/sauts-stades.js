// -----------------------------------------------------------------------
// LES STADES DES SAUTS — un lieu par etape.
//
// Jumper reprenait les etapes de Sprinter telles quelles, et les quatre
// premieres partagent le meme stade (le theme `day`) : memes couleurs, meme
// lumiere, seule la tribune grandissait. D'une etape a l'autre, rien ne
// changeait a l'ecran — « monotone et plat ».
//
// Les sauts vont donc chercher leurs lieux parmi les stades qui existent
// deja : le stade de Sprinter pour la competition scolaire, le meeting d'ete
// de la Riviera au bord de l'eau pour le regional, le Champ-de-Mars — que le
// jeu decrit deja comme une finale nationale — pour le national, et le
// Danube, sous ses projecteurs et ses ecrans, pour le championnat du monde.
// (Leur lumiere est celle de l'heure ou l'on joue : voir plus bas.) Les deux
// dernieres etapes gardent leur stade : les Mondiaux, puis le cosmos.
//
// Cela ne touche que les sauts. Le 100 m de Sprinter court toujours ses
// quatre premieres etapes au stade `day` : le concours ne fait que choisir
// quel niveau il construit (armerConcoursSaut, armerConcoursHauteur), et le
// retour a l'accueil (goHome) reconstruit le reste.
// -----------------------------------------------------------------------

import { SprinterCore } from './engine';

/** Par etape du concours : la cle du stade hors serie, ou null pour le sien. */
const STADES = [null, 'riviera', 'champdemars', 'danube', null, null];

// LE STADE DU ONE SHOT (22/12/2026, l'auteur : « je n'ai pas les choix des stades dans le one shot »).
// Le niveau reste celui de l'etape — adversaires, pesanteur, planche —, seul le lieu change. La cle est
// celle du theme, la meme que pour les records de stade : le serveur n'accepte que ces six-la
// (worker/src/records-sauts.js, STADES_SAUTS). Pose par lancerSaut, a chaque concours.
/** @type {string | null} */
let choisi = null;
/** @param {string | null} [theme] */
export function choisirStadeSaut(theme) { choisi = theme || null; }

/** Les stades ou l'on saute, et leur place dans LEVELS. La Riviera n'est pas de la version publique. */
export function lieuxDesSauts() {
  const L = SprinterCore.LEVELS;
  const etapes = { day: 0, mondiaux: 4, cosmos: 5 };
  return ['day', 'riviera', 'champdemars', 'danube', 'mondiaux', 'cosmos']
    .map((theme) => ({ theme, index: theme in etapes ? etapes[theme] : L.findIndex((l) => l.cle === theme) }))
    .filter((l) => l.index >= 0);
}

/**
 * L'index de LEVELS a construire pour cette etape. Un stade introuvable — une
 * liste qui aurait change — rend l'etape elle-meme : on saute alors dans le
 * stade d'avant plutot que dans le vide.
 */
export function stadeDuSaut(etape) {
  const voulu = lieuxDesSauts().find((l) => l.theme === choisi);
  return voulu ? voulu.index : stadeDeLEtape(etape);
}

/** Le stade propre a l'etape, sans tenir compte du choix du one shot. */
export function stadeDeLEtape(etape) {
  const cle = STADES[etape];
  if (!cle) return etape;
  const i = SprinterCore.LEVELS.findIndex((l) => l.cle === cle);
  return i >= 0 ? i : etape;
}

/**
 * LA CLE DU STADE D'UNE ETAPE, pour son record (worker/src/records-sauts.js) :
 * le theme du niveau construit, la meme cle que Sprinter donne a ses records de
 * stade (records-monde.ts, stadeDuMoment) — `day`, `riviera`, `champdemars`,
 * `danube`, `mondiaux`, `cosmos`. Le Danube de Jumper et celui de Sprinter sont
 * le meme stade ; leurs records restent a part, par epreuve.
 */
export function cleDuStadeSaut(etape) {
  const l = SprinterCore.LEVELS[stadeDuSaut(etape)];
  return (l && (l.theme || l.cle)) || null;
}

// -----------------------------------------------------------------------
// ET LA LUMIERE DE L'HEURE.
//
// Jusqu'au 18/10 l'heure montait aussi avec la competition (plein midi,
// fin d'apres-midi, couchant, nuit du Danube). Depuis, les sauts prennent
// l'heure ou l'on joue, comme tout le jeu (heure-du-jour.js) ; ce module ne
// garde que l'etalonnage, que GameCanvas pose pour tous les stades.
// -----------------------------------------------------------------------

/** Etalonne l'image entiere (W x H, en pixels de la toile). */
// `force`, de 0 a 1 : la part de l'etalonnage qu'on applique. Les sauts le
// posent entier ; les stades a l'heure du jour l'allegent a mesure que leurs
// rampes s'allument (heure-du-jour.js), pour ne pas assombrir des coureurs que
// les projecteurs eclairent.
export function appliquerAmbiance(ctx, W, H, sorte, force = 1) {
  if (!sorte || !(W > 0 && H > 0) || !(force > 0)) return;
  // une couleur de multiplication, tiree vers le blanc quand la force baisse
  const mul = (r, g, b) => 'rgb(' + [r, g, b].map(v => Math.round(255 - (255 - v) * force)).join(',') + ')';
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (sorte === 'doree') {
    // Le meeting d'ete, en fin d'apres-midi : chaud, bas, venu du haut a gauche.
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = mul(255, 236, 210);
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.hypot(W, H));
    g.addColorStop(0, 'rgba(255,196,110,' + (0.55 * force).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  } else if (sorte === 'couchant') {
    // Le soleil qui se couche derriere la tour : orange en haut, les ombres
    // qui bleuissent en bas.
    ctx.globalCompositeOperation = 'multiply';
    const m = ctx.createLinearGradient(0, 0, 0, H);
    m.addColorStop(0, mul(238, 200, 196));
    m.addColorStop(1, mul(206, 198, 228));
    ctx.fillStyle = m;
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W * 0.6, H);
    g.addColorStop(0, 'rgba(255,128,70,' + (0.55 * force).toFixed(3) + ')');
    g.addColorStop(1, 'rgba(255,128,70,0)');
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
