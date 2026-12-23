// LE GROS PLAN SUR LA PLANCHE (l'auteur, 23/12/2026) : « lorsqu'un saut est mordu a la longueur ou au triple saut,
// apres le saut un zoom sur la plasticine pour indiquer de combien de cm le saut est mordu, pareil quand le saut et la
// course d'elan sont tres bien reussis mais que le saut est declenche loin de la planche. Des petites animations pour
// creer de la tension et apprendre a se corriger. »
//
// Ici, la regle et l'horloge, sans rien dessiner (Node les verifie : tools/verdict-test.mjs) : quand le gros plan est
// du, ce qu'il dit, et ou il en est. Le jeu l'ouvre et le ferme (longueur-course.js), la 3D rejoue le pied au ralenti
// (course-3d/attitude-saut.ts) et trace la mesure (course-3d/sable-3d.ts), l'ecran ecrit (screens/VerdictPlanche.tsx).
//
// TOUT CE QU'IL AFFICHE EST CALCULE SUR L'ESSAI : l'ecart est celui que le juge a retenu, le temps est cet ecart a la
// vitesse d'elan de cet essai, et la marque « a la planche » est ce que ce saut-la valait depuis la pointe du pied.

import { sauter, jugerPlanche, ANGLE_VISE, RAMENE_VISE } from './longueur-jeu.js';
import { sauterTriple, ANGLES_VISES } from './triple-jeu.js';

/** Un tres bon elan : cette part de la vitesse la plus haute de l'epreuve, ou une transition parfaite. */
export const ELAN_REUSSI = 0.86;
/** Un tres bon saut : cette part de ce qu'un geste sans faute aurait rendu, au meme elan. */
export const SAUT_REUSSI = 0.96;

/** Ce que rend un geste sans faute a cette vitesse et par ce vent, depuis la pointe du pied. */
export function sansFaute(epreuve, vElan, vent = 0) {
  return (epreuve === 'triple'
    ? sauterTriple({ vElan, ecart: 0, angles: ANGLES_VISES, avance: RAMENE_VISE, vent })
    : sauter({ vElan, ecart: 0, angle: ANGLE_VISE, avance: RAMENE_VISE, vent })).depuisPointe;
}

/**
 * LE GROS PLAN QUE MERITE UN ESSAI, ou null.
 *
 *   mordu   le pied a passe la ligne a l'appel — et c'est cela qui rend l'essai nul, pas un bond casse
 *   loin    l'essai compte, l'elan et le saut sont tres bons, mais l'appel est parti loin de la planche
 *
 * `r` : le resultat de sauter() ou de sauterTriple() ; `plafond` : la vitesse la plus haute de l'epreuve ;
 * `transition` : la transition de l'elan, jugee par le moteur (2 : parfaite).
 */
export function verdictDe({ epreuve = 'longueur', r, plafond, transition = null }) {
  if (!r || r.ecart == null || !(r.vElan > 0)) return null;
  const sorte = r.mordu ? (r.raison === 'planche' && r.ecart < 0 ? 'mordu' : null)
    : jugerPlanche(r.ecart) === 'loin' ? 'loin' : null;
  if (!sorte) return null;
  if (sorte === 'loin') {
    const elan = transition === 2 || r.vElan >= ELAN_REUSSI * plafond;
    if (!elan || r.depuisPointe < SAUT_REUSSI * sansFaute(epreuve, r.vElan, r.vent)) return null;
  }
  const d = Math.abs(r.ecart);
  return {
    sorte, ecart: r.ecart, marque: r.mordu ? null : r.metres,
    // au millimetre sous le centimetre : « 0 cm » ne dirait pas pourquoi l'essai est nul
    mm: Math.max(1, Math.round(d * 1000)),
    cm: Math.round(d * 100),
    // le temps que ce pied avait de trop, a cette vitesse
    ms: d / r.vElan * 1000,
    // ce que ce saut valait, le pied juste sur la ligne
    valait: Math.floor(r.depuisPointe * 100 + 1e-6) / 100,
    // ce qu'on lui conseille (sauts-mots.js, planche_conseil_*)
    conseil: sorte === 'loin' ? 'loin' : d <= 0.05 ? 'presque' : 'mordu',
    t: 0, fini: false,
  };
}

/**
 * LE DEROULE, en secondes. `pied` : le pied arrive, au ralenti (3D) ; `pose` : il est au sol, on retient son souffle ;
 * puis il s'en va, et la regle avance ; `chiffre` : elle s'arrete ; `conseil` : ce qu'on en retient ; `fin`.
 */
export const DEROULE = { pied: 1.0, pose: 1.35, parti: 1.9, regle: 1.6, chiffre: 2.55, conseil: 2.85, fin: 5.4 };
/** Le pied rejoue, en secondes du geste autour de l'instant ou il se pose : d'ou il part, jusqu'ou il va. */
export const REJOUE = { avant: -0.17, appui: 0.06, apres: 0.42 };
/** La 2D n'a pas de pied a rejouer : son gros plan commence a la regle. */
export const DEBUT_2D = 1.15;

const borne = (x) => Math.max(0, Math.min(1, x));
const lisse = (x) => { const t = borne(x); return t * t * (3 - 2 * t); };

/** Ou en est le pied rejoue (secondes autour de l'appel) : il arrive de plus en plus lentement, il tient, il repart. */
export function instantRejoue(t) {
  const D = DEROULE, R = REJOUE;
  if (t < D.pied) { const u = borne(t / D.pied); return R.avant * (1 - u) * (1 - 0.35 * u); }
  if (t < D.pose) return R.appui * lisse((t - D.pied) / (D.pose - D.pied));
  const u = borne((t - D.pose) / (D.parti - D.pose));
  return R.appui + (R.apres - R.appui) * u * u;
}

/** La regle, de 0 a 1 : elle part vite et finit au compte-gouttes, comme on lit un decametre. */
export function regleA(t) {
  const u = borne((t - DEROULE.regle) / (DEROULE.chiffre - DEROULE.regle));
  return 1 - (1 - u) * (1 - u) * (1 - u);
}

/** Le chiffre a cet instant : les centimetres, ou les millimetres sous le centimetre. { n, unite } */
export function chiffreA(v, t) {
  const petit = v.cm < 1, max = petit ? v.mm : v.cm;
  return { n: t >= DEROULE.chiffre ? max : Math.min(max, Math.floor(max * regleA(t) + 0.02)), unite: petit ? 'mm' : 'cm' };
}

/** Le premier toucher mene au chiffre, le second ferme. Rend vrai s'il ferme. */
export function toucher(v) {
  if (v.t < DEROULE.chiffre) { v.t = DEROULE.chiffre; return false; }
  v.t = DEROULE.fin;
  return true;
}
