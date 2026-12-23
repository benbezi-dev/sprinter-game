/* ---------------------------------------------------------------------------
   LES TUTOS A ECHELLE — lequel est ouvert (l'ecran, lui, est charge a la demande)
   ---------------------------------------------------------------------------
   Ce fichier ne connait ni le moteur ni les regles : l'accueil l'importe, et il
   ne doit rien lui couter. Les lecons sont dans tuto-echelle.ts.
--------------------------------------------------------------------------- */
import { useSyncExternalStore } from 'react';
import { TUTOS_ECHELLE } from './canal';
import { ouvrirLeTuto as ouvrirLeTutoSprint } from './sprint-tuto.js';
import { ouvrirLeTuto as ouvrirLeTutoHaies } from './haies-tuto.js';

export type Discipline = 'sprint' | 'haies' | 'longueur' | 'triple' | 'hauteur' | 'relais' | 'poids';

let ouvert: Discipline | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach(f => f());

export function ouvrirTutoEchelle(d: Discipline) { ouvert = d; prevenir(); }
export function fermerTutoEchelle() { ouvert = null; prevenir(); }
/** Le tutoriel d'une course, d'ou qu'on l'ouvre (accueil, tchat, defi vedette) : l'echelle simple d'abord, la piste au bout. */
export function ouvrirTutoCourse(haies: boolean) {
  if (TUTOS_ECHELLE) ouvrirTutoEchelle(haies ? 'haies' : 'sprint');
  else if (haies) ouvrirLeTutoHaies(); else ouvrirLeTutoSprint();
}
export const useTutoEchelle = () => useSyncExternalStore(
  f => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => ouvert);
