// PROFIL STATIQUE DES ASSETS (perf mobile, test3d) — lecture seule, ne modifie rien.
//   node scripts/profil-assets.mjs [--json sortie.json] [--top 30] [dossiers...]
// Par defaut : public/ et src/assets/. Pour chaque fichier : taille ; images : dimensions
// et VRAM decodee (w*h*4, +1/3 si mipmappee en 3D) ; audio/video : duree, debit, frequence,
// canaux, PCM decode (duree*frequence*canaux*4 octets, ce que coute decodeAudioData) ;
// GLB : triangles, textures internes (format, dimensions, VRAM).
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const jsonOut = opt('--json', null), top = +opt('--top', 30);
const racines = args.length ? args : ['public', 'src/assets'];

function* fichiers(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) yield* fichiers(p); else yield p;
  }
}
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const IMG = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);
const MEDIA = new Set(['.mp3', '.ogg', '.wav', '.m4a', '.mp4', '.webm', '.aac']);

async function dimsTexture(buf, mime) {
  if (mime === 'image/ktx2') { // en-tete KTX2 : largeur a l'octet 20, hauteur a 24
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    return { w: dv.getUint32(20, true), h: dv.getUint32(24, true), gpuCompresse: true };
  }
  try { const m = await sharp(Buffer.from(buf)).metadata(); return { w: m.width, h: m.height }; } catch { return { w: 0, h: 0 }; }
}

const lignes = [];
for (const r of racines) for (const f of fichiers(r)) {
  const ext = extname(f).toLowerCase(), taille = statSync(f).size, l = { f, taille, ext };
  try {
    if (IMG.has(ext)) {
      const m = await sharp(f).metadata();
      l.w = m.width; l.h = m.height; l.alpha = m.hasAlpha; l.vram = m.width * m.height * 4;
    } else if (MEDIA.has(ext)) {
      const j = JSON.parse(execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', f]).toString());
      const a = j.streams.find(s => s.codec_type === 'audio'), v = j.streams.find(s => s.codec_type === 'video');
      l.duree = +j.format.duration; l.debit = Math.round(+j.format.bit_rate / 1000);
      if (a) { l.hz = +a.sample_rate; l.canaux = a.channels; l.pcm = Math.round(l.duree * l.hz * l.canaux * 4); }
      if (v) { l.w = v.width; l.h = v.height; l.fps = v.r_frame_rate; l.codec = v.codec_name; l.profil = v.profile; }
    } else if (ext === '.glb') {
      const doc = await io.read(f);
      let tris = 0;
      for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
        const idx = p.getIndices(), pos = p.getAttribute('POSITION');
        if (p.getMode() === 4) tris += (idx ? idx.getCount() : pos ? pos.getCount() : 0) / 3;
      }
      l.tris = Math.round(tris);
      l.textures = [];
      l.vram = 0;
      for (const t of doc.getRoot().listTextures()) {
        const im = t.getImage(); if (!im) continue;
        const d = await dimsTexture(im, t.getMimeType());
        const v = d.gpuCompresse ? d.w * d.h : Math.round(d.w * d.h * 4 * 4 / 3);   // KTX2/Basis -> ~1 o/px (ETC2/ASTC), sinon RGBA8 + mips
        l.textures.push({ mime: t.getMimeType(), w: d.w, h: d.h, vram: v });
        l.vram += v;
      }
      l.exts = doc.getRoot().listExtensionsUsed().map(e => e.extensionName).join(',');
    }
  } catch (e) { l.erreur = String(e.message || e).slice(0, 80); }
  lignes.push(l);
}
const Mo = n => (n / 1048576).toFixed(2);
lignes.sort((a, b) => b.taille - a.taille);
console.log(`# Top ${top} fichiers (${racines.join(', ')})`);
for (const l of lignes.slice(0, top)) {
  let d = '';
  if (l.tris != null) d = `${l.tris} tris, ${l.textures.length} tex (${l.textures.map(t => `${t.w}x${t.h} ${t.mime.split('/')[1]}`).join(' ')}), VRAM tex ${Mo(l.vram)} Mo [${l.exts}]`;
  else if (l.duree != null) d = `${l.duree.toFixed(1)} s, ${l.debit} kb/s` + (l.w ? `, ${l.w}x${l.h} ${l.codec}/${l.profil} ${l.fps}` : '') + (l.hz ? `, ${l.hz} Hz ${l.canaux} can., PCM ${Mo(l.pcm)} Mo` : '');
  else if (l.w) d = `${l.w}x${l.h}${l.alpha ? ' alpha' : ''}, VRAM ${Mo(l.vram)} Mo`;
  console.log(`${Mo(l.taille).padStart(8)} Mo  ${l.f}  ${d}${l.erreur ? ' ERREUR ' + l.erreur : ''}`);
}
const dossiers = new Map();
for (const l of lignes) { const p = l.f.split('/').slice(0, 3).join('/'); dossiers.set(p, (dossiers.get(p) || 0) + l.taille); }
console.log(`\n# Top ${top} dossiers`);
for (const [p, s] of [...dossiers].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${Mo(s).padStart(8)} Mo  ${p}`);
const tot = lignes.reduce((s, l) => s + l.taille, 0);
console.log(`\nTotal : ${lignes.length} fichiers, ${Mo(tot)} Mo`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(lignes, null, 1));
