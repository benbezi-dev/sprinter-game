// Le sommeil de la course 3D change-t-il un seul pixel ? Meme chaine que rendu-final.ts (halo flottant x4, ombres
// PCFSoft, ACES), three du depot servi par Vite : une image avant le sommeil, une apres le reveil, octet par octet.
//   node scripts/test-sommeil-pixels.mjs http://127.0.0.1:5173     (GPU_LOGICIEL=1 : SwiftShader)
// Resultat du 14/12/2026 : 0 octet different sur 4 571 376, carte Intel (Metal) comme SwiftShader.
import { chromium } from 'playwright';
const ORIGINE = process.argv[2] || 'http://127.0.0.1:5173';
const page = `<!doctype html><html><body style="margin:0"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
const W = 393, H = 727;
const toile = document.createElement('canvas'); document.body.appendChild(toile);
const r = new THREE.WebGLRenderer({ canvas: toile, antialias: true });
r.setPixelRatio(2); r.setSize(W, H, false);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x203050);
const cam = new THREE.PerspectiveCamera(62, W / H, 0.3, 1600); cam.position.set(0, 4, 9); cam.lookAt(0, 0.5, 0);
const soleil = new THREE.DirectionalLight(0xffffff, 2.5); soleil.position.set(4, 9, 3); soleil.castShadow = true; soleil.shadow.mapSize.set(1024, 1024); scene.add(soleil);
scene.add(new THREE.HemisphereLight(0xbcd, 0x334, 0.8));
const sol = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ color: 0x3366cc, roughness: 0.8 })); sol.rotation.x = -Math.PI / 2; sol.receiveShadow = true; scene.add(sol);
for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.5, 0.15, 120, 16), new THREE.MeshStandardMaterial({ color: 0xff8844, metalness: 0.3, roughness: 0.4, emissive: i % 2 ? 0xffffaa : 0, emissiveIntensity: 3 })); m.position.set(-5 + i * 2, 1, -i); m.castShadow = true; scene.add(m); }
const cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composeur = new EffectComposer(r, cible);
composeur.addPass(new RenderPass(scene, cam));
const halo = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.45, 0.92); composeur.addPass(halo);
const sortie = new OutputPass(); sortie.needsSwap = false; composeur.addPass(sortie);
composeur.setPixelRatio(2); composeur.setSize(W, H);
const gl = r.getContext();
const lire = () => { composeur.render(); const px = new Uint8Array(W * 2 * H * 2 * 4); gl.readPixels(0, 0, W * 2, H * 2, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
lire(); const A = lire();
// LE SOMMEIL (course-3d.ts, endormirLaCourse + rendu-final.ts, libererLesTampons)
composeur.renderTarget1.dispose(); composeur.renderTarget2.dispose();
halo.renderTargetBright.dispose(); for (const c of halo.renderTargetsHorizontal) c.dispose(); for (const c of halo.renderTargetsVertical) c.dispose();
soleil.shadow.map.dispose(); soleil.shadow.map = null;
r.setSize(1, 1, false);
await new Promise(f => setTimeout(f, 300));
// LE REVEIL (afficher(true) -> dimensionner ; preparer -> composeur.setSize)
r.setSize(W, H, false); composeur.setPixelRatio(2); composeur.setSize(W, H);
const B = lire();
let diff = 0, max = 0; for (let i = 0; i < A.length; i++) { const d = Math.abs(A[i] - B[i]); if (d) { diff++; if (d > max) max = d; } }
let nonNoir = 0; for (let i = 0; i < A.length; i += 4) if (A[i] + A[i + 1] + A[i + 2] > 30) nonNoir++;
window.__res = { octets: A.length, differents: diff, ecartMax: max, pixelsAllumes: nonNoir, total: A.length / 4 };
</script></body></html>`;
const b = await chromium.launch({ args: (process.env.GPU_LOGICIEL ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu']).concat(['--ignore-gpu-blocklist']) });
const p = await b.newPage();
p.on('pageerror', e => console.log('ERREUR', e.message));
await p.route(ORIGINE + '/__test-sommeil.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: page }));
await p.goto(ORIGINE + '/__test-sommeil.html');
await p.waitForFunction(() => window.__res, null, { timeout: 60000 });
console.log(JSON.stringify(await p.evaluate(() => window.__res)));
await b.close();
