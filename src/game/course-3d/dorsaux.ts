import { MathUtils, Vector3, type Object3D, type SkinnedMesh } from 'three';

type Point = { p: Vector3; voisins: Set<Point>; bras: number; dos: number };
// Les bras au repos touchent parfois le flanc. Mesurer sur les triangles,
// jamais à travers le vide entre les deux surfaces.
function distances(points: Point[], zone: 'bras' | 'dos') {
  const file = points.filter((v) => v[zone] === 0);
  for (let i = 0; i < file.length; i++) {
    const v = file[i];
    for (const n of v.voisins) {
      const d = v[zone] + v.p.distanceTo(n.p);
      if (d < n[zone] - 1e-5) {
        n[zone] = d;
        file.push(n);
      }
    }
  }
}

// Une fois par modèle Meshy, avant de cloner les coureurs.
export function stabiliserDos(source: Object3D) {
  source.traverse((o) => {
    const mesh = o as SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const { skinIndex: indices, skinWeight: poids, position } = mesh.geometry.attributes;
    const triangles = mesh.geometry.index;
    if (!indices || !poids || !triangles) return;
    const { bones, boneInverses } = mesh.skeleton;
    const joint = (nom: string) => {
      const i = bones.findIndex((b) => b.name === nom);
      if (i >= 0) return new Vector3().setFromMatrixPosition(boneInverses[i].clone().invert());
    };
    const gauche = joint('upperarm_l'),
      droite = joint('upperarm_r');
    if (!gauche || !droite) return;
    const centre = gauche.clone().lerp(droite, 0.5),
      rayon = gauche.distanceTo(centre);
    if (rayon < 1e-4) return;
    const roles = bones.map((b) => (/^upperarm_/.test(b.name) ? 1 : /^spine_/.test(b.name) ? 2 : 0));
    const v = new Vector3(),
      carte = new Map<string, Point>(),
      sommets: Point[] = [];
    for (let i = 0; i < poids.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).sub(centre).divideScalar(rayon);
      const z = Math.abs(v.z);
      if (v.y > 0.2 || v.y < -1.32 || z < 0.24 || z > 1.45) continue;
      // Souder virtuellement les points dupliqués aux coutures UV.
      const k = v
        .toArray()
        .map((x) => Math.round(x * 10000))
        .join('/');
      let point = carte.get(k);
      if (!point) {
        let bras = 0,
          dos = 0;
        for (let j = 0; j < 4; j++) {
          const role = roles[indices.getComponent(i, j)];
          if (role === 1) bras += poids.getComponent(i, j);
          if (role === 2) dos += poids.getComponent(i, j);
        }
        point = {
          p: v.clone(),
          voisins: new Set(),
          bras: z > 1.1 || (v.y < -0.93 && bras > dos) ? 0 : Infinity,
          dos: z < 0.53 || (v.y < -0.93 && dos > bras) ? 0 : Infinity,
        };
        carte.set(k, point);
      }
      sommets[i] = point;
    }
    for (let i = 0; i < triangles.count; i++) {
      const a = sommets[triangles.getX(i)],
        b = sommets[triangles.getX(i % 3 === 2 ? i - 2 : i + 1)];
      if (a && b) {
        a.voisins.add(b);
        b.voisins.add(a);
      }
    }
    const points = [...carte.values()];
    // Les peaux dont les poids du bras traversent le milieu du dos sont
    // déjà très diffusées. Préserver leur fondu sous le bras.
    const diffuse = sommets.some(
      ({ p }, i) =>
        Math.abs(p.z) < 0.43 &&
        p.y < -0.6 &&
        [0, 1, 2, 3].some((j) => roles[indices.getComponent(i, j)] === 1 && poids.getComponent(i, j) > 0.04),
    );
    distances(points, 'bras');
    distances(points, 'dos');
    sommets.forEach(({ p, bras, dos }, i) => {
      if (!Number.isFinite(bras + dos)) return;
      let a = 0,
        d = 0;
      for (let j = 0; j < 4; j++) {
        const role = roles[indices.getComponent(i, j)];
        if (role === 1) a += poids.getComponent(i, j);
        if (role === 2) d += poids.getComponent(i, j);
      }
      if (a < 0.001 || d < 0.001) return;
      // Le creux de l'aisselle suit surtout le buste. Conserver la clavicule,
      // le deltoïde et le partage du vrillage entre les deux os du bras.
      const procheBras = MathUtils.smoothstep(dos - bras, -0.22, 0.29);
      const part = (1 - MathUtils.smoothstep(p.y, -0.47, 0.12)) * (1 - MathUtils.smoothstep(Math.abs(p.z), 0.8, 1.08));
      const transfert =
        (diffuse ? 0.22 : 1) *
        part *
        MathUtils.smoothstep(p.y, -1.12, -0.91) *
        MathUtils.smoothstep(a, 0.04, 0.22) *
        Math.max(
          -d * MathUtils.smoothstep(a, 0.24, 0.49),
          a - (a + d) * procheBras * (0.55 + 0.45 * MathUtils.smoothstep(a, 0.14, 0.53)),
        ) *
        0.78;
      for (let j = 0; j < 4; j++) {
        const role = roles[indices.getComponent(i, j)];
        if (role)
          poids.setComponent(i, j, poids.getComponent(i, j) * (role === 1 ? 1 - transfert / a : 1 + transfert / d));
      }
    });
  });
}
