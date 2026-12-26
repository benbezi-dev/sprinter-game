// PIERRE, FEUILLE, CISEAUX — qui ne court pas a Dion (l'auteur, 26/12/2026).
//
// « Le seul niveau ou il y a un pierre-feuille-ciseaux, c'est celui ou tu cours contre tous les boss humains. Celui qui perd
// ne court pas. » Ils sont dix, la piste a huit couloirs : sept boss et le joueur. Trois restent donc au bord.
//
// Chaque boss joue. Ils se mettent en ronds — trois, trois et quatre — et chaque rond ne sort qu'un boss : tous les autres y
// montrent le signe qui bat le sien. LE SORT EST DEJA JETE quand la scene commence (tirage.ts, tirerLesSept) : elle le
// montre, elle ne le decide pas. Les gestes sont dans chifoumi-gestes.ts, la mise en scene dans chifoumi-3d.ts.
import type { Lieu } from './etapes';

export type Signe = 'pierre' | 'feuille' | 'ciseaux';
/** Ce que chaque signe bat. */
export const BAT: Record<Signe, Signe> = { pierre: 'ciseaux', feuille: 'pierre', ciseaux: 'feuille' };
/** Le signe qui bat celui-ci. */
export const quiBat = (s: Signe): Signe => (Object.keys(BAT) as Signe[]).find((x) => BAT[x] === s)!;

export type Rond = { boss: Lieu[]; signes: Signe[]; perdant: number };

function melanger<T>(l: T[], alea: () => number): T[] {
  const r = [...l];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.min(i, Math.floor(alea() * (i + 1))); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/** Les ronds : un perdant chacun (ceux qui ne partent pas), les partants repartis autour. Aucun s'il n'y a personne a sortir. */
export function formerLesRonds(candidats: Lieu[], partants: Lieu[], alea: () => number = Math.random): Rond[] {
  const court = new Set(partants.map((l) => l.boss));
  const sortis = melanger(candidats.filter((l) => !court.has(l.boss)), alea), restent = melanger(candidats.filter((l) => court.has(l.boss)), alea);
  const n = sortis.length;
  // (chaque signe perd une fois avant de reperdre : trois ronds, trois mains differentes a lire)
  const signes = melanger<Signe>(['pierre', 'feuille', 'ciseaux'], alea);
  return sortis.map((perdu, k) => {
    // les plus grands ronds en dernier : la scene monte
    const gagnants = restent.filter((_, i) => n - 1 - (i % n) === k), perdant = Math.min(gagnants.length, Math.floor(alea() * (gagnants.length + 1)));
    const boss = [...gagnants];
    boss.splice(perdant, 0, perdu);
    const s = signes[k % 3];
    return { boss, signes: boss.map((_, i) => (i === perdant ? s : quiBat(s))), perdant };
  });
}
