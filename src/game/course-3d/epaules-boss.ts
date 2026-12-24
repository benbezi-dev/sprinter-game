// Les corps de la Légende sont liés bras baissés. Au creux de l'aisselle,
// le bras et le flanc se touchent. Des sommets du maillot suivent donc
// l'humérus et son os de torsion jusqu'à 14 cm sous l'épaule (Inti).
import { MathUtils, Quaternion, Uint8BufferAttribute, Vector3 } from 'three';
import type { SkinnedMesh, MeshStandardMaterial } from 'three';
import type { Modele } from '../vedette-3d';

const doux = MathUtils.smoothstep;
const poses = new WeakMap<Modele, Vector3>();
const axe = new Vector3(), q = new Quaternion();

// Conserver les quatre os de chaque sommet. Les flancs rendent leur poids
// aux vertèbres du thorax, avec une transition vers le pli du bras. Les
// deltoïdes et biceps, portés majoritairement par l'humérus, restent libres.
function peser(peau: SkinnedMesh, hauteur: number) {
  const geo = peau.geometry;
  if (geo.hasAttribute('aAisselle')) return;
  const { position, skinWeight, skinIndex } = geo.attributes;
  const types = peau.skeleton.bones.map(b => /^spine_/.test(b.name) ? 1 :
    /^upperarm_/.test(b.name) ? 2 : /^clavicle_/.test(b.name) ? 3 : 0);
  const cibles = new Uint8BufferAttribute(position.count * 4, 4, true);
  for (let i = 0; i < position.count; i++) {
    const bas = doux(hauteur - position.getY(i), -0.02, 0.095);
    if (!bas) continue;
    let dos = 0, bras = 0, clav = 0;
    for (let j = 0; j < 4; j++) {
      const t = types[skinIndex.getComponent(i, j)], w = skinWeight.getComponent(i, j);
      if (t === 1) dos += w;
      if (t === 2) bras += w;
      if (t === 3) clav += w;
    }
    if (!(bras + clav)) continue;
    const gain = bas * doux(dos, 0.10, 0.49);
    if (!gain) continue;
    for (let j = 0; j < 4; j++) {
      const t = types[skinIndex.getComponent(i, j)], w = skinWeight.getComponent(i, j);
      const transfert = t === 1 ? (bras + 0.7 * clav) / dos : t === 2 ? -1 : t === 3 ? -0.7 : 0;
      cibles.setComponent(i, j, w * (1 + gain * transfert));
    }
  }
  geo.setAttribute('aAisselle', cibles);
}

// Le mélange à quaternions duaux garde le volume d'un genou fléchi,
// mais bombe le creux d'une aisselle. Revenir progressivement au mélange
// linéaire au pli seulement, dans la position ET la normale de peau-volume.
function brancher(m: MeshStandardMaterial, pose: Vector3) {
  const avant = m.onBeforeCompile, cle = m.customProgramCacheKey();
  m.customProgramCacheKey = () => cle + '|aisselles';
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.uniforms.uEpaules = { value: pose };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aAisselle; uniform vec3 uEpaules;')
      .replace('#include <skinbase_vertex>', `#include <skinbase_vertex>
float leve = position.z < 0.0 ? uEpaules.x : uEpaules.y;
float totalAisselle = dot(aAisselle, vec4(1.0));
vec4 poidsAisselle = skinWeight;
if (totalAisselle > 0.0 && leve > 0.0) poidsAisselle = mix(skinWeight, aAisselle / totalAisselle, leve);
#define skinWeight poidsAisselle
#ifdef PEAU_DQ
  float hauteurPli = uEpaules.z - position.y;
  float pli = smoothstep(-0.02, 0.065, hauteurPli) * (1.0 - smoothstep(0.13, 0.19, hauteurPli));
  float volume = PEAU_DQ * (1.0 - 0.90 * leve * pli * smoothstep(0.075, 0.14, abs(position.z)));
  #undef PEAU_DQ
  #define PEAU_DQ volume
#endif`);
  };
  m.needsUpdate = true;
}

function elevation(m: Modele, cote: string) {
  const bras = m.os.get('upperarm_' + cote), coude = m.os.get('lowerarm_' + cote);
  const clav = m.os.get('clavicle_' + cote), dos = m.os.get('spine_03');
  if (!bras || !coude || !clav || !dos) return 0;
  q.copy(m.repos.get(dos)!).multiply(clav.quaternion).multiply(bras.quaternion);
  // Mesurer le bras dans le thorax pour ignorer l'inclinaison du coureur.
  const y = axe.copy(coude.position).normalize().applyQuaternion(q).y;
  return doux(y, -0.70, 0.22);
}

export function soutenirDorsaux(m: Modele, entree: boolean) {
  let pose = poses.get(m);
  if (!pose) {
    if (!entree) return;
    const v = new Vector3();
    m.racine.traverse(o => {
      const peau = o as SkinnedMesh;
      if (!peau.isSkinnedMesh || peau.name.startsWith('pointe_') || Array.isArray(peau.material)) return;
      const i = peau.skeleton.bones.findIndex(b => b.name === 'upperarm_l');
      if (i < 0) return;
      v.z = axe.setFromMatrixPosition(peau.skeleton.boneInverses[i].clone().invert()).y;
      peser(peau, v.z);
      brancher(peau.material as MeshStandardMaterial, v);
    });
    poses.set(m, v);
    pose = v;
  }
  pose.x = entree ? elevation(m, 'l') : 0;
  pose.y = entree ? elevation(m, 'r') : 0;
}
