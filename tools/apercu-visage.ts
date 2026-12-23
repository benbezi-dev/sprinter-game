// LE BANC DES VISAGES (22/12/2026, « MON VISAGE ») : la tete de chaque corps pro, chargee par le chargeur du jeu et habillee
// par corps-gens.ts, vue de face puis tournee. Sert a caler les reperes (athlete/visage-reperes.ts) et a regarder une photo.
import * as THREE from 'three';
import { chargeurGLTF, brancherKTX2 } from '../src/game/chargeur-gltf';
import { ATHLETES_PRO } from '../src/game/athlete/athletes-pro';
import { habiller, preparerAuVisage } from '../src/game/athlete/corps-gens';
import { poseDe, pixelsDe, imageDe } from '../src/game/visage/texture';
import { lireReseau } from '../src/game/visage/reseau';
import { trouverVisage } from '../src/game/visage/reperes';
import urlDet from '../src/assets/visage/detecteur.bin?url';
import urlRep from '../src/assets/visage/reperes.bin?url';

const q = new URLSearchParams(location.search);
const T = Number(q.get('taille')) || 320, vues = (q.get('vues') || '0,40').split(',').map(Number);
const voulus = q.get('corps')?.split(',');
const l = ATHLETES_PRO.filter((a) => a.corps && (!voulus || voulus.includes(String(a.corps).replace('pro-', ''))));
const cols = Math.max(1, Math.floor(innerWidth / (T * vues.length)));
const rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
rendu.setPixelRatio(1); rendu.setSize(cols * vues.length * T, Math.ceil(l.length / cols) * T);
rendu.outputColorSpace = THREE.SRGBColorSpace;
document.body.append(rendu.domElement);
brancherKTX2(rendu);
rendu.setScissorTest(true);
// ?photo=/@fs/... : cette photo sur chaque tete, comme dans le jeu
let fiche: any = null;
if (q.get('photo')) {
  const i = await imageDe(q.get('photo')!), k = Math.min(1, 1280 / Math.max(i.naturalWidth, i.naturalHeight)), im = pixelsDe(i, Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k));
  const [d, r] = (await Promise.all([urlDet, urlRep].map((u) => fetch(u).then((x) => x.arrayBuffer())))).map(lireReseau);
  const t0 = performance.now(), v = await trouverVisage(d, r, im); console.log('visage', v ? `note ${v.note.toFixed(2)} tourne ${v.tourne.toFixed(2)} taille ${Math.round(v.taille)}` : 'non trouve', Math.round(performance.now() - t0) + ' ms');
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d')!.putImageData(im as ImageData, 0, 0);
  if (v) fiche = { photo: await new Promise((ok) => c.toBlob(ok, 'image/png')), pts: v.pts };
}
const L: Record<string, any> = {};
(window as any).__tetes = L;
for (const [i, a] of l.entries()) {
  const g = await chargeurGLTF().loadAsync('/modeles/premium/' + a.corps + '.glb');
  const s = new THREE.Scene(); s.background = new THREE.Color(0x8a93a6);
  s.add(new THREE.HemisphereLight(0xffffff, 0x99958f, 2.2));
  const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(3, 2.4, 1); s.add(d);
  s.add(g.scene); g.scene.updateMatrixWorld(true);
  const U = habiller(g.scene, { build: a.genre === 'female' ? 'f' : 'm', skin: a.peau, jersey: [248, 205, 74], shorts: [30, 32, 48] }).tripo!;
  if (fiche) {
    const t0 = performance.now(), p = (await poseDe(fiche, String(a.corps)))!, [z0, z1, y0, y1] = p.cadre; if (!i) console.log('pose', Math.round(performance.now() - t0) + ' ms');
    preparerAuVisage(U); U.uVisage.value = p.tex; U.uVisForce.value = 1; U.uVisCadre.value.set(z1, y1, 1 / (z1 - z0), 1 / (y1 - y0)); U.uPeau.value.set(...p.teinte); U.uPeauRef.value.set(...p.ref);
  }
  // la tete : la boite des sommets que porte l'os de la tete, au repos
  const b = new THREE.Box3(), v = new THREE.Vector3();
  g.scene.traverse((o: any) => {
    if (!o.isSkinnedMesh) return;
    const t = o.skeleton.bones.findIndex((x: any) => x.name === 'head'), P = o.geometry.attributes.position, J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight;
    for (let k = 0; k < P.count; k++) for (let c = 0; c < 4; c++) if (J.getComponent(k, c) === t && W.getComponent(k, c) > 0.6) b.expandByPoint(v.fromBufferAttribute(P, k));
    o.material.alphaTest = 0; o.material.transparent = false;
  });
  const haut = b.max.y, cy = haut - 0.125, cx = b.max.x;
  L[String(a.corps)] = { scene: s, boite: b, cy };
  for (const [j, angle] of vues.entries()) {
    const c = new THREE.PerspectiveCamera(12, 1, 0.1, 10), t = angle * Math.PI / 180;
    c.position.set(Math.cos(t) * 1.6, cy, Math.sin(t) * 1.6); c.lookAt(cx * 0.2, cy, 0);
    const x = ((i % cols) * vues.length + j) * T, y = (Math.ceil(l.length / cols) - 1 - Math.floor(i / cols)) * T;
    rendu.setViewport(x, y, T, T); rendu.setScissor(x, y, T, T); rendu.render(s, c);
  }
  document.getElementById('t')!.textContent = (i + 1) + '/' + l.length + ' ' + l.map((x) => x.prenom).join(' ');
}
document.title = 'pret';
