import { getDeviceId, getSavedName } from './leaderboard';
import type { EpreuveSaut } from './sauts-partie';
import { SAUTS_RECORDS_DU_MONDE } from './canal';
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

async function requete<T>(route: string, init?: RequestInit): Promise<T> {
  const reponse = await fetch(API + '/' + route, init);
  if (route === 'fantome' && reponse.status === 404) throw new Error('sj_invalide');
  if (!reponse.ok) throw new Error(reponse.status === 403 ? 'saut_identite'
    : reponse.status === 409 ? 'saut_actualiser' : 'saut_indisponible');
  return reponse.json();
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
  return envoyer('record', epreuve, { cm: Math.round(m * 100), vent, ...(SAUTS_RECORDS_DU_MONDE && stade ? { stade } : {}) });
}

export async function defierSauteur(epreuve: EpreuveSaut, ligne: LigneSaut): Promise<DuelSaut> {
  const { id } = await envoyer<{ id: string }>('defier', epreuve, { rival: ligne.id, cible: ligne.cm });
  return { id, rival: ligne.name, cible: ligne.cm };
}

export function conclureDuel(epreuve: EpreuveSaut, duel: DuelSaut, essais: number[]) {
  return envoyer('resultat', epreuve, { id: duel.id, essais });
}

export type DefiFantome = {
  code: string; nom: string; createur: boolean; format: 1 | 3; epreuve: 'longueur' | 'triple';
  trace: number[][] | null; cible: number; marques: number[];
  resultats: { name: string; cm: number; moi: number; essais: number[] }[];
  /** A la creation : les adversaires vises, et ceux qu'un appareil a recus. */
  cibles?: string[]; prevenus?: string[];
};

export function defiFantome(epreuve: DefiFantome['epreuve'], action:
  | { operation: 'creer'; requete: string; essais: number[]; trace: number[][]; cibles?: string[] }
  | { operation: 'lire'; code: string }
  | { operation: 'repondre'; code: string; essais: number[] }) {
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
