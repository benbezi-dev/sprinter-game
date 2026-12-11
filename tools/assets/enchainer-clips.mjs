#!/usr/bin/env node
// PLUSIEURS CLIPS MIS BOUT A BOUT EN UNE SEULE DANSE (l'auteur, 11/12/2026 sur Hit ts : « la premiere doit reproduire
// toute la video »). La video a trois plans (corps entier, gros plan, corps entier) : Meshy « Video vers motion » les
// lit chacun a part, puis ils sont enchaines ici, chaque raccord etant un fondu de --fondu s (les deux mouvements se
// recouvrent et le second prend la main en douceur). Les clips sont lus par nom d'os, donc ils peuvent venir de
// fichiers differents, pourvu que le squelette soit le meme (UE5 Mannequin de Meshy).
//
//   node tools/assets/enchainer-clips.mjs <sortie.glb> --nom Hit_ts [--fondu 0.4] [--jambes 0=2,1=2] a.glb:Clip1 b.glb:Clip2 ...
//
// --jambes i=j : le clip i garde son haut du corps mais prend le bassin et les jambes du clip j (au meme instant). Pour un
// plan ou les jambes sont hors champ ou mal lues (Hit ts : gros plan, et premier plan ou Meshy accroupit la danseuse qui
// est debout), les jambes d'un plan en pied de la meme danse.
//
// La sortie est le premier fichier, ou le clip --nom (remplace s'il existe) est ajoute ; les clips sources y sont retires.
// Echantillonnage commun a 30 i/s. A passer ensuite dans lisser-animation.mjs / danse-au-sol-boucle.mjs --sans-boucle.
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const libres = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [sortie, ...morceaux] = libres;
const JAMBES = new Map((opt('--jambes', '') || '').split(',').filter(Boolean).map((x) => x.split('=').map(Number)));
const JAMBE = /^(pelvis|thigh|calf|foot|ball)/i;
const NOM = opt('--nom', ''), FONDU = Number(opt('--fondu', '0.4')), FPS = 30, dt = 1 / FPS;
if (!sortie || !NOM || morceaux.length < 2) { console.error('usage : enchainer-clips.mjs <sortie.glb> --nom Nom [--fondu 0.4] a.glb:Clip1 b.glb:Clip2 ...'); process.exit(1); }

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const docs = new Map();
const lire = async (f) => { if (!docs.has(f)) docs.set(f, await io.read(f)); return docs.get(f); };

// un clip -> { duree, courbes: Map("os|chemin" -> Float32Array echantillonne a 30 i/s), n (images) }
const normer = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return q.map((x) => x / l); };
async function echantillonner(f, clip) {
  const doc = await lire(f);
  const an = doc.getRoot().listAnimations().find((a) => a.getName() === clip);
  if (!an) throw new Error(`${f} : pas de clip ${clip}`);
  let duree = 0;
  for (const s of an.listSamplers()) { const t = s.getInput().getArray(); duree = Math.max(duree, t[t.length - 1]); }
  const n = Math.round(duree * FPS) + 1, courbes = new Map();
  for (const ch of an.listChannels()) {
    const chemin = ch.getTargetPath(); if (chemin === 'weights') continue;
    const s = ch.getSampler(), t = s.getInput().getArray(), v = s.getOutput().getArray(), k = v.length / t.length;
    const out = new Float32Array(n * k);
    let j = 0;
    for (let i = 0; i < n; i++) {
      const x = i * dt;
      while (j < t.length - 2 && t[j + 1] < x) j++;
      const u = t.length < 2 ? 0 : Math.min(1, Math.max(0, (x - t[j]) / ((t[j + 1] - t[j]) || 1)));
      let a = Array.from(v.subarray(j * k, j * k + k)), b = Array.from(v.subarray(Math.min(t.length - 1, j + 1) * k, Math.min(t.length - 1, j + 1) * k + k));
      if (chemin === 'rotation' && a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0) b = b.map((y) => -y);
      let r = a.map((y, c) => y + (b[c] - y) * u);
      if (chemin === 'rotation') r = normer(r);
      out.set(r, i * k);
    }
    courbes.set(ch.getTargetNode().getName() + '|' + chemin, { k, v: out });
  }
  return { duree, n, courbes };
}

const clips = [];
for (const m of morceaux) { const i = m.lastIndexOf(':'); clips.push(await echantillonner(m.slice(0, i), m.slice(i + 1))); }
const nf = Math.max(1, Math.round(FONDU * FPS));
// debut de chaque clip sur la frise commune : il commence nf images avant la fin du precedent
const debut = []; let total = 0;
clips.forEach((c, i) => { debut.push(i === 0 ? 0 : total - nf); total = debut[i] + c.n; });
const cles = new Set(clips.flatMap((c) => [...c.courbes.keys()]));
const doux = (x) => x * x * (3 - 2 * x);

const doc = await lire(morceaux[0].slice(0, morceaux[0].lastIndexOf(':')));
const R = doc.getRoot(), buf = R.listBuffers()[0];
const parNom = new Map(R.listNodes().map((n) => [n.getName(), n]));
for (const vieux of R.listAnimations().filter((a) => a.getName() === NOM || morceaux.some((m) => m.endsWith(':' + a.getName())))) {
  vieux.listChannels().forEach((c) => c.dispose()); vieux.listSamplers().forEach((s) => s.dispose()); vieux.dispose();
}
const an = doc.createAnimation(NOM);
const temps = doc.createAccessor(NOM + '_t').setType('SCALAR').setBuffer(buf).setArray(Float32Array.from({ length: total }, (_, i) => i * dt));
let canaux = 0;
for (const cle of cles) {
  const [os, chemin] = cle.split('|'), noeud = parNom.get(os); if (!noeud) continue;
  const k = clips.find((c) => c.courbes.has(cle)).courbes.get(cle).k;
  // valeur d'un clip a l'image i (bornee), ou la pose de repos du noeud si le clip n'anime pas cet os
  const repos = chemin === 'rotation' ? noeud.getRotation() : chemin === 'translation' ? noeud.getTranslation() : noeud.getScale();
  const val = (c0, i) => { const ic = clips.indexOf(c0), c = JAMBE.test(os) && JAMBES.has(ic) ? clips[JAMBES.get(ic)] : c0; const cv = c.courbes.get(cle); if (!cv) return Array.from(repos); const ii = Math.min(c.n - 1, Math.max(0, i)); return Array.from(cv.v.subarray(ii * k, ii * k + k)); };
  const out = new Float32Array(total * k);
  for (let g = 0; g < total; g++) {
    // le dernier clip qui a commence ; pendant son fondu d'entree, melange avec le precedent
    let i = clips.length - 1; while (i > 0 && debut[i] > g) i--;
    let r = val(clips[i], g - debut[i]);
    if (i > 0 && g - debut[i] < nf) {
      const p = val(clips[i - 1], g - debut[i - 1]), u = doux((g - debut[i] + 1) / (nf + 1));
      if (chemin === 'rotation' && p[0] * r[0] + p[1] * r[1] + p[2] * r[2] + p[3] * r[3] < 0) r = r.map((y) => -y);
      r = p.map((y, c) => y + (r[c] - y) * u);
      if (chemin === 'rotation') r = normer(r);
    }
    out.set(r, g * k);
  }
  const s = doc.createAnimationSampler().setInput(temps).setInterpolation('LINEAR')
    .setOutput(doc.createAccessor().setType(k === 4 ? 'VEC4' : 'VEC3').setBuffer(buf).setArray(out));
  an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(noeud).setTargetPath(chemin).setSampler(s));
  canaux++;
}
await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepLeaves: true }));
await io.write(sortie, doc);
console.log(JSON.stringify({ clip: NOM, morceaux: morceaux.map((m, i) => ({ m, duree: +clips[i].duree.toFixed(2), debut_s: +(debut[i] * dt).toFixed(2) })), duree: +((total - 1) * dt).toFixed(2), canaux }));
