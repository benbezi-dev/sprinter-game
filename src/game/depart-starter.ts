// LE DEPART AU STARTER, SANS 3, 2, 1 (12/12/2026, l'auteur : « pour les championnats de France on ajoute le starter et
// on retire le 3, 2, 1 »).
//
// Partout ailleurs, le depart reste cale sur le decompte. Ici, plus de chiffre ni de bip : « a vos marques », « prets »,
// et le coup. Ouvert a tous le 14/12 (CDF_OUVERT).
import { CDF_OUVERT, EST_TEST } from './canal';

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

// Comme AVANT_DEPART_STARTER_MS dans salle-championnat.js : entree sur l'estrade puis ordres.
export const AVANT_DEPART_STARTER_MS = 13_000;

/** En salle aux France, seules les quatre series des 32 qualifies ont une ouverture.
 * Le calendrier range aussi les repechages dans « series », a partir de la course 5. */
export function entreeDuTour(phase: string, numero: number): 'serie' | 'noir' {
  return phase === 'series' && numero <= 4 ? 'serie' : 'noir';
}

/** Vrai si c'est le starter seul qui donne ce depart : pose par champ-direct.ts et champ-rejeu.ts (G.champFrance). */
export function auStarter(G: any): boolean {
  if (!CDF_OUVERT || !G || G.departDebout) return false;
  if (G.echauffementChamp) return !!(G.defiDemie?.france60 || G.echauffementFrance60);
  return !!G.champFrance || (EST_TEST && DEMANDE);
}

/** Une course de championnat : en direct, a l'echauffement ou au rejeu. */
function enChampionnat(G: any): boolean {
  return !!(G.champDirect || G.champFrance || G.champNoir || G.echauffementChamp || (G.rejeu && G.liveOn));
}

/**
 * LE DECOMPTE COMMENCE A 3, PARTOUT SAUF EN CHAMPIONNAT (26/12/2026, l'auteur : « mets les 3, 2, 1 classiques comme au
 * debut du jeu dans tout le jeu, sauf en championnat »). En direct, la salle annonce son depart de 4 a 8 secondes
 * d'avance : on lisait 4, 5, 6 ou 8 avant le 3. L'heure du coup ne change pas ; au-dela de 3, ni chiffre ni bip.
 */
export function decompteOuvert(G: any, countT: number): boolean {
  return countT >= 0 || enChampionnat(G);
}

/** « A vos marques » tombe au plus tot quatre secondes avant le coup : c'est ce que laisse la salle (AVANT_DEPART_MS). */
const AU_PLUS_TOT = 4;
/**
 * L'ordre dit (1,4 s) et les coureurs descendus, au moins ce temps avant « prets ». (13/12, l'auteur : « le a vos marques
 * n'est pas assez marque » : 1,35 s enchainait les deux ordres, chacun a maintenant son moment.)
 */
const AVANT_PRETS = 1.6;
/** La tenue de « prets » jusqu'au coup. Le 1 du 3, 2, 1 la reprend (decompte-aleatoire.ts). */
export const TENUE_MIN = 0.9, TENUE_MAX = 2.4;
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
