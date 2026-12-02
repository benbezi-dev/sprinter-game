// L'argent du jeu, cote jeu : chaque video recompensee et chaque achat partent
// au serveur (worker/src/revenus.js), pour que le tableau de suivi dise enfin
// ce que le jeu rapporte et a quel endroit.
//
// Rien de nominatif : l'identifiant anonyme du classement, la plateforme et
// l'endroit du jeu. Aucun montant : le serveur ne croit pas un prix venu du
// client, le tableau le calcule. Meme garde que le tunnel (mesure.ts) : rien
// ne part du canal de test, du developpement ni d'un robot, sinon les videos
// de test de Google se compteraient comme du vrai argent.
//
// CE MODULE NE CASSE JAMAIS LE JEU : un envoi rate est perdu, sans erreur ni
// nouvelle tentative.

import { getDeviceId } from './leaderboard';
import { mesureActive } from './mesure';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type TypeRevenu =
  | 'pub_demandee' | 'pub_vue' | 'pub_ratee'
  | 'achat_lance' | 'achat_ok' | 'achat_rate' | 'restauration';
export type LieuRevenu = 'reprise' | 'gains' | 'parametres' | 'autre';

function plateforme(): 'android' | 'ios' | 'web' {
  try {
    const p = (window as any).Capacitor?.getPlatform?.();
    return p === 'android' || p === 'ios' ? p : 'web';
  } catch { return 'web'; }
}

export function noterRevenu(type: TypeRevenu, lieu: LieuRevenu = 'autre', detail?: string | null): void {
  if (!mesureActive()) return;
  try {
    fetch(`${API_BASE}/revenu`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device_id: getDeviceId(), type, lieu, plateforme: plateforme(),
        ...(detail ? { detail: String(detail).slice(0, 40) } : {}),
      }),
      keepalive: true,
    }).catch(() => { /* hors ligne : cet evenement manquera au tableau */ });
  } catch { /* sans reseau ni fetch : rien */ }
}
