// Les prives de SprinterGame a une liste de joueurs (21/12/2026).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import {baseD1} from './d1-sqlite.mjs';
import {ensureModerationTables} from '../src/moderation.js';
import {ensureTchatTables,lire} from '../src/tchat-marques.js';

test('Prives de SprinterGame : cle a part, un message par nom, lu par lui seul', async () => {
  const DB = baseD1();
  await ensureTchatTables(DB);
  await ensureModerationTables(DB);
  await DB.exec(`CREATE TABLE players(name_key TEXT PRIMARY KEY, name TEXT, code TEXT, created_at INTEGER);
     INSERT INTO players VALUES('ana','Ana','abc',0),('bob','Bob','bbc',0),('cle','Cle','cbc',0);
     CREATE TABLE player_devices(name_key TEXT,device_id TEXT,added_at INTEGER,PRIMARY KEY(name_key,device_id));
     INSERT INTO player_devices VALUES('ana','appareil-ana',0),('bob','appareil-bob',0);`);
  const env = {DB, OFFICIEL_PRIVES_CLE: 'prives-fictif-123456'};
  const sonne = [];
  const appel = (body, h = {}) => worker.fetch(new Request('https://local.test/marques/tchat/officiel/prives',
    {method: 'POST', body: JSON.stringify(body), headers: {'Content-Type': 'application/json', ...h}}), env,
    {waitUntil: p => sonne.push(p)});
  assert.equal((await appel({pour: ['Ana'], texte: 'x'})).status, 403);
  assert.equal((await appel({pour: ['Ana'], texte: 'x'}, {'X-Sprinter-Prives': 'mauvaise-cle-123456'})).status, 403);
  const ok = {'X-Sprinter-Prives': env.OFFICIEL_PRIVES_CLE};
  assert.equal((await appel({pour: [], texte: 'x'}, ok)).status, 400);
  const r = await appel({pour: ['Ana', 'Bob', 'Inconnu'], texte: 'Course a 21 h : https://sprinter-game.com'}, ok);
  assert.equal(r.status, 200);
  const {envois} = await r.json();
  assert.deepEqual(envois.map(e => [e.nom, e.status]), [['Ana', 200], ['Bob', 200], ['Inconnu', 404]]);
  assert.ok(envois[0].sonne && envois[1].sonne);
  const lignes = (await DB.prepare('SELECT auteur_key, pour_key, prive, texte FROM marques_tchat').all()).results;
  assert.equal(lignes.length, 2);
  assert.ok(lignes.every(l => l.auteur_key === 'sprintergame' && l.prive === 1 && l.texte.includes('sprinter-game.com')));
  const ana = await lire(DB, {cleLecteur: 'ana'}), cle = await lire(DB, {cleLecteur: 'cle'});
  const tous = o => JSON.stringify(o);
  assert.ok(tous(ana).includes('sprinter-game.com'), 'Ana lit le sien');
  assert.ok(!tous(cle).includes('sprinter-game.com'), 'un autre ne lit rien');
  assert.equal(sonne.length, 1);
});
