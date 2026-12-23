// LE PIED D'APPEL SUR LE MAILLAGE (23/12/2026, l'auteur : « le pied est dans la plasticine »). L'attitude pose la cheville
// d'un pied de rig, le meme pour tous ; la chaussure de CE corps est plus longue, et ne pliait pas. Mesure dans le jeu, sur
// un appel juge 3 cm AVANT la ligne : la pointe montree 9 a 15 cm APRES pendant l'arret sur image, puis 8 cm sous le sol a
// la poussee. Ici, sur les os du corps 3D, apres la pose et tant que le pied tient le sol :
//   - la pointe de la chaussure est a l'endroit que le juge a vu, des la premiere image, et n'en bouge plus ;
//   - la semelle est au sol : au talon levé, les orteils restent a plat (l'os `ball`), rien ne passe dessous ;
//   - la jambe suit (deux os, depuis la hanche) ; si elle est trop courte, c'est le bassin qui descend.
// Ni le juge ni la mesure n'en savent rien : `r.appuiMontre` vient d'attitude-saut.ts.
import * as THREE from 'three';
import { racineDe, sommetsDesPieds, Qgl } from './corps';
import { extremes } from './semelles';

/** Ce que le pied tient : le cote (0 : gauche), la pointe sur l'elan (m du sautoir), et a quel point (0 : libre, 1 : cloue). */
export type Appui = { cote: number; x: number; w: number };

/** L'enveloppe de la chaussure : ce que porte le pied, ce que portent les orteils, chacun dans le repere de son os. */
type Chaussure = { pied: THREE.Bone; orteils: THREE.Bone | null; ptsPied: THREE.Vector3[]; ptsOrteils: THREE.Vector3[]; cuisse: THREE.Object3D; jambe: THREE.Object3D; peaux: THREE.SkinnedMesh[] };
const CHAUSSURES = new WeakMap<THREE.Object3D, { mailles: number; cotes: (Chaussure | null)[] }>();

const sousOrteils = (b: THREE.Object3D | null) => { for (; b; b = b.parent) { if (/^ball_[lr]$/.test(b.name)) return true; if (/^foot_[lr]$/.test(b.name)) return false; } return false; };

function lireLesChaussures(racine: THREE.Object3D): (Chaussure | null)[] {
  const mailles: THREE.Mesh[] = [];
  racine.traverseVisible((o: any) => { if (o.isMesh) mailles.push(o); });
  const deja = CHAUSSURES.get(racine);
  if (deja && deja.mailles === mailles.length) return deja.cotes;   // (un corps se chausse apres coup : on relit)
  const cotes = ['_l', '_r'].map((s, q): Chaussure | null => {
    const pied = racine.getObjectByName('foot' + s) as THREE.Bone, cuisse = racine.getObjectByName('thigh' + s), jambe = racine.getObjectByName('calf' + s);
    if (!pied || !cuisse || !jambe) return null;
    const orteils = (racine.getObjectByName('ball' + s) as THREE.Bone) || null, ptsPied: THREE.Vector3[] = [], ptsOrteils: THREE.Vector3[] = [];
    for (const o of mailles as any[]) {
      const siens = sommetsDesPieds(o)[q];
      if (!siens.length) continue;
      if (!o.isSkinnedMesh) {   // (une pointe posee sur l'os)
        o.updateWorldMatrix(true, false);
        const os = orteils && sousOrteils(o) ? orteils : pied, M = new THREE.Matrix4().copy(os.matrixWorld).invert().multiply(o.matrixWorld);
        (os === pied ? ptsPied : ptsOrteils).push(...extremes(o.geometry, siens).map(p => p.applyMatrix4(M)));
        continue;
      }
      const si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight'), B = o.skeleton.bones, bouts = B.map(sousOrteils);
      const lots: number[][] = [[], []];
      for (const i of siens) { let p = 0; for (let k = 0; k < 4; k++) if (bouts[si.getComponent(i, k)]) p += sw.getComponent(i, k); lots[orteils && p > 0.5 ? 1 : 0].push(i); }
      [pied, orteils].forEach((os, k) => {
        const io = os ? B.indexOf(os) : -1;
        if (io < 0) return;
        const M = new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[io], o.bindMatrix);
        (k ? ptsOrteils : ptsPied).push(...extremes(o.geometry, lots[k]).map(p => p.applyMatrix4(M)));
      });
    }
    return ptsPied.length ? { pied, orteils, ptsPied, ptsOrteils, cuisse, jambe, peaux: (mailles as any[]).filter(o => o.isSkinnedMesh) } : null;
  });
  CHAUSSURES.set(racine, { mailles: mailles.length, cotes });
  return cotes;
}

// LE REPERE DU CALCUL : celui du jeu, sous le parent du corps — le monde de la scene est un miroir, une rotation ne s'y lit
// pas (mains-blocs.ts). Tout passe par l'inverse de ce parent.
const _Pinv = new THREE.Matrix4(), _M = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qo = new THREE.Quaternion(), _qPied = new THREE.Quaternion(), _qBout = new THREE.Quaternion();
const _O = new THREE.Vector3(), _avant = new THREE.Vector3(), _haut = new THREE.Vector3(), _cote = new THREE.Vector3();
const _H = new THREE.Vector3(), _K = new THREE.Vector3(), _A = new THREE.Vector3(), _C = new THREE.Vector3(), _K2 = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3();
const rel = (o: THREE.Object3D) => { o.updateWorldMatrix(true, false); return _M.multiplyMatrices(_Pinv, o.matrixWorld); };
const pos = (o: THREE.Object3D, v: THREE.Vector3) => v.setFromMatrixPosition(rel(o));
const quat = (o: THREE.Object3D, q: THREE.Quaternion) => { rel(o).decompose(_t, q, _s); return q; };
function orienter(o: THREE.Object3D, q: THREE.Quaternion) { quat(o.parent as THREE.Object3D, _qp); o.quaternion.copy(_qp.invert().multiply(q)); o.updateMatrixWorld(true); }
function tourner(o: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3) {
  if (de.lengthSq() < 1e-10 || vers.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(de.normalize(), vers.normalize());
  orienter(o, _q.multiply(quat(o, _qo)));
}

/** La semelle, depuis la cheville : jusqu'ou elle va devant, et jusqu'ou elle descend. */
function etendue(ch: Chaussure, out: { devant: number; bas: number }) {
  out.devant = -Infinity; out.bas = Infinity;
  for (const [os, pts] of [[ch.pied, ch.ptsPied], [ch.orteils, ch.ptsOrteils]] as const) {
    if (!os || !pts.length) continue;
    const M = rel(os);
    for (const q of pts) { _p.copy(q).applyMatrix4(M).sub(_A); out.devant = Math.max(out.devant, _p.dot(_avant)); out.bas = Math.min(out.bas, _p.dot(_haut)); }
  }
  return out;
}
const _e = { devant: 0, bas: 0 };
/** Le bassin ne descend pas plus que cela pour garder le pied au sol (m) : au-dela, le pied decolle. */
const DESCENTE_MAX = 0.09;

/** Apres poserLeCorps : le pied d'appel a sa place. `sautoir` : le groupe dont le repere est celui du sautoir (sable-3d.ts). */
export function poserLAppui(r: any, sautoir: THREE.Object3D | null) {
  const a: Appui | null = r.appuiMontre;
  if (!a || !(a.w > 0) || !sautoir) return;
  const racine = racineDe(r);
  if (!racine || !racine.parent) return;
  racine.updateMatrixWorld(true);
  const ch = lireLesChaussures(racine)[a.cote];
  if (!ch) return;
  sautoir.updateWorldMatrix(true, false);
  _Pinv.copy(racine.parent.matrixWorld).invert();
  _M.multiplyMatrices(_Pinv, sautoir.matrixWorld);
  _O.set(a.x, 0, 0).applyMatrix4(_M);
  _avant.set(1, 0, 0).transformDirection(_M); _haut.set(0, 0, 1).transformDirection(_M); _cote.crossVectors(_haut, _avant);

  // LES ORTEILS A PLAT quand le talon se leve : on defait, dans l'os des orteils, ce que le pied a pique
  quat(ch.pied, _qPied); pos(ch.pied, _A);
  if (ch.orteils) {
    pos(ch.orteils, _C).sub(_A);
    // (l'angle du pied : de la cheville a la jointure, compare au meme pied quand ce corps est debout)
    const pique = piqueDe(ch);
    quat(ch.orteils, _qBout).premultiply(_q.setFromAxisAngle(_cote, -Math.min(1.05, Math.max(0, pique)) * a.w));
    orienter(ch.orteils, _qBout);
  }
  etendue(ch, _e);

  // LA CHEVILLE : la pointe sur sa marque, la semelle au sol ; et jamais dessous, meme quand le pied se libere
  pos(ch.cuisse, _H); pos(ch.jambe, _K);
  const sol = _O.dot(_haut), dx = _O.dot(_avant) - (_A.dot(_avant) + _e.devant), z = _A.dot(_haut) + _e.bas - sol;
  _C.copy(_A).addScaledVector(_avant, dx * a.w).addScaledVector(_haut, Math.max(0, z * (1 - a.w)) - z);
  const l1 = _H.distanceTo(_K), l2 = _K.distanceTo(_A), max = (l1 + l2) * 0.998;
  // (jambe trop courte pour ce pied-la : le bassin descend de ce qui manque)
  _u.copy(_C).sub(_H);
  if (_u.length() > max) {
    const h = -_u.dot(_haut), p2 = _u.lengthSq() - h * h, baisse = Math.min(DESCENTE_MAX, h - Math.sqrt(Math.max(0, max * max - p2)));
    if (baisse > 0) {
      _v.copy(_haut).multiplyScalar(-baisse * a.w);
      const m = racine.matrix.elements; m[12] += _v.x; m[13] += _v.y; m[14] += _v.z;
      racine.matrixWorldNeedsUpdate = true; racine.updateMatrixWorld(true);
      _H.add(_v); _K.add(_v); _A.add(_v);
    }
  }
  _u.copy(_C).sub(_H);
  const d = Math.min(_u.length(), max); _u.normalize();
  // le genou reste du cote ou il pliait
  _v.copy(_K).sub(_H); _v.addScaledVector(_u, -_v.dot(_u));
  if (_v.length() < 0.012) _v.copy(_avant).addScaledVector(_u, -_avant.dot(_u));
  _v.normalize();
  const c = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  _K2.copy(_H).addScaledVector(_u, l1 * c).addScaledVector(_v, l1 * Math.sqrt(1 - c * c));
  tourner(ch.cuisse, _K.sub(_H), _u.copy(_K2).sub(_H));
  pos(ch.jambe, _K); pos(ch.pied, _A);
  tourner(ch.jambe, _A.sub(_K), _u.copy(_C).sub(_K));
  orienter(ch.pied, _qPied);
  if (ch.orteils) orienter(ch.orteils, _qBout);
}

const PLATS = new WeakMap<THREE.Object3D, number>();
/** De combien le pied pique du nez, en radians, par rapport au meme pied pose a plat. */
function piqueDe(ch: Chaussure): number {
  let plat = PLATS.get(ch.pied);
  if (plat == null) PLATS.set(ch.pied, plat = angleAPlat(ch));
  return Math.atan2(-_C.dot(_haut), Math.max(1e-4, _C.dot(_avant))) - plat;
}
/** Le pied a plat : de combien la jointure des orteils est plus bas que la cheville, en angle — lu debout, dans la pose de liaison. */
const _haut0 = new THREE.Vector3(), _f0 = new THREE.Vector3(), _b0 = new THREE.Vector3(), _Mi = new THREE.Matrix4();
function angleAPlat(ch: Chaussure): number {
  if (!ch.orteils) return 0;
  let sk: THREE.Skeleton | null = null;
  ch.peaux.forEach(p => { if (!sk && p.skeleton.bones.includes(ch.pied) && p.skeleton.bones.includes(ch.orteils!)) sk = p.skeleton; });
  if (!sk) return 0;
  const S = sk as THREE.Skeleton, place = (b: THREE.Bone, v: THREE.Vector3) => v.setFromMatrixPosition(_Mi.copy(S.boneInverses[S.bones.indexOf(b)]).invert());
  place(ch.orteils, _b0).sub(place(ch.pied, _f0));
  _haut0.set(0, 0, 1).transformDirection(_Mi.copy(Qgl).invert());
  const h = _b0.dot(_haut0);
  return Math.atan2(-h, Math.sqrt(Math.max(1e-8, _b0.lengthSq() - h * h)));
}
