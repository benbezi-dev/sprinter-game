/* ---------------------------------------------------------------------------
   LES TUTOS A ECHELLE — lequel est ouvert (l'ecran, lui, est charge a la demande)
   ---------------------------------------------------------------------------
   Ce fichier ne connait ni le moteur ni les regles : l'accueil l'importe, et il
   ne doit rien lui couter. Les lecons sont dans tuto-echelle.ts.
--------------------------------------------------------------------------- */
import { useSyncExternalStore } from 'react';

export type Discipline = 'sprint' | 'haies' | 'longueur' | 'triple' | 'hauteur' | 'relais' | 'poids';

let ouvert: Discipline | null = null;
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach(f => f());

export function ouvrirTutoEchelle(d: Discipline) { ouvert = d; prevenir(); }
export function fermerTutoEchelle() { ouvert = null; prevenir(); }
export const useTutoEchelle = () => useSyncExternalStore(
  f => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => ouvert);
