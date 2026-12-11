// Les fantomes deja affrontes aujourd'hui (noel-equipes.js, tableau → moi.affrontes) : un duel ne compte
// qu'une fois par paire, par jour et par epreuve ; l'ecran grise ces fantomes jusqu'au lendemain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureTables, noterCourse, tableau, CALENDRIER } from '../src/noel-equipes.js';
import { PAS_S } from '../src/preuve.js';

const EV = 'noel-equipes-2026';
// une trace reguliere qui franchit les 60 m (600 dm) au chrono annonce
const traceDe = ms => { const n = Math.round(ms / 1000 / PAS_S); return Array.from({ length: n + 1 }, (_, i) => Math.round(600 * i / n)); };

async function preparer() {
  const db = baseD1();
  await ensureTables(db);
  for (const e of ['candidats', 'chefs', 'equipes']) db.sqlite.exec(`INSERT INTO noel_eq_etapes VALUES ('${EV}', '${e}', ${CALENDRIER.vote}, '{"places":[],"egalite":[]}')`);
  for (let n = 0; n < 4; n++) db.sqlite.exec(`INSERT INTO noel_eq_equipes VALUES ('${EV}', ${n}, 'c${n}', 'C${n}', NULL)`);
  for (const [k, n] of [['rouge', 0], ['vert', 1], ['or', 2]])
    db.sqlite.exec(`INSERT INTO noel_eq_membres (evenement, name_key, name, equipe, arrivee) VALUES ('${EV}', '${k}', '${k}', ${n}, 1)`);
  return db;
}

test('le fantome battu reste, marque affronte pour moi seul, et revient le lendemain', async () => {
  const db = await preparer();
  const t1 = CALENDRIER.manches[0].debut + 12 * 3600_000; // 10/12 midi
  const course = (t, key, ms, cibleKey = null) => noterCourse(db, { test: false, t, nameKey: key, name: key, epreuve: '60', timeMs: ms, trace: traceDe(ms), cibleKey });
  await course(t1, 'vert', 7400);
  await course(t1, 'or', 7600);
  const r = await course(t1 + 1000, 'rouge', 7300, 'vert');
  assert.equal(r.corps.duel.compte, true);
  assert.equal(r.corps.duel.points, 5);

  const tb = await tableau(db, { test: false, t: t1 + 2000, nameKey: 'rouge' });
  const moi = (tb.corps ?? tb).moi;
  assert.deepEqual(moi.affrontes, { '60': ['vert'] });
  // le second duel le meme jour ne compte pas
  const bis = await course(t1 + 3000, 'rouge', 7200, 'vert');
  assert.equal(bis.corps.duel.compte, false);
  // un autre joueur n'est pas concerne
  const lui = (await tableau(db, { test: false, t: t1 + 4000, nameKey: 'or' }));
  assert.deepEqual((lui.corps ?? lui).moi.affrontes, {});
  // le lendemain, la liste est vide et le duel compte a nouveau
  const t2 = t1 + 24 * 3600_000;
  const dem = await tableau(db, { test: false, t: t2, nameKey: 'rouge' });
  assert.deepEqual((dem.corps ?? dem).moi.affrontes, {});
  assert.equal((await course(t2, 'rouge', 7300, 'vert')).corps.duel.compte, true);
});
