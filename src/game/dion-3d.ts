// DION EN 3D — la derniere course avant les dieux (25/12/2026).
//
// « Creer un stade dans un pays au choix avec un decor qui fait monter la pression avant de passer chez les dieux »
// (l'auteur). Dion, en Grece : la cite sacree au pied de l'Olympe. Il y fait nuit, l'orage tourne autour de la montagne,
// et au-dessus du sommet les nuages s'ouvrent sur la lumiere de ceux qui attendent. Droit devant la ligne de depart : la
// montagne, et devant elle les quatre dieux, colosses de bronze presque noirs que chaque eclair fait surgir. Le long de la
// piste, un sanctuaire en ruine : une colonnade dorique derriere les gradins, des vasques de feu, des braises qui montent.
//
// Meme repere que menole-3d.ts : x le long de la ligne droite, y vers les gradins, z en haut.

import * as THREE from 'three';
import { texturePeinte } from './texture-stable';
import olympeUrl from '@/assets/legende/decors/olympe.webp?url';

export type ContexteDion = {
  stade: THREE.Group;
  W: number; D0: number; D1: number; R: number;
  hasard: () => number;
  /** Les quatre dieux en pied (legende/decors.ts) ; null tant qu'une image n'est pas chargee. */
  dieux: ({ im: CanvasImageSource; w: number; h: number; ax: number; ay: number } | null)[];
  /** Le tour d'horizon (olympe.webp), null tant qu'il n'est pas charge. */
  olympe: HTMLImageElement | null;
  /** Des vasques de plus : x, y, z, taille, hauteur du pied (le pierre-feuille-ciseaux, legende/chifoumi-3d.ts). */
  vasques?: [number, number, number, number, number][];
  /** Le decor proche seul — la plaine, la colonnade, le feu, les braises : la scene a son propre horizon. */
  pres?: boolean;
};

export const OLYMPE_URL = olympeUrl;

/** Le tour d'horizon : la montagne est droit devant, a 25 degres au-dessus de l'horizon (tools/olympe-rendu.mjs). */
const RAYON = 900, BAS = -2, HAUT = 43, SERRE = 0.45;
/** L'angle d'une colonne de l'image, u de 0 a 1 : LA MEME LOI que `angle` dans tools/olympe-rendu.mjs. */
const angleDuTour = (u: number) => { const s = 2 * u - 1; return Math.PI * (SERRE * s + (1 - SERRE) * s * s * s); };
const HAUT_M = RAYON * Math.tan(24.5 * Math.PI / 180);
/** Ou se tient le sommet, pour le plan d'ouverture (legende-3d.ts, monumentDuStade ; dans le repere du monde, y retourne). */
export const sommetDeDion = (D1: number, W: number) => ({ x: D1 + RAYON, y: -W / 2, h: HAUT_M, xCam: D1, axe: -W / 2 });

const c3 = (r: number, g: number, b: number) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
function toile(dessin: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number) {
  const t = texturePeinte(dessin, w, h);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const image3D = (im: CanvasImageSource) => {
  const t = im instanceof HTMLCanvasElement ? new THREE.CanvasTexture(im) : new THREE.Texture(im as HTMLImageElement);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
  return t;
};

/** L'ECLAIR, de 0 a 1, a l'instant t : tous les six secondes environ, deux coups rapproches. */
function foudre(t: number): { force: number; coup: number } {
  const P = 6.2, n = Math.floor(t / P), h = Math.abs(Math.sin(n * 91.7) * 43758.5) % 1, u = t - n * P - 1.2 - h * 3.4;
  const coup = (a: number, d: number) => (u < a ? 0 : Math.exp(-(u - a) / d));
  return { force: Math.min(1, 0.75 * coup(0, 0.07) + coup(0.16, 0.24)), coup: n };
}

/** Rend ce qui l'anime. `eclair` (0..1) : un coup de foudre commande, par-dessus ceux de l'orage. */
export function construireDion(o: ContexteDion): (t: number, camX: number, camY: number, eclair?: number) => void {
  const { stade, W, D0, D1, R, hasard } = o;
  const ajoute = <M extends THREE.Object3D>(m: M) => { stade.add(m); return m; };
  /** Ce que l'eclair allume : une matiere, sa couleur au repos, ce qu'il y ajoute. */
  const reagit: { m: THREE.MeshBasicMaterial; repos: THREE.Color; eclat: THREE.Color }[] = [];

  // --- LA PLAINE, jusqu'a l'horizon --------------------------------------------------------
  const plaine = new THREE.Mesh(new THREE.CircleGeometry(RAYON + 40, 72), new THREE.MeshBasicMaterial({ color: c3(20, 13, 17), fog: false }));
  plaine.position.set(D1, W / 2, -0.6); plaine.userData.sansReflet = true;
  ajoute(plaine);

  // --- L'OLYMPE, tout autour ; le sommet droit devant la ligne de depart --------------------
  if (o.olympe) {
    const rad = Math.PI / 180, N = 96, z0 = RAYON * Math.tan(BAS * rad);
    // (les angles de l'image se lisent en hauteur : chaque rangee est posee a la hauteur de son angle)
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], RG = 12;
    for (let j = 0; j <= RG; j++) for (let i = 0; i <= N; i++) {
      const a = angleDuTour(i / N), el = BAS + (HAUT - BAS) * j / RG;
      pos.push(Math.cos(a) * RAYON, Math.sin(a) * RAYON, j === 0 ? z0 : RAYON * Math.tan(el * rad));
      uv.push(i / N, j / RG);
      if (i < N && j < RG) { const k = j * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.MeshBasicMaterial({ map: image3D(o.olympe), transparent: true, fog: false, side: THREE.DoubleSide, depthWrite: false });
    const tour = new THREE.Mesh(g, m);
    tour.position.set(D1, W / 2, 0); tour.renderOrder = -30; tour.userData.sansReflet = true; tour.frustumCulled = false;
    ajoute(tour);
    reagit.push({ m, repos: new THREE.Color(1, 1, 1), eclat: new THREE.Color(0.9, 0.95, 1.5) });
  }
  // LA LUMIERE DES DIEUX, au-dessus du sommet : la ou l'on va si l'on gagne
  const halo = toile((c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,226,150,0.95)'); g.addColorStop(0.3, 'rgba(255,190,90,0.4)'); g.addColorStop(1, 'rgba(255,150,40,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, 128, 128);
  const matHalo = new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.5 });
  const gloire = new THREE.Sprite(matHalo);
  gloire.position.set(D1 + RAYON * 0.97, W / 2, HAUT_M * 1.12); gloire.scale.set(420, 300, 1); gloire.renderOrder = -29;
  gloire.visible = !o.pres;
  ajoute(gloire);

  // --- LES ECLAIRS : trois traits prets d'avance, un seul se montre a la fois ----------------
  const traits = [-0.42, 0.34, -0.2].map((a) => {
    const pts: number[] = [], ix: number[] = [];
    const branche = (x: number, z: number, long: number, larg: number, pente: number) => {
      let n = 0;
      const pas = 14 + hasard() * 8, tete = pts.length / 3;
      for (let l = 0; l <= long; l += pas, n++) {
        const e = larg * (1 - l / long) + 0.5;
        pts.push(0, x - e, z, 0, x + e, z);
        if (n) { const k = tete + (n - 1) * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
        if (larg > 2 && n > 3 && hasard() < 0.22) branche(x, z, long * 0.3, larg * 0.4, pente + (hasard() < 0.5 ? -1 : 1) * 0.9);
        x += pas * (pente + (hasard() - 0.5) * 1.5); z -= pas;
      }
    };
    branche(0, 470 + hasard() * 60, 340 + hasard() * 80, 3.2, 0.1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe6e8ff, transparent: true, blending: THREE.AdditiveBlending, fog: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    const r = RAYON * 0.94;
    m.position.set(D1 + Math.cos(a) * r, W / 2 + Math.sin(a) * r, 0); m.rotation.z = a; m.visible = false; m.renderOrder = -27;
    return ajoute(m);
  });

  // --- LES QUATRE DIEUX : des colosses de bronze noir, de part et d'autre de la montagne ------
  // Ils regardent qui monte. A cent quatre-vingt-dix metres derriere l'arrivee, soixante metres de haut : la montagne
  // passe entre eux.
  const socle = new THREE.MeshLambertMaterial({ color: c3(46, 38, 44), fog: false });
  (o.pres ? [] : [-52, 50, -112, 108]).forEach((dy, i) => {
    const d = o.dieux[i], x = D1 + 190 + Math.abs(dy) * 0.35, y = W / 2 + dy, h = i < 2 ? 66 : 58;
    const b = new THREE.Mesh(new THREE.BoxGeometry(26, 30, 12), socle);
    b.position.set(x, y, 6); ajoute(b);
    if (!d) return;
    // (l'image est en couleurs : le bronze les ecrase, l'eclair les rend)
    const m = new THREE.SpriteMaterial({ map: image3D(d.im), transparent: true, alphaTest: 0.3, fog: false, color: c3(88, 62, 58) });
    const s = new THREE.Sprite(m);
    s.center.set(d.ax / d.w, 1 - d.ay / d.h); s.scale.set(h * d.w / d.h, h, 1); s.position.set(x - 2, y, 12);
    ajoute(s);
    reagit.push({ m: m as any, repos: c3(88, 62, 58), eclat: c3(190, 200, 235) });
  });

  // --- LE SANCTUAIRE : une colonnade dorique derriere les gradins, dont une partie est tombee --
  const marbre = new THREE.MeshLambertMaterial({ color: c3(150, 134, 128) });
  const H = 9.5, r0 = 0.62, r1 = 0.48, cannelures = 16;
  // (le fut : seize cannelures, un leger galbe)
  const fut = new THREE.CylinderGeometry(r1, r0, 1, cannelures * 2, 4).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  { const p = fut.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), l = Math.hypot(x, y); if (l < 0.1) continue;
      const k = Math.round(Math.atan2(y, x) / Math.PI * cannelures) & 1 ? 0.9 : 1; p.setXY(i, x * k, y * k);
    } fut.computeVertexNormals(); }
  const futs: THREE.Matrix4[] = [], blocs: THREE.Matrix4[] = [];
  const bloc = (x: number, y: number, z: number, lx: number, ly: number, lz: number, rz = 0, rx = 0) =>
    blocs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), new THREE.Vector3(lx, ly, lz)));
  /** Une colonne ; `part` : ce qu'il en reste debout. */
  const colonne = (x: number, y: number, part = 1, ech = 1) => {
    const h = H * part * ech;
    bloc(x, y, 0.2 * ech, 1.7 * ech, 1.7 * ech, 0.4 * ech);
    futs.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, 0.4 * ech), new THREE.Quaternion(), new THREE.Vector3(ech, ech, h)));
    if (part === 1) { bloc(x, y, h + 0.55 * ech, 1.25 * ech, 1.25 * ech, 0.3 * ech); bloc(x, y, h + 0.85 * ech, 1.6 * ech, 1.6 * ech, 0.3 * ech); }
  };
  const yC = W + 3.2 + 10.5, PAS = 5.4;
  let debout = false;
  for (let x = D0 - 4, k = 0; x <= D1 + 6; x += PAS, k++) {
    // par travees : trois ou quatre colonnes debout sous leur entablement, puis une breche
    const breche = k % 7 === 5 || k % 7 === 6;
    colonne(x, yC, breche ? 0.25 + hasard() * 0.45 : 1);
    if (!breche && debout) { bloc(x - PAS / 2, yC, H + 1.55, PAS, 1.5, 1.1); bloc(x - PAS / 2, yC, H + 2.25, PAS, 1.9, 0.3); }
    // un tambour tombe au pied de la breche
    if (breche) bloc(x + 1.8, yC - 1.6, 0.5, 1.1, 1.0, 1.0, hasard() * 3, hasard());
    debout = !breche;
  }
  // DEUX PROPYLEES au bout de la ligne droite : on court vers une porte ouverte sur la montagne
  const porte = (y: number) => { for (const dx of [16, 23]) colonne(D1 + dx, y, 1, 1.45); bloc(D1 + 19.5, y, H * 1.45 + 2.3, 10, 2.4, 1.7); };
  porte(W + 7.5);
  const poser = (geo: THREE.BufferGeometry, mats: THREE.Matrix4[]) => {
    const im = new THREE.InstancedMesh(geo, marbre, mats.length);
    mats.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); return ajoute(im);
  };
  const pave = new THREE.BoxGeometry(1, 1, 1);
  poser(fut, futs); poser(pave, blocs);
  // (celle du cote pelouse a ses propres maillages : elle s'efface quand la camera passe derriere elle — au 400 m, qui part
  // de la, une colonne barrait l'image)
  futs.length = blocs.length = 0; porte(-7.5);
  const porteP = [poser(fut, futs), poser(pave, blocs)];

  // --- LE FEU : des vasques sur trepied, devant les gradins et au bout de la piste ------------
  const flamme = toile((c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const u = i / 26, x = w / 2 + Math.sin(i * 2.4) * w * 0.13 * (1 - u), y = h * (0.88 - 0.74 * u), r = w * (0.30 * (1 - u) + 0.05);
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,${(214 - 110 * u) | 0},${(120 - 100 * u) | 0},0.34)`); g.addColorStop(1, 'rgba(255,60,0,0)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    }
  }, 64, 128);
  const matF = new THREE.MeshBasicMaterial({ map: flamme, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const feux: { x: number; y: number; z: number; k: number }[] = [];
  const bronze = new THREE.MeshLambertMaterial({ color: c3(70, 48, 34) });
  const vasques: THREE.Matrix4[] = [], pieds: THREE.Matrix4[] = [];
  const vasque = (x: number, y: number, z: number, k: number, pied: number) => {
    if (pied) pieds.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(k, k, pied)));
    vasques.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z + pied), new THREE.Quaternion(), new THREE.Vector3(k, k, k)));
    feux.push({ x, y, z: z + pied + 0.25 * k, k });
  };
  for (let x = D0 + 3; x < D1 - 4; x += 12) vasque(x, W + 2.7, 0, 0.62, 1.7);
  vasque(D1 + 11, W + 7.5, 0, 2.2, 3.4);
  for (const [x, y] of [[D1 + 46, -R], [D0 - 46, -R], [D1 + 30, W + 30], [D0 - 30, W + 30]]) vasque(x, y, 0, 3.2, 9);
  for (const v of o.vasques || []) vasque(...v);
  const lot = (geo: THREE.BufferGeometry, mats: THREE.Matrix4[]) => {
    const im = new THREE.InstancedMesh(geo, bronze, mats.length); mats.forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); return ajoute(im);
  };
  const coupe = new THREE.CylinderGeometry(0.8, 0.35, 0.5, 14).rotateX(Math.PI / 2).translate(0, 0, 0.1);
  const pied = new THREE.CylinderGeometry(0.16, 0.42, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  lot(coupe, vasques); lot(pied, pieds);
  const feuP = feux.length;   // le feu de la porte cote pelouse, le dernier
  vasques.length = pieds.length = 0; vasque(D1 + 11, -7.5, 0, 2.2, 3.4);
  porteP.push(lot(coupe, vasques), lot(pied, pieds));
  // deux plans croises par feu ; chacun danse a son rythme
  const plans = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.7, 3.1).translate(0, 1.35, 0).rotateX(Math.PI / 2), matF, feux.length * 2);
  plans.frustumCulled = false; plans.renderOrder = 6; ajoute(plans);
  // ... et sa lueur au sol
  const lueur = toile((c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,140,50,0.55)'); g.addColorStop(0.5, 'rgba(230,80,20,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, 64, 64);
  const matL = new THREE.MeshBasicMaterial({ map: lueur, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const lueurs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), matL, feux.length);
  feux.forEach((f, i) => lueurs.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(f.x, f.y, 0.02), new THREE.Quaternion(), new THREE.Vector3(13 * f.k, 10 * f.k, 1))));
  lueurs.computeBoundingSphere(); lueurs.renderOrder = 3; ajoute(lueurs);

  // --- LES BRAISES, qui montent autour de la course ------------------------------------------
  const NB = 170, boite = 46, graines = Array.from({ length: NB }, () => [hasard(), hasard(), hasard(), hasard()]);
  const pB = new Float32Array(NB * 3), gB = new THREE.BufferGeometry();
  gB.setAttribute('position', new THREE.BufferAttribute(pB, 3).setUsage(THREE.DynamicDrawUsage));
  const point = toile((c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,220,150,1)'); g.addColorStop(0.35, 'rgba(255,120,30,0.8)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, 32, 32);
  const braises = new THREE.Points(gB, new THREE.PointsMaterial({ map: point, size: 0.17, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  braises.frustumCulled = false; braises.renderOrder = 7; ajoute(braises);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), E = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const reste = (v: number, m: number) => ((v % m) + m) % m;
  return (t, camX, camY, eclair = 0) => {
    const ciel = foudre(t), coup = ciel.coup, force = Math.max(ciel.force, eclair);
    for (const r of reagit) r.m.color.setRGB(r.repos.r + r.eclat.r * force, r.repos.g + r.eclat.g * force, r.repos.b + r.eclat.b * force);
    traits.forEach((m, i) => {
      m.visible = !o.pres && force > 0.04 && i === ((coup % traits.length) + traits.length) % traits.length;
      if (m.visible) (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, force * 1.3);
    });
    matHalo.opacity = 0.42 + 0.10 * Math.sin(t * 0.8) + 0.3 * force;
    const montree = camY > -3 && Math.hypot(camX - D1 - 17, camY + 7.5) > 22;
    for (const m of porteP) m.visible = montree;
    feux.forEach((f, i) => {
      const a = i * 1.7, v = i === feuP && !montree ? 0 : 0.86 + 0.14 * Math.sin(t * 11 + a) + 0.08 * Math.sin(t * 23 + a * 3);
      for (let j = 0; j < 2; j++) {
        Q.setFromAxisAngle(Z, a + j * Math.PI / 2 + 0.25 * Math.sin(t * 3 + a));
        M.compose(P.set(f.x, f.y, f.z), Q, E.set(f.k * (1.06 - 0.12 * v), f.k, f.k * v));
        plans.setMatrixAt(i * 2 + j, M);
      }
    });
    plans.instanceMatrix.needsUpdate = true;
    matL.opacity = 0.85 + 0.15 * Math.sin(t * 9);
    // (elles suivent la camera sans jamais sauter : chacune garde sa place dans un pave qui se repete)
    for (let i = 0; i < NB; i++) {
      const [a, b, c, d] = graines[i], z = reste(c * 13 + t * (0.7 + d * 1.1), 13);
      pB[i * 3] = camX - boite / 2 + reste(a * boite - camX + Math.sin(t * 0.9 + b * 9) * 1.2 + t * 0.5, boite);
      pB[i * 3 + 1] = camY - boite / 2 + reste(b * boite - camY + Math.cos(t * 0.7 + a * 9) * 1.2, boite);
      pB[i * 3 + 2] = z + 0.2;
    }
    gB.attributes.position.needsUpdate = true;
  };
}
