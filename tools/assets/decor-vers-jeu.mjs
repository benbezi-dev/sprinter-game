// UN MODELE TRIPO DE DECOR -> UNE PIECE LEGERE POUR LA COURSE 3D
//
//   node tools/assets/decor-vers-jeu.mjs --triangles 12000 --texture 512 entree.glb sortie.glb
//
// Les modeles Tripo sortent a deux millions de triangles et trois textures 4K
// (couleur, normales, metal-rugosite) : 15 a 25 Mo la piece. Une piece de decor,
// vue a dix metres ou a trois cents, n'a besoin que de sa silhouette et de sa
// couleur. Le script :
//   1. ne garde que la texture de couleur (les normales d'un maillage simplifie ne
//      correspondent plus, et le metal-rugosite ne se voit pas a cette distance) ;
//   2. soude puis simplifie le maillage (meshoptimizer) jusqu'a --triangles ;
//   3. reduit la texture a --texture pixels de cote, en WebP ;
//   4. pose la piece debout sur l'origine (pied a y = 0, centree en x et z), a sa
//      taille Tripo (environ un metre) : le jeu la met a l'echelle a son chargement ;
//   5. compresse en EXT_meshopt_compression (le jeu decode deja : chargeur-gltf.ts).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, textureCompress, reorder, getBounds } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { statSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (nom, def) => { const i = args.indexOf(nom); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return +v; };
const TRIANGLES = opt('--triangles', 12000);
const TEXTURE = opt('--texture', 512);
const [entree, sortie] = args;
if (!entree || !sortie) { console.error('usage : decor-vers-jeu.mjs [--triangles n] [--texture px] entree.glb sortie.glb'); process.exit(1); }

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);
const root = doc.getRoot();

const compter = () => {
  let t = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) {
    const i = p.getIndices(); t += (i ? i.getCount() : p.getAttribute('POSITION').getCount()) / 3;
  }
  return Math.round(t);
};
const avant = compter();

// 1. la couleur seule ; un materiau mat, non metallique
for (const m of root.listMaterials()) {
  m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null).setEmissiveTexture(null);
  m.setMetallicFactor(0).setRoughnessFactor(0.85);
}
await doc.transform(prune(), dedup());

// 2. souder puis simplifier jusqu'au nombre de triangles vise
await doc.transform(weld());
const ratio = Math.min(1, TRIANGLES / Math.max(1, compter()));
if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02, lockBorder: false }));

// 3. la texture reduite, en WebP
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEXTURE, TEXTURE], quality: 82 }));

// 4. debout sur l'origine : on deplace la scene entiere (la racine porte la translation)
const scene = root.getDefaultScene() || root.listScenes()[0];
const b = getBounds(scene);
const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, y0 = b.min[1];
for (const n of scene.listChildren()) {
  const t = n.getTranslation();
  n.setTranslation([t[0] - cx, t[1] - y0, t[2] - cz]);
}

// 5. compression meshopt (sans quantification : le jeu ne fusionne pas ces matrices)
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await doc.transform(reorder({ encoder: MeshoptEncoder }), prune());
await io.write(sortie, doc);
const b2 = getBounds(scene);
const dim = b2.max.map((v, k) => (v - b2.min[k]).toFixed(2)).join(' x ');
console.log(`${sortie.split('/').pop()} : ${avant} -> ${compter()} triangles, ${(statSync(sortie).size / 1024).toFixed(0)} Ko, ${dim} (x y z)`);
