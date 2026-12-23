import * as THREE from 'three';

export type Semelle = { peau: THREE.SkinnedMesh; os: THREE.Bone; pts: THREE.Vector3[] };

/** Les sommets les plus avances d'un maillage dans 26 directions : son enveloppe, en peu de points. `parmi` : ceux-la seulement. */
export function extremes(geo: THREE.BufferGeometry, parmi?: number[]): THREE.Vector3[] {
  const pos = geo.getAttribute('position'),
    v = new THREE.Vector3(),
    vus = new Set<number>();
  const n = parmi ? parmi.length : pos.count;
  if (!n) return [];
  for (let dx = -1; dx <= 1; dx++)
    for (let dy = -1; dy <= 1; dy++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dy && !dz) continue;
        let mieux = -Infinity,
          qui = 0;
        for (let j = 0; j < n; j++) {
          const i = parmi ? parmi[j] : j;
          const d = pos.getX(i) * dx + pos.getY(i) * dy + pos.getZ(i) * dz;
          if (d > mieux) {
            mieux = d;
            qui = i;
          }
        }
        vus.add(qui);
      }
  return [...vus].map((i) => v.fromBufferAttribute(pos, i).clone());
}
/** Les semelles d'un corps sans pointes (un boss de la Legende, une vedette : pieds nus ou chausses dans son maillage) :
 *  les sommets que l'os de chaque pied porte le plus, ramenes a leur enveloppe dans le repere de cet os. */
export function semellesDuMaillage(copie: THREE.Object3D): Semelle[] {
  const out: Semelle[] = [];
  copie.traverse((o: any) => {
    if (!o.isSkinnedMesh) return;
    const si = o.geometry.getAttribute('skinIndex'),
      sw = o.geometry.getAttribute('skinWeight');
    if (!si || !sw) return;
    for (const nom of ['foot_l', 'foot_r']) {
      const io = o.skeleton.bones.findIndex((b: THREE.Bone) => b.name === nom);
      if (io < 0) continue;
      const siens: number[] = [];
      for (let i = 0; i < si.count; i++) {
        let k0 = 0;
        for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k;
        if (si.getComponent(i, k0) === io && sw.getComponent(i, k0) > 0.5) siens.push(i);
      }
      const versOs = new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[io], o.bindMatrix);
      const pts = extremes(o.geometry, siens).map((q) => q.applyMatrix4(versOs));
      if (pts.length) out.push({ peau: o, os: o.skeleton.bones[io], pts });
    }
  });
  return out;
}
