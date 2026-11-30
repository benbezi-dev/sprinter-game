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
    VALUES ('A', 'lab1', 'Lab1', '60', 6829, 'oneshot', 4, 2);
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
