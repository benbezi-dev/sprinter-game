// LE VESTIAIRE — les skins gagnes, et celui qu'on porte.
//
// Un skin se GAGNE, il ne s'achete pas : on bat l'athlete a qui il appartient
// (game/vedettes.ts), et son corps, sa tenue et ses signes — bandeau, poignet,
// barbe — deviennent ceux du coureur du joueur.
//
// CHAQUE SKIN SE PORTE LA OU IL S'EST GAGNE. C'est une demande, pas une limite
// du moteur : le skin d'un hurdleur se gagne a Hurdlers et se court a
// Hurdlers ; celui d'un sprinteur se gagne au sprint et se court sur le plat
// (`surHaies`). Ailleurs, le joueur garde son maillot or. La regle tient en un
// seul endroit — `habillerLeJoueur`, appele par game/jeux.ts a chaque course
// construite.
//
// IL NE CHANGE QUE LE DESSIN. La foulee du joueur reste mesuree sur son gabarit
// (Runner.strideLength, sprinter-core.js) : un skin plus grand ne court pas
// avec moins d'appuis, et le rythme des haies ne depend pas de la tenue.
//
// AUCUN RESEAU. Ce que le joueur a gagne vit sur son appareil, comme son
// carnet d'Halloween. Les autres joueurs, en duel ou en direct, le voient avec
// l'apparence que leur jeu lui donne.

import { visageActif } from './visage/etat';
import { useSyncExternalStore } from 'react';
import { SprinterApp, SprinterCore } from './engine';
import { HAIES } from './haies.js';
import { RENDU_3D } from './canal';
import { athletePro, buildDe } from './athlete/athletes-pro';

/** L'epreuve se court-elle avec des haies ? (la meme question que game/jeux.ts,
 *  posee ici sans l'importer : jeux.ts importe ce module-ci.) */
const avecHaies = (cle: unknown) =>
  typeof cle === 'string' && Object.prototype.hasOwnProperty.call(HAIES, cle);

/**
 * Les skins qu'on peut gagner : clef -> nom du coureur dans VEDETTES
 * (sprinter-core.js), et ou il se porte — sur les haies, ou sur le plat.
 */
export const SKINS: Record<string, { coureur: string; surHaies: boolean }> = {
  manga: { coureur: 'Aurel MANGA', surHaies: true },
  // Le skin premium de l'evenement special du sprint : son corps, sa foulee,
  // son rituel dans les blocs et son clap (VEDETTES, sprinter-core.js).
  meba: { coureur: 'Méba-Mickael ZÉZÉ', surHaies: false },
};

/**
 * LES MAILLOTS DE CLUB (29/10, « cree le maillot du club de Val-de-Reuil dans le jeu, ajoute-le dans le vestiaire,
 * que pour la version 3D ») : une tenue sur le corps du joueur, pas un athlete. Offerts — rien a gagner —, portes sur
 * toutes les courses, et seulement en 3D (le dessin en est fait par course-3d.ts, `kit`) : en 2D, le maillot or.
 * Le Val-de-Reuil Athletique Club : haut blanc au logo du club, bande verte, bas bleu roi, sans les sponsors.
 */
export const MAILLOTS: Record<string, { kit: string; jersey: number[]; shorts: number[] }> = {
  vrac: { kit: 'vrac', jersey: [28, 64, 196], shorts: [22, 22, 26] },
};
const porteAutorise = (cle: unknown, gagnes: string[]) =>
  typeof cle === 'string' && (gagnes.includes(cle) || (RENDU_3D && !!MAILLOTS[cle]));

/**
 * L'AVATAR (08/11, « ajoute le fait de creer son avatar ») : le corps du coureur du joueur — fille ou garcon, peau,
 * coiffure, couleur des cheveux. Le maillot reste le sien (or, ou le club) ; un skin gagne le remplace en entier.
 * Pas la taille : la foulee du joueur se compte sur PLAYER_LOOK.h (Runner.strideLength), la changer changerait le jeu.
 */
export type Avatar = { corps: 'm' | 'f'; peau: string; coiffure: string; cheveux: string };
export const PEAUX = ['ebene', 'cacao', 'acajou', 'noisette', 'bronze', 'ambre', 'miel', 'olive', 'sable', 'clair', 'porcelaine'];
/** Les coiffures que le moteur sait dessiner (HAIRS, sprinter-core.js). */
export const COIFFURES = ['crop', 'fade', 'shaved', 'bun', 'ponytail', 'braids', 'flattop'];
/** HAIR_COLS de sprinter-core.js, qui ne l'exporte pas. */
export const CHEVEUX: Record<string, number[]> = {
  noir: [28, 22, 22], brun: [56, 36, 24], chatain: [92, 62, 36],
  blond: [188, 154, 88], roux: [148, 74, 38], gris: [176, 176, 182],
};
const avatarValide = (a: any): a is Avatar => !!a && typeof a === 'object'
  && (a.corps === 'm' || a.corps === 'f') && PEAUX.includes(a.peau)
  && COIFFURES.includes(a.coiffure) && Object.prototype.hasOwnProperty.call(CHEVEUX, a.cheveux);

type Etat = {
  /** Les clefs des skins gagnes. */
  gagnes: string[];
  /** Le skin porte, ou null : le maillot du joueur. */
  porte: string | null;
  /** Le corps choisi, ou null : celui d'origine. */
  avatar: Avatar | null;
  /** L'athlete pro dans la peau duquel on court (son identifiant, athletes-pro.ts), ou null : l'avatar. En 3D. */
  pro: string | null;
};
// (4/12, l'auteur : « Choix + rivaux pro » ; seul un athlete qui a son corps pour le jeu se choisit)
const proValide = (id: unknown): id is string => typeof id === 'string' && !!athletePro(id)?.corps;

const CLE = 'sprinter_vestiaire';
const VIDE: Etat = { gagnes: [], porte: null, avatar: null, pro: null };

function lire(): Etat {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!brut || typeof brut !== 'object') return VIDE;
    const gagnes = Array.isArray(brut.gagnes)
      ? brut.gagnes.filter((c: unknown) => typeof c === 'string' && SKINS[c as string])
      : [];
    // On ne porte que ce qu'on a gagne : une valeur recopiee a la main dans le
    // stockage ne suffit pas a enfiler un skin.
    // Le maillot 3D reste memorise pendant les courses en 2D.
    const porte = typeof brut.porte === 'string' && (gagnes.includes(brut.porte) || Object.prototype.hasOwnProperty.call(MAILLOTS, brut.porte))
      ? brut.porte : null;
    return { gagnes, porte, avatar: avatarValide(brut.avatar) ? brut.avatar : null, pro: proValide(brut.pro) ? brut.pro : null };
  } catch {
    return VIDE;
  }
}

// LU A LA PREMIERE QUESTION, PAS AU CHARGEMENT. Un appel au niveau du module
// est un effet de bord que le bundler ne sait pas retirer : l'evenement ferme
// (canal.ts, DEFI_VEDETTE_OUVERT), ce fichier serait reste dans le paquet
// public pour la seule lecture du stockage.
let lu: Etat | null = null;
const etatCourant = (): Etat => lu || (lu = poserLAvatar(lire()));

// PLAYER_LOOK est change SUR PLACE, pas remplace : l'accueil, la photo-finish, le rejeu du championnat et le
// maillot du club le lisent tous directement (sprinter-core.js et ailleurs), et tous doivent montrer le meme corps.
let origine: any = null;
function poserLAvatar(e: Etat): Etat {
  const L = SprinterCore.PLAYER_LOOK;
  if (!L) return e;
  origine ||= { build: L.build, skin: L.skin, hair: L.hair, hairCol: L.hairCol };
  const a = e.avatar;
  Object.assign(L, a ? { build: a.corps, skin: SprinterCore.SKIN[a.peau], hair: a.coiffure, hairCol: CHEVEUX[a.cheveux] } : origine);
  // L'ATHLETE PRO CHOISI : son corps et sa foulee en 3D (course-3d/corps.ts lit `look.pro`), son genre partout
  const ap = e.pro ? athletePro(e.pro) : undefined;
  if (ap) { L.pro = ap.id; L.build = buildDe(ap); } else delete L.pro;
  // SON VISAGE (game/visage) : un numero seulement, la photo reste sur l'appareil
  const v = visageActif();
  if (v) L.visage = v; else delete L.visage;
  return e;
}

/** Le corps du joueur pose avant la premiere course (game/jeux.ts), meme si le vestiaire n'a jamais ete ouvert. */
export function avatarPose(): Avatar | null { return etatCourant().avatar; }
const abonnes = new Set<() => void>();

function ecrire(e: Etat) {
  lu = poserLAvatar(e);
  try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* stockage ferme */ }
  // Le coureur a l'ecran change tout de suite : l'accueil de Hurdlers montre
  // sa course, et c'est la qu'on veut voir le skin arriver.
  const G = SprinterApp.G;
  if (G && G.race) habillerLeJoueur(G.race.key);
  for (const f of abonnes) f();
}

/** Le stockage a change sous nos pieds (profil restaure, game/profil.ts) : relire. */
export function relireVestiaire() { ecrire(lire()); }

/** Le visage du joueur vient d'etre pose ou retire (game/visage/etat.ts) : son coureur suit. */
export function reposerLeVisage() { ecrire({ ...etatCourant() }); }

export function skinGagne(cle: string): boolean { return etatCourant().gagnes.includes(cle); }
export function skinPorte(): string | null { return etatCourant().porte; }

/** Gagner un skin. Rend vrai s'il vient d'etre gagne, faux s'il l'etait deja. */
export function gagnerSkin(cle: string): boolean {
  const etat = etatCourant();
  if (!SKINS[cle] || etat.gagnes.includes(cle)) return false;
  ecrire({ ...etat, gagnes: [...etat.gagnes, cle] });
  return true;
}

/** Porter un skin gagne, ou `null` pour reprendre son maillot. */
export function porterSkin(cle: string | null) {
  const etat = etatCourant();
  if (cle !== null && !porteAutorise(cle, etat.gagnes)) return;
  ecrire({ ...etat, porte: cle });
}

/** Choisir son avatar, ou `null` pour reprendre le corps d'origine. */
export function choisirAvatar(a: Avatar | null) {
  if (a !== null && !avatarValide(a)) return;
  ecrire({ ...etatCourant(), avatar: a });
}

/** Courir dans la peau d'un athlete pro (son identifiant), ou null : reprendre son avatar. */
export function choisirPro(id: string | null) {
  if (id !== null && !proValide(id)) return;
  ecrire({ ...etatCourant(), pro: id });
}

/** L'apparence d'un skin : celle de l'athlete a qui on l'a gagne. */
export function lookDuSkin(cle: string): any | null {
  const s = SKINS[cle];
  return s ? SprinterCore.VEDETTES[s.coureur] || null : null;
}

/**
 * Habiller le coureur du joueur pour la course qu'on vient de construire.
 *
 * Le skin porte sur les courses qui sont les siennes — les haies pour un
 * hurdleur, le plat pour un sprinteur —, le maillot partout ailleurs. Et pas
 * sur le stade d'un defi : on ne court pas contre Aurel Manga dans la peau
 * d'Aurel Manga — il y aurait deux fois le meme homme dans deux couloirs
 * voisins, et le joueur ne saurait plus lequel il est.
 */
export function habillerLeJoueur(epreuve: unknown) {
  const G = SprinterApp.G;
  if (!G || !G.player) return;
  const lvl = SprinterApp.LEVELS && SprinterApp.LEVELS[G.levelIdx];
  const porte = etatCourant().porte;
  // un maillot de club : sur toutes les courses, le corps du joueur (en 3D seulement : voir MAILLOTS)
  const club = porte && RENDU_3D ? MAILLOTS[porte] : null;
  if (club) {
    G.player.look = (G.reglagesJoueur && G.reglagesJoueur.look) || { ...SprinterCore.PLAYER_LOOK, ...club };
    return;
  }
  const s = porte ? SKINS[porte] : null;
  const chezLui = !!s && typeof epreuve === 'string' && avecHaies(epreuve) === s.surHaies;
  const look = chezLui && !(lvl && lvl.evenement) ? lookDuSkin(porte as string) : null;
  // L'athlete de la carriere court avec le corps qu'on lui a choisi (game/athlete/).
  G.player.look = (G.reglagesJoueur && G.reglagesJoueur.look) || look || SprinterCore.PLAYER_LOOK;
}

export function useVestiaire(): Etat {
  return useSyncExternalStore(
    (l) => { abonnes.add(l); return () => { abonnes.delete(l); }; },
    etatCourant,
    etatCourant,
  );
}
