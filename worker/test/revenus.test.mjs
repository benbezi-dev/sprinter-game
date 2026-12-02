// Les revenus : ce qui s'ecrit, ce qui se refuse, ce que le tableau relit.
import assert from 'node:assert/strict';
import { noterRevenu, lireRevenus } from '../src/revenus.js';
import { baseD1 } from './d1-sqlite.mjs';

const db = baseD1();
db.sqlite.exec(`CREATE TABLE visits (day TEXT, device_id TEXT, hits INTEGER, last_at INTEGER, PRIMARY KEY (day, device_id))`);
const NOW = Date.UTC(2026, 11, 2, 12);
db.sqlite.exec(`INSERT INTO visits VALUES ('2026-12-02','a',1,0),('2026-12-02','b',1,0),('2026-12-02','c',1,0)`);

assert.deepEqual(await noterRevenu(db, 'a', { type: 'inconnu' }, NOW), { erreur: 'type inconnu' });
await noterRevenu(db, 'a', { type: 'pub_demandee', lieu: 'reprise', plateforme: 'android' }, NOW);
await noterRevenu(db, 'a', { type: 'pub_vue', lieu: 'reprise', plateforme: 'android' }, NOW);
await noterRevenu(db, 'b', { type: 'pub_demandee', lieu: 'gains', plateforme: 'ios' }, NOW);
await noterRevenu(db, 'b', { type: 'pub_ratee', lieu: 'gains', plateforme: 'ios', detail: '1' }, NOW);
// champs facultatifs invalides : remplaces, la ligne reste
await noterRevenu(db, 'c', { type: 'achat_ok', lieu: 'n importe', plateforme: 'pc', detail: 'a b c' }, NOW);
const l = db.sqlite.prepare(`SELECT lieu, plateforme, detail FROM revenus_evenements WHERE device_id='c'`).get();
assert.deepEqual({ ...l }, { lieu: 'autre', plateforme: 'web', detail: null });

const r = await lireRevenus(db, 30, NOW);
assert.equal(r.parJour.length, 1);
assert.deepEqual(r.parJour[0], { day: '2026-12-02', pubs_demandees: 2, pubs_vues: 1, pubs_ratees: 1, achats: 1, spectateurs: 1, actifs: 3 });
assert.equal(r.payeurs, 1);
assert.deepEqual(r.echecs, [{ raison: '1', n: 1 }]);

// plafond : au-dela de 200 lignes par appareil et par jour, ignore
for (let i = 0; i < 205; i++) await noterRevenu(db, 'z', { type: 'pub_demandee' }, NOW);
assert.equal(db.sqlite.prepare(`SELECT COUNT(*) n FROM revenus_evenements WHERE device_id='z'`).get().n, 200);
console.log('revenus : ok');
