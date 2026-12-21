import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureChampTables, cloturerPhase, calendrierDe } from '../src/championnats.js';

// Les trois repechages du 19/12 (8FSNUVQP) : meilleur des deux chronos.
test('repechages 8FSNUVQP : calendrier et meilleur des deux chronos', async () => {
  const db = baseD1();
  await ensureChampTables(db);
  const debut = Date.UTC(2026, 11, 19);
  const cal = calendrierDe('8FSNUVQP', debut, 0, false);
  const h = c => { const r = cal.find(x => x.cle === c); return new Date(r.at).toISOString().slice(11, 16); };
  assert.equal(h('repechage-2230'), '21:30');
  assert.equal(h('repechage-2235'), '21:35');
  assert.equal(h('repechage-2240'), '21:40');
  assert.equal(h('reveal-demies'), '21:50');
  assert.equal(h('demie-1'), '20:00');
  assert.equal(h('demie-2'), '20:15');
  assert.equal(h('finale'), '21:00');

  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, phase, etat, cree_le)
    VALUES ('8FSNUVQP','national','FR','60',?,'series','ouverte',?)`).bind(debut, debut).run();
  const ms = (c, i) => 7000 + c * 10 + i * 50;
  const ins = [];
  for (let c = 1; c <= 4; c++) for (let i = 0; i < 8; i++) {
    const k = `s${c}-${i}`;
    const repe = i >= 2 ? 5 + ((c * 8 + i) % 3) : c;   // les non-directs vont aux repechages
    ins.push(db.prepare(`INSERT INTO champ_partants (edition, name_key, nom, rang_duel, phase, course, tenant)
      VALUES ('8FSNUVQP', ?, ?, ?, 'series', ?, 0)`).bind(k, k, c * 8 + i, repe));
    ins.push(db.prepare(`INSERT INTO champ_resultats (edition, phase, course, name_key, ms, couru_le)
      VALUES ('8FSNUVQP','series',?,?,?,?)`).bind(c, k, ms(c, i), debut));
  }
  await db.batch(ins);
  // Qualifies au chrono en serie : i = 2 et 3 de chaque serie (7110..7240).
  // Le plus lent d'entre eux : s4-3 (7190). Il recourt en 6600.
  // s4-7 (7390, dehors) recourt en 6500 ; s3-6 (7330, dehors) en 6550.
  const rep = [['s4-3', 6600], ['s4-7', 6500], ['s3-6', 6550], ['s1-5', 7900]];
  for (const [k, v] of rep) {
    const p = await db.prepare(`SELECT course FROM champ_partants WHERE name_key = ?`).bind(k).first();
    await db.prepare(`INSERT INTO champ_resultats (edition, phase, course, name_key, ms, couru_le)
      VALUES ('8FSNUVQP','series',?,?,?,?)`).bind(p.course, k, v, debut).run();
  }
  const r = await cloturerPhase(db, '8FSNUVQP', { test: true });
  assert.ok(!r.erreur, JSON.stringify(r));
  const { results } = await db.prepare(
    `SELECT name_key FROM champ_partants WHERE edition = '8FSNUVQP' AND phase = 'demies' AND sorti_en IS NULL`).all();
  const dedans = new Set(results.map(x => x.name_key));
  assert.equal(dedans.size, 16, [...dedans].join(','));
  for (const k of ['s4-3', 's4-7', 's3-6']) assert.ok(dedans.has(k), k + ' devrait etre en demie');
  // Les deux plus lents au chrono de serie sans meilleur repechage sortent : s3-3 (7180) et s2-3 (7170).
  for (const k of ['s3-3', 's2-3', 's1-5']) assert.ok(!dedans.has(k), k + ' ne devrait pas etre en demie');
  for (let c = 1; c <= 4; c++) for (const i of [0, 1, 2]) assert.ok(dedans.has(`s${c}-${i}`), `s${c}-${i}`);
});
