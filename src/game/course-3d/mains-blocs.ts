// LES MAINS DANS LES BLOCS (4/12, l'auteur : « travaille la position a vos marques, la position des mains n'est pas
// bonne »). La pose des blocs (BLOC, sprinter-core.js) se calcule sur le rig du jeu : bras 0,25 + avant-bras 0,274, la
// main n'y existe pas. Sur un corps 3D, la main prolonge l'avant-bras : mesure sur Nia en « prets », le bout des doigts
// 6,6 cm SOUS la piste, le coude plie vers l'arriere, les doigts replies. Ici, sur les os du corps 3D, apres la pose :
//   - le bout des doigts pose juste derriere la ligne (3 cm), a l'aplomb de l'epaule, un peu en dehors (largeur
//     d'epaules) ; la main verticale, doigts tendus et ecartes (le pont pouce-index : `mains: 'sol'`, vedette-3d.ts) ;
//   - le bras et l'avant-bras par cinematique inverse a deux os, coude en arriere : le bras se tend des que l'epaule
//     est assez haute (BLOC la met a l'aplomb des mains, a la hauteur du bras tendu).
// La reference : guides d'entraineurs (bras perpendiculaires au sol, epaules presque au-dessus des mains, mains a la
// largeur des epaules derriere la ligne, pont haut ; coachup.com/nation/?p=2443).
import * as THREE from 'three';

const _S = new THREE.Vector3(), _E = new THREE.Vector3(), _W = new THREE.Vector3(), _T = new THREE.Vector3();
const _u = new THREE.Vector3(), _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qw = new THREE.Quaternion();
/** Derriere la ligne : le bout des doigts, en metres (la ligne a 5 cm de large, la main ne la touche pas). */
const RECUL = 0.03;
/** En dehors de l'epaule : les mains a la largeur des epaules ou un peu plus. */
const ECART = 0.03;

// LE REPERE DU CALCUL : celui du jeu, sous le parent du corps. Ce parent est un MIROIR (y change de signe, le monde de
// la scene) : dans son repere, une matrice de determinant negatif ne se decompose pas en rotation, et l'os tournait
// n'importe ou. Tout se mesure donc par Pinv * matrixWorld, ou les rotations restent des rotations.
const _Pinv = new THREE.Matrix4(), _M = new THREE.Matrix4(), _x = new THREE.Vector3(), _s = new THREE.Vector3();
const rel = (o: THREE.Object3D) => _M.multiplyMatrices(_Pinv, o.matrixWorld);
const pos = (o: THREE.Object3D, v: THREE.Vector3) => { o.updateWorldMatrix(true, false); return v.setFromMatrixPosition(rel(o)); };
const quat = (o: THREE.Object3D, q: THREE.Quaternion) => { o.updateWorldMatrix(true, false); rel(o).decompose(_x, q, _s); return q; };

/** Tourner l'os `o` pour amener la direction `de` sur `vers` (repere du jeu), avec le poids w. */
function tourner(o: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3, w: number) {
  if (de.lengthSq() < 1e-10 || vers.lengthSq() < 1e-10) return;
  _q.setFromUnitVectors(de.clone().normalize(), vers.clone().normalize());
  if (w < 1) _q.slerp(_qw.identity(), 1 - w);
  quat(o, _qw);
  const neuf = _q.clone().multiply(_qw);
  quat(o.parent as THREE.Object3D, _qp);
  o.quaternion.copy(_qp.invert().multiply(neuf));
  o.updateMatrixWorld(true);
}

/**
 * Poser les mains d'un coureur dans les blocs. `racine` : le corps place dans le monde (matrices a jour) ;
 * `avant` : l'axe de course (unitaire) ; `ligne` : un point de la ligne de depart sous le coureur (le sol y est sa
 * hauteur) ; `w` : 0 (en course) a 1 (dans les blocs). Rend ce qui manque au bras pour arriver tendu (metres).
 */
export function poserLesMainsAuxBlocs(racine: THREE.Object3D, avant: THREE.Vector3, ligne: THREE.Vector3, w: number): number {
  if (!(w > 0)) return 0;
  let manque = 0, n = 0;
  _Pinv.copy(racine.parent ? racine.parent.matrixWorld : _Pinv.identity()).invert();
  const haut = new THREE.Vector3(0, 0, 1);
  const bassin = racine.getObjectByName('pelvis');
  if (!bassin) return 0;
  const B = pos(bassin, new THREE.Vector3());
  for (const c of ['_l', '_r']) {
    const bras = racine.getObjectByName('upperarm' + c), avb = racine.getObjectByName('lowerarm' + c), main = racine.getObjectByName('hand' + c);
    const m1 = racine.getObjectByName('middle_01' + c), m2 = racine.getObjectByName('middle_02' + c), m3 = racine.getObjectByName('middle_03' + c);
    if (!bras || !avb || !main || !m1 || !m2 || !m3) continue;
    pos(bras, _S); pos(avb, _E); pos(main, _W);
    const a = _S.distanceTo(_E), b = _E.distanceTo(_W);
    // la main : du poignet aux jointures, puis le majeur (la derniere phalange prolongee)
    const p1 = pos(m1, new THREE.Vector3()), p2 = pos(m2, new THREE.Vector3()), p3 = pos(m3, new THREE.Vector3());
        // le cote : de l'axe du corps vers l'epaule, a plat
    const cote = _a.copy(_S).sub(B); cote.addScaledVector(avant, -cote.dot(avant)); cote.addScaledVector(haut, -cote.dot(haut)); cote.normalize();
    // le bout des doigts : sur la piste, a l'aplomb de l'epaule (un peu en dehors), RECUL derriere la ligne
    const dLigne = _b.copy(_S).sub(ligne).dot(avant);
    _T.copy(_S).addScaledVector(avant, -dLigne - RECUL).addScaledVector(cote, ECART);
    _T.addScaledVector(haut, -_b.copy(_T).sub(ligne).dot(haut));   // (sur la piste)
    // la main verticale, un peu ouverte vers l'exterieur : le poignet au-dessus des doigts
    const axeMain = new THREE.Vector3().copy(haut).multiplyScalar(-1).addScaledVector(cote, 0.25).normalize();
    // le poignet : la paume verticale, les jointures a mi-longueur des doigts au-dessus de la piste (chaque corps a sa
    // main : sur Marcus, 0,8 x la main laissait les doigts 4 cm en l'air) ; les doigts s'ouvrent ensuite jusqu'au sol
    const longPaume = _W.distanceTo(p1), longDoigt = p1.distanceTo(p2) + p2.distanceTo(p3) * 1.6;
    const Wt = _T.clone().addScaledVector(axeMain, -(longPaume + 0.55 * longDoigt));
    // deux os : le coude en arriere (et un peu en dehors)
    // (ce qui manque au bras pour arriver tendu : > 0, l'epaule est trop haute ; < 0, le coude plie — corps.ts en
    // releve ou en baisse l'epaule du coureur, sprinter-core.js BLOC.epaule)
    manque += _S.distanceTo(Wt) - (a + b) * 0.995; n++;
    const d = Math.min(_S.distanceTo(Wt), (a + b) * 0.999);
    _u.copy(Wt).sub(_S).normalize();
    _v.copy(avant).multiplyScalar(-1).addScaledVector(cote, 0.4); _v.addScaledVector(_u, -_v.dot(_u)).normalize();
    const cosA = Math.max(-1, Math.min(1, (a * a + d * d - b * b) / (2 * a * d)));
    const Ec = _S.clone().addScaledVector(_u, a * cosA).addScaledVector(_v, a * Math.sqrt(1 - cosA * cosA));
    tourner(bras, _E.clone().sub(_S), Ec.clone().sub(_S), w);
    pos(avb, _E); pos(main, _W);
    tourner(avb, _W.clone().sub(_E), Wt.clone().sub(_E), w);
    pos(main, _W); pos(m1, p1);
    tourner(main, p1.clone().sub(_W), axeMain, w);
    // LE PONT : la paume tournee vers l'arriere, les doigts vers l'exterieur (de l'index a l'auriculaire, le cote),
    // le pouce en avant et en dedans — l'arche pouce-index face a la ligne
    const i1 = racine.getObjectByName('index_01' + c), k1 = racine.getObjectByName('pinky_01' + c);
    if (i1 && k1) {
      const travers = pos(k1, new THREE.Vector3()).sub(pos(i1, new THREE.Vector3()));
      travers.addScaledVector(axeMain, -travers.dot(axeMain));
      const voulu = cote.clone().addScaledVector(axeMain, -cote.dot(axeMain));
      tourner(main, travers, voulu, w);
    }
    // LES DOIGTS EN EVENTAIL, LE POUCE EN FACE : un trepied dont chaque bout touche la piste. Chaque doigt s'ouvre juste
    // ce qu'il faut pour que sa longueur (de la jointure au bout) rejoigne le sol depuis la hauteur de sa jointure :
    // les quatre doigts en dehors (jamais sur la ligne : l'index a peine en avant, l'auriculaire en arriere), le pouce en dedans.
    for (const [nom, dehors, devant] of [['index', 1, 0.05], ['middle', 1, -0.1], ['ring', 1, -0.25], ['pinky', 1, -0.45], ['thumb', -1, 0.1]] as const) {
      const d1 = racine.getObjectByName(nom + '_01' + c), d2 = racine.getObjectByName(nom + '_02' + c), d3 = racine.getObjectByName(nom + '_03' + c);
      if (!d1 || !d2 || !d3) continue;
      const q1 = pos(d1, new THREE.Vector3()), q2 = pos(d2, new THREE.Vector3()), q3 = pos(d3, new THREE.Vector3());
      const L = q1.distanceTo(q2) + q2.distanceTo(q3) * 1.8;     // (la derniere phalange et son bout)
      const h = _b.copy(q1).sub(ligne).dot(haut);
      const ecart = h < L ? Math.sqrt(L * L - h * h) : 0;
      const dirSol = new THREE.Vector3().addScaledVector(cote, dehors).addScaledVector(avant, devant).normalize();
      const voulu = new THREE.Vector3().addScaledVector(haut, -Math.min(h, L)).addScaledVector(dirSol, ecart).normalize();
      tourner(d1, q2.clone().sub(q1), voulu, w);
      // la phalange du milieu vise le meme point de la piste : sinon la courbure des doigts les ramene a l'horizontale
      // (mesure sur Marcus : jointures a 7 cm, doigts de 9 cm, et le bout encore a 4,5 cm du sol)
      const G = q1.clone().addScaledVector(voulu, L);
      pos(d2, q2); pos(d3, q3);
      tourner(d2, q3.clone().sub(q2), G.sub(q2), w);
    }
  }
  return n ? manque / n : 0;
}
