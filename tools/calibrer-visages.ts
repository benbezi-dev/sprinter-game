// LE CALAGE DES SEIZE TETES (22/12/2026, MON VISAGE). Chaque corps pro est vu de face, a plat (sans perspective), au repos :
//   - les 468 reperes, par le detecteur du jeu lui-meme, en metres dans le repere du corps (z la largeur, y la hauteur) ;
//   - sa couleur nue vue de face, pour fondre les bords de la photo dans sa peau ;
//   - ou la photo a le droit d'aller : la peau du visage, pas une meche ni un bandeau qui passe devant.
// Le resultat part dans src/assets/visage/corps/<corps>.webp et src/assets/visage/corps.bin (tools/visage/calibrer.py).
import * as THREE from 'three';
import { chargeurGLTF, brancherKTX2 } from '../src/game/chargeur-gltf';
import { ATHLETES_PRO } from '../src/game/athlete/athletes-pro';
import { lireReseau } from '../src/game/visage/reseau';
import { trouverVisage } from '../src/game/visage/reperes';
import { OVALE } from '../src/game/visage/maillage';
import urlDet from '../src/assets/visage/detecteur.bin?url';
import urlRep from '../src/assets/visage/reperes.bin?url';

const N = 256, voulus = new URLSearchParams(location.search).get('corps')?.split(',');
const [det, rep] = (await Promise.all([urlDet, urlRep].map((u) => fetch(u).then((r) => r.arrayBuffer())))).map(lireReseau);
const R = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
R.outputColorSpace = THREE.SRGBColorSpace; brancherKTX2(R);
/** Les pixels d'une vue de face du cadre [zDroite..zGauche] x [yBas..yHaut], la premiere ligne en haut. */
function vue(scene: THREE.Scene, c: number[], l: number, h: number, flottant = false) {
  const [z0, z1, y0, y1] = c, cam = new THREE.OrthographicCamera((z0 - z1) / 2, (z1 - z0) / 2, (y1 - y0) / 2, (y0 - y1) / 2, 0.01, 4);
  cam.position.set(2, (y0 + y1) / 2, (z0 + z1) / 2); cam.lookAt(0, (y0 + y1) / 2, (z0 + z1) / 2);
  const t = new THREE.WebGLRenderTarget(l, h, { type: flottant ? THREE.FloatType : THREE.UnsignedByteType, samples: flottant ? 0 : 4, colorSpace: flottant ? THREE.NoColorSpace : THREE.SRGBColorSpace });
  R.setRenderTarget(t); R.setClearColor(flottant ? 0x000000 : 0x8a93a6, flottant ? 0 : 1); R.clear(); R.render(scene, cam);
  const p = flottant ? new Float32Array(l * h * 4) : new Uint8Array(l * h * 4), q = new (p.constructor as any)(p.length);
  R.readRenderTargetPixels(t, 0, 0, l, h, p); R.setRenderTarget(null); t.dispose();
  for (let y = 0; y < h; y++) q.set(p.subarray((h - 1 - y) * l * 4, (h - y) * l * 4), y * l * 4);
  return q;
}
const sortie: any = {}; (window as any).__visages = sortie;
for (const a of ATHLETES_PRO) {
  const nom = a.corps as string; if (!nom || (voulus && !voulus.includes(nom.replace('pro-', '')))) continue;
  const g = await chargeurGLTF().loadAsync('/modeles/premium/' + nom + '.glb'), s = new THREE.Scene();
  s.add(g.scene); g.scene.updateMatrixWorld(true);
  const b = new THREE.Box3(), v = new THREE.Vector3(), mailles: any[] = [];
  g.scene.traverse((o: any) => {
    if (!o.isSkinnedMesh) return; mailles.push(o);
    const t = o.skeleton.bones.findIndex((x: any) => x.name === 'head'), P = o.geometry.attributes.position, J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight;
    for (let k = 0; k < P.count; k++) for (let c = 0; c < 4; c++) if (J.getComponent(k, c) === t && W.getComponent(k, c) > 0.6) b.expandByPoint(v.fromBufferAttribute(P, k));
  });
  const carte = mailles[0].material.map, relief = mailles[0].material.normalMap;
  // (la geometrie, sans squelette : le shader du jeu lit la position de repos, le calage aussi)
  const fixe = new THREE.Scene(), poser = (m: THREE.Material) => { fixe.clear(); for (const o of mailles) fixe.add(new THREE.Mesh(o.geometry, m)); };
  const haut = b.max.y, zc = 0;
  poser(new THREE.MeshStandardMaterial({ map: carte, normalMap: relief, roughness: 0.7 }));
  fixe.add(new THREE.HemisphereLight(0xffffff, 0x99958f, 2.2)); const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 2.4, 0.4); fixe.add(d);
  const c0 = [zc - 0.17, zc + 0.17, haut - 0.33, haut + 0.01], im = vue(fixe, c0, 1024, 1024);
  const V = await trouverVisage(det, rep, { data: im as Uint8Array, width: 1024, height: 1024 });
  if (!V) { sortie[nom] = { erreur: 'pas de visage' }; continue; }
  // en metres : la droite de l'image est vers -z
  const pts: number[] = []; for (let i = 0; i < 468; i++) pts.push(c0[1] - V.pts[i * 3] / 1024 * (c0[1] - c0[0]), c0[3] - V.pts[i * 3 + 1] / 1024 * (c0[3] - c0[2]));
  const Z = pts.filter((_, i) => !(i & 1)), Y = pts.filter((_, i) => i & 1), m = 0.012;
  const cadre = [Math.min(...Z) - m, Math.max(...Z) + m, Math.min(...Y) - m, Math.max(...Y) + m];
  poser(new THREE.MeshBasicMaterial({ map: carte })); const nue = vue(fixe, cadre, N, N);
  poser(new THREE.ShaderMaterial({ vertexShader: 'varying vec3 p,n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p,n;void main(){gl_FragColor=vec4(p.x,normalize(n).x,p.y,1.);}' }));
  const prof = vue(fixe, cadre, N, N, true);
  const visible = document.createElement('canvas'); visible.width = N * 3; visible.height = N; const cx = visible.getContext('2d')!;
  const im1 = new ImageData(new Uint8ClampedArray(nue), N, N); cx.putImageData(im1, 0, 0);
  const x1 = Math.max(...Array.from({ length: N * N }, (_, i) => prof[i * 4])), im2 = new ImageData(N, N);
  for (let i = 0; i < N * N; i++) { const q = Math.max(0, Math.min(255, 255 - (x1 - prof[i * 4]) * 2200)); im2.data.set([q, q, prof[i * 4 + 1] * 255, 255], i * 4); }
  cx.putImageData(im2, N, 0); cx.drawImage(visible, 0, 0, N, N, N * 2, 0, N, N);
  const px = (i: number) => [(cadre[1] - pts[i * 2]) / (cadre[1] - cadre[0]) * N, (cadre[3] - pts[i * 2 + 1]) / (cadre[3] - cadre[2]) * N];
  for (let i = 0; i < 468; i++) { const [x, y] = px(i); for (const k of [0, N, 2 * N]) { cx.fillStyle = OVALE.includes(i) ? '#f33' : '#3f3'; cx.fillRect(k + x - 0.7, y - 0.7, 1.4, 1.4); } if (i > 467) break; }
  cx.putImageData(im1, 0, 0);
  document.getElementById('z')!.append(visible);
  sortie[nom] = { pts, cadre, note: V.note, tourne: V.tourne, nue: Array.from(nue), prof: Array.from(prof, (q) => Math.round(q * 1e5) / 1e5) };
}
document.title = 'pret';
