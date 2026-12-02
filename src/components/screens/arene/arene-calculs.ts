// L'ARÈNE DES DUELS — les calculs, sans React.
//
// Tout ce que l'écran affiche de « vivant » se déduit des données que le
// serveur rend déjà (voir game/duels.ts) : aucun chiffre inventé, aucune
// prédiction de points. Le barème dépend de la position de chacun et le
// serveur ne le publie pas ; l'écran ne dit donc jamais « +25 PL si tu
// gagnes », seulement ce qui est mesurable : l'écart, la série, le mouvement.

import type { DuelRow, DuelBoard } from '@/game/duels';
import { SERIE_MIN } from '@/components/Insignes';

export const cle = (nom: string) => String(nom || '').trim().toLowerCase();

/**
 * Les points d'un joueur sur toute l'échelle : paliers franchis × points par
 * palier, plus ses points dans le palier en cours. C'est l'ordre que suit le
 * classement (le serveur ne départage les égalités parfaites que par une
 * force cachée, qu'il ne publie pas) — d'où un écart qui peut valoir zéro
 * entre deux rangs différents, et que l'écran dit « à égalité ».
 */
export function pointsAbsolus(r: Pick<DuelRow, 'palier' | 'lp'>, lpParPalier: number): number {
  return (Number(r.palier) || 0) * (lpParPalier || 100) + (Number(r.lp) || 0);
}

/** Écart en points de ligue de `a` sur `b` (positif : `a` est devant). */
export function ecart(a: DuelRow, b: DuelRow, lpParPalier: number): number {
  return pointsAbsolus(a, lpParPalier) - pointsAbsolus(b, lpParPalier);
}

/** Taux de victoires sur les duels tranchés, en pourcentage entier ; null sans duel. */
export function tauxVictoire(r: Pick<DuelRow, 'wins' | 'losses' | 'draws'>): number | null {
  const total = (r.wins || 0) + (r.losses || 0) + (r.draws || 0);
  if (!total) return null;
  return Math.round(((r.wins || 0) / total) * 100);
}

export type Rivaux = {
  /** Le rang juste au-dessus : celui qu'on peut dépasser au prochain duel. */
  dessus: DuelRow | null;
  /** Le rang juste en dessous : celui qui peut nous passer. */
  dessous: DuelRow | null;
};

/**
 * Les deux voisins immédiats du joueur.
 *
 * Par RANG et non par index : quand le joueur est classé au-delà de la liste
 * rendue, son voisin du dessus n'y figure que si la liste va jusqu'à lui.
 */
export function rivaux(board: DuelBoard | null): Rivaux {
  const moi = board?.moi;
  if (!board || !moi) return { dessus: null, dessous: null };
  const parRang = new Map(board.classement.map(r => [r.rank, r]));
  return {
    dessus: parRang.get(moi.rank - 1) || null,
    dessous: parRang.get(moi.rank + 1) || null,
  };
}

/* ------------------------------------------------------------ les filtres */

export type Filtre = 'tous' | 'autour' | 'enligne' | 'feu';

/** Combien de rangs de part et d'autre du joueur montre « autour de moi ». */
export const RAYON_AUTOUR = 5;

export function filtrer(
  rows: DuelRow[], filtre: Filtre, moiKey: string, moiRank: number | null,
  estPresent: (nom: string) => boolean,
): DuelRow[] {
  switch (filtre) {
    case 'autour':
      if (moiRank == null) return rows;
      return rows.filter(r => Math.abs(r.rank - moiRank) <= RAYON_AUTOUR);
    case 'enligne':
      return rows.filter(r => cle(r.name) === moiKey || estPresent(r.name));
    case 'feu':
      return rows.filter(r => (Number(r.serie) || 0) >= SERIE_MIN);
    default:
      return rows;
  }
}

/* ------------------------------------------------------ le fil « ça bouge » */

export type Signal =
  | { type: 'passe'; nom: string; rang: number; avant: number; at: number }
  | { type: 'monte'; nom: string; n: number }
  | { type: 'feu'; nom: string; serie: number }
  | { type: 'dispo'; n: number };

/**
 * Ce qui a bougé, du plus frais au plus ancien.
 *
 * Trois sources, toutes réelles :
 *  - `passe` : un changement de rang vu PENDANT qu'on regarde (deux lectures
 *    successives du serveur), daté de la lecture qui l'a révélé ;
 *  - `monte` : les places gagnées depuis la dernière visite (`move`, tenu
 *    par game/duels.ts) ;
 *  - `feu`   : les séries en cours au-delà du seuil de la flamme ;
 *  - `dispo` : combien d'adversaires sont au menu, prêts à courir.
 */
export function signaux(
  rows: DuelRow[], enDirect: Signal[], dispo: number, max = 6,
): Signal[] {
  const out: Signal[] = [...enDirect];
  const deja = new Set(enDirect.map(s => ('nom' in s ? cle(s.nom) : '')));
  rows.filter(r => (r.move || 0) > 0 && !deja.has(cle(r.name)))
    .sort((a, b) => (b.move || 0) - (a.move || 0))
    .slice(0, 2)
    .forEach(r => { out.push({ type: 'monte', nom: r.name, n: r.move || 0 }); deja.add(cle(r.name)); });
  rows.filter(r => (Number(r.serie) || 0) >= SERIE_MIN && !deja.has(cle(r.name)))
    .sort((a, b) => (Number(b.serie) || 0) - (Number(a.serie) || 0))
    .slice(0, 2)
    .forEach(r => out.push({ type: 'feu', nom: r.name, serie: Number(r.serie) || 0 }));
  if (dispo > 0) out.push({ type: 'dispo', n: dispo });
  return out.slice(0, max);
}

/**
 * Les changements de rang entre deux lectures du même classement.
 * Rend, par joueur, le nombre de places gagnées (positif) ou perdues.
 */
export function deltasEntre(avant: DuelRow[], apres: DuelRow[]): Map<string, number> {
  const ancien = new Map(avant.map(r => [cle(r.name), r.rank]));
  const d = new Map<string, number>();
  for (const r of apres) {
    const a = ancien.get(cle(r.name));
    if (a != null && a !== r.rank) d.set(cle(r.name), a - r.rank);
  }
  return d;
}

/**
 * L'adversaire à proposer à qui n'est pas classé sur cette distance.
 *
 * Quelqu'un de disponible tout de suite d'abord ; sinon le dernier classé,
 * le plus proche d'un débutant — c'est l'entrée la plus courte dans l'échelle.
 */
export function adversairePropose(
  rows: DuelRow[], moiKey: string, dispo: (nom: string) => boolean,
): DuelRow | null {
  const autres = rows.filter(r => cle(r.name) !== moiKey);
  const libre = [...autres].reverse().find(r => dispo(r.name));
  return libre || autres[autres.length - 1] || null;
}
