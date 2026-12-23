/* ---------------------------------------------------------------------------
   JUMPER — le jeu du triple saut
   ---------------------------------------------------------------------------
   Le reglement est dans `triple.js` et `longueur.js`. Rien ici ne touche ni
   au moteur ni a l'ecran : tout se teste dans Node (tools/triple-test.mjs).

   LE MEME GESTE, TROIS FOIS.

   Le saut en longueur tient en un appui qu'on tient puis qu'on relache : le
   pied se pose, l'angle monte, on quitte la planche. Le triple saut, c'est ce
   geste trois fois de suite, et une chose de plus entre chaque : RETOMBER.

     1. L'appel sur la planche, comme en longueur — l'angle du cloche-pied.
     2. La pose du cloche-pied : appuyer sur le MEME pave quand le pied touche,
        tenir pour l'angle de la foulee bondissante, relacher.
     3. La pose de la foulee : l'AUTRE pave, tenir pour l'angle du saut.
     4. Le saut finit comme en longueur : les deux pouces pour le ramene.

   CE QUI SE PAIE, ET QUE LE TRIPLE SAUT A EN PROPRE.

   Chaque pose coute de la vitesse, et d'autant plus que le bond precedent
   etait haut : retomber de haut, c'est freiner. Un cloche-pied en cloche fait
   un beau premier bond et casse les deux suivants — c'est l'erreur de tous
   les debutants, et le modele la retrouve de lui-meme. La pose elle-meme se
   juge a l'instant : un pied qui griffe le sol en arrivant garde la vitesse,
   un pied qui s'ecrase la laisse dans la piste.
--------------------------------------------------------------------------- */

import { G } from './longueur.js';
import {
  vol as volSaut, perteImpulsion, DISTANCE_ENVOL, VENT_PAR_MS,
} from './longueur-jeu.js';
import { RAMENE, receptionRamene } from './sauts-ramene.js';
import { marque } from './longueur.js';
import { RECORDS } from './triple.js';
import { TRIPLE_CALIBRE } from './sauts-profils.js';

const RECORDS_TRIPLE_HOMMES = RECORDS.hommes;

/* ------------------------------------------------------------- les bonds */

/**
 * Les deux premiers bonds.
 *
 *   h0, hL   la hauteur du centre de masse a l'envol et a la pose, en metres
 *   a, b, e  la perte de vitesse horizontale a l'impulsion, en part :
 *            a + b x (angle - e)^1,5 — la meme forme qu'en longueur, plus
 *            douce : ces bonds-la se prennent a ras du sol.
 *   pose     de combien le pied se pose devant le centre de masse
 *   envol    de combien le centre de masse est devant la pointe a l'envol
 *
 * Mesure sur ce modele (tools/triple-test.mjs), a 11,1 m/s d'elan : les
 * trois bonds optimaux partent a 15°, 16° et 20°, et se partagent le saut en
 * 37 / 30 / 33 % — le triple saut « a dominante cloche-pied » des meilleurs.
 */
export const BONDS_JEU = [
  { cle: 'cloche', h0: 1.12, hL: 0.92, a: 0.015, b: 0.0026, e: 7, pose: 0.25, envol: 0.20 },
  { cle: 'foulee', h0: 1.10, hL: 0.92, a: 0.015, b: 0.0030, e: 7, pose: 0.25, envol: 0.20 },
];

/** Les angles qui rendent le plus, pour la jauge et l'arc : cloche, foulee, saut. */
export const ANGLES_VISES = [15, 16, 20.5];

/**
 * CE QUE COUTE UNE POSE, en part de vitesse par m/s de vitesse verticale a
 * l'arrivee. Plus le bond etait haut, plus il faut freiner pour le recevoir.
 */
export const PERTE_POSE = 0.012;

/** La perte a l'impulsion d'un des deux premiers bonds. */
export function perteBond(i, angle, profil = null) {
  const p = (profil && profil.bondsJeu && profil.bondsJeu[i]) || BONDS_JEU[i];
  return p.a + p.b * Math.pow(Math.max(0, angle - p.e), 1.5);
}

/**
 * Un des deux premiers bonds, de l'envol a la pose.
 *
 * `vEntree` est la vitesse horizontale qui arrive dans l'impulsion. Rend la
 * vitesse au decollage, la duree et la longueur du vol du centre de masse, la
 * vitesse qu'il reste apres la pose — avant que l'appui ne soit juge.
 */
export function bond(i, vEntree, angle, profil = null) {
  const p = (profil && profil.bondsJeu && profil.bondsJeu[i]) || BONDS_JEU[i];
  const vx = Math.max(0, vEntree) * (1 - perteBond(i, angle, profil));
  const vy = vx * Math.tan(angle * Math.PI / 180);
  const dh = p.h0 - p.hL;
  const vyPose = Math.sqrt(vy * vy + 2 * G * dh);
  const duree = (vy + vyPose) / G;
  return {
    i, vx, vy, duree, vol: vx * duree,
    // de pointe a pointe : le centre de masse devant la pointe a l'envol, le
    // vol, le pied devant le centre de masse a la pose
    longueur: p.envol + vx * duree + p.pose,
    vApres: vx * (1 - (p.pertePose != null ? p.pertePose : PERTE_POSE) * vyPose),
    h0: p.h0, hL: p.hL,
  };
}

/** La hauteur du centre de masse `t` secondes apres l'envol d'un bond. */
export function hauteurBond(b, t) {
  return b.h0 + b.vy * t - 0.5 * G * t * t;
}

/* ------------------------------------------------------------- la pose */

/**
 * LA POSE, jugee a l'instant de l'appui.
 *
 * `retard` est le temps de l'appui apres le contact du pied, en secondes de
 * jeu — negatif s'il a ete donne avant. Le bon geste est un rien EN AVANCE :
 * un sauteur ne subit pas le sol, il le griffe vers l'arriere avant d'y
 * arriver. Un appui trop tot n'est pas une pose (le pied n'est pas la) ; trop
 * tard, la jambe s'ecrase ; beaucoup trop tard, le bond est casse.
 */
export const POSE = {
  avance: 0.06,      // un appui donne jusqu'a 6 centiemes avant le contact
  retard: 0.045,     // ou 4,5 centiemes apres : actif
  bonAvance: 0.11,   // au-dela, mais encore dans ces bornes : bon
  bonRetard: 0.10,
  casse: 0.30,       // plus rien apres trois dixiemes : le bond est casse
};
export const GARDE_POSE = { actif: 0.985, bon: 0.955 };

export function jugerPose(retard) {
  if (retard == null || retard > POSE.casse) return { note: 'rompu', garde: 0 };
  if (retard >= -POSE.avance && retard <= POSE.retard) return { note: 'actif', garde: GARDE_POSE.actif };
  if (retard >= -POSE.bonAvance && retard <= POSE.bonRetard) return { note: 'bon', garde: GARDE_POSE.bon };
  if (retard < -POSE.bonAvance) return { note: 'tot', garde: null };   // pas encore une pose
  // ecrase : de 0,955 a 0,86 entre un et trois dixiemes de retard
  const k = (retard - POSE.bonRetard) / (POSE.casse - POSE.bonRetard);
  return { note: 'ecrase', garde: GARDE_POSE.bon - 0.095 * k };
}

/* ------------------------------------------------------------ un essai */

/**
 * UN TRIPLE SAUT, du geste a la marque.
 *
 *   vElan    la vitesse d'elan sur les derniers metres
 *   ecart    de la pointe du pied d'appel a la ligne (negatif : mordu)
 *   angles   les trois angles d'envol, en degres
 *   poses    les deux retards de pose, en secondes de jeu
 *   pieds    les deux pieds poses sont-ils les bons
 *   avance   le ramene, comme en longueur
 *   ciseau   l'athlete a-t-il pedale pendant le saut
 *   vent     en m/s
 *   decalage l'ecart entre les deux pouces du ramene (sauts-ramene.js)
 *
 * LE RAMENE NE COMPTE QU'AU DERNIER BOND, celui qui finit dans le sable : le
 * cloche-pied et la foulee se posent sur un pied, sur la piste. Son axe, pour
 * le ramene decale, est la pose de la foulee — l'appui qui lance ce bond-la.
 *
 * Rend les trois bonds, la marque, et ce qui a rendu l'essai nul s'il l'est.
 */
export function sauterTriple({ vElan, ecart, angles, poses = [0, 0], pieds = [true, true],
                               avance = null, ciseau = false, vent = 0, decalage = null, profil = null, plafond = /** @type {number | null} */ (null) }) {
  const bonds = [];
  let v = vElan, raison = null;
  const notes = [];
  for (let i = 0; i < 2; i++) {
    const b = bond(i, v, angles[i], profil);
    const p = jugerPose(poses[i]);
    notes.push(p.note);
    bonds.push(b);
    if (!raison && !pieds[i]) raison = 'pied';
    if (p.note === 'rompu' || p.garde == null) { raison = raison || 'rompu'; break; }
    v = b.vApres * p.garde;
  }
  let saut = null, r = null;
  if (bonds.length === 2 && raison !== 'rompu') {
    saut = volSaut(v, angles[2], profil && profil.saut);
    r = receptionRamene({
      avance, ciseau, decalage, angle: angles[2], angleVise: ANGLES_VISES[2],
      axe: RAMENE.decale.poses.includes(notes[1]),
    });
  }
  const longueurs = bonds.map(b => b.longueur);
  const dernier = saut ? DISTANCE_ENVOL + saut.longueur + r.gain : 0;
  if (saut) longueurs.push(dernier);
  const brut = longueurs.reduce((s, x) => s + x, 0);
  const porte = VENT_PAR_MS * vent * (brut / 8.5) * 0.6;
  if (!raison && ecart < 0) raison = 'planche';
  // `plafond` : le record du monde, sous la regle des records (PLATEAU_TRIPLE_RECORDS).
  const loin = Math.max(0.5, brut + porte - Math.max(0, ecart));
  const metres = plafond ? Math.min(loin, plafond) : loin;
  const nul = !!raison || !saut;
  return {
    mordu: nul, raison: raison || (saut ? null : 'rompu'),
    ecart, vElan, vent, angles, notes, bonds: longueurs,
    vitesses: [vElan, ...bonds.map(b => b.vx), saut ? saut.vx : 0],
    saut, ramene: r ? r.note : null, gain: r ? r.gain : 0, ciseau,
    variante: r ? r.variante : null, chute: r ? r.chute : null, bonus: r ? r.bonus : 0,
    marqueMesuree: r ? r.marque : null, talons: r ? r.talons : 0, avancePied: r ? r.avancePied : 0,
    depuisPointe: brut + porte,
    metres: nul ? 0 : metres,
    marque: nul ? null : marque(metres),
  };
}

/* ----------------------------------------------------------- le plateau */

/**
 * LE PLATEAU DE CHAQUE ETAPE, en metres, comme en longueur.
 *
 *     Competition scolaire   13,60 - 14,60
 *     Niveau regional        14,50 - 15,60
 *     Niveau national        15,40 - 16,50
 *     Championnat du monde   16,80 - 17,70   (record du monde : 18,29)
 *     0.Games                17,20 - 18,20
 *     Inter galactique       19,40 - 20,40
 *
 * La planche est a 13 m du sable (triple.js) : un saut de douze metres n'y
 * atteindrait pas la fosse. Les premieres etapes commencent donc au-dela, et
 * chaque plateau retombe dans le sable.
 */
export const PLATEAU_TRIPLE = [
  [13.60, 14.60], [14.50, 15.60], [15.40, 16.50],
  [16.80, 17.70], [17.20, 18.20], [19.40, 20.40],
];

/**
 * LA VITESSE D'ELAN DU TRIPLE SAUT, en m/s : le plafond du moteur.
 *
 * Un triple-sauteur court moins vite qu'un sauteur en longueur — il doit
 * encore enchainer deux appuis sur la piste —, et c'est ce qui garde son
 * cloche-pied et sa foulee AVANT le sable. A 10,9 m/s, releve de 4 % par une
 * transition parfaite, les deux premiers bonds couvrent au plus 12,9 m : la
 * planche est a 13 m. Le saut parfait passe encore le record du monde. La
 * station intergalactique, qui a recule sa planche a 15 m, laisse courir a
 * 11,6 m/s, comme en longueur.
 */
export const VITESSE_TRIPLE = [10.9, 10.9, 10.9, 10.9, 10.9, 11.6];
export function vitesseTriple(etape, records = false) {
  if (records) return VITESSE_TRIPLE_RECORDS;
  return VITESSE_TRIPLE[Math.max(0, Math.min(5, etape | 0))];
}

/**
 * LA REGLE DES RECORDS DU MONDE, au triple saut (16/12/2026 ; voir
 * PLATEAU_RECORDS dans longueur-jeu.js, la meme regle a la longueur) :
 * personne ne passe 18,29 m (Edwards, 1995) ; le saut parfait — elan au
 * plafond, transition parfaite, trois appuis justes, ramene parfait, vent de
 * +3,1 m/s — tombe sur le record, ce qui ramene l'elan a 10,56 m/s a toutes
 * les etapes (la station comprise : on n'y va plus plus loin qu'ailleurs) ;
 * et chaque niveau d'adversaire suit la meme proportion d'elan. Le plateau
 * scolaire est retenu a 13,50 m : la planche est a 13 m du sable, et chaque
 * plateau doit y retomber.
 */
export const RECORD_TRIPLE = RECORDS_TRIPLE_HOMMES.m;
export const VITESSE_TRIPLE_RECORDS = 10.56;
export const PLATEAU_TRIPLE_RECORDS = [
  [13.50, 13.96], [13.87, 14.91], [14.72, 15.76],
  [16.04, 16.89], [16.42, 17.36], [16.82, 17.66],
];

/* ----------------------------------------------- les adversaires a style */

/**
 * UN ESSAI D'ADVERSAIRE AU TRIPLE, avec un style (sauts-profils.js). Comme en
 * longueur (essaiAdversaire) : son geste a lui — trois angles un peu a cote des
 * siens, deux poses plus ou moins actives, la planche —, rapporte a son
 * meilleur saut puis a son niveau. Un appui rate peut rompre l'essai.
 */
const optimumsTriple = {};
function optimumTriple(style) {
  if (optimumsTriple[style]) return optimumsTriple[style];
  const P = TRIPLE_CALIBRE[style];
  const r = sauterTriple({ vElan: P.vApproche, ecart: 0, angles: P.angles, poses: [0, 0], avance: 0.30, ciseau: true, profil: P });
  return (optimumsTriple[style] = r);
}
export function essaiTripleAdversaire(niveau, etape, alea, style = null, plafond = /** @type {number | null} */ (null)) {
  const borne = (m) => (plafond ? Math.min(m, plafond) : m);   // (la regle des records : longueur-jeu.js, `plafond`)
  const P = style && TRIPLE_CALIBRE[style];
  const vent = Math.max(-2, Math.min(2.5, (alea() + alea() - 1) * 2));
  if (!P) {
    if (alea() < 0.22) return { mordu: true, metres: 0, marque: null, vent };
    const metres = borne(niveau * (1 - 0.06 * Math.pow(alea(), 1.6)));
    return { mordu: false, metres, marque: marque(metres), vent };
  }
  const gauss = () => Math.sqrt(-2 * Math.log(1 - alea())) * Math.cos(2 * Math.PI * alea());
  const ecart = gauss() * P.planche * 0.7 + P.planche * 0.6;     // parfois derriere la ligne : mordu
  const angles = P.angles.map(a => a + gauss() * 1.2 * P.regularite);
  const poses = [gauss() * 0.04 * P.regularite, gauss() * 0.04 * P.regularite];
  const r = sauterTriple({ vElan: P.vApproche, ecart, angles, poses, avance: 0.30 + gauss() * 0.05 * P.regularite, ciseau: true, vent, profil: P });
  if (r.mordu) return { mordu: true, metres: 0, marque: null, vent, style, telemetrie: r };
  // son niveau est son plafond, comme en longueur : le vent seul le fait passer au-dessus
  const metres = borne(Math.min(niveau, niveau * (r.metres - (r.depuisPointe - r.bonds.reduce((x, y) => x + y, 0))) / optimumTriple(style).metres) + VENT_PAR_MS * vent * (niveau / 8.5) * 0.3);
  return { mordu: false, metres, marque: marque(metres), vent, style, telemetrie: r };
}
