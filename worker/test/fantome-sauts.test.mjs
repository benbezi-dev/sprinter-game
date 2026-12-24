import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';

const DB = baseD1();
DB.sqlite.exec(`CREATE TABLE player_devices(name_key TEXT, device_id TEXT, added_at INTEGER);
  INSERT INTO player_devices VALUES ('lucie', 'test-lucie', 0), ('max', 'test-max', 0)`);
// La limite d'envois compte par adresse : chaque partie du test a la sienne.
let reseau = '192.0.2.';
async function appel(name, body, status = 200) {
  const request = new Request('https://test.local/sauts/fantome', {
    method: 'POST', headers: { 'Content-Type': 'application/json',
      'CF-Connecting-IP': reseau + (name === 'Lucie' ? 1 : 2) },
    // la règle des records du monde (sauts.js), ouverte à tous le 16/12/2026
    body: JSON.stringify({ name, device_id: 'test-' + name.toLowerCase(), epreuve: 'longueur', regle: 'records-du-monde', ...body }),
  });
  const res = await worker.fetch(request, { DB, ADMIN_CLE: 'local' }, { waitUntil() {} });
  assert.equal(res.status, status);
  return res.json();
}
// (le duel regle avec la reponse, ouvert a tous le 23/12/2026, est verifie dans duel-sauts.test.mjs)
const sansDuel = ({ duel, ...reste }) => reste;
const trace = [10, 60, 110].map(t => [t, t * 5, ...Array(19).fill(0)]);
const creer = { operation: 'creer', requete: crypto.randomUUID(), essais: [740], trace };
await appel('Lucie', { ...creer, device_id: 'test-max' }, 403);
for (const essais of [[0], [-1], [1101], [740, 730], [770, 0, '790']])
  await appel('Lucie', { ...creer, essais }, 400);
for (const mauvais of [null, [], [1, 2], [...trace].reverse(), [trace[0], Array(21).fill(1e9)]])
  await appel('Lucie', { ...creer, trace: mauvais }, 400);
await appel('Max', { operation: 'lire', code: 'ZZZZZZ' }, 404);
for (const [epreuve, essais, reponse] of [
  ['longueur', [740], [741]], ['triple', [1540, 0, 1480], [1200, 1540, 0]], ['longueur', [820], [0]],
]) {
  const demande = { ...creer, epreuve, essais, requete: crypto.randomUUID() };
  const h = await appel('Lucie', demande);
  assert.equal(h.createur, true);
  assert.equal(h.trace, null);
  assert.equal((await appel('Lucie', demande)).code, h.code);
  const lecture = { operation: 'lire', code: h.code };
  const d = await appel('Max', lecture);
  assert.deepEqual(d.trace, trace);
  assert.equal(d.epreuve, epreuve);
  assert.equal(d.format, essais.length);
  assert.deepEqual(d.marques, essais);
  assert.equal(d.cible, Math.max(...essais));
  assert.equal(d.requete, undefined);
  const r = { operation: 'repondre', code: h.code, epreuve, essais: reponse };
  await appel('Lucie', r, 400);
  await appel('Max', { ...r, essais: reponse.length === 1 ? [740, 750, 760] : [740] }, 400);
  await appel('Max', { ...r, epreuve: 'hauteur' }, 400);
  const verdict = await appel('Max', r);
  assert.equal(verdict.trace, null);
  assert.deepEqual(verdict.resultats[0].essais, reponse);
  assert.equal(verdict.resultats[0].cm, Math.max(...reponse));
  assert.deepEqual(sansDuel(await appel('Max', r)), sansDuel(verdict));
  await appel('Max', { ...r, essais: reponse.map(() => 790) }, 409);
  assert.deepEqual(sansDuel(await appel('Max', lecture)), sansDuel(verdict));
  const bilan = await appel('Lucie', lecture);
  assert.equal(bilan.resultats[0].name, 'Max');
  assert.equal(bilan.resultats[0].moi, 0);
}
// Un fantôme par saut : chaque essai revient à son rang, le nul jamais élancé reste vide,
// et un défi sans `traces` (ancienne version) se lit comme avant.
reseau = '198.51.100.';
const saut = k => trace.map(f => f.map((v, i) => i === 1 ? v + k : v));
const parSaut = { ...creer, essais: [700, 0, 712], traces: [saut(1), null, saut(3)] };
for (const traces of [[saut(1)], [null, null, saut(3)], [saut(1), null, [1]], 'x'])
  await appel('Lucie', { ...parSaut, requete: crypto.randomUUID(), traces }, 400);
const concours = await appel('Lucie', { ...parSaut, requete: crypto.randomUUID() });
assert.equal(concours.traces, null);
const lu = await appel('Max', { operation: 'lire', code: concours.code });
assert.deepEqual(lu.traces, parSaut.traces);
assert.deepEqual(lu.trace, trace);
assert.equal((await appel('Max', { operation: 'repondre', code: concours.code, essais: [701, 0, 0] })).traces, null);
const ancien = await appel('Lucie', { ...creer, requete: crypto.randomUUID() });
const luAncien = await appel('Max', { operation: 'lire', code: ancien.code });
assert.equal(luAncien.traces, null);
assert.deepEqual(luAncien.trace, trace);
// Une base d'avant, sans la nouvelle table : elle se crée à la première lecture.
DB.sqlite.exec('DROP TABLE sauts_fantomes_traces');
assert.deepEqual((await appel('Max', { operation: 'lire', code: ancien.code })).trace, trace);
reseau = '203.0.113.';
// Viser des adversaires : seuls les vrais noms, jamais soi, cinquante au plus ; le
// rejeu ne vise personne deux fois ; chacun le retrouve dans ses défis reçus.
assert.deepEqual((await appel('Max', { operation: 'recus' })).recus.length, 0);
const vise = { ...creer, requete: crypto.randomUUID(), essais: [700, 0, 712],
  cibles: ['max', 'Lucie', 'Inconnu', 'MAX', 42, '', 'x'.repeat(30)] };
const envoi = await appel('Lucie', vise);
assert.deepEqual(envoi.cibles, ['max', 'Inconnu']);
assert.deepEqual(envoi.prevenus, ['max']);
assert.deepEqual((await appel('Lucie', vise)).cibles, []);
const recus = (await appel('Max', { operation: 'recus' })).recus;
assert.equal(recus.length, 1);
assert.equal(recus[0].code, envoi.code);
assert.equal(recus[0].nom, 'Lucie');
assert.equal(recus[0].format, 3);
assert.equal(recus[0].cible, 712);
assert.equal(recus[0].fait, false);
await appel('Max', { operation: 'repondre', code: envoi.code, essais: [720, 0, 0] });
const apres = (await appel('Max', { operation: 'recus' })).recus[0];
assert.equal(apres.fait, true);
assert.equal(apres.moi, 720);
assert.equal((await appel('Lucie', { operation: 'recus' })).recus.length, 0);
const neuf = Array.from({ length: 60 }, (_, i) => 'Joueur' + i);
assert.equal((await appel('Lucie', { ...creer, requete: crypto.randomUUID(), cibles: neuf })).cibles.length, 50);
console.log('OK · fantômes, codes, 1 et 3 essais, meilleur saut, nul, égalité, rejeu et contrôle des traces');
console.log('OK · fantômes envoyés à des adversaires : cibles, défis reçus, réponse, rejeu sans doublon');
console.log('OK · un fantôme par saut : rangs, nul, contrôle, ancien défi, table créée à la volée');
