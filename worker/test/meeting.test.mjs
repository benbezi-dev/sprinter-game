import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import {
  ensureChampTables, etatEdition, contexteCourse, enregistrerCourse, cloturerEcheances, courirSansPersonne,
  cloturerAuxHeures, cloturerPhase, tenirLesExpress, avancerExpress, medaillesDe, editionsDe, recapMondial,
} from '../src/championnats.js';
import { formatDe } from '../src/championnats-config.js';
import {
  EPREUVES_MEETING, formatMeeting, calendrierMeeting, jourDuMeeting, soireeDu, prochaineSoiree, titreMeeting, CHRONO_INVENTE,
} from '../src/meetings-config.js';
import { annoncerMeeting, essaiMeeting, repondreMeeting, etatMeeting } from '../src/meetings.js';
import { ensureDuelTables } from '../src/duels.js';
import { sousLePlancher } from '../src/plancher.js';

const MIN = 60_000, HEURE = 60 * MIN, JOUR = 24 * HEURE;
const paris = t => new Date(t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', hour: '2-digit', minute: '2-digit' });

/** `n` joueurs classes sur `ep`, du meilleur (j1) au moins bon. */
async function classer(db, ep, n, { prefixe = 'j', le } = {}) {
  await db.batch(Array.from({ length: n }, (_, i) => db.prepare(
    `INSERT INTO duel_players (name_key, epreuve, name, wins, losses, mmr, lp, palier, updated_at) VALUES (?, ?, ?, 5, 2, ?, ?, 2, ?)`
  ).bind(`${prefixe}${i + 1}`, ep, `${prefixe.toUpperCase()}${i + 1}`, 1500 - i * 10, 90 - i, le)));
}
async function base() {
  const db = baseD1();
  await ensureDuelTables(db);
  await ensureChampTables(db);
  return db;
}
/** Un passage de la tache planifiee, dans l'ordre du worker. */
async function passage(db, t) {
  await annoncerMeeting(db, t);
  await tenirLesExpress(db, t);
  const rangees = await courirSansPersonne(db, t);
  const closes = await cloturerAuxHeures(db, t, { test: true });
  const ech = await cloturerEcheances(db, t);
  return { rangees, closes, ech };
}

test('dates : le dernier vendredi, 20:00 et mardi 23:59 a Paris, hiver comme ete', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => jourDuMeeting(2027, m)), [
    '2027-01-29', '2027-02-26', '2027-03-26', '2027-04-30', '2027-05-28', '2027-06-25',
    '2027-07-30', '2027-08-27', '2027-09-24', '2027-10-29', '2027-11-26', '2027-12-30']);
  for (const le of ['2027-01-29', '2027-03-26', '2027-07-30', '2027-10-29']) {
    const s = soireeDu(le);
    assert.equal(paris(s.debut), 'vendredi 20:00', le);
    assert.equal(paris(s.cloture), 'mardi 23:59', le);
  }
  assert.equal(soireeDu('2027-01-29').debut, Date.UTC(2027, 0, 29, 19, 0));
  assert.equal(prochaineSoiree(Date.UTC(2026, 11, 25)).le, '2027-01-29');
  assert.equal(prochaineSoiree(Date.UTC(2027, 0, 27)).le, '2027-02-26');
  assert.equal(titreMeeting('2027-04-30').fr, 'Meeting d’avril');
  assert.equal(titreMeeting('2027-01-29').fr, 'Meeting de janvier');
});

test('programme : 24 series et 11 finales, jamais deux departs a la meme minute', () => {
  const departs = [];
  for (const ep of EPREUVES_MEETING) {
    const c = calendrierMeeting(ep).jour1, f = formatMeeting(ep);
    const series = c.filter(x => x.phase === 'series' && x.course), reveal = c.find(x => x.reveal), finale = c.find(x => x.cle === 'finale');
    assert.equal(series.length, f.phases[0].courses);
    assert.ok(reveal.minute < finale.minute - 15, ep + ' : la salle de la finale ouvre un quart d heure avant');
    departs.push(...series.map(x => x.minute), finale.minute);
  }
  assert.equal(new Set(departs).size, departs.length);
  assert.equal(departs.length, 24 + 11);
  assert.equal(Math.min(...departs), 0);
  const fin = ep => calendrierMeeting(ep).jour1.find(x => x.cle === 'finale').minute;
  assert.equal(fin('60hf'), 120);
  assert.equal(fin('100'), 170);
  assert.equal(formatDe('100').partants, 32, 'le championnat garde son format');
  assert.equal(formatDe('100', 'meeting').partants, 16);
});

test('adversaires inventes : leurs chronos passent le plancher de l epreuve', () => {
  for (const ep of EPREUVES_MEETING) {
    const [vite, lent] = CHRONO_INVENTE[ep];
    assert.ok(vite < lent, ep);
    assert.ok(!sousLePlancher(ep, vite), ep);
  }
});

test('annonce : onze disciplines une seule fois, et pas trop tot', async () => {
  const db = await base();
  assert.equal(await annoncerMeeting(db, Date.UTC(2026, 11, 20)), null);
  assert.deepEqual(await annoncerMeeting(db, Date.UTC(2026, 11, 26)), { meeting: '2027-01-29', annoncees: 11 });
  assert.equal(await annoncerMeeting(db, Date.UTC(2026, 11, 26, 1)), null);
  const n = await db.prepare(`SELECT COUNT(*) AS n, COUNT(DISTINCT epreuve) AS e FROM champ_editions`).first();
  assert.deepEqual(n, { n: 11, e: 11 });
  assert.ok((await recapMondial(db)).annoncees.length === 0, 'le recapitulatif des championnats n en parle pas');
});

test('la soiree complete, de l annonce au podium', async () => {
  const db = await base();
  const s = soireeDu('2027-01-29');
  const le = s.cloture - JOUR;
  await classer(db, '100', 30, { le });        // plus que seize
  await classer(db, '200s', 20, { le });       // l'anneau : trois series
  await classer(db, '400h', 5, { le });        // moins que seize
  await db.prepare(`INSERT INTO player_pays (name_key, pays, continent, source, vu_le) VALUES ('j3', 'FR', 'EU', 'fictif', 1)`).run()
    .catch(async () => {
      const cols = (await db.prepare(`PRAGMA table_info(player_pays)`).all()).results.map(c => c.name);
      assert.fail('colonnes de player_pays : ' + cols.join(','));
    });
  await annoncerMeeting(db, s.debut - 30 * JOUR);

  // Avant le gel : ma place du moment, sans le fictif des championnats.
  let m = (await etatMeeting(db, 'J4', le)).meeting;
  const de = (m, ep) => m.disciplines.find(d => d.epreuve === ep);
  assert.equal(m.titre, 'Meeting de janvier');
  assert.equal(m.etat, 'annoncee');
  assert.equal(de(m, '100').moi.rang, 3);
  assert.equal(de(m, '100').classes, 29);
  assert.equal(de(m, '110h').classes, 0);
  assert.equal(de(m, '110h').moi.rang, null);

  // j1 s'engage pour tout, puis se retire du 200 m en salle.
  assert.ok((await repondreMeeting(db, 'j1', true, null, le)).meeting);
  m = (await repondreMeeting(db, 'j1', false, '200s', le)).meeting;
  assert.equal(de(m, '100').moi.engage, true);
  assert.equal(de(m, '200s').moi.engage, false);

  // Le gel du mardi soir.
  let r = await passage(db, s.cloture + MIN);
  assert.equal(r.ech.gelees.length, 11, JSON.stringify(r.ech));
  m = (await etatMeeting(db, 'j1', s.cloture + HEURE)).meeting;
  assert.equal(m.etat, 'confirmation');
  assert.equal(de(m, '100').moi.statut, 'confirme');
  assert.equal(de(m, '200s').moi.statut, 'a_confirmer');
  m = (await etatMeeting(db, 'j17', s.cloture + HEURE)).meeting;
  assert.equal(de(m, '100').moi.statut, 'a_confirmer');   // 16e sans le fictif
  m = (await etatMeeting(db, 'j18', s.cloture + HEURE)).meeting;
  assert.equal(de(m, '100').moi.statut, 'attente');

  // Confirment : j2, j4 a j10. j2 refuse le 200 m en salle. j18 attend, et sera repeche.
  for (const n of [2, 4, 5, 6, 7, 8, 9, 10]) await repondreMeeting(db, 'j' + n, true, null, s.cloture + HEURE);
  await repondreMeeting(db, 'j18', true, null, s.cloture + HEURE);
  assert.equal((await repondreMeeting(db, 'j18', true, null, s.cloture + 26 * HEURE)).erreur, undefined);

  // L'attribution, vingt-quatre heures apres : seize partants partout, completes par des inventes.
  r = await passage(db, s.cloture + JOUR + MIN);
  assert.equal(r.ech.attribuees.length, 11, JSON.stringify(r.ech));
  assert.ok(r.ech.attribuees.every(a => a.partants === 16), JSON.stringify(r.ech.attribuees));
  assert.equal((await repondreMeeting(db, 'j11', true, null, s.cloture + JOUR + HEURE)).erreur, 'selection close');
  const id = de(m, '100').edition, anneau = de(m, '200s').edition;
  let e = await etatEdition(db, id);
  assert.equal(e.titre, 'Meeting de janvier');
  assert.deepEqual(e.phases.map(p => [p.cle, p.courses]), [['series', 2], ['finale', 1]]);
  assert.deepEqual([1, 2].map(c => e.partants.filter(p => p.course === c).length), [8, 8]);
  assert.ok(e.partants.some(p => p.name_key === 'j18'), 'le repeche de la liste d attente');
  assert.ok(!e.partants.some(p => p.name_key === 'j3'), 'le fictif des championnats n entre pas');
  assert.equal(e.partants.filter(p => p.invente).length, 16 - 10);
  assert.equal(new Set(e.partants.map(p => p.name_key)).size, 16);
  e = await etatEdition(db, anneau);
  assert.deepEqual([1, 2, 3].map(c => e.partants.filter(p => p.course === c).length).sort(), [5, 5, 6]);
  assert.equal(e.lieu, 'salle');
  // Deux disciplines du meme soir n'ont pas les memes inconnus.
  const inconnus = async ed => (await etatEdition(db, ed)).partants.filter(p => p.invente).map(p => p.name_key).join();
  assert.notEqual(await inconnus(de(m, '100h').edition), await inconnus(de(m, '110h').edition));

  // Le soir : j1 court sa serie dans la salle, personne d'autre ne vient.
  m = (await etatMeeting(db, 'j1', s.debut)).meeting;
  const ma = de(m, '100').moi.course;
  assert.equal(ma.phase, 'series');
  const ctx = await contexteCourse(db, id, 'series', ma.numero);
  assert.equal(ctx.at, ma.at);
  assert.equal(ctx.grille.length, 8);
  assert.equal(ctx.grille.find(g => g.cle === 'j1').fictif, false);
  assert.ok(ctx.grille.filter(g => g.fictif).every(g => g.ms >= 10100 && g.ms <= 10600));
  assert.ok(!('invente' in ctx.grille[0]));
  const erreurs = [];
  for (let t = s.debut; t <= s.debut + 4 * HEURE; t += 5 * MIN) {
    if (t === ma.at + 5 * MIN) {
      const x = await enregistrerCourse(db, { edition: id, phase: 'series', course: ma.numero, chronos: ctx.grille.map(g =>
        g.cle === 'j1' ? { cle: 'j1', ms: 9900 } : g.fictif ? { cle: g.cle, ms: g.ms } : { cle: g.cle, ms: null, motif: 'forfait' }) });
      assert.ok(!x.erreur, JSON.stringify(x));
    }
    const p = await passage(db, t);
    for (const c of p.closes) if (c.erreur) erreurs.push([paris(t), c.edition, c.moment, c.erreur]);
    // La finale se joue a l'heure : la grille est connue un quart d'heure avant.
    for (const ep of EPREUVES_MEETING) {
      const f = s.debut + calendrierMeeting(ep).jour1.find(x => x.cle === 'finale').minute * MIN;
      if (t !== f - 15 * MIN) continue;
      const ed = await etatEdition(db, de(m, ep).edition);
      assert.equal(ed.phase, 'finale', ep);
      const n = ed.partants.filter(p => p.phase === 'finale').length;
      assert.ok(n <= formatMeeting(ep).phases[1].parCourse && n >= 1, `${ep} : ${n} finalistes`);
    }
  }
  assert.deepEqual(erreurs.filter(x => x[3] !== 'toutes les courses n ont pas eu lieu'), []);
  m = (await etatMeeting(db, 'j1', s.debut + 5 * HEURE)).meeting;
  assert.equal(m.etat, 'terminee');
  assert.ok(m.disciplines.every(d => d.etat === 'terminee'));
  assert.ok(de(m, '110h').champion, 'une discipline sans classe a un vainqueur invente');
  assert.equal((await medaillesDe(db, ['j1'])).size, 0, 'un meeting ne donne pas de medaille');
  assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM champ_titres`).first()).n, 0);
  assert.deepEqual(await editionsDe(db, 'j1'), [], 'le panneau du championnat ne montre pas le meeting');

  // Trois jours plus tard, la carte passe au meeting suivant.
  await passage(db, s.debut + 4 * JOUR);
  m = (await etatMeeting(db, 'j1', s.debut + 4 * JOUR)).meeting;
  assert.equal(m.le, '2027-02-26');
});

test('personne ne vient : la discipline se termine sans vainqueur, sans rester ouverte', async () => {
  const db = await base();
  const s = soireeDu('2027-01-29');
  await classer(db, '60', 16, { le: s.cloture - JOUR });
  await annoncerMeeting(db, s.debut - 30 * JOUR);
  for (let i = 1; i <= 16; i++) await repondreMeeting(db, 'j' + i, true, '60', s.cloture - HEURE);
  await passage(db, s.cloture + MIN);
  await passage(db, s.cloture + JOUR + MIN);
  for (let t = s.debut; t <= s.debut + 4 * HEURE; t += 5 * MIN) await passage(db, t);
  const e = await etatEdition(db, 'M270160');
  assert.equal(e.etat, 'terminee');
  assert.equal(e.champion, null);
});

test('l essai : ma serie, puis la finale, contre quinze adversaires', async () => {
  for (const ep of EPREUVES_MEETING) {
    const db = await base();
    const t0 = Date.now();
    const r = await essaiMeeting(db, { cle: 'moi', nom: 'Moi' }, ep, t0);
    assert.ok(!r.erreur, ep + JSON.stringify(r));
    assert.equal(r.partants, 16);
    const suite = [];
    for (const phase of ['series', 'finale']) {
      const e = await etatEdition(db, r.edition);
      assert.equal(e.phase, phase, ep);
      assert.equal(e.meeting, 'essai');
      const c = e.partants.find(p => p.name_key === 'moi').course;
      const x = await contexteCourse(db, r.edition, phase, c);
      assert.equal(x.expressJoueur, 'moi');
      assert.ok(x.grille.length <= formatMeeting(ep).phases[phase === 'finale' ? 1 : 0].parCourse, `${ep} ${phase} : ${x.grille.length}`);
      assert.equal(x.grille.filter(g => !g.fictif).length, 1);
      const [vite] = CHRONO_INVENTE[ep];
      const w = await enregistrerCourse(db, { edition: r.edition, phase, course: c, chronos: x.grille.map(g => ({ cle: g.cle, ms: g.fictif ? g.ms : vite - 50 })) });
      assert.ok(!w.erreur, JSON.stringify(w));
      suite.push(await avancerExpress(db, r.edition, phase, t0 + 10 * MIN));
    }
    assert.equal(suite[1].champion, 'Moi', ep);
    const m = await etatMeeting(db, 'Moi', t0 + 11 * MIN);
    assert.equal(m.essai.etat, 'terminee');
  }
});

test('l essai : recommencer remplace le precedent, sans toucher au championnat accelere', async () => {
  const db = await base();
  const a = await essaiMeeting(db, { cle: 'moi', nom: 'Moi' }, '60h');
  const b = await essaiMeeting(db, { cle: 'moi', nom: 'Moi' }, '100');
  assert.equal((await etatEdition(db, a.edition)).etat, 'annulee');
  assert.equal((await etatMeeting(db, 'moi')).essai.edition, b.edition);
  assert.equal((await essaiMeeting(db, { cle: 'moi', nom: 'Moi' }, 'longueur')).erreur, 'epreuve inconnue');
  assert.equal((await essaiMeeting(db, { cle: 'anonyme', nom: 'Anonyme' }, '100')).erreur, 'nom invalide');
});

/** Seize joueurs classes et confirmes courent leurs series ; `chrono(i)` donne le temps du i-eme de sa serie, ou null. */
async function series(ep, nb, chrono) {
  const db = await base(), s = soireeDu('2027-01-29');
  await classer(db, ep, nb, { le: s.cloture - JOUR });
  await annoncerMeeting(db, s.debut - 30 * JOUR);
  for (let i = 1; i <= nb; i++) await repondreMeeting(db, 'j' + i, true, ep, s.cloture - HEURE);
  await passage(db, s.cloture + MIN);
  await passage(db, s.cloture + JOUR + MIN);
  const id = (await etatMeeting(db, 'j1', s.debut)).meeting.disciplines.find(d => d.epreuve === ep).edition;
  let e = await etatEdition(db, id);
  for (const c of new Set(e.partants.map(p => p.course))) {
    const x = await contexteCourse(db, id, 'series', c);
    const vrais = x.grille.filter(g => !g.fictif), rang = g => vrais.indexOf(g);
    const w = await enregistrerCourse(db, { edition: id, phase: 'series', course: c, chronos: x.grille.map(g => {
      const ms = g.fictif ? g.ms : chrono(rang(g), c);
      return ms == null ? { cle: g.cle, ms: null, motif: 'forfait' } : { cle: g.cle, ms };
    }) });
    assert.ok(!w.erreur, JSON.stringify(w));
  }
  const q = await cloturerPhase(db, id, { test: true });
  e = await etatEdition(db, id);
  const annonce = await db.prepare(`SELECT titre FROM champ_annonces WHERE edition = ? AND type = 'reveal-finale'`).bind(id).first();
  return { q, e, finale: e.partants.filter(p => p.phase === 'finale'), titre: annonce && annonce.titre };
}

test('finale pleine : les quatre premiers de chaque serie, aucun repechage', async () => {
  // La serie 2 est bien plus lente : au chrono, elle n'aurait presque personne en finale.
  const { q, finale, titre } = await series('60', 16, (i, c) => 6500 + i * 10 + (c === 2 ? 900 : 0));
  assert.equal(finale.length, 8);
  assert.equal(q.repeches.length, 0, JSON.stringify(q.repeches));
  assert.deepEqual([1, 2].map(c => q.directs.filter(d => d.course === c).length), [4, 4]);
  assert.equal(titre, 'Les finalistes — Finale');
});

test('en salle : les deux premiers de chacune des trois series, aucun repechage', async () => {
  const { q, finale } = await series('200s', 16, (i, c) => 21000 + i * 50 + c);
  assert.equal(finale.length, 6);
  assert.equal(q.repeches.length, 0);
  assert.deepEqual([1, 2, 3].map(c => q.directs.filter(d => d.course === c).length), [2, 2, 2]);
});

test('il manque des finalistes : repechage au chrono, et seulement pour les places libres', async () => {
  // Trois arrivants dans la serie 2 : une place libre, pour le 5e de la serie 1.
  const { q, finale, titre } = await series('60', 16, (i, c) => (c === 2 && i > 2 ? null : 6500 + i * 10));
  assert.equal(finale.length, 8);
  assert.equal(q.directs.length, 7);
  assert.deepEqual(q.repeches.map(r => [r.course, r.ms]), [[1, 6540]]);
  assert.equal(titre, 'Les repêchés — Finale');
});

test('un adversaire invente ne prend pas la place d un joueur qui a couru', async () => {
  // Dix joueurs, tous plus lents que les six inventes : huit vont en finale, au chrono.
  const { finale, q } = await series('60', 10, (i, c) => 7100 + i * 10 + c);
  assert.equal(finale.length, 8);
  assert.equal(finale.filter(p => p.invente).length, 0);
  assert.ok(q.repeches.length > 0);
});

test('l essai : battu, je vais quand meme en finale, a huit', async () => {
  for (const ep of ['100', '400s']) {
    const db = await base(), t0 = Date.now();
    const r = await essaiMeeting(db, { cle: 'moi', nom: 'Moi' }, ep, t0);
    const c = (await etatEdition(db, r.edition)).partants.find(p => p.name_key === 'moi').course;
    const x = await contexteCourse(db, r.edition, 'series', c);
    await enregistrerCourse(db, { edition: r.edition, phase: 'series', course: c, chronos: x.grille.map(g => ({ cle: g.cle, ms: g.fictif ? g.ms : 59000 })) });
    await avancerExpress(db, r.edition, 'series', t0 + 10 * MIN);
    const e = await etatEdition(db, r.edition), finale = e.partants.filter(p => p.phase === 'finale');
    assert.equal(e.phase, 'finale');
    assert.equal(finale.length, formatMeeting(ep).phases[1].parCourse, ep);
    assert.ok(finale.some(p => p.name_key === 'moi'), ep);
  }
});
