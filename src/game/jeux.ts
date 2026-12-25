// Sprinter et Hurdlers : deux jeux, une seule enveloppe.
//
// Hurdlers n'a pas d'ecrans a lui. Il reprend ceux de Sprinter tels quels —
// l'accueil, la carriere en six etapes, le one shot, les duels, le TOP 500, le
// direct, les stades, le public, le generique — et n'en change que ce qui fait
// qu'on sait dans quel jeu on est :
//
//   - ses trois epreuves, le 100 m haies, le 110 m haies et le 400 m haies ;
//   - sa couleur, le bleu de son monde a la place du jaune de Sprinter ;
//   - sa musique (sprinter-app.js, MUSIQUES_HAIES) ;
//   - pas de relais : il reste a Sprinter.
//
// Deux copies des ecrans auraient diverge au premier correctif, et c'est
// exactement ce que l'utilisateur ne veut pas : « les memes au niveau du menu
// et des duels ». D'ou un interrupteur, et un seul endroit pour le tenir.
//
// LE MOTEUR NE CONNAIT TOUJOURS PAS LES HAIES. Ce module pose les trois
// epreuves dans sa table des courses, et un crochet qu'il appelle a chaque
// course construite ; les haies s'y arment ou s'y rangent selon l'epreuve.

import { useSyncExternalStore } from 'react';
import { SprinterApp, SprinterCore, rafraichirTout, primeTopNames } from './engine';
import { HAIES } from './haies.js';
import { armerHaies, rangerHaies } from './haies-course.js';
import type { RaceKey } from './leaderboard';
import { allerAu, mondeCourant, type Monde } from './mondes';
import { HAIES_OUVERTES, SAUTS_OUVERTS, VEDETTES_LANCEES, TROIS_D_OUVERTE, lieuParDefaut } from './canal';
import { brancherLesAccueils } from './musique-accueil';
import { brancherLesStades } from './musique-stades';
import { habillerLeJoueur, skinPorte, skinGagne, lookDuSkin, avatarPose } from './vestiaire';
import { VEDETTES, defiPossible, maillageDe } from './vedettes';

export type Jeu = 'sprinter' | 'hurdlers' | 'jumper';

/** Les epreuves de chaque jeu, dans l'ordre ou l'accueil les propose. */
export const EPREUVES_DU_JEU: Record<Jeu, readonly RaceKey[]> = {
  // (epreuvesDuJeu retire la salle tant que la 3D n'est pas ouverte : elle n'existe qu'en 3D)
  sprinter: ['60', '100', '200', '200s', '400', '400s'],
  // (le 60 m haies en salle, femmes puis hommes, comme le 100 m H avant le 110 m H)
  hurdlers: ['100h', '110h', '400h', '60hf', '60h'],
  // Jumper n'a pas de course : ses epreuves sont des concours, que son accueil
  // lance lui-meme (screens/Jumper.tsx).
  jumper: [],
};

/** Toutes les epreuves individuelles, les deux jeux confondus. */
export const TOUTES_LES_EPREUVES: readonly RaceKey[] = [
  ...EPREUVES_DU_JEU.sprinter, ...EPREUVES_DU_JEU.hurdlers,
];

/**
 * Les epreuves qui disent a quel jeu on joue. Le relais (`4x100`) n'en est
 * pas : il vit dans Sprinter, mais sa cle n'a pas a y ramener qui que ce soit.
 */
const EPREUVES_CONNUES: ReadonlySet<string> = new Set([
  '60', '100', '200', '200s', '400', '400s', '100h', '110h', '400h', '60h', '60hf',
]);

/** L'epreuve se court-elle avec des haies ? */
export function estUneCourseDeHaies(cle: unknown): boolean {
  return typeof cle === 'string' && Object.prototype.hasOwnProperty.call(HAIES, cle);
}

/** Le jeu auquel appartient une epreuve. */
export function jeuDe(cle: unknown): Jeu {
  return estUneCourseDeHaies(cle) ? 'hurdlers' : 'sprinter';
}

/**
 * Le nom court d'une epreuve, pour un bouton ou un onglet : « 100 M » ou
 * « 110 M H ». Le H est celui des tableaux d'affichage, et il se lit dans
 * toutes les langues du jeu.
 */
/** Les epreuves de la piste couverte (piste-salle.js) : « 200s » se dit « 200 m ». */
export const EPREUVES_EN_SALLE = ['60', '200s', '400s'] as const;
/** Le 60 m haies en salle (haies.js), femmes et hommes : le meme ordre que dehors, 100 m H puis 110 m H. */
export const HAIES_EN_SALLE = ['60hf', '60h'] as const;
/** Les epreuves des haies en plein air. */
export const HAIES_DEHORS = ['100h', '110h', '400h'] as const;
/** Toutes les epreuves qui se courent au stade couvert, les deux jeux confondus. */
export const TOUTES_EN_SALLE: readonly string[] = [...EPREUVES_EN_SALLE, ...HAIES_EN_SALLE];
const enSalle = (cle: string) => TOUTES_EN_SALLE.includes(cle);
const N_SALLE = () => (SprinterApp as any).N?.t?.('lieu_salle') || 'SALLE';
/** Les epreuves du plein air, pour un stade qui n'est pas la salle. */
export const EPREUVES_DEHORS = ['100', '200', '400'] as const;
/** Les epreuves d'un jeu, d'un cote ou de l'autre de l'interrupteur PLEIN AIR / SALLE. */
export function epreuvesDuLieu(jeu: Jeu, lieu: 'dehors' | 'salle'): readonly RaceKey[] {
  if (jeu === 'hurdlers') return (lieu === 'salle' ? HAIES_EN_SALLE : HAIES_DEHORS) as readonly RaceKey[];
  return (lieu === 'salle' ? EPREUVES_EN_SALLE : EPREUVES_DEHORS) as readonly RaceKey[];
}
/** Le 60 m haies se dit pour qui il se court : ♂ (1,067 m), ♀ (0,838 m). */
const SEXE_60H: Record<string, string> = { '60h': '♂', '60hf': '♀' };
export function nomCourt(cle: string): string {
  if (SEXE_60H[cle]) return `60 M H ${SEXE_60H[cle]}`;
  // (le 200 et le 400 existent aussi dehors : le bouton doit dire lequel)
  if (enSalle(cle)) return cle === '60' ? '60 M' : `${cle.replace('s', '')} M ${N_SALLE()}`;
  return estUneCourseDeHaies(cle) ? `${cle.slice(0, -1)} M H` : `${cle} M`;
}

/**
 * La meme chose au fil d'une phrase : « 100 m », « 110 m H ». Les epreuves
 * d'un enchainement se joignent par « + ».
 */
export function nomEnLigne(cle: string | readonly string[]): string {
  const l = Array.isArray(cle) ? cle : [cle as string];
  // Un concours en direct de Jumper : « saut-longueur », « saut-triple ».
  return l.map(k => k.startsWith('saut-') ? String((SprinterApp as any).N?.t?.('disc_' + k.slice(5)) || k)
    : (SEXE_60H[k] ? `60 m H ${SEXE_60H[k]}` : k === '60' ? '60 m' : enSalle(k) ? `${k.replace('s', '')} m ${N_SALLE().toLowerCase()}` : estUneCourseDeHaies(k) ? `${k.slice(0, -1)} m H` : `${k} m`)).join(' + ');
}

// --- les trois epreuves dans la table du moteur ------------------------------
//
// `RACES[raceKey]` se lit a une quinzaine d'endroits — libelle, record, plateau
// des adversaires. Y poser les haies une fois vaut mieux que d'apprendre a
// chacun de ces endroits qu'il existe une seconde table.
Object.assign(SprinterCore.RACES, HAIES);

const G = SprinterApp.G;
G.jeu = 'sprinter';
// La musique des quatre accueils : pour tout le monde depuis le 25/12/2026 (l'auteur : « ajoute la musique de l'accueil »).
// Refermer : `if (EST_TEST)` ici, et 'assets/accueil/' remis dans HORS_PRODUCTION (vite.config.ts).
brancherLesAccueils();
// Les musiques des stades : pour tout le monde depuis le 24/12/2026 (l'auteur : « passe tout sur main »).
brancherLesStades();

// A chaque course construite : des haies si l'epreuve en a, aucune sinon. Le
// rangement rend au coureur sa foulee de sprinteur ; sans lui, un 100 m couru
// apres un 110 m haies garderait des haies et une foulee de hurdleur.
//
// ET LE JEU SUIT L'EPREUVE. Une course de haies ne part pas que de l'accueil
// de Hurdlers : un lien de defi, un duel, une invitation en direct ou
// l'objectif du jour la lancent aussi, parfois depuis l'accueil de Sprinter.
// Plutot que d'apprendre le jeu a chacun de ces chemins, on le regle ici, la
// ou ils passent tous — sans reconstruire la course qu'on vient de poser.
// LES ATHLETES EN VRAI MAILLAGE (game/vedette-3d.ts) : three.js n'est
// telecharge que si l'un d'eux doit etre dessine. Branche des l'ouverture des
// defis, et pour toujours : les skins gagnes se dessinent avec ce maillage
// (canal.ts, VEDETTES_LANCEES).
//
// ET DEMANDE DES L'ACCUEIL, PAS EN COURSE. Le moteur le demandait a la
// premiere image qui le dessinait : three.js, le contexte WebGL, le fichier
// et ses shaders arrivaient pendant la presentation de la course, qui
// ramait. L'accueil demande donc d'avance ceux que le joueur va voir
// (chargement.ts, avancerLesMaillages) : le skin qu'il porte, et les vedettes
// des defis que sa banniere lui propose et qu'il n'a pas encore battues.
// La fiche d'un defi demande le sien a son ouverture (demanderSonMaillage).
if (VEDETTES_LANCEES) {
  (globalThis as any).SprinterDemanderMaillage = (chemin: string) =>
    import('./vedette-3d').then((m) => m.charger(chemin)).catch(() => null);
  (globalThis as any).SprinterMaillagesAttendus = (): string[] => {
    const chemins: string[] = [];
    const porte = skinPorte();
    const look = porte ? lookDuSkin(porte) : null;
    if (look && look.maillage) chemins.push(look.maillage);
    // les defis de la banniere de cet accueil (BanderoleVedette)
    const jeu = courant === 'hurdlers' ? 'haies' : 'sprint';
    for (const v of Object.values(VEDETTES)) {
      if (!v.jeux.includes(jeu) || !defiPossible(v) || skinGagne(v.skin)) continue;
      const chemin = maillageDe(v);
      if (chemin && !chemins.includes(chemin)) chemins.push(chemin);
    }
    return chemins;
  };
}

G.apresConstruction = (retourSaut = false) => {
  const cle = G.race && G.race.key;
  if (estUneCourseDeHaies(cle)) armerHaies(cle);
  else rangerHaies();
  // LE SKIN GAGNE SE PORTE SUR SES COURSES — les haies pour Aurel Manga, le
  // plat pour Meba-Mickael Zeze (game/vestiaire.ts). Ici, parce que c'est le
  // seul passage de toutes les courses : carriere, one shot, defi, duel, direct.
  // A vie, et pas seulement pendant la semaine du defi (canal.ts).
  avatarPose(); // le corps choisi (vestiaire.ts), sur toutes les courses
  if (VEDETTES_LANCEES) habillerLeJoueur(cle);
  // Après un saut, goHome reconstruit la piste en arrière-plan. Sa clé
  // appartient à Sprinter, mais le joueur reste sur le menu de Jumper.
  if (retourSaut) return;
  if (cle && cle in SprinterCore.RACES && EPREUVES_CONNUES.has(cle)) {
    const jeu = jeuDe(cle);
    if (jeu !== courant) {
      changerDeJeu(jeu, false);
      // Haies fermees, le monde Hurdlers est l'accueil « bientot » : y aller
      // le poserait par-dessus la course qu'un lien vient de lancer.
      if (HAIES_OUVERTES && jeuDuMonde(mondeCourant()) !== jeu) allerAu(jeu);
    }
  }
};

// --- le jeu courant ---------------------------------------------------------

let courant: Jeu = 'sprinter';
const abonnes = new Set<() => void>();

/**
 * La derniere epreuve choisie dans chaque jeu : revenir dans un jeu retrouve
 * la sienne, comme on l'avait laissee.
 */
const derniere: Partial<Record<Jeu, RaceKey>> = { sprinter: '100', hurdlers: '110h' };

export function jeuCourant(): Jeu { return courant; }

/** Les epreuves du jeu courant. */
export function epreuvesDuJeu(jeu: Jeu = courant): readonly RaceKey[] {
  return TROIS_D_OUVERTE ? EPREUVES_DU_JEU[jeu] : EPREUVES_DU_JEU[jeu].filter(k => !enSalle(k));
}

/**
 * Le jeu qu'on joue dans ce monde. Les concours n'en sont pas encore, et
 * Hurdlers ne l'est que la ou ses haies sont ouvertes (canal.ts).
 */
export function jeuDuMonde(m: Monde): Jeu {
  if (m === 'jumper' && SAUTS_OUVERTS) return 'jumper';
  return m === 'hurdlers' && HAIES_OUVERTES ? 'hurdlers' : 'sprinter';
}

/**
 * Passer d'un jeu a l'autre.
 *
 * La couleur passe par le document (index.css, `data-jeu`), l'epreuve et la
 * piste par le moteur, la musique suit d'elle-meme a l'image suivante (voir
 * Audio_.duJeu). La course de l'accueil est reconstruite avec l'epreuve du
 * jeu : COMMENCER part sur des haies sans rien avoir a choisir.
 */
export function changerDeJeu(jeu: Jeu, construire = true) {
  if (jeu === courant) return;
  if (courant !== 'jumper' && G.raceKey && jeuDe(G.raceKey) === courant) derniere[courant] = G.raceKey;
  courant = jeu;
  G.jeu = jeu;
  document.documentElement.dataset.jeu = jeu;
  // JUMPER NE CONSTRUIT RIEN. Son accueil regarde le stade tel que le passage
  // l'a amene sur les sautoirs, et chaque concours arme le sien.
  if (jeu === 'jumper') {
    /* rien a construire */
  // Appele pendant la construction d'une course (voir apresConstruction),
  // la course est deja la : on ne change que ce qui dit le jeu, et l'on retient
  // son epreuve pour le retour a l'accueil.
  } else if (!construire) {
    if (G.raceKey && jeuDe(G.raceKey) === jeu) derniere[jeu] = G.raceKey;
  } else {
    const cle = derniere[jeu] || epreuvesDuLieu(jeu, lieuParDefaut())[0];
    G.raceKey = cle;
    G.race = SprinterCore.RACES[cle];
    SprinterApp.buildLevel(0);
  }
  // Les Jeux mondiaux tirent leur plateau du TOP 500 de l'epreuve : ceux de
  // ce jeu-ci n'ont peut-etre pas encore ete demandes.
  primeTopNames(EPREUVES_DU_JEU[jeu]);
  for (const f of abonnes) f();
  rafraichirTout();
}

export function useJeu(): Jeu {
  return useSyncExternalStore(
    (l) => { abonnes.add(l); return () => { abonnes.delete(l); }; },
    () => courant,
    () => courant,
  );
}
