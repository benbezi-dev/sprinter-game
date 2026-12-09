// Historique personnel des courses.
//
// Deux niveaux volontairement redondants. Le jeu ecrit d'abord sur l'appareil
// — c'est instantane, ca marche hors ligne, et une course terminee ne doit
// jamais dependre du reseau pour exister. Puis il l'envoie au serveur, qui
// l'indexe sur le nom du joueur : c'est ce qui permet de retrouver ses courses
// en changeant de telephone. A la lecture, le serveur fait foi quand il
// repond, l'appareil sert de repli.

import { getDeviceId, getSavedName, estEpreuveIndividuelle, type RaceKey } from './leaderboard';
import { mesureActive } from './mesure';
import { EST_TEST } from './canal';
import { noterNomRefuse, oublierNomRefuse } from './identity';
import { stadeDuMoment, noterTitres } from './records-monde';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type Course = {
  race: RaceKey;
  seconds: number;
  mode: 'campaign' | 'oneshot';
  level: number;
  at: number;
};

/** Ce que le jeu range dans localStorage, en abrege. */
type Locale = { r: RaceKey; t: number; m: string; l: number; d: number };

export function localHistory(race: RaceKey): Course[] {
  const brut = ((globalThis as any).SprinterApp?.raceHistory?.() || []) as Locale[];
  return brut
    .filter(c => c.r === race)
    .map(c => ({
      race: c.r, seconds: c.t,
      mode: c.m === 'oneshot' ? 'oneshot' : 'campaign',
      level: c.l, at: c.d,
    }));
}

/**
 * Envoi au serveur, sans bloquer : la course est deja gardee en local.
 *
 * ON LIT LA REPONSE, MAINTENANT. Elle etait jetee, et c'est ce qui a rendu la
 * panne invisible : quand le nom n'appartient plus a cet appareil, le serveur
 * ecarte le nom — il garde la course, mais sous « Anonyme » — et le dit par
 * `nom_refuse`. Sans cette lecture, le joueur courait des jours durant sans
 * qu'aucun ecran ne lui signale que son nom ne le suivait plus.
 */
export function pushRace(race: RaceKey, seconds: number, mode: string, level: number, contexte?: string) {
  // LE CANAL DE TEST ENVOIE SES COURSES (9/12/2026). `mesureActive` l'ecarte
  // depuis le 19/11 pour ne pas fausser les mesures d'audience — mais sans
  // `/race`, aucun record (pays, continent, monde, stade : records-monde.ts)
  // ne pouvait s'essayer en test. Rien ne fuit : canal.ts marque la requete,
  // et le serveur l'ecrit dans la base du canal de test, pas dans la vraie.
  if (!mesureActive() && !EST_TEST) return;
  // Un relais ne va pas a l'historique individuel : son temps est celui de
  // l'equipe, deja range par la salle a son classement, et le serveur refuse
  // cette epreuve sur `/race`. Voir estEpreuveIndividuelle.
  if (!estEpreuveIndividuelle(race)) return;
  const nom = getSavedName();
  // Le stade de la course, pour son record (records-monde.ts). Lu ICI, a
  // l'arrivee : c'est encore le decor de la course qui vient de finir.
  const stade = stadeDuMoment();
  const ms = Math.round(seconds * 1000);
  fetch(`${API_BASE}/race`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      device_id: getDeviceId(),
      name: nom || 'Anonyme',
      race_key: race,
      time_ms: ms,
      mode: mode === 'oneshot' ? 'oneshot' : 'campaign',
      level_idx: level,
      // Le vrai mode (direct, defi, vedette...) : voir contexte-course.ts.
      // Un serveur plus ancien l'ignore, un jeu plus ancien ne l'envoie pas.
      contexte: contexte || undefined,
      stade: stade || undefined,
    }),
    keepalive: true,
  })
    .then(async res => {
      if (!res.ok) return;                  // panne serveur : on ne conclut rien
      const d = await res.json().catch(() => ({} as any));
      // Un joueur sans nom n'a rien a se voir refuser : il court en anonyme,
      // c'est son choix, et allumer un avertissement serait un contresens.
      if (nom && d?.nom_refuse) noterNomRefuse(nom);
      else if (nom) oublierNomRefuse();
      // Record du monde, du continent, du pays, du stade : l'ecran d'arrivee le dit.
      if (nom && !d?.nom_refuse) noterTitres(race, ms, nom, d);
    })
    .catch(() => { /* hors ligne : l'exemplaire local suffit */ });
}

/**
 * Une reprise : le joueur vient de rappuyer sur RECOMMENCER. Fire-and-forget,
 * comme `pushRace` — le raccourci ne doit jamais attendre le reseau. Sert au
 * seul tableau de bord : savoir combien de fois une course est relancee, et si
 * le bouton sert.
 */
export function pushReprise() {
  if (!mesureActive()) return;
  fetch(`${API_BASE}/reprise`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ device_id: getDeviceId() }),
    keepalive: true,
  }).catch(() => { /* hors ligne ou compteur pas deploye : sans consequence */ });
}

/**
 * Historique d'une epreuve. Le serveur fait foi — il porte les courses de tous
 * les appareils du joueur. S'il ne repond pas, on rend celui de l'appareil.
 */
export async function fetchHistory(race: RaceKey): Promise<{ courses: Course[]; distant: boolean }> {
  try {
    const nom = encodeURIComponent(getSavedName() || '');
    const res = await fetch(`${API_BASE}/races?device_id=${getDeviceId()}&race=${race}&name=${nom}`);
    if (!res.ok) throw new Error('indisponible');
    const data = await res.json();
    const courses: Course[] = (data.courses || []).map((c: any) => ({
      race: c.race_key, seconds: c.time_ms / 1000,
      mode: c.mode === 'oneshot' ? 'oneshot' : 'campaign',
      level: c.level_idx, at: c.created_at,
    }));
    return { courses, distant: true };
  } catch {
    return { courses: localHistory(race), distant: false };
  }
}
