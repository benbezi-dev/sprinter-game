// Les entrées descendent jusqu'au genou à terre. Le point de contact peut être
// le bord d'une pointe, un orteil plié ou le genou, même sur une seule image.
import { Euler, Matrix4, Quaternion } from 'three';
import type { SkinnedMesh } from 'three';
import type { Corps } from './corps';

// Repère anatomique des 15 rigs Mixamo au repos. Les tibias sont parallèles
// à +Y et les avant-pieds pointent vers +X, mais les axes locaux des deux os
// foot diffèrent. On contrôle donc l'écart au repos dans la base du tibia.
// La rotation du genou et celle du corps en vol ne consomment aucune amplitude.
const cheville = new Quaternion(), inverse = new Quaternion(), neutre = new Quaternion();
const angles = new Euler();
const rad = Math.PI / 180;

// Butée souple en fin de course. En dessous du seuil, la capture reste intacte.
// Au seuil la pente vaut 1, puis elle tend vers zéro sans arrêt sec.
function butee(angle: number, seuil: number, limite: number): number {
  const d = Math.abs(angle) - seuil * rad;
  if (d <= 0) return angle;
  const marge = (limite - seuil) * rad;
  return Math.sign(angle) * (seuil * rad + marge * Math.tanh(d / marge));
}

function articulerCheville(c: Corps, cote: 'l' | 'r') {
  const m = c.m;
  const tibia = m.os.get('calf_' + cote), pied = m.os.get('foot_' + cote);
  if (!tibia || !pied || pied.parent !== tibia) return;
  const rt = m.repos.get(tibia), rp = m.repos.get(pied);
  if (!rt || !rp) return;
  // R_tibia(repos) · R_pied(local) · R_pied(repos)⁻¹ = identité pied à plat.
  cheville.copy(rt).multiply(pied.quaternion).multiply(inverse.copy(rp).invert()).normalize();
  angles.setFromQuaternion(cheville, 'YXZ');
  const interieur = cote === 'l' ? angles.x < 0 : angles.x > 0;
  const inclinaison = interieur ? butee(angles.x, 16, 25) : butee(angles.x, 10, 17);
  const torsion = butee(angles.y, 14, 23);
  // Z positif ramène la pointe vers le tibia, Z négatif allonge le pied.
  const flexion = angles.z > 0 ? butee(angles.z, 26, 36) : butee(angles.z, 45, 55);
  if (inclinaison === angles.x && torsion === angles.y && flexion === angles.z) return;
  cheville.setFromEuler(angles.set(inclinaison, torsion, flexion, 'YXZ'));
  // Même combinées, les trois rotations ne doivent pas retourner la cheville.
  const amplitude = neutre.angleTo(cheville);
  if (amplitude > 51 * rad) cheville.slerp(neutre, 1 - butee(amplitude, 51, 55) / amplitude);
  pied.quaternion.copy(rt).invert().multiply(cheville).multiply(rp).normalize();
}

type Zone = {
  peau: SkinnedMesh;
  points: Float32Array;
  os: Uint16Array;
  poids: Float32Array;
  hauteurs: Float64Array;
};
type Appuis = { semelles: Corps['semelles']; zones: Zone[] };
const cache = new WeakMap<Corps, Appuis>();

function preparer(c: Corps): Appuis {
  const zones: Zone[] = [];
  c.m.racine.traverse(obj => {
    const peau = obj as SkinnedMesh;
    if (!peau.isSkinnedMesh) return;
    const { position, skinIndex, skinWeight } = peau.geometry.attributes;
    if (!position || !skinIndex || !skinWeight) return;
    const pointe = /^pointe_[lr]$/.test(peau.name);
    const membres = peau.skeleton.bones.map(b => /^(foot|ball|calf)_/.test(b.name));
    const sommets: number[] = [];
    for (let i = 0; i < position.count; i++) {
      if (pointe) { sommets.push(i); continue; }
      for (let j = 0; j < 4; j++) {
        if (membres[skinIndex.getComponent(i, j)] && skinWeight.getComponent(i, j) > 0) {
          sommets.push(i);
          break;
        }
      }
    }
    const n = sommets.length;
    if (!n) return;
    const points = new Float32Array(3 * n);
    const os = new Uint16Array(4 * n), poids = new Float32Array(4 * n);
    for (let i = 0; i < n; i++) {
      const v = sommets[i];
      points[3 * i] = position.getX(v);
      points[3 * i + 1] = position.getY(v);
      points[3 * i + 2] = position.getZ(v);
      // Garder les quatre influences, y compris celles de la cuisse au genou.
      for (let j = 0; j < 4; j++) {
        os[4 * i + j] = 4 * skinIndex.getComponent(v, j);
        poids[4 * i + j] = skinWeight.getComponent(v, j);
      }
    }
    zones.push({ peau, points, os, poids, hauteurs: new Float64Array(4 * membres.length) });
  });
  const appuis = { zones, semelles: c.semelles };
  cache.set(c, appuis);
  return appuis;
}

const monde = new Matrix4(), matrice = new Matrix4();
function plusBas({ peau, points, os, poids, hauteurs }: Zone) {
  // Même déformation que SkinnedMesh.applyBoneTransform, en ne calculant que
  // la coordonnée Z du stade. Aucune allocation par sommet ou par image.
  const { bones, boneInverses } = peau.skeleton;
  monde.multiplyMatrices(peau.matrixWorld, peau.bindMatrixInverse);
  for (let i = 0; i < bones.length; i++) {
    const a = matrice.multiplyMatrices(monde, bones[i].matrixWorld)
      .multiply(boneInverses[i]).multiply(peau.bindMatrix).elements;
    hauteurs[4 * i] = a[2];
    hauteurs[4 * i + 1] = a[6];
    hauteurs[4 * i + 2] = a[10];
    hauteurs[4 * i + 3] = a[14];
  }
  let bas = Infinity;
  for (let p = 0, k = 0; p < points.length; p += 3, k += 4) {
    const x = points[p], y = points[p + 1], z = points[p + 2];
    let h = 0;
    for (let j = k; j < k + 4; j++) {
      const w = poids[j];
      if (!w) continue;
      const b = os[j];
      h += w * (hauteurs[b] * x + hauteurs[b + 1] * y + hauteurs[b + 2] * z + hauteurs[b + 3]);
    }
    if (h < bas) bas = h;
  }
  return bas;
}

// Fin de la descente dans les plans de legende/entrees.ts. Les autres clips
// gardent toujours un appui, même pendant le lever depuis un genou.
const reception: Record<string, number> = { descente: 1.5, nuage: 1.25, fil: 2.6, astre: 2.9 };

/** Après l'IK, articuler les chevilles puis poser les contacts réels du maillage sur la piste. */
export function poserAppuisBoss(c: Corps, sol: number, cle: string, t: number) {
  articulerCheville(c, 'l');
  articulerCheville(c, 'r');
  const contact = reception[cle] ?? 0;
  if (t < contact - 0.3) return;
  // Quand les pointes arrivent en retard, poserLeCorps remplace les semelles.
  const ancien = cache.get(c);
  const appuis = ancien && ancien.semelles === c.semelles ? ancien : preparer(c);
  c.m.racine.updateMatrixWorld(true);
  let bas = Infinity;
  for (const zone of appuis.zones) bas = Math.min(bas, plusBas(zone));
  if (!Number.isFinite(bas)) return;
  const ecart = sol + 0.001 - bas;
  // Toujours sortir une semelle de la piste. Dans les 300 dernières ms de vol,
  // fondre seulement le rappel vers le bas pour amortir la prise de contact.
  const u = t < contact && ecart < 0 ? 1 - (contact - t) / 0.3 : 1;
  c.m.racine.matrix.elements[14] += ecart * u * u * (3 - 2 * u);
  c.m.racine.matrixWorldNeedsUpdate = true;
}
