// LES PLANS DE CAMERA D'UNE DANSE (12/12, l'auteur sur Hit ts : « la fille est d'abord au milieu de l'ecran, ensuite
// devant, et enfin loin ; notre personnage reste toujours sur le meme point » puis « il doit occuper la meme place a
// l'ecran que la fille sur chaque plan »). La video d'une danse a ses coupes : la camera du jeu fait les memes, aux
// memes instants. `t` : debut du plan (s de danse) ; `dist`, `haut`, `x` : recul, hauteur de l'objectif et place du
// danseur a droite du centre, en tailles du danseur (1 = sa taille debout) ; `champ` : le champ vertical (degres).
// Valeurs mesurees sur la video (tools/assets/danse-video) : tete, epaules, hanches et pieds aux memes hauteurs d'ecran.
export type PlanDanse = { t: number; dist: number; haut: number; x: number; champ: number; pente: number; large?: boolean };
export const PLANS_DANSES: Record<string, PlanDanse[]> = {
  Hit_ts: [
    { t: 0, dist: 1.658, haut: 0.678, x: -0.071, champ: 42.5, pente: 0.0109 },
    { t: 113 / 30, dist: 0.814, haut: 0.682, x: 0.052, champ: 42.5, pente: 0.0025 },
    { t: 223 / 30, dist: 3.07, haut: 0.677, x: 0.003, champ: 42.5, pente: 0.0095 },
  ],
};
// LA CAMERA QUI GLISSE (13/12, Cant sleep) : sa video est tournee a la main en un seul plan — l'objectif descend avec elle
// quand elle s'accroupit. Des cles [t, dist, haut, x, pente] (tools/assets/danse-video/caler-glisse.py), reliees sans
// a-coup ; la derniere tient pendant la boucle. `t` est l'instant du CLIP, comme pour les plans.
export const GLISSES_DANSES: Record<string, { champ: number; cles: number[][] }> = {
  Cant_sleep: { champ: 55.5, cles: [
    [0.000, 0.966, 0.761, 0.009, -0.1657], [0.367, 0.976, 0.757, 0.021, -0.1570], [0.733, 0.946, 0.757, 0.038, -0.1493],
    [1.100, 0.934, 0.735, 0.122, -0.1514], [1.467, 0.946, 0.732, 0.033, -0.1286], [1.833, 0.943, 0.721, -0.028, -0.1161],
    [2.200, 0.950, 0.707, -0.021, -0.1254], [2.567, 0.981, 0.713, 0.003, -0.1454], [2.933, 0.855, 0.712, 0.016, -0.2807],
    [3.300, 0.863, 0.705, 0.047, -0.2967], [3.667, 0.935, 0.692, 0.048, -0.2988], [4.033, 1.021, 0.695, 0.025, -0.2840],
    [4.400, 1.061, 0.712, -0.011, -0.2644],
  ] },
};
/** La courbe de Catmull-Rom par les cles : la vitesse est la meme de part et d'autre de chaque cle, nulle aux deux bouts. */
function glisse(c: number[][], t: number): number[] {
  const n = c.length - 1;
  if (t <= c[0][0]) return c[0];
  if (t >= c[n][0]) return c[n];
  let i = 0; while (c[i + 1][0] <= t) i++;
  const a = c[i], b = c[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u;
  const pente = (j: number, k: number) => j === 0 || j === n ? 0 : (c[j + 1][k] - c[j - 1][k]) / (c[j + 1][0] - c[j - 1][0]);
  return a.map((_, k) => k === 0 ? t : (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * h * pente(i, k) + (3 * u2 - 2 * u3) * b[k] + (u3 - u2) * h * pente(i + 1, k));
}
/** Les danses recalees sur leur video : doigts et balancement du bassin viennent du clip. */
const RECALEES = new Set(['Hit_ts', 'Cant_sleep']);
export const reglagesDuClip = (nom: string) => RECALEES.has(nom) ? { doigts: true as const, lateral: true } : null;
/** Le plan a l'instant `t` du clip (son rang aussi : un changement de rang est une coupe), ou null si la danse n'en a pas. */
export function planDeDanse(nom: string, t: number): (PlanDanse & { rang: number }) | null {
  const l = ((window as any).__plansDanse?.[nom] as PlanDanse[] | undefined) || PLANS_DANSES[nom];   // (essai a la console)
  const g = GLISSES_DANSES[nom];
  if (!l && g) { const [, dist, haut, x, pente] = glisse(g.cles, t); return { t, dist, haut, x, pente, champ: g.champ, large: true, rang: 0 }; }
  if (!l) return null;
  let i = l.length - 1; while (i > 0 && l[i].t > t + 1e-4) i--;
  return { ...l[i], rang: i };
}
/** Un ecran plus etroit que la video (9/16) garde le danseur a la meme fraction de la largeur. */
export const etroitesse = (aspect: number) => Math.min(1, aspect / (9 / 16));
/** Le champ vertical sur cet ecran. `large` (Cant sleep : accroupi, les mains touchent les bords de la video) : un telephone
 *  plus etroit que 9/16 ouvre un peu le champ, sinon les doigts sortaient de l'image ; le danseur y est ~11 % plus petit. */
export const champDuPlan = (p: PlanDanse, aspect: number) => !p.large ? p.champ
  : 2 * Math.atan(Math.tan(p.champ * Math.PI / 360) / Math.pow(etroitesse(aspect), 0.6)) * 180 / Math.PI;
