// LE ROSTER PRO DANS LES COURSES (4/12, l'auteur : « Choix + rivaux pro ») : le joueur peut courir dans la peau d'un des
// seize athletes pro (vestiaire.ts, `pro`), et ses adversaires sont des athletes pro — leur nom, leur corps Meshy
// (public/modeles/premium/pro-<prenom>.glb) et leur foulee relevee (course-3d/corps.ts lit `look.pro`).
// En rendu 3D seulement : la 2D dessine ses coureurs elle-meme, sans corps. `?pro=0` coupe tout (comparer avec avant).
import { ATHLETES_PRO, athletePro, buildDe, type AthletePro } from './athletes-pro';
import { premiumCle } from './corps-gens';

const Q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
export const ROSTER_COUPE = Q.get('pro') === '0';

/** L'athlete pro d'un look (`look.pro` = son identifiant), s'il a un corps pour le jeu. */
export function athleteDuLook(look: any): AthletePro | undefined {
  const a = look && typeof look.pro === 'string' ? athletePro(look.pro) : undefined;
  return a && a.corps ? a : undefined;
}

const hacher = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * Donne a chaque adversaire genere un athlete pro de son genre, tous differents, jamais celui du joueur. Le tirage
 * suit le NOM de l'adversaire (pas l'alea de la course) : un defi seme garde le meme plateau, et le hasard de la course
 * n'est pas decale. Les vedettes et les legendes (look fait a la main : `maillage`, `profil`) gardent le leur.
 * Rend la table ancien nom -> nouveau nom.
 */
export function donnerLesPros(runners: any[], proDuJoueur?: string | null): Map<string, string> {
  const renommes = new Map<string, string>();
  if (ROSTER_COUPE) return renommes;
  const pris = new Set<string>(proDuJoueur ? [proDuJoueur] : []);
  // (le joueur sans pro choisi court dans le corps pro le plus proche de sa peau : personne d'autre ne le prend)
  const joueur = runners.find((r) => r && r.isPlayer);
  if (joueur && !proDuJoueur) { const c = premiumCle(joueur.look); const a = ATHLETES_PRO.find((x) => x.corps === c); if (a) pris.add(a.id); }
  for (const r of runners) {
    if (!r || r.isPlayer || !r.look || r.look.maillage || r.look.profil || r.look.pro) continue;
    const build = r.look.build === 'f' ? 'f' : 'm';
    const libres = ATHLETES_PRO.filter((a) => a.corps && buildDe(a) === build && !pris.has(a.id));
    if (!libres.length) continue;
    const a = libres[hacher(String(r.name)) % libres.length];
    pris.add(a.id);
    renommes.set(r.name, a.nom);
    r.look = { ...r.look, pro: a.id };
    r.name = a.nom;
  }
  return renommes;
}
