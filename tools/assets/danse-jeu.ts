// UNE DANSE SUR LE CORPS DU JEU (3/12/2026) : à gauche le corps Meshy qui joue son propre clip (la référence),
// à droite l'athlète premium du jeu, qui le rejoue par course-3d/gestes.ts — le même code que la course.
//   /tools/assets/danse-jeu.html?clip=Toumouler&corps=h1&doigts=1&ref=/tmp-danses/h1-danses-lisse-006.glb
// window.danses.poser(t) fige les deux vues au temps t (capture image par image).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { chargeurGLTF, brancherKTX2 } from '../../src/game/chargeur-gltf';
import { appliquerGeste, sourceDe, dureeDuGeste } from '../../src/game/course-3d/gestes';
import type { Modele } from '../../src/game/vedette-3d';
import { tenueTripo, reglerTenueTripo } from '../../src/game/athlete/corps-gens';
import { peauVolume } from '../../src/game/course-3d/peau-volume';
import { repartirTorsions, animerMeches } from '../../src/game/course-3d/rig-secondaire';
import { verrouillerPieds, etatDesPieds } from '../../src/game/course-3d/pieds-au-sol';
import { planDeDanse, reglagesDuClip, etroitesse, champDuPlan } from '../../src/game/course-3d/plans-danse';

const Q = new URLSearchParams(location.search);
const nomClip = Q.get('clip') || 'Toumouler';
const SOURCE = Q.get('source') || 'modeles/danses/meshy-danses.glb';
const doigts = Q.get('doigts') !== '0';
const angle = (+(Q.get('angle') || 20)) * Math.PI / 180;
// L'APERCU DE LA BOUTIQUE (?seul=1&fond=1c1424) : le corps du jeu seul, plein cadre, sans grille ni etiquette
const seul = Q.has('seul'), fond = Q.get('fond');
if (seul) document.body.classList.add('seul');

type Vue = { r: THREE.WebGLRenderer; s: THREE.Scene; cam: THREE.PerspectiveCamera; maj: (t: number) => void };
const vues: Vue[] = [];

function scene(label: string): { r: THREE.WebGLRenderer; s: THREE.Scene; cam: THREE.PerspectiveCamera } {
  const box = document.createElement('div'); document.getElementById('v')!.appendChild(box);
  const c = document.createElement('canvas'); box.appendChild(c);
  if (!seul) { const l = document.createElement('div'); l.className = 'lab'; l.textContent = label; box.appendChild(l); }
  const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
  brancherKTX2(r);
  const s = new THREE.Scene(); s.background = new THREE.Color(fond ? '#' + fond : 0x2a3036);
  s.add(new THREE.HemisphereLight(0xffffff, 0x303030, 1.4));
  const d = new THREE.DirectionalLight(0xffffff, 2.4); d.position.set(Math.sin(angle + 0.5) * 4, 5, Math.cos(angle + 0.5) * 4); s.add(d);
  const sol = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.MeshStandardMaterial({ color: 0x3c444c }));
  sol.rotation.x = -Math.PI / 2; s.add(sol); if (!seul) s.add(new THREE.GridHelper(4, 16, 0x56606a, 0x46505a));
  if (fond) (sol.material as THREE.MeshStandardMaterial).color.set('#' + fond).offsetHSL(0, 0, 0.06);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
  const dist = +(Q.get('dist') || 4.6);   // (?dist= : l'aperçu de la boutique cadre plus serré)
  // (?cible=hauteur visee, ?haut=hauteur de l'objectif : gros plans des genoux ou des mains)
  const cible = +(Q.get('cible') || 0.9), haut = +(Q.get('haut') || 1.35);
  cam.position.set(Math.sin(angle) * dist, haut, Math.cos(angle) * dist); cam.lookAt(0, cible, 0);
  return { r, s, cam };
}

/** Le Modele du jeu (comme modeleDe dans course-3d/corps.ts), sans le reste de la course. */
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

async function reference(url: string) {
  const { r, s, cam } = scene('Meshy (référence)');
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const g = await l.loadAsync(url); s.add(g.scene);
  const clip = g.animations.find((a) => a.name === nomClip || a.name === nomClip.replace('Barbie', 'Barbie_toumouler'))!;
  const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(clip).play();
  vues.push({ r, s, cam, maj: (t) => mixer.setTime(t) });
  return clip.duration;
}

async function jeu(cle: string) {
  const { r, s, cam } = scene(`Jeu : ${cle}v2 premium${doigts ? ' · doigts' : ''}`);
  const g = await chargeurGLTF().loadAsync('/modeles/premium/' + (cle.includes('v') || cle.startsWith('pro-') ? cle : cle + 'v2') + '.glb')   // (?corps=h1v3 : le corps Meshy converti);
  // LA TENUE, teinte comme en course (corps.ts) : ?maillot=f2b705&bas=1f2430
  // LA PEAU DU JEU (course-3d/peau-volume.ts, comme lisere() dans corps.ts) : ?peau=lbs pour l'avant
  g.scene.traverse((o: any) => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) peauVolume(m); });
  let tissu: THREE.MeshStandardMaterial | null = null;
  g.scene.traverse((o: any) => { if (o.isSkinnedMesh && /tripo/i.test(o.material?.name || '')) tissu = o.material; });
  if (tissu) reglerTenueTripo(tenueTripo(g.scene, tissu), new THREE.Color('#' + (Q.get('maillot') || 'f2b705')), new THREE.Color('#' + (Q.get('bas') || '1f2430')), false, false, null);
  else console.warn('tenue : pas de matériau tripo', [...new Set((() => { const n: string[] = []; g.scene.traverse((o: any) => o.isMesh && n.push(o.material?.name)); return n; })())]);
  const m = modele(g.scene); s.add(m.racine);
  // à la taille de la référence (le corps premium est à l'échelle du jeu)
  const b = new THREE.Box3().setFromObject(m.racine); const k = 1.75 / (b.max.y - b.min.y); m.racine.scale.setScalar(k);
  // le regard du corps premium (repère du jeu) tourné vers la caméra comme la référence : ?rot=degrés
  m.racine.rotation.y = (+(Q.get('rot') ?? -90)) * Math.PI / 180;
  m.racine.updateMatrixWorld(true);
  const bassin = m.os.get('pelvis')!, p0 = bassin.position.clone();
  // les pieds sur le sol : le plus bas des os du pied, posé à la hauteur qu'il a au repos
  const pieds = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].map((n) => m.os.get(n)).filter(Boolean) as THREE.Bone[];
  const _p = new THREE.Vector3();
  const bas = () => Math.min(...pieds.map((o) => o.getWorldPosition(_p).y));
  const b2 = new THREE.Box3().setFromObject(m.racine); m.racine.position.y -= b2.min.y; m.racine.updateMatrixWorld(true);
  const solRepos = bas(), y0 = m.racine.position.y;
  // la source de gestes se charge à la première demande
  while (!sourceDe(SOURCE)) await new Promise((ok) => setTimeout(ok, 100));
  // LA FLEXION DU GENOU (degres, 0 = jambe tendue) : angle entre la cuisse et le mollet, au monde
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
  (window as any).flexion = (cote: 'l' | 'r') => {
    const h = m.os.get('thigh_' + cote)!, g = m.os.get('calf_' + cote)!, f = m.os.get('foot_' + cote)!;
    h.getWorldPosition(_a); g.getWorldPosition(_b); f.getWorldPosition(_c);
    return THREE.MathUtils.radToDeg(_b.clone().sub(_a).angleTo(_c.clone().sub(_b)));
  };
  let tPrec = 0; const HAUT_Y = new THREE.Vector3(0, 1, 0);
  (window as any).__corps = m; (window as any).__pieds = () => etatDesPieds(m);   // (mesures a la console : glissement des pieds, meches)
  vues.push({
    r, s, cam, maj: (t) => {
      for (const o of m.ordre) o.quaternion.copy(m.reposLocal.get(o)!);
      bassin.position.copy(p0);
      appliquerGeste(m, { source: SOURCE, nom: (window as any).__clip || nomClip, t, w: 1, bassin: 1, doigts: (window as any).__doigts ?? doigts, ...(reglagesDuClip((window as any).__clip || nomClip) || {}) });   // (__clip : planche de contact a la console)
      m.racine.position.y = y0; m.racine.updateMatrixWorld(true);
      // (?sol=0 : la hauteur que donne le clip, comme en course — sans recaler les pieds sur le sol)
      if (Q.get('sol') !== '0') { m.racine.position.y = y0 - (bas() - solRepos); m.racine.updateMatrixWorld(true); }
      // LE RIG SECONDAIRE ET LES APPUIS (4/12), comme en course (corps.ts poserLeCorps) ; ?rig2=0, ?pieds=0 pour comparer
      repartirTorsions(m);
      const dt = tPrec ? Math.min(0.05, t - tPrec) : 1 / 60; tPrec = t;
      verrouillerPieds(m, { geste3D: true, v: 0, danseFete: nomClip, danseT: t }, dt > 0 ? dt : 1 / 60);
      animerMeches(m, dt > 0 ? dt : 1 / 60, HAUT_Y);
      // LES PLANS DE LA VIDEO, comme en course (camera.ts) ; la reference est tournee vers +z, sa gauche est a +x
      const plan = Q.get('plans') === '0' ? null : planDeDanse(nomClip, t);
      if (plan) {
        // (le jeu dessine ses corps en miroir, pas cette page : la vue est retournee a l'ecran, canvas.style ; retourner aussi la capture)
        const x = plan.x * 1.75 * etroitesse(cam.aspect); r.domElement.style.transform = 'scaleX(-1)';
        cam.position.set(x, plan.haut * 1.75, plan.dist * 1.75); cam.lookAt(x, (plan.haut + plan.pente * plan.dist) * 1.75, 0);
        const champ = champDuPlan(plan, cam.aspect);
        if (cam.fov !== champ) { cam.fov = champ; cam.updateProjectionMatrix(); }
      }
    },
  });
}

const dureeRef = seul ? 0 : await reference(Q.get('ref') || '/tmp-danses/h1-danses-lisse-006.glb');
await jeu(Q.get('corps') || 'h1');
const duree = dureeRef || dureeDuGeste(SOURCE, nomClip);
for (const v of vues) {
  const c = v.r.domElement; v.r.setSize(c.clientWidth, c.clientHeight, false);
  v.cam.aspect = c.clientWidth / c.clientHeight; v.cam.updateProjectionMatrix();
}
document.getElementById('t')!.textContent = `${nomClip} · ${duree.toFixed(2)} s`;
(window as any).danses = { duree, poser(t: number) { for (const v of vues) { v.maj(t); v.r.render(v.s, v.cam); } } };
const t0 = performance.now();
if (!Q.has('fige')) (function boucle() { (window as any).danses.poser(((performance.now() - t0) / 1000) % duree); requestAnimationFrame(boucle); })();
(window as any).pret = true;
