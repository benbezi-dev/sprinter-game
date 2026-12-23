// LE 3, 2, 1 ALEATOIRE (16/12/2026). Fait tourner le vrai decompte-aleatoire.ts et verifie :
//   - qui a le decompte aleatoire (carriere apres la premiere course, one shot seul) et qui garde le 3, 2, 1 regulier ;
//   - que la duree du 1 reste dans ses bornes, est celle du championnat (0,9 a 2,4 s) et ne se repete jamais ;
//   - que le decompte s'affiche et bippe comme avant : 3 pendant une seconde, 2 pendant une seconde, deux bips aux
//     memes instants, puis le 1 pendant le temps tire, et le GO au bout — jamais avant, jamais en retard d'une image.
//   node tools/decompte-aleatoire-test.mjs             canal de test (DECOMPTE_ALEATOIRE vrai)
//   node tools/decompte-aleatoire-test.mjs --public    version publique (le drapeau dit si elle l'a aussi)
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const PUBLIC = process.argv.includes('--public');
const ICI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dossier = mkdtempSync(join(tmpdir(), 'decompte-'));
const sortie = join(dossier, 'd.mjs');
const canal = PUBLIC ? '"production"' : '"test"';
await build({
  stdin: { contents: `export * from './src/game/decompte-aleatoire.ts'; export { DECOMPTE_ALEATOIRE } from './src/game/canal.ts';`, resolveDir: ICI, loader: 'ts' },
  bundle: true, format: 'esm', outfile: sortie, logLevel: 'error',
  define: { 'import.meta.env.VITE_CANAL': canal, 'import.meta.env': `{"VITE_CANAL":${canal}}` },
});
globalThis.location = { search: '' };
const M = await import(pathToFileURL(sortie).href);
rmSync(dossier, { recursive: true, force: true });

const rate = []; const verif = (ok, quoi) => { if (!ok) rate.push(quoi); };

// QUI A LE DECOMPTE ALEATOIRE
const OUVERT = M.DECOMPTE_ALEATOIRE;
const cas = [
  ['carriere, etape 2', { mode: 'campaign' }, OUVERT],
  ['carriere, premiere course', { mode: 'campaign', premiereCourse: true }, false],
  ['one shot', { mode: 'oneshot' }, OUVERT],
  ['one shot en direct', { mode: 'oneshot', liveOn: true }, false],
  ['serie du championnat en direct', { mode: 'oneshot', liveOn: true, champDirect: true }, false],
  ['championnat de France', { mode: 'oneshot', champFrance: true }, false],
  ['rejeu', { mode: 'oneshot', rejeu: true }, false],
  ['spectateur', { mode: 'oneshot', spectateur: true }, false],
  ['depart debout (molosse)', { mode: 'oneshot', departDebout: 'debout' }, false],
  ['echauffement du championnat', { mode: 'oneshot', echauffementChamp: true }, false],
];
for (const [nom, G, attendu] of cas) verif(M.decompteAleatoire(G) === attendu, `${nom} : ${M.decompteAleatoire(G)} au lieu de ${attendu}`);

// LA DUREE DU 1 (un tirage seme : le controle des parts ne doit pas dependre de la chance)
let graine = 0x5eed;
const alea = () => { graine = (graine + 0x6d2b79f5) | 0; let x = Math.imul(graine ^ (graine >>> 15), 1 | graine); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const D = M.DUREE_DU_UN, N = 20000, VISE = [1];
const min = Math.min(...D.familles.map(f => f.de)), max = Math.max(...D.familles.map(f => f.a));
verif(min === 0.9 && max === 2.4, `bornes ${min}-${max} s au lieu de 0.9-2.4 (championnat)`);
const uns = [], familles = D.familles.map(() => 0);
let prec = null, repetes = 0;
for (let i = 0; i < N; i++) {
  const un = M.tirerLeUn(alea);
  verif(un >= min - 1e-9 && un <= max + 1e-9, `tirage ${i} : ${un} s`);
  if (prec != null && Math.abs(un - prec) < D.ecart) repetes++;
  prec = un; uns.push(un);
  const k = D.familles.findIndex(f => un >= f.de - 1e-9 && un < f.a + 1e-9);
  if (k >= 0) familles[k]++;
}
verif(repetes / N < 0.001, `${repetes} durees sur ${N} a moins de ${D.ecart} s de la precedente`);
D.familles.forEach((f, k) => {
  const part = familles[k] / N;
  verif(Math.abs(part - VISE[k]) < 0.02, `famille ${f.de}-${f.a} s : ${(part * 100).toFixed(1)} % au lieu de ${VISE[k] * 100} %`);
});

// LE DECOMPTE, IMAGE PAR IMAGE : ce que montre l'ecran (RaceHUD : n = ceil(3 - countT)), ce qu'entendent les bips
// (annoncerLeDepart : un bip quand floor(countT) change sous 3), et quand part le GO (engine.ts : countT >= 3).
function derouler(un, pas) {
  let countT = 0, dansLeUn = 0, t = 0, i = 0;
  const vu = [], bips = [];
  let go = null, max = 0;
  while (go === null && t < 20) {
    const dt = pas(i++), avant = Math.floor(countT), etait = countT;
    ({ countT, dansLeUn } = M.avancerLeDecompte(countT, dt, un, dansLeUn));
    t += dt;
    verif(countT >= etait, `un=${un} : le decompte recule (${etait} -> ${countT})`);
    if (Math.floor(countT) !== avant && countT < 3) bips.push(t);
    if (countT >= 3) { go = t; break; }
    const n = Math.ceil(3 - countT);
    if (!vu.length || vu[vu.length - 1].n !== n) vu.push({ n, t });
    if (n === 1) max = Math.max(max, 3 - countT);   // (le cercle : plein quand 3 - countT tend vers 0)
  }
  return { vu, bips, go };
}
const pasFixe = () => 1 / 60, pasHeurte = i => [1 / 60, 1 / 30, 1 / 120, 0.05][i % 4];
for (const pas of [pasFixe, pasHeurte]) {
  for (const un of [0.9, 1, 1.4, 2.2, 2.4]) {
    const { vu, bips, go } = derouler(un, pas), image = 0.051;
    verif(vu.map(v => v.n).join(',') === '3,2,1', `un=${un} : chiffres ${vu.map(v => v.n).join(',')}`);
    verif(vu[1] && Math.abs(vu[1].t - 1) <= image, `un=${un} : le 2 a ${vu[1] && vu[1].t}`);
    verif(vu[2] && Math.abs(vu[2].t - 2) <= image, `un=${un} : le 1 a ${vu[2] && vu[2].t}`);
    verif(bips.length === 2 && Math.abs(bips[0] - 1) <= image && Math.abs(bips[1] - 2) <= image, `un=${un} : bips a ${bips}`);
    verif(go !== null && go >= 2 + un - 1e-9 && go <= 2 + un + image, `un=${un} : GO a ${go}, attendu a ${2 + un}`);
  }
}
// sans duree tiree, la seconde de toujours : le GO a 3 s
{ const { go } = derouler(1, pasFixe); verif(Math.abs(go - 3) <= 0.02, `un=1 : GO a ${go}`); }

const q = p => uns.slice().sort((a, b) => a - b)[Math.floor(p * (N - 1))].toFixed(2);
console.log(`canal ${PUBLIC ? 'public' : 'de test'} (${OUVERT ? 'ouvert' : 'ferme'}) · duree du 1 : ${q(0)} a ${q(1)} s (mediane ${q(0.5)}) · GO entre ${(2 + +q(0)).toFixed(1)} et ${(2 + +q(1)).toFixed(1)} s apres le 3`);
console.log(`familles : ${D.familles.map((f, k) => `${f.de}-${f.a} s ${(familles[k] / N * 100).toFixed(1)} %`).join(' · ')}`);
if (rate.length) { console.error(`ECHEC (${rate.length}) :\n  ` + rate.slice(0, 20).join('\n  ')); process.exit(1); }
console.log('OK');
