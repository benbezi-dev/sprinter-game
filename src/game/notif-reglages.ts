/**
 * Les reglages de notifications de cet appareil (21/12/2026) : tout couper, ou
 * une famille a la fois. Le serveur les garde (worker/src/notif-reglages.js)
 * et ne fait plus vibrer ce qui est coupe.
 */
import { getDeviceId } from './leaderboard';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export const FAMILLES = ['tchat', 'classement', 'championnats', 'defis', 'objectif', 'annonces'] as const;
export type Famille = typeof FAMILLES[number] | 'tout';

/** Les familles coupees, ou `null` si le serveur n'a pas repondu. */
export async function lireCoupes(): Promise<Famille[] | null> {
  try {
    const res = await fetch(`${API_BASE}/notifications/reglages?device_id=${encodeURIComponent(getDeviceId())}`);
    if (!res.ok) return null;
    const j = await res.json();
    return Array.isArray(j.coupes) ? j.coupes : [];
  } catch { return null; }
}

/** Pose le reglage complet ; rend ce que le serveur a retenu, ou `null`. */
export async function poserCoupes(coupes: Famille[]): Promise<Famille[] | null> {
  try {
    const res = await fetch(`${API_BASE}/notifications/reglages`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: getDeviceId(), coupes }),
    });
    if (!res.ok) return null;
    const j = await res.json();
    return Array.isArray(j.coupes) ? j.coupes : null;
  } catch { return null; }
}
