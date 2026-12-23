import type { Terrain } from './navigation';
import type { P2 } from './plan-ville';
import type { VoisinId } from './quartier';

// Marcher sur les deux trottoirs du Terpat, sur le chemin du jardin et
// devant l'école. Des trajets courts, partagés avec la navigation du joueur.
export const TOURS: Partial<Record<VoisinId, P2[]>> = {
  paul: [[412,-557],[418,-565],[425,-565],[430,-561],[424,-562],[418,-559]],
  theo: [[-405,117],[-417,124],[-432,132],[-441,138],[-428,134],[-414,123]],
  nino: [[-304,773],[-312,782],[-319,794],[-315,794],[-310,783],[-301,773]],
  bilal: [[244,-597],[254,-600],[262,-601],[266,-609],[265,-599],[253,-597]],
  luis: [[-465,-291],[-456,-292.3],[-445,-296.6],[-445,-304.4],[-455,-300.1],[-465,-298.3],[-478,-299.1],[-481,-292.3]],
  zoe: [[-482,-292.8],[-490,-295.3],[-496,-300],[-492,-306],[-486,-301.8],[-476,-298.9],[-470,-298.7],[-470,-290.9]],
  lucie: [[-225,-208.3],[-212,-210.4],[-204,-211],[-215,-213.6],[-226,-211.9],[-229,-209],[-237,-207.4],[-242,-206.5]],
  marc: [[-246,-207.7],[-253,-211],[-260,-224],[-266,-236],[-247,-245],[-242,-236],[-245,-230],[-251,-224],[-264,-217],[-263,-202]],
  may: [[-215,-248],[-225,-244.7],[-238,-244.7],[-245,-245],[-231,-243],[-218,-246],[-206,-250.5],[-194,-254.5]],
};

export function tourDuVoisin(terrain: Terrain, id: VoisinId) {
  const trajet = TOURS[id];
  if (!trajet) return;
  const points = trajet.map(q => terrain.proche(q, 3)).filter((q): q is P2 => !!q);
  if (points.length < 2) return;
  let index = 0, attente = 0;
  return {
    depart: points[0],
    etape(position: P2, dt: number) {
      attente -= dt;
      if (attente > 0) return [];
      index = (index + 1) % points.length;
      const but = points[index];
      // Après une balade à deux, ne pas traverser toute la ville par un
      // raccourci. Le voisin regagne son parcours par le même réseau.
      const suite = terrain.direct(position, but) ? [but] : terrain.chemin(position, but);
      attente = !suite.length ? 1 : index === 0 ? 2.8 : 0;
      return suite;
    },
  };
}

export const REVERBERES: P2[] = [
  [-474.45,-290.1],[-455.4,-291.5],[-492.5,-295.8],[-519.8,-160.9],
  [-241.7,-208.8],[-219.2,-212.3],[-204.1,-213.7],[-220.5,-249.2],[-239.7,-246.9],
];
export const CYCLES: [number,number,number][] = [
  [-466.2,-289.65,-.05],[-220.8,-212.6,.17],[-215.1,-252.1,.47],
];
export const CORBEILLES: P2[] = [[-234,-210.1],[-211.4,-213.6],[-225.3,-247.5]];

export function mobilierSurPlan(terrain:Terrain){
  for(const [x,z] of [...REVERBERES,...CORBEILLES])terrain.obstacle(x,z,.53);
  for(const [x,z,a] of CYCLES){
    for(const d of [-.65,0,.65])terrain.obstacle(x+d*Math.cos(a),z-d*Math.sin(a),.51);
  }
  for(const s of [-1,1]) for(let u=1.6;u<5.8;u+=.4) {
    terrain.obstacle(-219+s*u*Math.cos(.47)+2.14*Math.sin(.47),-253-s*u*Math.sin(.47)+2.14*Math.cos(.47),.39);
  }
}
