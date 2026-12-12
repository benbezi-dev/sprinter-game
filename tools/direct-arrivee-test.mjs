// LE DIRECT MONTRE-T-IL LE MEME VAINQUEUR QUE LE CHRONO ? (12/12/2026)
//
// Signale par l'auteur : « dans une course en direct on se voit devant le
// concurrent alors qu'il est devant nous sur le chrono ». Les positions sont
// datees sur le chronometre de chacun, mais deux choses les separaient encore :
//   - le pistolet : la salle donne une DATE, et le decompte l'attendait en
//     additionnant des images plafonnees a 1/15 s. Chaque a-coup du chargement
//     retardait le coup sur ce telephone-la, et sur lui seul ;
//   - l'affichage : au-dela d'une demi-seconde entre les deux chronometres,
//     l'adversaire n'etait plus reporte a notre instant, mais laisse derriere.
//
// Ce harnais fait tourner le vrai moteur sur une trajectoire connue.

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';

const RACINE = path.resolve(import.meta.dirname, '..');
const JEU = path.join(RACINE, 'src', 'game');

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

/* Le vrai moteur, engine.ts compris : c'est lui qui tient le decompte. */
globalThis.Image = class { set src(v) { this._src = v; } get src() { return this._src; } addEventListener() {} };
globalThis.window = { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {} }), location: { href: 'http://localhost/', search: '', hostname: 'localhost' } };
globalThis.location = globalThis.window.location;
globalThis.document = {
  createElement: () => ({ getContext: () => null, style: {} }), querySelector: () => null,
  addEventListener() {}, documentElement: { style: {} }, body: { style: {} },
};
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };

async function chargerLeMoteur() {
  const dossier = mkdtempSync(path.join(tmpdir(), 'sprinter-arrivee-'));
  const sortie = path.join(dossier, 'paquet.mjs');
  await build({
    entryPoints: [path.join(JEU, 'engine.ts')], outfile: sortie, bundle: true,
    format: 'esm', platform: 'node', logLevel: 'error', loader: { '.glb': 'empty' },
    define: {
      'import.meta.env.VITE_CANAL': '""', 'import.meta.env.BASE_URL': '"/"',
      'import.meta.env.VITE_ENVELOPPE': 'undefined', 'import.meta.env.DEV': 'false',
    },
    plugins: [{ name: 'virtuels', setup(b) {
      b.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path, namespace: 'virtuel' }));
      b.onLoad({ filter: /.*/, namespace: 'virtuel' }, () => ({ contents: 'export default [];' }));
    } }],
  });
  return import(sortie);
}

const M = await chargerLeMoteur();
const A = M.SprinterApp;
const G = A.G;
A.Audio_.sfx = () => {}; A.Audio_.music = () => {}; A.Audio_.starter = () => 0;

/* Un cent metres : reaction, puis une vitesse qui tend vers sa pointe. */
let TAU = 1.25, REAC = 0.15;
const forme = t => t <= REAC ? 0 : (t - REAC) - TAU * (1 - Math.exp(-(t - REAC) / TAU));
const course = chrono => { const V = 100 / forme(chrono); return t => V * forme(t); };

/**
 * Ce que A voit de B. `retard` : de combien le chronometre de B est en retard
 * sur celui de A (pistolet parti plus tard, images perdues). `trajet` : le
 * reseau. B emet dix fois par seconde, comme pousserPosition.
 */
function regarder({ moi = 10.0, lui = 9.8, retard = 0, trajet = 0.06, muetApres = Infinity, tremble = 0 }) {
  A.startLive(['100'], { levelIdx: 4, sansOrdinateur: true, photoFinish: true,
    autres: [{ id: 'b', nom: 'BRAVO', couloir: 4 }] });
  G.state = 'race'; G.elapsed = 0;
  const dMoi = course(moi), lisse = course(lui);
  const dLui = t => lisse(t) + tremble * Math.sin(t * 27) * Math.min(1, t) * (t < lui ? 1 : 0);
  const g = G.lives.get('b'), r = g.runner;
  const enVol = [];
  let prochain = 0, finDite = false, pire = 0, aMaLigne = null;
  const dt = 1 / 60;
  for (let i = 1; i < 60 * 15; i++) {
    const T = i * dt; G.elapsed = T;
    G.player.d = dMoi(T);
    const c = T - retard;                       // le chronometre de B
    if (c >= 0 && c <= muetApres) {
      if (c >= lui && !finDite) { finDite = true; enVol.push([T + trajet, 'b', 100, lui * 1000], [T + trajet, 'FIN']); }
      else if (!finDite && c >= prochain) { prochain = c + 0.1; enVol.push([T + trajet, 'b', dLui(c), c * 1000]); }
    }
    while (enVol.length && enVol[0][0] <= T) {
      const p = enVol.shift();
      if (p[1] === 'FIN') A.liveFiniDe('b', lui * 1000, false); else A.liveDistDe(p[1], p[2], p[3]);
    }
    A.stepGhost(dt);
    // La ou B est, sur l'echelle du chrono : son instant = le notre.
    if (T > 3 && T < Math.min(moi, lui)) pire = Math.max(pire, Math.abs(r.d - dLui(T)));
    if (aMaLigne == null && T >= moi) aMaLigne = r.d - G.player.d;
    if (T > moi) break;
  }
  return { pire, aMaLigne, d: r.d };
}

titre('QUI EST DEVANT A MA LIGNE, SELON L ECART DES CHRONOMETRES');
for (const retard of [-1.5, -0.5, 0, 0.2, 0.5, 1, 1.5, 2.5]) {
  const a = regarder({ moi: 10.0, lui: 9.8, retard });     // il est devant au chrono
  const b = regarder({ moi: 9.8, lui: 10.0, retard });     // il est derriere au chrono
  console.log(`     retard ${String(retard).padStart(4)} s : erreur max ${a.pire.toFixed(2)} m ; lui 9.80/moi 10.00 -> ${a.aMaLigne.toFixed(2)} m ; lui 10.00/moi 9.80 -> ${b.aMaLigne.toFixed(2)} m`);
  ok(`retard ${retard} s : plus rapide au chrono, il est devant a l'ecran`, a.aMaLigne > 0, `${a.aMaLigne.toFixed(2)} m`);
  ok(`retard ${retard} s : plus lent au chrono, il est derriere a l'ecran`, b.aMaLigne < 0, `${b.aMaLigne.toFixed(2)} m`);
}

/* Le report suppose une mise en vitesse ; un coureur reel n'a pas la sienne
   ecrite dans notre code. On change donc la sienne, et l'on fait trembler sa
   foulee : le vainqueur a l'ecran doit rester celui du chrono. */
titre('UNE AUTRE MISE EN VITESSE, UNE FOULEE IRREGULIERE, UN RESEAU LENT');
for (const tau of [0.8, 1.8]) for (const retard of [0.5, 1, 1.5]) for (const trajet of [0.06, 0.3]) {
  TAU = tau;
  const a = regarder({ moi: 10.0, lui: 9.8, retard, trajet, tremble: 0.06 });
  const b = regarder({ moi: 9.8, lui: 10.0, retard, trajet, tremble: 0.06 });
  ok(`mise en vitesse ${tau}, retard ${retard} s, trajet ${trajet} s`, a.aMaLigne > 0 && b.aMaLigne < 0 && a.pire < 3.5,
    `${a.aMaLigne.toFixed(2)} / ${b.aMaLigne.toFixed(2)} m, erreur max ${a.pire.toFixed(2)} m`);
}
TAU = 1.25;

titre('UN ADVERSAIRE MUET NE FILE PAS TOUT SEUL');
{
  // Coupe a 5 s de sa course : on le porte une demi-seconde de plus, pas au-dela.
  const m = regarder({ moi: 10.0, lui: 9.8, retard: 1, muetApres: 5 });
  const juste = course(9.8)(5);
  ok('arrete au plus loin de ce qu on sait de lui', m.d < juste + 12 * 1.7, `${m.d.toFixed(1)} m, dernier point ${juste.toFixed(1)} m`);
}

/* ==================================================================== 2 ===
   LE COUP DE PISTOLET TOMBE A LA DATE DE LA SALLE, IMAGES PERDUES OU NON
   ======================================================================== */
titre('LE PISTOLET SUIT LA MONTRE, PAS LES IMAGES');
const vraiNow = performance.now.bind(performance);
function attendreLePistolet(images, { date = true } = {}) {
  let montre = 50_000; performance.now = () => montre;
  A.startLive(['100'], { levelIdx: 4, sansOrdinateur: true, autres: [{ id: 'b', nom: 'BRAVO', couloir: 4 }] });
  A.liveDepart(4000, date ? 1_800_000_000_000 : null);
  const debut = montre; let i = 0;
  while (G.state === 'count' && i < 5000) {
    const reel = images(i++); montre += reel * 1000;
    M.updateLogic(Math.min(1 / 15, reel));     // le pas plafonne de GameCanvas.tsx
  }
  performance.now = vraiNow;
  return (montre - debut) / 1000 - 4;
}
const fluide = attendreLePistolet(() => 1 / 60);
const acoups = attendreLePistolet(i => (i % 40 === 10 ? 0.35 : 1 / 60));
const lent = attendreLePistolet(() => 1 / 10);
const sansDate = attendreLePistolet(i => (i % 40 === 10 ? 0.35 : 1 / 60), { date: false });
console.log(`     retard du coup : fluide ${fluide.toFixed(3)} s, a-coups ${acoups.toFixed(3)} s, 10 images/s ${lent.toFixed(3)} s ; a l'ancienne, avec a-coups ${sansDate.toFixed(3)} s`);
ok('telephone fluide : a l heure', fluide >= 0 && fluide < 0.02);
ok('telephone qui rame : a l heure, a une image pres', acoups >= 0 && acoups < 0.36 && lent >= -0.001 && lent < 0.101, `${acoups} / ${lent}`);
ok('compter les images retardait le coup (temoin)', sansDate > 0.5, sansDate.toFixed(3));

console.log('\n' + '─'.repeat(62));
console.log(e === 0 ? '   TOUT PASSE.' : `   ${e} VERIFICATION(S) EN ECHEC.`);
process.exit(e ? 1 : 0);
