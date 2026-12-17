import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hasardLocal } from './plan-ville';
type Point = [number, number];
type Pose = [number, number, number, number];

// Les fenêtres sont entières, même sur les pignons courts. Les vitrines
// occupent un bandeau indépendant du nombre d'étages.
export function facade(c: CanvasRenderingContext2D, boutique: boolean) {
  const rand = hasardLocal(789);
  const rect = (couleur: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = couleur;
    c.fillRect(x, y, w, h);
  };
  rect('#f4f2eb', 0, 0, 512, 384);
  if (boutique) {
    for (let y = 0; y < 384; y += 14)
      for (let x = -24; x < 512; x += 48)
        rect(['#a35c46', '#c37958', '#b96c4c', '#b56750'][Math.floor(rand() * 4)], x + (y % 28 ? 24 : 0), y, 46, 13);
  } else {
    for (let i = 0; i < 6800; i++) rect('#75634711', rand() * 512, rand() * 384, 2, 2);
    rect('#bcb7ad', 0, 0, 512, 5);
    rect('#ffffff', 0, 5, 512, 10);
    rect('#8c877f', 0, 370, 512, 14);
  }
  for (const x of boutique ? [42, 264] : [64, 304]) {
    const y = boutique ? 96 : 104,
      h = boutique ? 268 : 200,
      w = boutique ? 206 : 144;
    rect('#918e86', x - 11, y - 11, w + 22, h + 22);
    rect('#fcfbf6', x - 9, y - 9, w + 18, h + 18);
    rect('#253744', x - 4, y - 4, w + 8, h + 8);
    const g = c.createLinearGradient(x, y, x + w * 0.35, y + h);
    g.addColorStop(0, '#1c3447');
    g.addColorStop(0.24, '#6392ad');
    g.addColorStop(0.55, '#8fb9ce');
    g.addColorStop(1, '#24394a');
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    for (let i = 0; i < w; i += 12) {
      const haut = h * (0.12 + rand() * 0.16);
      rect('#152a3980', x + i, y + h - haut, 12, haut);
    }
    rect('#ffffff30', x + 6, y + 5, w * 0.18, h - 10);
    rect('#0c2231', x - 2, y + 42, w + 4, 7);
    rect('#233644', x + w / 2 - 3, y, 6, h);
    if (!boutique) {
      for (const u of [x - 46, x + w + 16]) {
        rect('#31505a', u, y - 8, 30, h + 16);
        for (let v = y; v < y + h; v += 10) rect('#53737a', u + 4, v, 22, 4);
      }
      rect('#716f68', x - 16, y + h + 11, w + 32, 14);
      rect('#fffdf4', x - 16, y + h + 8, w + 32, 8);
    } else {
      rect('#101e27', x - 6, y + h - 36, w + 12, 42);
      rect('#ecdcb0', x + 8, y + 138, 5, 34);
    }
  }
  if (boutique) {
    rect('#203840', 0, 0, 512, 81);
    rect('#f8cd7a', 0, 68, 512, 3);
    c.textAlign = 'center';
    c.fillStyle = '#ffedcd';
    c.font = 'bold 34px system-ui';
    for (let i = 12; i < 504; i += 26) rect(i % 52 === 12 ? '#a25341' : '#f3d9ac', i, 6, 26, 54);
    rect('#343733', 0, 365, 512, 19);
  }
}

export function grain(c: CanvasRenderingContext2D, type: 'pelouse' | 'bitume' | 'pavage' | 'ardoise') {
  const rand = hasardLocal(132);
  c.fillStyle = '#ecece9';
  c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 36000; i++) {
    c.fillStyle = rand() > 0.5 ? '#ffffff80' : '#18222a26';
    c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, type === 'pelouse' ? rand() * 6 : 1 + rand() * 2);
  }
  if (type === 'pavage' || type === 'ardoise') {
    const u = type === 'pavage' ? 64 : 24;
    for (let y = 0; y < 512; y += u)
      for (let x = -u; x < 512; x += 2 * u) {
        const a = x + (y % (2 * u) ? u : 0);
        c.fillStyle = 'rgba(25,27,30,' + rand() * 0.12 + ')';
        c.fillRect(a, y, 2 * u, u);
        c.strokeStyle = '#363e4566';
        c.lineWidth = 1.5;
        c.strokeRect(a, y, 2 * u, u);
        c.fillStyle = '#ffffffaa';
        c.fillRect(a + 2, y + 2, 2 * u - 4, 2);
      }
  }
}

// Un seul lot par type et par secteur. Un banc, son bac à fleurs et ses
// montants partagent donc le même appel de dessin.
function lot(scene: THREE.Group, pieces: THREE.BufferGeometry[], poses: Pose[]) {
  const modele = mergeGeometries(pieces);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, flatShading: true });
  const groupes = new Map<string, Pose[]>();
  for (const p of poses) {
    const cle = Math.floor(p[0] / 140) + ',' + Math.floor(p[1] / 140);
    if (!groupes.has(cle)) groupes.set(cle, []);
    groupes.get(cle)!.push(p);
  }
  const m = new THREE.Matrix4();
  for (const local of groupes.values()) {
    const objet = new THREE.InstancedMesh(modele, mat, local.length);
    local.forEach(([x, z, a, k], i) => {
      m.makeRotationY(a)
        .scale(new THREE.Vector3(k, k, k))
        .setPosition(x, 0.12, z);
      objet.setMatrixAt(i, m);
    });
    objet.castShadow = true;
    objet.receiveShadow = true;
    scene.add(objet);
  }
}

function piece(g: THREE.BufferGeometry, couleur: string, x: number, y: number, z: number) {
  const geo = g.index ? g.toNonIndexed() : g;
  const n = geo.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  const teinte = new THREE.Color(couleur);
  for (let i = 0; i < n; i++) teinte.toArray(col, 3 * i);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo.translate(x, y, z);
}
const bloc = (x: number, y: number, z: number, w: number, h: number, d: number, c: string) =>
  piece(new THREE.BoxGeometry(w, h, d), c, x, y, z);

export function planter(scene: THREE.Group, arbres: Point[], bancs: Pose[]) {
  const rand = hasardLocal(572);
  const feuillages = [
    ['#30593a', '#4d8546', '#87b24d', '#aacd6e'],
    ['#325e48', '#458557', '#669d65', '#8dc37b'],
    ['#974729', '#c76632', '#ea933e', '#ffbe55'],
  ];
  const lots: Pose[][] = [[], [], []];
  for (const [x, z] of arbres) {
    const i = rand();
    lots[i < 0.47 ? 0 : i < 0.86 ? 1 : 2].push([x, z, rand() * 6.28, 0.8 + rand() * 0.48]);
  }
  feuillages.forEach((f, i) => {
    const pieces = [piece(new THREE.CylinderGeometry(0.11, 0.26, 3.8, 7), '#644637', 0, 1.9, 0)];
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4,
        x = Math.cos(a),
        z = Math.sin(a);
      pieces.push(
        piece(new THREE.CylinderGeometry(0.065, 0.14, 2, 5).rotateZ(-0.62).rotateY(-a), '#624538', x * 0.55, 2.77, z * 0.55),
      );
      const k = 1.2 + rand() * 0.55;
      pieces.push(
        piece(new THREE.IcosahedronGeometry(k, 0).scale(1, i === 1 ? 1.52 : 1, 1), f[j % 2], x, 3.9 + rand() * 0.45, z),
      );
      pieces.push(
        piece(new THREE.IcosahedronGeometry(k * 0.9, 0), f[1 + (j % 2)], x * 0.86, 4.92 + rand() * 0.56, z * 0.86),
      );
    }
    pieces.push(piece(new THREE.IcosahedronGeometry(1.48, 1), f[3], 0, 5.72, 0));
    lot(scene, pieces, lots[i]);
  });
  const siege: THREE.BufferGeometry[] = [];
  for (const x of [-0.8, 0.8]) {
    siege.push(bloc(x, 0.26, 0, 0.09, 0.52, 0.51, '#26343a'), bloc(x, 0.67, -0.23, 0.07, 0.63, 0.08, '#26343a'));
  }
  for (let j = 0; j < 4; j++) siege.push(bloc(0, 0.52, j * 0.14 - 0.2, 2, 0.065, 0.123, '#c48046'));
  for (let j = 0; j < 3; j++) siege.push(bloc(0, 0.66 + j * 0.133, -0.235, 2, 0.112, 0.064, '#d39251'));
  siege.push(bloc(1.52, 0.25, 0, 0.78, 0.5, 0.75, '#adb5b1'), bloc(1.52, 0.53, 0, 0.68, 0.12, 0.65, '#35593c'));
  for (let j = 0; j < 17; j++)
    siege.push(
      piece(
        new THREE.IcosahedronGeometry(0.095, 0),
        ['#f5ac37', '#b3214f', '#fffde3'][j % 3],
        1.22 + 0.6 * rand(),
        0.59 + rand() * 0.15,
        rand() * 0.57 - 0.29,
      ),
    );
  lot(scene, siege, bancs);
}

// Une entrée en retrait, son perron et la marquise au-dessus des vitrages.
export function entrees(scene: THREE.Group, poses: Pose[]) {
  const cadre = [
    bloc(0, 0.1, 0.38, 2.4, 0.15, 0.78, '#ddc9ac'),
    bloc(0, 1.28, 0.07, 2.24, 2.5, 0.18, '#ece3cd'),
    bloc(0, 1.25, 0.17, 1.84, 2.26, 0.06, '#193844'),
    bloc(0, 2.62, 0.46, 2.85, 0.17, 1.17, '#ac5936'),
    bloc(0, 2.48, 0.46, 2.75, 0.12, 1.12, '#fcdfb0'),
    bloc(0, 2.39, 0.38, 1, 0.04, 0.32, '#fff6d5'),
  ];
  for (const signe of [-1, 1]) {
    cadre.push(
      bloc(signe * 0.48, 1.45, 0.206, 0.77, 1.65, 0.025, '#527989'),
      bloc(signe * 0.15, 1.09, 0.25, 0.043, 0.48, 0.06, '#f8c575'),
      bloc(signe * 1.08, 1.28, 0.21, 0.15, 2.4, 0.3, '#78442d'),
    );
  }
  lot(scene, cadre, poses);
}
