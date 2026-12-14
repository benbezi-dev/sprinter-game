// LA PEAU GARDE SON VOLUME AUX ARTICULATIONS (3/12/2026). Le skinning lineaire de three (LBS : la moyenne ponderee
// des matrices des os) ecrase la jambe pliee : a 147 degres de flexion (All_Night_Dance, t = 1,5 s) la cuisse
// s'aplatissait au-dessus de la rotule et la texture s'etirait — l'ecrasement « papillote » du LBS. La jambe de
// retour d'un sprinter plie a 120-140 degres : on le voyait en course.
//
// Ici, le skinning a QUATERNIONS DUAUX (DQS, Kavan et al. 2008), par injection dans le vertex shader : chaque matrice
// d'os (lue dans boneTexture, comme three) est ramenee au repere de l'objet, decoupee en une rotation, une translation
// et un reste d'echelle (decomposition QR : la rotation Q, le triangle U), convertie en quaternion dual ; on melange
// les quaternions duaux (au lieu des matrices), puis on applique l'echelle melangee lineairement AVANT la partie
// rigide (le traitement de l'echelle de Kavan). Un os sans echelle donne U = identite : c'est le DQS pur ; un seul os
// porteur : exactement le resultat du LBS. Les normales tournent avec la meme rotation duale (cofacteurs de U pour
// l'echelle). Pas de texture en plus : tout se calcule par sommet, depuis boneTexture.
//
// Compose avec les autres onBeforeCompile du corps (lisere, porterAuDessus, tenueTripo, ceinture, dossard...) quel que
// soit l'ordre ou ils sont poses : le materiau garde la chaine de ses auteurs, et l'injection se fait une fois, a la
// toute fin, apres eux. La cle de programme reste celle qu'ils ont donnee, suffixee.
//   ?peau=lbs : coupe (le skinning de three, tel quel).
// Limites : l'ombre portee reste calculee en LBS (materiau de profondeur interne de three, quelques millimetres a la
// rotule) ; le DQS bombe un peu le pli en flexion profonde, c'est le prix du volume.

import * as THREE from 'three';
import { Q } from './reglages';

export const PEAU_LBS = Q.get('peau') === 'lbs';
/** Part du DQS dans la peau (1 : DQS pur ; 0,5 : moitie LBS, moitie DQS). */
const PART_DQ = 1;

const FONCTIONS = /* glsl */`
#ifdef USE_SKINNING
// le quaternion (x, y, z, w) d'une matrice de rotation (colonnes : m[c][r])
vec4 pvQuat(mat3 m) {
  float tr = m[0][0] + m[1][1] + m[2][2];
  if (tr > 0.0) {
    float s = 0.5 / sqrt(tr + 1.0);
    return vec4((m[1][2] - m[2][1]) * s, (m[2][0] - m[0][2]) * s, (m[0][1] - m[1][0]) * s, 0.25 / s);
  } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
    float s = 2.0 * sqrt(1.0 + m[0][0] - m[1][1] - m[2][2]);
    return vec4(0.25 * s, (m[1][0] + m[0][1]) / s, (m[2][0] + m[0][2]) / s, (m[1][2] - m[2][1]) / s);
  } else if (m[1][1] > m[2][2]) {
    float s = 2.0 * sqrt(1.0 + m[1][1] - m[0][0] - m[2][2]);
    return vec4((m[1][0] + m[0][1]) / s, 0.25 * s, (m[2][1] + m[1][2]) / s, (m[2][0] - m[0][2]) / s);
  }
  float s = 2.0 * sqrt(1.0 + m[2][2] - m[0][0] - m[1][1]);
  return vec4((m[2][0] + m[0][2]) / s, (m[2][1] + m[1][2]) / s, 0.25 * s, (m[0][1] - m[1][0]) / s);
}
// un os, du repere de liaison (bindMatrix * position) au repere de l'objet : rotation qr, partie duale qd, reste U
void pvOs(mat4 os, out vec4 qr, out vec4 qd, out mat3 u) {
  mat4 a = bindMatrixInverse * os;
  vec3 c0 = a[0].xyz, c1 = a[1].xyz, c2 = a[2].xyz;
  vec3 e0 = normalize(c0);
  vec3 e1 = normalize(c1 - dot(e0, c1) * e0);
  mat3 r = mat3(e0, e1, cross(e0, e1));
  u = transpose(r) * mat3(c0, c1, c2);
  qr = pvQuat(r);
  vec3 t = a[3].xyz;
  qd = 0.5 * vec4(qr.w * t + cross(t, qr.xyz), -dot(t, qr.xyz));
}
vec3 pvTourner(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
#endif
`;

// (apres les normales de three : le melange des os, la normale tournee)
const MELANGE = /* glsl */`
#ifdef USE_SKINNING
  vec4 pvRx, pvDx, pvRy, pvDy, pvRz, pvDz, pvRw, pvDw; mat3 pvUx, pvUy, pvUz, pvUw;
  pvOs(boneMatX, pvRx, pvDx, pvUx); pvOs(boneMatY, pvRy, pvDy, pvUy);
  pvOs(boneMatZ, pvRz, pvDz, pvUz); pvOs(boneMatW, pvRw, pvDw, pvUw);
  // (le plus gros poids donne l'hemisphere : deux quaternions voisins ne partent pas de part et d'autre)
  vec4 pvPivot = pvRx; float pvMax = skinWeight.x;
  if (skinWeight.y > pvMax) { pvPivot = pvRy; pvMax = skinWeight.y; }
  if (skinWeight.z > pvMax) { pvPivot = pvRz; pvMax = skinWeight.z; }
  if (skinWeight.w > pvMax) { pvPivot = pvRw; }
  vec4 pvW = skinWeight * vec4(sign(dot(pvRx, pvPivot) + 1e-6), sign(dot(pvRy, pvPivot) + 1e-6), sign(dot(pvRz, pvPivot) + 1e-6), sign(dot(pvRw, pvPivot) + 1e-6));
  vec4 pvR = pvW.x * pvRx + pvW.y * pvRy + pvW.z * pvRz + pvW.w * pvRw;
  vec4 pvD = pvW.x * pvDx + pvW.y * pvDy + pvW.z * pvDz + pvW.w * pvDw;
  float pvL = max(length(pvR), 1e-8);
  pvR /= pvL; pvD /= pvL;
  vec3 pvT = 2.0 * (pvR.w * pvD.xyz - pvD.w * pvR.xyz + cross(pvR.xyz, pvD.xyz));
  float pvS = max(dot(skinWeight, vec4(1.0)), 1e-6);
  mat3 pvU = (skinWeight.x * pvUx + skinWeight.y * pvUy + skinWeight.z * pvUz + skinWeight.w * pvUw) * (1.0 / pvS);
  // (les normales : la meme rotation, l'echelle par ses cofacteurs — l'inverse transposee a un facteur pres)
  mat3 pvCof = mat3(cross(pvU[1], pvU[2]), cross(pvU[2], pvU[0]), cross(pvU[0], pvU[1]));
  mat3 pvLien = mat3(bindMatrix);
  vec3 pvN = pvTourner(pvR, pvCof * (pvLien * objectNormalAvantPeau));
  objectNormal = normalize(mix(objectNormal, pvN * length(objectNormal) / max(length(pvN), 1e-8), PEAU_DQ));
  #ifdef USE_TANGENT
    objectTangent = mix(objectTangent, pvTourner(pvR, pvU * (pvLien * objectTangentAvantPeau)), PEAU_DQ);
  #endif
#endif
`;

function injecter(sh: THREE.WebGLProgramParametersWithUniforms) {
  if (sh.vertexShader.includes('pvTourner')) return;
  sh.vertexShader = ('#define PEAU_DQ ' + PART_DQ.toFixed(3) + '\n') + sh.vertexShader
    .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + FONCTIONS)
    .replace('#include <skinnormal_vertex>', `#ifdef USE_SKINNING
  vec3 objectNormalAvantPeau = objectNormal;
  #ifdef USE_TANGENT
    vec3 objectTangentAvantPeau = objectTangent;
  #endif
#endif
#include <skinnormal_vertex>
${MELANGE}`)
    // (juste apres le skinning de three, avant ce que d'autres y ajoutent — porterAuDessus pousse le tissu le long
    //  de la normale, deja tournee ici)
    .replace('#include <skinning_vertex>', `#ifdef USE_SKINNING
  vec3 pvAvant = transformed;
#endif
#include <skinning_vertex>
#ifdef USE_SKINNING
  transformed = mix(transformed, pvTourner(pvR, pvU * (bindMatrix * vec4(pvAvant, 1.0)).xyz) + pvT, PEAU_DQ);
#endif`);
}

/** Le skinning a quaternions duaux sur ce materiau (sans effet hors d'un SkinnedMesh, ni avec ?peau=lbs). A poser
 *  n'importe quand : les onBeforeCompile poses avant comme apres restent chaines, l'injection passe en dernier. */
export function peauVolume(m: THREE.Material) {
  const mm = m as any;
  if (PEAU_LBS || mm.__peauVolume) return;
  mm.__peauVolume = true;
  let auteur: (sh: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => void = m.onBeforeCompile;
  let cle: (() => string) | null = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
  let profondeur = 0;
  // Qui lit onBeforeCompile (pour le chainer, ou three pour compiler) recoit la chaine actuelle enveloppee : seule
  // l'enveloppe la plus exterieure injecte, donc apres tous les auteurs.
  Object.defineProperty(m, 'onBeforeCompile', {
    configurable: true, enumerable: true,
    get() {
      const a = auteur;
      return (sh: THREE.WebGLProgramParametersWithUniforms, r: THREE.WebGLRenderer) => {
        profondeur++;
        try { a.call(m, sh, r); } finally { profondeur--; }
        if (profondeur === 0) injecter(sh);
      };
    },
    set(f) { auteur = f; },
  });
  // (la cle de three par defaut est le texte de onBeforeCompile : celui de l'auteur, pas celui de l'enveloppe)
  Object.defineProperty(m, 'customProgramCacheKey', {
    configurable: true, enumerable: true,
    get() { return () => (cle ? cle.call(m) : auteur.toString()) + '|peau-dq' + PART_DQ; },
    set(f) { cle = f; },
  });
  m.needsUpdate = true;
}
