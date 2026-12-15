// Le vrai POST du feu de camp, sur SQLite. Aucun envoi ne sort du test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createECDH, randomBytes } from 'node:crypto';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import { ensureTables, EVENEMENT, CALENDRIER } from '../src/noel-equipes.js';
import { bloquer } from '../src/moderation.js';

const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
const vapid = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const navigateur = createECDH('prime256v1');
const keys = { p256dh: navigateur.generateKeys('base64url'), auth: randomBytes(16).toString('base64url') };

async function preparer(t) {
  t.mock.timers.enable({ apis: ['Date'], now: CALENDRIER.manches[0].debut + 60000 });
  const DB = baseD1();
  const env = {
    DB, ADMIN_CLE: 'local',
    VAPID_PRIVATE_KEY: vapid.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64url'),
    VAPID_PUBLIC_KEY: 'test',
    FCM_COMPTE_SERVICE: { client_email: 'test@example.org', project_id: 'test',
      private_key: rsa.privateKey.export({ type: 'pkcs8', format: 'pem' }) },
  };
  const natif = [], web = [];
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    if (url.includes('oauth2')) return Response.json({ access_token: 'test', expires_in: 3600 });
    if (url.includes('messages:send')) natif.push(JSON.parse(opts.body).message);
    else web.push({ url, chiffre: opts.headers['Content-Encoding'] });
    return new Response('{}');
  });
  async function post(route, body, status = 200) {
    const travaux = [];
    const req = new Request('https://test.local' + route, { method: 'POST',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const res = await worker.fetch(req, env, { waitUntil: p => travaux.push(p) });
    await Promise.all(travaux);
    assert.equal(res.status, status, await res.text());
  }
  await ensureTables(DB);
  DB.sqlite.exec(`CREATE TABLE player_devices(name_key TEXT, device_id TEXT, added_at INTEGER,
      PRIMARY KEY(name_key, device_id));
    INSERT INTO noel_eq_etapes VALUES ('${EVENEMENT}', 'candidats', 0, NULL);`);
  async function joueur(nom, equipe, appareil = nom, ev = EVENEMENT) {
    const device_id = 'portable-' + appareil;
    DB.sqlite.prepare('INSERT INTO player_devices VALUES (?, ?, 0)').run(nom, device_id);
    if (equipe != null) DB.sqlite.prepare(`INSERT OR IGNORE INTO noel_eq_membres
      (evenement, name_key, name, equipe, arrivee) VALUES (?, ?, ?, ?, 1)`).run(ev, nom, nom, equipe);
    await post('/push/natif/abonner', { device_id, jeton: 'jeton-de-test-' + device_id, langue: 'fr' });
  }
  const ecrire = (nom, salon, status, texte = 'Notre tactique') => post('/noel-equipes/tchat',
    { name: nom, device_id: 'portable-' + nom, salon, texte, equipe: 1 }, status);
  const cibles = () => natif.map(m => m.token.replace('jeton-de-test-portable-', '')).sort();
  return { DB, post, natif, web, joueur, ecrire, cibles };
}

test('clan actuel du serveur, tous les appareils, sans auteur, doublon, blocage ou autre evenement', async t => {
  const { DB, post, natif, web, joueur, ecrire, cibles } = await preparer(t);
  await joueur('alice', 0);
  await joueur('alice', 0, 'tablette');
  await joueur('bob', 0);
  await joueur('bob', 0, 'mobile');
  await joueur('alias', 0, 'mobile');
  await joueur('alias', 0, 'tablette');
  await joueur('lea', 1);
  await joueur('tom', 0, 'tom', EVENEMENT + '-test');
  await joueur('zoe', null);
  await joueur('max', 0);
  await bloquer(DB, 'max', 'alice');
  for (const nom of ['alice', 'bob', 'lea', 'zoe']) {
    await post('/push/subscribe', { device_id: 'portable-' + nom,
      subscription: { endpoint: 'https://fcm.googleapis.com/' + nom, keys } });
  }
  // Bob n'a que le navigateur sur son premier appareil.
  DB.sqlite.exec("DELETE FROM push_jetons WHERE device_id = 'portable-bob'");
  await ecrire('alice', 'clan');
  assert.deepEqual(cibles(), ['mobile']);
  assert.deepEqual(web, [{ url: 'https://fcm.googleapis.com/bob', chiffre: 'aes128gcm' }]);
  assert.equal(natif[0].data.t, 'treve_clan');
  assert.match(natif[0].notification.title, /Ton clan/);
  assert.doesNotMatch(JSON.stringify(natif), /alice|Notre tactique/);
  natif.length = web.length = 0;
  DB.sqlite.exec("UPDATE noel_eq_membres SET origine = equipe, equipe = 1 - equipe WHERE name_key IN ('bob', 'alias', 'lea')");
  t.mock.timers.tick(3000);
  await ecrire('alice', 'clan');
  assert.deepEqual(cibles(), ['lea']);
  assert.deepEqual(web.map(w => w.url), ['https://fcm.googleapis.com/lea']);
});

test('commun, meme ecrit sans clan, tous les clans sur plusieurs lots et aucun spectateur', async t => {
  const { joueur, ecrire, cibles, natif } = await preparer(t);
  await joueur('alice', null);
  await joueur('zoe', null);
  const noms = Array.from({ length: 105 }, (_, i) => 'membre' + i);
  for (const [i, nom] of noms.entries()) {
    t.mock.timers.tick(5000);
    await joueur(nom, i % 4);
  }
  await ecrire('alice', 'tous');
  assert.deepEqual(cibles(), noms.sort());
  assert.ok(natif.every(m => m.data.t === 'treve_tous' && /Tous les clans/.test(m.notification.title)));
});

test('aucune notification en cas de refus, y compris pour un envoi trop rapide', async t => {
  const { joueur, ecrire, cibles, natif } = await preparer(t);
  await joueur('alice', null);
  await joueur('bob', 0);
  await joueur('lea', 1);
  await ecrire('alice', 'clan', 409);
  await ecrire('bob', 'tous', 422, 'va sur www.exemple.com');
  await ecrire('inconnu', 'tous', 403);
  assert.deepEqual(cibles(), []);
  await ecrire('bob', 'tous');
  assert.deepEqual(cibles(), ['lea']);
  natif.length = 0;
  await ecrire('bob', 'tous', 429);
  assert.deepEqual(cibles(), []);
});
