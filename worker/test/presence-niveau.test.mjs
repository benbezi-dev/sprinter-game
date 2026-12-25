// LE NIVEAU DE CARRIERE DANS LA PRESENCE : ce que la liste montre, et ce qu'elle refuse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Presence, niveauDe } from '../src/presence.js';

const prise = fiche => ({ f: fiche, envois: [], deserializeAttachment() { return this.f; }, serializeAttachment(x) { this.f = x; },
  send(m) { this.envois.push(m); }, close() { this.ferme = true; } });
const t = Date.now();
const fiche = (a, n, plus = {}) => ({ a, n, q: 'menu', d: t, o: t, v: t, ...plus });
const salle = (...ws) => new Presence({ getWebSockets: () => ws }, {});

test('niveauDe ne garde que 0 a 6', () => {
  assert.deepEqual([0, '3', 6].map(niveauDe), [0, 3, 6]);
  for (const v of [null, undefined, '', -1, 7, 2.5, 'national', {}, NaN]) assert.equal(niveauDe(v), null);
});

test('la liste donne le niveau, et null pour une version qui ne le dit pas', () => {
  const l = salle(prise(fiche('a', 'Ana', { l: 3 })), prise(fiche('b', 'Bob')), prise(fiche('c', 'Zoe', { l: 0 }))).liste('');
  assert.deepEqual(l.joueurs.map(j => [j.nom, j.niveau]), [['Ana', 3], ['Bob', null], ['Zoe', 0]]);
  assert.ok(!JSON.stringify(l).includes('"a"'), 'aucun identifiant d appareil ne sort');
});

test('monter de niveau met la fiche a jour sans toucher a « depuis »', () => {
  const ws = prise(fiche('a', 'Ana', { l: 1, d: 1 })), p = salle(ws);
  p.webSocketMessage(ws, '{"t":"quoi","q":"menu","niveau":2}');
  assert.equal(ws.f.l, 2); assert.equal(ws.f.d, 1);
  p.webSocketMessage(ws, '{"t":"quoi","q":"course"}');
  assert.equal(ws.f.l, 2, 'un message sans niveau ne l efface pas');
  p.webSocketMessage(ws, '{"t":"quoi","q":"menu","niveau":null}');
  assert.equal(ws.f.l, null, 'carriere effacee');
});
