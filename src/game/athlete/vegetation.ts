import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export function feuillage() {
  const map = new THREE.TextureLoader().load(import.meta.env.BASE_URL+'athlete/vegetation.webp');
  map.name='saison-feuilles';
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, side: THREE.DoubleSide, alphaTest: .39, emissiveMap: map, emissive: 0x494639 };
}

// Une planche commune aux quatre essences. Les plans se croisent autour
// du tronc et les découpes projettent leur ombre sur le sol et les façades.
export function ramure(i: number, largeur: number, hauteur: number) {
  const bas = i < 2 ? .503 : .081;
  const haut = i < 2 ? .998 : .452;
  const gauche = i % 2 ? .503 : .002;
  const pieces: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 3; j++) {
    const g = new THREE.PlaneGeometry(largeur, hauteur, 4, 3);
    const uv = g.getAttribute('uv'), pos = g.getAttribute('position');
    for (let k = 0; k < uv.count; k++) {
      const u = uv.getX(k), v = uv.getY(k);
      // Courber les bords pour éviter des alignements de feuilles vus de côté.
      pos.setZ(k, largeur * (u-.5)**2 * v * (j===1 ? -.78 : .78));
      uv.setXY(k, gauche + u * .494, bas + v * (haut - bas));
    }
    g.computeVertexNormals();
    g.rotateY(j * Math.PI / 3);
    pieces.push(g.translate(0, hauteur * .5 - .08, 0));
  }
  return mergeGeometries(pieces);
}
