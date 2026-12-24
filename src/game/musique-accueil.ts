// LA MUSIQUE DES QUATRE ACCUEILS (23/12/2026, demande de l'auteur) — canal de test.
//
// Sprinter, Hurdlers, Jumper et Thrower ont chacun leur morceau enregistre, sur
// le meme air : une boucle d'une minute environ, sans paroles. Ils prennent la
// place des boucles synthetisees `menu`, `h_menu` et `s_menu` (sprinter-app.js).
//
// D'UN JEU A L'AUTRE, L'AIR NE S'ARRETE PAS (24/12). Le morceau suivant entre au
// prochain temps, a la meme note que celui qui joue, et prend sa place en quatre
// temps (fondu-musical.ts). Tant qu'il n'est pas decode, l'autre continue.
//
// LES ANCIENNES NE SONT PAS EFFACEES (l'auteur : « tu les gardes bien au
// chaud »). Leur synthese reste ou elle etait : le jeu public la joue toujours,
// et ici elle prend le relais si le fichier ne vient pas.
//
// UN SEUL MORCEAU EN MEMOIRE, deux le temps d'un passage. Une minute decodee
// pese une vingtaine de Mo ; tout est rendu des qu'une course ou un silence
// prend la suite (`taire`). Le retour le redemande au cache du navigateur.
//
// La boucle porte un quart de seconde d'elle-meme avant et apres : le silence
// qu'un MP3 ajoute en tete ne tombe jamais dans la couture.

import table from './musique-accueil.json';
import { SprinterApp } from './engine';
import { mondeCourant, type Monde } from './mondes';
import { fonduMusical, MARGE_EXTRAIT, type Extrait } from './fondu-musical';

const FICHIERS: Record<Monde, () => Promise<{ default: string }>> = {
  sprinter: () => import('@/assets/accueil/sprinter.mp3?url'),
  hurdlers: () => import('@/assets/accueil/hurdlers.mp3?url'),
  jumper: () => import('@/assets/accueil/jumper.mp3?url'),
  thrower: () => import('@/assets/accueil/thrower.mp3?url'),
};

/** Sans rien a tenir, au-dela, l'ancienne musique joue en attendant le fichier. */
const PATIENCE = 4000;
/** Une demande sans reponse au bout de ce temps est perdue : l'ancienne musique du jeu prend la place. */
const LIMITE = 30000;
/** La longueur d'un passage : une mesure. */
const TEMPS_DU_PASSAGE = 4;
/** L'air fait huit mesures ; chaque boucle le contient trois fois, ou un pont a sa place (`air` dans la table). */
const TEMPS_DE_L_AIR = 32;
/**
 * Les accueils jouent 5 dB sous le niveau des fichiers (demande de l'auteur, 24/12 : « un peu plus discrete ») : un peu
 * sous l'ancienne musique d'accueil de Sprinter, qu'ils depassaient de 3 dB. Les fichiers restent ceux de Suno.
 */
const NIVEAU = 10 ** (-5 / 20);
/** Deux sons identiques se croisent la, au debut et a la fin du passage. */
const COUTURE = 0.005;

type Son = { src: AudioBufferSourceNode; g: GainNode };
/** Le morceau qui joue : a l'instant `t0` du contexte audio, il est a `s0` secondes du debut de sa boucle. */
type Voix = Son & { monde: Monde; tampon: AudioBuffer; t0: number; s0: number };

let voix: Voix | null = null;
/** Le passage en cours : ses sons, quand il commence et quand il finit. */
let passage: { sons: Son[]; debut: number; fin: number } | null = null;
let tampons: Partial<Record<Monde, AudioBuffer>> = {};
/** Le temps qu'on se donne pour calculer un passage avant de le jouer ; double si le telephone n'a pas suivi. */
let avance = 0.12;

const refuses = new Set<Monde>();
let enCours: Monde | null = null;
/** Laisser tomber la demande en cours : on est deja sur un autre jeu. */
let abandonner = () => {};
let attendu: { monde: Monde; depuis: number } | null = null;
let dernierAppel = 0;

const audio = (): any => (SprinterApp as any).Audio_;

/** L'accueil ou l'on est. Thrower n'est pas un jeu du moteur : seul son monde le dit. */
function lequel(): Monde {
  return mondeCourant() === 'thrower' ? 'thrower' : (SprinterApp as any).G.jeu;
}

/* ------------------------------------------------------------ la grille */

/** L'instant du temps `k` d'un morceau, en secondes depuis le debut de la boucle ; `k` peut faire plusieurs tours. */
function instant(m: Monde, k: number): number {
  const { temps, duree } = table[m];
  const tours = Math.floor(k / temps.length);
  return tours * duree + temps[k - tours * temps.length];
}

/** Le premier temps qui tombe a `s` ou apres. */
function prochainTemps(m: Monde, s: number): number {
  const { temps, duree } = table[m];
  const tours = Math.floor(s / duree);
  const i = temps.findIndex(t => t >= s - tours * duree);
  return tours * temps.length + (i < 0 ? temps.length : i);
}

/** Le temps de `m` ou l'on entend la meme note qu'au temps `k` du morceau qui joue, la ou `m` joue l'air. */
function memeEndroit(m: Monde, k: number): number {
  const dansLAir = k % TEMPS_DE_L_AIR;
  const section = Math.floor(k / TEMPS_DE_L_AIR) % 3;
  const air = table[m].air;
  return (air.includes(section) ? section : air[0]) * TEMPS_DE_L_AIR + dansLAir;
}

/** Les temps `k` a `k + n` d'un morceau, d'un seul tenant meme par-dessus la fin de la boucle. */
function extraire(m: Monde, b: AudioBuffer, k: number, n: number): Extrait {
  const sr = b.sampleRate, { marge, duree } = table[m];
  const s = instant(m, k);
  const temps = Array.from({ length: n + 1 }, (_, i) => instant(m, k + i) - s);
  const origine = Math.round(MARGE_EXTRAIT * sr);
  const long = origine * 2 + Math.ceil(temps[n] * sr);
  const debut = Math.round(marge * sr), fin = debut + Math.round(duree * sr);
  const voies = [0, 1].slice(0, b.numberOfChannels).map(v => {
    const son = new Float32Array(long);
    // (la marge de tete contient ce qui precede le premier temps)
    let i = debut + Math.round((s % duree) * sr) - origine;
    for (let fait = 0; fait < long;) {
      const nb = Math.min(long - fait, fin - i);
      b.copyFromChannel(son.subarray(fait, fait + nb), v, i);
      fait += nb; i = debut;
    }
    return son;
  });
  return { voies, origine, temps };
}

/* -------------------------------------------------------------- les sons */

/** Le volume des accueils, entre chaque morceau et le bouton general de la musique. */
let volume: GainNode | null = null;
function bouton(): GainNode {
  const A = audio();
  if (volume?.context === A.ctx) return volume!;
  const v: GainNode = A.ctx.createGain();
  v.gain.value = NIVEAU;
  v.connect(A.gain);
  return volume = v;
}

function poser(b: AudioBuffer): Son {
  const A = audio();
  const src: AudioBufferSourceNode = A.ctx.createBufferSource();
  src.buffer = b;
  const g: GainNode = A.ctx.createGain();
  g.gain.value = 0;
  src.connect(g); g.connect(bouton());
  return { src, g };
}

/**
 * Sur un echantillon entier. Un son parti entre deux est recalcule par le navigateur aussi longtemps qu'il joue, et y
 * perd ses aigus ; l'auteur veut les morceaux « exactement comme sur Suno ».
 */
const caler = (t: number, sr: number) => Math.round(t * sr) / sr;

/** Faire partir la boucle de `m` a l'instant `t`, `s` secondes apres son debut. */
function partir(m: Monde, b: AudioBuffer, t: number, s: number, montee: number): Voix {
  const { marge, duree } = table[m];
  const son = poser(b);
  son.src.loop = true;
  son.src.loopStart = marge;
  son.src.loopEnd = marge + duree;
  son.g.gain.setValueAtTime(0, t);
  son.g.gain.linearRampToValueAtTime(1, t + montee);
  const o = caler(marge + s % duree, b.sampleRate);
  son.src.start(t, o);
  return { ...son, monde: m, tampon: b, t0: t, s0: o - marge };
}

/** Passer du morceau qui joue a celui de `m`, au prochain temps et a la meme note. */
function enchainer(m: Monde, b: AudioBuffer) {
  const ctx: AudioContext = audio().ctx;
  const de = voix!;
  const t = ctx.currentTime, depart = performance.now();
  const k = prochainTemps(de.monde, de.s0 + t + avance - de.t0);
  const debut = caler(de.t0 + instant(de.monde, k) - de.s0, ctx.sampleRate);
  const kb = memeEndroit(m, k);
  const { voies, duree } = fonduMusical(
    extraire(de.monde, de.tampon, k, TEMPS_DU_PASSAGE), extraire(m, b, kb, TEMPS_DU_PASSAGE), b.sampleRate);
  // Calcule trop tard pour ce temps-la : on recommence a l'image suivante, de plus loin.
  // (l'horloge audio de Firefox n'avance pas pendant un calcul : on compte aussi avec l'autre)
  const apres = Math.max(ctx.currentTime, t + (performance.now() - depart) / 1000);
  if (apres > debut - 0.02) { avance = Math.min(2, avance * 2); return; }

  const f = ctx.createBuffer(2, voies[0].length, b.sampleRate);
  voies.forEach((v, i) => f.copyToChannel(v as Float32Array<ArrayBuffer>, i));
  const lien = poser(f);
  const fin = debut + duree;
  de.g.gain.setValueAtTime(1, debut);
  de.g.gain.linearRampToValueAtTime(0, debut + COUTURE);
  de.src.stop(debut + 2 * COUTURE);
  lien.g.gain.setValueAtTime(0, debut);
  lien.g.gain.linearRampToValueAtTime(1, debut + COUTURE);
  lien.g.gain.setValueAtTime(1, fin);
  lien.g.gain.linearRampToValueAtTime(0, fin + COUTURE);
  lien.src.start(debut);
  voix = partir(m, b, fin, instant(m, kb + TEMPS_DU_PASSAGE), COUTURE);
  passage = { sons: [de, lien], debut, fin: fin + 2 * COUTURE };
  tampons = {};   // (`voix` tient le sien)
}

/** Eteindre l'accueil en `duree` secondes et rendre sa memoire. Sans effet s'il ne joue pas. */
function taire(duree: number) {
  tampons = {};
  attendu = null;
  if (!voix) return;
  const t = audio().ctx.currentTime;
  for (const { src, g } of [voix, ...(passage?.sons || [])]) {
    // (le son du passage n'a plus rien a jouer apres sa fin : il s'efface avant, sans quoi il claque)
    const bout = passage && g !== voix.g ? Math.max(t + 0.005, Math.min(t + duree, passage.fin - COUTURE)) : t + duree;
    try {
      const v = g.gain.value;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(v, t);
      g.gain.linearRampToValueAtTime(0, bout);
      src.stop(bout + 0.02);
    } catch { /* deja fini */ }
  }
  voix = null;
  passage = null;
}

/* -------------------------------------------------------- le chargement */

async function charger(m: Monde) {
  const A = audio();
  enCours = m;
  const arret = new AbortController();
  const limite = setTimeout(() => arret.abort(), LIMITE);
  let quitte = false;
  abandonner = () => { quitte = true; arret.abort(); };
  try {
    const reponse = await fetch((await FICHIERS[m]()).default, { signal: arret.signal });
    if (!reponse.ok) throw new Error('reponse ' + reponse.status);
    const octets = await reponse.arrayBuffer();
    const b: AudioBuffer = await new Promise((ok, ko) => A.ctx.decodeAudioData(octets, ok, ko));
    // On a pu partir en course, ou changer d'accueil, pendant le chargement.
    if (lequel() === m && performance.now() - dernierAppel < 1000) tampons[m] = b;
  } catch {
    if (!quitte) refuses.add(m);
  } finally {
    clearTimeout(limite);
    enCours = null;
  }
}

/**
 * Les trois autres fichiers viennent dans le cache du navigateur pendant que
 * celui-ci joue : passer a un autre jeu n'attend plus que le decodage.
 */
let prevenus = false;
async function prevenirLesAutres() {
  if (prevenus || (navigator as any).connection?.saveData) return;
  prevenus = true;
  for (const m of Object.keys(FICHIERS) as Monde[]) {
    try { await (await fetch((await FICHIERS[m]()).default, { priority: 'low' } as RequestInit)).arrayBuffer(); }
    catch { /* il se chargera a la demande */ }
  }
}

/* ------------------------------------------------------------ l'exterieur */

/**
 * L'accueil est a l'ecran : appele a chaque image par `Audio_.music`.
 *   'joue'    l'un des morceaux joue ;
 *   'attend'  le premier arrive, rien ne joue encore ;
 *   'non'     a l'ancienne musique de jouer.
 */
function image(): 'joue' | 'attend' | 'non' {
  const m = lequel();
  const maintenant = performance.now();
  dernierAppel = maintenant;
  if (refuses.has(m)) { taire(0.5); return 'non'; }
  // Un passage commence va au bout, meme si l'on a deja change d'avis.
  if (passage && audio().ctx.currentTime < passage.fin) return 'joue';
  passage = null;
  if (voix?.monde === m) {
    tampons = {};
    if (audio().ctx.currentTime - voix.t0 > 2) void prevenirLesAutres();
    return 'joue';
  }
  const b = tampons[m];
  if (b) {
    if (voix) enchainer(m, b);
    // (l'ancienne musique, si elle jouait en attendant, s'efface pendant ce temps)
    else voix = partir(m, b, audio().ctx.currentTime + 0.02, 0, audio().cur ? 0.5 : 0.06);
    return 'joue';
  }
  if (!enCours) void charger(m);
  else if (enCours !== m) abandonner();
  if (voix) return 'joue';
  if (attendu?.monde !== m) attendu = { monde: m, depuis: maintenant };
  return maintenant - attendu.depuis > PATIENCE ? 'non' : 'attend';
}

/** Ce qui joue, pour les essais (tools/musique-accueil-test.mjs). */
function etat() {
  const t = audio().ctx?.currentTime ?? 0;
  return { monde: voix?.monde ?? null, passage: !!passage && t < passage.fin, enMemoire: Object.keys(tampons), avance,
    debut: passage?.debut, fin: passage?.fin, t0: voix?.t0, s0: voix?.s0, t };
}

export function brancherLesAccueils() {
  audio().accueil = { image, taire, etat };
}
