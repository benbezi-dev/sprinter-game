import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureChampTables } from '../src/championnats.js';
import { ensureDuelTables } from '../src/duels.js';
import { tribunes, profilPublic } from '../src/tribunes.js';

const ed='8FSNUVQP', fin=Date.parse('2026-12-20T22:00:00+01:00');
async function base() {
  const db = baseD1();
  await ensureChampTables(db);
  await ensureDuelTables(db);
  await db.exec(`INSERT INTO champ_editions (id,echelon,zone,epreuve,debut,phase,etat,cree_le)
    VALUES ('8FSNUVQP','national','FR','60',1797638400000,'series','ouverte',0);
    INSERT INTO champ_partants(edition,name_key,nom,phase,course,sorti_en) VALUES
    ('8FSNUVQP','a','A','series',1,NULL),('8FSNUVQP','b','B','series',2,NULL),('8FSNUVQP','c','C','series',1,'series');
    INSERT INTO duel_players(name_key,name,epreuve,mmr,palier,lp,wins,losses,draws,updated_at) VALUES
    ('a','A','60',1011,5,50,5,2,1,1),('z','Z','60',1700,8,90,7,0,0,1),('a','A','100',2000,11,45,46,3,1,1);
    INSERT INTO champ_medailles(echelon,zone,name_key,nom,place,edition,obtenu_le,expire_le)
    VALUES ('national','FR','a','A',2,'passee',1,2);
    CREATE TABLE scores(name TEXT, race_key TEXT, best_split_ms INTEGER);
    INSERT INTO scores VALUES ('A','60',6415),('a','60',6310),('A','60',0),('A','100',9820);`);
  return db;
}
test('Un choix par jeton, modifiable, sans effet sur la course', async () => {
  const db = await base();
  const voter=(athlete, j='a', t=fin-1)=>tribunes(db,ed,{athlete,jeton:j.repeat(64)},t);
  assert.equal((await tribunes(db,ed,null,fin-1)).fin,fin);
  await voter('a'); await voter('a');
  assert.deepEqual((await voter('b')).votes,[{name_key:'b',voix:1}]);
  assert.deepEqual((await voter('b','b')).votes,[{name_key:'b',voix:2}]);
  assert.equal((await voter('c')).code,409);
  assert.equal((await voter('z')).code,409);
  assert.equal((await voter('a','a',fin)).code,409);
  assert.equal((await voter('a','z')).code,400);
  assert.equal((await db.prepare('SELECT count(*) n FROM champ_resultats').first()).n,0);
  await db.exec("UPDATE champ_editions SET etat='terminee'");
  assert.equal((await voter('b')).code,409);
  assert.deepEqual((await tribunes(db,ed)).votes,[{name_key:'b',voix:2}]);
});
test('Statistiques publiques des partants, rang global et meilleur chrono de la distance',async()=>{
  const db=await base();
  const a=await profilPublic(db,ed,'a');
  assert.equal(a.rang,2); assert.equal(a.record,6310);
  assert.deepEqual(a.bilan,{v:5,n:1,d:2});
  assert.equal(a.palmares[0].place,2); assert.equal(a.palmares[0].n,1);
  assert.equal(a.mmr,undefined);
  const b=await profilPublic(db,ed,'b');
  assert.equal(b.rang,null); assert.equal(b.record,null); assert.deepEqual(b.palmares,[]);
  assert.equal(await profilPublic(db,ed,'z'),null);
});
