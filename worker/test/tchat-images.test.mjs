// Les images du tchat (tchat-images.js, tchat-marques.js) : le format, le filtre qui refuse par defaut,
// qui lit l'image d'un prive, la cadence, le signalement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureModerationTables } from '../src/moderation.js';
import { poster, lire, modifier, signalerMessage, imageDuMessage, ensureTchatTables } from '../src/tchat-marques.js';
import { lireImage, lireVerdict, filtrerImage, preparerImage, IMAGES_PAR_JOUR, IMAGE_MAX_OCTETS } from '../src/tchat-images.js';

// un JPEG de 16 octets suffit au controle des premiers octets
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1]);
const b64 = (o) => Buffer.from(o).toString('base64');
const DATA = 'data:image/jpeg;base64,' + b64(JPEG);

async function preparer() {
  const db = baseD1();
  db.sqlite.exec(`CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT)`);
  for (const k of ['ana', 'bob', 'cid']) db.sqlite.exec(`INSERT INTO players VALUES ('${k}', '${k.toUpperCase()}')`);
  await ensureModerationTables(db);
  await ensureTchatTables(db);
  return db;
}
const seau = () => {
  const m = new Map();
  return { m, put: async (k, v, o) => { m.set(k, { v, o }); }, get: async (k) => m.get(k) || null };
};
const ia = (rep) => ({ appels: 0, async run() { this.appels++; if (rep instanceof Error) throw rep; return { response: rep }; } });
const envoyer = (db, env, k, { texte = '', pour = null, prive = false, maintenant = 1_000_000 } = {}) =>
  poster(db, { auteurKey: k, auteurName: k.toUpperCase(), texte, pour, prive, duelOuvert: false, maintenant,
    image: preparerImage(env, lireImage(DATA)) });

test('lireImage : les premiers octets decident, pas le type annonce', () => {
  assert.equal(lireImage(DATA).type, 'image/jpeg');
  assert.equal(lireImage('data:image/png;base64,' + b64(JPEG)).type, 'image/jpeg');
  assert.equal(lireImage('data:image/jpeg;base64,' + b64(new TextEncoder().encode('<svg onload=alert(1)></svg>'))).raison, 'format');
  assert.equal(lireImage('pas du base64 !!!').raison, 'format');
  assert.equal(lireImage(null).raison, 'format');
  const lourde = new Uint8Array(IMAGE_MAX_OCTETS + 10); lourde.set(JPEG);
  assert.equal(lireImage(b64(lourde)).raison, 'lourde');
});

test('le verdict : seul un OK net passe', () => {
  assert.equal(lireVerdict({ response: 'OK' }), true);
  assert.equal(lireVerdict({ response: ' ok.' }), true);
  for (const r of ['REFUS', 'Refus', '', 'I cannot help', 'OK? REFUS', 'Not OK', null]) assert.equal(lireVerdict({ response: r }), false, String(r));
});

test('le filtre refuse quand il ne peut pas juger', async () => {
  const im = lireImage(DATA);
  assert.deepEqual(await filtrerImage(undefined, im), { ok: false, raison: 'filtre' });
  assert.deepEqual(await filtrerImage(ia(new Error('panne')), im), { ok: false, raison: 'filtre' });
  assert.deepEqual(await filtrerImage(ia('REFUS'), im), { ok: false, raison: 'image' });
  assert.deepEqual(await filtrerImage(ia('OK'), im), { ok: true });
});

test('une image acceptee est gardee et lue ; refusee, rien n est garde ni publie', async () => {
  const db = await preparer();
  const ok = { AI: ia('OK'), EPISODES: seau() };
  const r = await envoyer(db, ok, 'ana', { texte: '' });
  assert.equal(r.status, 200);
  assert.equal(r.corps.message.image, true);
  assert.equal(r.corps.message.texte, '');
  assert.equal(ok.EPISODES.m.size, 1);
  assert.ok([...ok.EPISODES.m.keys()][0].startsWith('tchat/'));

  const non = { AI: ia('REFUS'), EPISODES: seau() };
  const r2 = await envoyer(db, non, 'bob', { maintenant: 1_100_000 });
  assert.equal(r2.status, 422);
  assert.equal(r2.corps.raison, 'image');
  assert.equal(non.EPISODES.m.size, 0);
  const l = await lire(db, { cleLecteur: 'cid' });
  assert.equal(l.messages.length, 1);
  assert.equal(l.messages[0].image, true);
  // la cle du seau ne sort pas
  assert.equal(typeof l.messages[0].image, 'boolean');
});

test('le filtre ne tourne pas pour un message deja refuse (texte, cadence)', async () => {
  const db = await preparer();
  const env = { AI: ia('OK'), EPISODES: seau() };
  const r = await envoyer(db, env, 'ana', { texte: 'va voir www.exemple.com' });
  assert.equal(r.status, 422);
  assert.equal(env.AI.appels, 0);
  await envoyer(db, env, 'ana', { maintenant: 2_000_000 });
  const vite = await envoyer(db, env, 'ana', { maintenant: 2_000_500 });
  assert.equal(vite.status, 429);
  assert.equal(env.AI.appels, 1);
});

test('IMAGES_PAR_JOUR par auteur', async () => {
  const db = await preparer();
  const env = { AI: ia('OK'), EPISODES: seau() };
  let t = 5_000_000;
  // la cadence des messages : huit par minute ; on espace d'une minute
  for (let i = 0; i < IMAGES_PAR_JOUR; i++) assert.equal((await envoyer(db, env, 'ana', { maintenant: t += 61_000 })).status, 200);
  const r = await envoyer(db, env, 'ana', { maintenant: t += 61_000 });
  assert.equal(r.status, 429);
  // le texte seul passe encore
  assert.equal((await poster(db, { auteurKey: 'ana', auteurName: 'ANA', texte: 'salut', duelOuvert: false, maintenant: t += 61_000 })).status, 200);
});

test('l image d un prive ne se sert qu a ses deux personnes ; retiree, plus a personne', async () => {
  const db = await preparer();
  const env = { AI: ia('OK'), EPISODES: seau() };
  const r = await envoyer(db, env, 'ana', { pour: 'bob', prive: true, texte: 'regarde' });
  assert.equal(r.status, 200);
  const id = r.corps.message.id;
  assert.equal((await imageDuMessage(db, { id, cleLecteur: 'ana' })).status, 200);
  assert.equal((await imageDuMessage(db, { id, cleLecteur: 'bob' })).status, 200);
  assert.equal((await imageDuMessage(db, { id, cleLecteur: 'cid' })).status, 403);
  assert.equal((await imageDuMessage(db, { id: 'x', cleLecteur: 'bob' })).status, 400);
  // un message sans image
  const t = await poster(db, { auteurKey: 'cid', auteurName: 'CID', texte: 'hello', duelOuvert: false, maintenant: 3_000_000 });
  assert.equal((await imageDuMessage(db, { id: t.corps.message.id, cleLecteur: 'cid' })).status, 404);

  // signaler copie la mention de l image ; trancher (retire) la ferme
  const s = await signalerMessage(db, { id, cleLecteur: 'bob', motif: 'insulte' });
  assert.equal(s.status, 200);
  const sig = db.sqlite.prepare(`SELECT mot FROM signalements`).get();
  assert.equal(sig.mot, `[image #${id}] regarde`);
  db.sqlite.exec(`UPDATE marques_tchat SET retire = 1 WHERE id = ${id}`);
  assert.equal((await imageDuMessage(db, { id, cleLecteur: 'bob' })).status, 404);
  assert.equal((await imageDuMessage(db, { id, admin: true })).status, 200);
});

test('modifier une image : la legende peut devenir vide, pas un message texte', async () => {
  const db = await preparer();
  const env = { AI: ia('OK'), EPISODES: seau() };
  const im = await envoyer(db, env, 'ana', { texte: 'ma pointe' });
  assert.equal((await modifier(db, { id: im.corps.message.id, auteurKey: 'ana', texte: '', maintenant: 1_500_000 })).status, 200);
  const tx = await poster(db, { auteurKey: 'ana', auteurName: 'ANA', texte: 'salut', duelOuvert: false, maintenant: 1_600_000 });
  assert.equal((await modifier(db, { id: tx.corps.message.id, auteurKey: 'ana', texte: '', maintenant: 1_700_000 })).status, 422);
});
