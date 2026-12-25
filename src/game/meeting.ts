// Le meeting de fin de mois (25/12/2026, l'auteur : « les 16 meilleurs de chaque discipline, sur un soir, serie et
// finale, qualification au classement des duels », puis « le dernier vendredi du mois pour test »).
//
// Une soiree par mois, onze disciplines, chacune est une edition a part cote serveur (worker/src/meetings.js) : series
// a partir de 20 h, finales a partir de 22 h. Ce module ne fait que lire la soiree et envoyer la reponse du joueur ; la
// course elle-meme, sa salle et ses resultats sont ceux du championnat (Championnat.tsx, champ-direct.ts).
//
// CANAL DE TEST SEULEMENT : le serveur refuse ces routes ailleurs, et la carte n'est pas dans le jeu public.

import { useSyncExternalStore } from 'react';
import { getDeviceId } from './leaderboard';
import type { Edition } from './championnats';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type StatutMeeting = 'a_confirmer' | 'confirme' | 'decline' | 'attente' | 'disponible';

export type MoiMeeting = {
  /** Ma place au classement des duels de la discipline : du moment, puis gelee. */
  rang: number | null;
  engage: boolean;
  statut: StatutMeeting | null;
  partant: boolean;
  elimine: boolean;
  /** Ma prochaine course, si j'en ai une. */
  course: { phase: string; numero: number; at: number } | null;
};

export type DisciplineMeeting = {
  edition: string; epreuve: string; nom: string; nomEn: string;
  etat: 'annoncee' | 'confirmation' | 'ouverte' | 'annulee' | 'terminee';
  phase: string; champion: string | null;
  places: number; finalistes: number;
  series: number[]; finale: number;
  /** Combien de joueurs ont une place au classement de la discipline. */
  classes: number;
  moi: MoiMeeting | null;
};

export type SoireeMeeting = {
  le: string; debut: number; cloture: number; confirmationFin: number;
  titre: string; titreEn: string;
  etat: 'annoncee' | 'confirmation' | 'ouverte' | 'terminee';
  disciplines: DisciplineMeeting[];
};

export type EtatMeeting = {
  ouvert: boolean;
  epreuves?: string[];
  /** Mon meeting d'essai, s'il y en a un. */
  essai?: { edition: string; epreuve: string; etat: string } | null;
  /** La prochaine soiree, quand aucune n'est encore annoncee. */
  prochain?: { le: string; debut: number; cloture: number; titre: string; titreEn: string } | null;
  meeting?: SoireeMeeting | null;
};

/** Le format d'un tour de meeting, pour la carte des resultats. */
export type FormatMeeting = { courses: number; directs: number; repeches: number };
export function formatMeeting(e: Edition): FormatMeeting | null {
  if (e.echelon !== 'meeting') return null;
  const p = e.phases.find(x => x.cle === e.phase);
  return { courses: p?.courses ?? 1, directs: p?.directs ?? 0, repeches: p?.repeches ?? 0 };
}

async function envoyer<T>(chemin: string, corps?: object): Promise<T | { error: string }> {
  try {
    const r = await fetch(API_BASE + chemin, corps && {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: getDeviceId(), ...corps }),
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || j.error) return { error: (j && j.error) || 'erreur ' + r.status };
    return j as T;
  } catch {
    return { error: 'reseau' };
  }
}

export const lireMeeting = (nom: string) =>
  envoyer<EtatMeeting>('/champ/meeting?name=' + encodeURIComponent(nom));

/** Je serai la, ou non : pour toute la soiree, ou pour une seule discipline. Rend la soiree relue. */
export const repondreMeeting = (nom: string, oui: boolean, epreuve?: string) =>
  envoyer<EtatMeeting>('/champ/meeting/repondre', { name: nom, oui, epreuve });

/** Un meeting d'essai dans une discipline : quinze adversaires joues par l'ordinateur, series puis finale, tout de suite. */
export const essayerMeeting = (nom: string, epreuve: string) =>
  envoyer<{ edition: string; epreuve: string; partants: number }>('/champ/meeting/essai', { name: nom, epreuve });

/* La page du meeting se souvient d'elle-meme : entrer dans une course demonte l'accueil, et on y revient ensuite. */
let page = false;
const abonnes = new Set<() => void>();
export function poserPageMeeting(v: boolean) { page = v; for (const f of abonnes) f(); }
export function usePageMeeting(): boolean {
  return useSyncExternalStore(l => { abonnes.add(l); return () => { abonnes.delete(l); }; }, () => page, () => page);
}
