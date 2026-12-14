// PIPELINE D'ASSETS DU CANAL TEST3D (perf mobile, 14/12/2026) — reproductible, idempotent.
//
//   node scripts/optimize-assets.mjs            genere les variantes manquantes + rapport
//   node scripts/optimize-assets.mjs --forcer   les regenere toutes
//   node scripts/optimize-assets.mjs --rapport  rapport seul, n'ecrit rien
//
// CE QUE LE SCRIPT ECRIT — et seulement ca. Aucun fichier existant n'est modifie ni redimensionne : les
// originaux restent ce que lisent les telephones ordinaires, les ordinateurs et le jeu 2D. Le script ajoute,
// a cote, les versions que lit un telephone a petite memoire (course-3d/memoire-appareil.ts) :
//   - modeles/stades/public{,-plage}-cartes-demi.webp : l'atlas de la foule en 1920 x 640, reduit AU PLUS
//     PROCHE et en WebP SANS PERTE. Ses pixels sont des CODES (canal rouge : la passe — peau, maillot... — par
//     pas de 32 ; vert : la lumiere ; alpha : la silhouette), lus au plus proche par le shader (public.ts) :
//     une moyenne inventerait des codes qui n'existent pas, une compression avec perte les decalerait.
//     Le shader travaille en coordonnees normalisees : rien a recalculer.
//   - modeles/salle/lumiere-{coque,sol}{,-nuit}-1024.jpg : la lumiere cuite de la salle en 1024 px de large
//     (Lanczos), proportions gardees. Une carte de lumiere est basse frequence : 6 cm par pixel au lieu de 3 sur
//     une salle de 60 m. Dimensions et teinte moyenne inscrites dans texture-stable.ts (FICHIERS).
//
// L'ANALYSE AVANT TOUT REDIMENSIONNEMENT (--rapport) : le script lit src/ et range chaque image selon son usage —
// planche decoupee par coordonnees en dur (drawImage a 9 arguments), atlas lu par un shader, carte de lumiere,
// texture de piste... Une planche decoupee par coordonnees n'est JAMAIS redimensionnee ici : ses decoupes sont
// en pixels dans le code.
import sharp from 'sharp';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const RACINE = new URL('..', import.meta.url).pathname;
const PUB = join(RACINE, 'public');
const forcer = process.argv.includes('--forcer'), rapportSeul = process.argv.includes('--rapport');
const Mo = n => (n / 1048576).toFixed(2) + ' Mo';

// ---------------------------------------------------------------- variantes petite memoire
const VARIANTES = [
  { src: 'modeles/stades/public-cartes.png', dst: 'modeles/stades/public-cartes-demi.webp', echelle: 0.5, mode: 'codes' },
  { src: 'modeles/stades/public-plage-cartes.png', dst: 'modeles/stades/public-plage-cartes-demi.webp', echelle: 0.5, mode: 'codes' },
  { src: 'modeles/salle/lumiere-coque.jpg', dst: 'modeles/salle/lumiere-coque-1024.jpg', largeur: 1024, mode: 'lumiere' },
  { src: 'modeles/salle/lumiere-sol.jpg', dst: 'modeles/salle/lumiere-sol-1024.jpg', largeur: 1024, mode: 'lumiere' },
  { src: 'modeles/salle/lumiere-coque-nuit.jpg', dst: 'modeles/salle/lumiere-coque-nuit-1024.jpg', largeur: 1024, mode: 'lumiere' },
  { src: 'modeles/salle/lumiere-sol-nuit.jpg', dst: 'modeles/salle/lumiere-sol-nuit-1024.jpg', largeur: 1024, mode: 'lumiere' },
];

async function variante(v) {
  const src = join(PUB, v.src), dst = join(PUB, v.dst);
  const m = await sharp(src).metadata();
  const w = v.largeur || Math.round(m.width * v.echelle), h = Math.round(m.height * w / m.width);
  if (!forcer && existsSync(dst)) {
    const d = await sharp(dst).metadata();
    if (d.width === w && d.height === h) return { ...v, w, h, m, fait: false };
  }
  if (rapportSeul) return { ...v, w, h, m, fait: false, manque: !existsSync(dst) };
  if (v.mode === 'codes') {
    // au plus proche, sans perte, pixels transparents gardes tels quels (exact)
    await sharp(src).resize(w, h, { kernel: 'nearest' }).webp({ lossless: true, exact: true, effort: 6 }).toFile(dst);
    // controle : chaque pixel de la variante existe tel quel dans l'original (codes intacts)
    const a = await sharp(src).raw().toBuffer({ resolveWithObject: true });
    const b = await sharp(dst).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const sx = a.info.width / w, sy = a.info.height / h;
    let ecarts = 0;
    for (let y = 0; y < h; y += 7) for (let x = 0; x < w; x += 7) {
      const ia = (Math.floor((y + 0.5) * sy) * a.info.width + Math.floor((x + 0.5) * sx)) * 4, ib = (y * w + x) * 4;
      if (a.data[ia + 3] < 128 && b.data[ib + 3] < 128) continue;
      if (Math.abs(a.data[ia] - b.data[ib]) > 0 || Math.abs(a.data[ia + 3] - b.data[ib + 3]) > 0) ecarts++;
    }
    if (ecarts) console.warn(`  ATTENTION ${v.dst} : ${ecarts} pixels echantillonnes ne sont pas des codes de l'original`);
  } else {
    await sharp(src).resize(w, h, { kernel: 'lanczos3' }).jpeg({ quality: 90, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(dst);
  }
  return { ...v, w, h, m, fait: true };
}

// --------------------------------------------------------------- analyse semantique (src/)
function* fichiers(d, ext) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) { if (e.name !== 'node_modules') yield* fichiers(p, ext); } else if (ext.test(e.name)) yield p;
  }
}
function analyse() {
  const usages = new Map();   // nom d'image -> Set(usages)
  const note = (nom, u) => { if (!usages.has(nom)) usages.set(nom, new Set()); usages.get(nom).add(u); };
  let planches = 0;
  for (const f of fichiers(join(RACINE, 'src'), /\.(ts|tsx|js|jsx)$/)) {
    const s = readFileSync(f, 'utf8'), rel = relative(RACINE, f);
    // drawImage a 9 arguments : decoupe en pixels codes en dur
    const decoupes = (s.match(/drawImage\(([^()]|\([^()]*\))*\)/g) || []).filter(c => c.split(',').length >= 9).length;
    planches += decoupes;
    for (const m of s.matchAll(/['"`]([^'"`\s]*?([\w-]+)\.(png|jpe?g|webp))['"`]/g)) {
      const nom = m[1].replace(/^.*?(modeles|decors|pubs|vedettes|athlete|assets)\//, '$1/');
      const ctx = s.slice(Math.max(0, m.index - 300), m.index + 300);
      const u = /lightMap|lumiere/.test(ctx) ? 'carte de lumiere (UV2)'
        : /uAtlas|atlas/i.test(ctx) ? 'atlas lu par shader'
        : /normalMap|roughnessMap|relief|rugosite/.test(ctx) ? 'texture 3D (donnees)'
        : /TextureLoader|textureStable|\.map\b|new THREE\.Texture/.test(ctx) ? 'texture 3D'
        : decoupes && /drawImage/.test(ctx) ? 'planche decoupee (coordonnees en dur)'
        : /drawImage/.test(ctx) ? 'image 2D (drawImage)'
        : /<img|src=|backgroundImage|url\(/.test(ctx) ? 'image UI (DOM)' : 'autre';
      note(nom, u + ' — ' + rel);
    }
  }
  return { usages, planches };
}

// ------------------------------------------------------------------- audio / video (lecture)
function sondeMedia(f) {
  try {
    const j = JSON.parse(execFileSync('ffprobe', ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', f]).toString());
    const a = j.streams.find(s => s.codec_type === 'audio'), v = j.streams.find(s => s.codec_type === 'video');
    return { duree: +j.format.duration, kbps: Math.round(+j.format.bit_rate / 1000), hz: a && +a.sample_rate, canaux: a && a.channels, v: v && `${v.width}x${v.height} ${v.codec_name}/${v.profile}` };
  } catch { return null; }
}

// ------------------------------------------------------------------------------------ main
console.log('# Variantes petite memoire (course-3d/memoire-appareil.ts)');
let vramAvant = 0, vramApres = 0;
for (const v of VARIANTES) {
  const r = await variante(v);
  const mips = v.mode === 'lumiere' ? 4 / 3 : 1;   // l'atlas de la foule est sans mipmaps (public.ts)
  const va = r.m.width * r.m.height * 4 * mips, vb = r.w * r.h * 4 * mips;
  vramAvant += va; vramApres += vb;
  const t = existsSync(join(PUB, v.dst)) ? statSync(join(PUB, v.dst)).size : 0;
  console.log(`  ${r.fait ? 'ecrit ' : r.manque ? 'MANQUE' : 'a jour'}  ${v.dst}  ${r.m.width}x${r.m.height} -> ${r.w}x${r.h}  `
    + `disque ${Mo(statSync(join(PUB, v.src)).size)} -> ${Mo(t)}  VRAM ${Mo(va)} -> ${Mo(vb)}`);
}
console.log(`  VRAM des fichiers concernes : ${Mo(vramAvant)} -> ${Mo(vramApres)} (jour + nuit, salle + plage : un seul jeu est charge a la fois)`);

const { usages, planches } = analyse();
console.log(`\n# Analyse des usages d'images dans src/ (${usages.size} noms, ${planches} appels drawImage a decoupe)`);
const parType = new Map();
for (const [nom, us] of usages) for (const u of us) { const t = u.split(' — ')[0]; parType.set(t, (parType.get(t) || 0) + 1); }
for (const [t, n] of [...parType].sort((a, b) => b[1] - a[1])) console.log(`  ${String(n).padStart(4)}  ${t}`);
console.log('  -> aucune planche decoupee par coordonnees n\'est redimensionnee par ce script.');

console.log('\n# Audio (public/, src/assets/) : la musique se lit en flux, les bruitages se decodent');
const audios = [...fichiers(PUB, /\.(mp3|ogg|wav|m4a)$/), ...fichiers(join(RACINE, 'src/assets'), /\.(mp3|ogg|wav|m4a)$/)];
let pcmSiTout = 0;
for (const f of audios) {
  const a = sondeMedia(f); if (!a) continue;
  const pcm = a.duree * a.hz * a.canaux * 4; pcmSiTout += pcm;
  const genre = a.duree > 5 ? 'MUSIQUE (> 5 s : <audio>, jamais decodeAudioData)' : 'SFX';
  if (a.duree > 5 || a.canaux > 1) console.log(`  ${relative(RACINE, f)}  ${a.duree.toFixed(1)} s, ${a.kbps} kb/s, ${a.hz} Hz, ${a.canaux} can.  ${genre}  (PCM s'il etait decode : ${Mo(pcm)})`);
}
console.log(`  ${audios.length} fichiers ; PCM si tout etait decode : ${Mo(pcmSiTout)} (mesure en jeu : scripts/mesure-test3d.mjs)`);
