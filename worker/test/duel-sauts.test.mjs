// Le duel de saut sur les mecanismes de Sprinter (22/12/2026) : points, serie,
// piece, mot du vainqueur, reponse, et la revanche de celui qui a lance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import { recalculerClassement, duelBoard, mesDisciplines } from '../src/duels.js';

const DB = baseD1(), DB_TEST = baseD1();
DB.sqlite.exec(`CREATE TABLE acces_test (code TEXT PRIMARY KEY, nom TEXT NOT NULL, cree_le INTEGER NOT NULL,
  revoque_le INTEGER, dernier_vu INTEGER, vus INTEGER NOT NULL DEFAULT 0);
  INSERT INTO acces_test(code, nom, cree_le) VALUES ('ESSAI', 'essai', 0)`);
for (const d of [DB, DB_TEST]) d.sqlite.exec(`
  CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE player_devices(name_key TEXT, device_id TEXT, added_at INTEGER);
  INSERT INTO players VALUES ('lucie','Lucie','A',0), ('max','Max','B',0), ('zoe','Zoe','C',0);
  INSERT INTO player_devices VALUES ('lucie','test-lucie',0), ('max','test-max',0), ('zoe','test-zoe',0)`);

let ip = 0, publicCanal = false;
async function http(chemin, { nom, corps, status = 200 } = {}) {
  const r = await worker.fetch(new Request('https://t.local' + chemin, {
    method: corps ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '192.0.2.' + (ip++ % 250),
      ...(publicCanal ? {} : { 'X-Sprinter-Test': 'ESSAI' }) },
    ...(corps ? { body: JSON.stringify({ name: nom, device_id: 'test-' + nom.toLowerCase(), ...corps }) } : {}),
  }), { DB, DB_TEST, ADMIN_CLE: 'local' }, { waitUntil() {} });
  const lu = await r.json();
  assert.equal(r.status, status, chemin + ' ' + JSON.stringify(lu));
  return lu;
}
const image = k => [10, 60, 110].map(t => [t, t * 5 + k, ...Array(19).fill(0)]);
const fantome = (nom, corps, status) => http('/sauts/fantome', { nom, status,
  corps: { epreuve: 'longueur', regle: 'records-du-monde', ...corps } });
const lancer = (nom, essais, plus = {}) => fantome(nom, { operation: 'creer', requete: crypto.randomUUID(), essais,
  trace: image(9), traces: essais.map((cm, i) => cm ? image(i) : null), ...plus });
const repondre = (nom, code, essais, plus = {}) => fantome(nom, { operation: 'repondre', code, essais,
  traces: essais.map((cm, i) => cm ? image(100 + i) : null), ...plus });
const annonces = async (nom, sauts = '&sauts=1') =>
  (await http(`/duel/results?device_id=test-${nom.toLowerCase()}&name=${nom}${sauts}`)).results;
const vu = (nom, ids) => http('/duel/results/seen', { nom, corps: { ids } });

test('le saut le plus long gagne : points, serie, piece, et rien au classement du 100 m', async () => {
  const { code } = await lancer('Lucie', [700, 0, 712]);
  const r = await repondre('Max', code, [690, 730, 0]);
  assert.equal(r.duel.id, 'SJ' + code);
  assert.equal(r.duel.issue, 'opponent');
  assert.equal(r.duel.role, 'opponent');
  assert.equal(r.duel.epreuve, 'longueur');
  assert.ok(r.duel.lp > 0);
  assert.equal(r.duel.serie, 1);
  assert.equal(r.duel.serie_avant, 0);
  assert.equal(r.duel.pieces, 1);
  // la meme reponse rejouee apres une coupure : les memes points, une seule fois
  const encore = await repondre('Max', code, [690, 730, 0]);
  assert.deepEqual([encore.duel.lp, encore.duel.issue, encore.duel.deja], [r.duel.lp, 'opponent', true]);
  assert.equal((await fantome('Max', { operation: 'lire', code })).duel.lp, r.duel.lp);
  const lignes = DB_TEST.sqlite.prepare('SELECT name_key, epreuve, wins, losses FROM duel_players ORDER BY name_key').all().map(x => ({ ...x }));
  assert.deepEqual(lignes, [{ name_key: 'lucie', epreuve: 'longueur', wins: 0, losses: 1 },
    { name_key: 'max', epreuve: 'longueur', wins: 1, losses: 0 }]);
  assert.equal((await duelBoard(DB_TEST, '100')).length, 0);
  assert.deepEqual(await mesDisciplines(DB_TEST, 'max'), []); // l'accueil de Sprinter ne montre pas les sauts
  assert.equal((await duelBoard(DB_TEST, 'longueur'))[0].name, 'Max');
  // rejouer l'historique retrouve le meme classement
  const avant = DB_TEST.sqlite.prepare('SELECT name_key, epreuve, lp, wins, serie FROM duel_players ORDER BY name_key').all();
  await recalculerClassement(DB_TEST);
  assert.deepEqual(DB_TEST.sqlite.prepare('SELECT name_key, epreuve, lp, wins, serie FROM duel_players ORDER BY name_key').all(), avant);
});

test('le mot du vainqueur arrive a celui qui a lance, qui repond et prend sa revanche', async () => {
  const { code } = await lancer('Lucie', [600, 650, 640]);
  const id = 'SJ' + code;
  await repondre('Max', code, [0, 640, 700]);
  // une version d'avant, qui ne sait lire que des secondes, ne voit rien
  assert.deepEqual((await annonces('Lucie', '')).filter(x => x.id === id), []);
  const [a] = (await annonces('Lucie')).filter(x => x.id === id);
  assert.deepEqual([a.role, a.issue, a.adversaire, a.mon_ms, a.son_ms, a.races[0]], ['challenger', 'opponent', 'Max', 650, 700, 'longueur']);
  assert.ok(a.lp <= 0);
  // seul le vainqueur parle, une fois
  await http('/duel/mot', { nom: 'Lucie', status: 403, corps: { id, texte: 'non' } });
  await vu('Lucie', [id]);
  assert.equal((await annonces('Lucie')).length, (await annonces('Lucie')).filter(x => x.id !== id).length);
  await http('/duel/mot', { nom: 'Max', corps: { id, texte: 'Belle planche', contre: 'Lucie' } });
  await http('/duel/mot', { nom: 'Max', status: 409, corps: { id, texte: 'encore' } });
  assert.equal((await fantome('Max', { operation: 'lire', code })).duel.dit, true);
  // le resultat etait deja vu : le mot revient quand meme, a la perdante seule
  const [m] = (await annonces('Lucie')).filter(x => x.id === id);
  assert.equal(m.mot, 'Belle planche');
  assert.equal((await annonces('Max')).filter(x => x.id === id).length, 0);
  await http('/duel/reponse', { nom: 'Lucie', corps: { id, reponse: 'r_bien' } });
  await vu('Lucie', [id]);
  assert.equal((await annonces('Lucie')).filter(x => x.id === id).length, 0);
  const [rep] = (await annonces('Max')).filter(x => x.id === id);
  assert.deepEqual([rep.role, rep.reponse, rep.adversaire, rep.mon_ms], ['opponent', 'r_bien', 'Lucie', 700]);
  await vu('Max', [id]);
  assert.equal((await annonces('Max')).filter(x => x.id === id).length, 0);
  // LA REVANCHE : les sauts de Max, essai par essai, et rien ne repart au serveur
  const v = await fantome('Lucie', { operation: 'revanche', code });
  assert.deepEqual([v.createur, v.nom, v.cible, v.marques], [false, 'Max', 700, [0, 640, 700]]);
  assert.deepEqual(v.traces, [null, image(101), image(102)]);
  assert.deepEqual(v.trace, image(102));
  assert.deepEqual(v.resultats, [{ name: 'Lucie', cm: 650, essais: [600, 650, 640], moi: 1 }]);
  // celui qui a releve retrouve les sauts de Lucie pour les rejouer
  assert.deepEqual((await fantome('Max', { operation: 'revanche', code })).traces, [image(0), image(1), image(2)]);
  await fantome('Zoe', { operation: 'revanche', code }, 400);
});

test('le lanceur qui gagne : son mot arrive au releveur, sa voix s efface a la lecture', async () => {
  const { code } = await lancer('Lucie', [800], { epreuve: 'longueur' });
  const id = 'SJ' + code;
  const r = await repondre('Max', code, [799]);
  assert.equal(r.duel.issue, 'challenger');
  assert.equal(r.duel.pieces, undefined);
  await fantome('Lucie', { operation: 'revanche', code }, 404); // personne ne l'a battue
  await http('/duel/mot', { nom: 'Lucie', corps: { id, texte: 'A un centimetre' } });
  const [m] = (await annonces('Max')).filter(x => x.id === id);
  assert.deepEqual([m.role, m.mot, m.adversaire, m.mon_ms, m.son_ms], ['opponent', 'A un centimetre', 'Lucie', 799, 800]);
  // un tiers n'accuse pas reception a sa place
  await vu('Zoe', [id]);
  assert.equal((await annonces('Max')).filter(x => x.id === id).length, 1);
  await vu('Max', [id]);
  assert.equal((await annonces('Max')).filter(x => x.id === id).length, 0);
  const nul = await lancer('Lucie', [700]);
  assert.equal((await repondre('Max', nul.code, [700])).duel.issue, 'draw');
  assert.equal((await repondre('Max', (await lancer('Lucie', [1500], { epreuve: 'triple' })).code, [1501], { epreuve: 'triple' })).duel.epreuve, 'triple');
});

// (ouvert a tous le 23/12/2026 : DUEL_SAUT_PUBLIC)
test('canal public : le duel se regle aussi, une seule fois', async () => {
  publicCanal = true;
  const { code } = await lancer('Lucie', [700]);
  const r = await repondre('Max', code, [710]);
  assert.equal(r.resultats[0].cm, 710);
  assert.equal(r.duel.issue, 'opponent');
  assert.equal((await annonces('Lucie')).filter(x => x.id === r.duel.id).length, 1);
  assert.equal((await repondre('Max', code, [710])).duel.deja, true);
  assert.equal(DB.sqlite.prepare('SELECT COUNT(*) AS n FROM duel_results').get().n, 1);
});
