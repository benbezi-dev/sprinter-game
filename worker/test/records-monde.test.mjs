// Records du pays, du continent, du monde et du stade (records-monde.js).
// node worker/test/records-monde.test.mjs
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';

const worker = (await import('../src/index.js')).default;
const db = baseD1();
const env = { DB: db, DB_TEST: baseD1() };
const ctx = { waitUntil() {}, passThroughOnException() {} };
const appel = async (u, corps) => (await worker.fetch(new Request('https://x' + u, corps
  ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corps) }
  : undefined), env, ctx)).json();
const dev = (c) => c.repeat(32);
const course = (device_id, name, ms, stade = 'day') => appel('/race', {
  device_id, name, race_key: '100', time_ms: ms, mode: 'oneshot', level_idx: 0, stade });

await appel('/leaderboard?race=100'); // cree les tables, comme en production
await appel('/records?race=100');     // et celles des pays
const drapeau = (nom, pays, continent) => db.sqlite.prepare(
  `INSERT INTO player_pays (name_key, pays, continent, source, vu_le) VALUES (?, ?, ?, 'choix', 0)`
).run(nom.toLowerCase(), pays, continent);
drapeau('Lea', 'FR', 'EU');
drapeau('Hans', 'DE', 'EU');
drapeau('Ama', 'GH', 'AF');

// Le premier chrono d'un pays vierge est son record — et celui du monde, la base etant vide.
let r = await course(dev('a'), 'Lea', 9800);
assert.deepEqual(r.titres?.titres, ['monde', 'continent', 'pays'], JSON.stringify(r));
assert.equal(r.record_stade?.stade, 'day', 'premier chrono du stade');

// Hans (DE) fait mieux : records du monde, d'Europe, d'Allemagne ; et du stade.
r = await course(dev('b'), 'Hans', 9700);
assert.deepEqual(r.titres.titres, ['monde', 'continent', 'pays']);
assert.equal(r.record_stade.ancien.nom, 'Lea');

// Lea s'ameliore sans battre Hans : record de France seulement, pas du stade.
r = await course(dev('a'), 'Lea', 9750);
assert.deepEqual(r.titres.titres, ['pays']);
assert.equal(r.record_stade, null);

// Ama (GH) : records du Ghana et d'Afrique, pas du monde ; sur un autre stade, record du stade.
r = await course(dev('c'), 'Ama', 9720, 'cyber');
assert.deepEqual(r.titres.titres, ['continent', 'pays']);
assert.equal(r.record_stade.stade, 'cyber');

// Une egalite n'est pas un record.
r = await course(dev('c'), 'Ama', 9720, 'cyber');
assert.equal(r.titres, null);
assert.equal(r.record_stade, null);

// Sans drapeau, on peut battre le monde — et rien d'autre.
r = await course(dev('d'), 'Zed', 9600);
assert.deepEqual(r.titres.titres, ['monde']);

// Un appareil anonyme ne prend aucun record, ni du stade.
r = await course(dev('e'), 'Anonyme', 9000);
assert.equal(r.titres, null);
assert.equal(r.record_stade, null);

// Un temps moins bon que son record sur un autre appareil ne refait pas le record du monde.
r = await course(dev('f'), 'Zed', 9650, 'or');
assert.equal(r.titres, null, 'Zed detient deja le record a 9,60');
assert.equal(r.record_stade?.stade, 'or', 'mais c\'est le premier chrono du Stade d\'Or');

// Lecture pour un joueur.
const lea = await appel('/records?race=100&nom=Lea&stade=day');
assert.equal(lea.monde.nom, 'Zed');
assert.equal(lea.monde.ms, 9600);
assert.deepEqual([lea.continent.code, lea.continent.nom, lea.continent.ms], ['EU', 'Hans', 9700]);
assert.deepEqual([lea.pays.code, lea.pays.nom, lea.pays.ms], ['FR', 'Lea', 9750]);
assert.deepEqual([lea.stade.stade, lea.stade.nom, lea.stade.ms], ['day', 'Zed', 9600]);

// Un stade sans record rend sa cle, sans chrono.
const vide = await appel('/records?race=100&stade=plage');
assert.deepEqual(vide.stade, { stade: 'plage' });
assert.equal(vide.pays, null);

// Le tableau entier.
const t = await appel('/records/tableau?race=100');
assert.deepEqual(t.nationaux.map(n => `${n.pays}:${n.nom}:${n.ms}`), ['DE:Hans:9700', 'GH:Ama:9720', 'FR:Lea:9750']);
assert.deepEqual(t.continentaux.map(c => `${c.continent}:${c.nom}`), ['EU:Hans', 'AF:Ama']);
assert.deepEqual(t.stades.map(s => `${s.stade}:${s.nom}:${s.ms}`), ['day:Zed:9600', 'or:Zed:9650', 'cyber:Ama:9720']);

// Un stade invalide est ignore, la course passe.
r = await course(dev('a'), 'Lea', 9500, 'pas un stade!');
assert.equal(r.ok, true);
assert.equal(r.record_stade, null);
assert.deepEqual(r.titres.titres, ['monde', 'continent', 'pays']);

console.log('records-monde : ok');
