// Les reglages de notifications par appareil (21/12/2026).
import {test} from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import {baseD1} from './d1-sqlite.mjs';
import {filtrerAppareils, categorieDe, poserCoupes} from '../src/notif-reglages.js';

const A = 'a'.repeat(32), B = 'b'.repeat(32), C = 'c'.repeat(32);

test('Familles : chaque type a la sienne, les demandes du joueur aucune', () => {
  assert.equal(categorieDe('marques_tchat'), 'tchat');
  assert.equal(categorieDe('record_battu'), 'classement');
  assert.equal(categorieDe('annonce'), 'annonces');
  assert.equal(categorieDe('annonce', 'championnats'), 'championnats');
  assert.equal(categorieDe('recuperation'), null);
});

test('Filtre : une famille coupee, ou tout, retire l appareil ; le reste passe', async () => {
  const DB = baseD1();
  assert.deepEqual(await filtrerAppareils(DB, [A, B], 'marques_tchat'), [A, B], 'sans table, tout passe');
  await poserCoupes(DB, A, ['tchat', 'inventee']);
  await poserCoupes(DB, B, ['tout']);
  assert.deepEqual(await filtrerAppareils(DB, [A, B, C], 'marques_tchat'), [C]);
  assert.deepEqual(await filtrerAppareils(DB, [A, B, C], 'record_battu'), [A, C]);
  assert.deepEqual(await filtrerAppareils(DB, [A, B, C], 'annonce', 'championnats'), [A, C]);
  assert.deepEqual(await filtrerAppareils(DB, [A, B, C], 'recuperation'), [A, C]);
});

test('Route /notifications/reglages : lire, poser, refuser un appareil invalide', async () => {
  const DB = baseD1();
  const env = {DB};
  const appel = (m, chemin, body) => worker.fetch(new Request('https://local.test' + chemin,
    {method: m, body: body && JSON.stringify(body), headers: {'Content-Type': 'application/json'}}), env, {waitUntil: () => {}});
  assert.equal((await appel('GET', '/notifications/reglages?device_id=x')).status, 400);
  assert.deepEqual((await (await appel('GET', '/notifications/reglages?device_id=' + A)).json()).coupes, []);
  const r = await (await appel('POST', '/notifications/reglages', {device_id: A, coupes: ['tchat', 'championnats', 'nimporte']})).json();
  assert.deepEqual(r.coupes.sort(), ['championnats', 'tchat']);
  assert.deepEqual((await (await appel('GET', '/notifications/reglages?device_id=' + A)).json()).coupes.sort(), ['championnats', 'tchat']);
  await appel('POST', '/notifications/reglages', {device_id: A, coupes: []});
  assert.deepEqual((await (await appel('GET', '/notifications/reglages?device_id=' + A)).json()).coupes, []);
});
