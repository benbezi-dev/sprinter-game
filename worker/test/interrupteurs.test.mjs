// Les interrupteurs du jeu (23/12/2026) : lus par tous, changes avec la cle d'administration seulement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { baseD1 } from './d1-sqlite.mjs';

const ctx = { waitUntil() {}, passThroughOnException() {} };
const appel = async (env, corps, entetes = {}) => {
  const r = await worker.fetch(new Request('https://x/interrupteurs', corps === undefined ? { headers: entetes }
    : { method: 'POST', body: typeof corps === 'string' ? corps : JSON.stringify(corps), headers: { 'Content-Type': 'application/json', ...entetes } }), env, ctx);
  return { statut: r.status, garde: r.headers.get('Cache-Control'), origine: r.headers.get('Access-Control-Allow-Origin'), d: await r.json() };
};

test('Sans choix fait : MON VISAGE reste sur les versions de test', async () => {
  const r = await appel({ DB: baseD1() });
  assert.equal(r.statut, 200);
  assert.deepEqual(r.d, { visage: { position: 'test', change_le: null } });
  assert.equal(r.garde, 'no-store');
  assert.equal(r.origine, '*');
});

test('Seule la cle d administration change une position', async () => {
  const env = { DB: baseD1(), ADMIN_CLE: 'cle-du-test' }, admin = { 'X-Sprinter-Admin': 'cle-du-test' };
  assert.equal((await appel(env, { nom: 'visage', position: 'tous' })).statut, 403);
  assert.equal((await appel(env, { nom: 'visage', position: 'tous' }, { 'X-Sprinter-Admin': 'autre' })).statut, 403);
  assert.equal((await appel(env)).d.visage.position, 'test');
  for (const p of ['personne', 'tous', 'test', 'personne']) {
    const r = await appel(env, { nom: 'visage', position: p }, admin);
    assert.equal(r.statut, 200); assert.equal(r.d.visage.position, p); assert.ok(r.d.visage.change_le > 0);
    assert.equal((await appel(env)).d.visage.position, p);
  }
});

test('Un nom, une position ou un corps invalides ne changent rien', async () => {
  const env = { DB: baseD1(), ADMIN_CLE: 'cle-du-test' }, admin = { 'X-Sprinter-Admin': 'cle-du-test' };
  for (const c of [{ nom: 'visage', position: 'oui' }, { nom: 'toString', position: 'tous' }, { nom: 'autre', position: 'tous' }, {}, 'null', '{'])
    assert.equal((await appel(env, c, admin)).statut, 400, JSON.stringify(c));
  assert.equal((await appel(env)).d.visage.position, 'test');
});

test('Une base muette repond 503 : le jeu garde ce qu il savait', async () => {
  const r = await appel({ DB: { prepare() { throw new Error('D1 indisponible'); } } });
  assert.equal(r.statut, 503);
});
