// LE 3, 2, 1 QUI NE TOMBE JAMAIS AU MEME MOMENT (16/12/2026, l'auteur : « accentuer le jeu sur les faux departs pour
// engranger un maximum d'argent avec des pubs » ; « il faut vraiment garder le 3, 2, 1, go, comme il apparait
// actuellement […] mais avec des temps d'attente qui ne sont pas les memes, qui sont au hasard »).
//
// La pub « 2e chance » ne se montre qu'apres un faux depart (Reprises.tsx), et au 3, 2, 1 regulier presque personne
// ne partait avant : le GO tombait toujours une seconde apres le 1. Le decompte garde son allure — meme cercle, memes
// chiffres, memes bips, rien de plus a l'ecran (le cadre orange et l'ecran vert restent au starter du championnat) —
// mais le 1 tient un temps tire au sort a chaque depart (depuis le 23/12, la meme attente qu'au championnat).
//
// Le 3 et le 2 gardent leur seconde. Le cercle du 1 enfle comme avant pendant sa premiere seconde, puis reste plein
// jusqu'au GO : rien a l'ecran ne dit quand il tombe.
import { DECOMPTE_ALEATOIRE } from './canal';
import { TENUE_MIN, TENUE_MAX } from './depart-starter';

/**
 * Le decompte est-il aleatoire pour cette course ? La ou un faux depart elimine et se rachete (falseStartOut,
 * sprinter-app.js) : la carriere apres la toute premiere course, et tout one shot couru seul (defis, Legende,
 * vedettes, epreuves...). Jamais en direct ni en relais (la salle donne la date du coup, la meme pour tous), ni au
 * championnat (le starter), ni au rejeu, ni sur un depart debout (la nuit du molosse).
 */
export function decompteAleatoire(G: any): boolean {
  if (!DECOMPTE_ALEATOIRE || !G || G.champFrance || G.departDebout || G.echauffementChamp) return false;
  if (G.liveOn || G.champDirect || G.rejeu || G.spectateur) return false;
  return G.mode === 'oneshot' || (G.mode === 'campaign' && !G.premiereCourse);
}

/**
 * LA DUREE DU 1, du moment ou il s'affiche jusqu'au GO (s).
 *
 * LA MEME ATTENTE QU'AU CHAMPIONNAT (23/12/2026, l'auteur : « mets les memes temps de depart qu'en championnat, moins
 * longs que ceux actuellement ») : de 0,9 a 2,4 s, comme la tenue de « prets » (TENUE_MIN et TENUE_MAX,
 * depart-starter.ts), toutes les durees aussi probables. Les applis 1.0.38 et 1.0.39 tiraient de 0,5 a 3,5 s, en
 * insistant sur les longues. Deux departs de suite n'ont jamais la meme, a `ecart` pres.
 */
export const DUREE_DU_UN = {
  familles: [{ part: 1, de: TENUE_MIN, a: TENUE_MAX }],
  ecart: 0.4,
} as const;

/** La duree du 1 au depart precedent, pour ne jamais la redonner. */
let precedente: number | null = null;

function auHasard(alea: () => number): number {
  let x = alea();
  for (const f of DUREE_DU_UN.familles) {
    if (x < f.part) return f.de + (f.a - f.de) * (x / f.part);
    x -= f.part;
  }
  const f = DUREE_DU_UN.familles[DUREE_DU_UN.familles.length - 1];
  return f.de + (f.a - f.de) * alea();
}

/** Tire la duree du 1 d'un nouveau depart. */
export function tirerLeUn(alea: () => number = Math.random): number {
  let un = auHasard(alea);
  for (let i = 0; i < 12 && precedente != null && Math.abs(un - precedente) < DUREE_DU_UN.ecart; i++) un = auHasard(alea);
  precedente = un;
  return un;
}

/**
 * LE DECOMPTE D'UNE IMAGE, avec un 1 qui dure `un` secondes. `countT` va de 0 a 3 comme toujours, et 3 reste le GO :
 * tout ce qui lit ce nombre ailleurs (le chiffre, les bips, la pose dans les blocs, la camera) le lit comme avant.
 * Seul le passage de 2 a 3 change : il suit le temps reel pendant la premiere seconde du 1 (le cercle enfle), puis
 * reste juste sous 3 jusqu'a ce que `un` soit ecoule. `dansLeUn` : le temps deja passe sur le 1.
 * Rend le nouveau `countT` et le nouveau `dansLeUn`.
 */
export function avancerLeDecompte(countT: number, dt: number, un: number, dansLeUn: number): { countT: number; dansLeUn: number } {
  const debut = 2;                                   // le 1 s'affiche
  if (countT + dt < debut) return { countT: countT + dt, dansLeUn };
  const dans = dansLeUn + (countT + dt - Math.max(countT, debut));
  return { countT: dans >= un ? 3 : debut + Math.min(dans, 0.999), dansLeUn: dans };
}
