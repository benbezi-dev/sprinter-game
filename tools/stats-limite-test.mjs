// /stats groupe ses lectures : la base d'essai refuse au-dela de 50 requetes
// par appel (un garde-fou choisi, pas la limite du compte), et aucun bloc ne
// doit manquer.
//
//   node tools/stats-limite-test.mjs
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

// WORKER=/chemin/index.js : passer une autre version au meme essai.
const chemin = process.env.WORKER ? pathToFileURL(process.env.WORKER).href : '../worker/src/index.js';
const { default: worker } = await import(chemin);
const { grouper } = await import('../worker/src/lot.js');

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || d === undefined ? '' : ' — ' + JSON.stringify(d)}`); if (!c) e++; };

const base = new DatabaseSync(':memory:');
// Les colonnes que /stats lit, comme en production.
base.exec(`
CREATE TABLE visits (day TEXT, device_id TEXT, hits INTEGER DEFAULT 1, last_at INTEGER, PRIMARY KEY (day, device_id));
CREATE TABLE races (id INTEGER PRIMARY KEY, device_id TEXT, name_key TEXT, name TEXT, race_key TEXT, time_ms INTEGER, mode TEXT, level_idx INTEGER, created_at INTEGER);
CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT, code TEXT, created_at INTEGER, insta TEXT);
CREATE TABLE player_devices (name_key TEXT, device_id TEXT, added_at INTEGER);
CREATE TABLE player_pays (name_key TEXT PRIMARY KEY, pays TEXT);
CREATE TABLE duel_results (challenge_id TEXT, opponent_key TEXT, challenger_key TEXT, outcome TEXT, created_at INTEGER);
CREATE TABLE duel_players (name_key TEXT, epreuve TEXT, wins INTEGER, losses INTEGER, draws INTEGER, launched INTEGER, received INTEGER, palier INTEGER);
CREATE TABLE relay_teams (id TEXT); CREATE TABLE relay_scores (id INTEGER);
CREATE TABLE champ_editions (id TEXT); CREATE TABLE champ_titres (id INTEGER);
CREATE TABLE tunnel (device_id TEXT, etape TEXT, premier_at INTEGER, PRIMARY KEY (device_id, etape));
CREATE TABLE courses_compte (day TEXT, heure INTEGER, device_id TEXT, name_key TEXT, race_key TEXT, mode TEXT, contexte TEXT, n INTEGER);
CREATE TABLE arrivees (day TEXT, heure INTEGER, source TEXT, n INTEGER);
CREATE TABLE revenus_evenements (id INTEGER PRIMARY KEY, day TEXT, at INTEGER, device_id TEXT, type TEXT, lieu TEXT, plateforme TEXT, detail TEXT);
`);
const maintenant = Date.now();
const met = (sql, ...a) => base.prepare(sql).run(...a);
for (let i = 0; i < 40; i++) {
  for (const age of [i, i - 1, i - 7]) {
    if (age < 0) continue;
    const at = maintenant - age * 86400000, day = new Date(at).toISOString().slice(0, 10);
    const id = `appareil-${i}`;
    met(`INSERT OR IGNORE INTO visits VALUES (?, ?, 1, ?)`, day, id, at);
    met(`INSERT INTO races (device_id, name_key, name, race_key, time_ms, mode, level_idx, created_at) VALUES (?, ?, ?, '100', 11000, 'oneshot', 1, ?)`, id, id, id, at);
    met(`INSERT INTO courses_compte VALUES (?, 10, ?, ?, '100', 'oneshot', 'solo', 1)`, day, id, id);
    met(`INSERT INTO arrivees VALUES (?, 10, 'direct', 1)`, day);
    met(`INSERT INTO revenus_evenements (day, at, device_id, type, lieu, plateforme) VALUES (?, ?, ?, 'pub_vue', 'gains', 'ios')`, day, at, id);
    met(`INSERT OR IGNORE INTO tunnel VALUES (?, 'ouverture', ?)`, id, at);
  }
}

/** Une base D1 qui compte, et qui refuse au-dela de `limite`, comme Cloudflare. */
function d1(limite) {
  const etat = { n: 0 };
  const compter = () => { if (++etat.n > limite) throw new Error('Too many API requests by single Worker invocation'); };
  const executer = (sql, args) => {
    const s = base.prepare(sql);
    if (s.columns().length) return { results: s.all(...args), success: true, meta: {} };
    const r = s.run(...args);
    return { results: [], success: true, meta: { changes: r.changes } };
  };
  const requete = (sql, args = []) => ({
    sql, args,
    bind: (...a) => requete(sql, a),
    all: async () => { compter(); return executer(sql, args); },
    run: async () => { compter(); return executer(sql, args); },
    first: async () => { compter(); return executer(sql, args).results[0] ?? null; },
  });
  return {
    etat,
    prepare: sql => requete(sql),
    async batch(liste) {
      compter();
      base.exec('BEGIN');
      try { const r = liste.map(x => executer(x.sql, x.args)); base.exec('COMMIT'); return r; }
      catch (err) { base.exec('ROLLBACK'); throw err; }
    },
  };
}
const ctx = { waitUntil() {}, passThroughOnException() {} };
async function stats(limite) {
  const db = d1(limite);
  const r = await worker.fetch(new Request('https://x.test/stats', { headers: { 'X-Sprinter-Tableau': 'cle-essai' } }),
    { DB: db, TABLEAU_CLE: 'cle-essai' }, ctx);
  return { statut: r.status, corps: await r.json(), n: db.etat.n };
}

console.log('\n── /stats sous la limite');
const a = await stats(50);
ok('repond 200', a.statut === 200, a.corps);
const vides = Object.keys(a.corps).filter(k => a.corps[k] === null);
ok('aucun bloc vide a froid', vides.length === 0, vides);
console.log(`     ${a.n} requetes comptees`);
ok('avec de la marge (30 au plus)', a.n <= 30, a.n);
ok('les revenus sont lus', a.corps.revenus?.parPlateforme?.[0]?.pubs_vues > 0);
ok('la retention sur le jeu est lue', a.corps.comptage?.retention_jeu?.j1?.base > 0);
if (process.env.SORTIE) {
  const libre = await stats(1e9);
  libre.corps.releve_a = 0;
  (await import('node:fs')).writeFileSync(process.env.SORTIE, JSON.stringify(libre.corps, null, 1));
}

console.log('\n── une requete fautive ne gene pas les autres');
const g = grouper(d1(50));
const [x, y, z] = await Promise.allSettled([
  g.prepare('SELECT 1 AS n').first(), g.prepare('SELECT * FROM absente').all(), g.prepare('SELECT ? AS n').bind(3).first()]);
ok('les bonnes repondent', x.value?.n === 1 && z.value?.n === 3, [x, z]);
ok('la fautive echoue seule', y.status === 'rejected');

console.log(e ? `\n${e} ECHEC(S)` : '\nTout passe.');
process.exit(e ? 1 : 0);
