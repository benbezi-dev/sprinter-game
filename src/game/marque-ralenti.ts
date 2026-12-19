// LA MENTION « RALENTI », A L'ECRAN ET DANS LE FILM (l'auteur, 19/12).
//
// La video du ralenti part en story ou en reel, chez des gens qui n'ont pas vu
// la course. Rien a l'image ne leur disait que le temps etait etire : ils
// voyaient un 60 m qui durait vingt secondes. Une retransmission le dit, en
// haut de l'ecran, tant que le ralenti dure.
//
// UNE SEULE SOURCE POUR L'ECRAN ET POUR LE FILM, comme l'en-tete de la
// retransmission (voir `bandeau-rejeu.ts`) : le HUD du jeu est du DOM React,
// celui du film est repeint au pinceau (`hud-film.ts`), et les deux lisent ce
// module. Il lit `G` et le tempo du monde, et n'importe pas `champ-rejeu` :
// celui-ci importe `film-course`, qui importe `hud-film`, qui importe ce
// fichier — le cycle se refermerait.

import { SprinterApp } from './engine';
import { tempoDuMonde } from './tempo';

/** Le facteur du ralenti : quatre fois moins vite. Lu aussi par `champ-rejeu`. */
export const FACTEUR_RALENTI = 0.25;

/**
 * La presence de la mention, de 0 (absente) a 1 (pleine).
 *
 * Elle suit le tempo du monde : le ralenti s'installe et se leve en rampe
 * (voir `facteurDuRalenti`), la mention apparait et s'efface avec lui. Hors
 * d'un ralenti de rejeu — un tutoriel ralentit aussi le monde — elle ne se
 * montre jamais.
 */
export function presenceDuRalenti(): number {
  const G: any = SprinterApp?.G;
  if (!G || !G.rejeu || !G.ralentiRejeu || G.state !== 'race') return 0;
  const t = tempoDuMonde();
  return Math.max(0, Math.min(1, (1 - t) / (1 - FACTEUR_RALENTI)));
}

/** Le mot, dans la langue du joueur. */
export function motDuRalenti(): string {
  try { return SprinterApp.N.getLang() === 'en' ? 'SLOW MOTION' : 'RALENTI'; } catch { return 'RALENTI'; }
}
