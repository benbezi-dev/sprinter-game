// Devant le nom : les medailles du dernier championnat seulement. Au palmares : toutes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureChampTables, medaillesDe, palmaresDe, poserMedailles } from '../src/championnats.js';

const J = 86400000, SEPT = Date.UTC(2026, 8, 26), DEC = Date.UTC(2026, 11, 19);
const TOUS = ['barnabe', 'zeze', 'tom', 'jody', 'simi', 'andiii', 'eva', 'max'];
async function base() {
  const db = baseD1();
  await ensureChampTables(db);
  return db;
}
const edition = (db, id, debut, { zone = 'FR', echelon = 'national', epreuve = '60' } = {}) => db.prepare(
  `INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, phase, etat, cree_le)
   VALUES (?, ?, ?, ?, ?, 'finale', 'ouverte', ?)`).bind(id, echelon, zone, epreuve, debut, debut - 7 * J).run();
const poser = (db, id, cles, { zone = 'FR', echelon = 'national' } = {}) => poserMedailles(db, id, { echelon, zone },
  cles.map((cle, i) => ({ cle, nom: cle.toUpperCase(), place: i + 1 })));
const portees = async db => Object.fromEntries([...(await medaillesDe(db, TOUS))].map(([k, m]) => [k, m.zone + m.place]).sort());

test('le nouveau championnat retire les medailles du precedent, meme sur une autre distance', async () => {
  const db = await base();
  await edition(db, 'SEPT', SEPT, { epreuve: '100' });
  await poser(db, 'SEPT', ['barnabe', 'zeze', 'tom']);
  assert.deepEqual(await portees(db), { barnabe: 'FR1', tom: 'FR3', zeze: 'FR2' });
  // Le suivant est ouvert mais pas fini : rien ne bouge avant son podium.
  await edition(db, 'DEC', DEC);
  assert.deepEqual(await portees(db), { barnabe: 'FR1', tom: 'FR3', zeze: 'FR2' });
  // Zeze, argent en septembre, prend le bronze : il ne porte plus que le bronze.
  await poser(db, 'DEC', ['jody', 'simi', 'zeze']);
  assert.deepEqual(await portees(db), { jody: 'FR1', simi: 'FR2', zeze: 'FR3' });

  const p = await palmaresDe(db, 'Zeze');
  assert.deepEqual(p.map(m => [m.titre, m.epreuve, m.place]).sort((a, b) => a[2] - b[2]),
    [['Championnat de France', '100', 2], ['Championnat de France', '60', 3]]);
  assert.ok(p.every(m => m.obtenu_le > 0));
  assert.equal((await palmaresDe(db, 'barnabe')).length, 1);
  assert.deepEqual(await palmaresDe(db, 'max'), []);
});

test('un autre pays et un autre echelon ne retirent rien ; deux epreuves du meme weekend comptent ensemble', async () => {
  const db = await base();
  await edition(db, 'FR60', SEPT);
  await edition(db, 'FR200', SEPT, { epreuve: '200' });
  await poser(db, 'FR60', ['barnabe']);
  await poser(db, 'FR200', ['jody']);
  await edition(db, 'BE', DEC, { zone: 'BE' });
  await poser(db, 'BE', ['eva'], { zone: 'BE' });
  await edition(db, 'EU', DEC, { zone: 'EU', echelon: 'continental' });
  await poser(db, 'EU', ['max'], { zone: 'EU', echelon: 'continental' });
  assert.deepEqual(await portees(db), { barnabe: 'FR1', eva: 'BE1', jody: 'FR1', max: 'EU1' });
});
