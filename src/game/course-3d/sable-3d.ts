// LA COURSE EN VRAIE 3D — LE SABLE ET LES EFFETS DU SAUT (23/12/2026).
//
// « Ajoute les effets d'un saut parfait existant sur la version 2D sur la 3D » (l'auteur, 23/12). Rien n'est invente
// ici : le jeu produit deja tout, pour la 2D comme pour la 3D (longueur-course.js, longueur-sensations.js) — les
// gerbes, les grains, l'onde du choc, la trainee du vol, les empreintes, le decametre, les lignes de la television, la
// marque du pied mordu. La 2D les dessinait (longueur-rendu.js) ; la 3D n'en montrait que l'empreinte, un seul creux
// pour toutes les receptions. Memes durees, memes couleurs, memes tailles que la 2D.
//
// TOUT VIT DANS UN GROUPE pose sur le repere du sautoir (x le long de l'elan, y a sa gauche, z en haut) : un seul
// changement de repere par image, pas un par grain.

import * as THREE from 'three';
import { figerLaToile } from '../texture-stable';
import { SENSATIONS } from '../longueur-sensations.js';
import { monde } from './scene';
import { ici } from './repere';
import { poserLaPlanche } from './planche-3d';
import MANIFESTE from '../longueur-manifeste.json';

const IMAGES = import.meta.glob('../../assets/longueur/empreinte-*-terre.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const MAX_GERBES = 2, N_GERBE = 150, N_NUAGE = 14;
const MAX_LIGNES = 3, TIRETS = 10;
// un tirage fixe par grain : la gerbe a sa forme, que la force etire
const ALEA = Array.from({ length: N_GERBE * 4 }, (_, i) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); });
const TERRE = [0xe2c28c, 0xcca870, 0xf0d6a8], PISTE = [0xc4786c, 0xaa6056, 0xdc9688];

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _0 = new THREE.Quaternion();
const _x = new THREE.Vector3(1, 0, 0), _v = new THREE.Vector3(), _c = new THREE.Color();
const _f = new THREE.Vector3(), _l = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);

/* ----------------------------------------- les empreintes, celles de la 2D */

// LES IMAGES DE LA 2D SONT VUES DE DESSUS (rendues sous Blender, 128 points par metre) : elles se posent a plat telles
// quelles. Mais chaque reception de la 3D touche le sable a sa facon et a son instant (sauts-receptions.js, sableDe) :
// on n'y prend donc que les pieces — la tranchee d'un talon, le creux d'une hanche, une main, un pas — et chacune se
// pose la ou ce corps-la a touche. Deux receptions differentes laissent deux traces differentes.
type Piece = { f: string; r: [number, number, number, number]; doux: number };   // r : x0, y0, x1, y1 dans l'image (0-1)
const PIECES: Record<string, Piece> = {
  talon: { f: 'pieds', r: [0.10, 0.27, 0.36, 0.50], doux: 0.10 },
  fesses: { f: 'assis', r: [0.13, 0.18, 0.52, 0.82], doux: 0.16 },
  main: { f: 'avant', r: [0.64, 0.16, 0.82, 0.34], doux: 0.18 },
  pas: { f: 'course', r: [0.02, 0.44, 0.31, 0.78], doux: 0.12 },
  eclats: { f: 'avant', r: [0.70, 0.10, 0.99, 0.80], doux: 0.10 },
  assis: { f: 'assis', r: [0, 0, 1, 1], doux: 0.02 },
  course: { f: 'course', r: [0, 0, 1, 1], doux: 0.02 },
};
const PPM = 128;
const OPACITE = 0.62;   // sous le soleil de la 3D, l'ombre peinte dans l'image s'ajoute a celle de la scene : a pleine force, le trou etait noir
const textures = new Map<string, { t: THREE.Texture; l: number; h: number }>();
let demandees = false;
function chargerLesPieces() {
  if (demandees) return;
  demandees = true;
  const base = ((import.meta as any).env?.BASE_URL || '/').replace(/\/$/, '');
  for (const f of new Set(Object.values(PIECES).map(p => p.f))) {
    const url = IMAGES[`../../assets/longueur/empreinte-${f}-terre.webp`];
    if (!url) continue;
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      for (const [nom, p] of Object.entries(PIECES)) if (p.f === f) {
        const W = im.naturalWidth, H = im.naturalHeight, [x0, y0, x1, y1] = p.r;
        const w = Math.round((x1 - x0) * W), h = Math.round((y1 - y0) * H);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        const g = cv.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(im, x0 * W, y0 * H, w, h, 0, 0, w, h);
        const px = figerLaToile(cv), d = px.data;
        // les bords s'effacent : une piece coupee dans une image ne montre pas sa coupe
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
          const b = Math.min(i, w - 1 - i) / w, c = Math.min(j, h - 1 - j) / h, k = Math.min(1, Math.min(b, c) / p.doux);
          d[(j * w + i) * 4 + 3] *= k * k * (3 - 2 * k);
        }
        const t = new THREE.Texture(px as any); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
        textures.set(nom, { t, l: w / PPM, h: h / PPM });
      }
    };
    im.src = /^(https?:|\/|data:)/.test(url) ? url : base + '/' + url;
  }
}

/* --------------------------------------------------------------- les objets */

type Effets = {
  g: THREE.Group; gerbes: THREE.InstancedMesh; nuage: THREE.Points; grains: THREE.InstancedMesh;
  onde: THREE.Mesh; creux: THREE.Mesh; trainee: THREE.Points; tampons: THREE.Mesh[]; ruban: THREE.Mesh[]; mordu: THREE.Mesh;
  lignes: { tirets: THREE.InstancedMesh; chiffre: THREE.Sprite; cle: string }[];
};
let E: Effets | null = null;

const plat = (c: number, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide });

function creer(): Effets {
  const g = new THREE.Group(); g.matrixAutoUpdate = false;
  const lot = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, ordre = 0) => {
    const m = new THREE.InstancedMesh(geo, mat, n);
    m.frustumCulled = false; m.count = 0; m.renderOrder = ordre; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(m); return m;
  };
  const mettre = <O extends THREE.Object3D>(o: O, ordre: number): O => { o.frustumCulled = false; o.visible = false; o.renderOrder = ordre; g.add(o); return o; };
  const grain = new THREE.OctahedronGeometry(1, 0);
  const gerbes = lot(grain, new THREE.MeshLambertMaterial({ color: 0xffffff }), MAX_GERBES * N_GERBE);
  for (let i = 0; i < MAX_GERBES * N_GERBE; i++) gerbes.setColorAt(i, _c.setHex([0xe6cf9c, 0xd2b47a, 0xb8955c][i % 3]));
  const grains = lot(grain, new THREE.MeshLambertMaterial({ color: 0xffffff }), SENSATIONS.grains.max);
  for (let i = 0; i < SENSATIONS.grains.max; i++) grains.setColorAt(i, _c.setHex(TERRE[i % 3]));
  grains.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  // la trainee : des points ronds, chacun son opacite (une couleur a quatre canaux)
  const n = SENSATIONS.trainee.points, gt = new THREE.BufferGeometry();
  gt.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  gt.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const rond = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const x = cv.getContext('2d')!; x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, 7); x.fill();
    const t = new THREE.Texture(figerLaToile(cv) as any); t.needsUpdate = true; return t;
  })();
  // la poussiere : des bouffees sans bord, qui se fondent l'une dans l'autre
  const flou = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const x = cv.getContext('2d')!, d = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [k, a] of [[0, 0.9], [0.35, 0.55], [0.7, 0.16], [1, 0]]) d.addColorStop(k, `rgba(255,255,255,${a})`);
    x.fillStyle = d; x.fillRect(0, 0, 64, 64);
    const t = new THREE.Texture(figerLaToile(cv) as any); t.needsUpdate = true; return t;
  })();
  const gn = new THREE.BufferGeometry();
  gn.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_NUAGE * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const e: Effets = {
    g, gerbes, grains,
    nuage: mettre(new THREE.Points(gn, new THREE.PointsMaterial({ color: 0xeedfbd, map: flou, transparent: true, depthWrite: false })), 6),
    onde: mettre(new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), plat(0xfae8c4)), 4),
    creux: mettre(new THREE.Mesh(new THREE.CircleGeometry(1, 32), plat(0x785c34)), 3),
    trainee: mettre(new THREE.Points(gt, new THREE.PointsMaterial({ size: 0.085, map: rond, vertexColors: true, transparent: true, depthWrite: false })), 5),
    tampons: Array.from({ length: 14 }, () => mettre(new THREE.Mesh(new THREE.PlaneGeometry(1, 1).scale(1, -1, 1),
      new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })), 2)),
    ruban: [0, 1].map(() => mettre(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xfad63c, transparent: true })), 5)),
    mordu: mettre(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), plat(0x5c503c, 0.75)), 4),
    lignes: Array.from({ length: MAX_LIGNES }, () => ({
      tirets: lot(new THREE.PlaneGeometry(1, 1), plat(0xffffff, 0.95), TIRETS, 3),
      chiffre: mettre(new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })), 7), cle: '',
    })),
  };
  monde.add(g);
  return e;
}

/** Un chiffre de la television : la distance, dans la couleur de sa ligne, sur une plaque sombre. */
function ecrire(sp: THREE.Sprite, texte: string, couleur: string) {
  const cv = document.createElement('canvas'), H = 64;
  let g = cv.getContext('2d')!;
  const police = '800 42px "Outfit", system-ui, sans-serif';
  g.font = police; const W = Math.ceil(g.measureText(texte).width) + 32;
  cv.width = W; cv.height = H; g = cv.getContext('2d')!;
  g.fillStyle = 'rgba(8,11,20,0.78)'; g.beginPath(); (g as any).roundRect ? (g as any).roundRect(0, 4, W, H - 8, 14) : g.rect(0, 4, W, H - 8); g.fill();
  g.font = police; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = couleur; g.fillText(texte, W / 2, H / 2 + 2);
  const t = new THREE.Texture(figerLaToile(cv) as any); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace;
  if (sp.material.map) sp.material.map.dispose();
  sp.material.map = t; sp.material.needsUpdate = true;
  sp.scale.set(0.30 * W / H, 0.30, 1);
}

export function cacherLeSable() { if (E) E.g.visible = false; }

/* -------------------------------------------------------------- a chaque image */

let foulee = { e: null as any, n: 0 };
/** LA POUSSIERE SOUS L'APPUI, dans l'elan : elle part du pied, elle file en arriere (rendu-premium.js, appui). */
function poussiereDeLElan(e: any, r: any) {
  if (e.phase !== 'elan' || !r || r.v < 5) { foulee.e = null; return; }
  const n = Math.floor(r.stride / Math.PI);
  if (foulee.e !== e) { foulee = { e, n }; return; }
  if (n === foulee.n) return;
  foulee.n = n;
  const f = Math.min(1, (r.v - 5) / 7), l = e.grains || (e.grains = []), combien = 2 + Math.floor(Math.random() * (1 + 5 * f));
  for (let i = 0; i < combien && l.length < SENSATIONS.grains.max; i++) l.push({
    x: e.dLocal ?? r.d, y: e.pisteY + (n % 2 ? 0.08 : -0.08) + (Math.random() - 0.5) * 0.12, z: 0.02,
    vx: -(1 + 3.6 * f) * (0.5 + 0.9 * Math.random()), vy: (Math.random() - 0.5) * 0.8, vz: 0.55 + 0.85 * Math.random(),
    t: 0, vie: 0.26 + 0.22 * Math.random() + 0.34 * f, r: 0.012 + 0.016 * Math.random(), teinte: Math.random(), sable: false,
  });
}

export function poserLesEffetsDuSable(s: any, e: any, T: any, r: any) {
  if (!E) E = creer();
  chargerLesPieces();
  const { g } = E;
  // le repere du sautoir (droit, d'un seul tenant : le meme que son decor)
  {
    const o = s.monde(0, 0), u = s.monde(1, 0), p0 = ici(T.posDemi(o[0], 0, o[1])), p1 = ici(T.posDemi(u[0], 0, u[1]));
    _f.set(p1[0] - p0[0], p1[1] - p0[1], 0).normalize(); _l.crossVectors(_z, _f);
    g.matrix.makeBasis(_f, _l, _z).setPosition(p0[0], p0[1], 0); g.matrixWorldNeedsUpdate = true; g.visible = true;
  }
  const L = e.ligne, Y = e.pisteY, F = s.fosse, demi = F.largeur / 2, fin = e.fosseX + (F.fond - F.debut);
  poussiereDeLElan(e, r);

  // LES GERBES, a chaque choc : le sable gicle devant et sur les cotes, il retombe en sept dixiemes de seconde
  let k = 0;
  const G = (e.gerbes || []).slice(-MAX_GERBES);
  for (const q of G) {
    const f = q.force || 1, t = q.t;
    for (let i = 0; i < N_GERBE; i++) {
      const a = ALEA[i * 4], b = ALEA[i * 4 + 1], c = ALEA[i * 4 + 2], d = ALEA[i * 4 + 3];
      const vx = f * (0.6 + 3.2 * a), vy = (b - 0.5) * 2.6 * f, vz = f * (0.9 + 2.6 * c);
      const z = Math.max(0.02, 0.03 + vz * t - 4.9 * t * t), r0 = (0.010 + 0.018 * d) * Math.max(0, 1 - t / 0.7);
      E.gerbes.setMatrixAt(k++, _m.compose(_p.set(q.x + vx * t, q.y + vy * t, z), _0, _s.setScalar(r0)));
    }
  }
  E.gerbes.count = k; E.gerbes.instanceMatrix.needsUpdate = true;
  // la poussiere du dernier choc : quelques bouffees qui montent un peu, gonflent et s'effacent
  const q = G[G.length - 1];
  E.nuage.visible = !!q;
  if (q) {
    const f = q.force || 1, u = Math.min(1, q.t / 0.7), P = E.nuage.geometry.attributes.position as THREE.BufferAttribute, m = E.nuage.material as THREE.PointsMaterial;
    for (let i = 0; i < N_NUAGE; i++) {
      const a = ALEA[i * 7], b = ALEA[i * 7 + 3];
      P.setXYZ(i, q.x + 0.15 + (0.2 + 0.9 * a) * f * (0.4 + 0.8 * u), q.y + (b - 0.5) * 0.9 * f, 0.10 + (0.12 + 0.25 * a) * f * u);
    }
    P.needsUpdate = true;
    // (la taille d'un point se compte sans l'ouverture de l'objectif : trois fois celle qu'on voit)
    m.size = 3 * 0.42 * f * (0.55 + 1.1 * u); m.opacity = 0.42 * (1 - u) * (1 - u);
  }

  // LES GRAINS : ceux du jeu, un par un. Rapides, ils s'etirent dans leur course ; en fin de vie, ils s'amenuisent
  k = 0;
  for (const n of e.grains || []) {
    if (k >= SENSATIONS.grains.max) break;
    const a = Math.min(1, (1 - n.t / n.vie) * 2.2); if (a <= 0.02) continue;
    const vit = Math.hypot(n.vx, n.vy, n.vz), r0 = n.r * 0.55 * a, vole = n.z > 0 && vit > 2;
    if (vole) _q.setFromUnitVectors(_x, _v.set(n.vx / vit, n.vy / vit, n.vz / vit));
    E.grains.setMatrixAt(k, _m.compose(_p.set(n.x, n.y, n.z + 0.02), vole ? _q : _0, _s.set(vole ? r0 + vit * 0.007 : r0, r0, r0)));
    E.grains.setColorAt(k++, _c.setHex((n.sable ? TERRE : PISTE)[Math.floor(n.teinte * 3) % 3]));
  }
  E.grains.count = k;
  if (k) { E.grains.instanceMatrix.needsUpdate = true; E.grains.instanceColor!.needsUpdate = true; }

  // L'ONDE DU CHOC : un bourrelet clair qui s'ouvre dans le sable, un creux sombre au centre
  const o = e.onde;
  E.onde.visible = E.creux.visible = !!o;
  if (o) {
    const O = SENSATIONS.onde, u = Math.min(1, o.t / O.duree), a = (1 - u) * 0.55;
    const rr = O.rayon * (0.25 + 0.75 * (1 - Math.pow(1 - u, 3))) * Math.min(1.3, o.force);
    E.onde.position.set(o.x, o.y, 0.027); E.onde.scale.set(rr, rr * 0.75, 1);
    E.creux.position.set(o.x, o.y, 0.025); E.creux.scale.set(rr * 0.45, rr * 0.34, 1);
    (E.onde.material as THREE.MeshBasicMaterial).opacity = Math.min(1, a * 1.5);
    (E.creux.material as THREE.MeshBasicMaterial).opacity = a * 0.6;
  }

  // LA TRAINEE DU VOL : l'arc du corps, en points qui palissent derriere lui
  const l = e.trainee || [];
  E.trainee.visible = l.length > 1;
  if (l.length > 1) {
    const P = E.trainee.geometry.attributes.position as THREE.BufferAttribute, C = E.trainee.geometry.attributes.color as THREE.BufferAttribute;
    const n = Math.min(l.length, P.count);
    for (let i = 0; i < n; i++) {
      P.setXYZ(i, l[i].x, l[i].y, l[i].z);
      C.setXYZW(i, 1, 1, 1, Math.max(0, (1 - l[i].age / SENSATIONS.trainee.vie) * (i / l.length) * 0.75));
    }
    E.trainee.geometry.setDrawRange(0, n); P.needsUpdate = C.needsUpdate = true;
  }

  // LES EMPREINTES
  k = 0;
  const tampon = (nom: string, x: number, y: number, a: number, cap = 0, ech = 1, miroir = 1) => {
    const tx = textures.get(nom); if (!tx || k >= E!.tampons.length || a <= 0.01) return;
    const m = E!.tampons[k++], mat = m.material as THREE.MeshLambertMaterial;
    if (mat.map !== tx.t) { mat.map = tx.t; mat.needsUpdate = true; }
    mat.opacity = a * OPACITE; m.position.set(x, y, 0.0205 + 0.0004 * k); m.rotation.z = cap; m.scale.set(tx.l * ech, tx.h * ech * miroir, 1); m.visible = true;
  };
  const t = e.empreinte;
  if (t) {
    const a = Math.min(1, t.age / 0.18), M: any = (MANIFESTE as any).empreintes.terre;
    if (t.variante === 'assis' || t.variante === 'course') {
      const me = M[t.variante], xi = t.xImage != null ? t.xImage : t.x;
      tampon(t.variante, xi + me.x0 - me.trace + me.mw / 2, t.y + me.y0 + me.mh / 2, a);
    } else {
      // la trace la plus proche de la planche tombe exactement la ou le juge mesure
      const xt = t.xImage != null ? t.xImage : t.x, dx = 0.145;
      const cote = t.talonDevant ? Math.sign(t.talonDevant.y - t.y) || 1 : 0;
      for (const c of [-1, 1]) tampon('talon', cote === c ? t.talonDevant.x + dx : xt + dx, t.y + c * 0.09, a, 0, 1, c);
      tampon('eclats', xt + 0.95, t.y, a * 0.9);
      if (t.main) tampon('main', t.main.x + 0.09, t.main.y, a);
      for (const p of t.suite || []) tampon(p.sorte, p.x, p.y, Math.min(1, (t.age - p.ne) / 0.18), p.cap, p.sorte === 'pas' ? 0.8 : 1);
    }
  }
  for (; k < E.tampons.length; k++) E.tampons[k].visible = false;

  // LE PIED MORDU laisse sa pointe dans la plasticine : c'est ce que le juge regarde
  const x1 = Math.min(L + 0.09, e.traceMordue);
  const pied = (e.jambeAppel ? 0.08 : -0.08) * (e.miroir ? -1 : 1);
  poserLaPlanche(g, e, L, Y, pied);
  E.mordu.visible = e.traceMordue != null && e.traceMordue > L && e.traceMordue < L + 0.4 && !(e.verdict && !e.verdict.fini);
  if (E.mordu.visible) { E.mordu.position.set((L + 0.004 + x1) / 2, Y + pied, 0.022); E.mordu.scale.set(Math.max(0.01, x1 - L - 0.004), 0.09, 1); }

  // LE DECAMETRE DU JUGE, de la ligne a la marque, puis en travers jusqu'a elle
  const me = e.mesure, a = me ? me.a : 0, yr = Y - demi - 0.25;
  E.ruban.forEach((m, i) => {
    m.visible = a > 0.01; if (!m.visible) return;
    (m.material as THREE.MeshBasicMaterial).opacity = a;
    if (i) { m.position.set(me.x, (yr + me.y) / 2, 0.125); m.scale.set(0.022, Math.abs(me.y - yr), 0.004); }
    else { m.position.set((L + me.x) / 2, yr, 0.125); m.scale.set(Math.abs(me.x - L), 0.035, 0.004); }
  });

  // LES LIGNES DE LA TELEVISION : la tete du concours, sa meilleure marque, le record du monde quand il tombe dans la fosse
  E.lignes.forEach((q, i) => {
    const d = (e.lignes || [])[i], x = d ? L + d.m : 0, vu = !!d && x >= e.fosseX && x <= fin;
    q.chiffre.visible = vu; q.tirets.count = 0;
    if (!vu) return;
    const cle = d.texte + '|' + d.couleur;
    if (cle !== q.cle) { q.cle = cle; ecrire(q.chiffre, d.texte, d.couleur); (q.tirets.material as THREE.MeshBasicMaterial).color.setStyle(String(d.couleur).replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]+\)/, 'rgb($1,$2,$3)')); }
    const pas = F.largeur / TIRETS;
    for (let j = 0; j < TIRETS; j++) q.tirets.setMatrixAt(j, _m.compose(_p.set(x, Y - demi + (j + 0.5) * pas, 0.023), _0, _s.set(0.045, pas * 0.62, 1)));
    q.tirets.count = TIRETS; q.tirets.instanceMatrix.needsUpdate = true;
    // (derriere le panneau des distances, au-dessus : jamais devant l'athlete ; deux marques voisines s'etagent)
    let haut = 0; for (let j = 0; j < i; j++) { const v = e.lignes[j]; if (v && Math.abs(v.m - d.m) < 0.75) haut++; }
    q.chiffre.position.set(x, Y + demi + 0.55, 0.82 + 0.34 * haut);
  });
}
