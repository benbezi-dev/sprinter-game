// Le classement des vrais joueurs de la carriere d'athlete (src/athletes.js). node worker/test/athletes.test.mjs
import assert from 'node:assert/strict';
import { refusDuRecord, noterRecordAthlete, classementAthletes, FENETRE_MS } from '../src/athletes.js';
import { baseD1 } from './d1-sqlite.mjs';

/** Une trace honnete : la distance en decimetres tous les 0,08 s, a vitesse constante, jusqu'au-dela de la ligne. */
const trace = (metres, s) => Array.from({ length: Math.ceil(s / 0.08) + 4 }, (_, i) => Math.round(Math.min(metres + 2, metres / s * i * 0.08) * 10));
const corps = (o = {}) => ({ epreuve: '100', categorie: 'Minime', sexe: 'f', departement: '27', region: 'NOR', chrono_ms: 12400, trace: trace(100, 12.4), ...o });

// 1. Ce qui n'entre pas
assert.equal(refusDuRecord(corps()), null, 'une course honnete passe');
assert.equal(refusDuRecord(corps({ epreuve: '60' })), 'epreuve invalide');
assert.equal(refusDuRecord(corps({ categorie: 'Poussin' })), 'categorie invalide');
assert.equal(refusDuRecord(corps({ departement: '99' })), 'departement invalide');
assert.equal(refusDuRecord(corps({ departement: '976', region: 'MAY' })), null, 'Mayotte existe');
assert.equal(refusDuRecord(corps({ region: 'XYZ' })), 'region invalide');
assert.match(refusDuRecord(corps({ trace: undefined })), /trace refusee : trace absente/);
assert.match(refusDuRecord(corps({ chrono_ms: 11000 })), /trace refusee : la ligne est franchie/, 'un faux chrono sur une vraie trace');
assert.equal(refusDuRecord(corps({ chrono_ms: 6000, trace: trace(100, 6) })), 'chrono impossible', 'sous le plancher du moteur');
const recule = trace(100, 12.4); recule[50] = 0;
assert.match(refusDuRecord(corps({ trace: recule })), /recule/);

// 2. Le meilleur reste, les douze mois comptent, la categorie change tout
const db = baseD1();
const now = 1_800_000_000_000;
const noter = (o) => noterRecordAthlete(db, { nameKey: 'lina', nom: 'Lina', deviceId: 'd1', epreuve: '100', categorie: 'Minime',
  sexe: 'f', departement: '27', region: 'NOR', chronoMs: 12400, now, ...o });
assert.equal((await noter()).nouveau, true);
assert.equal((await noter({ chronoMs: 12900 })).chrono_ms, 12400, 'moins bien : le record reste');
assert.equal((await noter({ chronoMs: 12100 })).chrono_ms, 12100, 'mieux : il remplace');
assert.equal((await noter({ chronoMs: 12600, now: now + FENETRE_MS + 1 })).chrono_ms, 12600, 'record perime : remplace meme par moins bien');
assert.equal((await noter({ chronoMs: 12900, categorie: 'Cadet', now: now + FENETRE_MS + 2 })).chrono_ms, 12900, 'nouvelle categorie : on repart');

// 3. Le classement par echelle
const t = now + FENETRE_MS + 10;
for (const [k, dep, reg, ms] of [['a', '27', 'NOR', 12000], ['b', '76', 'NOR', 11800], ['c', '13', 'PAC', 11500], ['d', '27', 'NOR', 13000]]) {
  await noterRecordAthlete(db, { nameKey: k, nom: k.toUpperCase(), deviceId: k, epreuve: '200', categorie: 'Minime', sexe: 'f',
    departement: dep, region: reg, chronoMs: ms, now: t });
}
await noterRecordAthlete(db, { nameKey: 'm', nom: 'M', deviceId: 'm', epreuve: '200', categorie: 'Minime', sexe: 'm', departement: '27', region: 'NOR', chronoMs: 10000, now: t });
const q = (echelle) => classementAthletes(db, { epreuve: '200', categorie: 'Minime', sexe: 'f', echelle, code: '27', region: 'NOR', now: t });
assert.deepEqual((await q('dep')).map(l => l.nom), ['A', 'D'], 'le departement, du plus rapide au plus lent, sans les garcons');
assert.deepEqual((await q('region')).map(l => l.nom), ['B', 'A', 'D']);
assert.deepEqual((await q('france')).map(l => l.nom), ['C', 'B', 'A', 'D']);
assert.equal((await q('france'))[0].departement, '13', 'chaque ligne dit ou le joueur court');
const tard = await classementAthletes(db, { epreuve: '200', categorie: 'Minime', sexe: 'f', echelle: 'france', now: t + FENETRE_MS + 1 });
assert.equal(tard.length, 0, 'plus de douze mois : plus personne');

console.log('ok athletes.test');
