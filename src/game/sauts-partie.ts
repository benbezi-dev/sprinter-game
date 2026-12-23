import type { DuelSaut } from './sauts-classement';
import { HAUTEUR_OUVERTE } from './canal';
import { choisirStadeSaut } from './sauts-stades.js';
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
/**
 * LE PARCOURS AUPRES DU SERVEUR DES BENBEDOLLARS (game/pieces.ts). Une carriere
 * garde le meme d'etape en etape : le prix des reprises y monte comme dans
 * Sprinter (G.runId, G.runContinues, G.runPubs, G.runPieces). Un one shot en a
 * un par concours.
 */
export type ParcoursSaut = { id: string; achetes: number; pubs: number; pieces: number };
function nouveauParcours(): ParcoursSaut {
  let id = '';
  try { id = crypto.randomUUID(); } catch { /* vieux navigateur, ou page sans https */ }
  return { id: id || `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`, achetes: 0, pubs: 0, pieces: 0 };
}
export type PartieSaut = { parcours: ParcoursSaut; epreuve: EpreuveSaut; etape: number; carriere: boolean; duel?: DuelSaut; direct?: boolean; fantome?: boolean;
  /** Le stade choisi au one shot (sauts-stades.js) ; sinon celui de l'etape. */ stade?: string; n: number };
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
export function lancerSaut(etape: number, carriere: boolean, e: EpreuveSaut = epreuve, duel?: DuelSaut,
  /** Le parcours a poursuivre (etape suivante, etape reprise) ; sinon il en commence un. */
  parcours: ParcoursSaut = nouveauParcours(), stade?: string) {
  if (carriere || duel) stade = undefined;
  choisirStadeSaut(stade);
  partie = { parcours, epreuve: e, etape, carriere, duel, stade, n: (partie ? partie.n : 0) + 1 };
  prevenir();
}
/** Le code d'une salle a rejoindre en ouvrant le direct (invitation acceptee). */
let codeDirect = '';
export function ouvrirConcoursDirect(code = '') {
  codeDirect = code;
  choisirStadeSaut(null);
  partie = { parcours: nouveauParcours(), epreuve, etape: 5, carriere: false, direct: true, n: (partie ? partie.n : 0) + 1 };
  prevenir();
}
/** Le code en attente, pris une seule fois par la page du direct. */
export function prendreCodeDirect() { const c = codeDirect; codeDirect = ''; return c; }
/** Le code d'un fantome a charger en ouvrant la page (lien recu, ou saisi). */
let codeFantome = '';
let revancheContre: string | undefined;
/** `contre` : prendre sa revanche sur ce sauteur, contre les sauts qui m'ont battu (DuelResultPopup). */
export function ouvrirFantomeSaut(code = '', contre?: string) {
  codeFantome = code;
  choisirStadeSaut(null);
  revancheContre = contre;
  partie = { parcours: nouveauParcours(), epreuve, etape: 5, carriere: false, fantome: true, n: 1 };
  prevenir();
}
/** Le code en attente, pris une seule fois par la page du fantome. */
export function prendreCodeFantome() {
  const pris = { code: codeFantome, contre: revancheContre };
  codeFantome = ''; revancheContre = undefined;
  return pris;
}

/**
 * LE LIEN D'UN FANTOME DE SAUT (?fantome=CODE), comme ?defi=CODE pour une
 * course : il ouvre Jumper sur le fantome a battre.
 */
export function codeFantomeUrl(): string {
  try {
    const c = new URLSearchParams(window.location.search).get('fantome') || '';
    return c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  } catch { return ''; }
}
export function effacerCodeFantomeUrl() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('fantome');
    window.history.replaceState(window.history.state, '', url.toString());
  } catch { /* sans History API, le code reste dans l'adresse */ }
}
/** Des B$ gagnes par ce parcours : l'ecran de fin les montre des que le serveur a repondu. */
export function crediterParcours(p: ParcoursSaut, n: number) {
  if (!n) return;
  p.pieces += n;
  if (partie && partie.parcours === p) { partie = { ...partie }; prevenir(); }
}
export function finirSaut() { partie = null; prevenir(); }
export function ouvrirAideSaut(a: AideSaut) { aide = a; prevenir(); }

export const epreuveSautCourante = () => epreuve;
export const useEpreuveSaut = () => useSyncExternalStore(ecouter, () => epreuve);
export const usePartieSaut = () => useSyncExternalStore(ecouter, () => partie);
export const useAideSaut = () => useSyncExternalStore(ecouter, () => aide);
