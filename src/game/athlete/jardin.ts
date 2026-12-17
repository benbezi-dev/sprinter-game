import type { P2 } from './plan-ville';
import type { Terrain } from './navigation';

// Repère en mètres calé sur les emprises de la carte, le long de la Voie Matinale.
// Les deux plateaux côte à côte et le plateau transversal partagent leurs
// dimensions entre les collisions, le rendu des paniers et la végétation.
export const AXE_JARDIN = Math.atan2(1, 2);
export function jardin(x: number, z: number): P2 {
  return [-52.6 + (2 * x + z) / Math.sqrt(5), -163.6 + (2 * z - x) / Math.sqrt(5)];
}
export const COURTS = [
  { x: 0, z: 0, travers: false },
  { x: 0, z: 18.2, travers: false },
  { x: 30.9, z: 9, travers: true },
];
export const AGRÈS: P2 = [-35, 10];
export const BANCS: P2[] = [
  [0, 10],
  [-10, 3.8],
  [10, -1.7],
];
export const BARRES: P2[] = [
  [-6.9, 0],
  [7, 2],
  [0, -7],
];
export const ENTREE_JARDIN = jardin(-28, 19);
export function obstaclesJardin(terrain: Terrain) {
  for (const { x, z, travers } of COURTS)
    for (const sens of [-1, 1]) {
      terrain.obstacle(...jardin(x + (travers ? 0 : 14 * sens), z + (travers ? 14 * sens : 0)), 0.82);
      if (travers) for (let i = -1.6; i <= 1.6; i += 0.4) terrain.obstacle(...jardin(x + i, z + sens * 15), 0.77);
    }
  const [x, z] = AGRÈS;
  terrain.obstacle(...jardin(x, z), 2.1);
  for (const [u, v] of [...BANCS, ...BARRES]) terrain.obstacle(...jardin(x + u, z + v), 1.2);
  for (const i of [-1, 0, 1]) terrain.obstacle(...jardin(x + 6 + i * 1.6, z - 6), 0.82);
}
export function aireDeJeu(x: number, z: number) {
  const u = (2 * (x + 52.6) - (z + 163.6)) / Math.sqrt(5);
  const v = (2 * (z + 163.6) + x + 52.6) / Math.sqrt(5);
  return (
    (u > -56 && u < 59 && Math.abs(v + 20) < 4.8) ||
    COURTS.some((p) => Math.abs(u - p.x) < (p.travers ? 10.6 : 16) && Math.abs(v - p.z) < (p.travers ? 17 : 9.6)) ||
    Math.hypot(u - AGRÈS[0], v - AGRÈS[1]) < 14.5
  );
}
