// LES GESTES DU SAUTEUR, SANS LE CORPS (23/12/2026). La marche de sortie de fosse, le poing leve, la deception et le sable
// qu'on chasse viennent de la bibliotheque animee de la mascotte (public/modeles/mascotte/anime/heros-gestes.glb, 3,7 Mo) —
// que la mise en ligne retire du site public (.github/workflows/deploy.yml). course-3d/gestes.ts ne lit que le squelette
// et les clips : on ne garde qu'eux.
//
//   node tools/assets/gestes-saut.mjs
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { meshopt, prune, resample } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const DE = 'public/modeles/mascotte/anime/heros-gestes.glb', VERS = 'public/modeles/gestes/saut.glb';
const CLIPS = new Set(['demarche', 'numero1', 'frustre', 'depoussiere']);   // (course-3d/gestes-saut.ts)

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(DE), racine = doc.getRoot();
for (const a of racine.listAnimations()) if (!CLIPS.has(a.getName())) {
  for (const x of [...a.listChannels(), ...a.listSamplers()]) x.dispose();
  a.dispose();
}
// (gestes.ts ne lit que les rotations, et la place du bassin)
for (const a of racine.listAnimations()) for (const c of a.listChannels()) {
  if (c.getTargetPath() === 'rotation' || (c.getTargetPath() === 'translation' && c.getTargetNode().getName() === 'pelvis')) continue;
  c.getSampler().dispose(); c.dispose();
}
for (const n of racine.listNodes()) { n.setMesh(null); n.setSkin(null); }
for (const m of racine.listMeshes()) m.dispose();
for (const m of racine.listMaterials()) m.dispose();
for (const t of racine.listTextures()) t.dispose();
await doc.transform(resample(), prune({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.BUFFER], keepLeaves: true }));
for (const e of racine.listExtensionsUsed()) e.dispose();
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(VERS, doc);
console.log(VERS, statSync(VERS).size, 'octets —', racine.listAnimations().map(a => a.getName() + ' (' + a.listChannels().length + ' pistes)').join(', '),
  '—', racine.listNodes().length, 'os');
