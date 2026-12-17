import * as T from 'three';
import { chargeurGLTF } from '../chargeur-gltf';
import type { P2 } from './plan-ville';

// Les modèles de la course sont en Z vertical, la ville est en Y vertical.
export function batimentDuParc(parent: T.Object3D, type: 'halle' | 'tribune', x: number, z: number, angle: number) {
  const tribune = type === 'tribune';
  const g = new T.Group();
  g.position.set(x, 0.12, z);
  g.rotation.y = angle;
  parent.add(g);
  const h = tribune ? 9.5 : 10.2;
  const provisoire = new T.Mesh(
    new T.BoxGeometry(tribune ? 25.3 : 105, h, tribune ? 9.9 : 58),
    new T.MeshStandardMaterial({ color: 0xc2cbd2 }),
  );
  provisoire.position.y = h / 2;
  g.add(provisoire);
  let actif = true;
  chargeurGLTF().load(
    import.meta.env.BASE_URL + 'modeles/' + (tribune ? 'amsalem/tribune.glb' : 'salle/exterieur.glb'),
    (gl) => {
      if (!actif) {
        liberer(gl.scene);
        return;
      }
      g.remove(provisoire);
      liberer(provisoire);
      gl.scene.rotation.x = -Math.PI / 2;
      if (tribune) gl.scene.scale.set(1, 0.81, 0.72);
      else gl.scene.scale.set(1.05, 1, 0.84);
      gl.scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.receiveShadow = true;
          const mat = m.material;
          mat.roughness = 0.85;
          mat.metalness = 0.05;
          if (mat.emissive && mat.map) {
            mat.emissiveMap = mat.map;
            mat.emissive.setRGB(0.22, 0.22, 0.22);
          }
        }
      });
      g.add(gl.scene);
    },
    undefined,
    () => {
      /* conserver le volume à son emprise en cas d'échec du GLB */
    },
  );
  return {
    dispose() {
      actif = false;
      g.removeFromParent();
      liberer(g);
    },
  };
}

function liberer(g: T.Object3D) {
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
        m.dispose();
      }
    }
  });
}

export function amenagerParc(parent: T.Group, P: (a: number, n: number) => P2) {
  const [x, z] = P(0, 0),
    [x1, z1] = P(1, 0);
  const parc = new T.Group();
  parc.position.set(x, 0, z);
  parc.rotation.y = -Math.atan2(z1 - z, x1 - x);
  parent.add(parc);
  // Côtes en mètres, relevées sur le grand axe des deux terrains de la carte.
  const tribune = batimentDuParc(parc, 'tribune', 0.15, 67.3, 0);
  const halle = batimentDuParc(parc, 'halle', -146, 87.5, 0);
  const pieces: { x: number; y: number; z: number; l: number; h: number; p: number; c: number }[] = [];
  const bloc = (x: number, y: number, z: number, l: number, h: number, p: number, c: number) =>
    pieces.push({ x, y, z, l, h, p, c });
  const blanc = 0xfaf8ee,
    gris = 0x65727a;
  // Deux buts, garde-corps et lignes de projecteurs aux extrémités des lignes droites.
  for (const s of [-1, 1]) {
    for (const cote of [-1, 1]) {
      bloc(52.5 * s, 1.34, 3.66 * cote, 0.13, 2.44, 0.13, blanc);
      const a = s * 43,
        n = cote > 0 ? 51 : -64;
      bloc(a, 11, n, 0.34, 22, 0.34, gris);
      bloc(a, 22, n, 4, 2, 0.52, gris);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++) bloc(a - 1.6 + i * 0.8, 21.53 + j * 0.96, n - 0.31 * cote, 0.67, 0.82, 0.16, blanc);
    }
    bloc(52.5 * s, 2.56, 0, 0.13, 0.13, 7.44, blanc);
    // Les deux accès engazonnés à la tribune.
    for (let i = 0; i < 36; i++) {
      const h = 3.1 * (1 - i / 36);
      bloc(s * (12.9 + i * 0.51), h / 2, 68, 0.53, h, 9, 0x78a657);
      bloc(s * (12.9 + i * 0.51), h + 0.08, 69, 0.53, 0.16, 1.8, 0xbeb9ac);
    }
    bloc(0, 1.04, s > 0 ? 48 : -62, 94, 0.08, 0.08, 0x26373e);
    for (let i = -46; i <= 46; i += 2) bloc(i, 0.58, s > 0 ? 48 : -62, 0.064, 0.99, 0.064, 0x26373e);
  }
  // Terrain annexe, derrière la tribune.
  const annexe = 132;
  bloc(78, 0.115, annexe, 115, 0.04, 71, 0x457a58);
  for (let i = 0; i < 16; i++) bloc(-49.2 + i * 6.56, 0.09, 0, 6.56, 0.04, 67.9, i % 2 ? 0x4c904b : 0x589853);
  for (const s of [-1, 1]) {
    bloc(78, 0.16, annexe + s * 34, 106, 0.035, 0.15, blanc);
    bloc(78 + s * 53, 0.16, annexe, 0.15, 0.035, 68, blanc);
    for (const t of [-1, 1]) {
      bloc(78 + s * 53, 1.34, annexe + 3.66 * t, 0.13, 2.44, 0.13, blanc);
      bloc(78 + s * 44.75, 0.16, annexe + 20.16 * t, 16.5, 0.035, 0.15, blanc);
    }
    bloc(78 + s * 53, 2.56, annexe, 0.14, 0.14, 7.44, blanc);
    bloc(78 + s * 36.5, 0.16, annexe, 0.16, 0.035, 40.32, blanc);
  }
  bloc(78, 0.16, annexe, 0.15, 0.035, 68, blanc);
  const cercle = new T.Mesh(new T.RingGeometry(9.07, 9.23, 64), new T.MeshBasicMaterial({ color: blanc }));
  cercle.rotation.x = -Math.PI / 2;
  cercle.position.set(78, 0.17, annexe);
  parc.add(cercle);
  // Les deux courts de la Voie Lactée et le skatepark derrière la tribune.
  const local = (u: number, v: number): P2 => [
    (u - x) * Math.cos(parc.rotation.y) - (v - z) * Math.sin(parc.rotation.y),
    (v - z) * Math.cos(parc.rotation.y) + (u - x) * Math.sin(parc.rotation.y),
  ];
  const [a0, n0] = local(-1056, -115);
  for (const k of [-1, 1]) {
    const n = n0 + 8.8 * k;
    bloc(a0, 0.115, n, 34, 0.08, 17, 0xbe6544);
    bloc(a0, 0.66, n, 0.09, 1, 13, 0x525654);
    for (const t of [-1, 1]) {
      bloc(a0, 0.17, n + t * 5.49, 23.77, 0.02, 0.1, blanc);
      bloc(a0 + t * 11.88, 0.17, n, 0.1, 0.02, 11, blanc);
      bloc(a0 + t * 6.4, 0.17, n, 0.1, 0.02, 11, blanc);
    }
  }
  const [sk, nk] = local(-1078, 161);
  const piste = new T.Mesh(new T.CylinderGeometry(1, 1, 0.22, 18), new T.MeshStandardMaterial({ color: 0xd9d5c9 }));
  piste.scale.set(15, 1, 23);
  piste.position.set(sk, 0.03, nk);
  parc.add(piste);
  for (const u of [-1, 1]) {
    const rampe = new T.Mesh(new T.BoxGeometry(6, 0.4, 10), new T.MeshStandardMaterial({ color: 0xbbc5c6 }));
    rampe.position.set(sk + 9 * u, 0.94, nk);
    rampe.rotation.z = u * 0.29;
    parc.add(rampe);
  }
  bloc(sk, 0.67, nk, 0.1, 0.1, 7, gris);
  // Accès du Parc des sports et parking nord, relevé sur l'orthophoto IGN.
  const parking = new T.Group();
  parking.position.set(-963, 0.1, -26);
  parking.rotation.y = -0.17;
  parent.add(parking);
  const sol = new T.Mesh(new T.BoxGeometry(83, 0.055, 26), new T.MeshStandardMaterial({ color: 0x78797e }));
  parking.add(sol);
  const lignes = new T.InstancedMesh(
    new T.BoxGeometry(0.09, 0.02, 5),
    new T.MeshStandardMaterial({ color: blanc }),
    96,
  );
  for (let i = 0; i < 96; i++)
    lignes.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(((i % 32) - 15.5) * 2.52, 0.045, [-9, -3.6, 9][Math.floor(i / 32)]),
    );
  parking.add(lignes);
  // Haie basse derrière les sautoirs, tapis et montants.
  bloc(0, 0.82, -66, 104, 1.6, 1.8, 0x39744b);
  for (const a of [-20, 36]) {
    bloc(a, 0.5, -58.76, 5.8, 0.72, 4.5, 0x398bd6);
    for (const t of [-1, 1]) bloc(a, 2.7, -58.76 + t * 2.35, 0.105, 5.4, 0.105, blanc);
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), pieces.length);
  pieces.forEach(({ x, y, z, l, h, p, c }, i) => {
    mesh.setMatrixAt(i, new T.Matrix4().makeScale(l, h, p).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(c));
  });
  mesh.receiveShadow = true;
  parc.add(mesh);
  return () => {
    tribune.dispose();
    halle.dispose();
  };
}
