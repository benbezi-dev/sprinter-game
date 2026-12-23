// LES TOILES 3D QUI NE DESSINENT PLUS RENDENT LEUR MEMOIRE (14/12/2026, l'auteur : « sur les telephones de
// moins de 2 Go de RAM, le jeu lag et bug enormement »).
//
// Une toile WebGL garde son tampon d'image a sa derniere taille tant qu'elle existe, meme cachee ou hors de
// la page : couleur, profondeur, et quatre fois les deux avec l'anticrenelage. La course 3D cachee pendant
// les menus, la vedette d'un defi deja passe, le voyage d'une cinematique finie gardaient chacun le leur,
// en plus de la toile qui dessinait. Sur un telephone, cette memoire est celle du systeme.
//
// LA REGLE : apres `delaiMs` sans dessin, `endormir` rend la memoire (la toile ramenee a 1 x 1, les tampons
// intermediaires liberes). Le code qui dessine redonne deja sa taille a la toile avant chaque image : le
// premier dessin apres le sommeil realloue, l'image est la meme. Rien n'est recharge ni recompile.

type Veille = { dernier: number; delai: number; minuterie: ReturnType<typeof setTimeout> | 0; endormir: () => void };
const veilles = new Map<object, Veille>();

function verifier(cle: object) {
  const v = veilles.get(cle);
  if (!v) return;
  const reste = v.dernier + v.delai - performance.now();
  if (reste > 0) { v.minuterie = setTimeout(() => verifier(cle), reste + 20); return; }
  v.minuterie = 0;
  try { v.endormir(); } catch { /* une toile deja perdue n'a plus rien a rendre */ }
}

/** A appeler apres chaque dessin de la toile `cle` : `endormir` sera appele apres `delaiMs` sans dessin. */
export function aDessine(cle: object, delaiMs: number, endormir: () => void) {
  let v = veilles.get(cle);
  if (!v) { v = { dernier: 0, delai: delaiMs, minuterie: 0, endormir }; veilles.set(cle, v); }
  v.dernier = performance.now();
  v.delai = delaiMs;
  v.endormir = endormir;
  if (!v.minuterie) v.minuterie = setTimeout(() => verifier(cle), delaiMs + 20);
}

/** La toile `cle` ne dessinera plus du tout (son moteur est detruit) : on oublie sa veille. */
export function oublier(cle: object) {
  const v = veilles.get(cle);
  if (v && v.minuterie) clearTimeout(v.minuterie);
  veilles.delete(cle);
}
