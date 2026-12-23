// LA COURSE EN VRAIE 3D — LE GROS PLAN SUR LA PLANCHE (23/12/2026). Le jeu dit quand et combien (sauts-verdict.js), la
// camera s'approche (camera.ts), le pied se rejoue au ralenti (attitude-saut.ts) ; ici, ce qui se trace au sol une fois
// le pied parti : la marque de la semelle, la ligne qui s'allume, la regle qui avance de la ligne a la pointe, et la
// planche qui passe au vert — la ou le pied devait tomber.
//
// Tout est pose dans le repere du sautoir (x le long de l'elan, y a sa gauche, z en haut), dans le groupe de sable-3d.ts.

import * as THREE from 'three';
import { imagePeinte } from '../texture-stable';
import { DEROULE, REJOUE, instantRejoue, regleA } from '../sauts-verdict.js';
import { empriseDuPied, cacherLeCorps } from './corps';

/** Les couleurs de l'ecran (Longueur.tsx) : rouge du drapeau, orange de l'appel loin, vert du bon appui. */
export const ROUGE = 0xf87171, ORANGE = 0xfb923c, VERT = 0x4ade80;
/** La planche et la plasticine du reglement (longueur.js). */
const LARGEUR = 0.20, LONGUEUR = 1.22;
/** La semelle d'une pointe d'athletisme : sa longueur, sa demi-largeur a l'avant, au milieu et au talon. */
const SEMELLE = 0.29, L_AVANT = 0.048, L_CAMBRE = 0.031, L_TALON = 0.034;
/** Le carre de sol que couvre la marque : SEMELLE + marges, et ses points par metre. */
const TX = 0.36, TY = 0.16, PPM = 1400;
const CRANS = 30, _cran = new THREE.Matrix4();

type Objets = {
  marque: THREE.Mesh; pour: any; ligne: THREE.Mesh; mur: THREE.Mesh; zone: THREE.Mesh;
  regle: THREE.Mesh; bouts: THREE.Mesh[]; rappel: THREE.Mesh; ombre: THREE.Mesh; crans: THREE.InstancedMesh;
};
let O: Objets | null = null, groupe: THREE.Group | null = null;
const _vers = new THREE.Matrix4();

/**
 * LA CHAUSSURE TOMBE OU LE JUGE L'A VUE. Les quatre premieres images du gros plan ne montrent pas le corps : elles le
 * posent aux quatre instants ou le pied tient le sol, et l'on y lit l'emprise de cette chaussure-la. On en tire de
 * combien decaler le film a chaque instant pour que sa pointe soit, et reste, a l'ecart juge (dans l'action elle glissait
 * de sept centimetres en un vingtieme de seconde : invisible en course, criant au ralenti), et ou poser la marque.
 */
const TENUE = [0, 0.02, 0.04, REJOUE.appui];
export function calerLePied(e: any, r: any) {
  const v = e.verdict;
  if (!v || v.fini || v.pied3D || !groupe) return;
  groupe.updateWorldMatrix(true, false);
  const b = empriseDuPied(r, _vers.copy(groupe.matrixWorld).invert()), m = v.mesures || (v.mesures = []);
  m.push(b && b.x1 - b.x0 > 0.1 && b.x1 - b.x0 < 0.45 ? { dx: Math.max(-0.4, Math.min(0.4, e.ligne - v.ecart - b.x1)), y: b.y, long: b.x1 - b.x0 } : { dx: 0, y: null, long: SEMELLE });
  if (m.length === TENUE.length) { const d = m[m.length - 1]; v.pied3D = { dx: m.map((q: any) => q.dx), y: d.y, long: Math.max(...m.map((q: any) => q.long)) }; }   // (la semelle entiere : au dernier instant, le talon est deja leve)
  cacherLeCorps(r);
}
/** Le groupe dont le repere est celui du sautoir ; null tant que rien n'y est trace. */
export const repereDuSautoir = () => groupe;
/** Ou est, a l'image, la chaussure la plus basse : dans le repere du sautoir (tools/apercu-ecran-saut.html le controle). */
export const piedMontre = (r: any) => { if (!groupe) return null; groupe.updateWorldMatrix(true, false); return empriseDuPied(r, _vers.copy(groupe.matrixWorld).invert()); };
/** L'instant du film a poser sur cette image : celui que l'on mesure, puis celui que l'on montre. */
export const instantDuFilm = (v: any) => (v.pied3D ? instantRejoue(v.t) : TENUE[v.mesures ? v.mesures.length : 0]);
/** De combien decaler le film a cet instant, pour que la pointe ne bouge pas tant que le pied tient le sol. */
export function decalageDuFilm(v: any, f: number): number {
  const D = v.pied3D && v.pied3D.dx;
  if (!D) return 0;
  let k = 1; while (k < TENUE.length - 1 && TENUE[k] < f) k++;
  const u = Math.max(0, Math.min(1, (f - TENUE[k - 1]) / (TENUE[k] - TENUE[k - 1])));
  return D[k - 1] + (D[k] - D[k - 1]) * u;
}

const lisse = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Le contour de la semelle, vue de dessus : la pointe en x = 0, le talon en x = -SEMELLE. */
function tracerLaSemelle(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number) {
  const q = (x: number, w: number): [number, number] => [x, w];
  const haut = [q(0, 0), q(-0.004, 0.018), q(-0.022, 0.036), q(-0.060, L_AVANT), q(-0.105, L_AVANT - 0.004), q(-0.165, L_CAMBRE), q(-0.225, L_TALON), q(-0.268, L_TALON - 0.006), q(-SEMELLE, 0)];
  const pts = [...haut, ...haut.slice(1, -1).reverse().map(([x, w]) => [x, -w] as [number, number])];
  c.beginPath();
  // (une courbe qui passe au milieu de chaque cote : le contour n'a pas d'angle)
  for (let i = 0; i <= pts.length; i++) {
    const a = pts[i % pts.length], b = pts[(i + 1) % pts.length], mx = X((a[0] + b[0]) / 2), my = Y((a[1] + b[1]) / 2);
    if (!i) c.moveTo(mx, my); else c.quadraticCurveTo(X(a[0]), Y(a[1]), mx, my);
  }
  c.closePath();
}

/**
 * LA MARQUE DU PIED. Avant la ligne, son contour seul, a la craie. Au-dela, dans la plasticine, l'empreinte : un creux
 * sombre, son bourrelet clair, et les trous des pointes — c'est elle que le juge regarde.
 */
function peindreLaMarque(ecart: number, long: number) {
  const mordu = ecart < 0;
  return imagePeinte((c, w, h) => {
    const X = (x: number) => (TX - 0.03 + x) * PPM, Y = (y: number) => h / 2 + y * PPM;   // (la pointe a 3 cm du bord)
    const xl = X(ecart);                                                        // la ligne, vue de la pointe
    c.lineJoin = 'round';
    const e = long / SEMELLE, semelle = (cc: CanvasRenderingContext2D, fx: (x: number) => number, fy: (y: number) => number) => tracerLaSemelle(cc, x => fx(x * e), y => fy(y * e));
    // la semelle, a la craie
    semelle(c, X, Y);
    c.fillStyle = mordu ? 'rgba(20,24,34,0.20)' : 'rgba(251,146,60,0.55)'; c.fill();
    c.lineWidth = 0.0035 * PPM; c.strokeStyle = mordu ? 'rgba(20,24,34,0.55)' : 'rgba(255,214,170,1)'; c.stroke();
    if (!mordu) return;
    // au-dela de la ligne
    c.save();
    c.beginPath(); c.rect(xl, 0, w, h); c.clip();
    c.clearRect(xl, 0, w, h);
    semelle(c, X, Y);
    c.save();
    c.lineWidth = 0.009 * PPM; c.strokeStyle = 'rgba(214,220,190,0.85)'; c.stroke();      // le bourrelet repousse
    c.clip();
    const g = c.createLinearGradient(xl, 0, X(0), 0);
    g.addColorStop(0, 'rgb(72,78,56)'); g.addColorStop(0.75, 'rgb(48,52,38)'); g.addColorStop(1, 'rgb(28,31,22)');
    c.fillStyle = g; c.fillRect(xl, 0, w, h);
    // les pointes de la chaussure
    c.fillStyle = 'rgb(14,16,11)';
    for (const [x, y] of [[-0.016, 0.004], [-0.034, -0.024], [-0.036, 0.026], [-0.070, -0.030], [-0.072, 0.030]]) { c.beginPath(); c.arc(X(x), Y(y), 0.0032 * PPM, 0, 7); c.fill(); }
    c.restore();
    semelle(c, X, Y);
    c.lineWidth = 0.0028 * PPM; c.strokeStyle = 'rgb(248,113,113)'; c.stroke();
    c.restore();
  }, Math.round(TX * PPM), Math.round(TY * PPM));
}

/** Un disque qui s'efface vers son bord : l'ombre du pied sur le sol. */
function disque() {
  const g = new THREE.CircleGeometry(0.5, 28), n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n }, (_, i) => [0, 0, 0, i ? 0 : 1]).flat()), 4));
  return g;
}

function creer(g: THREE.Group): Objets {
  const plat = (c: number, geo: THREE.BufferGeometry, ordre: number) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, toneMapped: false }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = ordre; g.add(m); return m;
  };
  const P = () => new THREE.PlaneGeometry(1, 1);
  // le mur de lumiere sur la ligne : plein au sol, il s'efface en montant
  const mur = P().rotateY(Math.PI / 2).rotateX(Math.PI / 2);
  mur.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: mur.attributes.position.count }, (_, i) => [1, 1, 1, mur.attributes.position.getZ(i) > 0 ? 0 : 1]).flat()), 4));
  const mMur = plat(0xffffff, mur, 9); (mMur.material as THREE.MeshBasicMaterial).vertexColors = true;
  // les crans de la regle : un par centimetre quand c'est mordu, un tous les dix centimetres sinon
  const base = plat(0xffffff, P(), 10), crans = new THREE.InstancedMesh(P(), base.material as THREE.Material, CRANS);
  g.remove(base); crans.frustumCulled = false; crans.visible = false; crans.renderOrder = 10; g.add(crans);
  const marque = plat(0xffffff, P(), 8), ombre = plat(0xffffff, disque(), 6);
  (ombre.material as THREE.MeshBasicMaterial).vertexColors = true;
  return {
    marque, pour: null, mur: mMur, ligne: plat(0xffffff, P(), 9), zone: plat(VERT, P(), 7),
    regle: plat(0xffffff, P(), 10), bouts: [plat(0xffffff, P(), 10), plat(0xffffff, P(), 10)], rappel: plat(0xffffff, P(), 10), ombre, crans,
  };
}

const poser = (m: THREE.Mesh, x: number, y: number, z: number, lx: number, ly: number, a: number) => {
  m.visible = a > 0.01; if (!m.visible) return;
  m.position.set(x, y, z); m.scale.set(Math.max(1e-4, lx), Math.max(1e-4, ly), 1);
  (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, a);
};

/**
 * Quelle largeur de piste montrer, en metres. D'abord assez pour voir le pied entier se poser ; puis, quand il s'en va,
 * on serre sur ce qui compte — la ligne et la pointe : quatre centimetres doivent se lire a l'oeil, sur un telephone.
 */
export function largeurDuPlan(v: any): number {
  const d = Math.abs(v.ecart), mordu = v.sorte === 'mordu';
  const large = mordu ? 0.62 + d : 0.52 + 1.22 * d, serre = mordu ? 0.25 + 2.0 * d : 0.46 + 1.25 * d;
  return large + (Math.min(large, serre) - large) * lisse((v.t - DEROULE.pose) / (DEROULE.chiffre - DEROULE.pose));
}
/** Ou regarder, le long de l'elan, compte depuis la ligne : le pied, puis le milieu de l'ecart. */
export function centreDuPlan(v: any): number {
  const u = lisse((v.t - DEROULE.pose) / (DEROULE.chiffre - DEROULE.pose));
  return -v.ecart / 2 - (v.sorte === 'mordu' ? 0.07 * (1 - u) : 0.09);
}

/** A chaque image. `y` : l'axe de la piste d'elan ; `pied` : de combien le pied d'appel s'en ecarte. */
export function poserLaPlanche(g: THREE.Group, e: any, L: number, y: number, pied: number) {
  groupe = g;
  const v = e.verdict && !e.verdict.fini ? e.verdict : null;
  if (!v) {
    if (O) for (const m of [O.marque, O.mur, O.ligne, O.zone, O.regle, O.rappel, O.ombre, O.crans, ...O.bouts]) m.visible = false;
    return;
  }
  if (!O) O = creer(g);
  const mordu = v.sorte === 'mordu', t = v.t, D = DEROULE, xp = L - v.ecart, couleur = mordu ? ROUGE : ORANGE;
  if (v.pied3D && v.pied3D.y != null) pied = v.pied3D.y - y;   // (la ou est vraiment sa chaussure)
  // la semelle marque le sol quand le pied s'en va
  const long = v.pied3D ? v.pied3D.long : 0;
  if (long && O.pour !== v) {
    O.pour = v;
    const mat = O.marque.material as THREE.MeshBasicMaterial;
    if (mat.map) mat.map.dispose();
    const tx = new THREE.Texture(peindreLaMarque(v.ecart, long) as any);
    tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; tx.flipY = false; tx.needsUpdate = true;
    mat.map = tx; mat.needsUpdate = true;
  }
  poser(O.marque, xp + 0.03 - TX / 2, y + pied, 0.0222, TX, TY, lisse((t - D.pose) / 0.25));
  // l'ombre du pied : il se pose, puis il s'en va
  const f = instantRejoue(t), pres = f < 0 ? lisse(1 + f / 0.02) : 1 - lisse((f - REJOUE.appui) / 0.09);
  poser(O.ombre, xp - long / 2, y + pied, 0.0221, long * 1.25, 0.19, 0.8 * pres);
  // la ligne s'allume quand le pied la passe (ou quand il se pose bien avant elle)
  const feu = lisse((t - D.pied + 0.25) / 0.3), bat = 0.75 + 0.25 * Math.sin(t * 9);
  (O.ligne.material as THREE.MeshBasicMaterial).color.setHex(mordu ? ROUGE : 0xffffff);
  (O.mur.material as THREE.MeshBasicMaterial).color.setHex(mordu ? ROUGE : 0xffffff);
  poser(O.ligne, L, y, 0.0224, 0.005, LONGUEUR, feu);
  O.mur.visible = feu > 0.01;
  O.mur.position.set(L, y, 0.02 + 0.045); O.mur.scale.set(1, LONGUEUR, 0.09);
  (O.mur.material as THREE.MeshBasicMaterial).opacity = 0.42 * feu * bat * lisse((v.t - DEROULE.pose) / (DEROULE.parti - DEROULE.pose));   // (jamais devant la chaussure : elle y paraissait enfoncee)
  // la regle, du cote de la camera, de la ligne vers la pointe ; un filet la rappelle jusqu'au pied
  const u = regleA(t), cote = v.cote3D || 1, yr = y + pied + cote * 0.085, x1 = L + (xp - L) * u, ep = largeurDuPlan(v) / 55;
  for (const m of [O.regle, O.rappel, O.crans, ...O.bouts]) (m.material as THREE.MeshBasicMaterial).color.setHex(couleur);
  const vu = t >= D.regle ? 1 : 0;
  poser(O.regle, (L + x1) / 2, yr, 0.0226, Math.abs(x1 - L), ep, vu);
  poser(O.bouts[0], L, yr, 0.0227, ep, ep * 6, vu);
  poser(O.bouts[1], x1, yr, 0.0227, ep, ep * 6, vu);
  poser(O.rappel, xp, y + pied + cote * 0.045, 0.0226, ep * 0.4, 0.08, 0.8 * lisse((t - D.chiffre) / 0.15));
  const cran = mordu && Math.abs(v.ecart) <= 0.25 ? 0.01 : 0.10, combien = Math.min(CRANS, Math.floor(Math.abs(x1 - L) / cran - 0.2));
  O.crans.visible = vu > 0 && combien > 0; O.crans.count = Math.max(0, combien);
  for (let i = 0; i < combien; i++) {
    const grand = (i + 1) % 5 === 0 ? 1.5 : 1;
    O.crans.setMatrixAt(i, _cran.makeScale(ep * 0.45, ep * 2.2 * grand, 1).setPosition(L + Math.sign(xp - L) * cran * (i + 1), yr + cote * ep * 1.1 * grand, 0.0228));
  }
  O.crans.instanceMatrix.needsUpdate = true;
  // LA OU LE PIED DEVAIT TOMBER : la planche respire en vert, le temps du conseil
  const ici = lisse((t - D.conseil) / 0.35);
  poser(O.zone, L - LARGEUR / 2, y, 0.0205, LARGEUR, LONGUEUR, ici * (0.34 + 0.20 * Math.sin((t - D.conseil) * 5)));
}
