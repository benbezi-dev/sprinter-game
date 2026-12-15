// L'invitation en direct a un concours de Jumper (15/12/2026), par les vraies
// routes du worker sur une base node:sqlite : la sonnerie porte son propre
// genre, et l'invitation n'est proposee que si la salle de SALLES_SAUTS
// attend encore des sauteurs.
// node worker/test/direct-sauts.test.mjs
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import worker from '../src/index.js';
import { SalleSauts } from '../src/salle-sauts.js';
import { concours, entrer } from '../src/concours-sauts.js';

// 1. La sonde de la salle, sans s'y connecter.
async function salleAvec(feuille) {
  const ctx = {
    blockConcurrencyWhile: async f => f(),
    storage: { get: async () => feuille },
  };
  const salle = new SalleSauts(ctx);
  await Promise.resolve();
  return salle;
}
const sonde = async salle => (await salle.fetch(new Request('https://salle/etat?etat=1'))).json();

assert.deepEqual(await sonde(await salleAvec(undefined)), { ouverte: false }, 'pas de salle');
const feuille = concours('ABC123', 'longueur', 2, false, Date.now());
assert.deepEqual(await sonde(await salleAvec(feuille)), { ouverte: false }, 'salle vide');
entrer(feuille, 'Hote');
assert.deepEqual(await sonde(await salleAvec(feuille)), { ouverte: true }, 'un sauteur attend');
entrer(feuille, 'Autre');
assert.deepEqual(await sonde(await salleAvec(feuille)), { ouverte: false }, 'salle pleine');

// 2. Les routes.
const db = baseD1();
const sonneries = [];
let ouverte = true;
const demandees = [];
const env = {
  DB: db,
  BOITES: {
    idFromName: n => n,
    get: id => ({ fetch: async (_u, o) => { sonneries.push({ id, t: JSON.parse(o.body).t }); return new Response('{}'); } }),
  },
  SALLES: {
    idFromName: n => n,
    get: () => ({ fetch: async () => { throw new Error('une salle de Sprinter ne doit pas etre sondee'); } }),
  },
  SALLES_SAUTS: {
    idFromName: n => n,
    get: id => ({ fetch: async req => { demandees.push({ id, url: req.url }); return Response.json({ ouverte }); } }),
  },
};
async function appel(chemin, corps) {
  const attentes = [];
  const ctx = { waitUntil: p => attentes.push(Promise.resolve(p).catch(() => {})) };
  const init = { method: corps ? 'POST' : 'GET', headers: { 'CF-Connecting-IP': '203.0.113.' + Math.floor(Math.random() * 250) } };
  if (corps) { init.body = JSON.stringify(corps); init.headers['Content-Type'] = 'application/json'; }
  const r = await worker.fetch(new Request('https://w.example' + chemin, init), env, ctx);
  await Promise.all(attentes);
  return { status: r.status, json: await r.json() };
}

let r = await appel('/claim', { device_id: 'appareil-hote1', name: 'Hote' });
assert.equal(r.status, 200, JSON.stringify(r.json));
r = await appel('/claim', { device_id: 'appareil-cible', name: 'Cible' });
assert.equal(r.status, 200, JSON.stringify(r.json));

r = await appel('/direct/inviter', { device_id: 'appareil-hote1', nom: 'Hote', cibles: ['Cible', 'Personne'], code: 'abc123', epreuve: 'saut-longueur' });
assert.equal(r.status, 200, JSON.stringify(r.json));
assert.deepEqual(r.json.invites, ['Cible']);
assert.deepEqual(r.json.injoignables, ['Personne']);
assert.deepEqual(sonneries, [{ id: 'appareil-cible', t: 'direct_saut' }], 'la sonnerie dit que c’est un concours');

// Une salle qui attend : l'invitation est proposee, et c'est SALLES_SAUTS qui
// a ete sondee, sous le nom que lui donne /sauts/direct.
r = await appel('/direct/invitations?device_id=appareil-cible');
assert.equal(r.json.invitations.length, 1);
assert.equal(r.json.invitations[0].code, 'ABC123');
assert.equal(r.json.invitations[0].epreuve, 'saut-longueur');
assert.equal(r.json.invitations[0].de, 'Hote');
assert.equal(demandees.at(-1).id, 'prod-ABC123');
assert.ok(demandees.at(-1).url.includes('etat=1'));

// Pleine, partie ou fermee : on ne la propose plus.
ouverte = false;
r = await appel('/direct/invitations?device_id=appareil-cible');
assert.equal(r.json.invitations.length, 0);

// Une course de Sprinter garde sa sonnerie.
sonneries.length = 0;
r = await appel('/direct/inviter', { device_id: 'appareil-hote1', nom: 'Hote', cibles: ['Cible'], code: 'XYZ789', epreuve: '100' });
assert.deepEqual(sonneries.map(s => s.t), ['direct']);

console.log('ok direct-sauts');
