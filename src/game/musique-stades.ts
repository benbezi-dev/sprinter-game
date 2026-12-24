// LES MUSIQUES DES STADES, RETRAVAILLEES (24/12/2026), au public le jour meme. Six par jeu : Sprinter, Hurdlers, Jumper.
//
// L'auteur : « tu gardes la meme musique, mais tu la travailles ». Memes notes, meme tempo, meme volume que `race0` a
// `race3`, `h_race0-3` et `s_race0-3` (sprinter-app.js), un son plus riche qui grandit avec le stade : tools/musique/etapes.mjs les fabrique,
// etapes-jeu.mjs les range ici.
//
// `raceTrack` decide toujours du rang ; ce module dit seulement avec quel enregistrement le jouer (`nom`, appele par
// Audio_.duJeu). Un niveau qui porte son morceau (les defis, la Legende : `lvl.musique`) garde aussi son repli.
//
// JUMPER A SES MAINS (l'auteur, 24/12 : « avec les mains »). Le public frappe en rythme dans ces enregistrements, pas
// dans la synthese : la boucle de `claps` n'est pas dans `fabriquerHaies`.
//
// SON ABSENCE NE CASSE RIEN. Le fichier se demande a l'entree en course ; d'ici la, la synthese joue. Quand il arrive,
// il prend sa place AU MEME ENDROIT DE LA MUSIQUE (`relais`) : ce sont les memes notes, rien ne s'arrete.
//
// UN SEUL STADE EN MEMOIRE (une douzaine de Mo decodes), rendu au retour a l'accueil.

import table from './musique-stades.json';
import { SprinterApp } from './engine';

const FICHIERS: (() => Promise<{ default: string }>)[] = [
  () => import('@/assets/stades/1-scolaire.mp3?url'),
  () => import('@/assets/stades/2-regional.mp3?url'),
  () => import('@/assets/stades/3-national.mp3?url'),
  () => import('@/assets/stades/4-monde.mp3?url'),
  () => import('@/assets/stades/5-0games.mp3?url'),
  () => import('@/assets/stades/6-zeze.mp3?url'),
  () => import('@/assets/stades/h1-scolaire.mp3?url'),
  () => import('@/assets/stades/h2-regional.mp3?url'),
  () => import('@/assets/stades/h3-national.mp3?url'),
  () => import('@/assets/stades/h4-monde.mp3?url'),
  () => import('@/assets/stades/h5-0games.mp3?url'),
  () => import('@/assets/stades/h6-zeze.mp3?url'),
  () => import('@/assets/stades/j1-scolaire.mp3?url'),
  () => import('@/assets/stades/j2-regional.mp3?url'),
  () => import('@/assets/stades/j3-national.mp3?url'),
  () => import('@/assets/stades/j4-monde.mp3?url'),
  () => import('@/assets/stades/j5-0games.mp3?url'),
  () => import('@/assets/stades/j6-zeze.mp3?url'),
];
/** Ou commence chaque jeu dans la table, selon le prefixe de ses morceaux. */
const DU_JEU: Record<string, number> = { '': 0, h_: 6, s_: 12 };
/** Hors des six etapes, le rang suffit : `race0` y prend la version la plus ample, celle du national. */
const DU_RANG: Record<string, number> = { race0: 2, race1: 3, race2: 4, race3: 5 };
/** Le croisement des deux sons d'un relais. */
const FONDU = 0.03;
/** Une demande sans reponse est perdue ; on ne redemande un fichier refuse qu'apres un moment. */
const LIMITE = 30000, REPIT = 30000;

const audio = (): any => (SprinterApp as any).Audio_;
const nomDe = (i: number) => 'stade_' + (i + 1);
const indice = (nom: string | null) => (nom && nom.startsWith('stade_') ? Number(nom.slice(6)) - 1 : -1);
/** Les notes que joue un morceau : son rang, quel que soit l'enregistrement. */
const notes = (nom: string | null) => table[indice(nom)]?.musique ?? nom;

let charge = -1;                   // l'indice du stade en memoire
let demande: { i: number; arret: AbortController } | null = null;
const refus = new Map<number, number>();

function rendre() {
  demande?.arret.abort();
  demande = null;
  if (charge < 0) return;
  delete audio().buf[nomDe(charge)];
  charge = -1;
}

async function charger(i: number) {
  demande?.arret.abort();
  const moi = demande = { i, arret: new AbortController() };
  const limite = setTimeout(() => moi.arret.abort(), LIMITE);
  try {
    const A = audio();
    const reponse = await fetch((await FICHIERS[i]()).default, { signal: moi.arret.signal });
    if (!reponse.ok) throw new Error('reponse ' + reponse.status);
    const octets = await reponse.arrayBuffer();
    const b: AudioBuffer = await new Promise((ok, ko) => A.ctx.decodeAudioData(octets, ok, ko));
    if (demande !== moi) return;     // on est deja ailleurs
    if (charge >= 0) delete A.buf[nomDe(charge)];
    const { marge, duree } = table[i];
    (A.boucles ||= {})[nomDe(i)] = [marge, marge + duree];
    A.buf[nomDe(i)] = b;
    charge = i;
  } catch {
    if (demande === moi) refus.set(i, performance.now());
  } finally {
    clearTimeout(limite);
    if (demande === moi) demande = null;
  }
}

/** L'enregistrement a jouer pour ce rang, a ce niveau ; le rang lui-meme tant qu'il n'y en a pas. */
function nom(rang: string, niveau: number): string {
  const [, jeu, palier] = /^([hs]_)?(race\d)$/.exec(rang) ?? [];
  if (!(palier in DU_RANG)) return rang;
  const base = DU_JEU[jeu ?? ''];
  const lvl = (SprinterApp as any).LEVELS?.[niveau];
  if (lvl?.musique) return rang;
  const i = base + (lvl && !lvl.horsSerie && niveau < 6 && table[base + niveau].musique === rang ? niveau : DU_RANG[palier]);
  if (charge === i) return nomDe(i);
  if (demande?.i !== i && performance.now() - (refus.get(i) ?? -REPIT) >= REPIT) void charger(i);
  // le stade d'avant joue les memes notes : il tient jusqu'a l'arrivee du suivant
  return charge >= 0 && table[charge].musique === rang ? nomDe(charge) : rang;
}

/**
 * Passer d'un enregistrement a l'autre de la meme musique : ou entrer dans le nouveau (en secondes dans son fichier),
 * `ecoule` secondes apres le debut de celui qui joue. Nul si ce ne sont pas les memes notes.
 */
function relais(de: string | null, vers: string, ecoule: number): { a: number; fondu: number } | null {
  if (!de || de === vers || notes(de) !== notes(vers) || (indice(de) < 0 && indice(vers) < 0)) return null;
  const t = table[indice(vers)];
  return { a: t ? t.marge + ecoule % t.duree : ecoule % audio().buf[vers].duration, fondu: FONDU };
}

/** Ou commence un morceau dans son fichier : apres sa marge. */
const debut = (n: string) => table[indice(n)]?.marge ?? 0;

/** Pour les essais (tools/musique-stades-test.mjs). */
const etat = () => ({ charge, demande: demande?.i ?? null, refus: [...refus.keys()] });

export function brancherLesStades() {
  audio().stades = { nom, relais, debut, rendre, etat };
}
