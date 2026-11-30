// Un appareil, deux noms : chaque nom a sa ligne de record et sa place au
// classement. node worker/test/record-deux-noms.test.mjs
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';

const worker = (await import('../src/index.js')).default;
const db = baseD1();
const env = { DB: db, DB_TEST: baseD1() };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const appel = async (u, corps) => (await worker.fetch(new Request('https://x' + u, corps
  ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }
  : undefined), env, ctx)).json();
const A = 'a'.repeat(32), B = 'b'.repeat(32);
const course = (device_id, name, ms) => appel('/race', {
  device_id, name, race_key: '60', time_ms: ms, mode: 'oneshot', level_idx: 4 });

await appel('/leaderboard?race=60'); // cree les tables, comme en production

// L'appareil A court d'abord sous « Autre », puis sous « Lab1 ».
await course(A, 'Autre', 6762);
await course(A, 'Lab1', 6900);
await course(A, 'Lab1', 6829);
// Lab1 a aussi un autre appareil, moins bon.
await course(B, 'Lab1', 6933);

let rec = await appel('/record?nom=Lab1&race=60');
assert.equal(rec.record_ms, 6829, 'le 6,829 couru sous Lab1 sur l\'appareil de « Autre »');
assert.equal(rec.rang, 2);
rec = await appel('/record?nom=Autre&race=60');
assert.equal(rec.record_ms, 6762, '« Autre » garde son record');

let lb = (await appel('/leaderboard?race=60')).entries.map(e => `${e.name}:${e.best_split_ms}`);
assert.deepEqual(lb, ['Autre:6762', 'Lab1:6829']);

// Un nom tout neuf sur un appareil deja pris entre au classement.
await course(B, 'Clem', 6700);
lb = (await appel('/leaderboard?race=60')).entries.map(e => `${e.name}:${e.best_split_ms}`);
assert.deepEqual(lb, ['Clem:6700', 'Autre:6762', 'Lab1:6829']);

// Une carriere finie sous Lab1 sur l'appareil A ne renomme plus la ligne de « Autre ».
const sub = await appel('/submit', { device_id: A, race_key: '60', name: 'Lab1', time_ms: 43000, best_split_ms: 6810 });
assert.ok(!sub.error, JSON.stringify(sub));
rec = await appel('/record?nom=Autre&race=60');
assert.equal(rec.record_ms, 6762, '/submit sous Lab1 ne prend pas la ligne de « Autre »');
rec = await appel('/record?nom=Lab1&race=60');
assert.equal(rec.record_ms, 6810);

// Le recalcul ne donne plus le meilleur chrono de l'appareil au dernier nom.
db.sqlite.exec(`DELETE FROM scores WHERE device_id LIKE '%~%'`);
await course(A, 'Autre', 7000); // « Autre » redevient le dernier nom de A
const { recalculerRecords } = await import('../src/records.js');
await recalculerRecords(db, { epreuves: ['60'], creer: true });
rec = await appel('/record?nom=Autre&race=60');
assert.equal(rec.record_ms, 6762);
rec = await appel('/record?nom=Lab1&race=60');
assert.equal(rec.record_ms, 6829, 'recalcul : Lab1 retrouve ses courses de l\'appareil A');

// Les haies annulees (COURSES_ANNULEES_AVANT) ne reviennent jamais par le recalcul.
db.sqlite.exec(`
  INSERT INTO races (device_id, name_key, name, race_key, time_ms, mode, level_idx, created_at)
    VALUES ('${B}', 'kin', 'Kin', '110h', 11412, 'oneshot', 4, ${Date.UTC(2026, 10, 1, 17)}),
           ('${B}', 'kin', 'Kin', '110h', 13475, 'oneshot', 4, ${Date.UTC(2026, 10, 23, 17)});
`);
const bilan = await recalculerRecords(db, { epreuves: ['110h'], creer: true });
rec = await appel('/record?nom=Kin&race=110h');
assert.equal(rec.record_ms, 13475, 'le 11,41 du 1er novembre ne revient pas');
assert.equal(bilan.crees, 1);
console.log('record-deux-noms : ok');
