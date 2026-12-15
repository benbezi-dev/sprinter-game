// HURDLERS, OUVERT PARTOUT.
//
// Ce harnais a d'abord servi a prouver le CONTRAIRE : que les haies ne
// s'ouvraient que sur le canal de test, et que le build public les annoncait
// « bientot ». Elles sont ouvertes a tout le monde depuis le 19 septembre
// 2026, et il verifie donc maintenant que les deux canaux en disent la meme
// chose — c'est-a-dire qu'aucun reste de garde ne s'est glisse quelque part.
//
// On garde la compilation PAR CANAL, et ce n'est pas une precaution pour
// rien : HAIES_OUVERTES se replie a la compilation, un seul `EST_TEST` oublie
// dans une condition suffirait a redonner deux jeux differents sans que
// personne ne s'en apercoive avant de l'ouvrir sur un telephone.
//
// Ce que les deux versions doivent faire : basculer l'accueil de Sprinter sur
// les haies, rendre les cinq epreuves jouables, et courir une course de haies
// venue d'un lien en suivant l'epreuve.

import assert from 'node:assert/strict';
import { MIN_60_MS } from '../worker/src/chrono-60.js';
import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

/* ------------------------------------------------------------- le decor */

globalThis.Image = class { set src(v) { this._src = v; } get src() { return this._src; } };
globalThis.window = { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1 };
globalThis.document = {
  createElement: () => ({ getContext: () => null, style: {} }),
  addEventListener() {}, documentElement: { style: {}, dataset: {} }, body: { style: {} },
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };

/* --------------------------------------------------------- les deux jeux */

async function jeuDe(canal) {
  const dossier = mkdtempSync(join(tmpdir(), `sprinter-haies-${canal}-`));
  const entree = join(dossier, 'entree.ts');
  const sortie = join(dossier, 'paquet.mjs');
  const src = f => join(process.cwd(), 'src/game', f);
  writeFileSync(entree, [
    `export { SprinterApp, SprinterCore } from '${src('engine.ts')}';`,
    `export { jeuDuMonde, jeuCourant } from '${src('jeux.ts')}';`,
    `export { MONDES, mondeCourant } from '${src('mondes.ts')}';`,
    `export { HAIES_OUVERTES, RENDU_3D, choisirRendu, renduCourant, repliEn2D, suivreRendu } from '${src('canal.ts')}';`,
    `export { haiesEnCours } from '${src('haies-course.js')}';`,
  ].join('\n'));
  await build({
    entryPoints: [entree], outfile: sortie, bundle: true,
    format: 'esm', platform: 'node', logLevel: 'silent',
    loader: { '.mp3': 'empty' }, plugins: [{
      name: 'precharge-vide',
      setup(b) {
        b.onResolve({ filter: /^virtual:precharge$/ }, () => ({ path: 'liste', namespace: 'precharge' }));
        b.onLoad({ filter: /.*/, namespace: 'precharge' }, () => ({ contents: 'export default { ordinaire: [], ultra: [] }' }));
      },
    }],
    define: {
      '__LANCEMENT_3D__': '0',
      'import.meta.env.VITE_CANAL': JSON.stringify(canal),
      'import.meta.env.BASE_URL': '"/"',
      'import.meta.env.VITE_ENVELOPPE': 'undefined',
    },
  });
  return import(sortie);
}

/** Une course de haies posee comme la pose un lien de defi : par la cle. */
function courseDeHaies(M) {
  const A = M.SprinterApp, G = A.G;
  G.raceKey = '110h';
  G.race = A.RACES['110h'];
  A.buildLevel(0);
}

const jouables = M => M.MONDES.hurdlers.disciplines.filter(d => d.jouable).length;

for (const canal of ['test', 'production']) {
  titre(canal === 'test' ? 'LE CANAL DE TEST' : 'LE JEU PUBLIE');
  const M = await jeuDe(canal);
  ok('les haies y sont ouvertes', M.HAIES_OUVERTES === true);
  ok('le monde Hurdlers y joue Hurdlers', M.jeuDuMonde('hurdlers') === 'hurdlers');
  ok('ses cinq epreuves y sont jouables', jouables(M) === 5, `${jouables(M)}/5`);
  courseDeHaies(M);
  ok('une course de haies y arme les haies', M.haiesEnCours());
  ok('et ramene au monde Hurdlers', M.mondeCourant() === 'hurdlers', M.mondeCourant());
  ok('le jeu suit l epreuve le temps de la course', M.jeuCourant() === 'hurdlers', M.jeuCourant());
}

// Memes tirages, memes appuis, y compris au retour d'un faux depart.
async function courir(rendu) {
  globalThis.location = { search: '?rendu=' + rendu };
  const { SprinterApp: A, SprinterCore: K, RENDU_3D } = await jeuDe('production');
  assert.equal(RENDU_3D, rendu === '3d');
  assert.equal(K.RECORDS_DU_MONDE['60'] * 1000, MIN_60_MS);
  const G = A.G, resultats = {};
  const mem = new Map([
    ['sprinter_web_v1', JSON.stringify({ relaisAllure: true, scores: { '60:0': [5.58, 6.9], '400h:5': [45.58] }, runs: { '60': [43.57] } })],
    ['sprinter_history', JSON.stringify([{ r: '60', t: 5.58 }, { r: '60', t: 6.76 }])],
  ]);
  globalThis.localStorage = { getItem: k => mem.get(k), setItem: (k, v) => mem.set(k, v), removeItem: k => mem.delete(k) };
  A.load();
  assert.deepEqual(G.scores, { '60:0': [6.9], '400h:5': [45.58] });
  assert.deepEqual(G.runs['60'], [43.57]);
  assert.deepEqual(JSON.parse(mem.get('sprinter_history')), [{ r: '60', t: 6.76 }]);
  for (const cle of [...Object.keys(K.RECORDS_DU_MONDE), '4x100']) {
    G.raceKey = cle;
    G.race = A.RACES[cle];
    for (const niveau of [0, 4, 5]) {
      K.semer(12345);
      A.buildLevel(niveau);
      const params = G.runners.map(r => [r.allure, r.record, r.target]);
      assert.equal(G.player.allure, K.ALLURE_DU_JOUEUR[cle]);
      assert.equal(G.player.record, K.RECORDS_DU_MONDE[cle] || null);
      const chronos = [];
      if (cle === '60') {
        assert.equal(!!G.player.tapis, rendu === '3d');
        for (const cadence of [17, 30]) {
          const p = G.player;
          let appui = 0;
          for (let i = 0; i < 3600 && !p.finished; i++) {
            const t = i / 240;
            if (t >= 0.13 + appui / cadence) p.press(appui++ % 2 ? 'R' : 'L', t);
            p.stepPlayer(1 / 240, t);
          }
          assert.ok(p.finished && p.finishTime >= 6.34);
          chronos.push(p.finishTime);
          G.rappel = { sortants: new Set() };
          A.finRappelChamp();
          assert.equal(p.record, 6.34);
          assert.equal(p.allure, K.ALLURE_DU_JOUEUR['60']);
        }
      }
      resultats[cle + ':' + niveau] = { params, chronos };
      K.desemer();
    }
  }
  return resultats;
}
const deux = await courir('2d');
const trois = await courir('3d');
assert.deepEqual(deux, trois);
ok('2D et 3D : memes chronos au 60 m et memes reglages sur les douze epreuves', Object.keys(deux).length === 36);

titre('CHANGER DE RENDU ET REPRENDRE APRES UN FAUX DEPART');
const sauvegarde = new Map([['sprinter.rendu', '2d']]);
globalThis.localStorage = { getItem: k => sauvegarde.get(k), setItem: (k, v) => sauvegarde.set(k, v) };
globalThis.location = { search: '' };
const jeu = await jeuDe('production');
assert.equal(jeu.renduCourant(), '2d');
const A = jeu.SprinterApp, G = A.G;
const changements = [];
const retirer = jeu.suivreRendu(() => changements.push(jeu.renduCourant()));
for (const mode of ['3d', '2d']) {
  jeu.choisirRendu(mode);
  assert.equal(jeu.RENDU_3D, mode === '3d');
  assert.equal(sauvegarde.get('sprinter.rendu'), mode);
  for (const pub of [false, true]) {
    G.raceKey = '60'; G.race = A.RACES['60'];
    A.startRun();
    const id = G.runId;
    A.buildLevel(2);
    assert.equal(!!G.player.tapis, mode === '3d');
    assert.equal(A.falseStartOut(), true);
    G.state = 'over';
    assert.equal(A.continuerCarriere(pub), true);
    assert.equal(G.runId, id);
    assert.equal(G.levelIdx, 2);
    assert.deepEqual([G.runContinues, G.runPubs], pub ? [0, 1] : [1, 0]);

    A.startOneShot(['100', '60']);
    G.runSplits = [10.5]; G.shotTraces = [[0, 1]]; G.shotIdx = 1;
    A.startShotRace();
    assert.equal(A.falseStartOut(), true);
    G.champDirect = true;
    assert.equal(A.reprendreOneShot(pub), false);
    G.champDirect = false;
    assert.equal(A.reprendreOneShot(pub), true);
    assert.deepEqual([G.shotRepAchats, G.shotRepPubs], pub ? [0, 1] : [1, 0]);
    assert.deepEqual(G.runSplits, [10.5]);
    assert.equal(G.shotIdx, 1);
    assert.equal(G.player.record, 6.34);
  }
}
jeu.repliEn2D();
assert.deepEqual(changements, ['3d', '2d']);
jeu.choisirRendu('3d');
jeu.repliEn2D();
assert.equal(jeu.renduCourant(), 'secours');
assert.equal(sauvegarde.get('sprinter.rendu'), '3d');
retirer();
globalThis.localStorage = { setItem() { throw Error('prive'); } };
jeu.choisirRendu('2d');
assert.equal(jeu.renduCourant(), '2d');
ok('reprises en pieces ou pub, refus en championnat, repli sans perte de preference', changements.length === 4);

console.log('\n──────────────────────────────────────────────────────────────');
console.log(e ? `   ${e} ECHEC(S).` : '   TOUT PASSE.');
process.exit(e ? 1 : 0);
