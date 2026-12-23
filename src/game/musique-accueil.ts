// LA MUSIQUE DES QUATRE ACCUEILS (23/12/2026, demande de l'auteur) — canal de test.
//
// Sprinter, Hurdlers, Jumper et Thrower ont chacun leur morceau enregistre, sur
// le meme air : une boucle d'une minute environ, sans paroles. Ils prennent la
// place des boucles synthetisees `menu`, `h_menu` et `s_menu` (sprinter-app.js).
//
// LES ANCIENNES NE SONT PAS EFFACEES (l'auteur : « tu les gardes bien au
// chaud »). Leur synthese reste ou elle etait : le jeu public la joue toujours,
// et ici elle prend le relais si le fichier ne vient pas.
//
// UN SEUL MORCEAU EN MEMOIRE. Une minute decodee pese une vingtaine de Mo : on
// ne garde que celui de l'accueil ou l'on est, et `Audio_` le rend des qu'une
// course ou un silence prend la suite (oublierLesAccueils). Le retour le
// redemande au cache du navigateur.
//
// La boucle porte un quart de seconde d'elle-meme avant et apres : le silence
// qu'un MP3 ajoute en tete ne tombe jamais dans la couture.

import table from './musique-accueil.json';
import { SprinterApp } from './engine';
import { mondeCourant, type Monde } from './mondes';

const FICHIERS: Record<Monde, () => Promise<{ default: string }>> = {
  sprinter: () => import('@/assets/accueil/sprinter.mp3?url'),
  hurdlers: () => import('@/assets/accueil/hurdlers.mp3?url'),
  jumper: () => import('@/assets/accueil/jumper.mp3?url'),
  thrower: () => import('@/assets/accueil/thrower.mp3?url'),
};

/** Le nom du morceau dans `Audio_.buf`. sprinter-app.js reconnait ce prefixe. */
const nomDe = (m: Monde) => 'accueil_' + m;
/** Au-dela, l'ancienne musique joue en attendant le fichier. */
const PATIENCE = 4000;

const refuses = new Set<Monde>();
let enCours: Monde | null = null;
let attendu: { monde: Monde; depuis: number } | null = null;
let dernierAppel = 0;

/** L'accueil ou l'on est. Thrower n'est pas un jeu du moteur : seul son monde le dit. */
function lequel(): Monde {
  return mondeCourant() === 'thrower' ? 'thrower' : (SprinterApp as any).G.jeu;
}

async function charger(A: any, m: Monde) {
  enCours = m;
  try {
    const reponse = await fetch((await FICHIERS[m]()).default);
    if (!reponse.ok) throw new Error('reponse ' + reponse.status);
    const octets = await reponse.arrayBuffer();
    const b: AudioBuffer = await new Promise((ok, ko) => A.ctx.decodeAudioData(octets, ok, ko));
    // On a pu partir en course, ou changer d'accueil, pendant le chargement.
    if (lequel() !== m || performance.now() - dernierAppel > 1000) return;
    A.oublierLesAccueils();
    const { marge, duree } = table[m];
    A.boucles[nomDe(m)] = [marge, marge + duree];
    A.buf[nomDe(m)] = b;
  } catch {
    refuses.add(m);
  } finally {
    enCours = null;
  }
}

/**
 * Ce que l'accueil doit jouer : le nom du morceau, `null` tant qu'il arrive (on
 * tient ce qui joue), `undefined` pour l'ancienne musique. Appele a chaque image.
 */
function accueil(): string | null | undefined {
  const A = (SprinterApp as any).Audio_;
  const m = lequel();
  const t = performance.now();
  dernierAppel = t;
  if (A.buf[nomDe(m)]) { attendu = null; return nomDe(m); }
  if (refuses.has(m)) return undefined;
  if (attendu?.monde !== m) attendu = { monde: m, depuis: t };
  if (!enCours) void charger(A, m);
  return t - attendu.depuis > PATIENCE ? undefined : null;
}

export function brancherLesAccueils() {
  (SprinterApp as any).Audio_.accueil = accueil;
}
