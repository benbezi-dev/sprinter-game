/* ---------------------------------------------------------------------------
   LES TUTOS SIMPLES — les lecons de chaque discipline
   ---------------------------------------------------------------------------
   L'auteur, 22/12/2026 : « fais plus simple, recupere le premier systeme de
   tuto du jeu ». C'est celui du 27/08/2026 : les paves s'allument tout seuls,
   puis on rend la main ; des barres montrent le rythme ; un titre, pas de
   phrase. Les autres disciplines parlent la meme langue : une barre qui se
   remplit, on lache (ou on appuie) quand elle est pleine.

   Les durees et la note viennent du moteur, jamais d'une recopie.
--------------------------------------------------------------------------- */
import { SprinterCore } from './engine';
import { PROFIL_DEPART } from './sprint-tuto.js';
import { HAIES } from './haies.js';
import { CISEAU_VISE, volDe } from './haies-jeu.js';
import { vol as volLongueur, ANGLE_VISE, ANGLE_MIN, ANGLE_PAR_S, RAMENE_VISE } from './longueur-jeu.js';
import { bond, ANGLES_VISES } from './triple-jeu.js';
import {
  vol as volHauteur, instantsJustes, ANGLE_JUSTE,
  ANGLE_MIN as ANGLE_MIN_H, ANGLE_PAR_S as ANGLE_PAR_S_H, VITESSE_JUSTE,
} from './hauteur-jeu.js';
import {
  CADENCE as CADENCE_POIDS, SEUIL_MORSURE, ANGLE_MIN as ANGLE_MIN_P, ANGLE_MAX as ANGLE_MAX_P,
  VITESSE_ETAPE, vitesseA as vitesseAP, portee as porteeP,
} from './poids-jeu.js';
import type { Discipline } from './tuto-ouvert';

const { C, Runner } = SprinterCore;

export type Cote = 'left' | 'right';
export type Fil = Cote | 'temoin';

/** Un temps de la suite : une touche, une touche tenue, ou l'attente en l'air. */
export type Temps =
  | { type: 'touche'; cote: Fil | 'deux' }
  | { type: 'tenir'; cote: Cote; duree: number }
  | { type: 'attente'; duree: number };

export type Lecon =
  | { genre: 'alterne'; t: string }
  | { genre: 'signal'; t: string }
  | { genre: 'rythme'; t: string }
  | { genre: 'suite'; t: string; temps: Temps[] }
  | { genre: 'jauge'; t: string; jauges: Jauge[] };

const touche = (cote: Fil | 'deux'): Temps => ({ type: 'touche', cote });
const tenir = (cote: Cote, duree: number): Temps => ({ type: 'tenir', cote, duree });
const attente = (duree: number): Temps => ({ type: 'attente', duree });

/** Le vol des sauts est joue au ralenti : 0,75 (longueur-course.js) et 0,45 (hauteur-course.js). */
const VOL_LENT = 0.75, VOL_LENT_H = 0.45;
const tenueDe = (angle: number) => (angle - ANGLE_MIN) / ANGLE_PAR_S;

const alterne: Lecon = { genre: 'alterne', t: 'tuto_1_t' };

function haies(): Lecon[] {
  const t = volDe('110h', HAIES['110h'].maxSpeed * 0.96) * CISEAU_VISE;
  return [
    { genre: 'suite', t: 'te_tiens_t', temps: [tenir('right', t * 2.5)] },
    { genre: 'suite', t: 'te_plus_vite_t', temps: [tenir('right', t)] },
    { genre: 'suite', t: 'te_trois_pas_t', temps: [touche('left'), touche('right'), touche('left'), tenir('right', t)] },
  ];
}

function longueur(): Lecon[] {
  const tenue = tenueDe(ANGLE_VISE);
  const air = (volLongueur(9.5, ANGLE_VISE).duree - RAMENE_VISE) / VOL_LENT;
  return [
    alterne,
    { genre: 'suite', t: 'te_tiens_t', temps: [tenir('left', tenue)] },
    { genre: 'suite', t: 'te_deux_t', temps: [tenir('left', tenue), attente(air), touche('deux')] },
  ];
}

function triple(): Lecon[] {
  const [a1, a2, a3] = ANGLES_VISES.map(tenueDe);
  const b1 = bond(0, 9.5, ANGLES_VISES[0]), b2 = bond(1, b1.vApres, ANGLES_VISES[1]);
  const air = (volLongueur(b2.vApres, ANGLES_VISES[2]).duree - RAMENE_VISE) / VOL_LENT;
  return [
    alterne,
    // le meme pied, puis l'autre
    { genre: 'suite', t: 'te_pieds_t', temps: [touche('left'), touche('left'), touche('right')] },
    { genre: 'suite', t: 'te_triple_t', temps: [
      tenir('left', a1), attente(b1.duree / VOL_LENT), tenir('left', a2), attente(b2.duree / VOL_LENT),
      tenir('right', a3), attente(air), touche('deux')] },
  ];
}

function hauteur(): Lecon[] {
  const tenue = (ANGLE_JUSTE - ANGLE_MIN_H) / ANGLE_PAR_S_H;
  const j = instantsJustes(volHauteur(VITESSE_JUSTE, ANGLE_JUSTE, 1.0));
  const cambre = j.cambre || 0, jambes = j.jambes || 0;
  return [
    alterne,
    { genre: 'suite', t: 'te_tiens_t', temps: [tenir('left', tenue)] },
    { genre: 'suite', t: 'te_encore_t', temps: [
      tenir('left', tenue), attente(cambre / VOL_LENT_H), tenir('right', (jambes - cambre) / VOL_LENT_H)] },
  ];
}

/**
 * LE POIDS : la VRAIE jauge du jeu (Poids.tsx) — elle monte et redescend sans
 * cesse (CADENCE, vaEtVient), on appuie n'importe ou, et la valeur au moment du
 * doigt fait tout. Rien n'est recopie : le seuil du rouge est SEUIL_MORSURE, la
 * cible de l'angle est l'optimum trouve en balayant `portee`, la fenetre de
 * l'angle est celle du jeu (32-42 degres autour de 37).
 */
export type Jauge = {
  nom: string;                   // cle de mot : poids_poussee, poids_angle
  cadence: number;
  /** La zone juste, en part de la jauge. */
  cible: [number, number];
  /** Le debut du rouge (la poussee seulement) : au-dela, l'essai est mordu. */
  rouge?: number;
  /** Ce qui s'ecrit a cote du verdict : la valeur lue sur la jauge. */
  lire?: (v: number) => string;
};

/** Le verdict d'un appui sur une jauge a la valeur `v` (0 a 1). */
export function jugerJauge(j: Jauge, v: number): { ok: boolean; mot: string } {
  if (j.rouge != null && v > j.rouge) return { ok: false, mot: 'poids_mordu' };
  if (v < j.cible[0]) return { ok: false, mot: 'te_v_bas' };
  if (v > j.cible[1]) return { ok: false, mot: 'te_v_haut' };
  const milieu = (j.cible[0] + j.cible[1]) / 2;
  return { ok: true, mot: Math.abs(v - milieu) <= 0.04 ? 'tuto_v_perfect' : 'tuto_v_good' };
}

function angleOptimal(): number {
  const v = VITESSE_ETAPE[3];
  let meilleur = ANGLE_MIN_P, m = -1;
  for (let a = ANGLE_MIN_P; a <= ANGLE_MAX_P; a += 0.1) {
    const p = porteeP(vitesseAP(v, a), a);
    if (p > m) { m = p; meilleur = a; }
  }
  return meilleur;
}

function poids(): Lecon[] {
  const o = (angleOptimal() - ANGLE_MIN_P) / (ANGLE_MAX_P - ANGLE_MIN_P);
  const fenetre = 5 / (ANGLE_MAX_P - ANGLE_MIN_P);   // +-5 degres, comme le jeu
  const pousse: Jauge = { nom: 'poids_poussee', cadence: CADENCE_POIDS.poussee,
    cible: [SEUIL_MORSURE - 0.12, SEUIL_MORSURE - 0.02], rouge: SEUIL_MORSURE };
  const angle: Jauge = { nom: 'poids_angle', cadence: CADENCE_POIDS.angle,
    cible: [o - fenetre, o + fenetre],
    lire: v => `${Math.round(ANGLE_MIN_P + v * (ANGLE_MAX_P - ANGLE_MIN_P))}°` };
  return [
    { genre: 'jauge', t: 'te_pousse_t', jauges: [pousse] },
    { genre: 'jauge', t: 'te_angle_t', jauges: [angle] },
    { genre: 'jauge', t: 'te_lance_t', jauges: [pousse, angle] },
  ];
}

export const LECONS: Record<Discipline, () => Lecon[]> = {
  sprint: () => [alterne, { genre: 'signal', t: 'tuto_2_t' }, { genre: 'rythme', t: 'tuto_3_t' }],
  haies, longueur, triple, hauteur,
  poids,
  relais: () => [alterne, { genre: 'suite', t: 'te_temoin_t', temps: [attente(1.2), touche('temoin')] }],
};

/* ------------------------------------------------------------- les notes */

/**
 * LE MODELE DU SPRINT : les intervalles d'une vraie sortie de blocs. Dix-neuf
 * appuis, ceux que le moteur note (celui d'aout en montrait quatorze, faux).
 */
export const MODELE: number[] = Array.from({ length: 18 },
  (_, i) => PROFIL_DEPART[Math.min(i, PROFIL_DEPART.length - 1)]);

/** La transition, notee par le moteur lui-meme : 0, 1 (bien) ou 2 (parfait). */
export function noterTransition(pressTimes: number[]): number {
  const p = { pressTimes, stumbledInDrive: false, maxSpeed: 10, v: 0, transGrade: 0 };
  Runner.prototype.gradeTransition.call(p);
  return p.transGrade;
}

const PARFAIT = 0.07, BON = 0.16;

export type Etat = {
  temps: Temps[];
  k: number;
  /** Depuis quand le temps en cours a commence ; null : on attend le doigt. */
  debut: number | null;
  /** Premier des deux pouces. */
  pouce: { cote: Fil; t: number } | null;
  pire: number;
  fin: null | { ok: boolean; mot: string };
};

/** `t` : l'heure. Une suite qui commence par une attente demarre tout de suite. */
export const nouvelEtat = (temps: Temps[], t: number): Etat =>
  ({ temps, k: 0, debut: temps[0].type === 'attente' ? t : null, pouce: null, pire: 0, fin: null });

const rater = (e: Etat, mot: string) => { e.fin = { ok: false, mot }; };

function passer(e: Etat, t: number) {
  e.k++; e.pouce = null;
  e.debut = e.temps[e.k]?.type === 'attente' ? t : null;
  if (e.k >= e.temps.length) e.fin = { ok: true, mot: e.pire <= PARFAIT ? 'tuto_v_perfect' : 'tuto_v_good' };
}

export function appuyer(e: Etat, cote: Fil, t: number) {
  if (e.fin) return;
  let x = e.temps[e.k];
  if (x.type === 'attente') {
    const ecart = t - e.debut! - x.duree;
    if (ecart < -BON) return rater(e, 'tuto_v_early');
    e.pire = Math.max(e.pire, Math.abs(ecart));
    passer(e, t);
    x = e.temps[e.k];
  }
  if (x.type === 'tenir') {
    if (e.debut !== null) return;
    if (cote !== x.cote) return rater(e, 'te_v_cote');
    e.debut = t;
  } else if (x.type === 'touche') {
    if (x.cote === 'deux') {
      if (cote === 'temoin' || e.pouce?.cote === cote) return;
      if (!e.pouce) { e.pouce = { cote, t }; return; }
    } else if (cote !== x.cote) return rater(e, 'te_v_cote');
    passer(e, t);
  }
}

export function relacher(e: Etat, cote: Fil, t: number) {
  const x = e.temps[e.k];
  if (e.fin || !x || x.type !== 'tenir' || x.cote !== cote || e.debut === null) return;
  const ecart = t - e.debut - x.duree;
  // Une tenue tres courte (les haies) ne doit pas se reussir d'une simple tape.
  if (ecart < -Math.min(BON, x.duree * 0.6)) return rater(e, 'te_v_lache_tot');
  e.pire = Math.max(e.pire, Math.abs(ecart));
  passer(e, t);
}

/** Ce que le temps fait tout seul. */
export function avancer(e: Etat, t: number) {
  const x = e.temps[e.k];
  if (e.fin || !x) return;
  if (e.pouce && t - e.pouce.t > BON) return rater(e, 'te_v_deux');
  if (x.type === 'touche' || e.debut === null) return;
  if (t - e.debut > x.duree + BON) rater(e, x.type === 'tenir' ? 'te_v_lache_tard' : 'te_v_tard');
}
