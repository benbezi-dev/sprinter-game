// L'epingle de SprinterGame et les coachs du tchat (tchat-marques.js, 12/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureModerationTables } from '../src/moderation.js';
import { poster, posterOfficiel, lire, epingler, nommerCoach, ensureTchatTables } from '../src/tchat-marques.js';

async function preparer() {
  const db = baseD1();
  db.sqlite.exec(`CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT)`);
  for (const k of ['ana', 'bob']) db.sqlite.exec(`INSERT INTO players VALUES ('${k}', '${k.toUpperCase()}')`);
  await ensureModerationTables(db);
  await ensureTchatTables(db);
  return db;
}

test('SprinterGame epingle un de ses messages ; tout le monde le lit ; un autre le remplace', async () => {
  const db = await preparer();
  const o1 = await posterOfficiel(db, { texte: 'Nouveau ? Les 3 cles : depart, transition, cadence.', maintenant: 1000 });
  const o2 = await posterOfficiel(db, { texte: 'Le tutoriel se rejoue depuis COMMENT JOUER.', maintenant: 2000 });
  const j = await poster(db, { auteurKey: 'ana', auteurName: 'ANA', texte: 'salut', duelOuvert: false, maintenant: 3000 });
  assert.equal((await lire(db, { cleLecteur: 'bob' })).epingle, null);
  assert.equal((await epingler(db, { id: o1.corps.message.id })).status, 200);
  assert.equal((await lire(db, { cleLecteur: 'bob' })).epingle.texte, 'Nouveau ? Les 3 cles : depart, transition, cadence.');
  // meme une lecture « depuis » le rend : il ne depend pas des nouveaux messages
  assert.equal((await lire(db, { cleLecteur: 'bob', depuis: 999 })).epingle.id, o1.corps.message.id);
  await epingler(db, { id: o2.corps.message.id });
  assert.equal((await lire(db, { cleLecteur: 'ana' })).epingle.id, o2.corps.message.id);
  // le message d'un joueur ne s'epingle pas
  assert.equal((await epingler(db, { id: j.corps.message.id })).status, 403);
  assert.equal((await epingler(db, { id: 9999 })).status, 404);
  // retire par la moderation : plus d'epingle
  db.sqlite.exec(`UPDATE marques_tchat SET retire = 1 WHERE id = ${o2.corps.message.id}`);
  assert.equal((await lire(db, { cleLecteur: 'ana' })).epingle, null);
  await epingler(db, { id: o1.corps.message.id });
  assert.equal((await epingler(db, { id: null })).corps.epingle, null);
  assert.equal((await lire(db, { cleLecteur: 'ana' })).epingle, null);
});

test('les coachs : nommes et retires a la main, noms reserves seulement, bannis caches', async () => {
  const db = await preparer();
  assert.deepEqual((await lire(db, { cleLecteur: 'bob' })).coachs, []);
  assert.equal((await nommerCoach(db, { cible: 'ANA' })).status, 200);
  assert.equal((await nommerCoach(db, { cible: 'ana' })).status, 200);   // deux fois : une seule ligne
  assert.deepEqual((await lire(db, { cleLecteur: 'bob' })).coachs, ['ana']);
  assert.equal((await nommerCoach(db, { cible: 'libre' })).status, 404);
  assert.equal((await nommerCoach(db, { cible: 'Sprinter Game' })).status, 400);
  db.sqlite.exec(`INSERT INTO bannis (cle, raison, cree_le) VALUES ('ana', 'x', 1)`);
  assert.deepEqual((await lire(db, { cleLecteur: 'bob' })).coachs, []);
  db.sqlite.exec(`DELETE FROM bannis`);
  await nommerCoach(db, { cible: 'ana', coach: false });
  assert.deepEqual((await lire(db, { cleLecteur: 'bob' })).coachs, []);
});
