/**
 * LA QUALITE CHOISIE PAR LE JOUEUR (l'auteur, 22/12/2026 : baisser ou monter la
 * qualite si la batterie fond ou si le telephone ne suit pas).
 *
 *   auto      le jeu juge seul, a la cadence mesuree (comme avant) ;
 *   economie  palier 0 de la course 3D (sans ombres), 2D a 1,5 pixel par point au plus,
 *             accueil a 30 images/s. La course reste a 60 : le rythme se joue au doigt ;
 *   haute     le plus haut palier que la puce permet, sans redescendre. Au telephone la
 *             definition peut encore ceder jusqu'a 1,5 pixel par point (echelle-adaptative.ts).
 *
 * Garde sur l'appareil, pas dans le profil : c'est le telephone qui peine, pas le joueur.
 */
export type Qualite = 'economie' | 'auto' | 'haute';
export const QUALITES: Qualite[] = ['economie', 'auto', 'haute'];

const CLE = 'sprinter.qualite';
let choix: Qualite = (() => {
  try {
    const v = localStorage.getItem(CLE) as Qualite;
    return QUALITES.includes(v) ? v : 'auto';
  } catch { return 'auto'; }
})();
const abonnes = new Set<() => void>();

export const qualiteDuJoueur = (): Qualite => choix;
export function suivreQualite(f: () => void) {
  abonnes.add(f);
  return () => { abonnes.delete(f); };
}
export function choisirQualite(q: Qualite) {
  if (q === choix) return;
  choix = q;
  try { localStorage.setItem(CLE, q); } catch { /* vaut pour la visite */ }
  for (const f of abonnes) f();
}
