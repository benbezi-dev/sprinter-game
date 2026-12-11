// Les versions des stores (src/app-version.js) et leur route GET /app/version.
// node worker/test/app-version.test.mjs
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import {
  versionsDesStores, ID_APPLE, PAQUET_ANDROID, comparer, versionApple, versionPlay,
  lectureAcceptable, rafraichirVersionsStores, versionsLues, RELIRE_MS, URL_APPLE, URL_PLAY,
} from '../src/app-version.js';

// 1. Les valeurs posees dans l'environnement passent telles quelles.
let v = versionsDesStores({
  APP_IOS_LATEST: '1.0.21', APP_IOS_MIN: '1.0.20',
  APP_ANDROID_LATEST: '1.10.0', APP_ANDROID_MIN: '1.2',
});
assert.equal(v.ios.latestVersion, '1.0.21');
assert.equal(v.ios.minSupportedVersion, '1.0.20');
assert.equal(v.android.latestVersion, '1.10.0');
assert.equal(v.android.minSupportedVersion, '1.2');
assert.equal(v.ios.storeUrl, `https://apps.apple.com/app/id${ID_APPLE}`);
assert.equal(v.android.storeUrl, `https://play.google.com/store/apps/details?id=${PAQUET_ANDROID}`);

// 2. Une faute de frappe ne bloque personne : retour au defaut.
v = versionsDesStores({ APP_IOS_MIN: '9.9.9 ', APP_ANDROID_MIN: 'v2', APP_IOS_LATEST: '' });
assert.equal(v.ios.minSupportedVersion, '9.9.9'); // espaces tolerees
assert.equal(v.android.minSupportedVersion, '1.0.0');
assert.match(v.ios.latestVersion, /^\d+\.\d+\.\d+$/);

// 3. Sans rien : des defauts qui ne bloquent aucune version publiee.
v = versionsDesStores();
assert.equal(v.ios.minSupportedVersion, '1.0.0');
assert.equal(v.android.minSupportedVersion, '1.0.0');

// 4. La vraie route, publique, en cache court, avec CORS.
const env = { DB: baseD1(), APP_ANDROID_LATEST: '1.0.25' };
const ctx = { waitUntil() {} };
const r = await worker.fetch(new Request('https://w.example/app/version',
  { headers: { 'CF-Connecting-IP': '203.0.113.7', Origin: 'capacitor://localhost' } }), env, ctx);
assert.equal(r.status, 200);
assert.match(r.headers.get('Cache-Control') || '', /max-age=300/);
assert.ok(r.headers.get('Access-Control-Allow-Origin'));
const corps = await r.json();
assert.equal(corps.android.latestVersion, '1.0.25');
assert.ok(corps.ios.storeUrl.includes(ID_APPLE));

// 5. Seul GET repond.
const p = await worker.fetch(new Request('https://w.example/app/version', { method: 'POST' }), env, ctx);
assert.notEqual(p.status, 200);

// 6. Comparer : numerique, pas alphabetique.
assert.ok(comparer('1.0.10', '1.0.9') > 0);
assert.equal(comparer('1.2', '1.2.0'), 0);
assert.ok(comparer('1.0.32', '1.0.33') < 0);

// 7. Lire les stores.
assert.equal(versionApple({ resultCount: 1, results: [{ trackId: Number(ID_APPLE), version: '1.0.33' }] }), '1.0.33');
assert.equal(versionApple({ resultCount: 0, results: [] }), null);
assert.equal(versionApple({ results: [{ trackId: 1, version: '9.9.9' }] }), null); // pas notre application
assert.equal(versionApple(null), null);
assert.equal(versionPlay('xx,[[["1.0.32"]],yy'), '1.0.32');
assert.equal(versionPlay('a [[["1.0.32"]] b [[["1.0.32"]]'), '1.0.32');
assert.equal(versionPlay('a [[["1.0.32"]] b [[["2.0.0"]]'), null); // ambigu : on ne choisit pas
assert.equal(versionPlay('<html>consent</html>'), null);

// 8. Une lecture douteuse ne passe pas.
assert.ok(lectureAcceptable('1.0.34', '1.0.33'));
assert.ok(lectureAcceptable('1.0.33', '1.0.33'));
assert.ok(lectureAcceptable('2.0.0', '1.0.33'));
assert.ok(!lectureAcceptable('1.0.30', '1.0.33')); // recul
assert.ok(!lectureAcceptable('9.0.0', '1.0.33')); // saut de majeure
assert.ok(!lectureAcceptable(null, '1.0.33'));

// 9. Le rafraichissement : lit, garde, ne relit pas avant l'heure, survit a un store muet.
const pages = { ios: { results: [{ trackId: ID_APPLE, version: '1.0.34' }] }, android: 'x [[["1.0.35"]] y' };
let appels = 0;
const faux = async (url) => {
  appels++;
  if (url === URL_APPLE) return new Response(JSON.stringify(pages.ios), { status: 200 });
  if (url === URL_PLAY) return typeof pages.android === 'number'
    ? new Response('', { status: pages.android }) : new Response(pages.android, { status: 200 });
  throw new Error('url inattendue ' + url);
};
const db = baseD1();
const plancher = { APP_IOS_LATEST: '1.0.33', APP_ANDROID_LATEST: '1.0.32' };
let t = 1_000_000_000_000;
let b = await rafraichirVersionsStores(db, faux, t, plancher);
assert.deepEqual(b.changees, { ios: '1.0.34', android: '1.0.35' });
assert.equal(appels, 2);
let lues = await versionsLues(db);
v = versionsDesStores(plancher, lues);
assert.equal(v.ios.latestVersion, '1.0.34');
assert.equal(v.android.latestVersion, '1.0.35');

b = await rafraichirVersionsStores(db, faux, t + RELIRE_MS - 1, plancher);
assert.equal(b.relu, false);
assert.equal(appels, 2); // une heure ne s'est pas ecoulee : aucune requete

pages.android = 503; pages.ios = { results: [{ trackId: ID_APPLE, version: '1.0.20' }] };
b = await rafraichirVersionsStores(db, faux, t + RELIRE_MS, plancher);
assert.ok(b.echecs.android && b.echecs.ios);
lues = await versionsLues(db);
assert.equal(lues.ios.version, '1.0.34'); // le recul est ecarte
assert.equal(lues.android.version, '1.0.35'); // le store muet fige la valeur
assert.equal(lues.android.luA, t + RELIRE_MS); // et ne sera pas martele

// Un store muet sans aucune lecture passee : le plancher de wrangler.toml.
const vide = baseD1();
await rafraichirVersionsStores(vide, async () => new Response('', { status: 500 }), t, plancher);
v = versionsDesStores(plancher, await versionsLues(vide));
assert.equal(v.ios.latestVersion, '1.0.33');
assert.equal(v.android.latestVersion, '1.0.32');

// 10. La route sert la version lue, au-dessus du plancher.
const r2 = await worker.fetch(new Request('https://w.example/app/version'), { DB: db, ...plancher }, ctx);
const c2 = await r2.json();
assert.equal(c2.ios.latestVersion, '1.0.34');
assert.equal(c2.android.latestVersion, '1.0.35');

console.log('app-version : ok');
