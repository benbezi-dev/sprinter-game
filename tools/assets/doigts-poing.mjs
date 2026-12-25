// LES DOIGTS DANS LE POING DU JEU (6/12/2026, l'auteur : « je ne veux pas qu'ils soient deformes comme les anciens
// assets de Meshy et Tripo »). Pose un corps du jeu (GLB, squelette UE5) en repos, ferme ses poings exactement comme
// vedette-3d.ts (poser : chaque phalange tourne autour de SON axe X local, 1,25 / 1,45 / 1,05 rad, le pouce
// 0,35 / 0,55 / 0,45), applique la peau et mesure la main :
//   - etire : le plus grand allongement d'une arete de la main (1 = intacte ; au-dela de 1,6 la peau se dechire en pointe)
//   - aretes>1,5 : combien d'aretes de la main s'etirent de plus de 50 %
//   - travers : de combien de degres l'axe de pliage s'ecarte de la perpendiculaire au doigt (0 = charniere propre)
//   - paume : le bout du majeur, poing ferme, va-t-il vers la paume (+1) ou vers le dos de la main (-1) ?
//   - melange : part des sommets d'un doigt pesee aussi sur un AUTRE doigt (les doigts colles qui s'arrachent)
//   node tools/assets/doigts-poing.mjs corps1.glb corps2.glb ...
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import * as THREE from 'three';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const DOIGTS = ['index', 'middle', 'ring', 'pinky', 'thumb'];
const COURBE = [1.25, 1.45, 1.05], POUCE = [0.35, 0.55, 0.45];
const doigtDe = n => { const m = /^(index|middle|ring|pinky|thumb)_/.exec(n || ''); return m ? m[1] : null; };

const CHARNIERE = process.argv.includes('--charniere');
/** La charniere de chaque phalange, dans le repere de l'os : perpendiculaire au doigt et a la paume, orientee pour que
 * l'angle positif replie le doigt vers la paume. Meme calcul que vedette-3d.ts (charnieresDuModele). */
function charnieres(noms, mondes) {
  const out = new Map();
  const P = n => { const i = noms.indexOf(n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(mondes[i]); };
  for (const c of ['l', 'r']) {
    const h = P('hand_' + c), ix = P('index_01_' + c), pk = P('pinky_01_' + c);
    if (!h || !ix || !pk) continue;
    const paume = new THREE.Vector3().crossVectors(ix.clone().sub(h), pk.clone().sub(h)).normalize();
    if (c === 'l') paume.negate();
    if (SIGNE < 0) paume.negate();
    for (const d of ['index', 'middle', 'ring', 'pinky']) for (const k of ['01', '02', '03']) {
      const nom = `${d}_${k}_${c}`, i = noms.indexOf(nom); if (i < 0) continue;
      const suite = k === '01' ? `${d}_02_${c}` : k === '02' ? `${d}_03_${c}` : `${d}_03_${c}_end`;
      let a = P(nom), b = P(suite);
      if (!b) { a = P(`${d}_02_${c}`); b = P(nom); }
      if (!a || !b) continue;
      const dir = b.clone().sub(a).normalize();
      const ax = new THREE.Vector3().crossVectors(dir, paume).normalize();
      const q = new THREE.Quaternion(); mondes[i].decompose(new THREE.Vector3(), q, new THREE.Vector3());
      out.set(nom, ax.applyQuaternion(q.invert()));
    }
  }
  return out;
}
const DETAIL = process.argv.includes('--detail');
const SIGNE = process.argv.includes('--signe-') ? -1 : 1;
for (const f of process.argv.slice(2).filter(a => !a.startsWith('--'))) {
  const doc = await io.read(f), root = doc.getRoot();
  const skin = root.listSkins()[0];
  if (!skin) { console.log(f, 'sans peau'); continue; }
  const joints = skin.listJoints(), noms = joints.map(j => j.getName());
  const ibmA = skin.getInverseBindMatrices();
  const ibm = joints.map((_, i) => new THREE.Matrix4().fromArray(ibmA.getElement(i, [])));
  // le squelette : parent, repos local
  const parent = new Map();
  for (const n of root.listNodes()) for (const c of n.listChildren()) parent.set(c, n);
  const local = n => new THREE.Matrix4().compose(new THREE.Vector3(...n.getTranslation()), new THREE.Quaternion(...n.getRotation()), new THREE.Vector3(...n.getScale()));
  const monde = (n, pose) => { let m = pose.get(n) || local(n); let p = parent.get(n); while (p) { m = (pose.get(p) || local(p)).clone().multiply(m); p = parent.get(p); } return m; };
  // --charniere : l'axe de pliage calcule sur la main (doigtsDuPoing de vedette-3d.ts) au lieu du X local
  const reposB = joints.map(j => monde(j, new Map()));
  const axes = CHARNIERE ? charnieres(noms, reposB) : new Map();
  const pose = new Map();
  for (const j of joints) {
    const d = doigtDe(j.getName()); if (!d) continue;
    const k = Math.max(0, Math.min(2, (parseInt(j.getName().split('_')[1], 10) || 1) - 1));
    if (/metacarpal/.test(j.getName())) continue;
    const a = (d === 'thumb' ? POUCE : COURBE)[k];
    const q = new THREE.Quaternion(...j.getRotation()).multiply(new THREE.Quaternion().setFromAxisAngle(axes.get(j.getName()) || new THREE.Vector3(1, 0, 0), a));
    pose.set(j, new THREE.Matrix4().compose(new THREE.Vector3(...j.getTranslation()), q, new THREE.Vector3(...j.getScale())));
  }
  const repos = joints.map(j => monde(j, new Map()));
  const ferme = joints.map(j => monde(j, pose));
  const mRepos = repos.map((m, i) => m.clone().multiply(ibm[i])), mFerme = ferme.map((m, i) => m.clone().multiply(ibm[i]));
  // la charniere : axe X du monde de chaque phalange (main droite) contre la direction du doigt
  let travers = 0, nT = 0;
  for (const d of DOIGTS) for (const k of ['01', '02']) {
    const i = noms.indexOf(`${d}_${k}_r`), i2 = noms.indexOf(`${d}_${k === '01' ? '02' : '03'}_r`);
    if (i < 0 || i2 < 0) continue;
    const p1 = new THREE.Vector3().setFromMatrixPosition(repos[i]), p2 = new THREE.Vector3().setFromMatrixPosition(repos[i2]);
    const dir = p2.sub(p1).normalize(), ax = new THREE.Vector3(1, 0, 0).transformDirection(repos[i]);
    if (d !== 'thumb') { travers = Math.max(travers, Math.abs(90 - THREE.MathUtils.radToDeg(dir.angleTo(ax)))); nT++; }
  }
  // vers la paume ? la paume regarde du cote oppose au dos ; on prend la normale du plan index-pinky-poignet
  const P = n => { const i = noms.indexOf(n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(repos[i]); };
  const PF = n => { const i = noms.indexOf(n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(ferme[i]); };
  let paume = NaN;
  const h = P('hand_r'), ix = P('index_01_r'), pk = P('pinky_01_r'), th = P('thumb_01_r'), bout0 = P('middle_03_r'), bout1 = PF('middle_03_r');
  if (h && ix && pk && th && bout0 && bout1) {
    const n = new THREE.Vector3().crossVectors(ix.clone().sub(h), pk.clone().sub(h)).normalize();
    // orienter n du cote du pouce replie (la paume) : le pouce sort legerement cote paume
    const centre = ix.clone().add(pk).multiplyScalar(0.5);
    if (th.clone().sub(centre).dot(n) < 0) n.negate();
    paume = Math.sign(bout1.clone().sub(bout0).dot(n));
  }
  // l'echelle : le corps ramene a 1,80 m (les GLB du jeu ne sont pas tous en metres)
  let ymin = Infinity, ymax = -Infinity;
  for (const m of repos) { const y = new THREE.Vector3().setFromMatrixPosition(m).y; ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
  const ECHELLE = 1.8 / Math.max(1e-6, (ymax - ymin) * 1.06);
  // la peau de la main, posee
  let pire = 1, pireMm = 0, nEt = 0, nAr = 0, melange = 0, nDoigt = 0;
  for (const node of root.listNodes()) {
    if (node.getSkin() !== skin || !node.getMesh()) continue;
    for (const prim of node.getMesh().listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), I = prim.getIndices();
      if (!pos || !J || !W || !I) continue;
      const n = pos.getCount(), a = [], jj = [], ww = [];
      const r0 = new Float32Array(n * 3), r1 = new Float32Array(n * 3), main = new Uint8Array(n);
      const v = new THREE.Vector3(), t = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        pos.getElement(i, a); J.getElement(i, jj); W.getElement(i, ww);
        let dom = 0; for (let k = 1; k < 4; k++) if (ww[k] > ww[dom]) dom = k;
        const nd = noms[jj[dom]] || '';
        main[i] = /_r$/.test(nd) && (doigtDe(nd) || /^hand_r$/.test(nd)) ? 1 : 0;
        if (doigtDe(nd) && /_r$/.test(nd)) {
          nDoigt++;
          for (let k = 0; k < 4; k++) { const o = doigtDe(noms[jj[k]]); if (ww[k] > 0.05 && o && o !== doigtDe(nd)) { melange++; break; } }
        }
        const s0 = new THREE.Vector3(), s1 = new THREE.Vector3();
        for (let k = 0; k < 4; k++) {
          if (ww[k] <= 0) continue;
          v.set(a[0], a[1], a[2]);
          s0.add(t.copy(v).applyMatrix4(mRepos[jj[k]]).multiplyScalar(ww[k]));
          s1.add(t.copy(v).applyMatrix4(mFerme[jj[k]]).multiplyScalar(ww[k]));
        }
        r0.set([s0.x, s0.y, s0.z], i * 3); r1.set([s1.x, s1.y, s1.z], i * 3);
      }
      const L = (r, x, y) => Math.hypot(r[x * 3] - r[y * 3], r[x * 3 + 1] - r[y * 3 + 1], r[x * 3 + 2] - r[y * 3 + 2]);
      for (let c = 0; c < I.getCount(); c += 3) {
        const tri = [I.getScalar(c), I.getScalar(c + 1), I.getScalar(c + 2)];
        for (let e = 0; e < 3; e++) {
          const x = tri[e], y = tri[(e + 1) % 3];
          if (!main[x] && !main[y]) continue;
          const l0 = L(r0, x, y); if (l0 < 1e-5) continue;
          const k = L(r1, x, y) / l0; nAr++;
          if (k > pire) pire = k;
          const dl = (L(r1, x, y) - l0) * ECHELLE * 1000; if (dl > pireMm) pireMm = dl;
          if (k > 1.5) nEt++;
          if (DETAIL && k > 2) console.log(`  arete x${k.toFixed(2)}  repos ${(l0 * ECHELLE * 1000).toFixed(1)} mm  +${dl.toFixed(1)} mm`);
          if (DETAIL && (L(r1, x, y) - l0) * ECHELLE * 1000 > 12) { const b = q => { J.getElement(q, jj); W.getElement(q, ww); return [0,1,2,3].filter(z => ww[z] > 0.02).map(z => noms[jj[z]] + ':' + ww[z].toFixed(2)).join(' '); }; console.log('   ', k.toFixed(1), '|', b(x), '||', b(y)); }
        }
      }
    }
  }
  console.log(`${f.split('/').slice(-1)[0].padEnd(16)} +${pireMm.toFixed(0)} mm  etire ${pire.toFixed(2)}  aretes>1,5 ${String(nEt).padStart(4)}/${nAr}  travers ${travers.toFixed(0)}°  paume ${paume > 0 ? 'oui' : paume < 0 ? 'NON (dos)' : '?'}  melange ${(100 * melange / Math.max(1, nDoigt)).toFixed(0)} %`);
}
