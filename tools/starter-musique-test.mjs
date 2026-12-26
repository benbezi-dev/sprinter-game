// LE STARTER ET LA MUSIQUE, ENSEMBLE (13/12/2026). Fait tourner le vrai musique-championnat.ts sur une horloge audio
// simulee, et verifie que les coups du morceau tombent sur les ordres, sur la grille de la course, et nulle part ailleurs.
//   node tools/starter-musique-test.mjs             les controles
//   node tools/starter-musique-test.mjs --plans     les blocs poses, en JSON (pour en rendre l'ecoute)
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dossier = mkdtempSync(join(tmpdir(), 'starter-'));
const sortie = join(dossier, 'm.mjs');
await build({
  stdin: { contents: `export * from './src/game/musique-championnat.ts'; export { rythmeDuStarter } from './src/game/depart-starter.ts';`, resolveDir: ICI, loader: 'ts' },
  bundle: true, format: 'esm', outfile: sortie, logLevel: 'error', define: { 'import.meta.env.VITE_CANAL': '"test"', 'import.meta.env': '{"VITE_CANAL":"test"}' },
  plugins: [{ name: 'sons', setup(b) {
    b.onResolve({ filter: /\.mp3\?url$/ }, a => ({ path: a.path, namespace: 'son' }));
    b.onLoad({ filter: /.*/, namespace: 'son' }, a => ({ contents: `export default ${JSON.stringify(a.path)}`, loader: 'js' }));
  } }],
});

// Une horloge qu'on avance a la main : celle du jeu et celle du son sont la meme.
let T = 1_800_000_000_000; Date.now = () => T;
let blocs = [];
const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {} });
let dort = 0, ronde = null; // secondes ou l'horloge du son a dormi pendant que la montre avancait
const ctx = { state: 'running', get currentTime() { return (T - 1_800_000_000_000) / 1000 - dort; },
  createGain: () => ({ gain: param(), connect() {}, context: null }),
  createBufferSource: () => { const s = { connect() {}, stop(t) { s.coupe = true; s.fin = t; }, start(t, de, duree) { blocs.push({ t, de, duree, boucle: !!s.loop, s }); } }; return s; },
  decodeAudioData: (o, ok) => ok({ sampleRate: 48000, getChannelData: () => { const c = new Float32Array(48000); c[4805] = 1; return c; } }) };
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
globalThis.setInterval = f => { ronde = f; return 1; }; globalThis.clearInterval = () => {};
const G = {}; globalThis.SprinterApp = { G, Audio_: { ok: true, on: true, ctx, sortie: {} } };
globalThis.location = { search: '' };
const M = await import(pathToFileURL(sortie).href);

const rate = []; const verif = (ok, quoi) => { if (!ok) rate.push(quoi); };
const proche = (a, b) => Math.abs(a - b) < 2e-3;
const BPM = { series: 150, demies: 160, finale: 172 }, plans = [];
for (const phase of ['series', 'demies', 'finale']) {
  const temps = M.tempsDuTour(phase, true), tenues = new Set(), durees = new Set();
  verif(Math.abs(60 / temps - BPM[phase]) < 0.01, `${phase} : ${60 / temps} BPM au lieu de ${BPM[phase]}`);
  for (let i = 0; i < 400; i++) {
    const departA = 1_800_000_600_000 + i * 7919;
    const o = M.rythmeDuStarter(Infinity, departA, temps);
    const moteur = M.rythmeDuStarter(4 + (i % 5), departA, temps);
    verif(o.tenue === moteur.tenue && o.duree === moteur.duree, `${phase} ${i} : la musique et le moteur ne tirent pas le meme rythme`);
    verif(o.tenue >= 0.9 - 1e-9 && o.tenue <= 2.4 + 1e-9, `${phase} ${i} : tenue ${o.tenue}`);
    verif(o.duree <= 4 + 1e-9 && o.duree - o.tenue >= 1.6 - 1e-9, `${phase} ${i} : ordres trop serres ${JSON.stringify(o)}`);
    for (const v of [o.tenue, o.duree]) verif(proche(v / (temps / 2), Math.round(v / (temps / 2))), `${phase} ${i} : ${v} hors de la grille`);
    tenues.add(o.tenue.toFixed(3)); durees.add(o.duree.toFixed(3));
    if (i >= 6) continue;
    // Un depart entier : l'annonce de la salle, dix secondes avant le coup.
    M.entrerDansLeTour(phase, true); await new Promise(r => setTimeout(r, 0)); blocs = [];
    M.pistoletAnnonce(10_000, o);
    const t0 = ctx.currentTime + 10, avant = blocs.filter(b => !b.s.coupe && b.t < t0 - 1e-6 && b.t >= t0 - 4.001);
    const attendu = [4, o.duree, o.tenue];
    verif(avant.length === 3 && attendu.every((v, k) => proche(t0 - avant[k].t, v)), `${phase} ${i} : coups a ${avant.map(b => (t0 - b.t).toFixed(3))}, attendus a ${attendu}`);
    verif(avant.every(b => b.t + b.duree <= t0 + 1e-6), `${phase} ${i} : un coup deborde sur le pistolet`);
    verif(blocs.some(b => proche(b.t, t0)), `${phase} ${i} : rien au pistolet`);
    plans.push({ phase, ...o, blocs: blocs.filter(b => !b.s.coupe && b.t < t0 + 30).map(b => ({ t: +(b.t - t0).toFixed(4), de: +b.de.toFixed(4), duree: b.duree == null ? null : +b.duree.toFixed(4) })) });
  }
  if (!process.argv.includes('--plans')) console.log(`${phase} : ${BPM[phase]} BPM, ${tenues.size} tenues [${[...tenues].sort().join(' ')}], ${durees.size} debuts`);
  verif(tenues.size >= 6, `${phase} : ${tenues.size} tenues seulement`);
}
// Sans starter, le 3-2-1 reste entier.
M.entrerDansLeTour('series', true); await new Promise(r => setTimeout(r, 0)); blocs = []; M.pistoletAnnonce(10_000);
verif(blocs.some(b => proche(b.duree ?? 0, 4)), 'sans starter, le bloc du 3-2-1 a change');
// LA MUSIQUE TIENT PENDANT L'ENTREE DU STARTER (14/12) : huit athletes, le pistolet treize secondes apres le dernier.
for (const phase of ['series', 'demies', 'finale']) {
  M.entrerDansLeTour(phase, true); await new Promise(r => setTimeout(r, 0)); blocs = [];
  const o = M.rythmeDuStarter(Infinity, 1_800_000_900_000, M.tempsDuTour(phase, true)), t = ctx.currentTime;
  M.presentationAnnoncee(1500, 8); M.pistoletAnnonce(1500 + 24000 + 13000, o);
  // la musique se tait des son premier pas (15/12) : il monte moins d'une seconde apres le dernier athlete, rien n'est tenu
  const finPres = t + 25.5, premierPas = t + 38.5 - o.duree - 5.2 - 3.65;
  verif(premierPas - finPres > 0 && premierPas - finPres < 1, `${phase} : le starter monte ${(premierPas - finPres).toFixed(2)} s apres le dernier athlete`);
  const marques = t + 38.5 - o.duree;
  verif(!blocs.some(b => b.boucle && b.t < marques), `${phase} : de la musique tient encore pendant que le starter monte`);
  // Apres un faux depart, le starter est deja en haut : rien ne se rejoue avant les ordres.
  M.rappelSiffle(); blocs = []; M.pistoletAnnonce(8000, o);
  verif(!blocs.some(b => b.boucle && b.t < ctx.currentTime + 8 - 1e-6), `${phase} : la musique d'installation rejoue apres un rappel`);
}
// LE JEU PASSE DERRIERE UNE AUTRE APPLI (26/12) : le son dort six secondes, la salle non. Au retour, tout se recale sur le pistolet.
{
  M.entrerDansLeTour('series', true); await new Promise(r => setTimeout(r, 0)); blocs = [];
  const o = M.rythmeDuStarter(Infinity, 1_800_000_900_000, M.tempsDuTour('series', true));
  M.pistoletAnnonce(20_000, o); const pistolet = T + 20_000;
  T += 100; ronde(); const tranquilles = blocs.filter(b => b.s.coupe).length;
  verif(tranquilles === 0, 'la ronde ordinaire repose des blocs sans raison');
  ctx.state = 'suspended'; T += 3000; dort += 3; ronde(); T += 3000; dort += 3; ctx.state = 'running'; ronde();
  const t0 = ctx.currentTime + (pistolet - T) / 1000, vivants = blocs.filter(b => !b.s.coupe);
  verif(vivants.some(b => proche(b.t, t0)), 'apres une mise en veille, rien ne tombe au pistolet');
  verif([4, o.duree, o.tenue].every(v => vivants.some(b => proche(t0 - b.t, v))), 'apres une mise en veille, les ordres ne sont plus a leur place');
}
if (!process.argv.includes('--plans')) console.log("installation du starter : la musique se tait des son premier pas sur l'estrade");
rmSync(dossier, { recursive: true, force: true });
if (process.argv.includes('--plans')) console.log(JSON.stringify(plans));
else { for (const r of rate.slice(0, 10)) console.log('RATE', r); console.log(rate.length ? `${rate.length} controles rates` : 'tout passe'); }
process.exit(rate.length ? 1 : 0);
