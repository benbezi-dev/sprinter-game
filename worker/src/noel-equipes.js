/* ---------------------------------------------------------------------------
   NOEL 2026 — LES QUATRE EQUIPES (decide par l'auteur le 23/11/2026).
   Remplace la bataille chacun pour soi de noel.js (fermee en production).

   LES CHEFS. Les 8 premiers du classement du 60 m (photo prise a l'ouverture
   du vote) sont candidats ; chaque appareil vote pour un candidat ; les 4 plus
   votes sont chefs. Egalite a la frontiere de la 4e place : les ex-aequo se
   departagent au 200 m en salle (meilleur chrono du jour de departage ; qui ne
   court pas passe apres, puis le rang au 60 m).

   LES EQUIPES. Chaque chef ouvre la sienne. LE JOUEUR CHOISIT SON EQUIPE (son
   clan, cote jeu : src/game/noel-clans.ts) parmi les actives, et ce choix est
   DEFINITIF — l'auteur, 28/11 : « un choix definitif ». Un second choix est
   refuse (409). Sans choix (une version de l'appli d'avant le choix, ou une
   course courue avant d'avoir choisi), l'arrivant va dans l'equipe active la
   moins nombreuse, comme avant.

   LES POINTS, par manche (remis a zero a chaque manche — auteur, 23/11) :
   - le barème FFA (IA 40 … D7 2) du MEILLEUR 60 m du jour de chaque joueur,
     verse a son equipe ;
   - un duel contre le fantome d'un joueur d'une autre equipe : le battre
     rapporte DUEL_POINTS a ton equipe ; s'il te bat, son equipe gagne
     DEFENSE_POINTS — c'est ainsi que les absents participent. Une fois par
     paire et par jour.
   - un duel EN DIRECT (salle.js) entre deux joueurs d'equipes differentes,
     sur une epreuve en salle de l'evenement : le vainqueur rapporte
     DIRECT_POINTS = 2 x DUEL_POINTS a son equipe (auteur, 7/12 : « une
     victoire dans un defi en direct fait gagner 2x plus de points »). Le
     perdant ne fait rien gagner a la sienne : il etait la, rien a defendre.
     Une fois par paire, par jour et par epreuve, comme les fantomes, pour
     que deux amis d'equipes rivales ne s'echangent pas des victoires.

   LA PLACE DU CHEF (l'auteur, 11/12/2026 : « pouvoir prendre la place du chef
   en demandant un duel sur un 200 m, 6 personnes seulement peuvent pretendre a
   la place a la fois » ; « le duel est interne a chaque clan »). Pendant une
   manche, un membre de son clan (pas le chef) demande le duel : il devient
   PRETENDANT, au plus PRETENDANTS a la fois par clan. Il court UN 200 m en
   salle contre le fantome 200 m du chef : plus rapide, il prend la place ;
   sinon le chef la garde. Une demande par jour et par joueur. Voir
   « la place du chef » plus bas pour l'echeance et le forfait.

   LA BATTLE ROYALE. A la fin des manches 1 et 2, l'equipe active la plus
   faible de la manche est eliminee ; ses joueurs sont repartis dans les
   equipes restantes, toujours vers la moins nombreuse. La manche 3 est la
   finale. Le championnat de France (19-20/12) est une pause : rien ne compte.

   RIEN N'EST PROGRAMME : chaque requete regle d'abord les etapes dont l'heure
   est passee (`regler`), une seule fois chacune (table noel_eq_etapes, ecrite
   dans le meme lot que ses effets).

   LES DATES. En production : ouvert TOUT SEUL a l'ouverture du vote, le
   7/12 a minuit (heure de Paris), jusqu'a la fermeture du palmares le 1/1
   (auteur, 28/11 : « ouvre-le automatiquement le jour du 7/12 comme prevu »).
   Avant, l'evenement est muet (404). Le jeu tient la meme date
   (src/game/canal.ts, NOEL_EQUIPES_OUVERT) : les deux bougent ensemble. Sur le
   canal de test, on vit le meme calendrier decale : POST /noel-equipes/horloge
   (admin) pose la date simulee.
--------------------------------------------------------------------------- */
import { verifierTrace } from './preuve.js';
import { MESSAGE_PLANCHER, sousLePlancher } from './plancher.js';

export const EVENEMENT = 'noel-equipes-2026';
export const evenementDe = test => test ? `${EVENEMENT}-test` : EVENEMENT;

const P = s => Date.parse(s + '+01:00'); // heure de Paris, decembre = UTC+1
export const CALENDRIER = {
  vote: P('2026-12-07T00:00:00'),
  voteFin: P('2026-12-09T00:00:00'),
  departageFin: P('2026-12-10T00:00:00'),
  manches: [
    { n: 1, debut: P('2026-12-10T00:00:00'), fin: P('2026-12-15T21:00:00') },
    { n: 2, debut: P('2026-12-15T21:00:00'), fin: P('2026-12-22T21:00:00') },
    { n: 3, debut: P('2026-12-22T21:00:00'), fin: P('2026-12-25T21:00:00') },
  ],
  pause: { debut: P('2026-12-19T00:00:00'), fin: P('2026-12-21T00:00:00') },
  // Le palmares reste visible une semaine apres la finale.
  ferme: P('2027-01-01T00:00:00'),
};

export const CANDIDATS = 8;
export const CHEFS = 4;
export const DUEL_POINTS = 5;
export const DEFENSE_POINTS = 3;
export const DIRECT_POINTS = 2 * DUEL_POINTS;
const FIL_N = 30;
export const PRETENDANTS = 6;
export const DUREE_PRETENTION = 24 * 3600_000;
export const EPREUVE_CHEF = '200s';

/* Toutes les epreuves en salle du jeu qui ont une ligne au barème hommes
   (auteur, 23/11 : « toutes les epreuves en salle seront jouables »). Le 60 m
   haies femmes n'en a pas : le jeu n'affiche deja aucun niveau pour lui.
   Copie des lignes de src/game/bareme-ffa-donnees.ts, celles que lit
   bareme-ffa.ts (60m, 200m, 400m, 60m Haies 1.06m, seniors) : le worker ne lit
   pas le TypeScript du jeu. tools/noel-equipes-test.mjs verifie l'egalite. */
export const BAREMES = {
  '60': [6.56, 6.66, 6.74, 6.84, 6.94, 7.14, 7.24, 7.34, 7.44, 7.54, 7.64, 7.74, 7.84, 7.94, 8.04, 8.14, 8.24, 8.34, 8.44, 8.54, 8.64, 8.84, 9.04],
  '200s': [20.44, 20.64, 20.94, 21.44, 21.84, 22.24, 22.54, 22.84, 23.14, 23.44, 23.74, 24.14, 24.54, 24.84, 25.14, 25.44, 25.74, 26.14, 26.54, 26.94, 27.44, 28.24, 29.04],
  '400s': [45.24, 45.84, 46.64, 47.64, 48.64, 49.64, 50.44, 51.44, 52.44, 53.44, 54.44, 55.44, 56.44, 57.44, 58.44, 59.44, 60.44, 61.44, 62.44, 63.44, 64.44, 65.44, 66.44],
  '60h': [7.57, 7.76, 7.94, 8.14, 8.34, 8.54, 8.74, 8.94, 9.14, 9.44, 9.64, 9.84, 9.94, 10.04, 10.14, 10.34, 10.54, 10.64, 10.74, 10.84, 10.94, 11.14, 11.34],
};
export const EPREUVES = Object.keys(BAREMES);
export const BAREME_60 = BAREMES['60'];
export const POINTS_FFA = [40, 35, 30, 28, 26, 24, 21, 20, 19, 18, 15, 14, 13, 12, 11, 10, 8, 7, 6, 5, 4, 3, 2];
const CODES_FFA = ['IA', 'IB', 'N1', 'N2', 'N3', 'N4', 'IR1', 'IR2', 'IR3', 'IR4', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7'];

/** Le niveau FFA d'un chrono (lu au centieme superieur, comme bareme-ffa.ts). */
export function niveau(epreuve, ms) {
  const b = BAREMES[epreuve];
  if (!b) return { code: null, points: 0 };
  const s = Math.ceil(ms / 10 - 1e-6) / 100;
  const i = b.findIndex(seuil => s <= seuil + 1e-9);
  return i < 0 ? { code: null, points: 0 } : { code: CODES_FFA[i], points: POINTS_FFA[i] };
}
export const niveau60 = ms => niveau('60', ms);

/* ------------------------------------------------------------- l'horloge */

/** Ou en est le calendrier a l'instant `t` (deja decale sur le canal de test). */
export function phaseA(t) {
  const C = CALENDRIER;
  if (t < C.vote) return { phase: 'avant', manche: null, pause: false };
  if (t < C.voteFin) return { phase: 'vote', manche: null, pause: false };
  if (t < C.departageFin) return { phase: 'departage', manche: null, pause: false };
  const m = C.manches.find(x => t >= x.debut && t < x.fin);
  if (m) return { phase: 'manche', manche: m.n, pause: t >= C.pause.debut && t < C.pause.fin };
  return { phase: 'fini', manche: null, pause: false };
}

/** Le jour de Paris (UTC+1 fixe : l'evenement tient en decembre). */
export const jourDe = t => new Date(t + 3600_000).toISOString().slice(0, 10);

/** Ouvert sur ce canal a l'instant `t` ? Le public, du vote (7/12) a la fermeture (1/1). */
export function ouvert(canalTest, t = Date.now()) {
  return canalTest || (t >= CALENDRIER.vote && t < CALENDRIER.ferme);
}

/* ------------------------------------------------------------- les tables */

const pret = new WeakSet();
export async function ensureTables(db) {
  if (pret.has(db)) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_etapes (
      evenement TEXT NOT NULL, etape TEXT NOT NULL, quand INTEGER NOT NULL, donnees TEXT,
      PRIMARY KEY (evenement, etape))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_horloge (
      evenement TEXT PRIMARY KEY, decalage INTEGER NOT NULL)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_candidats (
      evenement TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL, rang INTEGER NOT NULL, ms INTEGER NOT NULL,
      PRIMARY KEY (evenement, name_key))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_votes (
      evenement TEXT NOT NULL, device_id TEXT NOT NULL, cible_key TEXT NOT NULL, quand INTEGER NOT NULL,
      PRIMARY KEY (evenement, device_id))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_departage (
      evenement TEXT NOT NULL, name_key TEXT NOT NULL, ms INTEGER NOT NULL, quand INTEGER NOT NULL,
      PRIMARY KEY (evenement, name_key))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_equipes (
      evenement TEXT NOT NULL, n INTEGER NOT NULL, chef_key TEXT NOT NULL, chef_name TEXT NOT NULL,
      eliminee INTEGER, PRIMARY KEY (evenement, n))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_membres (
      evenement TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL, equipe INTEGER NOT NULL,
      arrivee INTEGER NOT NULL, PRIMARY KEY (evenement, name_key))`),
    // Le fantome d'un joueur dans chaque epreuve : sa DERNIERE course.
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_fantomes (
      evenement TEXT NOT NULL, name_key TEXT NOT NULL, epreuve TEXT NOT NULL, ms INTEGER NOT NULL, trace TEXT NOT NULL, version INTEGER NOT NULL,
      PRIMARY KEY (evenement, name_key, epreuve))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_jour (
      evenement TEXT NOT NULL, manche INTEGER NOT NULL, jour TEXT NOT NULL, name_key TEXT NOT NULL, epreuve TEXT NOT NULL, ffa INTEGER NOT NULL,
      PRIMARY KEY (evenement, manche, jour, name_key, epreuve))`),
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_duels (
      evenement TEXT NOT NULL, manche INTEGER NOT NULL, jour TEXT NOT NULL, chasseur_key TEXT NOT NULL, cible_key TEXT NOT NULL, epreuve TEXT NOT NULL,
      PRIMARY KEY (evenement, manche, jour, chasseur_key, cible_key, epreuve))`),
    // Le grand livre des points : chaque ligne est aussi une ligne du fil.
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT, evenement TEXT NOT NULL, manche INTEGER NOT NULL, equipe INTEGER NOT NULL,
      points INTEGER NOT NULL, genre TEXT NOT NULL, a_name TEXT, b_name TEXT, ms INTEGER, quand INTEGER NOT NULL, epreuve TEXT)`),
  ]);
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_noel_eq_points ON noel_eq_points(evenement, manche, equipe)`).run();
  // LA PLACE DU CHEF : une ligne par demande de duel. etat : attente, gagne, perdu, forfait (le chef n'a pas
  // repondu), expire, annule. ms : le 200 m du pretendant ; chef_ms : celui du fantome du chef qu'il affrontait.
  await db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_pretendants (
    id INTEGER PRIMARY KEY AUTOINCREMENT, evenement TEXT NOT NULL, equipe INTEGER NOT NULL, manche INTEGER NOT NULL,
    name_key TEXT NOT NULL, name TEXT NOT NULL, quand INTEGER NOT NULL, etat TEXT NOT NULL,
    ms INTEGER, chef_key TEXT, chef_name TEXT, chef_ms INTEGER, fin INTEGER)`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_noel_eq_pretendants ON noel_eq_pretendants(evenement, equipe, etat)`).run();
  // LE CLAN D'ORIGINE (episodes de la serie, voir EPISODES) : une elimination deplace les joueurs, `equipe` change ;
  // `origine` garde le clan ou le joueur est entre. Vide pour les membres d'avant cette colonne : il se remplit
  // avec `equipe` juste avant la premiere elimination (regler), quand les deux sont encore les memes.
  try { await db.prepare(`ALTER TABLE noel_eq_membres ADD COLUMN origine INTEGER`).run(); }
  catch { /* deja la */ }
  pret.add(db);
}

/** L'instant du calendrier : vrai temps en production, decale sur le canal de test. */
export async function horloge(db, test, maintenant = Date.now()) {
  if (!test) return maintenant;
  const r = await db.prepare(`SELECT decalage FROM noel_eq_horloge WHERE evenement = ?`).bind(evenementDe(true)).first();
  return maintenant + ((r && r.decalage) || 0);
}

export async function poserHorloge(db, dateIso, maintenant = Date.now()) {
  await ensureTables(db);
  const t = Date.parse(dateIso);
  if (!Number.isFinite(t)) return { status: 400, corps: { error: 'date invalide' } };
  await db.prepare(`INSERT INTO noel_eq_horloge (evenement, decalage) VALUES (?, ?)
    ON CONFLICT(evenement) DO UPDATE SET decalage = excluded.decalage`).bind(evenementDe(true), t - maintenant).run();
  return { status: 200, corps: { ok: true, simule: t, ...phaseA(t) } };
}

/* ------------------------------------------------------------- les lectures */

const etape = (db, ev, e) => db.prepare(`SELECT donnees FROM noel_eq_etapes WHERE evenement = ? AND etape = ?`).bind(ev, e).first();
const equipes = async (db, ev) => (await db.prepare(`SELECT * FROM noel_eq_equipes WHERE evenement = ? ORDER BY n`).bind(ev).all()).results || [];
const membre = (db, ev, key) => db.prepare(`SELECT * FROM noel_eq_membres WHERE evenement = ? AND name_key = ?`).bind(ev, key).first();
const effectifs = async (db, ev) => {
  const { results } = await db.prepare(`SELECT equipe, COUNT(*) AS n FROM noel_eq_membres WHERE evenement = ? GROUP BY equipe`).bind(ev).all();
  return new Map((results || []).map(r => [r.equipe, r.n]));
};
async function scoresManche(db, ev, manche) {
  const { results } = await db.prepare(`SELECT equipe, SUM(points) AS s FROM noel_eq_points WHERE evenement = ? AND manche = ? GROUP BY equipe`).bind(ev, manche).all();
  return new Map((results || []).map(r => [r.equipe, r.s || 0]));
}

/** L'equipe active la moins nombreuse (a egalite, la plus petite). */
export function plusPetite(eqs, eff) {
  const actives = eqs.filter(e => e.eliminee == null);
  actives.sort((a, b) => (eff.get(a.n) || 0) - (eff.get(b.n) || 0) || a.n - b.n);
  return actives[0] || null;
}

/* ------------------------------------------------------------- regler */

/** Ecrit une etape et ses effets en un seul lot : si l'etape existe deja, rien ne passe. */
async function clore(db, ev, nom, t, donnees, effets) {
  try {
    await db.batch([
      db.prepare(`INSERT INTO noel_eq_etapes (evenement, etape, quand, donnees) VALUES (?, ?, ?, ?)`)
        .bind(ev, nom, t, donnees == null ? null : JSON.stringify(donnees)),
      ...effets,
    ]);
    return true;
  } catch (e) {
    if (String(e && e.message || e).includes('UNIQUE')) return false; // deja faite ailleurs
    throw e;
  }
}

/** Le decompte des voix : les chefs surs, et les ex-aequo a departager. */
export function compterChefs(candidats, voix) {
  const l = candidats.map(c => ({ key: c.name_key, name: c.name, rang: c.rang, voix: voix.get(c.name_key) || 0 }))
    .sort((a, b) => b.voix - a.voix || a.rang - b.rang);
  if (l.length <= CHEFS) return { surs: l, egalite: [], places: 0 };
  const seuil = l[CHEFS - 1].voix;
  const surs = l.filter(c => c.voix > seuil);
  const egalite = l.filter(c => c.voix === seuil);
  const places = CHEFS - surs.length;
  if (egalite.length === places) return { surs: [...surs, ...egalite], egalite: [], places: 0 };
  return { surs, egalite, places };
}

/**
 * Regle toutes les etapes dont l'heure est passee. `top60` rend le classement
 * du 60 m ([{ name, best_split_ms }], du meilleur au moins bon).
 */
export async function regler(db, { test, t, top60 }) {
  const ev = evenementDe(test);
  const C = CALENDRIER;

  // 1. La photo des candidats, a l'ouverture du vote.
  if (t >= C.vote && !(await etape(db, ev, 'candidats'))) {
    const top = (await top60()).filter(r => r && r.name && r.best_split_ms > 0).slice(0, CANDIDATS);
    await clore(db, ev, 'candidats', t, null, top.map((r, i) =>
      db.prepare(`INSERT OR IGNORE INTO noel_eq_candidats (evenement, name_key, name, rang, ms) VALUES (?, ?, ?, ?, ?)`)
        .bind(ev, r.name.trim().toLowerCase(), r.name, i + 1, r.best_split_ms)));
  }

  // 2. Le decompte, a la cloture du vote.
  if (t >= C.voteFin && !(await etape(db, ev, 'chefs'))) {
    const { results: cand } = await db.prepare(`SELECT * FROM noel_eq_candidats WHERE evenement = ?`).bind(ev).all();
    const { results: v } = await db.prepare(`SELECT cible_key, COUNT(*) AS n FROM noel_eq_votes WHERE evenement = ? GROUP BY cible_key`).bind(ev).all();
    const d = compterChefs(cand || [], new Map((v || []).map(x => [x.cible_key, x.n])));
    await clore(db, ev, 'chefs', t, d, []);
  }

  // 3. Les equipes, des que les chefs sont connus (au plus tard apres le departage).
  if (!(await etape(db, ev, 'equipes'))) {
    const c = await etape(db, ev, 'chefs');
    const d = c && JSON.parse(c.donnees);
    if (d && (d.egalite.length === 0 || t >= C.departageFin)) {
      let chefs = d.surs;
      if (d.egalite.length) {
        const { results } = await db.prepare(`SELECT name_key, ms FROM noel_eq_departage WHERE evenement = ?`).bind(ev).all();
        const ms = new Map((results || []).map(r => [r.name_key, r.ms]));
        const tries = [...d.egalite].sort((a, b) => (ms.get(a.key) ?? Infinity) - (ms.get(b.key) ?? Infinity) || a.rang - b.rang);
        chefs = [...d.surs, ...tries.slice(0, d.places)];
      }
      chefs = [...chefs].sort((a, b) => a.rang - b.rang);
      await clore(db, ev, 'equipes', t, { chefs: chefs.map(x => x.key) }, chefs.flatMap((ch, n) => [
        db.prepare(`INSERT OR IGNORE INTO noel_eq_equipes (evenement, n, chef_key, chef_name) VALUES (?, ?, ?, ?)`).bind(ev, n, ch.key, ch.name),
        db.prepare(`INSERT INTO noel_eq_membres (evenement, name_key, name, equipe, arrivee) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(evenement, name_key) DO UPDATE SET equipe = excluded.equipe`).bind(ev, ch.key, ch.name, n, t),
      ]));
    }
  }

  // 4. Les eliminations, a la fin des manches 1 et 2. 5. Le vainqueur, apres la finale.
  for (const m of C.manches) {
    if (t < m.fin) break;
    const nom = m.n < C.manches.length ? `elimination${m.n}` : 'vainqueur';
    if (await etape(db, ev, nom)) continue;
    const eqs = await equipes(db, ev);
    const actives = eqs.filter(e => e.eliminee == null);
    if (!actives.length) continue;
    const sc = await scoresManche(db, ev, m.n);
    const tri = [...actives].sort((a, b) => (sc.get(a.n) || 0) - (sc.get(b.n) || 0) || b.n - a.n);
    if (nom === 'vainqueur') {
      const v = tri[tri.length - 1];
      await clore(db, ev, nom, t, { equipe: v.n, chef: v.chef_name, points: sc.get(v.n) || 0 }, [
        db.prepare(`INSERT INTO noel_eq_points (evenement, manche, equipe, points, genre, a_name, quand) VALUES (?, ?, ?, 0, 'vainqueur', ?, ?)`)
          .bind(ev, m.n, v.n, v.chef_name, t),
      ]);
      continue;
    }
    if (actives.length < 2) continue;
    const perdante = tri[0];
    // Les joueurs de l'equipe eliminee, un par un vers la moins nombreuse.
    const { results: exil } = await db.prepare(`SELECT name_key FROM noel_eq_membres WHERE evenement = ? AND equipe = ? ORDER BY arrivee, name_key`).bind(ev, perdante.n).all();
    const eff = await effectifs(db, ev);
    const restantes = eqs.map(e => e.n === perdante.n ? { ...e, eliminee: m.n } : e);
    eff.delete(perdante.n);
    const effets = [
      // l'origine de chacun, figee AVANT les deplacements (dans le meme lot) : les episodes en dependent
      db.prepare(`UPDATE noel_eq_membres SET origine = equipe WHERE evenement = ? AND origine IS NULL`).bind(ev),
      db.prepare(`UPDATE noel_eq_equipes SET eliminee = ? WHERE evenement = ? AND n = ?`).bind(m.n, ev, perdante.n),
      db.prepare(`INSERT INTO noel_eq_points (evenement, manche, equipe, points, genre, a_name, quand) VALUES (?, ?, ?, 0, 'eliminee', ?, ?)`)
        .bind(ev, m.n, perdante.n, perdante.chef_name, t),
    ];
    for (const j of exil || []) {
      const dest = plusPetite(restantes, eff);
      eff.set(dest.n, (eff.get(dest.n) || 0) + 1);
      effets.push(db.prepare(`UPDATE noel_eq_membres SET equipe = ? WHERE evenement = ? AND name_key = ?`).bind(dest.n, ev, j.name_key));
    }
    await clore(db, ev, nom, t, { equipe: perdante.n, chef: perdante.chef_name, points: sc.get(perdante.n) || 0 }, effets);
  }

  // 6. Les demandes de duel pour la place du chef (apres les eliminations : un clan eteint annule les siennes).
  await reglerPretendants(db, ev, t);
}

/* ------------------------------------------------- les episodes de la serie

   « Le Feu de l'Hiver », quatre episodes, DANS LE JEU seulement (l'auteur, 9/12/2026 : « une video par
   semaine, uniquement visible pour les membres des clans non elimines »). Chacun s'ouvre avec une manche :
   E1 au debut de la manche 1 (pour tous : il lance l'intrigue), E2 apres la premiere elimination, E3 apres la seconde, E4 apres la finale.
   C'est le CLAN D'ORIGINE qui compte (choix de l'auteur, 9/12) : un joueur dont le clan est elimine continue de
   courir pour celui qui l'accueille, mais ne voit plus la suite. E4 est pour le clan vainqueur seul.
   Un episode ouvert le reste : un clan elimine garde ceux qu'il a vus. */
export const EPISODES = [
  { n: 1, ouvre: CALENDRIER.manches[0].debut },
  { n: 2, ouvre: CALENDRIER.manches[0].fin },
  { n: 3, ouvre: CALENDRIER.manches[1].fin },
  { n: 4, ouvre: CALENDRIER.manches[2].fin },
];

/**
 * Ce que ce joueur peut voir : pour chaque episode, `ouvert`, `bientot` (pas encore l'heure), `elimine`
 * (son clan d'origine est tombe avant), `vainqueur` (E4 : reserve au clan vainqueur) ou `hors` (pas membre).
 */
export async function episodes(db, { test, t, nameKey }) {
  const ev = evenementDe(test);
  const m = nameKey ? await membre(db, ev, nameKey) : null;
  const eqs = await equipes(db, ev);
  const origine = m ? (m.origine ?? m.equipe) : null;
  const clan = eqs.find(e => e.n === origine) || null;
  const v = await etape(db, ev, 'vainqueur');
  const gagnant = v ? JSON.parse(v.donnees || '{}').equipe : null;
  return EPISODES.map(e => {
    let acces;
    if (t < e.ouvre) acces = 'bientot';
    // E1 ouvre l'intrigue : tout le monde le voit, membre ou pas (l'auteur, 10/12) ; la suite reste aux clans
    else if (!m) acces = e.n === 1 ? 'ouvert' : 'hors';
    else if (e.n === 4) acces = gagnant === origine ? 'ouvert' : 'vainqueur';
    // E2 : tombe a la manche 1 ? E3 : tombe a la manche 1 ou 2 ?
    else if (e.n > 1 && clan && clan.eliminee != null && clan.eliminee <= e.n - 1) acces = 'elimine';
    else acces = 'ouvert';
    return { n: e.n, ouvre: e.ouvre, acces };
  });
}

/* ------------------------------------------------------ la place du chef

   LA DEMANDE. Un membre d'un clan actif, pas le chef, pendant une manche hors pause. Au plus PRETENDANTS
   demandes en attente par clan (« 6 personnes seulement a la fois ») ; une seule a soi ; une par jour (un
   pretendant battu ne redemande que le lendemain). La demande vit DUREE_PRETENTION, prolongee de la pause du
   championnat si elle la traverse : pendant la pause, personne ne court.

   LE DUEL, interne au clan. Le premier 200 m en salle couru « pour la place » (course.chef) pendant la
   demande, et lui seul, contre le fantome 200 m du chef tel qu'il etait avant la course. Strictement plus
   rapide : le pretendant devient chef, l'ancien chef redevient coureur du clan. Sinon le chef garde la place.

   SANS FANTOME 200 M DU CHEF, le chrono du pretendant est garde et la demande attend le chef. Des que le chef
   a un fantome 200 m, les chronos en attente sont juges contre lui : le plus rapide de ceux qui le battent
   prend la place, les autres perdent (ils sont aussi plus lents que le nouveau chef). Si l'echeance tombe
   avant, le chef perd par FORFAIT au plus ancien pretendant qui a couru ; ceux qui n'ont pas couru expirent.

   Les changements de chef ne passent pas par noel_eq_points (le fil) : les applis deja installees ne
   connaissent pas ce genre de ligne et l'afficheraient vide. Le tableau les donne a part (`couronnes`).
*/

/** L'heure ou une demande faite a `quand` tombe (prolongee de la pause si elle la traverse). */
export function echeance(quand) {
  const P = CALENDRIER.pause;
  let e = quand + DUREE_PRETENTION;
  if (quand < P.fin && e > P.debut) e += P.fin - Math.max(quand, P.debut);
  return e;
}

/** Le chef change. Garde par l'ancien chef : deux reglements concurrents ne couronnent qu'une fois. */
const couronner = (db, ev, n, ancienKey, p) => db.prepare(
  `UPDATE noel_eq_equipes SET chef_key = ?, chef_name = ? WHERE evenement = ? AND n = ? AND chef_key = ? AND eliminee IS NULL`
).bind(p.name_key, p.name, ev, n, ancienKey);

const fantomeChef = (db, ev, chefKey) => db.prepare(`SELECT ms FROM noel_eq_fantomes WHERE evenement = ? AND name_key = ? AND epreuve = ?`)
  .bind(ev, chefKey, EPREUVE_CHEF).first();

/** Juge les chronos qui attendaient le chef, fait tomber les demandes echues ou devenues sans objet. */
export async function reglerPretendants(db, ev, t) {
  const { results } = await db.prepare(
    `SELECT p.*, m.equipe AS equipe_now FROM noel_eq_pretendants p
     LEFT JOIN noel_eq_membres m ON m.evenement = p.evenement AND m.name_key = p.name_key
     WHERE p.evenement = ? AND p.etat = 'attente' ORDER BY p.quand, p.id`).bind(ev).all();
  if (!(results || []).length) return;
  const ph = phaseA(t);
  const eqs = await equipes(db, ev);
  const effets = [];
  const fermer = (p, etat, e, chefMs = null, fin = t) => effets.push(db.prepare(
    `UPDATE noel_eq_pretendants SET etat = ?, fin = ?, chef_key = ?, chef_name = ?, chef_ms = ? WHERE id = ? AND etat = 'attente'`
  ).bind(etat, fin, e ? e.chef_key : p.chef_key, e ? e.chef_name : p.chef_name, chefMs, p.id));
  const parClan = new Map();
  for (const p of results) {
    const e = eqs.find(x => x.n === p.equipe);
    // fin de l'evenement, clan eteint, joueur reparti ailleurs, ou deja chef : la demande tombe
    if (ph.phase !== 'manche' || !e || e.eliminee != null || p.equipe_now !== p.equipe || e.chef_key === p.name_key) {
      fermer(p, 'annule', e); continue;
    }
    if (!parClan.has(e.n)) parClan.set(e.n, { e, liste: [] });
    parClan.get(e.n).liste.push(p);
  }
  for (const { e, liste } of parClan.values()) {
    const f = await fantomeChef(db, ev, e.chef_key);
    const jugees = new Set();
    const courus = liste.filter(p => p.ms != null);
    if (f && courus.length) {
      const v = courus.filter(p => p.ms < f.ms).sort((a, b) => a.ms - b.ms || a.quand - b.quand)[0] || null;
      for (const p of courus) { fermer(p, p === v ? 'gagne' : 'perdu', e, f.ms); jugees.add(p.id); }
      if (v) effets.push(couronner(db, ev, e.n, e.chef_key, v));
    }
    const echues = liste.filter(p => !jugees.has(p.id) && echeance(p.quand) <= t);
    const forfait = f ? null : echues.find(p => p.ms != null) || null; // la liste est dans l'ordre des demandes
    for (const p of echues) fermer(p, p === forfait ? 'forfait' : 'expire', e, null, echeance(p.quand));
    if (forfait) effets.push(couronner(db, ev, e.n, e.chef_key, forfait));
  }
  if (effets.length) await db.batch(effets);
}

/** Ou en est ce joueur face a la place de son chef : `peut` vaut ok, chef, deja, demain, complet ou ferme. */
async function situationChef(db, ev, t, m, eqs) {
  const ph = phaseA(t);
  const e = m && eqs.find(x => x.n === m.equipe);
  const mienne = m ? await db.prepare(`SELECT * FROM noel_eq_pretendants WHERE evenement = ? AND name_key = ? AND etat = 'attente'`).bind(ev, m.name_key).first() : null;
  const n = e ? ((await db.prepare(`SELECT COUNT(*) AS n FROM noel_eq_pretendants WHERE evenement = ? AND equipe = ? AND etat = 'attente'`).bind(ev, e.n).first()) || {}).n || 0 : 0;
  let peut = 'ok';
  if (ph.phase !== 'manche' || ph.pause || !e || e.eliminee != null) peut = 'ferme';
  else if (e.chef_key === m.name_key) peut = 'chef';
  else if (mienne) peut = 'deja';
  else {
    const der = await db.prepare(`SELECT quand FROM noel_eq_pretendants WHERE evenement = ? AND name_key = ? AND etat != 'annule' ORDER BY quand DESC LIMIT 1`).bind(ev, m.name_key).first();
    if (der && jourDe(der.quand) === jourDe(t)) peut = 'demain';
    else if (n >= PRETENDANTS) peut = 'complet';
  }
  return { peut, mienne, n, e };
}

const RAISONS_CHEF = {
  ferme: 'pas de duel pour la place en ce moment', chef: 'tu es deja le chef', deja: 'ta demande est deja en cours',
  demain: 'une demande par jour : reviens demain', complet: `${PRETENDANTS} pretendants deja : attends qu une place se libere`,
};

/** Demander le duel pour la place du chef de son clan. */
export async function pretendre(db, { test, t, nameKey, name }) {
  const ev = evenementDe(test);
  const m = await membre(db, ev, nameKey);
  if (!m) return { status: 409, corps: { error: 'prete d abord serment a un clan' } };
  const s = await situationChef(db, ev, t, m, await equipes(db, ev));
  if (s.peut !== 'ok') return { status: 409, corps: { error: RAISONS_CHEF[s.peut], raison: s.peut } };
  // le plafond et l'unicite verifies DANS l'insertion : deux demandes simultanees ne font pas un 7e pretendant
  const r = await db.prepare(
    `INSERT INTO noel_eq_pretendants (evenement, equipe, manche, name_key, name, quand, etat, chef_key, chef_name)
     SELECT ?, ?, ?, ?, ?, ?, 'attente', ?, ?
     WHERE (SELECT COUNT(*) FROM noel_eq_pretendants WHERE evenement = ? AND equipe = ? AND etat = 'attente') < ?
       AND NOT EXISTS (SELECT 1 FROM noel_eq_pretendants WHERE evenement = ? AND name_key = ? AND etat = 'attente')`
  ).bind(ev, s.e.n, phaseA(t).manche, nameKey, name, t, s.e.chef_key, s.e.chef_name, ev, s.e.n, PRETENDANTS, ev, nameKey).run();
  if (!changes(r)) return { status: 409, corps: { error: RAISONS_CHEF.complet, raison: 'complet' } };
  return { status: 200, corps: { ok: true, chef: s.e.chef_name, echeance: echeance(t), pretendants: s.n + 1 } };
}

/* ------------------------------------------------------------- le vote */

export async function voter(db, { test, t, deviceId, cibleKey }) {
  const ev = evenementDe(test);
  if (phaseA(t).phase !== 'vote') return { status: 409, corps: { error: 'le vote est ferme' } };
  const c = await db.prepare(`SELECT name FROM noel_eq_candidats WHERE evenement = ? AND name_key = ?`).bind(ev, cibleKey || '').first();
  if (!c) return { status: 404, corps: { error: 'pas candidat' } };
  // Un appareil, une voix ; il peut changer d'avis jusqu'a la cloture.
  await db.prepare(`INSERT INTO noel_eq_votes (evenement, device_id, cible_key, quand) VALUES (?, ?, ?, ?)
    ON CONFLICT(evenement, device_id) DO UPDATE SET cible_key = excluded.cible_key, quand = excluded.quand`)
    .bind(ev, deviceId, cibleKey, t).run();
  return { status: 200, corps: { ok: true, vote: c.name } };
}

/* ------------------------------------------------------------- rejoindre */

async function rejoindre(db, ev, { nameKey, name, t, choix = null }) {
  const deja = await membre(db, ev, nameKey);
  if (deja) return deja;
  const eqs = await equipes(db, ev);
  // le choix du joueur, s'il en a fait un (et seulement vers une equipe encore active)
  const voulue = Number.isInteger(choix) ? eqs.find(e => e.n === choix && e.eliminee == null) : null;
  const dest = voulue || plusPetite(eqs, await effectifs(db, ev));
  if (!dest) return null;
  await db.prepare(`INSERT OR IGNORE INTO noel_eq_membres (evenement, name_key, name, equipe, arrivee, origine) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(ev, nameKey, name, dest.n, t, dest.n).run();
  return membre(db, ev, nameKey);
}

/**
 * Entrer dans une equipe. `choix` : l'equipe voulue (0..3), DEFINITIF — un joueur deja
 * membre ne change pas (409 s'il en demande une autre). Une equipe eliminee ne se choisit
 * pas (409). Sans `choix` : la moins nombreuse.
 */
/**
 * LE SERMENT S'OUVRE DES QUE LES CHEFS SONT CONNUS (l'auteur, 09/12/2026 : « ouvre
 * le Serment tout de suite »). Sans egalite au vote, il n'y a personne a departager :
 * les equipes sont formees a la cloture du vote, et le joueur peut choisir son clan
 * pendant la journee du departage au lieu d'attendre la manche 1. Les courses, elles,
 * ne comptent toujours qu'a partir de la manche 1 (noterCourse ne change pas).
 * La phase publiee reste 'departage' : les applis deja installees ne connaissent pas
 * d'autre nom ; le tableau ajoute `serment: true`.
 */
async function sermentOuvert(db, ev, t) {
  const ph = phaseA(t);
  if (ph.phase === 'manche') return true;
  return ph.phase === 'departage' && !!(await etape(db, ev, 'equipes'));
}

export async function entrer(db, { test, t, nameKey, name, choix = null }) {
  const ev = evenementDe(test);
  if (!(await sermentOuvert(db, ev, t))) return { status: 409, corps: { error: 'les equipes ne sont pas ouvertes' } };
  const deja = await membre(db, ev, nameKey);
  if (deja) {
    if (Number.isInteger(choix) && choix !== deja.equipe) return { status: 409, corps: { error: 'ton choix est definitif', equipe: deja.equipe } };
    return { status: 200, corps: { ok: true, equipe: deja.equipe } };
  }
  if (Number.isInteger(choix)) {
    const e = (await equipes(db, ev)).find(x => x.n === choix);
    if (!e) return { status: 400, corps: { error: 'equipe inconnue' } };
    if (e.eliminee != null) return { status: 409, corps: { error: 'cette equipe est eliminee' } };
  }
  const m = await rejoindre(db, ev, { nameKey, name, t, choix });
  if (!m) return { status: 409, corps: { error: 'pas encore d equipes' } };
  return { status: 200, corps: { ok: true, equipe: m.equipe } };
}

/* ------------------------------------------------------------- la course */

/**
 * Une course de Noel vient de finir.
 * - 200s pendant le departage : le chrono d'un ex-aequo.
 * - une epreuve en salle pendant une manche : points FFA du meilleur du jour
 *   DANS CETTE EPREUVE, duel eventuel contre le fantome d'un joueur d'une autre
 *   equipe dans la meme epreuve, et la course devient ton fantome de l'epreuve.
 */
export async function noterCourse(db, { test, t, nameKey, name, epreuve, timeMs, trace, cibleKey = null, defiChef = false }) {
  const ev = evenementDe(test);
  const ph = phaseA(t);
  if (!EPREUVES.includes(epreuve)) return { status: 200, corps: { ok: false, raison: 'autre epreuve' } };
  const griefs = verifierTrace(trace, timeMs, epreuve);
  if (griefs.length) return { status: 422, corps: { error: 'trace refusee', griefs } };
  if (sousLePlancher(epreuve, timeMs)) return { status: 400, corps: { error: MESSAGE_PLANCHER } };

  if (ph.phase === 'departage') {
    if (epreuve !== '200s') return { status: 409, corps: { error: 'pas de manche en cours' } };
    const c = await etape(db, ev, 'chefs');
    const d = c && JSON.parse(c.donnees);
    if (!d || !d.egalite.some(x => x.key === nameKey)) return { status: 403, corps: { error: 'tu n es pas a departager' } };
    await db.prepare(`INSERT INTO noel_eq_departage (evenement, name_key, ms, quand) VALUES (?, ?, ?, ?)
      ON CONFLICT(evenement, name_key) DO UPDATE SET ms = MIN(ms, excluded.ms), quand = excluded.quand`)
      .bind(ev, nameKey, timeMs, t).run();
    const r = await db.prepare(`SELECT ms FROM noel_eq_departage WHERE evenement = ? AND name_key = ?`).bind(ev, nameKey).first();
    return { status: 200, corps: { ok: true, departage: true, epreuve, ms: timeMs, meilleur: r.ms } };
  }

  if (ph.phase !== 'manche') return { status: 409, corps: { error: 'pas de manche en cours' } };
  if (ph.pause) return { status: 409, corps: { error: 'pause : championnat de France' } };
  const moi = await rejoindre(db, ev, { nameKey, name, t });
  if (!moi) return { status: 409, corps: { error: 'pas encore d equipes' } };
  const manche = ph.manche, jour = jourDe(t);
  const effets = [];
  const livre = (equipe, points, genre, a, b, ms) => effets.push(db.prepare(
    `INSERT INTO noel_eq_points (evenement, manche, equipe, points, genre, a_name, b_name, ms, quand, epreuve) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(ev, manche, equipe, points, genre, a, b, ms, t, epreuve));

  // 1. Le barème : seul le meilleur du jour dans l'epreuve compte, on verse l'ecart.
  const niv = niveau(epreuve, timeMs);
  const avant = await db.prepare(`SELECT ffa FROM noel_eq_jour WHERE evenement = ? AND manche = ? AND jour = ? AND name_key = ? AND epreuve = ?`)
    .bind(ev, manche, jour, nameKey, epreuve).first();
  const gain = Math.max(0, niv.points - ((avant && avant.ffa) || 0));
  if (gain > 0) {
    effets.push(db.prepare(`INSERT INTO noel_eq_jour (evenement, manche, jour, name_key, epreuve, ffa) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(evenement, manche, jour, name_key, epreuve) DO UPDATE SET ffa = excluded.ffa`).bind(ev, manche, jour, nameKey, epreuve, niv.points));
    livre(moi.equipe, gain, 'ffa', name, niv.code, timeMs);
  }

  // 2. Le duel, contre le fantome tel qu'il etait AVANT cette course.
  let duel = null;
  if (cibleKey && cibleKey !== nameKey) {
    const c = await membre(db, ev, cibleKey);
    const f = c && await db.prepare(`SELECT ms FROM noel_eq_fantomes WHERE evenement = ? AND name_key = ? AND epreuve = ?`).bind(ev, cibleKey, epreuve).first();
    if (c && f && c.equipe !== moi.equipe) {
      duel = { cible: c.name, cible_ms: f.ms, gagne: timeMs < f.ms, compte: false, points: 0 };
      const r = await db.prepare(`INSERT OR IGNORE INTO noel_eq_duels (evenement, manche, jour, chasseur_key, cible_key, epreuve) VALUES (?, ?, ?, ?, ?, ?)`)
        .bind(ev, manche, jour, nameKey, cibleKey, epreuve).run();
      if (changes(r)) {
        duel.compte = true;
        if (duel.gagne) { duel.points = DUEL_POINTS; livre(moi.equipe, DUEL_POINTS, 'duel', name, c.name, timeMs); }
        else { duel.points = -DEFENSE_POINTS; livre(c.equipe, DEFENSE_POINTS, 'defense', c.name, name, f.ms); }
      }
    }
  }

  // 3. Le duel pour la place du chef (« la place du chef », plus haut) : le premier 200 m de la demande.
  let chef = null;
  if (defiChef && epreuve === EPREUVE_CHEF) {
    const p = await db.prepare(`SELECT * FROM noel_eq_pretendants WHERE evenement = ? AND name_key = ? AND equipe = ? AND etat = 'attente'`)
      .bind(ev, nameKey, moi.equipe).first();
    const e = p && (await equipes(db, ev)).find(x => x.n === moi.equipe);
    if (p && e && p.ms == null) {
      const f = await fantomeChef(db, ev, e.chef_key); // le fantome du chef AVANT cette course
      if (f) {
        const gagne = timeMs < f.ms;
        effets.push(db.prepare(`UPDATE noel_eq_pretendants SET etat = ?, ms = ?, chef_key = ?, chef_name = ?, chef_ms = ?, fin = ? WHERE id = ? AND etat = 'attente'`)
          .bind(gagne ? 'gagne' : 'perdu', timeMs, e.chef_key, e.chef_name, f.ms, t, p.id));
        if (gagne) effets.push(couronner(db, ev, e.n, e.chef_key, { name_key: nameKey, name }));
        chef = { etat: gagne ? 'gagne' : 'perdu', chef: e.chef_name, chef_ms: f.ms, ms: timeMs };
      } else {
        effets.push(db.prepare(`UPDATE noel_eq_pretendants SET ms = ? WHERE id = ? AND etat = 'attente' AND ms IS NULL`).bind(timeMs, p.id));
        chef = { etat: 'attente', chef: e.chef_name, chef_ms: null, ms: timeMs, echeance: echeance(p.quand) };
      }
    } else if (p && e) chef = { etat: 'deja', chef: e.chef_name, chef_ms: null, ms: p.ms };
  }

  // 4. La course devient ton fantome de l'epreuve (la derniere, pas la meilleure).
  effets.push(db.prepare(`INSERT INTO noel_eq_fantomes (evenement, name_key, epreuve, ms, trace, version) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(evenement, name_key, epreuve) DO UPDATE SET ms = excluded.ms, trace = excluded.trace, version = excluded.version`)
    .bind(ev, nameKey, epreuve, timeMs, JSON.stringify(trace), t));
  effets.push(db.prepare(`UPDATE noel_eq_membres SET name = ? WHERE evenement = ? AND name_key = ?`).bind(name, ev, nameKey));
  await db.batch(effets);
  return { status: 200, corps: { ok: true, epreuve, ms: timeMs, equipe: moi.equipe, niveau: niv.code, ffa: niv.points, gain, duel, chef } };
}

const changes = (r) => {
  const n = r && (r.meta ? r.meta.changes : r.changes);
  return n == null ? 1 : n;
};

/* ------------------------------------------------------------- le direct */

/**
 * Une course EN DIRECT vient de finir (salle.js, apres le verdict). Chaque
 * paire de partants nommes d'equipes differentes est un duel : le premier sur
 * la ligne rapporte DIRECT_POINTS a son equipe. `paires` :
 * [{ a: { nom, ms }, b: { nom, ms } }], un chrono >= abandonMs est un abandon.
 * Jamais bloquant pour la salle : elle appelle et oublie.
 */
export async function noterDirect(db, { test, epreuves, paires, abandonMs = Infinity, maintenant = Date.now() }) {
  if (!Array.isArray(epreuves) || epreuves.length !== 1 || !EPREUVES.includes(epreuves[0])) return [];
  if (!Array.isArray(paires) || !paires.length) return [];
  const epreuve = epreuves[0];
  if (!test && !ouvert(false, maintenant)) return [];
  await ensureTables(db);
  const t = await horloge(db, test, maintenant);
  if (!ouvert(test, t)) return [];
  const ev = evenementDe(test);
  // Pas d'equipes, rien a regler : la photo des candidats ne se prend pas d'ici.
  if (!(await etape(db, ev, 'equipes'))) return [];
  await regler(db, { test, t, top60: async () => [] });
  const ph = phaseA(t);
  if (ph.phase !== 'manche' || ph.pause) return [];
  const manche = ph.manche, jour = jourDe(t), cle = `direct-${epreuve}`;
  const gains = [];
  for (const { a, b } of paires) {
    const na = String((a && a.nom) || '').trim(), nb = String((b && b.nom) || '').trim();
    const ka = na.toLowerCase(), kb = nb.toLowerCase();
    if (!ka || !kb || ka === kb) continue;
    const ma = Number(a.ms), mb = Number(b.ms);
    const aFini = Number.isFinite(ma) && ma > 0 && ma < abandonMs;
    const bFini = Number.isFinite(mb) && mb > 0 && mb < abandonMs;
    if (!aFini && !bFini) continue;
    if (aFini && bFini && ma === mb) continue; // egalite : personne ne gagne
    const aGagne = aFini && (!bFini || ma < mb);
    const [gN, gK, gMs, pN, pK] = aGagne ? [na, ka, ma, nb, kb] : [nb, kb, mb, na, ka];
    if (sousLePlancher(epreuve, gMs)) continue;
    const g = await rejoindre(db, ev, { nameKey: gK, name: gN, t });
    const p = await rejoindre(db, ev, { nameKey: pK, name: pN, t });
    if (!g || !p || g.equipe === p.equipe) continue;
    const [k1, k2] = gK < pK ? [gK, pK] : [pK, gK];
    const r = await db.prepare(`INSERT OR IGNORE INTO noel_eq_duels (evenement, manche, jour, chasseur_key, cible_key, epreuve) VALUES (?, ?, ?, ?, ?, ?)`)
      .bind(ev, manche, jour, k1, k2, cle).run();
    if (!changes(r)) continue;
    await db.prepare(`INSERT INTO noel_eq_points (evenement, manche, equipe, points, genre, a_name, b_name, ms, quand, epreuve) VALUES (?, ?, ?, ?, 'direct', ?, ?, ?, ?, ?)`)
      .bind(ev, manche, g.equipe, DIRECT_POINTS, gN, pN, gMs, t, epreuve).run();
    gains.push({ gagnant: gN, perdant: pN, equipe: g.equipe, points: DIRECT_POINTS });
  }
  return gains;
}

/* ------------------------------------------------------------- le fantome */

export async function fantome(db, { test, cibleKey, epreuve }) {
  const ev = evenementDe(test);
  const m = await membre(db, ev, cibleKey);
  const f = m && await db.prepare(`SELECT ms, trace FROM noel_eq_fantomes WHERE evenement = ? AND name_key = ? AND epreuve = ?`).bind(ev, cibleKey, epreuve).first();
  let trace = [];
  try { trace = JSON.parse((f && f.trace) || '[]'); } catch (e) { trace = []; }
  if (!f || !Array.isArray(trace) || trace.length < 2) return { status: 404, corps: { error: 'pas de fantome' } };
  return { status: 200, corps: { name: m.name, epreuve, ms: f.ms, equipe: m.equipe, trace } };
}

/* ------------------------------------------------------------- le tableau */

export async function tableau(db, { test, t, nameKey = null, deviceId = null }) {
  const ev = evenementDe(test);
  const ph = phaseA(t);
  const out = { evenement: ev, maintenant: t, ...ph, calendrier: CALENDRIER,
    regles: { candidats: CANDIDATS, chefs: CHEFS, duel: DUEL_POINTS, defense: DEFENSE_POINTS, direct: DIRECT_POINTS, epreuves: EPREUVES,
              pretendants: PRETENDANTS, duree_pretention: DUREE_PRETENTION, epreuve_chef: EPREUVE_CHEF } };

  const { results: cand } = await db.prepare(`SELECT name_key, name, rang, ms FROM noel_eq_candidats WHERE evenement = ? ORDER BY rang`).bind(ev).all();
  const { results: v } = await db.prepare(`SELECT cible_key, COUNT(*) AS n FROM noel_eq_votes WHERE evenement = ? GROUP BY cible_key`).bind(ev).all();
  const voix = new Map((v || []).map(x => [x.cible_key, x.n]));
  out.candidats = (cand || []).map(c => ({ key: c.name_key, name: c.name, rang: c.rang, ms: c.ms, voix: voix.get(c.name_key) || 0 }));
  if (deviceId) {
    const mv = await db.prepare(`SELECT cible_key FROM noel_eq_votes WHERE evenement = ? AND device_id = ?`).bind(ev, deviceId).first();
    out.mon_vote = mv ? mv.cible_key : null;
  }
  const ch = await etape(db, ev, 'chefs');
  if (ch) {
    const d = JSON.parse(ch.donnees);
    const { results } = await db.prepare(`SELECT name_key, ms FROM noel_eq_departage WHERE evenement = ?`).bind(ev).all();
    const ms = new Map((results || []).map(r => [r.name_key, r.ms]));
    out.departage = { places: d.places, egalite: d.egalite.map(x => ({ ...x, ms: ms.get(x.key) ?? null })) };
  }
  out.serment = ph.phase === 'departage' && await sermentOuvert(db, ev, t);

  const eqs = await equipes(db, ev);
  const { results: mbs } = await db.prepare(`SELECT name_key, name, equipe FROM noel_eq_membres WHERE evenement = ? ORDER BY arrivee`).bind(ev).all();
  const { results: fts } = await db.prepare(`SELECT name_key, epreuve, ms FROM noel_eq_fantomes WHERE evenement = ?`).bind(ev).all();
  const fantomes = new Map();
  for (const f of fts || []) { if (!fantomes.has(f.name_key)) fantomes.set(f.name_key, {}); fantomes.get(f.name_key)[f.epreuve] = f.ms; }
  const { results: sc } = await db.prepare(`SELECT manche, equipe, SUM(points) AS s FROM noel_eq_points WHERE evenement = ? GROUP BY manche, equipe`).bind(ev).all();
  const { results: prets } = await db.prepare(`SELECT equipe, name_key, name, quand, ms FROM noel_eq_pretendants WHERE evenement = ? AND etat = 'attente' ORDER BY quand, id`).bind(ev).all();
  const today = ph.manche ? new Set(((await db.prepare(`SELECT name_key FROM noel_eq_jour WHERE evenement = ? AND manche = ? AND jour = ?`)
    .bind(ev, ph.manche, jourDe(t)).all()).results || []).map(r => r.name_key)) : new Set();
  out.equipes = eqs.map(e => {
    const scores = {};
    for (const r of sc || []) if (r.equipe === e.n) scores[r.manche] = r.s || 0;
    const membres = (mbs || []).filter(m => m.equipe === e.n)
      .map(m => ({ key: m.name_key, name: m.name, fantomes: fantomes.get(m.name_key) || {}, chef: m.name_key === e.chef_key, a_couru: today.has(m.name_key) }));
    return { n: e.n, chef: e.chef_name, chef_key: e.chef_key, eliminee: e.eliminee, scores,
             // la Treve finie, les cartes gardent les points de la finale
             score: scores[ph.phase === 'fini' ? CALENDRIER.manches.length : ph.manche] || 0, effectif: membres.length, membres,
             pretendants: (prets || []).filter(p => p.equipe === e.n)
               .map(p => ({ key: p.name_key, name: p.name, quand: p.quand, echeance: echeance(p.quand), couru: p.ms != null })) };
  });
  if (nameKey) {
    const m = (mbs || []).find(x => x.name_key === nameKey);
    out.moi = m ? { equipe: m.equipe, fantomes: fantomes.get(nameKey) || {}, a_couru: today.has(nameKey) } : null;
    // Les fantomes deja affrontes aujourd'hui, par epreuve : un duel ne compte qu'une fois par paire, par jour
    // et par epreuve (noterCourse). Ils restent defiables par les autres et reviennent demain pour moi.
    if (m && ph.manche) {
      const { results: fa } = await db.prepare(`SELECT cible_key, epreuve FROM noel_eq_duels
        WHERE evenement = ? AND manche = ? AND jour = ? AND chasseur_key = ? AND epreuve NOT LIKE 'direct-%'`)
        .bind(ev, ph.manche, jourDe(t), nameKey).all();
      const affrontes = {};
      for (const r of fa || []) (affrontes[r.epreuve] ||= []).push(r.cible_key);
      out.moi.affrontes = affrontes;
    }
    if (m) {
      const s = await situationChef(db, ev, t, { ...m, name_key: nameKey }, eqs);
      out.moi.place_chef = { peut: s.peut, pretendants: s.n,
        mienne: s.mienne ? { quand: s.mienne.quand, echeance: echeance(s.mienne.quand), ms: s.mienne.ms } : null };
    }
  }
  // les derniers changements de chef (a part du fil : voir « la place du chef »)
  const { results: cour } = await db.prepare(
    `SELECT equipe, name, chef_name, ms, chef_ms, fin, etat FROM noel_eq_pretendants WHERE evenement = ? AND etat IN ('gagne', 'forfait') ORDER BY fin DESC LIMIT 10`
  ).bind(ev).all();
  out.couronnes = (cour || []).map(c => ({ equipe: c.equipe, a: c.name, b: c.chef_name, ms: c.ms, chef_ms: c.chef_ms, quand: c.fin, forfait: c.etat === 'forfait' }));
  const { results: et } = await db.prepare(`SELECT etape, donnees FROM noel_eq_etapes WHERE evenement = ? AND (etape LIKE 'elimination%' OR etape = 'vainqueur')`).bind(ev).all();
  out.eliminations = (et || []).filter(r => r.etape !== 'vainqueur').map(r => JSON.parse(r.donnees));
  const vq = (et || []).find(r => r.etape === 'vainqueur');
  out.vainqueur = vq ? JSON.parse(vq.donnees) : null;
  const { results: fil } = await db.prepare(
    `SELECT manche, equipe, points, genre, a_name, b_name, ms, quand, epreuve FROM noel_eq_points WHERE evenement = ? ORDER BY id DESC LIMIT ${FIL_N}`
  ).bind(ev).all();
  out.fil = (fil || []).map(f => ({ manche: f.manche, equipe: f.equipe, points: f.points, genre: f.genre, a: f.a_name, b: f.b_name, ms: f.ms, quand: f.quand, epreuve: f.epreuve }));
  return out;
}
