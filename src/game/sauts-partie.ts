import type { DuelSaut } from './sauts-classement';
import { HAUTEUR_OUVERTE } from './canal';
import { useSyncExternalStore } from 'react';

/**
 * LA PARTIE DE SAUT EN COURS, ET L'EPREUVE CHOISIE (9/12/2026).
 *
 * L'accueil de Jumper est celui de Sprinter (TitleScreen.tsx, l'auteur : « je
 * veux le meme menu mais dedie a Jumpers ») ; le concours, lui, reste pose par
 * screens/Jumper.tsx. Les deux se parlent ici : le menu lance, Jumper joue, et
 * l'accueil s'efface tant qu'une partie est en cours.
 */
export type EpreuveSaut = 'longueur' | 'triple' | 'hauteur' | 'perche';
export type PartieSaut = { epreuve: EpreuveSaut; etape: number; carriere: boolean; duel?: DuelSaut; direct?: boolean; fantome?: boolean; n: number };
export type AideSaut = null | 'jeu' | 'regle';

const CLE_EPREUVE = 'sprinter.jumper.epreuve';
const CONNUES = ['longueur', 'triple', 'hauteur'];

let epreuve: EpreuveSaut = (() => {
  try { const e = localStorage.getItem(CLE_EPREUVE); if (e && CONNUES.includes(e) && (e !== 'hauteur' || HAUTEUR_OUVERTE)) return e as EpreuveSaut; } catch { /* rien */ }
  return 'longueur';
})();
let partie: PartieSaut | null = null;
let aide: AideSaut = null;

const ecoutes = new Set<() => void>();
const prevenir = () => ecoutes.forEach(f => f());
const ecouter = (f: () => void) => { ecoutes.add(f); return () => { ecoutes.delete(f); }; };

export function choisirEpreuveSaut(e: EpreuveSaut) {
  epreuve = e;
  try { localStorage.setItem(CLE_EPREUVE, e); } catch { /* rien */ }
  prevenir();
}
export function lancerSaut(etape: number, carriere: boolean, e: EpreuveSaut = epreuve, duel?: DuelSaut) {
  partie = { epreuve: e, etape, carriere, duel, n: (partie ? partie.n : 0) + 1 };
  prevenir();
}
export function ouvrirConcoursDirect() {
  partie = { epreuve, etape: 5, carriere: false, direct: true, n: 1 };
  prevenir();
}
export function ouvrirFantomeSaut() {
  partie = { epreuve, etape: 5, carriere: false, fantome: true, n: 1 };
  prevenir();
}
export function finirSaut() { partie = null; prevenir(); }
export function ouvrirAideSaut(a: AideSaut) { aide = a; prevenir(); }

export const useEpreuveSaut = () => useSyncExternalStore(ecouter, () => epreuve);
export const usePartieSaut = () => useSyncExternalStore(ecouter, () => partie);
export const useAideSaut = () => useSyncExternalStore(ecouter, () => aide);
