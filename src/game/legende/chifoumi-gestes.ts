// LES GESTES DU PIERRE-FEUILLE-CISEAUX (26/12/2026).
//
// L'auteur : « des animations professionnelles, pour jeux video, carre, pas des trucs bizarres ». Le corps entier vient donc
// de clips captures (Mixamo : l'attente, la joie, la defaite), poses par course-3d/gestes.ts. Un seul geste n'existe dans
// aucun clip du jeu : le bras qui frappe et la main qui montre son signe. Il se fait ici, par cinematique inverse, avec ce
// qu'un animateur y mettrait : la main monte, tient, s'abat, rebondit ; le buste et les genoux la suivent ; les pieds, eux,
// ne bougent pas.
import * as THREE from 'three';
import { charnieresDuModele } from '../vedette-3d';
import type { Modele } from '../vedette-3d';
import type { Signe } from './chifoumi';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3();
const _q = new THREE.Quaternion(), _p = new THREE.Quaternion(), _r = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const ici = (o: THREE.Object3D, v: THREE.Vector3) => v.setFromMatrixPosition(o.matrixWorld);
const oriente = (o: THREE.Object3D, q: THREE.Quaternion) => q.setFromRotationMatrix(_m.extractRotation(o.matrixWorld));

/** Tourne un os de `dq`, donne dans le repere du monde. Les matrices de ses enfants suivent. */
export function tournerDansLeMonde(os: THREE.Object3D, dq: THREE.Quaternion) {
  oriente(os.parent!, _p);
  os.quaternion.premultiply(_p).premultiply(dq).premultiply(_p.invert());
  os.updateMatrixWorld(true);
}

/** Donne a un os cette orientation dans le monde. */
function orienter(os: THREE.Object3D, q: THREE.Quaternion) {
  oriente(os.parent!, _p);
  os.quaternion.copy(_p.invert().multiply(q));
  os.updateMatrixWorld(true);
}

/** UN MEMBRE EN DEUX SEGMENTS QUI VISE UN POINT (epaule-coude-poignet, hanche-genou-cheville). `pli` : vers ou sort le coude
 *  ou le genou. Hors de portee, le membre se tend a 98 % : jamais de coude qui claque. */
export function viserAvecLeMembre(haut: THREE.Object3D, milieu: THREE.Object3D, bout: THREE.Object3D, cible: THREE.Vector3, pli: THREE.Vector3) {
  ici(haut, _a); ici(milieu, _b); ici(bout, _c);
  const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
  _d.copy(cible).sub(_a);
  const d = Math.min((l1 + l2) * 0.98, Math.max(Math.abs(l1 - l2) * 1.05, _d.length()));
  _d.normalize();
  const cos = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sin = Math.sqrt(1 - cos * cos);
  _e.copy(pli).addScaledVector(_d, -pli.dot(_d));
  if (_e.lengthSq() < 1e-8) return;
  _e.normalize();
  // le milieu, puis le bout, chacun par la plus petite rotation qui l'amene a sa place
  const coude = _e.multiplyScalar(l1 * sin).addScaledVector(_d, l1 * cos);
  _b.sub(_a).normalize();
  tournerDansLeMonde(haut, _q.setFromUnitVectors(_b, coude.normalize()));
  ici(haut, _a); ici(milieu, _b); ici(bout, _c);
  _c.sub(_b).normalize();
  _e.copy(_d).multiplyScalar(d).add(_a).sub(_b).normalize();
  tournerDansLeMonde(milieu, _q.setFromUnitVectors(_c, _e));
}

const DOIGTS = ['index', 'middle', 'ring', 'pinky'] as const;
/** L'angle des trois phalanges de chaque doigt (rad) ; `pouce` : replie sur les doigts (1) ou laisse a son repos (0) ;
 *  `ecart` : de combien l'index et le majeur s'ouvrent. */
type Main = { index: number[]; middle: number[]; ring: number[]; pinky: number[]; pouce: number; ecart: number };
const POING = [1.42, 1.62, 1.0];
const MAINS: Record<Signe, Main> = {
  pierre: { index: POING, middle: POING, ring: POING, pinky: POING, pouce: 1, ecart: 0 },
  feuille: { index: [0, 0.02, 0.02], middle: [0, 0.02, 0.02], ring: [0, 0.03, 0.03], pinky: [0.02, 0.04, 0.04], pouce: 0, ecart: 0.05 },
  ciseaux: { index: [0.02, 0.02, 0.02], middle: [0.02, 0.02, 0.02], ring: POING, pinky: POING, pouce: 1, ecart: 0.24 },
};

/** Le repere de la main droite, dans son os : `F` vers les doigts, `N` le dos de la main, `L` le cote du pouce. */
type Paume = { inv: THREE.Quaternion; F: THREE.Vector3; N: THREE.Vector3; L: THREE.Vector3 };
const paumes = new WeakMap<Modele, Paume>();
function paumeDe(m: Modele): Paume {
  const deja = paumes.get(m);
  if (deja) return deja;
  const p = (n: string) => m.os.get(n)!.position;   // (les premieres phalanges sont enfants de la main)
  const F = p('middle_01_r').clone().normalize();
  const L = p('index_01_r').clone().sub(p('pinky_01_r'));
  L.addScaledVector(F, -L.dot(F)).normalize();
  const N = new THREE.Vector3().crossVectors(F, L).normalize();
  const x = { inv: new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(F, N, L.clone().negate())).invert(), F, N, L };   // (F x N = -L : un repere direct)
  paumes.set(m, x);
  return x;
}

/** La main droite : ses doigts vers `F`, son dos vers `N` (monde). */
export function orienterLaMain(m: Modele, F: THREE.Vector3, N: THREE.Vector3) {
  const f = _a.copy(F).normalize(), n = _b.copy(N).addScaledVector(f, -N.dot(f)).normalize(), l = _c.crossVectors(f, n);
  orienter(m.os.get('hand_r')!, _r.setFromRotationMatrix(_m.makeBasis(f, n, l)).multiply(paumeDe(m).inv));
}

/** Les doigts de la main droite, du poing (`k` = 0) au signe (`k` = 1). */
export function fermerLaMain(m: Modele, signe: Signe, k: number) {
  const A = MAINS.pierre, B = MAINS[signe], ch = charnieresDuModele(m), N = paumeDe(m).N;
  for (const d of DOIGTS) for (let i = 0; i < 3; i++) {
    const os = m.os.get(`${d}_0${i + 1}_r`);
    if (!os) continue;
    const a = A[d][i] + (B[d][i] - A[d][i]) * k;
    os.quaternion.copy(m.reposLocal.get(os)!).multiply(_q.setFromAxisAngle(ch.get(os) || _a.set(1, 0, 0), a));
    if (i === 0) {
      // l'ecart des doigts, autour du dos de la main : l'index vers le pouce, les autres a l'oppose
      const e = (A.ecart + (B.ecart - A.ecart) * k) * (d === 'index' ? 1 : d === 'middle' ? -0.55 : d === 'ring' ? -0.9 : -1.6) * (signe === 'ciseaux' && (d === 'ring' || d === 'pinky') ? 0 : 1);
      if (e) os.quaternion.premultiply(_q.setFromAxisAngle(N, e));
    }
  }
  fermerLePouce(m, A.pouce + (B.pouce - A.pouce) * k);
}

/**
 * LE POUCE SE REFERME SUR LES DOIGTS. D'un corps a l'autre, ses os n'ont pas le meme repos : plie d'un meme angle autour du
 * meme axe, il restait dresse chez Sora, Kerem et Theo. On donne donc a chaque phalange la DIRECTION qu'elle a dans un vrai
 * poing : la premiere descend devant la paume, la deuxieme passe en travers des doigts.
 */
const POUCE = [[0.80, -0.52, 0.30], [0.50, -0.52, -0.70], [0.05, -0.10, -1]];   // (F, N, L)
function fermerLePouce(m: Modele, k: number) {
  const P = paumeDe(m), os = [1, 2, 3].map((i) => m.os.get(`thumb_0${i}_r`)), monde = new THREE.Quaternion();
  let dernier: THREE.Vector3 | null = null;
  for (let i = 0; i < 3; i++) {
    const o = os[i];
    if (!o) return;
    const repos = m.reposLocal.get(o)!;
    // sa direction au repos, dans le repere de la main (la derniere phalange prolonge la deuxieme)
    const dir: THREE.Vector3 = os[i + 1] ? os[i + 1]!.position.clone().normalize() : dernier!.clone();
    dernier = dir.clone();
    const ici = monde.clone().multiply(repos);
    const v = dir.applyQuaternion(ici), t = POUCE[i];
    const cible = _a.copy(P.F).multiplyScalar(t[0]).addScaledVector(P.N, t[1]).addScaledVector(P.L, t[2]).normalize();
    const plein = new THREE.Quaternion().setFromUnitVectors(v, cible).multiply(ici);
    const local = monde.clone().invert().multiply(plein);
    o.quaternion.copy(repos).slerp(local, k);
    monde.multiply(o.quaternion);
  }
}
