// LES INTERRUPTEURS DU JEU (23/12/2026, l'auteur, pour MON VISAGE : « cache cette option pour que je puisse la desactiver
// a n'importe quel moment »). La position vit sur le serveur (worker/src/interrupteurs.js) et se change depuis le suivi,
// sans republier le jeu. Lue au lancement et a chaque retour dans la page ; sans reponse, la derniere position connue
// tient, et a defaut MON VISAGE reste sur les versions de test.
import { EST_TEST, VISAGE_PHOTO } from './canal';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';
const CLE = 'benbezi_interrupteur_visage', POSITIONS = ['personne', 'test', 'tous'];
let position = 'test', luLe = -1e9;
const abonnes = new Set<() => void>();

/** MON VISAGE est-il ouvert ici, maintenant ? */
export const visageOuvert = (): boolean => VISAGE_PHOTO && (position === 'tous' || (EST_TEST && position === 'test'));
export function suivreInterrupteurs(f: () => void) { abonnes.add(f); return () => { abonnes.delete(f); }; }

async function relire() {
  if (performance.now() - luLe < 15000) return;   // (des allers-retours rapides entre deux applications)
  luLe = performance.now();
  try {
    const r = await fetch(`${API_BASE}/interrupteurs`, { cache: 'no-store' });
    const p = r.ok ? (await r.json())?.visage?.position : null;
    if (!POSITIONS.includes(p) || p === position) return;
    position = p;
    try { localStorage.setItem(CLE, p); } catch { /* stockage ferme */ }
    for (const f of abonnes) f();
  } catch { /* hors ligne : la derniere position connue tient */ }
}
if (VISAGE_PHOTO && typeof document !== 'undefined') {
  try { const p = localStorage.getItem(CLE); if (p && POSITIONS.includes(p)) position = p; } catch { /* stockage ferme */ }
  void relire();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void relire(); });
}
