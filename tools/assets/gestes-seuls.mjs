#!/usr/bin/env node
// UN GLB DE GESTES (os + animations, sans peau ni texture) tiré d'un corps animé (Meshy, Tripo) : c'est ce que
// lit course-3d/gestes.ts. Le corps de 30 000 triangles et ses textures 4K ne servent pas à rejouer un clip.
//
//   node tools/assets/gestes-seuls.mjs <corps-anime.glb> <sortie.glb> [--clips A,B] [--renommer Ancien=Nouveau,...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : ''; };
const [entree, sortie] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!entree || !sortie) { console.error('usage : gestes-seuls.mjs <entree.glb> <sortie.glb> [--clips A,B] [--renommer A=B]'); process.exit(1); }
const garder = opt('--clips').split(',').filter(Boolean);
const renommer = new Map(opt('--renommer').split(',').filter(Boolean).map((p) => p.split('=')));

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);
const root = doc.getRoot();

// la peau : on détache maillages et peaux des nœuds, les os restent
for (const n of root.listNodes()) { n.setMesh(null); n.setSkin(null); }
for (const m of root.listMeshes()) m.dispose();
for (const s of root.listSkins()) s.dispose();
for (const a of root.listAnimations()) {
  if (garder.length && !garder.includes(a.getName())) { a.dispose(); continue; }
  if (renommer.has(a.getName())) a.setName(renommer.get(a.getName()));
  // les canaux de morph (weights) n'ont plus de cible
  for (const c of a.listChannels()) if (c.getTargetPath() === 'weights') c.dispose();
}
await doc.transform(prune({ keepLeaves: true }));
const os = root.listNodes().map((n) => n.getName());
if (!os.includes('root') && !os.includes('pelvis')) console.warn('attention : ni root ni pelvis — gestes.ts ne trouvera pas le squelette');
console.log(`${os.length} os · ${root.listAnimations().length} clips : ${root.listAnimations().map((a) => a.getName()).join(', ')}`);
await io.write(sortie, doc);
