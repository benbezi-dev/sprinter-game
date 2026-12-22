import { getDeviceId, getSavedName } from './leaderboard';
import type { EpreuveSaut } from './sauts-partie';
import type { DuelIssue } from './duels';
import { SAUTS_RECORDS_DU_MONDE, JUMPER_CORRECTIFS } from './canal';
import { REGLE_SAUTS } from './sauts-records.js';

const API = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev/sauts';
export type TableauSaut = 'top' | 'arene';

/** L'onglet RECORDS (worker/src/records-sauts.js) : le monde, chaque continent, chaque pays, chaque stade. En cm. */
export type ZoneSaut = { nom: string; avec: string; nomEn: string };
export type TableauRecordsSaut = {
  epreuve: EpreuveSaut;
  monde: { cm: number; nom: string; pays: string | null } | null;
  continentaux: { continent: string; zone: ZoneSaut | null; cm: number; nom: string; pays: string | null }[];
  nationaux: { pays: string; continent: string | null; zone: ZoneSaut | null; cm: number; nom: string }[];
  stades: { stade: string; cm: number; nom: string; pays: string | null; le: number }[];
};
export type LigneSaut = { id: number; name: string; cm: number; place: number; moi: number; victoires: number };
export type ClassementSaut = { lignes: LigneSaut[]; moi: LigneSaut | null };
export type DuelSaut = { id: string; rival: string; cible: number };

/** Une erreur d'envoi : son motif (une cle de texte) et le statut HTTP, 0 sans reseau. */
export class ErreurSaut extends Error {
  constructor(message: string, public statut: number) { super(message); }
}

async function requete<T>(route: string, init?: RequestInit): Promise<T> {
  let reponse: Response;
  try { reponse = await fetch(API + '/' + route, init); }
  catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ErreurSaut('saut_indisponible', 0);
  }
  if (route === 'fantome' && reponse.status === 404) throw new ErreurSaut('sj_invalide', 404);
  // Une seule reponse par code : la rejouer avec d'autres marques est refuse (fantome-sauts.js).
  if (route === 'fantome' && reponse.status === 409) throw new ErreurSaut('sf_deja', 409);
  // 426 : la regle des records du monde manque a l'envoi, l'appli est d'avant le 16/12/2026.
  if (!reponse.ok) throw new ErreurSaut(reponse.status === 403 ? 'saut_identite'
    : reponse.status === 409 ? 'saut_actualiser' : reponse.status === 426 ? 'saut_mise_a_jour'
    : 'saut_indisponible', reponse.status);
  return reponse.json();
}

/** Un identifiant de requete au format du serveur (8-4-4-4-12), meme sans crypto.randomUUID. */
export function nouvelleRequete(): string {
  try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch { /* pas de crypto */ }
  const h = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return `${h(8)}-${h(4)}-4${h(3)}-a${h(3)}-${h(12)}`;
}

/* LES ENVOIS EN ATTENTE. Un record ou le resultat d'un duel qui n'a pas pu
   partir (pas de reseau, serveur indisponible) n'est plus perdu : il est
   garde sur l'appareil et renvoye a la prochaine ouverture de Jumper. Un
   refus du serveur (4xx) ne se rejoue pas : il refuserait encore. */
const ATTENTE = 'sprinter_sauts_envois';
type EnvoiGarde = { route: 'record' | 'resultat'; epreuve: EpreuveSaut; payload: object; nom: string; at: number };
function lireAttente(): EnvoiGarde[] {
  try { const v = JSON.parse(localStorage.getItem(ATTENTE) || '[]'); return Array.isArray(v) ? v : []; }
  catch { return []; }
}
function ecrireAttente(l: EnvoiGarde[]) {
  try { l.length ? localStorage.setItem(ATTENTE, JSON.stringify(l.slice(-20))) : localStorage.removeItem(ATTENTE); }
  catch { /* stockage plein ou interdit */ }
}
const rejouable = (e: unknown) => e instanceof ErreurSaut && (e.statut === 0 || e.statut >= 500);
async function envoyerOuGarder<T>(route: EnvoiGarde['route'], epreuve: EpreuveSaut, payload: object): Promise<T> {
  try { return await envoyer<T>(route, epreuve, payload); }
  catch (e) {
    if (JUMPER_CORRECTIFS && rejouable(e)) ecrireAttente([...lireAttente(), { route, epreuve, payload, nom: getSavedName(), at: Date.now() }]);
    throw e;
  }
}
let renvoiEnCours = false;
/** Renvoie ce qui attend, sous le meme pseudonyme ; sans bruit. */
export async function renvoyerEnAttente() {
  if (!JUMPER_CORRECTIFS || renvoiEnCours) return;
  renvoiEnCours = true;
  try {
    const reste: EnvoiGarde[] = [];
    for (const g of lireAttente()) {
      if (g.nom !== getSavedName() || Date.now() - g.at > 7 * 864e5) continue;
      try { await envoyer(g.route, g.epreuve, g.payload); }
      catch (e) { if (rejouable(e)) reste.push(g); }
    }
    ecrireAttente(reste);
  } finally { renvoiEnCours = false; }
}

export function lireTableau(epreuve: EpreuveSaut, tableau: TableauSaut, signal: AbortSignal) {
  const params = new URLSearchParams({ epreuve, name: getSavedName() });
  return requete<ClassementSaut>(tableau + '?' + params, { signal });
}

export function lireRecordsSauts(epreuve: EpreuveSaut, signal?: AbortSignal) {
  return requete<TableauRecordsSaut>('records?' + new URLSearchParams({ epreuve }), { signal });
}

function envoyer<T>(route: string, epreuve: EpreuveSaut, payload: object) {
  const name = getSavedName();
  if (!name) return Promise.reject(new Error('saut_identite'));
  return requete<T>(route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    // `regle` : la regle des records du monde (sauts-records.js), sans laquelle le serveur refuse la marque.
    body: JSON.stringify({ device_id: getDeviceId(), name, epreuve, ...payload, ...(SAUTS_RECORDS_DU_MONDE ? { regle: REGLE_SAUTS } : {}) }),
  });
}

/** `stade` : la cle du stade ou le saut a ete fait (sauts-stades.js, cleDuStadeSaut), pour son record. */
export function publierSaut(epreuve: EpreuveSaut, m: number, vent?: number, stade?: string | null) {
  return envoyerOuGarder('record', epreuve, { cm: Math.round(m * 100), vent, ...(SAUTS_RECORDS_DU_MONDE && stade ? { stade } : {}) });
}

export async function defierSauteur(epreuve: EpreuveSaut, ligne: LigneSaut): Promise<DuelSaut> {
  const { id } = await envoyer<{ id: string }>('defier', epreuve, { rival: ligne.id, cible: ligne.cm });
  return { id, rival: ligne.name, cible: ligne.cm };
}

export function conclureDuel(epreuve: EpreuveSaut, duel: DuelSaut, essais: number[]) {
  return envoyerOuGarder('resultat', epreuve, { id: duel.id, essais });
}

export type DefiFantome = {
  code: string; nom: string; createur: boolean; format: 1 | 3; epreuve: 'longueur' | 'triple';
  trace: number[][] | null;
  /** Le saut de chaque essai, a rejouer dans l'ordre ; absent des defis d'avant le 21/12/2026. */
  traces?: (number[][] | null)[] | null;
  cible: number; marques: number[];
  resultats: { name: string; cm: number; moi: number; essais: number[] }[];
  /** La rencontre reglee comme un duel de Sprinter (worker/src/duel-sauts.js) : points, serie,
      et `id`, sous lequel le mot du vainqueur se pose. `dit` : ce mot est deja parti. */
  duel?: (DuelIssue & { id: string; dit?: boolean }) | null;
  /** A la creation : les adversaires vises, et ceux qu'un appareil a recus. */
  cibles?: string[]; prevenus?: string[];
};

export function defiFantome(epreuve: DefiFantome['epreuve'], action:
  | { operation: 'creer'; requete: string; essais: number[]; trace: number[][]; traces?: (number[][] | null)[]; cibles?: string[] }
  | { operation: 'lire'; code: string }
  | { operation: 'repondre'; code: string; essais: number[]; traces?: (number[][] | null)[] }
  /** Les sauts a battre d'un duel deja joue : ceux de l'adversaire, que je l'aie lance ou releve. */
  | { operation: 'revanche'; code: string; contre?: string }) {
  return envoyer<DefiFantome>('fantome', epreuve, action);
}

/** Un fantome qu'un adversaire m'a envoye (fantome-sauts.js, operation recus). */
export type FantomeRecu = {
  code: string; nom: string; epreuve: 'longueur' | 'triple'; format: 1 | 3;
  cible: number; at: number; fait: boolean; moi: number | null;
};

/** Mes defis recus, toutes epreuves : vide sans pseudonyme enregistre. */
export async function fantomesRecus(): Promise<FantomeRecu[]> {
  if (!getSavedName()) return [];
  const { recus } = await envoyer<{ recus: FantomeRecu[] }>('fantome', 'longueur', { operation: 'recus' });
  return recus || [];
}
