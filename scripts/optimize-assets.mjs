// PIPELINE D'ASSETS DU CANAL TEST3D (perf mobile, 14/12/2026) — reproductible, idempotent.
//
//   node scripts/optimize-assets.mjs            genere les .ktx2 manquants + rapport
//   node scripts/optimize-assets.mjs --forcer   les regenere tous
//   node scripts/optimize-assets.mjs --rapport  rapport seul, n'ecrit rien
//
// CE QUE LE SCRIPT ECRIT — et seulement ca. Aucun fichier existant n'est modifie ni redimensionne : il ajoute, a cote
// des originaux (qui restent le repli) :
//   - modeles/salle/**.ktx2 : les textures de la salle et sa lumiere cuite en KTX2 UASTC, a leur taille d'origine
//     (lues par TOUS les appareils : texture-stable.ts). Quasi sans perte (PSNR controle, >= 44 dB ; mesure : 46 a 67 dB), 4 fois moins
//     de memoire graphique. Outil : tools/assets/ktx.sh (toktx de Khronos).
//
// L'ANALYSE AVANT TOUT REDIMENSIONNEMENT (--rapport) : le script lit src/ et range chaque image selon son usage —
// planche decoupee par coordonnees en dur (drawImage a 9 arguments), atlas lu par un shader, carte de lumiere,
// texture de piste... Une planche decoupee par coordonnees n'est JAMAIS redimensionnee ici : ses decoupes sont
// en pixels dans le code.
import sharp from 'sharp';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

const RACINE = new URL('..', import.meta.url).pathname;
const PUB = join(RACINE, 'public');
const forcer = process.argv.includes('--forcer'), rapportSeul = process.argv.includes('--rapport');
const Mo = n => (n / 1048576).toFixed(2) + ' Mo';

// ------------------------------------------- textures de la salle en KTX2 UASTC, PLEINE TAILLE (tous appareils)
// Lues par texture-stable.ts (liste KTX2). Memes pixels, meme taille : seule la forme en memoire change — 1 octet
// par pixel sur la carte graphique (ASTC, BC7 ou ETC2 selon le GPU) au lieu de 4. Controle : PSNR du decodage
// contre l'original, refuse sous 44 dB. tartan-relief n'y est pas : 32,7 dB en UASTC (bruit de granules).
// textures/* : lues avec flipY (comme une image) ; une texture compressee ne se retourne pas au chargement,
// on la retourne donc ici. Les lumieres cuites sont lues sans flipY : telles quelles. Mipmaps en filtre box :
// la moyenne 2 x 2 que fait le navigateur pour le .jpg (generateMipmap), meme rendu au loin.
const KTX2 = [
  'modeles/salle/textures/tartan.jpg', 'modeles/salle/textures/tartan-rugosite.jpg',
  'modeles/salle/textures/bois-chene.jpg', 'modeles/salle/textures/bois-chene-relief.jpg',
  'modeles/salle/textures/bardage.jpg', 'modeles/salle/textures/bardage-relief.jpg',
  'modeles/salle/lumiere-coque.jpg', 'modeles/salle/lumiere-sol.jpg',
  'modeles/salle/lumiere-coque-nuit.jpg', 'modeles/salle/lumiere-sol-nuit.jpg',
];
const KTX = join(RACINE, 'tools/assets/ktx.sh');
async function ktx2(nom) {
  const src = join(PUB, nom), dst = src.replace(/\.jpg$/, '.ktx2');
  if (!forcer && existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs) return { nom, dst, fait: false };
  if (rapportSeul) return { nom, dst, fait: false, manque: !existsSync(dst) };
  const tmp = mkdtempSync(join(tmpdir(), 'ktx2-')), png = join(tmp, 'a.png'), dec = join(tmp, 'd.png');
  const retourner = nom.includes('/textures/');
  await (retourner ? sharp(src).flip() : sharp(src)).removeAlpha().png().toFile(png);
  const donnees = /relief|rugosite/.test(nom);
  execFileSync('bash', [KTX, 'toktx', '--t2', '--genmipmap', '--filter', 'box', '--encode', 'uastc', '--uastc_quality', '3', '--uastc_rdo_l', '0.5',
    '--zcmp', '19', '--assign_oetf', donnees ? 'linear' : 'srgb', ...(donnees ? ['--assign_primaries', 'none'] : []), dst, png]);
  execFileSync('bash', [KTX, 'ktx', 'extract', '--transcode', 'rgba8', '--level', '0', dst, dec], { stdio: 'ignore' });
  const a = await sharp(png).ensureAlpha().raw().toBuffer(), b = await sharp(dec).ensureAlpha().raw().toBuffer();
  let se = 0, n = 0;
  for (let i = 0; i < a.length; i += 4) for (let k = 0; k < 3; k++) { const d = a[i + k] - b[i + k]; se += d * d; n++; }
  const psnr = 10 * Math.log10(255 * 255 / (se / n));
  rmSync(tmp, { recursive: true });
  if (psnr < 44) { rmSync(dst); throw new Error(`${nom} : PSNR ${psnr.toFixed(1)} dB < 44, KTX2 refuse`); }
  return { nom, dst, fait: true, psnr };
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
console.log('# Salle : KTX2 UASTC pleine taille (texture-stable.ts)');
let kAvant = 0, kApres = 0;
for (const nom of KTX2) {
  const r = await ktx2(nom), m = await sharp(join(PUB, nom)).metadata();
  const va = m.width * m.height * 4 * 4 / 3, vb = m.width * m.height * 4 / 3;   // RGBA8 -> 1 o/px, mipmaps compris
  kAvant += va; kApres += vb;
  const t = existsSync(r.dst) ? statSync(r.dst).size : 0;
  console.log(`  ${r.fait ? 'ecrit ' : r.manque ? 'MANQUE' : 'a jour'}  ${relative(PUB, r.dst)}  ${m.width}x${m.height}  disque ${Mo(statSync(join(PUB, nom)).size)} -> ${Mo(t)}`
    + `  VRAM ${Mo(va)} -> ${Mo(vb)}${r.psnr ? `  PSNR ${r.psnr.toFixed(1)} dB` : ''}`);
}
console.log(`  VRAM (jour et nuit comptes tous deux ; une course n'en charge qu'un) : ${Mo(kAvant)} -> ${Mo(kApres)}`);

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
