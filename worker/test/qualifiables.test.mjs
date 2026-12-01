// La liste des qualifiables : la portee suit l'echelon de l'edition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { listeSelection } from '../src/championnats.js';
import { ensureDuelTables } from '../src/duels.js';

async function peupler(db) {
  await ensureDuelTables(db);
  await listeSelection(db, 'x'); // cree les tables du championnat
  const now = Date.now();
  const joueurs = [];
  for (let i = 0; i < 40; i++) joueurs.push([`fr${i}`, 'FR', 'EU', 100 - i]);
  for (let i = 0; i < 10; i++) joueurs.push([`es${i}`, 'ES', 'EU', 200 - i]);
  for (let i = 0; i < 5; i++) joueurs.push([`us${i}`, 'US', 'NA', 300 - i]);
  for (const [k, pays, cont, lp] of joueurs) {
    await db.prepare(`INSERT INTO player_pays (name_key, pays, continent, source, vu_le) VALUES (?,?,?,?,?)`)
      .bind(k, pays, cont, 'test', now).run();
    await db.prepare(`INSERT INTO duel_players (name_key, name, epreuve, mmr, palier, lp, wins, losses, draws, updated_at)
                      VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(k, k.toUpperCase(), '60s', 1200, 5, lp, 1, 0, 0, now).run();
  }
  return now;
}

async function edition(db, id, echelon, zone) {
  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, cloture, phase, etat, cree_le)
                    VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(id, echelon, zone, '60s', Date.now() + 9e8, Date.now() + 5e8, 'series', 'annoncee', Date.now()).run();
}

test('national : rang dans le pays, liste des qualifiables', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'fr-1', 'national', 'FR');
  const r = await listeSelection(db, 'fr1');
  assert.equal(r.portee, 'national');
  assert.equal(r.moi.rangZone, 2);
  assert.equal(r.moi.total, 40);
  assert.equal(r.moi.rangSelection, 2);
  assert.ok(r.lignes.every(l => l.pays === 'FR'));
  assert.equal(r.lignes.filter(l => l.retenu).length, r.places);
  assert.ok(r.lignes.find(l => l.moi).rang === 2);
  assert.ok(!('force' in r.lignes[0]) && !('cle' in r.lignes[0]));
});

test('continental : rang sur le continent', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'eu-1', 'continental', 'EU');
  const r = await listeSelection(db, 'fr1', 'eu-1');
  assert.equal(r.portee, 'continental');
  assert.equal(r.moi.rangZone, 12); // 10 espagnols devant
  assert.equal(r.moi.total, 50);
});

test('mondial : rang mondial', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'w-1', 'mondial', 'MONDE');
  const r = await listeSelection(db, 'fr1', 'w-1');
  assert.equal(r.portee, 'mondial');
  assert.equal(r.moi.rangZone, 17);
  assert.equal(r.moi.total, 55);
});
