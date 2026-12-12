// Un defi, plusieurs releveurs (12/12/2026) : le mot et la reponse visent la rencontre de celui qui ecrit.
// Le cas de l'auteur : le defi DPGXNV de Simi, deja releve (et perdu) par un autre joueur ;
// l'auteur gagne, et se voyait refuser son mot — « seul le vainqueur laisse un mot ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureDuelTables } from '../src/duels.js';
import { poserMot, poserReponse } from '../src/mot.js';

async function preparer() {
  const db = baseD1();
  await ensureDuelTables(db);
  db.sqlite.exec(`CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, owner_device TEXT)`);
  db.sqlite.exec(`INSERT INTO challenges VALUES ('DPGXNV', 'appareil-simi')`);
  const ligne = (adv, issue, t) => db.sqlite.prepare(
    `INSERT INTO duel_results (challenge_id, opponent_key, opponent_name, challenger_key, challenger_ms, opponent_ms, outcome, created_at)
     VALUES ('DPGXNV', ?, ?, 'simi', 7060, ?, ?, ?)`).run(adv, adv.toUpperCase(), issue === 'opponent' ? 6970 : 7200, issue, t);
  ligne('autre', 'challenger', 1000);   // Simi bat un premier releveur
  ligne('moi', 'opponent', 2000);       // puis l'auteur bat Simi
  return db;
}

test('le vainqueur depose son mot meme si une autre rencontre du defi est lue en premier', async () => {
  const db = await preparer();
  const r = await poserMot(db, { id: 'DPGXNV', cle: 'moi', texte: 'T es chaud !!', contre: 'Simi' });
  assert.equal(r.erreur, undefined, r.erreur);
  assert.equal(r.rencontre.opponent_key, 'moi');
  const rows = db.sqlite.prepare(`SELECT opponent_key, mot FROM duel_results ORDER BY created_at`).all().map(x => ({ ...x }));
  // le mot ne se pose QUE sur sa rencontre
  assert.deepEqual(rows, [{ opponent_key: 'autre', mot: null }, { opponent_key: 'moi', mot: 'T es chaud !!' }]);
  assert.equal((await poserMot(db, { id: 'DPGXNV', cle: 'moi', texte: 'encore' })).deja, true);
});

test('le lanceur vainqueur depose sur sa victoire, celui qui a perdu est refuse', async () => {
  const db = await preparer();
  const s = await poserMot(db, { id: 'DPGXNV', cle: 'simi', texte: 'Trop facile' });
  assert.equal(s.rencontre.opponent_key, 'autre');
  assert.equal((await poserMot(db, { id: 'DPGXNV', cle: 'autre', texte: 'non' })).erreur, 'seul le vainqueur laisse un mot');
  assert.equal((await poserMot(db, { id: 'DPGXNV', cle: 'inconnu', texte: 'non' })).erreur, 'seul le vainqueur laisse un mot');
  assert.equal((await poserMot(db, { id: 'XXXXXX', cle: 'moi', texte: 'non' })).erreur, 'duel introuvable');
});

test('la reponse du perdant va sur sa rencontre', async () => {
  const db = await preparer();
  await poserMot(db, { id: 'DPGXNV', cle: 'moi', texte: 'GG' });
  // Simi a perdu contre moi (et gagne contre autre) : il repond au mot recu
  const r = await poserReponse(db, { id: 'DPGXNV', cle: 'simi', deviceId: 'appareil-simi', reponse: 'r_bien' });
  assert.equal(r.erreur, undefined, r.erreur);
  assert.equal(r.gagnant.cle, 'moi');
  const rows = db.sqlite.prepare(`SELECT opponent_key, reponse FROM duel_results ORDER BY created_at`).all().map(x => ({ ...x }));
  assert.deepEqual(rows, [{ opponent_key: 'autre', reponse: null }, { opponent_key: 'moi', reponse: 'r_bien' }]);
  assert.equal((await poserReponse(db, { id: 'DPGXNV', cle: 'moi', deviceId: 'x', reponse: 'r_bien' })).erreur, 'seul le perdant repond');
});
