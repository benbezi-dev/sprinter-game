import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import {
  ensureChampTables, contexteCourse, enregistrerCourse, etatEdition, courirSansPersonne, cloturerAuxHeures,
} from '../src/championnats.js';
import { PETITES_FINALES } from '../src/championnats-config.js';

// La course pour la 3e place du Championnat de France 60 m en salle (21/12/2026).
const ED = '8FSNUVQP';
const PF = PETITES_FINALES[ED];

async function baseFinaleCourue() {
  const db = baseD1();
  await ensureChampTables(db);
  const debut = Date.UTC(2026, 11, 19);
  await db.prepare(`INSERT INTO champ_editions (id, echelon, zone, epreuve, debut, phase, etat, cree_le, champion_key, champion_nom, fini_le)
    VALUES (?, 'national', 'FR', '60', ?, 'finale', 'terminee', ?, 'jodyteacher', 'Jodyteacher', ?)`)
    .bind(ED, debut, debut, debut + 2 * 86400000).run();
  const finale = [
    ['jodyteacher', 'Jodyteacher', 1, 7137, null], ['simi', 'Simi', 3, 7508, null],
    ['nazarii', 'Nazarii', 8, null, 'faux_depart'], ["971'gee", "971'gee", 2, null, 'forfait'],
    ['mickael zeze', 'Mickael ZEZE', 7, null, 'faux_depart'], ['lab1', 'Lab1', 9, null, 'forfait'],
    ['lise', 'Lise', 32, null, 'forfait'], ['barnabe', 'Barnabe', 4, null, 'forfait'],
  ];
  const ins = [];
  finale.forEach(([k, nom, rang, ms, motif], i) => {
    ins.push(db.prepare(`INSERT INTO champ_partants (edition, name_key, nom, rang_duel, phase, course, tenant)
      VALUES (?, ?, ?, ?, 'finale', 1, 0)`).bind(ED, k, nom, rang));
    ins.push(db.prepare(`INSERT INTO champ_resultats (edition, phase, course, name_key, ms, place, motif, couru_le)
      VALUES (?, 'finale', 1, ?, ?, ?, ?, ?)`).bind(ED, k, ms, i + 1, motif, debut));
  });
  ins.push(db.prepare(`INSERT INTO champ_partants (edition, name_key, nom, rang_duel, phase, course, sorti_en, tenant)
    VALUES (?, 'andiii', 'Andiii', 24, 'demies', 2, 'demies', 0)`).bind(ED));
  [['jodyteacher', 'Jodyteacher', 1], ['simi', 'Simi', 2], ['nazarii', 'Nazarii', 3]].forEach(([k, nom, place]) =>
    ins.push(db.prepare(`INSERT INTO champ_medailles (echelon, zone, name_key, nom, place, edition, obtenu_le, expire_le, pays)
      VALUES ('national', 'FR', ?, ?, ?, ?, 1, 9e15, 'FR')`).bind(k, nom, place, ED)));
  await db.batch(ins);
  return db;
}

const bronze = async db => (await db.prepare(
  `SELECT name_key, nom FROM champ_medailles WHERE edition = ? AND place = 3`).bind(ED).all()).results;

test('petite finale : 21:00 a Paris, six partants, la finale intacte', async () => {
  assert.equal(PF.at, Date.UTC(2026, 11, 21, 20, 0));
  assert.equal(new Date(PF.at).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' }), '21:00');
  const db = await baseFinaleCourue();
  const c = await contexteCourse(db, ED, 'bronze', 1);
  assert.ok(!c.erreur, JSON.stringify(c));
  assert.equal(c.at, PF.at);
  assert.equal(c.deja, false);
  assert.deepEqual(c.grille.map(g => g.cle), ["971'gee", 'lab1', 'lise', 'mickael zeze', 'nazarii', 'andiii']);
  assert.ok(c.grille.every(g => !g.fictif));
  assert.equal(c.grille.find(g => g.cle === 'andiii').nom, 'Andiii');
  // La finale reste ce qu'elle etait, et elle ne peut pas se recourir.
  assert.equal((await contexteCourse(db, ED, 'finale', 1)).erreur, 'edition terminee');
  assert.equal((await contexteCourse(db, ED, 'bronze', 2)).erreur, 'course inconnue');
  const e = await etatEdition(db, ED);
  assert.equal(e.etat, 'terminee');
  assert.ok(e.resultats.every(r => r.phase === 'finale'));
  assert.equal(e.petiteFinale.courue, false);
  assert.equal(e.petiteFinale.partants.length, 6);
  // Le cron ne la range pas et ne rouvre rien.
  assert.deepEqual(await courirSansPersonne(db, PF.at + 3600000), []);
  assert.deepEqual(await cloturerAuxHeures(db, PF.at + 3600000), []);
});

test('petite finale : le meilleur chrono prend le bronze, une seule fois', async () => {
  const db = await baseFinaleCourue();
  const r = await enregistrerCourse(db, { edition: ED, phase: 'bronze', course: 1, chronos: [
    { cle: 'andiii', ms: 7420 }, { cle: 'nazarii', ms: 7480 }, { cle: 'lise', ms: null, motif: 'forfait' },
    { cle: 'barnabe', ms: 7000 },          // pas partant : ignore
    { cle: 'jodyteacher', ms: 6900 },      // pas partant : ignore
  ] });
  assert.ok(r.ok, JSON.stringify(r));
  assert.equal(r.medaille, 'changee');
  assert.deepEqual(await bronze(db), [{ name_key: 'andiii', nom: 'Andiii' }]);
  const n = await db.prepare(`SELECT COUNT(*) AS n FROM champ_medailles WHERE edition = ?`).bind(ED).first();
  assert.equal(n.n, 3);
  // Rien d'autre ne bouge : finale, champion, etat.
  const e = await etatEdition(db, ED);
  assert.equal(e.etat, 'terminee'); assert.equal(e.phase, 'finale'); assert.equal(e.champion, 'Jodyteacher');
  assert.equal(e.resultats.filter(x => x.phase === 'finale').length, 8);
  assert.ok(e.resultats.every(x => x.phase === 'finale'));
  assert.equal(e.petiteFinale.vainqueur.name_key, 'andiii');
  assert.deepEqual(e.petiteFinale.arrivee.map(a => a.name_key), ['andiii', 'nazarii', 'lise']);
  assert.equal((await contexteCourse(db, ED, 'bronze', 1)).deja, true);
  // Une seconde arrivee est refusee : la medaille ne change pas deux fois.
  const r2 = await enregistrerCourse(db, { edition: ED, phase: 'bronze', course: 1, chronos: [{ cle: 'lab1', ms: 7100 }] });
  assert.equal(r2.erreur, 'course deja courue');
  assert.deepEqual(await bronze(db), [{ name_key: 'andiii', nom: 'Andiii' }]);
  const a = await db.prepare(`SELECT titre, texte FROM champ_annonces WHERE type = 'petite-finale'`).all();
  assert.equal(a.results.length, 1);
  assert.equal(a.results[0].titre, 'Course pour la 3e place');
  assert.match(a.results[0].texte, /Andiii remporte la médaille de bronze/);
});

test('petite finale : Nazarii gagne et garde le bronze ; sans chrono rien ne change', async () => {
  let db = await baseFinaleCourue();
  let r = await enregistrerCourse(db, { edition: ED, phase: 'bronze', course: 1, chronos: [
    { cle: 'nazarii', ms: 7300 }, { cle: 'lab1', ms: 7400 } ] });
  assert.equal(r.medaille, 'gardee');
  assert.deepEqual(await bronze(db), [{ name_key: 'nazarii', nom: 'Nazarii' }]);

  db = await baseFinaleCourue();
  r = await enregistrerCourse(db, { edition: ED, phase: 'bronze', course: 1, chronos: [
    { cle: 'nazarii', ms: null, motif: 'faux_depart', motif_ms: -40 }, { cle: 'lab1', ms: null, motif: 'forfait' } ] });
  assert.ok(r.ok);
  assert.equal(r.medaille, 'inchangee');
  assert.deepEqual(await bronze(db), [{ name_key: 'nazarii', nom: 'Nazarii' }]);
  const a = await db.prepare(`SELECT texte FROM champ_annonces WHERE type = 'petite-finale'`).first();
  assert.match(a.texte, /reste à Nazarii/);
});

test('petite finale : refusee tant que la finale n est pas close', async () => {
  const db = await baseFinaleCourue();
  await db.prepare(`UPDATE champ_editions SET etat = 'ouverte' WHERE id = ?`).bind(ED).run();
  assert.ok((await contexteCourse(db, ED, 'bronze', 1)).erreur);
  assert.ok((await enregistrerCourse(db, { edition: ED, phase: 'bronze', course: 1, chronos: [{ cle: 'lab1', ms: 7100 }] })).erreur);
  assert.deepEqual(await bronze(db), [{ name_key: 'nazarii', nom: 'Nazarii' }]);
});
