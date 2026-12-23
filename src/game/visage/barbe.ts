// LA BARBE EN VOLUME (23/12/2026, MON VISAGE). Peinte sur une machoire rasee, une vraie barbe devenait une ombre grise. Ici,
// des couches de boucles sortent de la machoire du corps, la ou la photo montre des poils, a la longueur qu'elle montre
// (fondre.ts, poils). Une seule piece et un seul dessin, pour le corps qui porte la photo ; elle suit son squelette.
import * as THREE from 'three';
import { CADRE_FORME, COURSE_FORME, COURSE_POIL, type Poils } from './fondre';
import { PERMIS } from './poser';

const COUCHES = 22;
/** Un cube de poils frises qui se repete, dessine une fois : la densite, et la clarte de chaque poil. */
let cube: THREE.Data3DTexture | null = null;
function boucles(): THREE.Data3DTexture {
  if (cube) return cube;
  const n = 64, D = new Uint8Array(n * n * n * 2); let g = 7;
  const h = () => { g = (g * 1103515245 + 12345) & 0x7fffffff; return g / 0x7fffffff; };
  for (let p = 0; p < 230; p++) {
    // (une helice courte, dans une direction au hasard)
    const a = h() * 6.283, z = h() * 2 - 1, s = Math.sqrt(1 - z * z), d = [s * Math.cos(a), z, s * Math.sin(a)], u0 = Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
    const croix = (x: number[], y: number[]) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    let u = croix(d, u0); const l = Math.hypot(...u); u = u.map((v) => v / l); const w = croix(d, u);
    const o = [h() * n, h() * n, h() * n], rayon = 3.5 + 4.5 * h(), pas = 5 + 7 * h(), tours = 1 + 1.4 * h(), clarte = Math.round(255 * h() ** 1.6);
    for (let t = 0; t < tours * 6.283; t += 0.09) {
      const c = [0, 1, 2].map((k) => o[k] + d[k] * pas * t / 6.283 + rayon * (u[k] * Math.cos(t) + w[k] * Math.sin(t)));
      const b = c.map(Math.floor);
      for (let i = -1; i <= 2; i++) for (let j = -1; j <= 2; j++) for (let k = -1; k <= 2; k++) {
        const e = (b[0] + i - c[0]) ** 2 + (b[1] + j - c[1]) ** 2 + (b[2] + k - c[2]) ** 2, v = Math.round(255 * Math.exp(-e / 1.1));
        const q = ((((b[2] + k) % n + n) % n) * n * n + (((b[1] + j) % n + n) % n) * n + ((b[0] + i) % n + n) % n) * 2;
        if (v > D[q]) { D[q] = v; D[q + 1] = clarte; }
      }
    }
  }
  cube = new THREE.Data3DTexture(D, n, n, n); cube.format = THREE.RGFormat; cube.type = THREE.UnsignedByteType;
  cube.wrapS = cube.wrapT = cube.wrapR = THREE.RepeatWrapping; cube.magFilter = THREE.LinearFilter; cube.minFilter = THREE.LinearMipmapLinearFilter; cube.generateMipmaps = true; cube.needsUpdate = true;
  return cube;
}

export type Barbe = { /** La poser sur ces maillages (ceux qui portent la photo). */ poser(porteurs: any[]): THREE.Object3D[]; jeter(): void };

/** `forme` : la grille de fondre.ts (deplacement, pilosite, longueur) ; `cadre` et `bord` : ceux de la tete du corps. */
export function barbeDe(forme: Uint8Array, tex: THREE.Texture, p: Poils, cadre: [number, number, number, number], bord: number): Barbe {
  const [z0, z1, y0, y1] = cadre, n = 64;
  const lire = (z: number, y: number, k: number) => {   // (bilineaire, comme le shader)
    const u = ((z1 - z) / (z1 - z0) - 0.5) / CADRE_FORME + 0.5, v = ((y1 - y) / (y1 - y0) - 0.5) / CADRE_FORME + 0.5;
    const a = Math.max(0, Math.min(n - 1.001, u * n - 0.5)), b = Math.max(0, Math.min(n - 1.001, v * n - 0.5)), i = a | 0, j = b | 0, f = a - i, g = b - j, o = (x: number, y: number) => forme[(y * n + x) * 4 + k];
    return (o(i, j) * (1 - f) + o(i + 1, j) * f) * (1 - g) + (o(i, j + 1) * (1 - f) + o(i + 1, j + 1) * f) * g;
  };
  const doux = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, side: THREE.DoubleSide, alphaToCoverage: true,
    // (la transparence ne sert qu'a adoucir les poils : elle s'ajoute a ce qui est dessous, sinon la page se voit a travers)
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  const U = {
    uPoils: { value: boucles() }, uForme: { value: tex }, uCadre: { value: new THREE.Vector4(z1, y1, 1 / (z1 - z0), 1 / (y1 - y0)) }, uBord: { value: bord }, uPermis: PERMIS,
    uSombre: { value: new THREE.Vector3(...p.sombre) }, uClair: { value: new THREE.Vector3(...p.clair) },
  };
  mat.userData.uniforms = { uForme: U.uForme, uPoils: U.uPoils };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float couche; attribute vec3 repos; attribute float longueur; varying vec3 vRepos, vPoil; varying float vCouche, vLongueur;')
      // (un poil sort de la peau, puis tombe un peu)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 sens = normalize(normal + vec3(0.0, -0.25 * couche, 0.0)) * longueur * couche; transformed += sens; vRepos = repos; vPoil = repos + sens; vCouche = couche; vLongueur = longueur;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision highp sampler3D;\nuniform sampler3D uPoils; uniform sampler2D uForme; uniform vec4 uCadre; uniform float uBord, uPermis; uniform vec3 uSombre, uClair; varying vec3 vRepos, vPoil; varying float vCouche, vLongueur;')
      .replace('#include <map_fragment>', `
  vec2 q = (vec2(uCadre.x - vRepos.z, uCadre.y - vRepos.y) * uCadre.zw - 0.5) / ${CADRE_FORME.toFixed(2)} + 0.5;
  float m = texture2D(uForme, clamp(q, 0.0, 1.0)).b * smoothstep(uBord - 0.004, uBord + 0.010, vRepos.x) * uPermis;
  vec2 b = texture(uPoils, vPoil * 62.0).rg;   // (le cube fait 16 mm)
  float meche = texture(uPoils, vPoil * 17.0 + 0.37).r;   // (et les poils se groupent en boucles plus larges)
  // (serre a la racine, de plus en plus clairseme vers la pointe et vers le bord de la barbe)
  float seuil = mix(0.14, 0.58, pow(vCouche, 1.6)) + 0.70 * (1.0 - smoothstep(0.05, 0.6, m));
  seuil += 0.16 * vCouche * (0.45 - meche);
  // (de loin, les poils se confondent en une masse : le seuil suit leur moyenne)
  float flou = clamp(log2(max(1.0, length(fwidth(vPoil)) * 62.0 * 64.0)) / 4.0, 0.0, 1.0); seuil *= mix(1.0, 0.45, flou);
  float part = clamp((b.r - seuil) / max(fwidth(b.r), 0.04) + 0.5, 0.0, 1.0);
  if (m < 0.04 || part < 0.3) discard;
  diffuseColor.a = part;
  float jour = mix(0.22, 1.0, vCouche) * mix(0.6, 1.15, b.r) * mix(0.55, 1.35, meche);
  diffuseColor.rgb = mix(uSombre, uClair, smoothstep(0.35, 0.95, b.g) * smoothstep(0.35, 0.95, vCouche)) * jour;`)
      // (un poil brille bien moins qu'une peau lisse : sans quoi le reflet blanc fait une barbe grise)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= 0.12;');
  };
  mat.customProgramCacheKey = () => 'barbe-visage';
  return {
    poser(porteurs) {
      const faites: THREE.SkinnedMesh[] = [];
      for (const o of porteurs) {
        const g = geometrieDe(o, lire, doux, cadre, bord, p.contour.map(([u, v]) => [z1 - u * (z1 - z0), y1 - v * (y1 - y0)])); if (!g) continue;
        const s = new THREE.SkinnedMesh(g, mat); s.name = 'barbe'; s.bind(o.skeleton, o.bindMatrix); s.frustumCulled = false; s.castShadow = false; s.renderOrder = 1;   // (apres le corps : ses poils s'adoucissent sur la peau, pas sur le vide)
        s.receiveShadow = o.receiveShadow;
        const mo = [].concat(o.material)[0] as any; mat.envMapIntensity = mo.envMapIntensity ?? 1; mat.envMap = mo.envMap || null;
        o.add(s); s.updateMatrixWorld(true); faites.push(s);
      }
      return faites;
    },
    // (elle ne retient pas les corps qui la portent : les coureurs des courses passees resteraient en memoire. Eteinte ici,
    // chaque piece part avec son corps, ou avec la barbe suivante)
    jeter() { mat.visible = false; mat.dispose(); },
  };
}

/** La peau sous la barbe : les triangles de la machoire de ce corps, dans la forme que leur donne la photo (corps-gens.ts,
 *  VISAGE_FORME), avec une direction de pousse lissee — la normale du corps se casse aux coutures de sa texture. */
function geometrieDe(o: any, lire: (z: number, y: number, k: number) => number, doux: (a: number, b: number, v: number) => number, cadre: number[], bord: number, contour: number[][]): THREE.InstancedBufferGeometry | null {
  const G = o.geometry as THREE.BufferGeometry, P = G.getAttribute('position'), N = G.getAttribute('normal'), J = G.getAttribute('skinIndex'), W = G.getAttribute('skinWeight'), I = G.index;
  if (!I || !N || !J || !W) return null;
  const haut = cadre[3], bas = cadre[2] - 0.03, dans = new Float32Array(P.count).fill(-1);
  const long = (i: number) => {
    if (dans[i] >= 0) return dans[i];
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    return (dans[i] = y < bas || y > haut || x < bord - 0.01 ? 0 : lire(z, y, 3) / 255 * COURSE_POIL * doux(0.02, 0.35, lire(z, y, 2) / 255) * doux(bord - 0.006, bord + 0.012, x));
  };
  const T: number[] = [];
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2); if (Math.max(long(a), long(b), long(c)) > 0.0008) T.push(a, b, c); }
  if (T.length < 60) return null;
  // (les sommets poses au meme endroit n'en font qu'un)
  const neuf = new Map<string, number>(), de: number[] = [], index = T.map((i) => {
    const k = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => Math.round(v * 5e4)).join(); let j = neuf.get(k);
    if (j === undefined) { j = de.length; de.push(i); neuf.set(k, j); } return j;
  });
  const m = de.length, pos = new Float32Array(m * 3), repos = new Float32Array(m * 3), dir = new Float32Array(m * 3), lon = new Float32Array(m), si = new Uint16Array(m * 4), sw = new Float32Array(m * 4);
  de.forEach((i, j) => {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = COURSE_FORME * doux(bord - 0.035, bord + 0.03, x) / 127;
    repos.set([x, y, z], j * 3); pos.set([x, y - (lire(z, y, 1) - 128) * f, z - (lire(z, y, 0) - 128) * f], j * 3);
    lon[j] = long(i); for (let k = 0; k < 4; k++) { si[j * 4 + k] = J.getComponent(i, k); sw[j * 4 + k] = W.getComponent(i, k); }
  });
  T.forEach((i, t) => { const j = index[t] * 3; dir[j] += N.getX(i); dir[j + 1] += N.getY(i); dir[j + 2] += N.getZ(i); });
  // (une barbe longue pend : plus elle est longue, moins elle part vers l'avant)
  const pendre = () => { for (let j = 0; j < m; j++) { const l = Math.min(1, lon[j] / 0.03); dir[j * 3] *= 1 - 0.6 * l; dir[j * 3 + 1] -= 0.95 * l; } };
  const unir = () => { for (let j = 0; j < m * 3; j += 3) { const l = Math.hypot(dir[j], dir[j + 1], dir[j + 2]) || 1; dir[j] /= l; dir[j + 1] /= l; dir[j + 2] /= l; } };
  unir();
  for (let tour = 0; tour < 4; tour++) {
    const S = dir.slice(), L = lon.slice(), nb = new Float32Array(m).fill(1);
    for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k++) { const a = index[t + k], b = index[t + (k + 1) % 3]; for (const [x, y] of [[a, b], [b, a]]) { for (let q = 0; q < 3; q++) S[x * 3 + q] += dir[y * 3 + q] * 0.5; L[x] += lon[y] * 0.5; nb[x] += 0.5; } }
    dir.set(S); unir(); for (let j = 0; j < m; j++) lon[j] = L[j] / nb[j];
  }
  pendre(); unir();
  // (vue de face, aucun poil ne sort du contour releve sur la photo ; vers l'oreille et le cou, ils raccourcissent)
  const C = [...contour, [contour[contour.length - 1][0], 9], [contour[0][0], 9]];
  const dans2 = (z: number, y: number) => { let d = false; for (let i = 0, j = C.length - 1; i < C.length; j = i++) if ((C[i][1] > y) !== (C[j][1] > y) && z < (C[j][0] - C[i][0]) * (y - C[i][1]) / (C[j][1] - C[i][1]) + C[i][0]) d = !d; return d; };
  for (let j = 0; j < m; j++) {
    const a = j * 3, voulu = lon[j] * (0.3 + 0.7 * doux(bord, bord + 0.065, repos[a])); let s = 0.0025;
    while (s < voulu && dans2(pos[a + 2] + dir[a + 2] * s, pos[a + 1] + dir[a + 1] * s)) s += 0.001;
    lon[j] = Math.min(s, Math.max(voulu, 0)) * (0.92 + 0.16 * (((j * 7919) % 97) / 97));
  }
  const g = new THREE.InstancedBufferGeometry(); g.setIndex(index);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('repos', new THREE.BufferAttribute(repos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(dir, 3)); g.setAttribute('longueur', new THREE.BufferAttribute(lon, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  // (de la pointe a la racine : ce qui est devant se dessine d'abord, le reste est ecarte par la profondeur)
  g.setAttribute('couche', new THREE.InstancedBufferAttribute(new Float32Array(COUCHES).map((_, i) => 1 - i / COUCHES), 1)); g.instanceCount = COUCHES;
  return g;
}
