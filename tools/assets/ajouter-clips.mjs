#!/usr/bin/env node
// AJOUTER DES CLIPS A UN GLB DE GESTES SANS TOUCHER AUX AUTRES (11/12/2026, deuxieme serie de danses).
// Refaire public/modeles/danses/meshy-danses.glb depuis l'export Meshy perdrait les retouches faites clip par clip
// (Barbie posee au sol et bouclee, danse-au-sol-boucle.mjs). On copie donc seulement les nouveaux clips : chaque
// canal vise l'os du meme nom dans le fichier cible (squelette UE5 des deux cotes).
//
//   node tools/assets/ajouter-clips.mjs <cible.glb> <source.glb> <sortie.glb> --clips A,B [--renommer A=X,B=Y]
//
// Un clip du meme nom deja present dans la cible est remplace.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : ''; };
const [cible, source, sortie] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const clips = opt('--clips').split(',').filter(Boolean);
const renommer = new Map(opt('--renommer').split(',').filter(Boolean).map((p) => p.split('=')));
if (!cible || !source || !sortie || !clips.length) {
  console.error('usage : ajouter-clips.mjs <cible.glb> <source.glb> <sortie.glb> --clips A,B [--renommer A=X]');
  process.exit(1);
}

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(cible);
const src = await io.read(source);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];
const osCible = new Map(root.listNodes().map((n) => [n.getName(), n]));

for (const nom of clips) {
  const a = src.getRoot().listAnimations().find((x) => x.getName() === nom);
  if (!a) { console.error('clip absent de la source : ' + nom); process.exit(1); }
  const final = renommer.get(nom) || nom;
  // (le clip remplace part avec ses courbes : prune les garde sinon, keepLeaves oblige)
  for (const vieux of root.listAnimations().filter((x) => x.getName() === final)) {
    const acc = new Set(vieux.listSamplers().flatMap((s) => [s.getInput(), s.getOutput()]));
    vieux.listChannels().forEach((c) => c.dispose()); vieux.listSamplers().forEach((s) => s.dispose()); vieux.dispose();
    for (const a of acc) if (a && a.listParents().every((p) => p === root)) a.dispose();
  }
  const anim = doc.createAnimation(final);
  let canaux = 0, manquants = new Set();
  for (const c of a.listChannels()) {
    const os = osCible.get(c.getTargetNode()?.getName());
    if (!os) { manquants.add(c.getTargetNode()?.getName()); continue; }
    const s = c.getSampler();
    const copie = (acc) => doc.createAccessor().setType(acc.getType()).setArray(acc.getArray().slice()).setBuffer(buffer);
    const sampler = doc.createAnimationSampler()
      .setInput(copie(s.getInput())).setOutput(copie(s.getOutput())).setInterpolation(s.getInterpolation());
    anim.addSampler(sampler).addChannel(doc.createAnimationChannel()
      .setTargetNode(os).setTargetPath(c.getTargetPath()).setSampler(sampler));
    canaux++;
  }
  console.log(final + ' : ' + canaux + ' canaux' + (manquants.size ? ' ; os absents de la cible : ' + [...manquants].join(', ') : ''));
}
await doc.transform(prune({ keepLeaves: true }));
await io.write(sortie, doc);
console.log('ecrit : ' + sortie + ' (' + root.listAnimations().map((x) => x.getName()).join(', ') + ')');
