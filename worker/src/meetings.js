/* ---------------------------------------------------------------------------
   LE MEETING DE FIN DE MOIS — annonce, reponses, essai et etat
   ---------------------------------------------------------------------------
   Une soiree de meeting, c'est onze editions d'echelon `meeting` qui portent
   la meme date (colonne `meeting`). La selection, la grille, les courses, la
   finale et le rejeu sont ceux des championnats (championnats.js) ; ici ne vit
   que ce qui parle de la SOIREE.
--------------------------------------------------------------------------- */

import {
  ensureChampTables, annoncer, calendrierDe, cloturerSelection, grilleExpress, remplacerExpress,
  repondreDans, code, VRAI_JOUEUR,
} from './championnats.js';
import { ECHELONS, CONFIRMATION_HEURES } from './championnats-config.js';
import {
  ECHELON_MEETING, ZONE_MEETING, EPREUVES_MEETING, ANNONCE_AVANT_JOURS, RESULTATS_JOURS,
  prochaineSoiree, soireeDu, titreMeeting, formatMeeting,
} from './meetings-config.js';
import { ensureDuelTables, ordreClassement } from './duels.js';
import { EPREUVES } from './epreuves.js';

const JOUR = 24 * 3600 * 1000;
const ESSAI = 'essai';
/** L'essai part dans cinq minutes ; sa salle, ouverte un quart d'heure avant, est deja la. */
const ESSAI_DANS_MS = 5 * 60 * 1000;

/** Fixe : deux passages de la tache planifiee au meme instant ne creent pas deux fois la discipline. */
const idDe = (le, ep) => 'M' + le.slice(2, 4) + le.slice(5, 7) + ep.toUpperCase();

function inserer(db, { id, ep, debut, cloture, engagement, express = 0, joueur = null, meeting, maintenant }) {
  return db.prepare(
    `INSERT OR IGNORE INTO champ_editions
       (id, echelon, zone, epreuve, debut, cloture, phase, etat, cree_le, engagement, express, express_joueur, meeting)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'annoncee', ?, ?, ?, ?, ?)`
  ).bind(id, ECHELON_MEETING, ZONE_MEETING, ep, debut, cloture, formatMeeting(ep).phases[0].cle,
         maintenant, engagement, express, joueur, meeting);
}

/** Annonce le prochain meeting, s'il est assez proche et pas deja annonce. Appele a chaque passage planifie. */
export async function annoncerMeeting(db, maintenant = Date.now()) {
  const s = prochaineSoiree(maintenant);
  if (!s || s.debut - maintenant > ANNONCE_AVANT_JOURS * JOUR) return null;
  await ensureChampTables(db);
  const { results } = await db.prepare(
    `SELECT epreuve FROM champ_editions WHERE echelon = ? AND meeting = ?`).bind(ECHELON_MEETING, s.le).all();
  const la = new Set((results || []).map(r => String(r.epreuve)));
  const neuves = EPREUVES_MEETING.filter(ep => !la.has(ep));
  if (!neuves.length) return null;
  await db.batch(neuves.map(ep => inserer(db, {
    id: idDe(s.le, ep), ep, debut: s.debut, cloture: s.cloture, engagement: 1, meeting: s.le, maintenant,
  })));
  // Une annonce pour la soiree, pas une par discipline.
  await annoncer(db, {
    edition: idDe(s.le, neuves[0]), echelon: ECHELON_MEETING, zone: ZONE_MEETING, type: 'annonce',
    titre: titreMeeting(s.le).fr,
    texte: 'Les seize meilleurs de chaque discipline au classement des duels.',
    donnees: { meeting: s.le, debut: s.debut, cloture: s.cloture, epreuves: neuves },
  });
  return { meeting: s.le, annoncees: neuves.length };
}

/**
 * LE MEETING D'ESSAI (canal de test) : une discipline, tout de suite, contre
 * quinze adversaires qui courent tout seuls. Le mecanisme est celui du
 * championnat accelere : sa salle l'attend, et la finale suit sa serie.
 */
export async function essaiMeeting(db, joueur, epreuve, maintenant = Date.now()) {
  const ep = String(epreuve || '');
  if (!EPREUVES_MEETING.includes(ep)) return { erreur: 'epreuve inconnue' };
  if (!joueur || !joueur.cle || joueur.cle === 'anonyme') return { erreur: 'nom invalide' };
  await ensureChampTables(db);
  await remplacerExpress(db, joueur.cle, maintenant, true);
  const id = code();
  await inserer(db, {
    id, ep, debut: maintenant + ESSAI_DANS_MS, cloture: maintenant, engagement: 0,
    express: 1, joueur: joueur.cle, meeting: ESSAI, maintenant,
  }).run();
  const a = { edition: id, echelon: ECHELON_MEETING, zone: ZONE_MEETING, epreuve: ep };
  const r = await cloturerSelection(db, id, maintenant, { p: await grilleExpress(db, a, joueur), express: true });
  if (r.erreur) await db.prepare(`DELETE FROM champ_editions WHERE id = ?`).bind(id).run();
  return r.erreur ? r : { edition: id, epreuve: ep, partants: r.partants };
}

/** Les editions de la soiree a montrer : la prochaine, ou celle qui vient de finir. */
async function soireeCourante(db, maintenant) {
  const { results } = await db.prepare(
    `SELECT id, epreuve, meeting, debut, cloture, confirmation_fin, phase, etat, champion_nom, echelon, decalage_min, express
       FROM champ_editions
      WHERE echelon = ? AND express = 0 AND etat <> 'annulee' AND debut > ?
      ORDER BY debut LIMIT ?`
  ).bind(ECHELON_MEETING, maintenant - RESULTATS_JOURS * JOUR, EPREUVES_MEETING.length).all();
  const eds = results || [];
  if (!eds.length) return null;
  const le = eds[0].meeting;
  return { le, eds: eds.filter(e => e.meeting === le) };
}

/**
 * JE SERAI LA — ou non. Pour toute la soiree, ou pour une seule discipline.
 *
 * Avant le gel, c'est un engagement : les disciplines ou il sera qualifie se
 * confirment toutes seules. Apres, c'est la reponse a la confirmation. Une
 * discipline ou il n'a rien a repondre est ignoree.
 */
export async function repondreMeeting(db, nameKey, oui, epreuve = null, maintenant = Date.now()) {
  await ensureChampTables(db);
  const k = String(nameKey || '').trim().toLowerCase();
  if (!k || k === 'anonyme') return { erreur: 'nom invalide', code: 400 };
  const s = await soireeCourante(db, maintenant);
  const eds = s ? s.eds.filter(e => !epreuve || String(e.epreuve) === String(epreuve)) : [];
  if (!eds.length) return { erreur: 'aucun meeting annonce', code: 404 };
  const ouvertes = eds.filter(e => e.etat === 'annoncee' && maintenant < e.cloture);
  const aConfirmer = eds.filter(e => e.etat === 'confirmation');
  if (!ouvertes.length && !aConfirmer.length) return { erreur: 'selection close', code: 409 };
  if (ouvertes.length) {
    await db.batch(ouvertes.map(e => oui
      ? db.prepare(`INSERT OR IGNORE INTO champ_engagements (edition, name_key, le) VALUES (?, ?, ?)`).bind(e.id, k, maintenant)
      : db.prepare(`DELETE FROM champ_engagements WHERE edition = ? AND name_key = ?`).bind(e.id, k)));
  }
  for (const e of aConfirmer) {
    const l = await db.prepare(
      `SELECT statut FROM champ_selection WHERE edition = ? AND name_key = ?`).bind(e.id, k).first();
    const vers = l && (oui ? { a_confirmer: 'confirme', attente: 'disponible' }
                           : { a_confirmer: 'decline', disponible: 'attente' })[l.statut];
    if (vers) await repondreDans(db, { id: e.id, etat: e.etat, confirmationFin: e.confirmation_fin }, k, vers, undefined, maintenant);
  }
  return etatMeeting(db, k, maintenant);
}

/** Tout ce que la carte du meeting affiche : la soiree, ses disciplines, et ou en est le joueur dans chacune. */
export async function etatMeeting(db, nameKey = '', maintenant = Date.now()) {
  await ensureChampTables(db);
  await ensureDuelTables(db);
  const nom = String(nameKey || '').trim().toLowerCase();
  const k = nom === 'anonyme' ? '' : nom;
  const s = await soireeCourante(db, maintenant);
  const essai = k ? await db.prepare(
    `SELECT id AS edition, epreuve, etat FROM champ_editions
      WHERE echelon = ? AND express = 1 AND express_joueur = ? AND etat <> 'annulee' AND cree_le > ?
      ORDER BY cree_le DESC LIMIT 1`
  ).bind(ECHELON_MEETING, k, maintenant - JOUR).first() : null;
  const base = { ouvert: true, epreuves: EPREUVES_MEETING, essai: essai || null, meeting: null };
  if (!s) {
    // Rien d'annonce : la date suivante, pour ne pas montrer un ecran vide.
    const p = prochaineSoiree(maintenant);
    return { ...base, prochain: p ? { ...p, titre: titreMeeting(p.le).fr, titreEn: titreMeeting(p.le).en } : null };
  }

  const ids = s.eds.map(e => e.id), trous = ids.map(() => '?').join(',');
  // Combien de classes par discipline, et ma place dans chacune : le meme
  // classement et la meme fenetre d'activite que la selection (`classement`).
  const depuis = Math.min(maintenant, s.eds[0].cloture) - ECHELONS.national.fenetreActiviteJours * JOUR;
  const [rangs, engages, selection, partants] = await Promise.all([
    db.prepare(
      `SELECT epreuve, COUNT(*) AS classes, MAX(CASE WHEN cle = ? THEN rang END) AS rang FROM (
         SELECT d.epreuve AS epreuve, d.name_key AS cle,
                ROW_NUMBER() OVER (PARTITION BY d.epreuve ORDER BY ${ordreClassement('d.')}) AS rang
           FROM duel_players d LEFT JOIN player_pays g ON g.name_key = d.name_key
          WHERE d.wins + d.losses + d.draws > 0 AND d.updated_at >= ? ${VRAI_JOUEUR}
       ) GROUP BY epreuve`).bind(k, depuis).all(),
    db.prepare(`SELECT edition FROM champ_engagements WHERE name_key = ? AND edition IN (${trous})`).bind(k, ...ids).all(),
    db.prepare(`SELECT edition, rang, statut, retenu FROM champ_selection WHERE name_key = ? AND edition IN (${trous})`).bind(k, ...ids).all(),
    db.prepare(`SELECT edition, phase, course, sorti_en FROM champ_partants WHERE name_key = ? AND edition IN (${trous})`).bind(k, ...ids).all(),
  ].map(p => p.then(r => r.results || [])));
  const par = (l, cle) => new Map(l.map(x => [String(x[cle]), x]));
  const rangDe = par(rangs, 'epreuve'), eng = par(engages, 'edition'), sel = par(selection, 'edition'), part = par(partants, 'edition');

  const disciplines = s.eds.map(e => {
    const ep = String(e.epreuve);
    const rv = calendrierDe(e.id, e.debut, e.decalage_min, e.express, e);
    const f = formatMeeting(ep), r = rangDe.get(ep), l = sel.get(e.id), p = part.get(e.id);
    const course = p && !p.sorti_en ? rv.find(x => x.phase === p.phase && x.course === p.course) : null;
    return {
      edition: e.id, epreuve: ep, nom: EPREUVES[ep].libelle, nomEn: EPREUVES[ep].libelleEn,
      etat: e.etat, phase: e.phase, champion: e.champion_nom || null,
      places: f.partants, finalistes: f.phases[1].parCourse,
      series: rv.filter(x => x.phase === 'series' && x.course).map(x => x.at),
      finale: rv.find(x => x.phase === 'finale' && x.course).at,
      classes: r ? r.classes : 0,
      moi: k ? {
        // Avant le gel, la place du moment ; apres, celle qui a ete gelee.
        rang: l ? l.rang : e.etat === 'annoncee' && r ? r.rang : null,
        engage: eng.has(e.id), statut: l ? l.statut : null, partant: !!p,
        elimine: !!(p && p.sorti_en),
        course: course && e.etat === 'ouverte' ? { phase: p.phase, numero: p.course, at: course.at } : null,
      } : null,
    };
  }).sort((a, b) => a.series[0] - b.series[0]);

  const etats = new Set(disciplines.map(d => d.etat));
  const { debut, cloture } = soireeDu(s.le);
  return {
    ...base,
    meeting: {
      le: s.le, debut, cloture, confirmationFin: cloture + CONFIRMATION_HEURES * 3_600_000,
      titre: titreMeeting(s.le).fr, titreEn: titreMeeting(s.le).en,
      etat: etats.has('annoncee') ? 'annoncee' : etats.has('confirmation') ? 'confirmation'
        : etats.has('ouverte') ? 'ouverte' : 'terminee',
      disciplines,
    },
  };
}
