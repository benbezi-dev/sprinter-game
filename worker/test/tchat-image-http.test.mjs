import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';

const db = baseD1(), env = { DB: db, TCHAT_IMAGES_MODERATION_CLE: 'cle-images-test', ADMIN_CLE: 'admin-test' };
const ctx = { waitUntil() {} };
const request = (path, method = 'GET', body, headers = {}) => worker.fetch(new Request('https://w.example' + path, {
  method, headers: { 'CF-Connecting-IP': '203.0.113.7', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
  ...(body ? { body: JSON.stringify(body) } : {}),
}), env, ctx);
// Le premier acces cree les tables d'identite, sans donner de droits.
await request('/marques/tchat?name=Alice&device_id=device-alice');
await db.prepare('INSERT INTO players (name_key, name, code, created_at) VALUES (?, ?, ?, ?)').bind('alice', 'Alice', 'code-a', 1).run();
await db.prepare('INSERT INTO players (name_key, name, code, created_at) VALUES (?, ?, ?, ?)').bind('bob', 'Bob', 'code-b', 1).run();
await db.prepare('INSERT INTO player_devices (name_key, device_id, added_at) VALUES (?, ?, ?)').bind('alice', 'device-alice', 1).run();
await db.prepare('INSERT INTO player_devices (name_key, device_id, added_at) VALUES (?, ?, ?)').bind('bob', 'device-bob', 1).run();
const image = 'data:image/jpeg;base64,/9j/AAAA';
let r = await request('/marques/tchat/image', 'POST', { name: 'Alice', device_id: 'device-alice', image, pour: 'Bob', prive: true });
assert.equal(r.status, 200);
assert.equal((await r.json()).statut, 'attente', 'service absent means pending');
r = await request('/marques/tchat?name=Bob&device_id=device-bob');
assert.equal((await r.json()).messages.length, 0);
r = await request('/moderation/images'); assert.equal(r.status, 403);
r = await request('/moderation/images', 'GET', null, { 'X-Sprinter-Images': 'cle-images-test' });
assert.equal(r.status, 200); assert.equal(r.headers.get('Cache-Control'), 'private, no-store');
const pending = (await r.json()).images; assert.equal(pending.length, 1);
r = await request('/moderation/trancher', 'POST', { id: 1, verdict: 'refuser' }, { 'X-Sprinter-Images': 'cle-images-test' });
assert.equal(r.status, 403, 'limited key must not access broader moderation');
r = await request('/moderation/images/trancher', 'POST', { id: pending[0].id, verdict: 'accepter' }, { 'X-Sprinter-Images': 'cle-images-test' });
assert.equal(r.status, 200);
r = await request('/marques/tchat?name=Bob&device_id=device-bob');
const message = (await r.json()).messages[0]; assert.equal(message.image, true);
r = await request('/marques/tchat/image?name=Bob&device_id=device-bob&id=' + message.id);
assert.equal((await r.json()).image, image); assert.equal(r.headers.get('Cache-Control'), 'private, no-store');
r = await request('/marques/tchat/image?name=Bob&device_id=wrong-device&id=' + message.id); assert.equal(r.status, 403);
r = await request('/moderation/images-interface'); assert.equal(r.status, 200); assert.match(r.headers.get('Content-Security-Policy'), /frame-ancestors 'none'/);
console.log('routes HTTP images : ok');
