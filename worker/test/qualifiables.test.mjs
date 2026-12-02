// La liste des qualifiables : la portee suit l'echelon de l'edition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { listeSelection } from '../src/championnats.js';
import { ensureDuelTables } from '../src/duels.js';

async function peupler(db) {
  await ensureDuelTables(db);
  await listeSelection(db, 'x'); // cree les tables du championnat
  const now = Date.now();
  const joueurs = [];
  for (let i = 0; i < 40; i++) joueurs.push([`fr${i}`, 'FR', 'EU', 100 - i]);
  for (let i = 0; i < 10; i++) joueurs.push([`es${i}`, 'ES', 'EU', 200 - i]);
  for (let i = 0; i < 5; i++) joueurs.push([`us${i}`, 'US', 'NA', 300 - i]);
  for (const [k, pays, cont, lp] of joueurs) {
    await db.prepare(`INSERT INTO player_pays (name_key, pays, continent, source, vu_le) VALUES (?,?,?,?,?)`)
      .bind(k, pays, cont, 'test', now).run();
    await db.prepare(`INSERT INTO duel_players (name_key, name, epreuve, mmr, palier, lp, wins, losses, draws, updated_at)
                      VALUES (?,?,?,?,?,?,?,?,?,?)`)
      .bind(k, k.toUpperCase(), '60s', 1200, 5, lp, 1, 0, 0, now).run();
  }
  return now;
}

async function edition(db, id, echelon, zone) {
  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, cloture, phase, etat, cree_le)
                    VALUES (?,?,?,?,?,?,?,?,?)`)
    .bind(id, echelon, zone, '60s', Date.now() + 9e8, Date.now() + 5e8, 'series', 'annoncee', Date.now()).run();
}

test('national : rang dans le pays, liste des qualifiables', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'fr-1', 'national', 'FR');
  const r = await listeSelection(db, 'fr1');
  assert.equal(r.portee, 'national');
  assert.equal(r.moi.rangZone, 2);
  assert.equal(r.moi.total, 40);
  assert.equal(r.moi.rangSelection, 2);
  assert.ok(r.lignes.every(l => l.pays === 'FR'));
  assert.equal(r.lignes.filter(l => l.retenu).length, r.places);
  assert.ok(r.lignes.find(l => l.moi).rang === 2);
  assert.ok(!('force' in r.lignes[0]) && !('cle' in r.lignes[0]));
});

test('continental : rang sur le continent', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'eu-1', 'continental', 'EU');
  const r = await listeSelection(db, 'fr1', 'eu-1');
  assert.equal(r.portee, 'continental');
  assert.equal(r.moi.rangZone, 12); // 10 espagnols devant
  assert.equal(r.moi.total, 50);
});

test('mondial : rang mondial', async () => {
  const db = baseD1();
  await peupler(db);
  await edition(db, 'w-1', 'mondial', 'MONDE');
  const r = await listeSelection(db, 'fr1', 'w-1');
  assert.equal(r.portee, 'mondial');
  assert.equal(r.moi.rangZone, 17);
  assert.equal(r.moi.total, 55);
});

/* -------------------------------------------- l'edition active, a tous les echelons */
import { rangSelection, engager, editionActive } from '../src/championnats.js';

async function editionComplete(db, id, echelon, zone, { debut = Date.now() + 9e8, engagement = 0 } = {}) {
  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, cloture, phase, etat, cree_le, engagement)
                    VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, echelon, zone, '60s', debut, debut - 3 * 864e5, 'series', 'annoncee', Date.now(), engagement).run();
}

test('rangSelection : un continental seul annonce donne le rang continental', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'eu-1', 'continental', 'EU');
  const r = await rangSelection(db, 'fr1');
  assert.equal(r.echelon, 'continental');
  assert.equal(r.edition, 'eu-1');
  assert.equal(r.rang, 12);          // dix Espagnols devant
  assert.equal(r.retenu, true);
  assert.equal(r.barre, 'fr21');     // 32e du continent
});

test('editionActive : la plus proche gagne, le national avant le continental', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'eu-1', 'continental', 'EU', { debut: Date.now() + 20e8 });
  await editionComplete(db, 'fr-1', 'national', 'FR', { debut: Date.now() + 9e8 });
  assert.equal((await editionActive(db, 'FR')).id, 'fr-1');
  // Un Americain n'a ni ce national ni ce continental : rien.
  assert.equal(await editionActive(db, 'US'), null);
});

test('mondial avec engagement : on peut s engager, et le rang est mondial', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'w-1', 'mondial', 'MONDE', { engagement: 1 });
  const avant = await rangSelection(db, 'fr1');
  assert.equal(avant.echelon, 'mondial');
  assert.equal(avant.engagement, true);
  assert.equal(avant.engage, false);
  assert.equal(avant.rang, 1);       // personne d'autre n'est engage
  const apres = await engager(db, 'fr1', true);
  assert.equal(apres.engage, true);
  const ligne = await db.prepare(`SELECT 1 AS x FROM champ_engagements WHERE edition = 'w-1' AND name_key = 'fr1'`).first();
  assert.ok(ligne);
});

test('continental : les champions nationaux passent devant le classement', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'eu-1', 'continental', 'EU');
  for (const [k, zone] of [['fr30', 'FR'], ['es9', 'ES']]) {
    await db.prepare(`INSERT INTO champ_titres (echelon, zone, name_key, nom, libelle, edition, sacre_le, expire_le)
                      VALUES ('national', ?, ?, ?, 'Champion', 'x', ?, ?)`)
      .bind(zone, k, k.toUpperCase(), Date.now() - 1e6, Date.now() + 9e9).run();
  }
  const r = await rangSelection(db, 'fr1');
  // Deux champions d'office devant, puis les neuf Espagnols restants et fr0.
  assert.equal(r.rang, 13);
  const champion = await rangSelection(db, 'fr30');
  assert.ok(champion.rang <= 2);
});

/* ------------------------------------------------ rang borne en SQL, et cache */

test('engagement : barre parmi les engages, rang du joueur non engage compte', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'fr-e', 'national', 'FR', { engagement: 1 });
  // fr0..fr39 : on engage tout le monde sauf fr0 et fr5.
  for (let i = 0; i < 40; i++) {
    if (i === 0 || i === 5) continue;
    await db.prepare(`INSERT INTO champ_engagements (edition, name_key, le) VALUES ('fr-e', ?, 0)`).bind('fr' + i).run();
  }
  const moi = await rangSelection(db, 'fr5');
  // fr0 n'est pas engage et ne compte pas ; fr5 compte pour lui-meme.
  assert.equal(moi.rang, 5);
  assert.equal(moi.classes, 38);
  // 32 engages : fr1..fr4, fr6..fr33.
  assert.equal(moi.barre, 'fr33');
});

test('cache : s engager efface la barre gardee pour l edition', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'fr-c', 'national', 'FR', { engagement: 1 });
  for (let i = 1; i <= 32; i++) {
    await db.prepare(`INSERT INTO champ_engagements (edition, name_key, le) VALUES ('fr-c', ?, 0)`).bind('fr' + i).run();
  }
  assert.equal((await rangSelection(db, 'fr0')).barre, 'fr32');
  // fr0, devant tout le monde, s'engage : la barre remonte d'un cran tout de suite.
  const apres = await engager(db, 'fr0', true);
  assert.equal(apres.barre, 'fr31');
  assert.equal(apres.rang, 1);
});

test('cache de la liste : gardee une minute, effacee par un engagement', async () => {
  const db = baseD1();
  await peupler(db);
  await editionComplete(db, 'fr-l', 'national', 'FR', { engagement: 1 });
  for (let i = 1; i <= 33; i++) {
    await db.prepare(`INSERT INTO champ_engagements (edition, name_key, le) VALUES ('fr-l', ?, 0)`).bind('fr' + i).run();
  }
  const a = await listeSelection(db, 'fr0', 'fr-l');
  assert.equal(a.lignes[0].nom, 'FR1');
  // Un engagement ecrit a la main, sans passer par engager() : le cache sert
  // encore l'ancienne liste.
  await db.prepare(`DELETE FROM champ_engagements WHERE edition = 'fr-l' AND name_key = 'fr1'`).run();
  assert.equal((await listeSelection(db, 'fr0', 'fr-l')).lignes[0].nom, 'FR1');
  // engager() efface le cache de l'edition : fr0 apparait en tete.
  await engager(db, 'fr0', true);
  const c = await listeSelection(db, 'fr0', 'fr-l');
  assert.equal(c.lignes[0].nom, 'FR0');
  assert.equal(c.lignes[0].moi, true);
  assert.equal(c.moi.rangZone, 1);
  assert.equal(c.moi.total, 40);
});
