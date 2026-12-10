// LE GLB DU JEU REMIS EN CLAIR, POUR BLENDER ET MIXAMO
//
//   node tools/mixamo/decompresser.mjs <entree.glb> <sortie.glb>
//
// Les modeles du jeu sont compresses (EXT_meshopt_compression, textures KTX2/Basis) : Blender ne
// lit ni l'un ni l'autre, Mixamo non plus. Ce script decode la geometrie (meshopt) et transcode
// chaque texture KTX2 en PNG (outil officiel Khronos, tools/assets/ktx.sh), puis ecrit un GLB
// sans extension de compression. Il sert d'entree a tools/mixamo/preparer.py.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [src, sortie] = process.argv.slice(2);
if (!src || !sortie) { console.error('usage : decompresser.mjs <entree.glb> <sortie.glb>'); process.exit(1); }
const KTX = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'ktx.sh');

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(src);

const tmp = mkdtempSync(join(tmpdir(), 'ktx-'));
try {
  doc.getRoot().listTextures().forEach((t, i) => {
    if (t.getMimeType() !== 'image/ktx2') return;
    const k = join(tmp, `t${i}.ktx2`), dossier = join(tmp, `t${i}`);
    writeFileSync(k, t.getImage());
    execFileSync('bash', [KTX, 'ktx', 'extract', '--transcode', 'rgba8', '--level', '0', k, dossier + '.png'], { stdio: 'inherit' });
    // selon la version, ktx ecrit le PNG tel quel ou dans un dossier
    let png = dossier + '.png';
    try { readdirSync(png); png = join(png, readdirSync(png).find((f) => f.endsWith('.png'))); } catch { /* fichier simple */ }
    t.setImage(new Uint8Array(readFileSync(png))).setMimeType('image/png');
  });
} finally { rmSync(tmp, { recursive: true, force: true }); }

for (const nom of ['EXT_meshopt_compression', 'KHR_texture_basisu']) {
  doc.getRoot().listExtensionsUsed().find((e) => e.extensionName === nom)?.dispose();
}
await io.write(sortie, doc);
console.log('ecrit', sortie);
