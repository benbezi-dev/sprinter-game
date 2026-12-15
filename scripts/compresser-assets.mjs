// COMPRESSION SANS PERTE DES ASSETS (etape 3 de la fluidite, 15/12/2026) — reproductible, idempotente, reversible.
//
//   node scripts/compresser-assets.mjs --rapport     ce qui serait gagne, fichier par fichier : n'ecrit rien
//   node scripts/compresser-assets.mjs               compresse ; l'original part d'abord dans assets-originaux/
//   node scripts/compresser-assets.mjs --restaurer   remet chaque original a sa place
//
// SANS PERTE, ET VERIFIE FICHIER PAR FICHIER. Un fichier n'est remplace que si sa nouvelle version rend exactement
// les memes donnees que l'ancienne, et s'il y gagne au moins 3 % ; sinon il reste tel quel. Rien n'est redimensionne,
// rien n'est requantifie, aucun format avec perte n'est reencode (WebP, JPEG, KTX2, MP4, MP3 restent intacts).
//
//   - PNG : la meme image, recompressee (zlib 9, filtres adaptatifs). Controle : memes dimensions, meme profondeur,
//     meme type de couleur, et chaque octet de pixel identique au decodage. Les morceaux qui disent comment lire les
//     couleurs (gAMA, cHRM, sRGB, iCCP...) et tous les autres morceaux annexes de l'original sont recopies tels quels.
//   - GLB : les octets de chaque vue de donnees (sommets, indices, animations, os) compresses en
//     EXT_meshopt_compression, que le jeu decode deja (chargeur-gltf.ts, setMeshoptDecoder), SANS quantification ni
//     filtre. Le fichier n'est PAS reecrit : son JSON reste celui d'origine (noeuds, matrices, materiaux, peaux,
//     animations, entrelacement des sommets), seules les vues de donnees recoivent l'extension. Les indices gardent
//     leur ordre exact (mode INDICES — le mode TRIANGLES de meshopt tourne les triangles sur eux-memes, et
//     entrejambe.ts / fourche.ts retravaillent la geometrie au chargement). Les images (KTX2, deja compressees)
//     restent telles quelles. Controle : chaque vue redecodee est identique octet pour octet a l'originale, et le
//     JSON est le meme hors de la description des tampons. Un GLB deja compresse (meshopt, Draco) est laisse tel quel.
//     Seule retouche du JSON : une vue sans pas qui porte plusieurs accesseurs a la file (les pistes des danses) est
//     decoupee en une vue par accesseur, pour que chacune soit compressee au pas de ses elements ; l'accesseur change
//     alors de vue (bufferView, byteOffset), ses octets non — le controle compare chaque accesseur octet pour octet.
//     (Verifie aussi hors du script, le 15/12 : charges par three.js — le chargeur du jeu, en canal test —, les 8 GLB
//     donnent les memes noeuds, sommets, indices, os, pistes et textures, et le meme rendu WebGL au pixel pres.)
//
// A COTE DE scripts/optimize-assets.mjs (les .ktx2 de la salle) : ce script-ci ne cree rien, il recompresse sans perte.
//
// LES ORIGINAUX : assets-originaux/<chemin>, hors de public/ — donc hors de tout build (web, test3d, appli native).
// assets-originaux/manifeste.json garde, pour chaque fichier, sa taille et son empreinte avant et apres. --restaurer
// ne remet un original que si le fichier en place est toujours celui que ce script a ecrit (un fichier retouche
// depuis est signale, pas ecrase). Git garde aussi chaque original dans l'historique.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import sharp from 'sharp';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const RACINE = new URL('..', import.meta.url).pathname;
const RACINES = ['public', 'src/assets'];
const ORIGINAUX = join(RACINE, 'assets-originaux');
const MANIFESTE = join(ORIGINAUX, 'manifeste.json');
const GAIN_MIN = 0.03;
const rapportSeul = process.argv.includes('--rapport'), restaurer = process.argv.includes('--restaurer');
const Mo = (n) => (n / 1048576).toFixed(2) + ' Mo';
const empreinte = (b) => createHash('sha256').update(b).digest('hex');

// ------------------------------------------------------------------------------------------------------------- PNG
const SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function morceaux(b) {
  if (!b.subarray(0, 8).equals(SIGNATURE)) throw new Error('pas un PNG');
  const out = [];
  for (let o = 8; o < b.length;) {
    const n = b.readUInt32BE(o), type = b.toString('latin1', o + 4, o + 8);
    out.push({ type, octets: b.subarray(o, o + 12 + n), donnees: b.subarray(o + 8, o + 8 + n) });
    o += 12 + n;
    if (type === 'IEND') break;
  }
  return out;
}
async function pixels(b) {
  const m = await sharp(b, { limitInputPixels: false }).metadata();
  const { data, info } = await sharp(b, { limitInputPixels: false }).raw({ depth: m.depth === 'ushort' ? 'ushort' : 'uchar' })
    .toBuffer({ resolveWithObject: true });
  return { data, l: info.width, h: info.height, c: info.channels, prof: m.depth };
}
async function compresserPNG(orig) {
  const mo = morceaux(orig), ihdr = mo[0].donnees;
  if (mo[0].type !== 'IHDR') return { refus: 'en-tete illisible' };
  if (ihdr[9] === 3) return { refus: 'image a palette' };
  const neuf = await sharp(orig, { limitInputPixels: false })
    .png({ compressionLevel: 9, adaptiveFiltering: true, palette: false, effort: 10 }).toBuffer();
  const mn = morceaux(neuf), ihdrN = mn[0].donnees;
  // memes dimensions, meme profondeur, meme type de couleur (l'entrelacement peut changer : il ne touche pas aux pixels)
  if (!ihdr.subarray(0, 10).equals(ihdrN.subarray(0, 10))) return { refus: 'en-tete different apres recompression' };
  // l'image reconstruite : l'en-tete neuf, les morceaux annexes de l'original a leur place, les donnees neuves
  const premierIDAT = mo.findIndex((m) => m.type === 'IDAT');
  const annexe = (m) => !['IHDR', 'IDAT', 'IEND'].includes(m.type);
  const avant = mo.slice(1, premierIDAT).filter(annexe), apres = mo.slice(premierIDAT).filter(annexe);
  const final = Buffer.concat([SIGNATURE, mn[0].octets, ...avant.map((m) => m.octets),
    ...mn.filter((m) => m.type === 'IDAT').map((m) => m.octets), ...apres.map((m) => m.octets), mo[mo.length - 1].octets]);
  const a = await pixels(orig), b = await pixels(final);
  if (a.l !== b.l || a.h !== b.h || a.c !== b.c || a.prof !== b.prof || !a.data.equals(b.data)) return { refus: 'pixels differents' };
  return { final, controle: `${a.l}x${a.h}, ${a.c} canaux, pixels identiques, ${avant.length + apres.length} morceaux annexes recopies` };
}

// ------------------------------------------------------------------------------------------------------------- GLB
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
function lireGLB(b) {
  if (b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2) throw new Error('pas un GLB 2.0');
  const lj = b.readUInt32LE(12), json = JSON.parse(b.toString('utf8', 20, 20 + lj));
  const ob = 20 + lj, bin = ob + 8 <= b.length && b.readUInt32LE(ob + 4) === 0x004e4942 ? b.subarray(ob + 8, ob + 8 + b.readUInt32LE(ob)) : null;
  return { json, bin };
}
function ecrireGLB(json, bin) {
  let j = Buffer.from(JSON.stringify(json), 'utf8');
  j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 0x20)]);
  const bp = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
  const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + j.length + 8 + bp.length, 8);
  const cj = Buffer.alloc(8); cj.writeUInt32LE(j.length, 0); cj.writeUInt32LE(0x4e4f534a, 4);
  const cb = Buffer.alloc(8); cb.writeUInt32LE(bp.length, 0); cb.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([h, cj, j, cb, bp]);
}
const TAILLE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPOSANTES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
/** Comment compresser une vue : [mode, pas] ou null (laissee telle quelle). */
function modeDe(json, iv, bv) {
  if ((json.images || []).some((im) => im.bufferView === iv)) return null;
  const acc = (json.accessors || []).filter((a) => a.bufferView === iv);
  if (!acc.length || acc.some((a) => a.sparse)) return null;
  const n = bv.byteLength;
  const indices = new Set((json.meshes || []).flatMap((m) => m.primitives.map((p) => p.indices)).filter((x) => x != null));
  if (acc.every((a, i) => indices.has(json.accessors.indexOf(a)))) {
    const t = TAILLE[acc[0].componentType];
    if (acc.some((a) => TAILLE[a.componentType] !== t) || (t !== 2 && t !== 4) || n % t) return null;
    return ['INDICES', t];
  }
  if (bv.byteStride) return bv.byteStride % 4 === 0 && bv.byteStride <= 256 && n % bv.byteStride === 0 ? ['ATTRIBUTES', bv.byteStride] : null;
  // une vue sans pas (animations, os) : le pas de son unique accesseur s'il tombe juste, sinon 4 octets
  const el = acc.length === 1 ? TAILLE[acc[0].componentType] * COMPOSANTES[acc[0].type] : 0;
  if (el && el % 4 === 0 && el <= 256 && n % el === 0 && !((acc[0].byteOffset || 0) % el)) return ['ATTRIBUTES', el];
  return n % 4 === 0 ? ['ATTRIBUTES', 4] : null;
}
/** Decoupe, dans `j`, chaque vue sans pas qui porte plusieurs accesseurs (hors indices) en une vue par accesseur. */
function eclater(j, bin) {
  const indices = new Set((j.meshes || []).flatMap((m) => m.primitives.map((p) => p.indices)).filter((x) => x != null));
  const eclatees = new Set(), nv = j.bufferViews.length;
  for (let iv = 0; iv < nv; iv++) {
    const bv = j.bufferViews[iv];
    if (bv.byteStride || (j.images || []).some((im) => im.bufferView === iv)) continue;
    const acc = (j.accessors || []).map((a, ia) => [a, ia]).filter(([a]) => a.bufferView === iv);
    if (acc.length < 2 || acc.some(([a]) => a.sparse) || acc.every(([, ia]) => indices.has(ia))) continue;
    acc.sort((x, y) => (x[0].byteOffset || 0) - (y[0].byteOffset || 0));
    const fin = (a) => (a.byteOffset || 0) + a.count * TAILLE[a.componentType] * COMPOSANTES[a.type];
    if (acc.some(([a], k) => !TAILLE[a.componentType] || !COMPOSANTES[a.type] || (k && fin(acc[k - 1][0]) > (a.byteOffset || 0))) || fin(acc[acc.length - 1][0]) > bv.byteLength) continue;
    // decoupee seulement si c'est plus petit : chaque vue de plus coute ~200 octets de JSON
    const taille = (o, n, pas) => { const brut = bin.subarray(o, o + n); return pas && n % pas === 0 ? Math.min(n, MeshoptEncoder.encodeGltfBuffer(new Uint8Array(brut), n / pas, pas, 'ATTRIBUTES').length) : n; };
    const base = bv.byteOffset || 0;
    const entiere = taille(base, bv.byteLength, bv.byteLength % 4 ? 0 : 4);
    const morcelee = acc.reduce((t, [a]) => { const el = TAILLE[a.componentType] * COMPOSANTES[a.type]; return t + 200 + taille(base + (a.byteOffset || 0), a.count * el, el % 4 === 0 && el <= 256 ? el : (a.count * el) % 4 ? 0 : 4); }, -200);
    if (morcelee >= entiere) continue;
    const { name: _n, byteOffset: _o, byteLength: _l, ...gabarit } = bv;
    acc.forEach(([a], k) => {
      const deb = base + (a.byteOffset || 0), L = fin(a) - (a.byteOffset || 0);
      if (k === 0) { bv.byteOffset = deb; bv.byteLength = L; }
      else { j.bufferViews.push({ ...gabarit, byteOffset: deb, byteLength: L }); a.bufferView = j.bufferViews.length - 1; }
      delete a.byteOffset;
    });
    eclatees.add(iv);
  }
  return eclatees;
}
async function compresserGLB(orig) {
  const { json, bin } = lireGLB(orig);
  const ext = json.extensionsUsed || [];
  if (ext.includes('EXT_meshopt_compression') || ext.includes('KHR_draco_mesh_compression')) return { refus: 'deja compresse' };
  if (!bin || (json.buffers || []).length !== 1 || json.buffers[0].uri !== undefined) return { refus: 'tampons hors du GLB' };
  const neuf = structuredClone(json);
  const eclatees = eclater(neuf, bin);
  const repli = neuf.buffers.length;   // le tampon de repli : jamais lu (l'extension est requise), il garde la disposition d'origine
  neuf.buffers.push({ byteLength: json.buffers[0].byteLength, extensions: { EXT_meshopt_compression: { fallback: true } } });
  const parts = []; let o = 0, nComp = 0;
  const poser = (octets) => { const pad = (8 - (o % 8)) % 8; if (pad) { parts.push(Buffer.alloc(pad)); o += pad; } const deb = o; parts.push(octets); o += octets.length; return deb; };
  const vues = neuf.bufferViews.map((bv, iv) => [bv, iv]).sort((a, b) => (a[0].byteOffset || 0) - (b[0].byteOffset || 0));
  for (const [bv, iv] of vues) {
    const brut = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const m = modeDe(neuf, iv, bv);
    let comp = null;
    if (m) {
      comp = Buffer.from(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(brut), bv.byteLength / m[1], m[1], m[0]));
      // le controle, vue par vue : redecodee, elle rend exactement les octets d'origine
      const dec = new Uint8Array(bv.byteLength);
      MeshoptDecoder.decodeGltfBuffer(dec, bv.byteLength / m[1], m[1], new Uint8Array(comp), m[0]);
      if (!Buffer.from(dec).equals(brut)) throw new Error(`vue ${iv} : decodage different`);
      if (comp.length >= brut.length) comp = null;
    }
    if (comp) {
      const deb = poser(comp);
      bv.extensions = { ...(bv.extensions || {}), EXT_meshopt_compression: { buffer: 0, byteOffset: deb, byteLength: comp.length, byteStride: m[1], count: bv.byteLength / m[1], mode: m[0] } };
      bv.buffer = repli;   // (byteOffset et byteLength d'origine, dans le tampon de repli)
      nComp++;
    } else {
      bv.byteOffset = poser(brut);
    }
  }
  if (!nComp) return { refus: 'rien a compresser' };
  neuf.buffers[0].byteLength = o;
  neuf.extensionsUsed = [...ext, 'EXT_meshopt_compression'];
  neuf.extensionsRequired = [...(json.extensionsRequired || []), 'EXT_meshopt_compression'];
  const final = ecrireGLB(neuf, Buffer.concat(parts));
  // le controle du fichier entier, relu : le JSON est celui d'origine hors des tampons (et, pour une vue decoupee, de la
  // vue de ses accesseurs), chaque accesseur et chaque image rend ses octets d'origine, chaque vue non decoupee aussi
  const relu = lireGLB(final);
  const sansTampons = (j) => { const c = structuredClone(j); delete c.buffers; delete c.bufferViews; delete c.extensionsUsed; delete c.extensionsRequired; for (const a of c.accessors || []) { delete a.bufferView; delete a.byteOffset; } return JSON.stringify(c); };
  if (sansTampons(relu.json) !== sansTampons(json)) throw new Error('JSON different');
  const vueDe = (j, b, iv) => {
    const bv = j.bufferViews[iv], e = bv.extensions?.EXT_meshopt_compression;
    if (!e) return b.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const dec = new Uint8Array(e.count * e.byteStride); MeshoptDecoder.decodeGltfBuffer(dec, e.count, e.byteStride, b.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode); return Buffer.from(dec);
  };
  const cacheA = new Map(), cacheB = new Map();
  const vue = (c, j, b, iv) => { if (!c.has(iv)) c.set(iv, vueDe(j, b, iv)); return c.get(iv); };
  for (const [ia, a] of (json.accessors || []).entries()) {
    if (a.bufferView == null) continue;
    const r = relu.json.accessors[ia], el = TAILLE[a.componentType] * COMPOSANTES[a.type];
    const pasA = json.bufferViews[a.bufferView].byteStride || el, pasB = relu.json.bufferViews[r.bufferView].byteStride || el;
    if (pasA !== pasB) throw new Error(`accesseur ${ia} : pas different`);
    const L = (a.count - 1) * pasA + el;
    const x = vue(cacheA, json, bin, a.bufferView).subarray(a.byteOffset || 0, (a.byteOffset || 0) + L);
    const y = vue(cacheB, relu.json, relu.bin, r.bufferView).subarray(r.byteOffset || 0, (r.byteOffset || 0) + L);
    if (x.length !== L || !x.equals(y)) throw new Error(`accesseur ${ia} : octets differents a la relecture`);
  }
  for (const [iv, ob] of json.bufferViews.entries()) {
    const bv = relu.json.bufferViews[iv];
    const { extensions: _a, buffer: _b, byteOffset: _c, ...resteA } = bv, { extensions: _d, buffer: _e, byteOffset: _f, ...resteB } = ob;
    if (eclatees.has(iv)) { if (resteA.target !== resteB.target) throw new Error(`vue ${iv} : cible differente`); continue; }
    if (JSON.stringify(resteA) !== JSON.stringify(resteB)) throw new Error(`vue ${iv} : description differente`);
    if (!vue(cacheA, json, bin, iv).equals(vue(cacheB, relu.json, relu.bin, iv))) throw new Error(`vue ${iv} : octets differents a la relecture`);
  }
  return { final, controle: `${nComp}/${neuf.bufferViews.length} vues compressees${eclatees.size ? ` (${eclatees.size} vue(s) decoupee(s) en ${neuf.bufferViews.length - json.bufferViews.length + eclatees.size})` : ''}, chaque accesseur identique octet pour octet, JSON d'origine` + (eclatees.size ? ' hors vue des accesseurs decoupes' : '') };
}

// ------------------------------------------------------------------------------------------------------- la tournee
const manifeste = existsSync(MANIFESTE) ? JSON.parse(readFileSync(MANIFESTE, 'utf8')) : { fichiers: {} };

if (restaurer) {
  let n = 0;
  for (const [chemin, e] of Object.entries(manifeste.fichiers)) {
    const ici = join(RACINE, chemin), garde = join(ORIGINAUX, chemin);
    if (!existsSync(garde)) { console.log(`ABSENT    ${chemin} (pas d'original garde)`); continue; }
    if (existsSync(ici) && empreinte(readFileSync(ici)) !== e.apres.sha256) { console.log(`RETOUCHE  ${chemin} : modifie depuis la compression, laisse tel quel`); continue; }
    copyFileSync(garde, ici); n++;
    console.log(`RESTAURE  ${chemin}`);
  }
  console.log(`${n} original(aux) remis en place.`);
  process.exit(0);
}

const fichiers = [];
const parcourir = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) parcourir(p); else if (/\.(png|glb)$/i.test(f)) fichiers.push(p); } };
for (const r of RACINES) if (existsSync(join(RACINE, r))) parcourir(join(RACINE, r));

let avantTot = 0, apresTot = 0, nFaits = 0;
for (const p of fichiers.sort()) {
  const chemin = relative(RACINE, p);
  const orig = readFileSync(p);
  let r;
  try { r = /\.png$/i.test(p) ? await compresserPNG(orig) : await compresserGLB(orig); }
  catch (e) { r = { refus: 'erreur : ' + e.message }; }
  if (r.refus) continue;
  const gain = 1 - r.final.length / orig.length;
  if (gain < GAIN_MIN) continue;
  avantTot += orig.length; apresTot += r.final.length; nFaits++;
  console.log(`${Mo(orig.length).padStart(10)} -> ${Mo(r.final.length).padStart(10)}  (-${(gain * 100).toFixed(0)} %)  ${chemin}  [${r.controle}]`);
  if (rapportSeul) continue;
  const garde = join(ORIGINAUX, chemin);
  mkdirSync(dirname(garde), { recursive: true });
  if (!existsSync(garde)) copyFileSync(p, garde);
  writeFileSync(p, r.final);
  manifeste.fichiers[chemin] = {
    avant: { octets: orig.length, sha256: empreinte(orig) },
    apres: { octets: r.final.length, sha256: empreinte(r.final) },
    controle: r.controle,
  };
}
console.log(`\n${nFaits} fichier(s) : ${Mo(avantTot)} -> ${Mo(apresTot)} (-${Mo(avantTot - apresTot)})${rapportSeul ? ' — rapport seul, rien n\'est ecrit' : ''}`);
if (!rapportSeul && nFaits) {
  mkdirSync(ORIGINAUX, { recursive: true });
  writeFileSync(MANIFESTE, JSON.stringify(manifeste, null, 1) + '\n');
}
