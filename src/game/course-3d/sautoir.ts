// LA COURSE EN VRAIE 3D — le sautoir du saut en longueur et du triple (27/11/2026).
//
// « On passe les sauts en 3D » (l'auteur, 27/11). Le jeu du saut ne change pas : il vit dans le repere de
// son sautoir (longueur-course.js, sauts-vue.js), la piste d'elan le long de x, la fosse au bout. Il nous
// donne son etat et le passage de ce repere au monde du moteur (G.obstacles.saut3D) ; on y pose la piste
// d'elan, ses lignes, les planches, la fosse et son cadre, et la trace du sauteur dans le sable.

import * as THREE from 'three';
import { figerLaToile } from '../texture-stable';
import { monde } from './scene';
import { ici } from './repere';
import { MONTANTS, BARRE, TAPIS } from '../hauteur.js';
import { ecarterDuSautoir } from '../stades-classiques-3d';

const LARGEUR_PISTE = 1.22;   // longueur.js, PISTE_ELAN.largeur
const PLANCHE = 0.20;         // la planche d'appel, le long de l'elan
const CADRE = 0.12;           // la bordure de la fosse
// m de part et d'autre de l'axe de la piste, et au-dela de ses bouts : le decor ne s'y pose pas (la fosse,
// le juge, et la vue sur la planche). Le meme degagement que G.zoneReservee du decor 2D (longueur-course.js).
const DEGAGE = 4.6;

type Piece = THREE.Mesh;
let pieces: {
  piste: Piece; lignes: Piece[]; planches: Piece[]; plasticines: Piece[]; sable: Piece; cadre: Piece[]; trace: Piece;
  juge: Piece[]; hampe: Piece; drapeau: Piece; grains: THREE.InstancedMesh;
  panneau: Piece; pieds: Piece[]; nuage: THREE.InstancedMesh;
  arbitre: Arbitre; trepieds: THREE.Group[];
} | null = null;
type Arbitre = { corps: THREE.Group; bras: THREE.Group; drapeau: THREE.Mesh };
// (2/12) plus fins et plus nombreux : la gerbe de la reference est une vague de sable, pas des des
const N_GRAINS = 170, N_NUAGE = 9;
// un tirage fixe par grain : la gerbe a sa forme, toujours la meme, que la force etire
const ALEA = Array.from({ length: N_GRAINS * 4 }, (_, i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); });
const _g = new THREE.Matrix4(), _gp = new THREE.Vector3(), _gs = new THREE.Vector3(), _gq = new THREE.Quaternion();
const _B = new THREE.Matrix4(), _P = new THREE.Matrix4(), _q = new THREE.Quaternion();
const _f = new THREE.Vector3(), _l = new THREE.Vector3(), _u = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3();
const _c = new THREE.Vector3(), _s = new THREE.Vector3();

function bloc(couleur: number, ombre = true): Piece {
  const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: couleur }));
  m.matrixAutoUpdate = false; m.receiveShadow = ombre; m.frustumCulled = false;
  monde.add(m);
  return m;
}

// LE GRAIN DU SABLE (2/12, « plus net ») : un semis de points clairs et sombres, repete sur la fosse
function texSable(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!;
  x.fillStyle = '#dcc08a'; x.fillRect(0, 0, 256, 256);
  let g = 7;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  for (let i = 0; i < 5200; i++) {
    const l = r();
    x.fillStyle = l < 0.5 ? `rgba(150,112,62,${0.18 + 0.25 * r()})` : `rgba(255,244,214,${0.2 + 0.3 * r()})`;
    const t = 1 + r() * 1.6; x.fillRect(r() * 256, r() * 256, t, t);
  }
  const tx = new THREE.Texture(figerLaToile(c)); tx.needsUpdate = true;
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(6, 2); tx.colorSpace = THREE.SRGBColorSpace;
  tx.anisotropy = 4;
  return tx;
}

// LE PANNEAU DES DISTANCES, le long de la fosse cote juge (la reference : un bandeau noir, filet jaune, un
// trait par demi-metre et le chiffre de chaque metre). Les metres se comptent depuis la planche active :
// redessine quand elle change (longueur 1 m, triple plus loin).
const PANNEAU_H = 0.34;
let panneauPour = '';
function dessinerPanneau(m: Piece, x0: number, x1: number, ligne: number) {
  const L = x1 - x0, W = 2048, H = 128;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  // La face qui regarde la camera court de droite a gauche dans l'image (la fosse est a gauche, la planche
  // a droite) : les metres sont a leur vraie place, mais chaque chiffre doit etre dessine en miroir pour se
  // lire a l'endroit (mesure du 2/12, rechargement complet).
  g.fillStyle = '#17181c'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#f2c21b'; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 8, W, 8);
  g.fillStyle = '#f4f4f0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '800 58px "Outfit", system-ui, sans-serif';
  for (let k = Math.ceil((x0 - ligne) * 2) / 2; ligne + k <= x1 + 1e-6; k += 0.5) {
    const px = ((ligne + k - x0) / L) * W, entier = Math.abs(k - Math.round(k)) < 1e-6;
    g.fillRect(px - (entier ? 3 : 2), 14, entier ? 6 : 4, entier ? 40 : 24);
    if (entier && px > 30 && px < W - 30) { g.save(); g.translate(px, 84); g.scale(-1, 1); g.fillText(String(Math.round(k)), 0, 0); g.restore(); }
  }
  const tx = new THREE.Texture(figerLaToile(c)); tx.needsUpdate = true; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const mats = m.material as THREE.MeshLambertMaterial[];
  if (mats[3].map) mats[3].map.dispose();
  mats[3].map = tx; mats[3].color.setHex(0xffffff); mats[3].needsUpdate = true;
}

// UN OBJET POSE DANS LE REPERE DU SAUTOIR (x le long de l'elan, y a sa gauche, z en haut) : la meme base que
// `pave`, pour un groupe entier
function poserGroupe(o: THREE.Object3D, s: any, T: any, x: number, y: number) {
  const [d0, h0] = s.monde(x, y), [d1, h1] = s.monde(x + 1, y);
  const p0 = ici(T.posDemi(d0, 0, h0)), p1 = ici(T.posDemi(d1, 0, h1));
  _f.set(p1[0] - p0[0], p1[1] - p0[1], 0).normalize();
  _l.crossVectors(_u, _f);
  o.matrix.makeBasis(_f, _l, _u).setPosition(p0[0], p0[1], 0);
  o.matrixWorldNeedsUpdate = true; o.visible = true;
}
const lambert = (c: number) => new THREE.MeshLambertMaterial({ color: c });
function piece(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
}
// LE JUGE DE LA FOSSE (2/12 : « graphisme plus net ») : des volumes arrondis plutot que trois pavés. Il regarde
// la camera (-y) ; son bras droit, a l'epaule, leve le drapeau.
function creerArbitre(): Arbitre {
  const corps = new THREE.Group(); corps.matrixAutoUpdate = false; corps.frustumCulled = false;
  const pantalon = lambert(0x3c414c), veste = lambert(0x1f2d55), peau = lambert(0x9a6a48), casquette = lambert(0xf2f2ee);
  const jambe = new THREE.CapsuleGeometry(0.075, 0.62, 4, 10).rotateX(Math.PI / 2);
  piece(jambe, pantalon, -0.09, 0, 0.42, corps); piece(jambe, pantalon, 0.09, 0, 0.42, corps);
  piece(new THREE.BoxGeometry(0.14, 0.24, 0.07), lambert(0x15161a), -0.09, -0.04, 0.035, corps);
  piece(new THREE.BoxGeometry(0.14, 0.24, 0.07), lambert(0x15161a), 0.09, -0.04, 0.035, corps);
  piece(new THREE.CapsuleGeometry(0.17, 0.36, 4, 12).rotateX(Math.PI / 2).scale(1.05, 0.72, 1), veste, 0, 0, 1.12, corps);
  piece(new THREE.SphereGeometry(0.11, 14, 10), peau, 0, 0, 1.62, corps);
  piece(new THREE.SphereGeometry(0.115, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), casquette, 0, 0, 1.66, corps);
  piece(new THREE.BoxGeometry(0.16, 0.10, 0.02), casquette, 0, -0.1, 1.67, corps);
  const brasG = new THREE.CapsuleGeometry(0.055, 0.48, 4, 8).rotateX(Math.PI / 2);
  piece(brasG, veste, -0.235, 0, 1.08, corps);
  // le bras du drapeau : un pivot a l'epaule, le bras pend dessous, la hampe dans la main
  const bras = new THREE.Group(); bras.position.set(0.235, 0, 1.36); corps.add(bras);
  piece(brasG, veste, 0, 0, -0.28, bras);
  piece(new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6).rotateX(Math.PI / 2), lambert(0x2a2a2a), 0, 0, -0.72, bras);
  const drapeau = piece(new THREE.BoxGeometry(0.02, 0.46, 0.32), lambert(0xffffff), 0, 0.23, -0.9, bras) as THREE.Mesh;
  monde.add(corps);
  return { corps, bras, drapeau };
}
// LES CAMERAS DE TELEVISION sur trepied, au premier plan cote camera (la reference en a toute une rangee)
function creerTrepied(): THREE.Group {
  const g = new THREE.Group(); g.matrixAutoUpdate = false; g.frustumCulled = false;
  const noir = lambert(0x1c1d21), gris = lambert(0x55585f);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const pied = piece(new THREE.CylinderGeometry(0.018, 0.022, 1.16, 6), gris, Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.55, g);
    pied.rotation.set(Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32, 'XYZ'); pied.rotateX(Math.PI / 2);
  }
  piece(new THREE.BoxGeometry(0.16, 0.16, 0.08), gris, 0, 0, 1.12, g);
  piece(new THREE.BoxGeometry(0.22, 0.42, 0.24), noir, 0, 0, 1.3, g);
  piece(new THREE.CylinderGeometry(0.07, 0.085, 0.24, 14), noir, 0, 0.32, 1.3, g);
  piece(new THREE.BoxGeometry(0.12, 0.12, 0.1), lambert(0x2b2d33), 0, -0.25, 1.36, g);
  monde.add(g);
  return g;
}

function creer() {
  return {
    piste: bloc(0x2c4c9c),                                    // le tartan bleu de l'elan
    lignes: [bloc(0xf4f4f0), bloc(0xf4f4f0)],
    planches: [bloc(0xffffff), bloc(0xffffff)],
    plasticines: [bloc(0x7d8a6a), bloc(0x7d8a6a)],           // le temoin du mordu, juste apres la planche
    sable: (() => { const m = bloc(0xffffff); (m.material as THREE.MeshLambertMaterial).map = texSable(); return m; })(),
    cadre: [bloc(0xe9e6de), bloc(0xe9e6de), bloc(0xe9e6de), bloc(0xe9e6de)],
    // (2/12) un creux ovale, plus un paillasson carre
    trace: (() => {
      const m = bloc(0xb39463, false);
      m.geometry.dispose(); m.geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 28).rotateX(Math.PI / 2);
      return m;
    })(),
    // le juge de la planche, cote piste : pantalon, veste, tete ; et son drapeau
    juge: [bloc(0x4a4f5a), bloc(0x1f2d55), bloc(0x8a5a3c)],
    hampe: bloc(0x2a2a2a),
    drapeau: bloc(0xffffff),
    grains: (() => {
      const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ color: 0xffffff }), N_GRAINS);
      // trois teintes de sable, du clair au mouille
      const teinte = new THREE.Color();
      for (let i = 0; i < N_GRAINS; i++) m.setColorAt(i, teinte.setHex([0xe6cf9c, 0xd2b47a, 0xb8955c][i % 3]));
      m.frustumCulled = false; m.count = 0; monde.add(m); return m;
    })(),
    // le panneau : une face imprimee (celle qui regarde la camera), le reste noir ; et ses deux pieds
    panneau: (() => {
      const mats = Array.from({ length: 6 }, () => new THREE.MeshLambertMaterial({ color: 0x17181c }));
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mats);
      m.matrixAutoUpdate = false; m.frustumCulled = false; monde.add(m); return m;
    })(),
    pieds: [bloc(0x2a2a2a), bloc(0x2a2a2a)],
    arbitre: creerArbitre(),
    trepieds: [creerTrepied(), creerTrepied(), creerTrepied()],
    // LA POUSSIERE de l'impact : quelques bouffees qui gonflent et s'effacent
    nuage: (() => {
      const m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: 0xe9d9b4, transparent: true, opacity: 0.5, depthWrite: false }), N_NUAGE);
      m.frustumCulled = false; m.count = 0; m.renderOrder = 2; monde.add(m); return m;
    })(),
  };
}

/** Le sautoir, a chaque image : rien hors d'un concours de longueur ou de triple. */
export function poserLeSautoir(G: any, T: any) {
  const s = G.obstacles && G.obstacles.saut3D;
  const e = s && s.etat();
  if (!e || s.hauteur) { if (pieces) toutes(pieces).forEach(m => { m.visible = false; }); cacherRuban(); }
  if (!e) cacherEventail();
  if (!e || !s.hauteur) { if (hauteur) toutesH(hauteur).forEach(m => { m.visible = false; }); }
  if (!e || s.hauteur) ecarterDuSautoir(null);
  if (!e) return;
  if (s.hauteur) { poserLaHauteur(s, e, T); return; }
  if (!pieces) pieces = creer();
  const P = pieces;
  // un pave du sautoir : de x0 a x1 le long de l'elan, centre en y (repere du sautoir), du sol a z
  const pave = (m: Piece, x0: number, x1: number, y: number, larg: number, z0: number, z1: number) => {
    const xm = (x0 + x1) / 2;
    const [d0, h0] = s.monde(xm, y), [d1, h1] = s.monde(xm + 1, y);
    const p0 = ici(T.posDemi(d0, 0, h0)), p1 = ici(T.posDemi(d1, 0, h1));
    _f.set(p1[0] - p0[0], p1[1] - p0[1], 0).normalize();
    _l.crossVectors(_u, _f);
    _B.makeBasis(_f, _l, _u).setPosition(p0[0], p0[1], 0);
    _P.compose(_c.set(0, 0, (z0 + z1) / 2), _q, _s.set(Math.max(1e-3, x1 - x0), larg, Math.max(1e-3, z1 - z0)));
    m.matrix.copy(_P.premultiply(_B));
    m.matrixWorldNeedsUpdate = true;
    m.visible = true;
  };
  const F = s.fosse, y = e.pisteY;
  const fin = e.fosseX + (F.fond - F.debut);
  // la zone du sautoir, dans le monde : la haie fleurie de la Riviera s'y efface (stades-classiques-3d.ts)
  {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const xs of [e.depart - 3 - DEGAGE, fin + CADRE + DEGAGE]) for (const ys of [y - DEGAGE, y + DEGAGE]) {
      const [d, h] = s.monde(xs, ys), p = ici(T.posDemi(d, 0, h));
      x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
    }
    ecarterDuSautoir({ x0, x1, y0, y1 });
  }
  // la piste d'elan, de la marque de depart jusqu'au sable, et ses deux lignes blanches
  pave(P.piste, e.depart - 3, e.fosseX, y, LARGEUR_PISTE, 0, 0.012);
  P.lignes.forEach((m, i) => pave(m, e.depart - 3, e.fosseX, y + (i ? 1 : -1) * (LARGEUR_PISTE / 2 + 0.025), 0.05, 0, 0.014));
  // les planches : on ne se sert que d'une, l'autre reste a sa place (longueur 1 m, triple plus loin)
  e.planches.forEach((pl: any, i: number) => {
    pave(P.planches[i], pl.x - PLANCHE, pl.x, y, LARGEUR_PISTE, 0, 0.016);
    pave(P.plasticines[i], pl.x, pl.x + 0.10, y, LARGEUR_PISTE, 0, pl.actif ? 0.02 : 0.014);
  });
  // la fosse : le sable a niveau de la planche, et son cadre
  pave(P.sable, e.fosseX, fin, y, F.largeur, 0, 0.018);
  const L = F.largeur / 2 + CADRE / 2;
  pave(P.cadre[0], e.fosseX - CADRE, fin + CADRE, y - L, CADRE, 0, 0.04);
  pave(P.cadre[1], e.fosseX - CADRE, fin + CADRE, y + L, CADRE, 0, 0.04);
  pave(P.cadre[2], e.fosseX - CADRE, e.fosseX, y, F.largeur, 0, 0.03);
  pave(P.cadre[3], fin, fin + CADRE, y, F.largeur, 0, 0.04);
  // le panneau des distances, de la premiere marque de la fosse a son fond, juste derriere le cadre cote juge
  {
    const x0 = e.fosseX + 0.2, x1 = fin - 0.2, yp = y + L + 0.32;
    const cle = `${e.ligne}|${x0.toFixed(2)}|${x1.toFixed(2)}`;
    if (cle !== panneauPour) { panneauPour = cle; dessinerPanneau(P.panneau, x0, x1, e.ligne); }
    pave(P.panneau, x0, x1, yp, 0.06, 0.12, 0.12 + PANNEAU_H);
    pave(P.pieds[0], x0 + 0.3, x0 + 0.36, yp + 0.05, 0.05, 0, 0.13);
    pave(P.pieds[1], x1 - 0.36, x1 - 0.3, yp + 0.05, 0.05, 0, 0.13);
  }
  // la trace du sauteur dans le sable : un creux plus sombre la ou les talons sont tombes
  const t = e.empreinte;
  if (t) pave(P.trace, t.x - 0.25, t.x + 0.55, t.y, 0.45, 0.018, 0.022);
  else P.trace.visible = false;

  // LE JUGE, au bord de la fosse cote piste, face a la camera : il leve le drapeau BLANC quand l'essai est
  // bon, ROUGE quand il est nul (e.drapeau, longueur-course.js). Le bras monte en un quart de seconde. Pose
  // a la planche, il levait son drapeau hors du cadre : la camera est alors sur le sauteur, dans le sable.
  // (il se tient pres de la trace, comme le juge du decametre : un metre derriere elle, cote piste)
  const xj = Math.max(e.fosseX + 1.4, (e.empreinte ? e.empreinte.x : e.fosseX + 6) - 1.0), yj = y + F.largeur / 2 + 0.9;
  const Ar = P.arbitre;
  poserGroupe(Ar.corps, s, T, xj, yj);
  const dr = e.drapeau;
  if (dr) {
    const monte = Math.min(1, dr.age / 0.25);
    Ar.bras.rotation.y = -Math.PI * 0.86 * monte * (2 - monte);
    Ar.drapeau.visible = true;
    (Ar.drapeau.material as THREE.MeshLambertMaterial).color.setHex(dr.blanc ? 0xf6f6f2 : 0xd41f26);
  } else { Ar.bras.rotation.y = 0; Ar.drapeau.visible = false; }
  P.juge.forEach(m => { m.visible = false; }); P.hampe.visible = false; P.drapeau.visible = false;
  // les cameras sur trepied, entre la camera du plan large et la fosse, assez basses pour ne rien cacher
  P.trepieds.forEach((g, i) => poserGroupe(g, s, T, e.fosseX + 0.6 + i * 3.6, y - (F.largeur / 2 + 4.6 + (i % 2) * 0.8)));

  aidesDuSautoir(s, e, T, pave);

  // LA GERBE DE SABLE, a l'impact (e.gerbe, 0,7 s) : des grains projetes devant et sur les cotes, qui
  // retombent ; la force vient de la vitesse du sauteur.
  const g = e.gerbe;
  if (g && g.t < 0.7) {
    const k = g.force || 1, tt = g.t;
    for (let i = 0; i < N_GRAINS; i++) {
      const a = ALEA[i * 4], b = ALEA[i * 4 + 1], c = ALEA[i * 4 + 2], d = ALEA[i * 4 + 3];
      const vx = k * (0.6 + 3.2 * a), vy = (b - 0.5) * 2.6 * k, vz = k * (0.9 + 2.6 * c);
      const z = Math.max(0.02, 0.03 + vz * tt - 4.9 * tt * tt);
      const [dd, hh] = s.monde(g.x + vx * tt, g.y + vy * tt);
      const q = ici(T.posDemi(dd, 0, hh));
      const taille = (0.010 + 0.018 * d) * Math.max(0, 1 - tt / 0.7);
      _g.compose(_gp.set(q[0], q[1], z), _gq.identity(), _gs.set(taille, taille, taille));
      P.grains.setMatrixAt(i, _g);
    }
    P.grains.count = N_GRAINS; P.grains.instanceMatrix.needsUpdate = true; P.grains.visible = true;
  } else P.grains.count = 0;
  // la poussiere : devant et autour des talons, elle monte un peu, gonfle et s'efface en une seconde
  if (g && g.t < 1.1) {
    const k = g.force || 1, tt = g.t, f = tt / 1.1;
    for (let i = 0; i < N_NUAGE; i++) {
      const a = ALEA[i * 7 % ALEA.length], b = ALEA[(i * 7 + 3) % ALEA.length];
      const [dd, hh] = s.monde(g.x + 0.15 + (0.2 + 0.9 * a) * k * (0.4 + f), g.y + (b - 0.5) * 0.9 * k);
      const q = ici(T.posDemi(dd, 0, hh));
      const r = (0.10 + 0.16 * b) * k * (0.5 + 1.6 * f);
      _g.compose(_gp.set(q[0], q[1], 0.05 + r * 0.6 + 0.25 * f), _gq.identity(), _gs.set(r, r, r * 0.7));
      P.nuage.setMatrixAt(i, _g);
    }
    (P.nuage.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - f) * (1 - f);
    P.nuage.count = N_NUAGE; P.nuage.instanceMatrix.needsUpdate = true; P.nuage.visible = true;
  } else P.nuage.count = 0;
}


/* ------------------------------------------- les aides de la 2D, en 3D */

// LE RUBAN D'APPEL ET L'EVENTAIL DE L'ANGLE (l'auteur, 09/12 : « sur les deux sauts je ne vois pas, a l'arrivee de la
// planche, la zone coloree comme sur la version 2D, et je ne vois pas le choix de l'angle »). Les memes que la 2D
// (longueur-rendu.js : rubanDAppel, dessinerAngle ; hauteur-rendu.js : dessinerAngle), aux memes places, memes
// couleurs, memes seuils :
//   - le ruban, au sol juste avant la planche qui sert : jaune ou le pied se poserait trop loin, vert dans la bonne
//     zone, vert vif dans les vingt derniers centimetres, rouge au-dela de la ligne ; il s'eteint a l'appel ;
//   - l'eventail, dans le plan vertical de l'elan, au pied d'appel : l'arc pale, le secteur juste en vert, l'aiguille
//     qui monte avec le pouce (verte, jaune ou rouge) et le chiffre de l'angle.
type Eventail = { g: THREE.Group; arc: THREE.Mesh; secteur: THREE.Mesh; aiguille: THREE.Group; trait: THREE.Mesh; texte: THREE.Sprite; cle: string; deg: number; teinte: number };
let ruban: { m: THREE.Mesh; ligne: THREE.Mesh } | null = null;
let eventail: Eventail | null = null;
const R_EV = 1.25;
const basique = (c: number, o = 1, devant = false) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, depthTest: !devant, side: THREE.DoubleSide });

function creerRuban() {
  // le degrade, de L - maxi - 0,6 a L + 0,35 : il se refait si la longueur change (rubanTex)
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 3; monde.add(m);
  const ligne = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basique(0xffffff, 0.85));
  ligne.matrixAutoUpdate = false; ligne.frustumCulled = false; ligne.renderOrder = 4; monde.add(ligne);
  return { m, ligne };
}
let rubanPour = -1;
function rubanTex(mat: THREE.MeshBasicMaterial, maxi: number) {
  if (rubanPour === maxi) return;
  rubanPour = maxi;
  const W = 512, c = document.createElement('canvas'); c.width = W; c.height = 4;
  const g = c.getContext('2d')!, n = maxi + 0.95, t = (x: number) => Math.max(0, Math.min(1, (x + maxi + 0.6) / n));
  // x : la distance a la ligne (negative avant elle)
  const d = g.createLinearGradient(0, 0, W, 0);
  d.addColorStop(0, 'rgba(250,214,60,0)');
  d.addColorStop(t(-maxi), 'rgba(250,214,60,0.75)');
  d.addColorStop(t(-0.45), 'rgba(96,222,110,0.8)');
  d.addColorStop(t(-0.2), 'rgba(60,240,120,0.95)');
  d.addColorStop(t(-0.001), 'rgba(160,255,170,1)');
  d.addColorStop(t(0.001), 'rgba(240,60,60,0.9)');
  d.addColorStop(1, 'rgba(240,60,60,0)');
  g.fillStyle = d; g.fillRect(0, 0, W, 4);
  if (mat.map) mat.map.dispose();
  const tx = new THREE.Texture(figerLaToile(c)); tx.needsUpdate = true; tx.colorSpace = THREE.SRGBColorSpace;
  mat.map = tx; mat.needsUpdate = true;
}

function texteAngle(deg: number, couleur: string): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d')!;
  g.font = '800 44px ui-monospace, monospace'; g.textAlign = 'left'; g.textBaseline = 'middle';
  g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.strokeText(`${deg}°`, 6, 34);
  g.fillStyle = couleur; g.fillText(`${deg}°`, 6, 34);
  const tx = new THREE.Texture(figerLaToile(c)); tx.needsUpdate = true; tx.colorSpace = THREE.SRGBColorSpace; return tx;
}

function creerEventail(): Eventail {
  const g = new THREE.Group(); g.matrixAutoUpdate = false; g.frustumCulled = false;
  // (devant le sauteur, comme la 2D le peint par-dessus : ses jambes le cachaient a moitie)
  const arc = new THREE.Mesh(new THREE.BufferGeometry(), basique(0xffffff, 0.28, true)); arc.renderOrder = 5; g.add(arc);
  const secteur = new THREE.Mesh(new THREE.BufferGeometry(), basique(0x4ade80, 0.35, true)); secteur.renderOrder = 5; g.add(secteur);
  // l'aiguille : un pivot au pied, tourne dans le plan vertical (x devant, z en haut) autour de -y
  const aiguille = new THREE.Group(); g.add(aiguille);
  const trait = new THREE.Mesh(new THREE.BoxGeometry(R_EV * 1.12, 0.035, 0.035).translate(R_EV * 0.56, 0, 0), basique(0x4ade80, 1, true));
  trait.renderOrder = 6; aiguille.add(trait);
  const texte = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
  texte.scale.set(0.5, 0.25, 1); texte.position.set(R_EV * 1.12 + 0.28, 0, 0.06); texte.renderOrder = 7; aiguille.add(texte);
  monde.add(g);
  return { g, arc, secteur, aiguille, trait, texte, cle: '', deg: -1, teinte: -1 };
}
/** Un bout d'anneau (ou un secteur plein, r0 = 0) de a0 a a1 degres, dans le plan x-z. */
function anneau(r0: number, r1: number, a0: number, a1: number): THREE.BufferGeometry {
  const pts: number[] = [], n = Math.max(2, Math.ceil((a1 - a0) / 2));
  for (let i = 0; i < n; i++) {
    const u = (a0 + (a1 - a0) * i / n) * Math.PI / 180, v = (a0 + (a1 - a0) * (i + 1) / n) * Math.PI / 180;
    const A = [Math.cos(u) * r0, 0, Math.sin(u) * r0], B = [Math.cos(u) * r1, 0, Math.sin(u) * r1];
    const C = [Math.cos(v) * r1, 0, Math.sin(v) * r1], D = [Math.cos(v) * r0, 0, Math.sin(v) * r0];
    pts.push(...A, ...B, ...C, ...A, ...C, ...D);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return geo;
}
/**
 * L'eventail, pose au pied d'appel (x, y du sautoir), tourne vers `dir` (le sens de l'elan, dans le repere du
 * sautoir), de `a0` a `a1` degres, le secteur juste de `v0` a `v1`. `couleur` de l'aiguille ; `w` son opacite.
 */
function poserEventail(s: any, T: any, x: number, y: number, dir: number[], a0: number, a1: number, v0: number, v1: number,
  angle: number, couleur: number, css: string, w: number, deFace = false) {
  if (!eventail) eventail = creerEventail();
  const E = eventail;
  const [dA, hA] = s.monde(x, y), [dB, hB] = s.monde(x + dir[0], y + dir[1]);
  const p0 = ici(T.posDemi(dA, 0, hA)), p1 = ici(T.posDemi(dB, 0, hB));
  _f.set(p1[0] - p0[0], p1[1] - p0[1], 0).normalize();
  // a la hauteur l'elan court vers la camera (-y) : l'eventail dans son plan se voyait par la tranche, un trait.
  // On le dresse face a la camera (plan x-z), du cote ou court le sauteur dans l'image.
  if (deFace) _f.set(_f.x < 0 ? -1 : 1, 0, 0);
  _l.crossVectors(_u, _f);
  // a la hauteur la camera reste loin (plan large du tapis) : l'eventail y est deux fois plus grand
  const k = deFace ? 2.2 : 1;
  E.g.matrix.makeBasis(_f.multiplyScalar(k), _l.multiplyScalar(k), _v.copy(_u).multiplyScalar(k)).setPosition(p0[0], p0[1], 0.02);
  E.g.matrixWorldNeedsUpdate = true; E.g.visible = w > 0.01;
  const cle = `${a0}|${a1}|${v0}|${v1}`;
  if (cle !== E.cle) {
    E.cle = cle;
    E.arc.geometry.dispose(); E.arc.geometry = anneau(R_EV - 0.02, R_EV + 0.02, a0, a1);
    E.secteur.geometry.dispose(); E.secteur.geometry = anneau(0, R_EV, v0, v1);
  }
  (E.arc.material as THREE.MeshBasicMaterial).opacity = (deFace ? 0.5 : 0.28) * w;
  (E.secteur.material as THREE.MeshBasicMaterial).opacity = (deFace ? 0.55 : 0.35) * w;
  E.aiguille.rotation.set(0, -angle * Math.PI / 180, 0);
  // le chiffre : au bout de l'aiguille ; a la hauteur il y tombait sous le texte du haut de l'ecran (la
  // camera est loin, l'eventail grand) : il se pose bas, derriere le pied d'appel, sur la piste d'elan
  const porteur = deFace ? E.g : E.aiguille;
  if (E.texte.parent !== porteur) porteur.add(E.texte);
  if (deFace) E.texte.position.set(-0.5, 0, 0.32); else E.texte.position.set(R_EV * 1.12 + 0.28, 0, 0.06);
  const tm = E.trait.material as THREE.MeshBasicMaterial; tm.color.setHex(couleur); tm.opacity = w;
  const deg = Math.round(angle), sm = E.texte.material as THREE.SpriteMaterial;
  if (deg !== E.deg || couleur !== E.teinte) {
    E.deg = deg; E.teinte = couleur;
    if (sm.map) sm.map.dispose();
    sm.map = texteAngle(deg, css); sm.needsUpdate = true;
  }
  sm.opacity = w;   // (un sprite reste droit a l'ecran : le chiffre ne tourne pas avec l'aiguille)
}
function cacherEventail() { if (eventail) eventail.g.visible = false; }
function cacherRuban() { if (ruban) { ruban.m.visible = false; ruban.ligne.visible = false; } }

/** Le ruban et l'eventail de la longueur et du triple. */
function aidesDuSautoir(s: any, e: any, T: any, pave: (m: Piece, x0: number, x1: number, y: number, larg: number, z0: number, z1: number) => void) {
  const y = e.pisteY, L = e.ligne, maxi = s.appelMaxi || 3;
  const vis = e.phase === 'attente' || e.phase === 'elan' ? 1 : e.phase === 'appel' && !e.bond ? Math.max(0, 1 - e.t / 0.25) : 0;
  if (vis > 0.01) {
    if (!ruban) ruban = creerRuban();
    const mat = ruban.m.material as THREE.MeshBasicMaterial;
    rubanTex(mat, maxi);
    mat.opacity = vis;
    const d = LARGEUR_PISTE / 2 * 0.92 * 2;
    // le plan est a plat : `pave` l'etire comme une boite de hauteur nulle (une dalle)
    pave(ruban.m as Piece, L - maxi - 0.6, L + 0.35, y, d, 0.019, 0.019);
    pave(ruban.ligne as Piece, L - 0.2 - 0.012, L - 0.2 + 0.012, y, d, 0.021, 0.021);
    (ruban.ligne.material as THREE.MeshBasicMaterial).opacity = 0.85 * vis;
  } else cacherRuban();
  const a = e.appel;
  if (a && (e.phase === 'appel' || (e.phase === 'vol' && e.vol && e.vol.t < 0.35))) {
    const angle = e.phase === 'appel' ? a.angle : (e.angleEnvol ?? a.angle);
    const vise = e.angleVise || [19, 24];
    const bon = angle >= vise[0] && angle <= vise[1], loin = angle < vise[0] - 5 || angle > vise[1] + 5;
    const [c, css] = bon ? [0x4ade80, 'rgb(74,222,128)'] : loin ? [0xf87171, 'rgb(248,113,113)'] : [0xfad63c, 'rgb(250,214,60)'];
    const w = e.phase === 'appel' ? 1 : Math.max(0, 1 - e.vol.t / 0.35);
    poserEventail(s, T, a.orteil, y, [1, 0], 5, 45, vise[0], vise[1], angle, c, css, w);
  } else cacherEventail();
}

function toutes(P: NonNullable<typeof pieces>): THREE.Object3D[] {
  return [P.piste, P.sable, P.trace, ...P.lignes, ...P.planches, ...P.plasticines, ...P.cadre, ...P.juge, P.hampe, P.drapeau, P.grains,
    P.panneau, ...P.pieds, P.nuage, P.arbitre.corps, ...P.trepieds];
}

/* ------------------------------------------------------------ la hauteur */

// LE SAUT EN HAUTEUR (hauteur-course.js) : l'aire d'elan en tartan, le tapis, les deux montants, la barre — qui
// TREMBLE quand on l'effleure et TOMBE quand on la touche (e.barre.chute : chaque bout quitte son taquet,
// longueur-course la fait rebondir sur le tapis) — et le juge au drapeau, a cote du tapis.
let hauteur: { aire: Piece; tapis: Piece; dessus: Piece; montants: Piece[]; barre: Piece; juge: Piece[]; hampe: Piece; drapeau: Piece; marques: Piece[] } | null = null;
const _a3 = new THREE.Vector3(), _b3 = new THREE.Vector3(), _d3 = new THREE.Vector3(), _y3 = new THREE.Vector3(0, 1, 0);

function toutesH(H: NonNullable<typeof hauteur>): Piece[] {
  return [H.aire, H.tapis, H.dessus, ...H.montants, H.barre, ...H.juge, H.hampe, H.drapeau, ...H.marques];
}

function poserLaHauteur(s: any, e: any, T: any) {
  if (!hauteur) hauteur = {
    aire: bloc(0x8e3a2a), tapis: bloc(0x1d4f9e), dessus: bloc(0x2a66c4),
    montants: [bloc(0xb9c0c8), bloc(0xb9c0c8)], barre: bloc(0xf2c21b),
    juge: [bloc(0x4a4f5a), bloc(0x1f2d55), bloc(0x8a5a3c)], hampe: bloc(0x2a2a2a), drapeau: bloc(0xffffff),
    // les reperes que l'athlete colle lui-meme (hauteur-rendu.js) : sa marque, le debut de sa courbe
    marques: [bloc(0xf09e2e, false), bloc(0xf09e2e, false)],
  };
  const H = hauteur;
  cacherRuban();
  // L'EVENTAIL DE L'ANGLE A L'APPEL, comme la 2D (hauteur-rendu.js, dessinerAngle) : de 25 a 75 degres, le secteur
  // juste a 2,5 degres de part et d'autre de l'angle vise, l'aiguille verte, jaune (6 degres) ou rouge
  const a = e.appel;
  if (a && (e.phase === 'appel' || (e.phase === 'vol' && e.vol && e.vol.t < 0.3))) {
    const vise = a.vise ? a.vise.angle : 48, ec = Math.abs(a.angle - vise);
    const [c, css] = ec <= 2.5 ? [0x4ade80, 'rgb(74,222,128)'] : ec <= 6 ? [0xfad63c, 'rgb(250,214,60)'] : [0xf87171, 'rgb(248,113,113)'];
    const w = e.phase === 'appel' ? 1 : Math.max(0, 1 - e.vol.t / 0.3);
    poserEventail(s, T, a.pointe[0], a.pointe[1], e.sautoir.dir, 25, 75, vise - 2.5, vise + 2.5, a.angle, c, css, w, true);
  } else cacherEventail();
  // un point du sautoir (x, y, z) dans le monde
  const ou = (v: THREE.Vector3, x: number, y: number, z: number) => {
    const [d, h] = s.monde(x, y); const q = ici(T.posDemi(d, 0, h)); return v.set(q[0], q[1], z);
  };
  // un pave aligne sur le sautoir : de x0 a x1, de y0 a y1, de z0 a z1
  const pave = (m: Piece, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => {
    const xm = (x0 + x1) / 2, ym = (y0 + y1) / 2;
    ou(_a3, xm, ym, 0); ou(_b3, xm + 1, ym, 0);
    _f.subVectors(_b3, _a3).normalize(); _l.crossVectors(_u, _f);
    _B.makeBasis(_f, _l, _u).setPosition(_a3.x, _a3.y, 0);
    _P.compose(_c.set(0, 0, (z0 + z1) / 2), _q.identity(), _s.set(Math.max(1e-3, x1 - x0), Math.max(1e-3, y1 - y0), Math.max(1e-3, z1 - z0)));
    m.matrix.copy(_P.premultiply(_B)); m.matrixWorldNeedsUpdate = true; m.visible = true;
  };
  // un baton d'un point a l'autre (la barre qui tombe n'est plus alignee)
  const baton = (m: Piece, a: number[], b: number[], ep: number) => {
    ou(_a3, a[0], a[1], a[2]); ou(_b3, b[0], b[1], b[2]);
    _d3.subVectors(_b3, _a3); const L = _d3.length();
    _q.setFromUnitVectors(_y3, _d3.divideScalar(L));
    m.matrix.compose(_c.addVectors(_a3, _b3).multiplyScalar(0.5), _q, _s.set(ep, L, ep));
    m.matrixWorldNeedsUpdate = true; m.visible = true;
  };
  const S = e.sautoir, bx = S.x, by = S.y, demi = MONTANTS.ecart / 2;
  // l'aire d'elan : tout le J, de la marque au plan de la barre, et un peu au-dela
  // (le demi-cercle d'elan, ramene a un rectangle : de la fin de la courbe au plan, sur la largeur du tapis et du J)
  pave(H.aire, S.finCourbe[0] - 4, bx + 0.4, by - TAPIS.largeur / 2 - 1, Math.max(S.finCourbe[1], S.courbe[1]) + 1.5, 0, 0.012);
  // ses deux reperes, l'adhesif de couleur de la 2D
  [S.marque, S.courbe].forEach((q: number[], i: number) => pave(H.marques[i], q[0] - 0.05, q[0] + 0.05, q[1] - 0.22, q[1] + 0.22, 0.012, 0.016));
  // le tapis, a dix centimetres du plan, et son dessus plus clair
  const tx0 = bx + MONTANTS.jeuTapis;
  pave(H.tapis, tx0, tx0 + TAPIS.profondeur, by - TAPIS.largeur / 2, by + TAPIS.largeur / 2, 0, TAPIS.hauteur - 0.03);
  pave(H.dessus, tx0 + 0.02, tx0 + TAPIS.profondeur - 0.02, by - TAPIS.largeur / 2 + 0.02, by + TAPIS.largeur / 2 - 0.02, TAPIS.hauteur - 0.03, TAPIS.hauteur);
  // les montants, de part et d'autre, trente centimetres au-dessus de la barre
  const haut = Math.max(2.0, e.hauteur + 0.3);
  H.montants.forEach((m, i) => pave(m, bx - 0.03, bx + 0.03, by + (i ? 1 : -1) * (demi + MONTANTS.depasse) - 0.03, by + (i ? 1 : -1) * (demi + MONTANTS.depasse) + 0.03, 0, haut));
  // la barre : posee, tremblante, ou qui tombe bout par bout
  const ch = e.barre && e.barre.chute, tr = e.barre && e.barre.tremble, ep = BARRE.diametre * 1.6;
  if (ch) {
    const [b0, b1] = ch.bouts;
    baton(H.barre, [b0.x, by - BARRE.longueur / 2, b0.z], [b1.x, by + BARRE.longueur / 2, b1.z], ep);
  } else {
    const dz = tr ? tr.amp * Math.sin(tr.t * 38) * Math.exp(-4 * tr.t) : 0;
    baton(H.barre, [bx, by - BARRE.longueur / 2, e.hauteur], [bx, by + BARRE.longueur / 2, e.hauteur + dz], ep);
  }
  // le juge, a cote du tapis cote camera, et son drapeau blanc ou rouge
  // (au coin du tapis oppose a l'elan : la camera le voit sans qu'il cache la barre)
  const xj = bx + TAPIS.profondeur + 0.9, yj = by - TAPIS.largeur / 2 + 0.6;
  pave(H.juge[0], xj - 0.12, xj + 0.12, yj - 0.15, yj + 0.15, 0, 0.82);
  pave(H.juge[1], xj - 0.14, xj + 0.14, yj - 0.2, yj + 0.2, 0.82, 1.48);
  pave(H.juge[2], xj - 0.10, xj + 0.10, yj - 0.095, yj + 0.095, 1.50, 1.72);
  const dr = e.drapeau;
  if (dr) {
    const monte = Math.min(1, dr.age / 0.25), hz = 1.25 + 0.95 * monte * (2 - monte);
    pave(H.hampe, xj - 0.015, xj + 0.015, yj + 0.24, yj + 0.27, hz - 0.65, hz);
    pave(H.drapeau, xj - 0.01, xj + 0.01, yj + 0.27, yj + 0.77, hz - 0.36, hz);
    (H.drapeau.material as THREE.MeshLambertMaterial).color.setHex(dr.blanc ? 0xf6f6f2 : 0xd41f26);
  } else { H.hampe.visible = false; H.drapeau.visible = false; }
}
