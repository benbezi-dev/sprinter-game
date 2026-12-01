// La confirmation : figer, confirmer, attribuer en une fois.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import {
  gelerSelection, repondreSelection, attribuerSelection, rangSelection, listeSelection,
  cloturerEcheances, ensureChampTables,
} from '../src/championnats.js';
import { ensureDuelTables } from '../src/duels.js';

const H = 3_600_000;

async function base({ fictifs = 0 } = {}) {
  const db = baseD1();
  await ensureDuelTables(db);
  await ensureChampTables(db);
  const now = Date.now();
  const joueurs = [];
  for (let i = 0; i < 50; i++) joueurs.push([`fr${i}`, 'test', 1000 - i]);
  for (let i = 0; i < fictifs; i++) joueurs.push([`bot${i}`, 'fictif', 100 - i]);
  for (const [k, source, lp] of joueurs) {
    await db.prepare(`INSERT INTO player_pays (name_key, pays, continent, source, vu_le) VALUES (?,?,?,?,?)`)
      .bind(k, 'FR', 'EU', source, now).run();
    await db.prepare(`INSERT INTO duel_players (name_key, name, epreuve, mmr, palier, lp, wins, losses, draws, updated_at)
                      VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(k, k.toUpperCase(), '60s', 1500 - lp, 5, lp, 1, 0, 0, now).run();
  }
  const debut = now + 72 * H;
  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, cloture, phase, etat, cree_le, engagement)
                    VALUES ('FR-1', 'national', 'FR', '60s', ?, ?, 'series', 'annoncee', ?, 1)`)
    .bind(debut, now - 60_000, now).run();
  return { db, now };
}
const statutDe = async (db, k) =>
  (await db.prepare(`SELECT statut FROM champ_selection WHERE edition = 'FR-1' AND name_key = ?`).bind(k).first())?.statut;
const engager = (db, k) =>
  db.prepare(`INSERT INTO champ_engagements (edition, name_key, le) VALUES ('FR-1', ?, 0)`).bind(k).run();

test('gel : a confirmer, confirme d avance, liste d attente, disponible d avance', async () => {
  const { db, now } = await base();
  await engager(db, 'fr3');
  await engager(db, 'fr40');
  const r = await gelerSelection(db, 'FR-1', now);
  assert.equal(r.etat, 'confirmation');
  assert.equal(r.confirmationFin, now + 24 * H);
  assert.equal(await statutDe(db, 'fr0'), 'a_confirmer');
  assert.equal(await statutDe(db, 'fr3'), 'confirme');
  assert.equal(await statutDe(db, 'fr35'), 'attente');
  assert.equal(await statutDe(db, 'fr40'), 'disponible');
  assert.equal(await statutDe(db, 'fr48'), undefined);       // au-dela des 16 d'attente
  const moi = await rangSelection(db, 'fr35');
  assert.equal(moi.phase, 'confirmation');
  assert.equal(moi.statut, 'attente');
  assert.equal(moi.rangAttente, 4);
  // fr40 (disponible) est derriere lui : il lui faut une seule place.
  assert.equal(moi.besoin, 1);
  assert.equal((await rangSelection(db, 'fr41')).besoin, 2);
});

test('reponses : confirmer est definitif, decliner libere, l echeance est verifiee', async () => {
  const { db, now } = await base();
  await gelerSelection(db, 'FR-1', now);
  const a = await repondreSelection(db, 'fr0', 'confirme', now + H);
  assert.equal(a.statut, 'confirme');
  // Rejouer la meme reponse est sans effet ; changer d'avis est refuse.
  assert.equal((await repondreSelection(db, 'fr0', 'confirme', now + H)).statut, 'confirme');
  assert.equal((await repondreSelection(db, 'fr0', 'decline', now + H)).code, 409);
  const b = await repondreSelection(db, 'fr1', 'decline', now + H);
  assert.equal(b.statut, 'decline');
  assert.equal(b.libres, 1);
  // Un joueur hors selection, un geste qui ne correspond pas a son statut.
  assert.equal((await repondreSelection(db, 'fr49', 'disponible', now + H)).code, 403);
  assert.equal((await repondreSelection(db, 'fr35', 'confirme', now + H)).code, 409);
  // Apres l'echeance, plus rien.
  assert.equal((await repondreSelection(db, 'fr2', 'confirme', now + 25 * H)).erreur, 'delai depasse');
});

test('attribution : forfait, places aux disponibles dans l ordre du classement', async () => {
  const { db, now } = await base();
  await gelerSelection(db, 'FR-1', now);
  // 29 confirment ; fr1 decline ; fr2 et fr5 ne repondent pas : 3 places.
  for (let i = 0; i < 32; i++) if (![1, 2, 5].includes(i)) await repondreSelection(db, 'fr' + i, 'confirme', now + H);
  await repondreSelection(db, 'fr1', 'decline', now + H);
  // Liste d'attente : fr33 ne dit rien, fr34, fr36, fr37 et fr38 sont disponibles.
  // Deux « clics » simultanes ne se disputent rien : c'est le rang qui decide.
  await Promise.all(['fr38', 'fr37', 'fr36', 'fr34'].map(k => repondreSelection(db, k, 'disponible', now + 2 * H)));
  await repondreSelection(db, 'fr36', 'attente', now + 3 * H);     // se retire

  const r = await attribuerSelection(db, 'FR-1', now + 24 * H);
  assert.equal(r.etat, 'ouverte');
  assert.equal(r.partants, 32);
  assert.equal(r.repeches, 3);
  assert.equal(await statutDe(db, 'fr2'), 'forfait');
  assert.equal(await statutDe(db, 'fr34'), 'repeche');
  assert.equal(await statutDe(db, 'fr37'), 'repeche');
  assert.equal(await statutDe(db, 'fr38'), 'repeche');
  assert.equal(await statutDe(db, 'fr33'), 'attente');
  assert.equal(await statutDe(db, 'fr36'), 'attente');
  const partant = (k) => db.prepare(`SELECT 1 AS x FROM champ_partants WHERE edition = 'FR-1' AND name_key = ?`).bind(k).first();
  assert.ok(await partant('fr34'));
  assert.equal(await partant('fr1'), null);
  assert.equal(await partant('fr2'), null);

  const moi = await rangSelection(db, 'fr37');
  assert.equal(moi.phase, 'officielle');
  assert.equal(moi.statut, 'repeche');
  assert.equal(moi.retenu, true);
  assert.ok(moi.course);
  const liste = await listeSelection(db, 'fr37', 'FR-1');
  assert.equal(liste.phase, 'officielle');
  assert.equal(liste.lignes.filter(l => l.retenu).length, 32);
});

test('places encore vides : des fictifs completent la grille', async () => {
  const { db, now } = await base({ fictifs: 5 });
  await gelerSelection(db, 'FR-1', now);
  for (let i = 0; i < 30; i++) await repondreSelection(db, 'fr' + i, 'confirme', now + H);
  // fr30 et fr31 forfait, personne de disponible : deux fictifs hors liste.
  const r = await attribuerSelection(db, 'FR-1', now + 24 * H);
  assert.equal(r.etat, 'ouverte');
  assert.equal(r.partants, 32);
  assert.equal(await statutDe(db, 'bot0'), 'repeche');
  assert.equal(await statutDe(db, 'bot1'), 'repeche');
  assert.equal(await statutDe(db, 'bot2'), undefined);
});

test('le cron : gel a la cloture, attribution a l echeance', async () => {
  const { db, now } = await base();
  const a = await cloturerEcheances(db, now);
  assert.equal(a.gelees.length, 1);
  for (let i = 0; i < 32; i++) await repondreSelection(db, 'fr' + i, 'confirme', now + H);
  const rien = await cloturerEcheances(db, now + 2 * H);
  assert.equal(rien.attribuees.length, 0);
  const b = await cloturerEcheances(db, now + 25 * H);
  assert.equal(b.attribuees.length, 1);
  assert.equal(b.attribuees[0].partants, 32);
});
