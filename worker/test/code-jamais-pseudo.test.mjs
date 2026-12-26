// Un code de recuperation n'est jamais accepte comme pseudo, par les vraies routes du worker (src/index.js) sur une
// base node:sqlite. Sans cela, un resultat en attente envoye pendant que le code est dans le champ du nom le publiait.
// node worker/test/code-jamais-pseudo.test.mjs
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import { CLES } from '../src/epreuves.js';

const db = baseD1();
const env = { DB: db, ADMIN_CLE: 'cle-admin' };
async function appel(chemin, corps) {
  const attentes = [];
  const r = await worker.fetch(new Request('https://w.example' + chemin, {
    method: 'POST', body: JSON.stringify(corps),
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.' + Math.floor(Math.random() * 250) },
  }), env, { waitUntil: p => attentes.push(Promise.resolve(p).catch(() => {})) });
  await Promise.all(attentes);
  return { status: r.status, json: await r.json().catch(() => null) };
}
const course = (name, device_id) => appel('/race', { device_id, name, race_key: CLES[0], time_ms: 60_000, mode: 'campaign', level_idx: 0 });
const record = (name, device_id) => appel('/submit', { device_id, name, race_key: CLES[0], time_ms: 60_000, best_split_ms: 60_000 });
const defi = (creator, device_id) => appel('/challenge', { device_id, name: creator, races: [CLES[0]], level_idx: 0, total_ms: 60_000, splits: [60_000], traces: [[]] });
const releve = (id, name, device_id) => appel('/challenge/attempt', { id, device_id, name, total_ms: 61_000, splits: [61_000], traces: [[]] });
/** La valeur n'apparait dans aucune table, hors la colonne des codes et le journal des refus (refus.js, admin seul). */
function traces(valeur) {
  const v = valeur.toLowerCase(), vu = [];
  for (const { name: t } of db.sqlite.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all()) {
    for (const l of db.sqlite.prepare(`SELECT * FROM "${t}"`).all()) {
      for (const [c, x] of Object.entries(l)) if (String(x).toLowerCase() === v && !(t === 'players' && c === 'code') && t !== 'refus_nom') vu.push(`${t}.${c}`);
    }
  }
  return vu;
}

const ana = (await appel('/claim', { device_id: 'appareil-ana-1', name: 'Ana' })).json;
assert.equal(ana.ok, true);
const code = ana.code;
assert.ok(code);
assert.equal((await appel('/claim', { device_id: 'appareil-bob-1', name: 'Bob' })).json.ok, true);

// Temoin : les memes envois passent sous un vrai nom.
assert.equal((await course('Ana', 'appareil-ana-1')).status, 200);
assert.equal((await record('Ana', 'appareil-ana-1')).status, 200);
const d = await defi('Bob', 'appareil-bob-1');
assert.equal(d.status, 200, JSON.stringify(d.json));
const id = d.json.id || d.json.code;
assert.ok(id);

// Le code, tape en majuscules ou en minuscules, depuis l'appareil de sa proprietaire ou un autre : refuse.
for (const [nom, appareil] of [[code, 'appareil-ana-1'], [code.toLowerCase(), 'appareil-ana-1'], [code, 'appareil-neuf']]) {
  const c = await course(nom, appareil);
  assert.equal(c.status, 200, 'la course n est pas jetee');
  assert.equal(c.json.nom_refuse, true, 'mais elle est gardee sans le nom');
  assert.equal((await record(nom, appareil)).status, 403, 'record sous le code');
  assert.equal((await releve(id, nom, appareil)).status, 403, 'duel sous le code');
  assert.equal((await defi(nom, appareil)).status, 403, 'defi lance sous le code');
}
assert.deepEqual(traces(code), [], 'le code n est ecrit nulle part comme un nom');

// Le meme duel, sous le vrai nom, passe ensuite : le refus n'a rien consomme.
assert.equal((await releve(id, 'Ana', 'appareil-ana-1')).status, 200);
// Un nom libre qui RESSEMBLE a un code reste permis : c'est la base qui tranche, pas la forme.
const sosie = code.split('').reverse().join('') === code ? 'ZZZZZZ' : code.split('').reverse().join('');
assert.ok(!(await course(sosie, 'appareil-neuf')).json.nom_refuse);
// Un nom ordinaire jamais reserve aussi.
assert.ok(!(await course('Nouveau joueur', 'appareil-neuf')).json.nom_refuse);
// La recherche par code passe par l'index.
const plan = db.sqlite.prepare(`EXPLAIN QUERY PLAN SELECT name FROM players WHERE code = ?`).all('X').map(x => x.detail).join(' ');
assert.match(plan, /idx_players_code/);
console.log('code-jamais-pseudo : tout passe');
