// Les episodes de la serie de Noel : qui voit quoi, et quand (noel-equipes.js, EPISODES / episodes).
// Regle de l'auteur (9/12/2026) : le CLAN D'ORIGINE compte — un joueur deplace apres l'elimination de son clan
// ne voit plus la suite ; E4 est pour le clan vainqueur seul.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureTables, regler, episodes, CALENDRIER, EPISODES } from '../src/noel-equipes.js';

const EV = 'noel-equipes-2026';
const acces = async (db, t, key) => (await episodes(db, { test: false, t, nameKey: key })).map(e => e.acces);

async function preparer() {
  const db = baseD1();
  // une base d'AVANT la colonne `origine` : la table des membres telle qu'elle etait
  db.sqlite.exec(`CREATE TABLE noel_eq_membres (evenement TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL,
    equipe INTEGER NOT NULL, arrivee INTEGER NOT NULL, PRIMARY KEY (evenement, name_key))`);
  for (let n = 0; n < 4; n++) db.sqlite.exec(`INSERT INTO noel_eq_membres VALUES ('${EV}', 'm${n}', 'M${n}', ${n}, 1)`);
  await ensureTables(db);
  const t0 = CALENDRIER.vote;
  for (const e of ['candidats', 'chefs', 'equipes']) db.sqlite.exec(`INSERT INTO noel_eq_etapes VALUES ('${EV}', '${e}', ${t0}, '{}')`);
  for (let n = 0; n < 4; n++) db.sqlite.exec(`INSERT INTO noel_eq_equipes VALUES ('${EV}', ${n}, 'c${n}', 'C${n}', NULL)`);
  // manche 1 : le clan 3 dernier ; manche 2 : le clan 2 dernier ; finale : le clan 0 premier
  const points = (manche, equipe, p) => db.sqlite.exec(
    `INSERT INTO noel_eq_points (evenement, manche, equipe, points, genre, quand) VALUES ('${EV}', ${manche}, ${equipe}, ${p}, 'ffa', 1)`);
  [[0, 40], [1, 30], [2, 20], [3, 10]].forEach(([e, p]) => points(1, e, p));
  [[0, 40], [1, 30], [2, 10]].forEach(([e, p]) => points(2, e, p));
  [[0, 50], [1, 20]].forEach(([e, p]) => points(3, e, p));
  return db;
}
const top60 = async () => [];

test('avant l heure : rien ; pas membre : rien', async () => {
  const db = await preparer();
  assert.deepEqual(await acces(db, EPISODES[0].ouvre - 1, 'm0'), ['bientot', 'bientot', 'bientot', 'bientot']);
  assert.deepEqual(await acces(db, EPISODES[0].ouvre, 'inconnu'), ['ouvert', 'bientot', 'bientot', 'bientot']);
  assert.deepEqual(await acces(db, EPISODES[0].ouvre, null), ['ouvert', 'bientot', 'bientot', 'bientot']);
});

test('E1 pour tous les membres des la manche 1', async () => {
  const db = await preparer();
  for (const k of ['m0', 'm1', 'm2', 'm3']) assert.equal((await acces(db, EPISODES[0].ouvre, k))[0], 'ouvert');
});

test('le clan d origine decide, meme apres le deplacement', async () => {
  const db = await preparer();
  const t1 = CALENDRIER.manches[0].fin;
  await regler(db, { test: false, t: t1, top60 });
  const m3 = await db.prepare(`SELECT equipe, origine FROM noel_eq_membres WHERE evenement = ? AND name_key = 'm3'`).bind(EV).first();
  assert.notEqual(m3.equipe, 3, 'm3 a ete deplace dans un clan restant');
  assert.equal(m3.origine, 3, 'son origine reste le clan 3');
  assert.deepEqual(await acces(db, t1, 'm3'), ['ouvert', 'elimine', 'bientot', 'bientot']);
  assert.deepEqual(await acces(db, t1, 'm2'), ['ouvert', 'ouvert', 'bientot', 'bientot']);

  const t2 = CALENDRIER.manches[1].fin;
  await regler(db, { test: false, t: t2, top60 });
  assert.deepEqual(await acces(db, t2, 'm2'), ['ouvert', 'ouvert', 'elimine', 'bientot'], 'E2 vu reste vu');
  assert.deepEqual(await acces(db, t2, 'm1'), ['ouvert', 'ouvert', 'ouvert', 'bientot']);

  const t3 = CALENDRIER.manches[2].fin;
  await regler(db, { test: false, t: t3, top60 });
  assert.deepEqual(await acces(db, t3, 'm0'), ['ouvert', 'ouvert', 'ouvert', 'ouvert']);
  assert.deepEqual(await acces(db, t3, 'm1'), ['ouvert', 'ouvert', 'ouvert', 'vainqueur']);
  assert.deepEqual(await acces(db, t3, 'm3'), ['ouvert', 'elimine', 'elimine', 'vainqueur']);
});

test('un joueur arrive en manche 2 a pour origine le clan qui l accueille', async () => {
  const db = await preparer();
  const t1 = CALENDRIER.manches[0].fin;
  await regler(db, { test: false, t: t1, top60 });
  const { entrer } = await import('../src/noel-equipes.js');
  const r = await entrer(db, { test: false, t: t1 + 1000, nameKey: 'tard', name: 'Tard', choix: 1 });
  assert.equal(r.status, 200);
  const m = await db.prepare(`SELECT equipe, origine FROM noel_eq_membres WHERE evenement = ? AND name_key = 'tard'`).bind(EV).first();
  assert.equal(m.origine, 1);
  assert.deepEqual(await acces(db, t1 + 1000, 'tard'), ['ouvert', 'ouvert', 'bientot', 'bientot']);
});

test('les routes : la liste, la video, la plage, le refus', async () => {
  const { default: worker } = await import('../src/index.js');
  const db = await preparer();
  const octets = Uint8Array.from({ length: 1000 }, (_, i) => i % 256);
  const lus = [];
  const EPISODES = {
    get: async (cle, o = {}) => {
      lus.push(cle);
      if (cle !== 'noel-equipes/E1-fr.mp4' && cle !== 'noel-equipes/E2-en.mp4') return null;
      const h = o.range instanceof Headers ? o.range.get('range') : null;
      const m = h && /bytes=(\d+)-(\d*)/.exec(h);
      const range = m ? { offset: +m[1], length: (m[2] ? +m[2] : octets.length - 1) - +m[1] + 1 } : undefined;
      const part = range ? octets.slice(range.offset, range.offset + range.length) : octets;
      return { body: new Blob([part]).stream(), size: octets.length, range, etag: 'e', httpEtag: '"e"' };
    },
  };
  const env = { DB: db, EPISODES };
  const vraiNow = Date.now;
  const appel = async (chemin, entetes = {}) => {
    const r = await worker.fetch(new Request('https://w.example' + chemin, { headers: entetes }), env, { waitUntil() {} });
    return r;
  };
  const q = (nom, n, lang = 'fr') => `?name=${nom}&device_id=appareil-0001${n ? `&n=${n}&lang=${lang}` : ''}`;
  try {
    Date.now = () => CALENDRIER.manches[0].fin + 60_000;   // juste apres la premiere elimination
    let r = await appel('/noel-equipes/episodes' + q('m3'));
    assert.equal(r.status, 200);
    assert.deepEqual((await r.json()).episodes.map(e => e.acces), ['ouvert', 'elimine', 'bientot', 'bientot']);

    r = await appel('/noel-equipes/episode' + q('m3', 1));
    assert.equal(r.status, 200);
    assert.equal(r.headers.get('content-type'), 'video/mp4');
    assert.equal((await r.arrayBuffer()).byteLength, 1000);

    r = await appel('/noel-equipes/episode' + q('m3', 1), { range: 'bytes=100-199' });
    assert.equal(r.status, 206);
    assert.equal(r.headers.get('content-range'), 'bytes 100-199/1000');
    assert.equal(new Uint8Array(await r.arrayBuffer())[0], 100);

    r = await appel('/noel-equipes/episode' + q('m3', 2));
    assert.equal(r.status, 403, 'clan d origine elimine : pas d E2');
    r = await appel('/noel-equipes/episode' + q('m2', 2, 'en'));
    assert.equal(r.status, 200, 'clan en lice : E2 en anglais');
    r = await appel('/noel-equipes/episode' + q('m2', 3));
    assert.equal(r.status, 403, 'E3 pas encore');
    r = await appel('/noel-equipes/episode' + q('inconnu', 1));
    assert.equal(r.status, 200, 'pas membre : E1 quand meme, il lance l intrigue');
    r = await appel('/noel-equipes/episode' + q('inconnu', 2));
    assert.equal(r.status, 403, 'pas membre : pas la suite');
    assert.ok(!lus.includes('noel-equipes/E2-fr.mp4'), 'un refus ne lit jamais la video');
  } finally { Date.now = vraiNow; }
});
