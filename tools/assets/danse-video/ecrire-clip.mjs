#!/usr/bin/env node
// LE CLIP RECALE SUR LA VIDEO (exporter.py) devient une animation du fichier de danses.
//   node tools/assets/danse-video/ecrire-clip.mjs <danses.glb> <clip.json> <sortie.glb> --nom Hit_ts
// clip.json : { t:[s], rot:{ os:[[x,y,z,w]...] }, pelvis:[[x,y,z]...] }. Remplace le clip du meme nom, ne touche pas aux autres.
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const a = process.argv.slice(2), nom = a[a.indexOf('--nom') + 1], [cible, json, sortie] = a;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(cible), R = doc.getRoot(), buf = R.listBuffers()[0], c = JSON.parse(fs.readFileSync(json, 'utf8'));
const os = new Map(R.listNodes().map((n) => [n.getName(), n]));
for (const v of R.listAnimations().filter((x) => x.getName() === nom)) {
  const acc = new Set(v.listSamplers().flatMap((s) => [s.getInput(), s.getOutput()]));
  v.listChannels().forEach((x) => x.dispose()); v.listSamplers().forEach((x) => x.dispose()); v.dispose();
  for (const x of acc) if (x && x.listParents().every((p) => p === R)) x.dispose();
}
const an = doc.createAnimation(nom), temps = doc.createAccessor().setType('SCALAR').setBuffer(buf).setArray(Float32Array.from(c.t));
const absents = [];
const canal = (n, chemin, type, v) => {
  if (!os.has(n)) { absents.push(n); return; }
  const s = doc.createAnimationSampler().setInput(temps).setInterpolation('LINEAR').setOutput(doc.createAccessor().setType(type).setBuffer(buf).setArray(Float32Array.from(v.flat())));
  an.addSampler(s).addChannel(doc.createAnimationChannel().setTargetNode(os.get(n)).setTargetPath(chemin).setSampler(s));
};
for (const [n, v] of Object.entries(c.rot)) {
  for (let i = 1; i < v.length; i++) if (v[i].reduce((s, x, k) => s + x * v[i - 1][k], 0) < 0) v[i] = v[i].map((x) => -x);
  canal(n, 'rotation', 'VEC4', v);
}
// (le bassin de clip.json : un ecart au repos, en longueurs bassin-cheville — les squelettes de Meshy n'ont pas tous la meme)
const b0 = os.get('pelvis').getWorldTranslation(), f0 = os.get('foot_l').getWorldTranslation(), t0 = os.get('pelvis').getTranslation();
const hanche = Math.hypot(b0[0] - f0[0], b0[1] - f0[1], b0[2] - f0[2]);
canal('pelvis', 'translation', 'VEC3', c.pelvis.map((v) => v.map((x, i) => t0[i] + x * hanche)));
await doc.transform(prune({ keepLeaves: true }));
await io.write(sortie, doc);
console.log(nom, c.t.at(-1).toFixed(2) + ' s', an.listChannels().length + ' canaux', absents.length ? 'absents : ' + absents : '', fs.statSync(sortie).size + ' octets');
