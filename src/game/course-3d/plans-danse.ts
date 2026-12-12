// LES PLANS DE CAMERA D'UNE DANSE (12/12, l'auteur sur Hit ts : « la fille est d'abord au milieu de l'ecran, ensuite
// devant, et enfin loin ; notre personnage reste toujours sur le meme point » puis « il doit occuper la meme place a
// l'ecran que la fille sur chaque plan »). La video d'une danse a ses coupes : la camera du jeu fait les memes, aux
// memes instants. `t` : debut du plan (s de danse) ; `dist`, `haut`, `x` : recul, hauteur de l'objectif et place du
// danseur a droite du centre, en tailles du danseur (1 = sa taille debout) ; `champ` : le champ vertical (degres).
// Valeurs mesurees sur la video (tools/assets/danse-video) : tete, epaules, hanches et pieds aux memes hauteurs d'ecran.
export type PlanDanse = { t: number; dist: number; haut: number; x: number; champ: number; pente: number };
export const PLANS_DANSES: Record<string, PlanDanse[]> = {
  Hit_ts: [
    { t: 0, dist: 1.658, haut: 0.678, x: -0.071, champ: 42.5, pente: 0.0109 },
    { t: 113 / 30, dist: 0.814, haut: 0.682, x: 0.052, champ: 42.5, pente: 0.0025 },
    { t: 223 / 30, dist: 3.07, haut: 0.677, x: 0.003, champ: 42.5, pente: 0.0095 },
  ],
};
/** Les danses recalees sur leur video : doigts et balancement du bassin viennent du clip. */
const RECALEES = new Set(['Hit_ts']);
export const reglagesDuClip = (nom: string) => RECALEES.has(nom) ? { doigts: true as const, lateral: true } : null;
/** Le plan en cours (son rang aussi : un changement de rang est une coupe), ou null si la danse n'en a pas. */
export function planDeDanse(nom: string, t: number): (PlanDanse & { rang: number }) | null {
  const l = ((window as any).__plansDanse?.[nom] as PlanDanse[] | undefined) || PLANS_DANSES[nom];   // (essai a la console)
  if (!l) return null;
  let i = l.length - 1; while (i > 0 && l[i].t > t + 1e-4) i--;
  return { ...l[i], rang: i };
}
/** Un ecran plus etroit que la video (9/16) garde le danseur a la meme fraction de la largeur. */
export const etroitesse = (aspect: number) => Math.min(1, aspect / (9 / 16));
