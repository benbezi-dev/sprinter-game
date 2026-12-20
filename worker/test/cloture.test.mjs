import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { creerAcces } from '../src/acces.js';
import { baseD1 } from './d1-sqlite.mjs';

test('Le scrutin de mars ne compte qu’un choix par appareil dans la base de test', async () => {
  const env = { DB: baseD1(), DB_TEST: baseD1() };
  await creerAcces(env.DB, 'Local', 'LOCAL');
  const voter = (stade, device_id = 'appareil-1', code = 'LOCAL', liaisons = env) => worker.fetch(
    new Request('https://local.test/champ/vote-stade-mars-2027', { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Sprinter-Test': code },
      body: JSON.stringify({ stade, device_id }) }), liaisons, { waitUntil() {} });
  assert.equal((await voter('lievin', 'appareil-1', '')).status, 404);
  assert.equal((await voter('lievin', 'appareil-1', 'LOCAL', { DB: env.DB })).status, 404);
  assert.equal((await voter('inconnu')).status, 400);
  assert.equal((await voter('lievin', '')).status, 400);
  for (const stade of ['lievin', 'lievin', 'aubiere']) {
    assert.deepEqual(await (await voter(stade)).json(), { stade });
  }
  assert.equal((await voter('miramas', 'appareil-2')).status, 200);
  assert.deepEqual((await env.DB_TEST.prepare('SELECT stade FROM champ_stade_mars_2027 ORDER BY appareil').all()).results,
    [{ stade: 'aubiere' }, { stade: 'miramas' }]);
  assert.equal(await env.DB.prepare("SELECT name FROM sqlite_master WHERE name='champ_stade_mars_2027'").first(), null);
});
