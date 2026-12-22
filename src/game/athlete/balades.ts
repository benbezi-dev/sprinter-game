import type { Terrain } from './navigation';
import type { P2 } from './plan-ville';

// Les points intermédiaires empêchent la recherche du plus court chemin
// de couper la promenade. Chaque circuit revient à son point de départ.
export const BALADES = {
  voieBlanche: {
    nom: 'La Voie Blanche',
    vrai: 'Rue du Terpat · Route des Lacs · Clos du Cerf',
    xz: [-488.5, -298.7],
    via: [
      [-477.4,-295.3], [-464.7,-294.5], [-453,-296.8], [-405.6,-319.5],
      [-394.6,-275.9], [-506.9,-228.5], [-458.1,-145.5], [-490.1,-129.2],
      [-511.4,-166.9], [-539.9,-151], [-548.9,-166.8], [-520.4,-182.7],
      [-506.9,-228.5], [-516,-266], [-504.7,-313.9], [-497.9,-306.3],
    ],
  },
  grosseBorne: {
    nom: 'La Grosse Borne',
    vrai: 'Jardin de la Grosse Borne · Rue Payse · Rue du Pas des Heures',
    xz: [-244.1,-206],
    via: [
      [-252.7,-210.6], [-266.2,-236.4], [-247.1,-245], [-228.3,-243.7],
      [-188.9,-256.1], [-169.2,-271.9], [-157,-269], [-148.5,-253.3],
      [-127.5,-261.6], [-120.2,-246], [-191.1,-209.3], [-196,-207.5],
      [-178.2,-174.8], [-232.3,-146.4], [-263.1,-201.7], [-267.9,-212.8],
      [-250.8,-223.7], [-242.3,-236.3], [-241.5,-244.6], [-228.3,-243.7],
      [-202.2,-211.3], [-208.6,-211.4], [-235.2,-206.9],
    ],
  },
  deuxRives: {
    nom: 'Les deux rives de l’Eure',
    vrai: 'Gare · Passerelle · Pont des Falaises',
    xz: [941, -382],
    via: [
      [851, -336],
      [808, -314],
      [776, -298.5],
      [745, -283],
      [763, -275],
      [776, -250],
      [792, -204],
      [804, -169],
      [806, -151],
      [827, -160.3],
      [859, -175],
      [870, -201],
      [872, -232],
      [873, -286],
      [850, -335],
    ],
  },
  voieVerte: {
    nom: 'Voie verte et étang',
    vrai: 'Voie Marmaille · Plan d’eau · Bords de l’Eure',
    xz: [857, 625],
    via: [
      [876, 619],
      [882, 553],
      [882, 466],
      [881, 389],
      [841, 386],
      [813, 404],
      [792, 423],
      [794, 455],
      [823, 465],
      [840, 507],
      [821, 555],
      [810, 567],
      [810, 624],
      [815, 629],
    ],
  },
  graviere: {
    nom: 'Le plan d’eau de la gare',
    vrai: 'Promenade au nord des quais',
    xz: [1012, -489],
    via: [
      [1062, -524],
      [1065, -581],
      [1038, -603],
      [1025, -630],
      [1011, -659],
      [1005, -689],
      [1020, -661],
      [1048, -599],
      [1037, -559],
      [1014, -526],
    ],
  },
} satisfies Record<string, { nom: string; vrai: string; xz: P2; via: P2[] }>;
export function balade(lieu: string) {
  return Object.hasOwn(BALADES, lieu) ? BALADES[lieu as keyof typeof BALADES] : undefined;
}
export function trajetVers(terrain: Terrain, de: P2, lieu: string, porte: P2) {
  const chemin = terrain.chemin(de, porte);
  const circuit = balade(lieu);
  if (!circuit || !chemin.length) return chemin;
  let p = porte;
  for (const repere of [...circuit.via, porte]) {
    const cible = terrain.proche(repere, 6);
    if (!cible) return [];
    const partie = terrain.chemin(p, cible);
    if (!partie.length) return [];
    chemin.push(...partie);
    p = cible;
  }
  return chemin;
}

// IGN BD TOPO, surface_hydrographique, retenues permanentes au sud de la ville.
export const RETENUES: P2[][] = [
  [
    [433, 913.5],
    [435.5, 909.4],
    [438.4, 906],
    [441.7, 903.5],
    [445.7, 900.8],
    [455.8, 893.1],
    [457.7, 890.9],
    [457.6, 889.9],
    [457, 889],
    [456.1, 887.9],
    [454.7, 886.9],
    [452.6, 885.5],
    [448.9, 883.2],
    [445.6, 881.9],
    [442.7, 881.3],
    [440.1, 880.9],
    [437.1, 880.8],
    [434.1, 881],
    [430.5, 881.7],
    [426.9, 882.7],
    [424.1, 884],
    [420.4, 885.8],
    [409.5, 893.1],
    [406.7, 896.3],
    [406, 897.5],
    [405.2, 900.4],
    [405.4, 905.2],
    [405.8, 907.8],
    [406.3, 910],
    [407.8, 913.4],
    [409.9, 916.2],
    [413, 919],
    [416.7, 921],
    [420.6, 921.7],
    [423.6, 922.1],
    [427.4, 922],
    [429.5, 920.4],
    [430, 919.4],
  ],
  [
    [799.9, 412.7],
    [797.3, 415.6],
    [796.1, 421.9],
    [795.6, 426.9],
    [796, 431.5],
    [796.8, 435.3],
    [796, 439.6],
    [795.6, 445.3],
    [795.7, 450.5],
    [797.3, 454.9],
    [801.1, 457.6],
    [805.5, 457.3],
    [811.3, 457],
    [815.1, 456.1],
    [816.7, 453.1],
    [819.3, 441.5],
    [819.7, 431.5],
    [821, 424.2],
    [822.4, 420.1],
    [822.8, 417.2],
    [821.2, 412.5],
    [819.2, 410],
    [816.3, 408.9],
    [813.3, 409.2],
    [809.6, 411],
    [805, 412.1],
  ],
];

// Rame à quai, sur le rail à l'est de la gare, au sud de la passerelle.
export const AXE_RAIL = -Math.atan2(261.4, 134.5);
export const RAME: P2 = [1053.2, -351];
export function train(x: number, z: number): P2 {
  const a = Math.cos(AXE_RAIL),
    b = Math.sin(AXE_RAIL);
  return [RAME[0] + x * a + z * b, RAME[1] - x * b + z * a];
}
