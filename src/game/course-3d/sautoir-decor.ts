// LA COURSE EN VRAIE 3D — ce qui entoure la fosse des sauts (22/12/2026).
//
// Le sautoir etait pose sur un aplat vert, sans rien autour. Ici, tout ce qui ne bouge pas pendant un concours :
// l'aire de tartan, le grain de l'herbe, le sable sorti de la fosse, les ombres au pied des objets, le materiel et les
// officiels. Le tout est bati une fois par sautoir, en six appels de dessin : le materiel est fondu en un seul maillage
// aux couleurs de sommet, les officiels sont des cartes du public (public.ts).
//
// Repere : celui du sautoir (x le long de l'elan, y a sa gauche, cote piste ; la camera est cote -y), z en haut.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { figerLaToile } from '../texture-stable';
import { monde } from './scene';
import { atlasPublic, laFoule, P_GESTES } from './public';
import { OMBRES } from './reglages';

export type PlanDuSautoir = {
  /** la marque de depart, le bord du sable, le fond de la fosse, l'axe de la piste d'elan */
  depart: number; fosseX: number; fin: number; y: number;
  /** la largeur du sable, celle du cadre, celle de la piste d'elan */
  largeur: number; cadre: number; piste: number;
  theme: any;
};

/** Un tirage fixe : le meme decor a chaque concours. */
export function tirage(graine: number) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
function toile(w: number, h: number, dessin: (c: CanvasRenderingContext2D) => void): THREE.Texture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  dessin(cv.getContext('2d')!);
  const t = new THREE.Texture(figerLaToile(cv) as any); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const repetee = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** LE GRAIN DU TARTAN, en gris clair : la couleur du materiau le teinte. */
export function texTartan(): THREE.Texture {
  return repetee(toile(256, 256, x => {
    const r = tirage(11);
    x.fillStyle = '#dedede'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const v = r();
      x.fillStyle = v < 0.55 ? `rgba(60,60,60,${0.12 + 0.22 * r()})` : `rgba(255,255,255,${0.15 + 0.4 * r()})`;
      const t = 1 + r() * 1.5; x.fillRect(r() * 256, r() * 256, t, t);
    }
  }));
}

/** LE SABLE RATISSE, d'un seul tenant sur toute la fosse : le rateau, des creux, et l'ombre du cadre sur les bords. */
export function texSableRatisse(): THREE.Texture {
  const W = 2048, H = 512;
  return toile(W, H, x => {
    const r = tirage(7);
    x.fillStyle = '#e2c48c'; x.fillRect(0, 0, W, H);
    // des plages plus claires et plus humides
    for (let i = 0; i < 46; i++) {
      const cx = r() * W, cy = r() * H, R = 60 + r() * 190, g = x.createRadialGradient(cx, cy, 0, cx, cy, R);
      const c = r() < 0.5 ? '168,126,72' : '250,228,178';
      g.addColorStop(0, `rgba(${c},${0.10 + 0.12 * r()})`); g.addColorStop(1, `rgba(${c},0)`);
      x.fillStyle = g; x.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    // les dents du rateau, en travers, un peu tordues : un creux sombre, sa crete claire
    for (let k = 0; k < W / 9; k++) {
      const x0 = k * 9 + r() * 8, a = (r() - 0.5) * 34, o = 0.03 + 0.15 * r() * r();
      for (const [d, c] of [[0, `rgba(140,100,52,${o})`], [2.4, `rgba(255,240,204,${o * 1.1})`]] as [number, string][]) {
        x.strokeStyle = c; x.lineWidth = 1.5 + 2 * r(); x.beginPath(); x.moveTo(x0 + d, 0);
        x.bezierCurveTo(x0 + a + d, H * 0.33, x0 - a + d, H * 0.66, x0 + d + a * 0.4, H); x.stroke();
      }
    }
    // la zone des receptions, remuee
    for (let i = 0; i < 150; i++) {
      const cx = W * (0.36 + 0.42 * r()), cy = H * (0.22 + 0.56 * r()), t = 7 + r() * 17;
      x.fillStyle = `rgba(132,94,48,${0.10 + 0.12 * r()})`; x.beginPath(); x.ellipse(cx, cy, t * 1.5, t, r() * 3, 0, 7); x.fill();
      x.fillStyle = `rgba(255,242,208,${0.14 + 0.14 * r()})`; x.beginPath(); x.ellipse(cx - t * 0.5, cy + t * 0.75, t * 1.2, t * 0.42, r() * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 26000; i++) {
      const v = r();
      x.fillStyle = v < 0.5 ? `rgba(126,90,46,${0.16 + 0.24 * r()})` : `rgba(255,246,220,${0.2 + 0.3 * r()})`;
      const t = 1 + r() * 1.7; x.fillRect(r() * W, r() * H, t, t);
    }
    // l'ombre du cadre
    const bord = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = x.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, 'rgba(70,44,18,0.78)'); g.addColorStop(0.4, 'rgba(70,44,18,0.24)'); g.addColorStop(1, 'rgba(84,56,24,0)');
      x.fillStyle = g; x.fillRect(rx, ry, rw, rh);
    };
    bord(0, 0, 0, 46, 0, 0, W, 46); bord(0, H, 0, H - 46, 0, H - 46, W, 46);
    bord(0, 0, 56, 0, 0, 0, 56, H); bord(W, 0, W - 56, 0, W - 56, 0, 56, H);
  });
}

/* --------------------------------------------------------- le materiel, fondu en un maillage */

const M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), UN = new THREE.Vector3(1, 1, 1);
class Lot {
  morceaux: THREE.BufferGeometry[] = [];
  /** Un volume a sa place : position, puis rotation (x, y, z). Sa couleur va dans les sommets. */
  pose(g: THREE.BufferGeometry, couleur: number, p: number[], rot: number[] = [0, 0, 0]) {
    let n = g.index ? g.toNonIndexed() : g;
    n.applyMatrix4(M.compose(new THREE.Vector3(p[0], p[1], p[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), UN));
    const c = new THREE.Color(couleur), k = n.attributes.position.count, a = new Float32Array(k * 3);
    for (let i = 0; i < k; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv');
    this.morceaux.push(n);
  }
  boite(c: number, p: number[], t: number[], rot?: number[]) { this.pose(new THREE.BoxGeometry(t[0], t[1], t[2]), c, p, rot); }
  /** Un tube d'un point a un autre. */
  tube(c: number, a: number[], b: number[], r0: number, r1 = r0, cotes = 8) {
    const u = new THREE.Vector3(a[0], a[1], a[2]), v = new THREE.Vector3(b[0], b[1], b[2]), d = v.clone().sub(u), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, cotes);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L)));
    this.pose(g, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  maillage() {
    const m = new THREE.Mesh(mergeGeometries(this.morceaux)!, new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.morceaux.forEach(g => g.dispose());
    m.castShadow = OMBRES; m.receiveShadow = true;
    return m;
  }
}

/** Une camera de television sur son trepied : `cap` est l'angle de l'objectif autour de z, 0 vers +y. */
function television(l: Lot, x: number, y: number, h: number, cap: number) {
  const K = 0.74;                                            // (l'echelle de l'appareil sur son pied)
  const c = Math.cos(cap), s = Math.sin(cap), R = (dx: number, dy: number, z: number) => [x + K * (dx * c - dy * s), y + K * (dx * s + dy * c), h + K * z];
  for (let i = 0; i < 3; i++) {
    const a = cap + 0.5 + (i / 3) * Math.PI * 2, g = 0.40 * h, pied = [x + Math.cos(a) * g, y + Math.sin(a) * g, 0.02];
    const mi = [x + Math.cos(a) * g * 0.5, y + Math.sin(a) * g * 0.5, h * 0.5 - 0.02];
    l.tube(0x474b57, [x, y, h - 0.04], mi, 0.026); l.tube(0x8a8f99, mi, pied, 0.016);
    l.boite(0x2c2f38, pied, [0.07, 0.07, 0.04]);
  }
  l.tube(0x3a3d45, [x, y, h - 0.22], [x, y, h + 0.06], 0.05, 0.065, 12);
  const rot = [0, 0, cap];
  l.boite(0x4a4f5c, R(0, -0.02, 0.19), [0.126, 0.340, 0.163], rot);
  l.boite(0x6a707e, R(0, -0.02, 0.305), [0.096, 0.266, 0.015], rot);
  l.boite(0xe0a11b, R(0.087, -0.04, 0.2), [0.004, 0.148, 0.037], rot);
  l.boite(0xe0a11b, R(-0.087, -0.04, 0.2), [0.004, 0.148, 0.037], rot);
  l.boite(0x2c2f38, R(0, -0.31, 0.19), [0.111, 0.096, 0.133], rot);                      // la batterie
  l.tube(0x23252c, R(0, 0.2, 0.19), R(0, 0.44, 0.19), 0.052, 0.063, 16);                // l'objectif
  l.tube(0x9aa0ac, R(0, 0.30, 0.19), R(0, 0.33, 0.19), 0.065, 0.065, 16);
  l.boite(0x2c2f38, R(0, 0.49, 0.19), [0.170, 0.074, 0.126], rot);                        // le pare-soleil
  l.tube(0x2c2f38, R(0, -0.16, 0.38), R(0, 0.14, 0.38), 0.010);                        // la poignee
  l.tube(0x2c2f38, R(0, 0.12, 0.30), R(0, 0.12, 0.38), 0.009); l.tube(0x2c2f38, R(0, -0.14, 0.30), R(0, -0.14, 0.38), 0.009);
  l.boite(0x2c2f38, R(-0.15, 0.02, 0.29), [0.067, 0.126, 0.059], rot);                    // le viseur
  l.tube(0x474b57, R(0.03, -0.1, 0.02), R(0.22, -0.62, -0.16), 0.009);                 // le manche
}

const c3 = (v: any, d: number[]) => { const a = Array.isArray(v) ? v : d; return new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace); };

/** Un plan a plat, ses UV en metres (x / tuile, y / tuile). */
function nappe(x0: number, x1: number, y0: number, y1: number, z: number, tuile = 0) {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  if (tuile) { const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / tuile, p.getY(i) / tuile); }
  return g;
}

let bati: { groupe: THREE.Group; gens: THREE.Object3D | null; cle: string } | null = null;

export function cacherLeDecor() { if (bati) { bati.groupe.visible = false; if (bati.gens) bati.gens.visible = false; } }

function jeter() {
  if (!bati) return;
  for (const o of [bati.groupe, bati.gens]) {
    if (!o) continue;
    o.traverse((m: any) => { if (m.isMesh) { m.geometry.dispose(); if (m.material.map) m.material.map.dispose(); m.material.dispose(); } });
    o.removeFromParent();
  }
  bati = null;
}

/** Le decor fixe du sautoir. `matrice` : du repere du sautoir au monde. */
export function poserLeDecor(P: PlanDuSautoir, matrice: THREE.Matrix4) {
  const cle = [P.depart, P.fosseX, P.fin, P.y, atlasPublic ? 1 : 0, (P.theme && P.theme.trackA) || ''].join('|');
  if (!bati || bati.cle !== cle) { jeter(); bati = batir(P, matrice, cle); }
  // (le stade se rebatit et vide le monde : le decor y revient)
  if (bati.groupe.parent !== monde) monde.add(bati.groupe);
  if (bati.gens && bati.gens.parent !== monde) monde.add(bati.gens);
  bati.groupe.matrix.copy(matrice); bati.groupe.matrixWorldNeedsUpdate = true;
  bati.groupe.visible = true; if (bati.gens) bati.gens.visible = true;
}

function batir(P: PlanDuSautoir, matrice: THREE.Matrix4, cle: string) {
  const groupe = new THREE.Group(); groupe.matrixAutoUpdate = false;
  const th = P.theme || {}, r = tirage(2212), { fosseX: X, fin, y } = P;
  const L = P.largeur / 2 + P.cadre;                        // du milieu de la fosse au bord exterieur du cadre
  const ajoute = (g: THREE.BufferGeometry, m: THREE.Material, ordre = 0) => {
    const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.renderOrder = ordre; groupe.add(o); return o;
  };
  const M0 = 1.5, herbe = !th.espace && !th.plage && !th.palais && !th.noel;

  // L'HERBE : des brins clairs et sombres par-dessus la tonte du stade, qui garde sa couleur
  if (herbe) {
    const brins = repetee(toile(512, 512, x => {
      for (let i = 0; i < 15000; i++) {
        const v = r(), h = 5 + r() * 10, a = (r() - 0.5) * 6, px = r() * 512, py = r() * 512;
        x.strokeStyle = v < 0.52 ? `rgba(6,40,4,${0.10 + 0.2 * r()})` : v < 0.95 ? `rgba(150,206,84,${0.06 + 0.14 * r()})` : `rgba(206,206,120,${0.08 + 0.12 * r()})`;
        x.lineWidth = 0.8 + r(); x.beginPath(); x.moveTo(px, py); x.lineTo(px + a, py - h); x.stroke();
      }
    }));
    // la tonte : des bandes de deux metres, en travers de l'elan
    const bandes = repetee(toile(64, 4, x => {
      for (let i = 0; i < 64; i++) {
        const v = Math.max(-1, Math.min(1, 3.2 * Math.sin((i + 0.5) / 64 * Math.PI * 2)));
        x.fillStyle = v > 0 ? `rgba(150,205,70,${0.085 * v})` : `rgba(0,30,10,${-0.13 * v})`; x.fillRect(i, 0, 1, 4);
      }
    }));
    ajoute(nappe(P.depart - 14, fin + 26, y - 30, y - L - M0 - 0.06, -0.075, 4), new THREE.MeshLambertMaterial({ map: bandes, transparent: true, depthWrite: false }), 0.5);
    ajoute(nappe(P.depart - 14, fin + 26, y - 30, y + 3.7, -0.07, 1.7),
      new THREE.MeshLambertMaterial({ map: brins, transparent: true, depthWrite: false }), 1);
  }

  // L'AIRE DE TARTAN autour de la fosse et le long de l'elan, son grain, et son lisere clair
  const teinte = th.tartan ? c3(th.tartan, th.tartan) : c3(th.trackA, [148, 40, 32]).lerp(new THREE.Color(0xa4583f), 0.45);
  const x0 = X - 9, x1 = fin + 1.9, y0 = y - L - M0, y1 = y + L + 1.35;
  const sol = new THREE.MeshLambertMaterial({ map: texTartan(), color: teinte });
  sol.polygonOffset = true; sol.polygonOffsetFactor = 1; sol.polygonOffsetUnits = 2;
  ajoute(nappe(x0, x1, y0, y1, 0, 0.85), sol, 0);
  const lot = new Lot();
  const blanc = 0xe9e6de;
  lot.boite(blanc, [(x0 + x1) / 2, y0 - 0.03, -0.03], [x1 - x0 + 0.12, 0.06, 0.09]);
  lot.boite(blanc, [(x0 + x1) / 2, y1 + 0.03, -0.03], [x1 - x0 + 0.12, 0.06, 0.09]);
  lot.boite(blanc, [x0 - 0.03, (y0 + y1) / 2, -0.03], [0.06, y1 - y0, 0.09]);
  lot.boite(blanc, [x1 + 0.03, (y0 + y1) / 2, -0.03], [0.06, y1 - y0, 0.09]);

  // LE SABLE SORTI DE LA FOSSE, plus dru contre le cadre et au fond
  {
    const m = 1.25, sx0 = X - m * 0.6, sx1 = fin + m, sy0 = y - L - m, sy1 = y + L + m, W = 1536, H = Math.round(W * (sy1 - sy0) / (sx1 - sx0));
    const t = toile(W, H, x => {
      const k = W / (sx1 - sx0);
      for (let i = 0; i < 34000; i++) {
        // un point au hasard sur le tour du cadre, pousse dehors
        const u = r(), loin = Math.pow(r(), 3.2) * m, fond = u > 0.62;
        const px = fond ? fin + P.cadre + loin * (0.5 + 0.5 * r()) : X + r() * (fin - X), cote = r() < 0.5 ? -1 : 1;
        const py = fond ? y + (r() * 2 - 1) * (L + 0.2) : y + cote * (L + loin * 0.75);
        const v = r(); x.fillStyle = `rgba(${v < 0.5 ? '226,196,140' : v < 0.8 ? '204,170,112' : '246,224,176'},${(0.35 + 0.5 * r()) * (1 - loin / m)})`;
        const s = 0.7 + r() * 1.2; x.beginPath(); x.ellipse((px - sx0) * k, H - (py - sy0) * k, s * 1.3, s, r() * 3, 0, 7); x.fill();
      }
    });
    ajoute(nappe(sx0, sx1, sy0, sy1, 0.004), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), 2);
  }

  // LE SABLE EN RELIEF : a peine bombe (le sauteur s'y assied a hauteur de planche), amasse contre le cadre ; ses normales
  // sont celles d'un relief cinq fois plus fort, et c'est la lumiere du stade qui en dessine les creux
  {
    const nx = 150, ny = 40, w = fin - X, h = P.largeur, g = new THREE.PlaneGeometry(w, h, nx, ny), pos = g.attributes.position, nor = g.attributes.normal;
    const bosses = Array.from({ length: 70 }, () => [(0.3 + 0.5 * r() - 0.5) * w, (r() - 0.5) * h * 0.72, 0.09 + 0.15 * r(), (r() < 0.62 ? -1 : 0.8) * (0.012 + 0.014 * r())]);
    const vague = (x: number, v: number) => {
      let z = 0.006 * Math.sin(x * 2.1 + 1.3 * Math.sin(v * 1.7)) + 0.004 * Math.sin(x * 5.3 + v * 3.1);
      for (const b of bosses) { const d = ((x - b[0]) ** 2 + (v - b[1]) ** 2) / (b[2] * b[2]); if (d < 9) z += b[3] * Math.exp(-d); }
      return z;
    };
    const bord = (x: number, v: number) => { const d = Math.min(h / 2 - Math.abs(v), w / 2 - x); return 0.05 * Math.exp(-Math.max(0, d) / 0.13); };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), v = pos.getY(i), e = 0.03, k = 5;
      pos.setZ(i, 0.022 + 0.35 * vague(x, v) + bord(x, v));
      const f = (a: number, b: number) => k * vague(a, b) + 1.6 * bord(a, b);
      const n = new THREE.Vector3((f(x - e, v) - f(x + e, v)) / (2 * e), (f(x, v - e) - f(x, v + e)) / (2 * e), 1).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    g.translate((X + fin) / 2, y, 0);
    ajoute(g, new THREE.MeshLambertMaterial({ map: texSableRatisse() }));
  }

  // LE MATERIEL ----------------------------------------------------------------
  const yp = y + P.largeur / 2 + P.cadre / 2 + 0.32, px0 = X + 0.2, px1 = fin - 0.2;       // le panneau (sautoir.ts)
  lot.boite(0xf2c21b, [(px0 + px1) / 2, yp + 0.03, 0.605], [px1 - px0 + 0.1, 0.15, 0.05]);
  for (const x of [px0 - 0.03, px1 + 0.03]) lot.boite(0xf2c21b, [x, yp + 0.02, 0.35], [0.05, 0.12, 0.52]);
  for (let i = 0; i < 5; i++) {
    const x = px0 + 0.3 + i * (px1 - px0 - 0.6) / 4;
    lot.boite(0x2a2c32, [x, yp + 0.12, 0.03], [0.08, 0.44, 0.04]); lot.tube(0x2a2c32, [x, yp + 0.3, 0.05], [x, yp + 0.06, 0.5], 0.018);
  }
  // les officiels assis : une table, sa nappe, l'appareil de mesure, un parasol
  const xt = fin + 0.35, yt = y + L + 0.75;
  lot.boite(0x1d3f86, [xt + 1.1, yt, 0.37], [1.3, 0.55, 0.72]); lot.boite(0xf0eee6, [xt + 1.1, yt, 0.745], [1.38, 0.62, 0.03]);
  lot.boite(0x22242a, [xt + 0.8, yt - 0.02, 0.88], [0.34, 0.05, 0.24], [0.25, 0, 0]); lot.boite(0xd8362e, [xt + 1.45, yt, 0.82], [0.2, 0.16, 0.12]);
  lot.tube(0xf0eee6, [xt + 1.1, yt + 0.55, 0], [xt + 1.1, yt + 0.55, 2.45], 0.025);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.ConeGeometry(1.35, 0.48, 1, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4).rotateX(Math.PI / 2);
    const rev = g.clone(); rev.setIndex([...(g.index!.array as any)].reverse());
    const c = i % 2 ? 0xf4f2ea : 0x1f55b8;
    lot.pose(g, c, [xt + 1.1, yt + 0.55, 2.42]); lot.pose(rev, c, [xt + 1.1, yt + 0.55, 2.42]);
  }
  // le tachymetre de la mesure, sur son trepied, contre la fosse
  television(lot, X - 1.7, y - L - 0.75, 0.85, -0.6);
  // les cameras de television, groupees, au premier plan
  const loin = y - (P.largeur / 2 + 3.3), yb = y - (P.largeur / 2 + 3.0);
  // (dans l'espace, il n'y a pas de sol au-dela de l'aire : ni camera ni banc)
  if (!th.espace) {
  television(lot, X + 6.7, loin, 1.0, 0.35);
  // leurs cables, dans l'herbe
  for (const [a, b, c] of [[X + 6.7, loin, 1]]) {
    const pts = [0, 1, 2, 3, 4, 5].map(i => new THREE.Vector3(a + Math.sin(i * 1.7 + a) * 0.35 * c, b - i * 1.1, -0.05));
    lot.pose(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 26, 0.016, 5), 0x111216, [0, 0, 0]);
  }
  // le banc des sauteurs, dans l'herbe : une serviette, un sac, des bouteilles
  const zb = -0.08;
  for (let i = 0; i < 4; i++) lot.boite(0xc08a4e, [X + 1.0, yb - 0.17 + i * 0.115, zb + 0.44], [1.9, 0.095, 0.035]);
  for (const x of [X + 0.3, X + 1.7]) for (const c of [-1, 1]) lot.tube(0x3a3d45, [x, yb + c * 0.17, zb], [x, yb + c * 0.12, zb + 0.43], 0.022);
  lot.boite(0xf4f2ea, [X + 1.45, yb, zb + 0.467], [0.4, 0.47, 0.018]); lot.boite(0x1f55b8, [X + 1.45, yb, zb + 0.478], [0.1, 0.472, 0.004]);
  lot.pose(new THREE.CapsuleGeometry(0.16, 0.36, 5, 14).rotateZ(Math.PI / 2), 0x1f55b8, [X - 0.75, yb - 0.1, zb + 0.16]);
  for (const d of [-0.12, 0.12]) lot.tube(0xf2c21b, [X - 0.768 + d, yb - 0.1, zb + 0.16], [X - 0.732 + d, yb - 0.1, zb + 0.16], 0.166, 0.166, 20);
  for (const d of [0, 0.13]) { lot.tube(0xbfe0f5, [X + 0.45 + d, yb, zb + 0.46], [X + 0.45 + d, yb, zb + 0.66], 0.034); lot.tube(0xe2452f, [X + 0.45 + d, yb, zb + 0.66], [X + 0.45 + d, yb, zb + 0.7], 0.018); }
  }
  // le rateau et le balai, couches contre le cadre cote camera
  const yr = y - L - 0.42;
  lot.tube(0xc99a5b, [X + 3.1, yr, 0.05], [X + 5.0, yr + 0.12, 0.05], 0.018);
  lot.boite(0x3b6fc4, [X + 5.05, yr + 0.12, 0.05], [0.06, 0.62, 0.05]);
  for (let i = 0; i < 10; i++) lot.boite(0x3b6fc4, [X + 5.08, yr - 0.15 + i * 0.06, 0.1], [0.02, 0.02, 0.1]);
  // les plots de couleur le long de l'elan : les reperes des sauteurs
  [0xe2452f, 0xf2c21b, 0x2f7de2, 0x2fb463].forEach((c, i) => {
    const x = X - 3.1 - i * 1.35;
    lot.pose(new THREE.ConeGeometry(0.10, 0.24, 14).rotateX(Math.PI / 2), c, [x, y + P.piste / 2 + 0.34, 0.13]);
    lot.boite(c, [x, y + P.piste / 2 + 0.34, 0.015], [0.26, 0.26, 0.02]);
  });
  // un seau de sable, des bouteilles, un sac
  lot.pose(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 16).rotateX(Math.PI / 2), 0xe2452f, [fin + 0.75, y - L - 0.4, 0.14]);
  lot.pose(new THREE.CylinderGeometry(0.145, 0.145, 0.01, 16).rotateX(Math.PI / 2), 0xd9b77e, [fin + 0.75, y - L - 0.4, 0.27]);
  for (let i = 0; i < 4; i++) {
    lot.tube(0xbfe0f5, [xt + 0.02 + i * 0.13, yt - 0.35, 0], [xt + 0.02 + i * 0.13, yt - 0.35, 0.22], 0.035);
    lot.tube(0x2f7de2, [xt + 0.02 + i * 0.13, yt - 0.35, 0.22], [xt + 0.02 + i * 0.13, yt - 0.35, 0.26], 0.018);
  }
  lot.pose(new THREE.CapsuleGeometry(0.15, 0.34, 4, 12).rotateZ(Math.PI / 2), 0x3a3f4b, [X - 1.6, y + L + 0.9, 0.15]);
  lot.tube(0xf2c21b, [X - 1.625, y + L + 0.9, 0.15], [X - 1.575, y + L + 0.9, 0.15], 0.156, 0.156, 20);
  groupe.add(lot.maillage());

  // LES OMBRES AU PIED DES OBJETS : une tache floue sous chacun, en un seul maillage
  {
    const tache = toile(64, 64, x => {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.85)'); g.addColorStop(0.55, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    });
    const om = (cx: number, cy: number, a: number, b: number, z = 0.008) => nappe(cx - a, cx + a, cy - b, cy + b, z);
    const lots = [
      om((px0 + px1) / 2, yp + 0.06, (px1 - px0) / 2 + 0.8, 0.62), om(xt + 1.1, yt, 1.25, 0.95), om(xt + 1.1, yt + 0.55, 1.6, 1.3), om(X - 2.4, y + L + 1.0, 0.55, 0.4), om(xt + 0.1, yt, 0.5, 0.4),
      om(X - 1.7, y - L - 0.75, 0.5, 0.5), ...(th.espace ? [] : [om(X + 6.7, loin, 0.7, 0.7, -0.06), om(X + 1.0, yb, 1.25, 0.5, -0.06), om(X - 0.75, yb - 0.1, 0.45, 0.32, -0.06)]),
      om(fin + 0.75, y - L - 0.4, 0.3, 0.3), om(X - 1.6, y + L + 0.9, 0.5, 0.32),
      // le tour du cadre
      om((X + fin) / 2, y - L, (fin - X) / 2 + 0.8, 0.42), om((X + fin) / 2, y + L, (fin - X) / 2 + 0.8, 0.42),
    ];
    ajoute(mergeGeometries(lots)!, new THREE.MeshBasicMaterial({ map: tache, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 3);
    lots.forEach(g => g.dispose());
  }

  // (pas de cameramen : l'auteur a fait retirer les photographes le 22/10, et une carte vue de pres se pixelise)
  // LES GENS : des cartes du public, dans le repere du monde (leur shader les tourne vers la camera)
  let gens: THREE.Object3D | null = null;
  if (atlasPublic) {
    const cartes: number[] = [], v = new THREE.Vector3(), d = new THREE.Vector3();
    // (la phase ou le sinus du shader est a son sommet : son tirage y vaut 0,85 sur toutes les cartes graphiques, au-dela
    //  du seuil de la foule au passage du joueur : les officiels restent assis)
    const phase = Math.PI / 2 / 91.7;
    const homme = (x: number, yy: number, geste: number, sil: number, regard: number[], polo: number, bas = 0xd9cfb4, z = 0) => {
      v.set(x, yy, z).applyMatrix4(matrice); d.set(regard[0], regard[1], 0).transformDirection(matrice);
      cartes.push(v.x, v.y, v.z, Math.atan2(d.y, d.x), sil * P_GESTES + geste, phase);
      const peau = [0xc98f68, 0x7a4a2e, 0xe3b08c, 0x55321f][sil % 4], cheveux = [0x2a1d15, 0x15110f, 0x6b4527, 0x101010][sil % 4];
      for (const c of [peau, polo, cheveux, bas]) { const q = new THREE.Color(c); cartes.push(q.r, q.g, q.b); }
    };
    homme(xt + 0.75, yt + 0.42, 0, 1, [0, -1], 0x1f55b8); homme(xt + 1.45, yt + 0.42, 0, 4, [0, -1], 0x1f55b8);
    homme(X - 2.4, y + L + 1.0, 3, 2, [0.2, -1], 0x1f55b8);
    gens = laFoule(cartes); monde.add(gens);
  }
  monde.add(groupe);
  return { groupe, gens, cle };
}

/** L'EMPREINTE du sauteur : un creux sombre, sa crete claire devant, des grains autour ; transparente au bord. */
export function texEmpreinte(): THREE.Texture {
  return toile(256, 256, x => {
    const r = tirage(31);
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 118);
    g.addColorStop(0, 'rgba(112,78,38,0.80)'); g.addColorStop(0.5, 'rgba(126,90,46,0.55)'); g.addColorStop(0.78, 'rgba(255,240,204,0.45)'); g.addColorStop(1, 'rgba(255,240,204,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) {
      const a = r() * 6.283, d = 118 * Math.sqrt(r()), o = (1 - d / 122) * 0.8;
      x.fillStyle = r() < 0.5 ? `rgba(92,62,28,${o})` : `rgba(250,230,186,${o})`;
      const t = 1 + r() * 2.5; x.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, t, t);
    }
  });
}
