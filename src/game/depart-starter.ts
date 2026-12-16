// LE DEPART AU STARTER, SANS 3, 2, 1 (12/12/2026, l'auteur : « pour les championnats de France on ajoute le starter et
// on retire le 3, 2, 1 »).
//
// Plus de chiffre ni de bip : « a vos marques », « prets », et le coup. Ouvert a tous le 14/12 (CDF_OUVERT).
//
// 16/12 : LE SOLO AUSSI (STARTER_SOLO). Carriere, one shot et Legende partent au starter, avec leur propre rythme,
// bien plus large et sans grille (rythmeEnSolo, en bas). Le direct, le relais et la premiere course gardent le 3, 2, 1.
import { CDF_OUVERT, EST_TEST, STARTER_SOLO } from './canal';

/** Pour l'essayer sans championnat : ?starter=1, et la salle noire du prototype (?serie=1, ?finale=1). */
const DEMANDE = (() => {
  try {
    const q = new URLSearchParams(location.search);
    return q.get('starter') === '1' || q.get('serie') === '1' || q.get('finale') === '1';
  } catch { return false; }
})();

/**
 * L'ENTREE DU STARTER EN 3D (course-3d/starter.ts), comptee a rebours depuis « a vos marques » : il monte ses trois
 * marches (`montee`), puis, en haut, degaine, fait tourner son pistolet et leve le bras (`ouverture`). La musique s'y
 * cale (musique-championnat.ts) : elle se tait quand il est sur l'estrade.
 */
export const ENTREE_DU_STARTER = { montee: 3.65, ouverture: 5.2 } as const;

/**
 * Vrai si c'est le starter seul qui donne ce depart : au Championnat de France (G.champFrance, pose par champ-direct.ts
 * et champ-rejeu.ts), ou dans une course solo (starterEnSolo).
 */
export function auStarter(G: any): boolean {
  if (!G || G.departDebout || G.echauffementChamp) return false;
  return (CDF_OUVERT && (!!G.champFrance || (EST_TEST && DEMANDE))) || starterEnSolo(G);
}

/**
 * LE STARTER EN SOLO : la ou un faux depart elimine et se rachete par une pub (falseStartOut, sprinter-app.js) —
 * la carriere apres la toute premiere course, et tout one shot couru seul (defis, Legende, vedettes, epreuves...).
 * Jamais en direct ni en relais (la salle donne la date du coup), ni au championnat (son propre rythme, cale sur la
 * musique), ni au rejeu, ni sur un depart debout (la nuit du molosse).
 */
export function starterEnSolo(G: any): boolean {
  if (!STARTER_SOLO || !G || G.champFrance || G.departDebout || G.echauffementChamp) return false;
  if (G.liveOn || G.champDirect || G.rejeu || G.spectateur) return false;
  return G.mode === 'oneshot' || (G.mode === 'campaign' && !G.premiereCourse);
}

/** « A vos marques » tombe au plus tot quatre secondes avant le coup : c'est ce que laisse la salle (AVANT_DEPART_MS). */
const AU_PLUS_TOT = 4;
/**
 * L'ordre dit (1,4 s) et les coureurs descendus, au moins ce temps avant « prets ». (13/12, l'auteur : « le a vos marques
 * n'est pas assez marque » : 1,35 s enchainait les deux ordres, chacun a maintenant son moment.)
 */
const AVANT_PRETS = 1.6;
/** La tenue de « prets » jusqu'au coup. */
const TENUE_MIN = 0.9, TENUE_MAX = 2.4;
/**
 * Cale sur la musique, l'ordre le plus tot garde 0,2 s d'avance sur ce que laisse la salle : l'annonce met un instant a
 * arriver, et un ordre deja du au moment ou le telephone l'apprend tomberait a cote du temps, sa frappe amputee.
 */
const AU_PLUS_TOT_CALE = AU_PLUS_TOT - 0.2;

/** Deux nombres entre 0 et 1, tires d'une date : les memes sur tous les telephones de la salle. */
function tirage(date: number): [number, number] {
  let h = Math.floor(date) >>> 0;
  const un = () => {
    h = (h + 0x9e3779b9) | 0;
    let x = h; x = Math.imul(x ^ (x >>> 16), 0x21f0aaad); x = Math.imul(x ^ (x >>> 15), 0x735a2d97); x ^= x >>> 15;
    return (x >>> 0) / 4294967296;
  };
  return [un(), un()];
}

/**
 * LE RYTHME CHANGE A CHAQUE DEPART (12/12, l'auteur : « le temps ne doit pas etre le meme tout le temps […] plus long,
 * moins long, plus rapide »). Deux durees bougent : le silence avant « a vos marques » (0 a 0,6 s) et, surtout, la tenue
 * de « prets » jusqu'au coup : de 0,9 a 2,4 s. Personne ne peut partir au rythme.
 *
 * En direct, elles se tirent de la DATE DU COUP, la meme pour toute la salle : les huit couloirs entendent les memes
 * ordres au meme instant, et un faux depart rejoue un autre rythme. Sans date (rejeu, essai), au hasard.
 * `secondes` : le temps qui reste jusqu'au coup. Un telephone arrive en retard garde la meme tenue tant qu'elle y tient.
 *
 * CALE SUR LA MUSIQUE (13/12, l'auteur). `temps` est la duree d'un temps du morceau de la course (tempsDuTour,
 * musique-championnat.ts). Les deux ordres tombent alors sur ses demi-temps, comptes a rebours depuis le coup, qui ouvre
 * la boucle : la course part dans la pulsation que les ordres ont posee. Six ou sept tenues
 * possibles par tour : toutes celles qui laissent a « a vos marques » son temps. Sans morceau (`temps` absent), l'ancien tirage continu.
 */
export function rythmeDuStarter(secondes: number, departA: number | null | undefined, temps?: number | null): { duree: number; tenue: number } {
  const date = departA == null ? NaN : Number(departA);
  const [a, b] = Number.isFinite(date) ? tirage(date) : [Math.random(), Math.random()];
  let tenue = TENUE_MIN + (TENUE_MAX - TENUE_MIN) * a;
  let duree = Math.max(AU_PLUS_TOT - 0.6 * b, Math.min(AU_PLUS_TOT, tenue + AVANT_PRETS));
  if (temps && temps > 0) {
    const pas = temps / 2;
    const plusTot = pas * Math.floor(AU_PLUS_TOT_CALE / pas + 1e-6);   // (le premier ordre le plus en avance que la grille permette)
    tenue = surLaGrille(TENUE_MIN, plusTot - AVANT_PRETS, pas, a);
    duree = surLaGrille(Math.max(AU_PLUS_TOT - 0.6, tenue + AVANT_PRETS), AU_PLUS_TOT_CALE, pas, b);
  }
  duree = Math.min(secondes, duree);
  return { duree, tenue: Math.max(0, Math.min(tenue, duree - Math.min(0.5, duree / 2))) };
}

/** Un multiple de `pas` entre `min` et `max`, choisi par `x` (0 a 1) ; `max` s'il n'y en a aucun. */
function surLaGrille(min: number, max: number, pas: number, x: number): number {
  const de = Math.ceil(min / pas - 1e-6), a = Math.floor(max / pas + 1e-6);
  return a < de ? max : pas * (de + Math.min(a - de, Math.floor(x * (a - de + 1))));
}

/**
 * LE RYTHME DU SOLO : PERSONNE NE PEUT L'APPRENDRE (16/12/2026, l'auteur : « beaucoup plus aleatoire »).
 *
 * Au 3, 2, 1, le coup tombait toujours trois secondes apres le premier chiffre : on partait au rythme, et le faux depart
 * — la seule porte vers la pub « 2e chance » — n'arrivait presque jamais. Ici, tout bouge :
 *   - le silence avant « a vos marques » ;
 *   - le temps entre « a vos marques » et « prets » ;
 *   - surtout, la TENUE de « prets » jusqu'au coup, tiree dans trois familles : le coup sec (vite apres l'ordre), le coup
 *     attendu, et la tenue qui n'en finit pas — c'est elle qui fait partir ceux qui anticipent ;
 *   - et deux departs de suite n'ont jamais la meme tenue (a `ecart` pres) : on ne cale pas le suivant sur le precedent.
 * Pas de grille musicale : le championnat cale ses ordres sur le morceau, le solo n'a rien a suivre.
 */
export const RYTHME_SOLO = {
  /** Avant « a vos marques » (s). */
  silence: [0.4, 1.2],
  /** De « a vos marques » a « prets » (s) : la prise dite, et les coureurs descendus dans leurs blocs. */
  avantPrets: [1.8, 2.8],
  /**
   * La tenue de « prets » jusqu'au coup (s), par familles. `part` est le poids du tirage : refuser la tenue precedente
   * repousse un peu vers la tenue longue, et ces poids donnent, au bout du compte, 20, 45 et 35 % des departs
   * (tools/starter-solo-test.mjs).
   */
  tenues: [
    { part: 0.2, de: 0.9, a: 1.3 },    // le coup sec
    { part: 0.53, de: 1.3, a: 2.4 },   // le coup attendu
    { part: 0.27, de: 2.4, a: 4.2 },   // la tenue qui n'en finit pas
  ],
  /** L'ecart minimal entre deux tenues de suite (s). */
  ecart: 0.5,
} as const;

/** La tenue du depart precedent, pour ne jamais la redonner. */
let tenuePrecedente: number | null = null;

const entre = ([de, a]: readonly [number, number], x: number) => de + (a - de) * x;

function tenueAuHasard(alea: () => number): number {
  let x = alea();
  for (const f of RYTHME_SOLO.tenues) {
    if (x < f.part) return entre([f.de, f.a], x / f.part);
    x -= f.part;
  }
  const f = RYTHME_SOLO.tenues[RYTHME_SOLO.tenues.length - 1];
  return entre([f.de, f.a], alea());
}

/**
 * Un depart solo : `silence` avant « a vos marques », `duree` de « a vos marques » au coup, `tenue` de « prets » au
 * coup. Le temps jusqu'au coup est `silence + duree`. A chaque appel, un nouveau tirage.
 */
export function rythmeEnSolo(alea: () => number = Math.random): { silence: number; duree: number; tenue: number } {
  let tenue = tenueAuHasard(alea);
  for (let i = 0; i < 12 && tenuePrecedente != null && Math.abs(tenue - tenuePrecedente) < RYTHME_SOLO.ecart; i++) {
    tenue = tenueAuHasard(alea);
  }
  tenuePrecedente = tenue;
  const duree = entre(RYTHME_SOLO.avantPrets, alea()) + tenue;
  return { silence: entre(RYTHME_SOLO.silence, alea()), duree, tenue };
}
