// L'ENTREE DU STARTER (13/12/2026) : tant qu'il n'a pas dit « a vos marques » au Championnat de France, rien ne se joue.
// Le tableau de course et les paves s'effacent pour le laisser voir, et reviennent avec son ordre. Canal de test.
import { EST_TEST } from './canal';

/** (lu dans le moteur : l'instantane de useGameStore ne porte pas `depart`) */
export function entreeDuStarter(): boolean {
  const G = EST_TEST ? (globalThis as any).SprinterApp?.G : null;
  return !!G && G.state === 'count' && !!G.depart?.seul && G.countT > -90 && G.countT < 3 - G.depart.duree;
}
