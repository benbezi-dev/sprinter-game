import test from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ecrireProfil, lireProfil } from '../src/profil.js';
import { recalculerRecords } from '../src/records.js';
import worker from '../src/index.js';

test('60 m : une ancienne copie du profil ne restaure pas le chrono retire', async () => {
  const db = baseD1();
  const donnees = {
    sprinter_web_v1: JSON.stringify({ scores: { '60:0': [5.58, 6.76], '400h:5': [45.58] }, runs: { '60': [43.57] } }),
    sprinter_history: JSON.stringify([{ r: '60', t: 5.58 }, { r: '60', t: 6.76 }]),
    sprinter_legende_v1: 'inchange',
  };
  await ecrireProfil(db, { nameKey: 'ana', deviceId: 'test', base: 0, donnees });
  const lu = (await lireProfil(db, 'ana')).donnees;
  assert.deepEqual(JSON.parse(lu.sprinter_web_v1), { scores: { '60:0': [6.76], '400h:5': [45.58] }, runs: { '60': [43.57] } });
  assert.deepEqual(JSON.parse(lu.sprinter_history), [{ r: '60', t: 6.76 }]);
  assert.equal(lu.sprinter_legende_v1, donnees.sprinter_legende_v1);
  assert.deepEqual(JSON.parse(db.sqlite.prepare('SELECT donnees FROM profils').get().donnees), lu);
});

test('60 m : historique, classement, monde et stade resistent aux anciens envois', async () => {
  const db = baseD1();
  const appel = async (url, corps) => {
    const req = new Request('https://x' + url, corps ? { method: 'POST', body: JSON.stringify(corps) } : {});
    const res = await worker.fetch(req, { DB: db }, { waitUntil() {}, passThroughOnException() {} });
    return res.json();
  };
  const course = { race_key: '60', device_id: 'a'.repeat(32), name: 'Ana', stade: 'salle', mode: 'campaign', level_idx: 0 };
  await appel('/leaderboard?race=60');
  await appel('/race', { ...course, time_ms: 6487 });
  assert.ok((await appel('/race', { ...course, time_ms: 5575 })).error);
  assert.ok((await appel('/submit', { ...course, time_ms: 43567, best_split_ms: 5575 })).error);
  assert.equal(db.sqlite.prepare('SELECT COUNT(*) n FROM races').get().n, 1);
  db.sqlite.exec('UPDATE races SET time_ms = 5575');
  await recalculerRecords(db, { epreuves: ['60'] });
  assert.equal((await appel('/leaderboard?race=60')).entries[0].best_split_ms, 6487);
  const titres = await appel('/records?race=60&stade=salle');
  assert.equal(titres.monde.ms, 6487);
  assert.equal(titres.stade.ms, 6487);
});
