// Exerce les routes du vrai worker sur une base SQLite éphémère (Node 22+).
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import { sauts } from '../src/sauts.js';

const DB = baseD1();
const sql = DB.sqlite;
sql.exec(`CREATE TABLE player_devices(name_key TEXT, device_id TEXT, added_at INTEGER);
  INSERT INTO player_devices VALUES ('lucie', 'test-lucie', 0), ('max', 'test-max', 0)`);
async function appel(route, body, status = 200) {
  const request = new Request('https://test.local/sauts/' + route, body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    // la règle des records du monde (sauts.js), ouverte à tous le 16/12/2026
    body: JSON.stringify({ name: 'Max', device_id: 'test-max', epreuve: 'longueur', regle: 'records-du-monde', ...body }),
  } : {});
  const res = await worker.fetch(request, { DB, ADMIN_CLE: 'local' }, { waitUntil() {} });
  const result = await res.json();
  assert.equal(res.status, status, route + ' ' + JSON.stringify(result).slice(0, 140));
  return result;
}

const lucie = { name: 'Lucie', device_id: 'test-lucie' };
const top = 'top?epreuve=longueur&name=Max';
const arene = 'arene?epreuve=longueur&name=Max';
assert.deepEqual((await appel(top)).lignes, []);
await appel('record', { name: 'Lucie', cm: 740, vent: 0 }, 403);
await appel('record', { cm: 740, vent: 2.1 }, 400);
await appel('record', { cm: 1700, vent: 0 }, 400);
await appel('record', { cm: 896, vent: 0 }, 400);                  // au-dessus du record du monde
await appel('record', { cm: 700, vent: 0, regle: undefined }, 426); // une ancienne appli, sans la règle
await appel('record', { cm: 740, vent: 0, epreuve: '100' }, 400);
await appel('record', { cm: 246, epreuve: 'hauteur' }, 400);         // la hauteur, ouverte à tous le 23/12, sous son record
await appel('record', { cm: 720, vent: 2 });
await appel('record', { cm: 680, vent: 0 });
await appel('record', { cm: 1700, vent: 0, epreuve: 'triple' });
await appel('record', { ...lucie, cm: 740, vent: 0 });
const { lignes, moi } = await appel(top);
assert.deepEqual(lignes.map(l => l.cm), [740, 720]);
assert.equal(moi.place, 2);
assert.equal(lignes[0].device_id, undefined);
const cible = { rival: lignes[0].id, cible: 740 };
await appel('defier', { rival: moi.id, cible: 720 }, 409);
await appel('defier', { ...cible, epreuve: 'triple' }, 409);
await appel('defier', { ...cible, cible: 100 }, 409);
const { id } = await appel('defier', cible);
await appel('record', { ...lucie, cm: 800, vent: -1 });
await appel('resultat', { id, essais: [750] }, 400);
const duel = { id, essais: [0, 750, 690] };
await appel('resultat', { ...lucie, ...duel }, 404);
// Une panne lors de l'inscription du record doit annuler aussi le verdict.
sql.exec(`CREATE TRIGGER panne BEFORE UPDATE ON sauts_records
  BEGIN SELECT RAISE(ABORT, 'panne de test'); END`);
await assert.rejects(appel('resultat', duel), /panne de test/);
assert.equal((await appel(arene)).moi.victoires, 0);
sql.exec('DROP TRIGGER panne');
await appel('resultat', duel);
await appel('resultat', duel);
await appel('resultat', { id, essais: [890, 0, 0] }, 409);
assert.equal((await appel(top)).moi.cm, 750);
assert.equal((await appel(arene)).moi.place, 1);
assert.equal((await appel(arene)).moi.victoires, 1);
assert.equal((await appel('arene?epreuve=triple&name=Max')).moi.victoires, 0);
for (const cm of [0, 800, 801]) {
  const revanche = await appel('defier', { ...cible, cible: 800 });
  await appel('resultat', { id: revanche.id, essais: [cm, 0, 0] });
  assert.equal((await appel(arene)).moi.victoires, 1);
}
const ajout = sql.prepare("INSERT INTO sauts_records(epreuve, name_key, name, cm, at) VALUES ('longueur', ?, ?, 810, 0)");
for (let i = 0; i < 501; i++) ajout.run('test' + i, 'Test' + i);
const final = await appel(top);
assert.equal(final.lignes.length, 500);
assert.equal(final.lignes[499].place, 1);
assert.equal(final.moi.place, 502);
// La hauteur : la barre du duel est un centimètre plus haut.
// Le canal de test vit sous la règle des records du monde (sauts.js) : chaque marque la porte.
const REGLE = { regle: 'records-du-monde' };
const haut = (action, nom, body) => sauts(DB, action, 'hauteur', nom, { ...REGLE, ...body }, true);
await haut('record', 'Lucie', { cm: 201 });
const barre = (await haut('top', 'Max', {})).corps.lignes[0];
const defi = (await haut('defier', 'Max', { rival: barre.id, cible: 201 })).corps;
assert.equal((await haut('resultat', 'Max', { id: defi.id, essais: [0, 205, 0] })).status, 400);
await haut('resultat', 'Max', { id: defi.id, essais: [0, 202, 0] });
assert.equal((await haut('arene', 'Max', {})).corps.moi.victoires, 1);
// Un rival au record du monde : la barre reste au record, et le passer fait un nul, pas un refus.
await haut('record', 'Lucie', { cm: 245 });
const auRecord = (await haut('defier', 'Max', { rival: barre.id, cible: 245 })).corps;
assert.equal((await haut('resultat', 'Max', { id: auRecord.id, essais: [0, 246, 0] })).status, 400);
assert.deepEqual((await haut('resultat', 'Max', { id: auRecord.id, essais: [245, 0, 0] })).corps, { cm: 245, cible: 245 });
assert.equal((await haut('arene', 'Max', {})).corps.moi.victoires, 1);

// LA RÈGLE DES RECORDS DU MONDE (16/12/2026), sur le canal de test.
const test = (action, ep, nom, body) => sauts(DB, action, ep, nom, body, true);
// sans la règle : refusé (une ancienne version de l'appli saute sans plafond)
assert.equal((await test('record', 'longueur', 'Max', { cm: 700, vent: 0 })).status, 426);
assert.equal((await test('defier', 'longueur', 'Max', { rival: 1, cible: 700 })).status, 426);
assert.equal((await test('resultat', 'longueur', 'Max', { id: 1, essais: [700] })).status, 426);
// jamais au-dessus du record du monde masculin : 8,95 m, 18,29 m, 2,45 m
assert.equal((await test('record', 'longueur', 'Max', { ...REGLE, cm: 896, vent: 0 })).status, 400);
assert.equal((await test('record', 'triple', 'Max', { ...REGLE, cm: 1830, vent: 0 })).status, 400);
assert.equal((await test('record', 'hauteur', 'Max', { ...REGLE, cm: 246 })).status, 400);
// l'égaler, oui — et le stade où il est sauté prend son record
assert.equal((await test('record', 'longueur', 'Max', { ...REGLE, cm: 895, vent: 0, stade: 'danube' })).corps.record_stade, true);
assert.equal((await test('record', 'longueur', 'Lucie', { ...REGLE, cm: 880, vent: 0, stade: 'danube' })).corps.record_stade, undefined);
await test('record', 'longueur', 'Lucie', { ...REGLE, cm: 880, vent: 0, stade: 'pas-un-stade' });
await test('record', 'triple', 'Lucie', { ...REGLE, cm: 1829, vent: 1, stade: 'riviera' });
// l'onglet RECORDS : le monde, les pays (selon le drapeau), les continents, les stades
// (la table vient d'être créée par le premier record de stade : championnats.js)
sql.exec(`INSERT OR REPLACE INTO player_pays(name_key, pays, continent, source, vu_le)
  VALUES ('max', 'FR', 'EU', 'choix', 0), ('lucie', 'BE', 'EU', 'choix', 0)`);
const tab = (await test('records', 'longueur', 'Max', {})).corps;
assert.equal(tab.monde.cm, 895);
assert.equal(tab.monde.nom, 'Max');
assert.deepEqual(tab.nationaux.map(n => [n.pays, n.cm]), [['FR', 895], ['BE', 880]]);
assert.deepEqual(tab.continentaux.map(c => [c.continent, c.cm, c.pays]), [[tab.nationaux[0].continent, 895, 'FR']]);
assert.deepEqual(tab.stades.map(s => [s.stade, s.cm, s.nom]), [['danube', 895, 'Max']]);
assert.deepEqual((await test('records', 'triple', 'Max', {})).corps.stades.map(s => [s.stade, s.cm]), [['riviera', 1829]]);
// hors canal de test aussi, depuis l'ouverture à tous (PLAFOND_SAUTS_PUBLIC)
assert.equal((await sauts(DB, 'records', 'longueur', 'Max', {}, false)).status, 200);
assert.equal((await sauts(DB, 'record', 'longueur', 'Max', { cm: 1000, vent: 0 }, false)).status, 426);
assert.equal((await sauts(DB, 'record', 'longueur', 'Max', { ...REGLE, cm: 1000, vent: 0 }, false)).status, 400);
sql.close();
console.log('OK · Top 500, égalités, record homologué, identité, duels et séparation des épreuves');
