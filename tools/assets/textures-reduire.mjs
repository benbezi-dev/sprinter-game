// REDUIRE LES TEXTURES KTX2 D'UN GLB (11/12/2026, l'auteur : « reduis les textures des pros a 1024 px »)
//
//   node tools/assets/textures-reduire.mjs [--max 1024] [--sortie dossier] fichier.glb...
//
// Chaque texture KTX2 plus grande que --max est remplacee par le niveau de mipmap qui fait --max de cote : ce niveau a
// ete calcule par toktx depuis l'image d'origine (tools/assets/textures-ktx2.mjs), on ne repart donc pas d'une image
// agrandie ni d'une deuxieme reduction maison. Il est decode en PNG (`ktx extract --transcode rgba8`) puis reencode
// avec les memes reglages que textures-ktx2.mjs selon ce que porte la texture :
//   couleur -> ETC1S sRGB ; normale -> UASTC + RDO lineaire ; autres donnees -> ETC1S lineaire.
// La geometrie, les os et les animations ne sont pas touches. Sans --sortie, le fichier est reecrit sur place.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { listTextureSlots } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const args = process.argv.slice(2);
const opt = (nom, def) => { const i = args.indexOf('--' + nom); if (i < 0) return def; const v = args[i + 1]; args.splice(i, 2); return v; };
const MAX = Number(opt('max', 1024));
const sortie = opt('sortie', null);
if (!args.length) { console.error('usage : textures-reduire.mjs [--max 1024] [--sortie dossier] fichier.glb...'); process.exit(1); }

const DONNEES = new Set(['normalTexture', 'metallicRoughnessTexture', 'occlusionTexture']);
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });

const tmp = mkdtempSync(join(tmpdir(), 'reduire-'));
try {
  for (const f of args) {
    const doc = await io.read(f);
    const avant = statSync(f).size;
    const notes = [];
    let n = 0;
    for (const tex of doc.getRoot().listTextures()) {
      const taille = tex.getSize();
      if (tex.getMimeType() !== 'image/ktx2' || !taille || Math.max(...taille) <= MAX) continue;
      const niveau = Math.round(Math.log2(Math.max(...taille) / MAX));
      const slots = listTextureSlots(tex);
      const normale = slots.includes('normalTexture'), donnees = slots.some((s) => DONNEES.has(s));
      const src = join(tmp, `s${n}.ktx2`), png = join(tmp, `s${n}.png`), ktx = join(tmp, `r${n}.ktx2`);
      writeFileSync(src, tex.getImage());
      execFileSync('ktx', ['extract', '--level', String(niveau), '--transcode', 'rgba8', src, png], { stdio: ['ignore', 'ignore', 'inherit'] });
      const lin = ['--assign_oetf', 'linear', '--assign_primaries', 'none'];
      const opts = normale
        ? ['--encode', 'uastc', '--uastc_quality', '2', '--uastc_rdo_l', '1', '--zcmp', '19', ...lin]
        : ['--encode', 'etc1s', '--clevel', '4', '--qlevel', '255', ...(donnees ? lin : ['--assign_oetf', 'srgb'])];
      execFileSync('toktx', ['--t2', '--genmipmap', ...opts, ktx, png], { stdio: ['ignore', 'ignore', 'inherit'] });
      tex.setImage(new Uint8Array(readFileSync(ktx)));
      const t2 = tex.getSize();
      notes.push(`${slots.join('+') || '?'} ${taille[0]}->${t2?.[0]}`);
      n++;
    }
    const dest = sortie ? join(sortie, basename(f)) : f;
    if (n) await io.write(dest, doc);
    else if (sortie) writeFileSync(dest, readFileSync(f));
    console.log(`${basename(f)} : ${Math.round(avant / 1024)} -> ${Math.round(statSync(dest).size / 1024)} Ko  [${notes.join(', ') || 'rien a reduire'}]`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
