// LE STARTER IMPREVISIBLE EN SOLO (16/12/2026). Fait tourner le vrai depart-starter.ts et verifie :
//   - qui part au starter (carriere apres la premiere course, one shot seul) et qui garde le 3, 2, 1 ;
//   - que le rythme du solo reste dans ses bornes, couvre ses trois familles et ne redonne jamais la meme tenue ;
//   - que le Championnat de France tire toujours le meme rythme qu'avant (starter-musique-test.mjs le verifie en detail).
//   node tools/starter-solo-test.mjs              canal de test (STARTER_SOLO vrai)
//   node tools/starter-solo-test.mjs --public     version publique (STARTER_SOLO faux : rien ne change)
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUBLIC = process.argv.includes('--public');
const ICI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dossier = mkdtempSync(join(tmpdir(), 'starter-solo-'));
const sortie = join(dossier, 'd.mjs');
const canal = PUBLIC ? '"production"' : '"test"';
await build({
  stdin: { contents: `export * from './src/game/depart-starter.ts';`, resolveDir: ICI, loader: 'ts' },
  bundle: true, format: 'esm', outfile: sortie, logLevel: 'error',
  define: { 'import.meta.env.VITE_CANAL': canal, 'import.meta.env': `{"VITE_CANAL":${canal}}` },
});
globalThis.location = { search: '' };
const M = await import(pathToFileURL(sortie).href);
rmSync(dossier, { recursive: true, force: true });

const rate = []; const verif = (ok, quoi) => { if (!ok) rate.push(quoi); };

// QUI PART AU STARTER
const cas = [
  ['carriere, etape 2', { mode: 'campaign' }, !PUBLIC],
  ['carriere, premiere course', { mode: 'campaign', premiereCourse: true }, false],
  ['one shot', { mode: 'oneshot' }, !PUBLIC],
  ['one shot en direct', { mode: 'oneshot', liveOn: true }, false],
  ['serie du championnat en direct', { mode: 'oneshot', liveOn: true, champDirect: true }, false],
  ['rejeu', { mode: 'oneshot', rejeu: true }, false],
  ['spectateur', { mode: 'oneshot', spectateur: true }, false],
  ['depart debout (molosse)', { mode: 'oneshot', departDebout: 'debout' }, false],
  ['echauffement du championnat', { mode: 'oneshot', echauffementChamp: true }, false],
];
for (const [nom, G, attendu] of cas) {
  verif(M.starterEnSolo(G) === attendu, `starterEnSolo, ${nom} : ${M.starterEnSolo(G)} au lieu de ${attendu}`);
  verif(M.auStarter(G) === attendu, `auStarter, ${nom} : ${M.auStarter(G)} au lieu de ${attendu}`);
}
// le Championnat de France garde son starter, et ce n'est pas le solo
verif(M.auStarter({ mode: 'oneshot', liveOn: true, champDirect: true, champFrance: true }), 'auStarter, championnat de France : faux');
verif(!M.starterEnSolo({ mode: 'oneshot', champFrance: true }), 'starterEnSolo, championnat de France : vrai');

// LE RYTHME DU SOLO
// (un tirage seme : le controle des parts ne doit pas dependre de la chance)
let graine = 0x5eed;
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let x = Math.imul(graine ^ (graine >>> 15), 1 | graine); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const R = M.RYTHME_SOLO, N = 20000;
const tMin = Math.min(...R.tenues.map(f => f.de)), tMax = Math.max(...R.tenues.map(f => f.a));
let prec = null, repetes = 0, somme = 0;
const familles = R.tenues.map(() => 0), tenues = [], totaux = [];
for (let i = 0; i < N; i++) {
  const r = M.rythmeEnSolo(alea);
  verif(r.tenue >= tMin - 1e-9 && r.tenue <= tMax + 1e-9, `tirage ${i} : tenue ${r.tenue}`);
  const avantPrets = r.duree - r.tenue;
  verif(avantPrets >= R.avantPrets[0] - 1e-9 && avantPrets <= R.avantPrets[1] + 1e-9, `tirage ${i} : ${avantPrets} s entre les ordres`);
  verif(r.silence >= R.silence[0] - 1e-9 && r.silence <= R.silence[1] + 1e-9, `tirage ${i} : silence ${r.silence}`);
  if (prec != null && Math.abs(r.tenue - prec) < R.ecart) repetes++;
  prec = r.tenue; somme += r.tenue; tenues.push(r.tenue); totaux.push(r.silence + r.duree);
  const k = R.tenues.findIndex(f => r.tenue >= f.de - 1e-9 && r.tenue < f.a + 1e-9);
  if (k >= 0) familles[k]++;
}
// (douze nouveaux tirages au plus : une tenue proche de la precedente reste possible, mais rarissime)
verif(repetes / N < 0.001, `${repetes} tenues sur ${N} a moins de ${R.ecart} s de la precedente`);
// ce que les departs donnent au bout du compte : 20 % de coups secs, 45 % attendus, 35 % de tenues longues
const VISE = [0.2, 0.45, 0.35];
R.tenues.forEach((f, k) => {
  const part = familles[k] / N;
  verif(Math.abs(part - VISE[k]) < 0.02, `famille ${f.de}-${f.a} s : ${(part * 100).toFixed(1)} % au lieu de ${VISE[k] * 100} %`);
});
// assez de dispersion pour qu'on ne puisse pas partir au rythme : un ecart-type d'au moins 0,8 s sur la tenue
const moy = somme / N, ecartType = Math.sqrt(tenues.reduce((s, t) => s + (t - moy) ** 2, 0) / N);
verif(ecartType >= 0.8, `ecart-type de la tenue : ${ecartType.toFixed(2)} s`);

// LE CHAMPIONNAT N'A PAS BOUGE : memes bornes qu'avant (0,9 a 2,4 s de tenue, « a vos marques » au plus 4 s avant)
for (let i = 0; i < 400; i++) {
  const o = M.rythmeDuStarter(Infinity, 1_800_000_600_000 + i * 7919, null);
  verif(o.tenue >= 0.9 - 1e-9 && o.tenue <= 2.4 + 1e-9 && o.duree <= 4 + 1e-9, `championnat ${i} : ${JSON.stringify(o)}`);
}

const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(2);
console.log(`canal ${PUBLIC ? 'public' : 'de test'} · tenue de « prets » : ${q(tenues, 0)} a ${q(tenues, 1)} s (mediane ${q(tenues, 0.5)}, ecart-type ${ecartType.toFixed(2)})`);
console.log(`familles : ${R.tenues.map((f, k) => `${f.de}-${f.a} s ${(familles[k] / N * 100).toFixed(1)} %`).join(' · ')}`);
console.log(`du debut du decompte au coup : ${q(totaux, 0)} a ${q(totaux, 1)} s (mediane ${q(totaux, 0.5)})`);
if (rate.length) { console.error(`ECHEC (${rate.length}) :\n  ` + rate.slice(0, 20).join('\n  ')); process.exit(1); }
console.log('OK');
