// LE DEPART AU STARTER, SANS 3, 2, 1 (12/12/2026, l'auteur : « pour les championnats de France on ajoute le starter et
// on retire le 3, 2, 1 »).
//
// Partout ailleurs, le depart reste cale sur le decompte. Ici, plus de chiffre ni de bip : « a vos marques », « prets »,
// et le coup. Sur le canal de test d'abord.
import { EST_TEST } from './canal';

/** Pour l'essayer sans championnat : ?starter=1, et la salle noire du prototype (?serie=1, ?finale=1). */
const DEMANDE = (() => {
  try {
    const q = new URLSearchParams(location.search);
    return q.get('starter') === '1' || q.get('serie') === '1' || q.get('finale') === '1';
  } catch { return false; }
})();

/** Vrai si c'est le starter seul qui donne ce depart : pose par champ-direct.ts et champ-rejeu.ts (G.champFrance). */
export function auStarter(G: any): boolean {
  return EST_TEST && !!G && !G.departDebout && !G.echauffementChamp && (!!G.champFrance || DEMANDE);
}

/** « A vos marques » tombe au plus tot quatre secondes avant le coup : c'est ce que laisse la salle (AVANT_DEPART_MS). */
const AU_PLUS_TOT = 4;
/** L'ordre dit (1,2 s) et les coureurs descendus, au moins ce temps avant « prets ». */
const AVANT_PRETS = 1.35;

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
 * de « prets » jusqu'au coup : de 0,9 a 2,6 s. Personne ne peut partir au rythme.
 *
 * En direct, elles se tirent de la DATE DU COUP, la meme pour toute la salle : les huit couloirs entendent les memes
 * ordres au meme instant, et un faux depart rejoue un autre rythme. Sans date (rejeu, essai), au hasard.
 * `secondes` : le temps qui reste jusqu'au coup. Un telephone arrive en retard garde la meme tenue tant qu'elle y tient.
 */
export function rythmeDuStarter(secondes: number, departA: number | null | undefined): { duree: number; tenue: number } {
  const date = departA == null ? NaN : Number(departA);
  const [a, b] = Number.isFinite(date) ? tirage(date) : [Math.random(), Math.random()];
  const tenue = 0.9 + 1.7 * a;
  const duree = Math.min(secondes, Math.max(AU_PLUS_TOT - 0.6 * b, Math.min(AU_PLUS_TOT, tenue + AVANT_PRETS)));
  return { duree, tenue: Math.max(0, Math.min(tenue, duree - Math.min(0.5, duree / 2))) };
}
