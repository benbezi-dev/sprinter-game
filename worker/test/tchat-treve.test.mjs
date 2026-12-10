// Le feu de camp de la Treve (tchat-treve.js) : qui ecrit, qui lit quel salon, le filtre, les cadences, le signalement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureTables } from '../src/noel-equipes.js';
import { poster, lire, signaler } from '../src/tchat-treve.js';
import { trancher } from '../src/moderation.js';

const EV = 'noel-equipes-2026';
async function preparer() {
  const db = baseD1();
  await ensureTables(db);
  // a0, a1 : clan 0 ; b0 : clan 1 ; x : pas de clan
  for (const [k, e] of [['a0', 0], ['a1', 0], ['b0', 1]]) {
    db.sqlite.exec(`INSERT INTO noel_eq_membres (evenement, name_key, name, equipe, arrivee) VALUES ('${EV}', '${k}', '${k.toUpperCase()}', ${e}, 1)`);
  }
  return db;
}
const ecrire = (db, k, salon, texte, maintenant) => poster(db, { ev: EV, auteurKey: k, auteurName: k.toUpperCase(), salon, texte, maintenant });

test('un membre ecrit dans les deux salons ; un non-membre, dans le commun seulement', async () => {
  const db = await preparer();
  assert.equal((await ecrire(db, 'a0', 'tous', 'GG les Sapins', 1_000_000)).status, 200);
  assert.equal((await ecrire(db, 'a0', 'clan', 'On est en retard, on court !', 1_010_000)).status, 200);
  // sans clan : le commun oui, sans couleur ; le salon d'un clan non
  const x = await ecrire(db, 'x', 'tous', 'coucou', 1_020_000);
  assert.equal(x.status, 200);
  assert.equal(x.corps.message.equipe, -1);
  assert.equal((await ecrire(db, 'x', 'clan', 'coucou', 1_025_000)).status, 409);
  assert.equal((await ecrire(db, 'a0', 'salle', 'x', 1_030_000)).status, 400);
});

test('le salon d un clan ne se lit que par ses membres', async () => {
  const db = await preparer();
  await ecrire(db, 'a0', 'tous', 'Pour les Braises', 1_000_000);
  await ecrire(db, 'a0', 'clan', 'Secret du clan', 1_010_000);
  const a1 = await lire(db, { ev: EV, cleLecteur: 'a1' });
  assert.deepEqual(a1.clan.map(m => m.texte), ['Secret du clan']);
  assert.equal(a1.tous.length, 1);
  const b0 = await lire(db, { ev: EV, cleLecteur: 'b0' });
  assert.equal(b0.clan.length, 0);
  assert.equal(b0.tous[0].name, 'A0');
  const anonyme = await lire(db, { ev: EV, cleLecteur: null });
  assert.equal(anonyme.clan.length, 0);
  assert.equal(anonyme.tous.length, 1);
  // la suite seulement
  assert.equal((await lire(db, { ev: EV, cleLecteur: 'a1', depuis: a1.clan[0].id })).clan.length, 0);
});

test('le filtre et les cadences', async () => {
  const db = await preparer();
  assert.equal((await ecrire(db, 'a0', 'tous', 'va sur www.exemple.com', 1_000_000)).status, 422);
  assert.equal((await ecrire(db, 'a0', 'tous', 'un', 2_000_000)).status, 200);
  assert.equal((await ecrire(db, 'a0', 'tous', 'deux', 2_000_500)).status, 429);
  for (let i = 1; i < 8; i++) assert.equal((await ecrire(db, 'a0', 'tous', `m${i}`, 2_000_000 + i * 2500)).status, 200);
  assert.equal((await ecrire(db, 'a0', 'tous', 'neuf', 2_000_000 + 8 * 2500)).status, 429);
});

test('signaler puis retirer', async () => {
  const db = await preparer();
  const m = (await ecrire(db, 'a0', 'clan', 'message du clan', 1_000_000)).corps.message;
  assert.equal((await signaler(db, { ev: EV, id: m.id, cleLecteur: 'b0' })).status, 403);
  assert.equal((await signaler(db, { ev: EV, id: m.id, cleLecteur: 'a0' })).status, 400);
  assert.equal((await signaler(db, { ev: EV, id: m.id, cleLecteur: 'a1', motif: 'insulte' })).status, 200);
  const s = db.sqlite.prepare(`SELECT id FROM signalements WHERE duel = ?`).get('tchat-treve:' + m.id);
  assert.ok(s);
  await trancher(db, { id: s.id, verdict: 'retire' });
  assert.equal((await lire(db, { ev: EV, cleLecteur: 'a1' })).clan.length, 0);
});

test('chaque salon a son curseur', async () => {
  const db = await preparer();
  await ecrire(db, 'a0', 'clan', 'du clan', 1_000_000);
  const commun = (await ecrire(db, 'a0', 'tous', 'commun', 1_010_000)).corps.message;
  const r = await lire(db, { ev: EV, cleLecteur: 'a1', depuis: commun.id, depuisClan: 0 });
  assert.deepEqual(r.clan.map(m => m.texte), ['du clan']);
  assert.equal(r.tous.length, 0);
});

test('280 caracteres, pas un de plus', async () => {
  const db = await preparer();
  assert.equal((await ecrire(db, 'a0', 'tous', 'a'.repeat(280), 1_000_000)).status, 200);
  assert.equal((await ecrire(db, 'a0', 'tous', 'a'.repeat(281), 1_010_000)).status, 422);
});
