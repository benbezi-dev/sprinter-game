// LE TIRAGE DES LIEUX — une fois par carriere Legende.
//
// Le regional se court a Kyoto, Kingston ou Izmir ; le national en Espagne,
// au Maroc ou au Nigeria ; le mondial a Paris, New York ou Londres. Le de
// roule au DEBUT de la carriere, pas a l'entree de l'etape : la carte doit
// pouvoir annoncer ou l'on va avant d'y aller, et une etape recommencee garde
// son lieu — sinon perdre a Barcelone enverrait courir a Abuja, et l'echec se
// lirait comme un voyage.
//
// `alea` est injectable pour le harnais ; le jeu passe Math.random.

import { ETAPES, BOSS_HUMAINS, PLACES_REUNIS, type Lieu } from './etapes';

/** L'indice du lieu tire, etape par etape (0 quand l'etape n'a qu'un lieu). */
export type Tirage = number[];

export function tirer(alea: () => number = Math.random): Tirage {
  return ETAPES.map(e => (e.lieux.length > 1 ? Math.min(e.lieux.length - 1, Math.floor(alea() * e.lieux.length)) : 0));
}

export function lieuDe(tirage: Tirage, rang: number): Lieu {
  const e = ETAPES[Math.max(0, Math.min(ETAPES.length - 1, rang))];
  return e.lieux[Math.max(0, Math.min(e.lieux.length - 1, tirage[rang] | 0))];
}

/**
 * LES SEPT DE DION, sur les dix boss humains, du plus rapide au moins rapide. Au contraire des lieux, ce tirage-la se
 * refait avant CHAQUE depart (legende.ts, preparerLesSept) : le pierre-feuille-ciseaux dit qui ne court pas.
 *
 * L'ORDRE EST CELUI DE LA CARRIERE : un boss du mondial y court devant un boss du regional ; entre deux boss de la meme
 * etape, le de decide. Leurs chronos vont a la PLACE, pas au nom (stades.ts, REUNIS) : quel que soit le tirage, la course
 * est aussi dure.
 */
export function tirerLesSept(alea: () => number = Math.random): Lieu[] {
  const rangDe = (l: Lieu) => ETAPES.findIndex(e => e.lieux.includes(l));
  return BOSS_HUMAINS
    .map(l => ({ l, de: alea() })).sort((a, b) => a.de - b.de).slice(0, PLACES_REUNIS)
    .sort((a, b) => rangDe(b.l) - rangDe(a.l) || a.de - b.de).map(x => x.l);
}
