// LE RIG SECONDAIRE (4/12/2026, l'auteur : « des cheveux jusqu'aux orteils », « sans effet papier de bonbon », « des
// chaines d'os dynamiques avec amortissement, gravite et collision tete/epaules »). Deux choses, apres la pose du jeu et
// les clips (corps.ts, poserLeCorps), sur les corps qui ont ces os (tools/assets/tripo-vers-jeu.mjs --torsions --cheveux) :
//
// - LES TORSIONS : l'os upperarm/lowerarm/thigh_twist_01 prend la moitie du vrillage. Avant-bras : la moitie de la rotation
//   de la main autour de l'axe de l'avant-bras (la peau du poignet ne s'etrangle plus). Bras et cuisse : la moitie du
//   vrillage du segment, a rebours, pres de l'epaule et de la hanche.
// - LES MECHES : chaque chaine cheveux_* est un pendule a trois points (Verlet) en coordonnees du monde — la course, la
//   foulee et la danse la balancent par inertie —, rappele vers la pose animee, longueurs gardees, tenu hors d'une sphere
//   de tete et de deux spheres d'epaules.
// ?rig2=0 coupe tout, pour comparer.
import * as THREE from 'three';
import { Q } from './reglages';

const ACTIF = Q.get('rig2') !== '0';
type Torsion = { os: THREE.Bone; seg: THREE.Bone; bout: THREE.Bone; repos: THREE.Quaternion; reposSeg: THREE.Quaternion; reposBout: THREE.Quaternion; axe: THREE.Vector3; aRebours: boolean };
type Meche = { os: THREE.Bone[]; pts: THREE.Vector3[]; prec: THREE.Vector3[]; longueurs: number[]; init: boolean;
  /** la pose animee de cette image (les trois bouts) et l'ancre : gardees d'une image a l'autre, rien de neuf a chaque image */
  cible?: THREE.Vector3[]; ancre?: THREE.Vector3 };
type Rig = { torsions: Torsion[]; meches: Meche[]; tete?: THREE.Bone; epaules: THREE.Bone[]; reposLocal: Map<THREE.Bone, THREE.Quaternion> };
const rigs = new WeakMap<object, Rig | null>();

function rigDe(m: { racine: THREE.Object3D; os: Map<string, THREE.Bone>; reposLocal: Map<THREE.Bone, THREE.Quaternion> }): Rig | null {
  let r = rigs.get(m);
  if (r !== undefined) return r;
  const os = m.os, torsions: Torsion[] = [], meches: Meche[] = [];
  for (const c of ['_l', '_r']) for (const [seg, bout, aRebours] of [['upperarm', 'lowerarm', true], ['lowerarm', 'hand', false], ['thigh', 'calf', true]] as const) {
    const t = os.get(`${seg}_twist_01${c}`), s = os.get(seg + c), b = os.get(bout + c);
    if (!t || !s || !b || t.parent !== s) continue;
    torsions.push({ os: t, seg: s, bout: b, repos: m.reposLocal.get(t)!.clone(), reposSeg: m.reposLocal.get(s)!.clone(),
      reposBout: m.reposLocal.get(b)!.clone(), axe: b.position.clone().normalize(), aRebours });
  }
  for (const prefixe of ['cheveux_', 'cheveux_g_', 'cheveux_d_']) {
    const chaine = [1, 2, 3].map((k) => os.get(prefixe + k)).filter(Boolean) as THREE.Bone[];
    if (chaine.length === 3) meches.push({ os: chaine, pts: [], prec: [], longueurs: [], init: false });
  }
  r = torsions.length || meches.length
    ? { torsions, meches, tete: os.get('head'), epaules: ['upperarm_l', 'upperarm_r'].map((n) => os.get(n)).filter(Boolean) as THREE.Bone[], reposLocal: m.reposLocal }
    : null;
  rigs.set(m, r);
  return r;
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();
/** La part de `q` qui tourne autour de `axe` (decomposition balancement-vrillage). */
function vrillage(q: THREE.Quaternion, axe: THREE.Vector3, sortie: THREE.Quaternion): THREE.Quaternion {
  const d = q.x * axe.x + q.y * axe.y + q.z * axe.z;
  sortie.set(axe.x * d, axe.y * d, axe.z * d, q.w);
  const n = Math.hypot(sortie.x, sortie.y, sortie.z, sortie.w);
  return n < 1e-6 ? sortie.identity() : sortie.set(sortie.x / n, sortie.y / n, sortie.z / n, sortie.w / n);
}
const UN = new THREE.Quaternion();

/** Les torsions : apres poser() et les clips, avant le rendu (orientations locales seulement). */
export function repartirTorsions(m: any) {
  if (!ACTIF) return;
  const r = rigDe(m);
  if (!r) return;
  for (const t of r.torsions) {
    if (t.aRebours) {
      // le vrillage propre du segment (dans son repere de repos), rendu a moitie pres de sa racine
      _q.copy(t.reposSeg).invert().multiply(t.seg.quaternion);
      vrillage(_q, t.axe, _q2).invert();
    } else {
      // le vrillage de la main sous l'avant-bras (dans le repere de l'avant-bras)
      _q.copy(t.bout.quaternion).multiply(_q2.copy(t.reposBout).invert());
      vrillage(_q, t.axe, _q2);
    }
    t.os.quaternion.copy(_q.copy(UN).slerp(_q2, 0.5)).multiply(t.repos);
  }
}

// LES RESSORTS DES MECHES
const RAPPEL = 9;          // /s : retour vers la pose animee
const AMORTI = 0.9;        // part de la vitesse gardee d'une image a l'autre (a 60 i/s)
const GRAVITE = 9.8;       // m/s2, vers le bas du monde (la course : z en haut ; un apercu y-haut passe son axe)
const Z_HAUT = new THREE.Vector3(0, 0, 1);
const R_TETE = 0.115, R_EPAULE = 0.075;   // metres du modele (avant l'echelle du coureur)
const _inv = new THREE.Matrix4(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(),
  _qm = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _s = new THREE.Vector3(), _m = new THREE.Matrix4();

const pos = (o: THREE.Object3D, v: THREE.Vector3) => v.setFromMatrixPosition(o.matrixWorld);
/** Les meches : apres la pose ET le placement du corps dans le monde (matrice de la racine a jour). */
export function animerMeches(m: any, dt: number, haut: THREE.Vector3 = Z_HAUT) {
  if (!ACTIF) return;
  const r = rigDe(m);
  if (!r || !r.meches.length) return;
  const h = Math.min(1 / 20, Math.max(1 / 240, dt || 1 / 60));
  m.racine.updateMatrixWorld(true);
  const modele: THREE.Object3D = m.racine.children[0];
  const echelle = _s.setFromMatrixScale(modele.matrixWorld).x;
  for (const me of r.meches) {
    // la pose animee : les trois bouts de la chaine (le dernier prolonge l'avant-dernier)
    for (const b of me.os) { b.quaternion.copy(r.reposLocal.get(b)!); }
    me.os[0].updateMatrixWorld(true);
    const cible = me.cible || (me.cible = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
    pos(me.os[1], cible[0]); pos(me.os[2], cible[1]);
    cible[2].copy(cible[1]).multiplyScalar(2).sub(cible[0]);
    const ancre = pos(me.os[0], me.ancre || (me.ancre = new THREE.Vector3()));
    if (!me.init) {
      me.pts = cible.map((c) => c.clone()); me.prec = cible.map((c) => c.clone());
      me.longueurs = [ancre.distanceTo(cible[0]), cible[0].distanceTo(cible[1]), cible[1].distanceTo(cible[2])];
      me.init = true;
    }
    const rappel = 1 - Math.exp(-RAPPEL * h), amorti = Math.pow(AMORTI, h * 60);
    const tete = r.tete ? pos(r.tete, _a).addScaledVector(haut, 0.09 * echelle) : null;
    for (let k = 0; k < 3; k++) {
      const p = me.pts[k], q = me.prec[k];
      _p.copy(p).sub(q).multiplyScalar(amorti);
      q.copy(p);
      p.add(_p).addScaledVector(haut, -GRAVITE * h * h);
      p.lerp(cible[k], rappel);
    }
    // les longueurs (de la racine vers la pointe), puis les collisions
    for (let k = 0; k < 3; k++) {
      const a = k ? me.pts[k - 1] : ancre, p = me.pts[k];
      _p.copy(p).sub(a);
      p.copy(a).addScaledVector(_p, me.longueurs[k] / (_p.length() || 1e-6));
      if (tete) repousser(p, tete, R_TETE * echelle);
      for (const e of r.epaules) repousser(p, pos(e, _c), R_EPAULE * echelle);
    }
    // les os tournent vers les points simules (dans le repere du modele : sans le miroir du monde)
    _inv.copy(modele.matrixWorld).invert();
    for (let k = 0; k < 3; k++) {
      const b = me.os[k];
      b.updateMatrixWorld(true);
      const bout = k < 2 ? pos(me.os[k + 1], _a) : _a.copy(pos(me.os[2], _c)).multiplyScalar(2).sub(pos(me.os[1], _b));
      const ici = pos(b, _b).applyMatrix4(_inv);
      _a.applyMatrix4(_inv).sub(ici).normalize();
      _c.copy(me.pts[k]).applyMatrix4(_inv).sub(ici).normalize();
      if (!(_a.lengthSq() > 0.5 && _c.lengthSq() > 0.5)) continue;
      _q.setFromUnitVectors(_a, _c);
      // l'orientation de l'os et de son parent dans le repere du modele
      _m.multiplyMatrices(_inv, b.matrixWorld).decompose(_p, _qm, _s);
      _m.multiplyMatrices(_inv, b.parent!.matrixWorld).decompose(_p, _qp, _s);
      b.quaternion.copy(_qp.invert().multiply(_q.multiply(_qm)));
    }
    me.os[0].updateMatrixWorld(true);
  }
}
function repousser(p: THREE.Vector3, centre: THREE.Vector3, rayon: number) {
  _p.copy(p).sub(centre);
  const d = _p.length();
  if (d < rayon && d > 1e-6) p.copy(centre).addScaledVector(_p, rayon / d);
}
/** Les meches repartent de la pose animee (un corps reutilise pour un autre coureur, une teleportation). */
export function oublierMeches(m: any) { const r = rigs.get(m); if (r) for (const me of r.meches) me.init = false; }
