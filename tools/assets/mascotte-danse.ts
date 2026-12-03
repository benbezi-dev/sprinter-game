// LES MASCOTTES DANSENT (refonte 3D, chantier 3, 03/12/2026) : les danses Meshy (public/modeles/danses/meshy-danses.glb)
// rejouees sur la mascotte animee (squelette UE5 de Tripo, memes noms d'os) par course-3d/gestes.ts — le meme reciblage
// que la danse de victoire en course. Une vue par visage : la meme danse sur le heros et ses expressions (variantes GLB
// au meme squelette), pour juger le geste et le visage ensemble.
//   /tools/assets/mascotte-danse.html?clip=Toumouler&visages=heros,heros-hilare
// window.danses.poser(t) fige toutes les vues au temps t (capture image par image).
import * as THREE from 'three';
import { chargeurGLTF, brancherKTX2 } from '../../src/game/chargeur-gltf';
import { appliquerGeste, sourceDe, dureeDuGeste } from '../../src/game/course-3d/gestes';
import type { Modele } from '../../src/game/vedette-3d';

const Q = new URLSearchParams(location.search);
const nomClip = Q.get('clip') || 'Toumouler';
const SOURCE = Q.get('source') || 'modeles/danses/meshy-danses.glb';
const visages = (Q.get('visages') || 'heros,heros-hilare').split(',');
const angle = (+(Q.get('angle') || 15)) * Math.PI / 180;
const fond = Q.get('fond') || '1c1424';

type Vue = { r: THREE.WebGLRenderer; s: THREE.Scene; cam: THREE.PerspectiveCamera; maj: (t: number) => void };
const vues: Vue[] = [];

function scene(label: string) {
  const box = document.createElement('div'); document.getElementById('v')!.appendChild(box);
  const c = document.createElement('canvas'); box.appendChild(c);
  const l = document.createElement('div'); l.className = 'lab'; l.textContent = label; box.appendChild(l);
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.outputColorSpace = THREE.SRGBColorSpace;
  brancherKTX2(r);
  const s = new THREE.Scene(); s.background = new THREE.Color('#' + fond);
  // la lumiere de plateau de la vue des mascottes (mascotte-3d.ts) : cle chaude, debouche de face, contre-jour froid
  s.add(new THREE.HemisphereLight(0xeef3ff, 0x9a8676, 1.9));
  const cle = new THREE.DirectionalLight(0xfff1e0, 2.2); cle.position.set(1.6, 2.6, 3.0); s.add(cle);
  const face = new THREE.DirectionalLight(0xfff8f0, 1.1); face.position.set(-0.4, 1.0, 4.0); s.add(face);
  const contre = new THREE.DirectionalLight(0xbfd8ff, 2.0); contre.position.set(-2.2, 2.0, -2.6); s.add(contre);
  const sol = new THREE.Mesh(new THREE.CircleGeometry(1.6, 48), new THREE.MeshStandardMaterial({ color: new THREE.Color('#' + fond).offsetHSL(0, 0, 0.06) }));
  sol.rotation.x = -Math.PI / 2; s.add(sol);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const dist = +(Q.get('dist') || 4.2), cible = +(Q.get('cible') || 0.8), haut = +(Q.get('haut') || 1.2);
  cam.position.set(Math.sin(angle) * dist, haut, Math.cos(angle) * dist); cam.lookAt(0, cible, 0);
  return { r, s, cam };
}

/** Le Modele de gestes.ts (comme modeleDe dans course-3d/corps.ts). */
function modele(racineGltf: THREE.Object3D): Modele {
  const racine = new THREE.Group(); racine.add(racineGltf); racineGltf.updateMatrixWorld(true);
  const os = new Map<string, THREE.Bone>();
  racineGltf.traverse((o: any) => { if (o.isBone) os.set(o.name, o); if (o.isMesh) o.frustumCulled = false; });
  const prof = (b: THREE.Object3D) => { let n = 0; while (b.parent) { b = b.parent; n++; } return n; };
  const ordre = [...os.values()].sort((a, b) => prof(a) - prof(b));
  const repos = new Map<THREE.Bone, THREE.Quaternion>(), reposLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const inv = new THREE.Matrix4().copy(racineGltf.matrixWorld).invert();
  for (const b of ordre) {
    repos.set(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld)));
    reposLocal.set(b, b.quaternion.clone());
  }
  const bassin = os.get('pelvis')!;
  return { racine, os, ordre, repos, reposLocal, bassinParent: new THREE.Matrix4().multiplyMatrices(inv, bassin.parent!.matrixWorld) } as Modele;
}

async function mascotte(visage: string) {
  const { r, s, cam } = scene(visage);
  const g = await chargeurGLTF().loadAsync('/modeles/mascotte/anime/' + visage + '.glb');
  const m = modele(g.scene); s.add(m.racine);
  // a la hauteur de la vue des mascottes : le corps entier tient dans l'image
  const b = new THREE.Box3().setFromObject(m.racine); m.racine.scale.setScalar(1.5 / (b.max.y - b.min.y));
  m.racine.rotation.y = (+(Q.get('rot') ?? 0)) * Math.PI / 180;
  m.racine.updateMatrixWorld(true);
  const bassin = m.os.get('pelvis')!, p0 = bassin.position.clone();
  const pieds = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].map((n) => m.os.get(n)).filter(Boolean) as THREE.Bone[];
  const _p = new THREE.Vector3();
  const bas = () => Math.min(...pieds.map((o) => o.getWorldPosition(_p).y));
  const b2 = new THREE.Box3().setFromObject(m.racine); m.racine.position.y -= b2.min.y; m.racine.updateMatrixWorld(true);
  const solRepos = bas(), y0 = m.racine.position.y;
  while (!sourceDe(SOURCE)) await new Promise((ok) => setTimeout(ok, 100));
  vues.push({
    r, s, cam, maj: (t) => {
      for (const o of m.ordre) o.quaternion.copy(m.reposLocal.get(o)!);
      bassin.position.copy(p0);
      appliquerGeste(m, { source: SOURCE, nom: nomClip, t, w: 1, bassin: 1, doigts: true });
      // les pieds restent au sol (le clip garde sa hauteur relative : un saut reste un saut)
      m.racine.position.y = y0; m.racine.updateMatrixWorld(true);
      m.racine.position.y = y0 - (bas() - solRepos); m.racine.updateMatrixWorld(true);
    },
  });
}

for (const v of visages) await mascotte(v);
const duree = dureeDuGeste(SOURCE, nomClip);
for (const v of vues) {
  const c = v.r.domElement; v.r.setSize(c.clientWidth, c.clientHeight, false);
  v.cam.aspect = c.clientWidth / c.clientHeight; v.cam.updateProjectionMatrix();
}
document.getElementById('t')!.textContent = `${nomClip} · ${duree.toFixed(2)} s`;
(window as any).danses = { duree, poser(t: number) { for (const v of vues) { v.maj(t); v.r.render(v.s, v.cam); } } };
const t0 = performance.now();
if (!Q.has('fige')) (function boucle() { (window as any).danses.poser(((performance.now() - t0) / 1000) % duree); requestAnimationFrame(boucle); })();
(window as any).pret = true;
