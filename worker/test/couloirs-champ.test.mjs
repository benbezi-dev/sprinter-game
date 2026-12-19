import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordreDesCouloirs } from '../src/couloirs-champ.js';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureChampTables, contexteCourse } from '../src/championnats.js';

const ed = '8FSNUVQP';
const partants = [2, 5, 6, 7, 8, 12, 24, 9].map(rang_duel => ({
  rang_duel, name_key: rang_duel === 9 ? 'lab1' : rang_duel === 6 ? 'simi' : 'joueur' + rang_duel,
}));

test('Le dernier ajout ne deplace aucun des sept partants, meme en salle', async () => {
  const db = baseD1();
  await ensureChampTables(db);
  await db.exec(`
    INSERT INTO champ_editions (id,echelon,zone,epreuve,debut,phase,etat,cree_le)
    VALUES ('8FSNUVQP','national','FR','60',1797638400000,'demies','ouverte',0);`);
  for (const p of partants) await db.prepare(
    "INSERT INTO champ_partants(edition,name_key,nom,rang_duel,phase,course) VALUES (?,?,?,?,'demies',1)"
  ).bind(ed,p.name_key,p.name_key,p.rang_duel).run();
  const salle = await contexteCourse(db,ed,'demies',1);
  assert.deepEqual(salle.grille.map(g=>[g.cle,g.couloir]),partants.map((p,i)=>[p.name_key,i+1]));
});

test('Les autres courses conservent leur ordre, y compris les series deja courues', () => {
  for(const args of [[ed,'series',1],[ed,'series',7],[ed,'demies',2],[ed,'finale',1],['autre','demies',1]]) {
    assert.deepEqual([...partants].sort(ordreDesCouloirs(...args)).map(p=>p.rang_duel),[2,5,6,7,8,9,12,24]);
  }
});
