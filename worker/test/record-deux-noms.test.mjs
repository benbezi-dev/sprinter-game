// Un appareil qui change de nom : le record du nouveau nom doit suivre ses courses.
import assert from 'node:assert/strict';
import { recordDuJoueur, noterRecord } from '../src/records.js';
import { baseD1 } from './d1-sqlite.mjs';

const db = baseD1();
db.sqlite.exec(`
  CREATE TABLE scores (device_id TEXT, race_key TEXT, name TEXT, time_ms INTEGER,
    best_split_ms INTEGER, updated_at INTEGER, PRIMARY KEY (device_id, race_key));
  CREATE TABLE races (id INTEGER PRIMARY KEY, device_id TEXT, name_key TEXT, name TEXT,
    race_key TEXT, time_ms INTEGER, mode TEXT, level_idx INTEGER, created_at INTEGER);
  INSERT INTO scores VALUES ('A', '60', 'Autre', 43567, 6762, 1);
  INSERT INTO scores VALUES ('B', '60', 'Lab1', 1200000, 6933, 1);
  INSERT INTO races (device_id, name_key, name, race_key, time_ms, mode, level_idx, created_at)
    VALUES ('A', 'lab1', 'Lab1', '60', 6829, 'oneshot', 4, 2),
  -- Sur son propre appareil, une course que scores n'a pas retenue (remise a
  -- zero, comme les haies de novembre) : elle ne doit pas revenir.
           ('B', 'lab1', 'Lab1', '60', 6000, 'oneshot', 4, 3);
`);

// La ligne de l'appareil A appartient a « Autre » : noterRecord n'ecrit rien.
const n = await noterRecord(db, { deviceId: 'A', epreuve: '60', nom: 'Lab1', valeur: 6829 });
assert.equal(n.record, false);

const r = await recordDuJoueur(db, 'lab1', '60');
assert.equal(r.record_ms, 6829, 'le 6,829 couru sous Lab1 est son record');
assert.equal(r.rang, 2, 'un seul joueur devant (Autre, 6,762)');

// Sans course meilleure dans l'historique, rien ne change.
const r2 = await recordDuJoueur(db, 'autre', '60');
assert.equal(r2.record_ms, 6762);
console.log('record-deux-noms : ok');

// --- Le classement et le rang, par la route du worker.
const worker = (await import('../src/index.js')).default;
const db2 = baseD1();
const env = { DB: db2, DB_TEST: baseD1() };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const get = async (u) => (await worker.fetch(new Request('https://x' + u), env, ctx)).json();
await get('/leaderboard?race=60'); // cree les tables
db2.sqlite.exec(`
  INSERT INTO scores (device_id, race_key, name, time_ms, best_split_ms, updated_at, trace)
    VALUES ('A', '60', 'Autre', 43567, 6762, 1, '[[0,0],[1,1]]'),
           ('B', '60', 'Lab1', 1200000, 6933, 1, '[[0,0],[1,1]]'),
           ('C', '60', 'Milieu', 1200000, 6850, 1, NULL);
  INSERT INTO races (device_id, name_key, name, race_key, time_ms, mode, level_idx, created_at)
    VALUES ('A', 'lab1', 'Lab1', '60', 6808, 'oneshot', 4, 2),
           ('Z', 'nouveau', 'Nouveau', '60', 6500, 'oneshot', 4, 3),
           ('B', 'lab1', 'Lab1', '60', 6000, 'oneshot', 4, 4),
           ('C', 'milieu', 'Milieu', '60', 6100, 'oneshot', 4, 5);
`);
const lb = await get('/leaderboard?race=60');
const noms = lb.entries.map(e => `${e.name}:${e.best_split_ms}:${e.has_ghost}`);
assert.deepEqual(noms, ['Autre:6762:true', 'Lab1:6808:false', 'Milieu:6850:false'],
  'Lab1 remonte a 6,808 ; un nom absent du classement n\'y entre pas');
const run = await get('/leaderboard?race=60&by=run');
assert.equal(run.entries.length, 1, 'le classement des parcours ne bouge pas');
const rec = await get('/record?nom=Lab1&race=60');
assert.equal(rec.record_ms, 6808); assert.equal(rec.rang, 2);
const rec2 = await get('/record?nom=Milieu&race=60');
assert.equal(rec2.rang, 3, 'Milieu passe derriere Lab1');
console.log('classement deux noms : ok');
