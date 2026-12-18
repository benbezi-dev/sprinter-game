// LE SPECTACLE D'OUVERTURE D'UNE SERIE (13/12/2026) — l'horloge, le son, et ce que l'ecran en sait.
//
// L'auteur : « le moment ou la salle s'eteint. Meme 15, 20 secondes, voire plus, c'est pas grave. Il faut que ce soit
// un spectacle, plus fort que les championnats du monde a Doha » ; puis : « au niveau international, il faut que ca
// touche tout le monde ». L'histoire se raconte donc sans un mot : la lumiere meurt, elle renait en une comete qui
// allume la piste, elle devient un geant — L'ATHLETE DU JOUEUR, haut de sept metres, aux couleurs de son pays — qui
// sort de l'ecran, court vers les blocs, saute, eclate ; et de ses eclats naissent les athletes.
//
// Quarante-trois secondes a 150 BPM (une mesure : 1,6 s), le calendrier du morceau (ouverture.mjs, dans les sources de la
// musique du championnat en salle) : les changer ensemble. (Une premiere version tenait en vingt-quatre : « trop rapide »,
// l'auteur, 14/12. Chaque moment a pris le temps de s'installer ; le geant marche a la moitie du tempo.)
//    0,0  la salle allumee
//    4,8  6,4  8,0  les trois rangees de plafonniers tombent
//    8,0  le noir ; le coeur ; les telephones du public s'allument en vague
//   12,8  LA COMETE fait le tour de l'anneau, les neons s'allument derriere elle ; 20,0 elle prend la ligne droite
//   22,4  elle entre dans l'ecran geant : silence
//   25,6  LE GEANT s'y forme ; 27,2 il en bondit ; 28,8 il touche terre, un pas tous les deux temps (0,8 s) jusqu'a 33,6
//   33,6  il saute, le temps ralentit ; 36,8 il eclate
//   38,4  les athletes sortent de la lumiere, couloir par couloir ; 41,6 le joueur ; 43,2 le dernier coup
//
// TOUT EST FONCTION DE L'HEURE : celui qui arrive en retard, ou dont le telephone charge encore, entre au milieu du
// spectacle, a la meme seconde que les autres. La 3D est dans course-3d/spectacle-3d.ts.

import { useSyncExternalStore } from 'react';
import { CDF_OUVERT, lireEnPublic } from './canal';

const app = (): any => (globalThis as any).SprinterApp;

export const DUREE_SPECTACLE = 43.2;
/** Les instants du morceau, en secondes. */
export const T_SPECTACLE = {
  rangees: [4.8, 6.4, 8.0], coeur: [9.2, 10.4, 11.6, 12.8], comete: 12.8, droite: 20, impact: 22.4, silence: [23.4, 24.5],
  // l'annonceur : « pres de cinq cents sprinteurs… » (le compteur), puis « trente-deux » dans le silence
  classes: 15.2, qualifies: 22.62,
  geant: 25.6, bond: 27.2, sol: 28.8, pas: 0.8, nPas: 6, saut: 33.6, eclat: 36.8, athletes: 38.4, moi: 41.6, fin: 43.2,
};
/** Le stade met du temps a se charger : au-dela, le spectacle part quand meme. */
const ATTENTE_MAX_MS = 7_000;
/** Le niveau du morceau : celui de la musique du championnat (musique-championnat.ts), dont il est l'ouverture. */
const NIVEAU = 0.34;

type Spectacle = {
  /** L'heure de la seconde zero (Date.now) ; null tant qu'on attend que le stade soit pret. */
  t0: number | null;
  ouvertA: number;
  pret: boolean;
  /** Le code du pays de celui dont on fait le geant (deux lettres). */
  pays: string | null;
  /** Son nom, sur l'ecran geant. */
  nom: string;
  /** « SERIE 2 », sur l'ecran geant a la fin. */
  serie: string;
  passable: boolean;
  sonTribunes?: boolean;
  onDepart?: (t0: number) => void;
  onFin?: () => void;
};
let courant: Spectacle | null = null, numero = 0;
let minuteur: ReturnType<typeof setTimeout> | null = null, fin: ReturnType<typeof setTimeout> | null = null;
/** Le son s'ouvre parfois en cours de route (premier toucher, son rallume) : le morceau rejoint le spectacle. */
let veille: ReturnType<typeof setInterval> | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => { numero++; for (const f of abonnes) f(); };

/** Le spectacle ne se joue que dans la salle, en vraie 3D. */
export function spectaclePossible(): boolean {
  if (!CDF_OUVERT) return false;
  try { if (new URLSearchParams(location.search).get('spectacle') === '0') return false; } catch { /* sans adresse */ }
  return !!(globalThis as any).__course3D && !document.hidden;
}

/**
 * Ouvrir le spectacle. `finA` : l'heure ou il doit s'achever (l'appel de la salle) ; null : il part des que le stade
 * est pret, et `onDepart` dit a quelle heure (championnat accelere, rejeu).
 */
export function ouvrirLeSpectacle(o: { finA: number | null; pays?: string | null; nom?: string; serie?: string; passable?: boolean; sonTribunes?: boolean;
                                       onDepart?: (t0: number) => void; onFin?: () => void }) {
  fermerLeSpectacle();
  courant = { t0: o.finA == null ? null : o.finA - DUREE_SPECTACLE * 1000, ouvertA: Date.now(), pret: false,
              pays: o.pays || null, nom: o.nom || '', serie: o.serie || '', passable: !!o.passable, sonTribunes: o.sonTribunes, onDepart: o.onDepart, onFin: o.onFin };
  void charger();
  veille = setInterval(() => {
    const s = secondeDuSpectacle();
    if (joue || s == null || courant!.t0 == null || s > DUREE_SPECTACLE - 1) return;
    void charger(); jouer();
  }, 500);
  if (courant.t0 != null) programmer();
  else minuteur = setTimeout(laSceneEstPrete, ATTENTE_MAX_MS);
  prevenir();
}
/** Le stade est charge, compile, et tient la cadence (spectacle-3d.ts) : le rideau peut se lever. */
export function laSceneEstPrete() {
  const s = courant;
  if (!s || s.pret) return;
  s.pret = true;
  if (minuteur) { clearTimeout(minuteur); minuteur = null; }
  if (s.t0 == null) { s.t0 = Date.now() + 500; programmer(); s.onDepart?.(s.t0); }
  prevenir();
}
function programmer() {
  const s = courant!;
  jouer();
  if (fin) clearTimeout(fin);
  fin = setTimeout(() => { fin = null; if (courant === s) { s.onFin?.(); prevenir(); } }, Math.max(0, s.t0! + DUREE_SPECTACLE * 1000 - Date.now()));
}
export function fermerLeSpectacle() {
  if (minuteur) { clearTimeout(minuteur); minuteur = null; }
  if (fin) { clearTimeout(fin); fin = null; }
  if (veille) { clearInterval(veille); veille = null; }
  if (!courant) return;
  const aSaFin = (secondeDuSpectacle() ?? 0) > DUREE_SPECTACLE - 0.6;
  courant = null;
  if (aSaFin) joue = null; else taire();   // (le dernier coup resonne sous l'appel)
  prevenir();
}
/** Passer (rejeu, championnat accelere) : tout de suite aux athletes. */
export function passerLeSpectacle() {
  const s = courant;
  if (!s || !s.passable || s.t0 == null) return;
  const ici = (Date.now() - s.t0) / 1000, vers = T_SPECTACLE.eclat - 0.1;
  if (ici >= vers) return;
  s.t0 -= (vers - ici) * 1000;
  taire(0.12); programmer(); s.onDepart?.(s.t0); prevenir();
}

/** La seconde du spectacle : null sans lui, negative en attendant, et elle continue au-dela de la fin. */
export function secondeDuSpectacle(): number | null {
  if (!courant) return null;
  return courant.t0 == null ? -1 : (Date.now() - courant.t0) / 1000;
}
export const leSpectacle = () => courant;

export type VueSpectacle = { ouvert: boolean; rideau: boolean; passable: boolean; n: number };
let vue: VueSpectacle = { ouvert: false, rideau: false, passable: false, n: -1 };
export function useSpectacle(): VueSpectacle {
  return useSyncExternalStore(
    l => { abonnes.add(l); return () => { abonnes.delete(l); }; },
    () => {
      if (vue.n !== numero) vue = { ouvert: !!courant, rideau: !!courant && !courant.pret, passable: !!courant?.passable, n: numero };
      return vue;
    }, () => vue);
}

/* ------------------------------------------------------------------ le son */

// UNE VOIX PAR LANGUE : l'annonceur commande (« Eteignez la salle », « Allumez la piste »), dit le chemin (« Pres de cinq
// cents sprinteurs se sont battus sur soixante metres. Trente-deux, seulement, ont gagne leur place ») et accueille
// (« Bienvenue a Val-de-Reuil, bienvenue au Championnat de France ! »), en francais ou en anglais. LE TEXTE EST CELUI DU
// 60 M : le jour ou un 200 ou un 400 en salle aura son championnat (24 partants), il faudra une autre prise. Elle est dans le morceau : elle tombe a sa place meme sur un telephone qui peine.
const MORCEAUX = {
  fr: () => import('@/assets/championnat/salle-ouverture.mp3?url'),
  en: () => import('@/assets/championnat/salle-ouverture-en.mp3?url'),
};
const langue = (): 'fr' | 'en' => ((globalThis as any).SprinterI18N?.getLang?.() === 'en' ? 'en' : 'fr');
const tampons: Partial<Record<'fr' | 'en', AudioBuffer>> = {};
let joue: { src: AudioBufferSourceNode; gain: GainNode } | null = null, enCharge = false;

/** A appeler tot (l'entree dans la salle) : le morceau est la quand le spectacle commence. */
export async function charger() {
  if (!CDF_OUVERT) return;
  void compter();
  const l = langue();
  const A = app()?.Audio_;
  if (tampons[l] || enCharge || !A?.ctx) return;
  enCharge = true;
  try {
    const url = (await MORCEAUX[l]()).default;
    if (!url) return;
    const octets = await (await fetch(url)).arrayBuffer();
    tampons[l] = await new Promise<AudioBuffer>((ok, non) => A.ctx.decodeAudioData(octets, ok, non));
    if (courant && courant.t0 != null && !joue) jouer();   // (arrive en retard : il reprend la ou l'on en est)
  } catch { /* sans le morceau, le spectacle se joue avec les sons de la salle */ }
  finally { enCharge = false; }
}
function jouer() {
  const A = app()?.Audio_, b = tampons[langue()], s = courant;
  if (!b || !s || s.t0 == null || !A?.ok || !(s.sonTribunes ?? A.on) || !A.ctx || !A.sortie || joue) return;
  const ctx: AudioContext = A.ctx, dans = (s.t0 - Date.now()) / 1000;
  if (-dans > b.duration - 0.3) return;
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = b; gain.gain.value = NIVEAU;
  src.connect(gain).connect(A.sortie);
  if (dans >= 0) src.start(ctx.currentTime + dans);
  else { gain.gain.setValueAtTime(0.0001, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(NIVEAU, ctx.currentTime + 0.15); src.start(ctx.currentTime, -dans); }
  joue = { src, gain };
}
// Réglage local au spectateur, sans modifier la préférence audio du jeu.
export function sonDesTribunes(son: boolean) {
  if (courant?.sonTribunes == null) return;
  courant.sonTribunes = son;
  if (son) jouer(); else taire(0.08);
}
function taire(fondu = 0.35) {
  const j = joue, ctx = app()?.Audio_?.ctx as AudioContext | undefined;
  joue = null;
  if (!j || !ctx) return;
  try {
    j.gain.gain.cancelScheduledValues(ctx.currentTime);
    j.gain.gain.setValueAtTime(Math.max(0.0001, j.gain.gain.value), ctx.currentTime);
    j.gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + fondu);
    j.src.stop(ctx.currentTime + fondu + 0.05);
  } catch { /* deja fini */ }
}

/* ------------------------------------------------------ les classes, les qualifies */

/**
 * COMBIEN ILS ETAIENT, COMBIEN ILS SONT (14/12, l'auteur : « indique le nombre de personnes dans le classement du 60 m, et
 * qu'ils sont les 32 qualifies sur tout ce nombre-la »). Le nombre est LU au classement du jour — 496 le 14/12 — et jamais
 * ecrit ici ; sans reponse, on ne l'affiche pas. C'est le classement mondial du 60 m : les 32, eux, sont ceux de France.
 */
export const QUALIFIES = 32;
let classes: number | null = null, classesEnCharge = false;
export const sur60 = () => String(app()?.G?.raceKey || '') === '60';
export const lesClasses = () => (sur60() ? classes : null);
/** Le compteur : il monte pendant que l'annonceur le dit. */
export const compteA = (s: number, n: number) => Math.round(n * (1 - (1 - Math.max(0, Math.min(1, (s - T_SPECTACLE.classes) / 2.2))) ** 3));
async function compter() {
  if (classes != null || classesEnCharge) return;
  classesEnCharge = true;
  try {
    const r = await lireEnPublic('/leaderboard?race=60&by=race'), n = r.ok ? ((await r.json()).entries || []).length : 0;
    // (l'annonceur dit « pres de cinq cents » : un nombre qui ne lui ressemble pas ne s'affiche pas)
    if (n >= 450 && n <= 500) classes = n;
  } catch { /* sans reseau : pas de nombre */ }
  finally { classesEnCharge = false; }
}

/* ------------------------------------------------------ les couleurs d'un pays */

const FRANCE: [number, number, number][] = [[0.12, 0.31, 0.95], [1, 1, 1], [0.95, 0.12, 0.18]];
const connues = new Map<string, [number, number, number][]>();
/**
 * Les trois couleurs d'un pays, LUES SUR SON DRAPEAU : le telephone le dessine (c'est un emoji), on en releve les
 * teintes les plus presentes. Les deux cents pays d'un coup, sans table a tenir. Un drapeau a deux couleurs repete la
 * premiere ; sans drapeau dessine (Windows), celles de la France.
 */
export function couleursDuPays(code?: string | null): [number, number, number][] {
  const c = String(code || 'FR').trim().toUpperCase();
  if (c === 'FR' || !/^[A-Z]{2}$/.test(c) || typeof document === 'undefined') return FRANCE;
  const vu = connues.get(c); if (vu) return vu;
  let rendu = FRANCE;
  try {
    const T = 48, toile = document.createElement('canvas'); toile.width = toile.height = T;
    const x = toile.getContext('2d', { willReadFrequently: true })!;
    x.font = `${T * 0.8}px "Apple Color Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65, 0x1f1e6 + c.charCodeAt(1) - 65), T / 2, T / 2);
    const d = x.getImageData(0, 0, T, T).data, seaux = new Map<number, number[]>();
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue;
      const cle = ((d[i] >> 5) << 6) | ((d[i + 1] >> 5) << 3) | (d[i + 2] >> 5), s = seaux.get(cle) || [0, 0, 0, 0];
      s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; s[3]++; seaux.set(cle, s);
    }
    const tries = [...seaux.values()].sort((a, b) => b[3] - a[3]).map(s => [s[0] / s[3] / 255, s[1] / s[3] / 255, s[2] / s[3] / 255] as [number, number, number]);
    const choisies: [number, number, number][] = [];
    for (const t of tries) {
      // (de la lumiere : un noir ne s'allume pas — il laisse sa place a la suivante)
      if (Math.max(...t) < 0.28) continue;
      if (choisies.every(u => Math.hypot(u[0] - t[0], u[1] - t[1], u[2] - t[2]) > 0.42)) choisies.push(t);
      if (choisies.length === 3) break;
    }
    if (choisies.length) { while (choisies.length < 3) choisies.push(choisies[choisies.length === 2 ? 0 : 0]); rendu = choisies; }
  } catch { /* un navigateur qui refuse de relire sa toile */ }
  connues.set(c, rendu);
  return rendu;
}
