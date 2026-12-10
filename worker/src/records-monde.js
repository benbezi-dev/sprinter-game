/* ---------------------------------------------------------------------------
   LES RECORDS, COMME DANS LA VRAIE VIE — du pays, du continent, du monde, et
   celui de chaque stade (demande de l'auteur, 9/12/2026).
   ---------------------------------------------------------------------------
   « Selon ton drapeau tu peux faire le record de ton pays, de ton continent et
   du monde. Sur chaque stade doit etre indique le meilleur chrono effectue
   dessus et le nom du joueur. »

   LES TROIS PREMIERS NE SE STOCKENT PAS : ILS SE LISENT. Le meilleur chrono de
   chaque joueur vit deja dans `scores` (records.js le tient a jour a chaque
   course), et son drapeau dans `player_pays`. Le record de France est le
   meilleur de ceux dont le drapeau est FR ; le record d'Europe, le meilleur de
   ceux dont le continent est EU ; le record du monde, le meilleur de tous. Une
   table de plus aurait ete une copie de ces deux-la — et une copie diverge :
   un joueur qui change de nationalite emporterait son record ailleurs dans
   l'une et pas dans l'autre.

   Consequence assumee, et c'est la vraie vie aussi : le record suit le
   drapeau DU JOUEUR, tel qu'il est aujourd'hui. Un joueur sans drapeau peut
   battre le record du monde ; il ne detient aucun record national.

   LE RECORD DU STADE, LUI, SE STOCKE. Aucune table ne savait ou une course
   s'etait courue — `races` n'a pas de colonne de lieu, et il est plafonne a
   300 courses par appareil : un record du stade relu dans l'historique
   disparaitrait avec les vieilles courses de son auteur. D'ou
   `records_stade`, une ligne par stade et par epreuve, qui ne s'ecrit que
   pour s'ameliorer. Il commence vide au deploiement : les courses d'avant ne
   disent pas ou elles ont eu lieu.

   UN STADE, C'EST LE DECOR DE LA COURSE : la cle du theme du jeu (`day`,
   `amsalem`, `cyber`, `salle`...), la meme que la course 3D passe a
   `construireLeStade`. Le jeu la nomme ; le serveur ne garde que la cle.

   PERSONNE D'ANONYME. Ni record national, ni record du stade pour une course
   sans nom ou au nom refuse : « Anonyme » n'est pas quelqu'un (records.js,
   `estAnonyme`), et trois cents appareils fondus en un seul detenteur
   seraient un record que personne n'a couru.

   Toutes les epreuves se courent au plus bas (epreuves.js) : les MIN()
   ci-dessous le supposent, et le module refuse une epreuve qui se gagnerait
   au plus haut plutot que de couronner le plus mauvais.
--------------------------------------------------------------------------- */

import { directionDe, PLUS_BAS } from './epreuves.js';
import { plancherMs } from './plancher.js';
import { ensureChampTables, continentDe, nomZone } from './championnats.js';
import { estAnonyme } from './records.js';

/** Une cle de stade : celle d'un theme du jeu. Courte, sans espace. */
export function stadeValide(s) {
  return typeof s === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]{0,31}$/.test(s);
}

const pretes = new WeakSet();
export async function ensureRecordsStade(db) {
  if (pretes.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS records_stade (
    stade TEXT NOT NULL,
    race_key TEXT NOT NULL,
    ms INTEGER NOT NULL,
    name_key TEXT NOT NULL,
    nom TEXT NOT NULL,
    -- le drapeau au moment du record : celui qu'on peint sur le panneau
    pays TEXT,
    le INTEGER NOT NULL,
    PRIMARY KEY (stade, race_key)
  )`).run();
  pretes.add(db);
}

/**
 * Le meilleur chrono de chaque JOUEUR (par nom, comme le classement), avec le
 * nom tel qu'il l'a ecrit sur la ligne de ce chrono.
 *
 * `s.name` a cote de MIN() : SQLite rend la colonne de la ligne qui porte le
 * minimum — c'est documente, et D1 est SQLite.
 *
 * Le plancher (plancher.js) est relu ici aussi : un record ne doit jamais
 * reposer sur un temps que le moteur ne peut pas produire, meme si une ligne
 * ancienne en portait un.
 */
function meilleursSql() {
  return `SELECT lower(trim(s.name)) AS cle, MIN(s.best_split_ms) AS ms, s.name AS nom
            FROM scores s
           WHERE s.race_key = ? AND s.best_split_ms >= ?
             AND trim(s.name) <> '' AND lower(trim(s.name)) <> 'anonyme'
           GROUP BY lower(trim(s.name))`;
}

function verifierSens(epreuve) {
  if (directionDe(epreuve) !== PLUS_BAS) throw new Error('epreuve au plus haut : records non geres');
}

/** Le nom d'une zone pour le titre : « Record DE FRANCE », « Record D'EUROPE ». */
const noms = (code, echelon) => code ? nomZone(code, echelon) : null;

const detenteur = (r) => r && r.ms ? { ms: r.ms, nom: r.nom, pays: r.pays || null } : null;

/**
 * Tous les records d'une epreuve : le monde, chaque continent, chaque pays.
 *
 * Une requete pour le monde, une pour les pays (ROW_NUMBER par drapeau) ; les
 * continents se deduisent des pays — le record d'Europe est le meilleur des
 * records nationaux europeens, rien de plus a demander a la base.
 *
 * A egalite de chrono, le premier nom dans l'ordre alphabetique : un ordre
 * stable vaut mieux qu'un detenteur qui change d'un appel a l'autre.
 */
export async function recordsDeLEpreuve(db, epreuve) {
  verifierSens(epreuve);
  await ensureChampTables(db);
  const plancher = plancherMs(epreuve);
  const monde = await db.prepare(
    `WITH b AS (${meilleursSql()})
     SELECT b.ms, b.nom, g.pays FROM b LEFT JOIN player_pays g ON g.name_key = b.cle
      ORDER BY b.ms ASC, b.cle ASC LIMIT 1`
  ).bind(epreuve, plancher).first();

  const { results } = await db.prepare(
    `WITH b AS (${meilleursSql()}),
     r AS (
       SELECT g.pays AS pays, b.ms AS ms, b.nom AS nom,
              ROW_NUMBER() OVER (PARTITION BY g.pays ORDER BY b.ms ASC, b.cle ASC) AS n
         FROM b JOIN player_pays g ON g.name_key = b.cle
        WHERE g.pays IS NOT NULL AND trim(g.pays) <> ''
     )
     SELECT pays, ms, nom FROM r WHERE n = 1 ORDER BY ms ASC, pays ASC`
  ).bind(epreuve, plancher).all();

  const nationaux = (results || []).map(r => ({
    pays: String(r.pays).toUpperCase(), continent: continentDe(r.pays), ms: r.ms, nom: r.nom,
    zone: noms(String(r.pays).toUpperCase(), 'national'),
  }));
  const parContinent = new Map();
  for (const n of nationaux) {
    if (!n.continent || parContinent.has(n.continent)) continue;   // deja trie : le premier est le meilleur
    parContinent.set(n.continent, { continent: n.continent, ms: n.ms, nom: n.nom, pays: n.pays, zone: noms(n.continent, 'continental') });
  }
  return {
    epreuve,
    monde: detenteur(monde),
    continentaux: [...parContinent.values()],
    nationaux,
  };
}

/** Le pays d'un joueur, ou null. */
export async function paysDuJoueur(db, nameKey) {
  if (!nameKey) return null;
  await ensureChampTables(db);
  const r = await db.prepare(`SELECT pays FROM player_pays WHERE name_key = ?`).bind(nameKey).first();
  return r && r.pays ? String(r.pays).toUpperCase() : null;
}

/**
 * Les records qui concernent UN joueur : le monde, son continent, son pays.
 * Sans drapeau, seul le monde a un sens.
 */
export async function recordsDuJoueur(db, epreuve, nameKey) {
  const tout = await recordsDeLEpreuve(db, epreuve);
  const pays = await paysDuJoueur(db, nameKey);
  const continent = continentDe(pays);
  const nat = pays && tout.nationaux.find(n => n.pays === pays);
  const cont = continent && tout.continentaux.find(c => c.continent === continent);
  return {
    epreuve,
    moi: { pays, continent },
    monde: tout.monde,
    continent: continent ? { code: continent, zone: noms(continent, 'continental'), ...(cont ? { ms: cont.ms, nom: cont.nom, pays: cont.pays } : {}) } : null,
    pays: pays ? { code: pays, zone: noms(pays, 'national'), ...(nat ? { ms: nat.ms, nom: nat.nom, pays: nat.pays } : {}) } : null,
  };
}

/**
 * Une course vient de devenir le record personnel d'un joueur : est-elle
 * aussi un record de son pays, de son continent, du monde ?
 *
 * On compare aux AUTRES. Le record personnel vient d'etre ecrit dans `scores`
 * (noterRecord), il est donc deja dans la base : se comparer a tout le monde
 * reviendrait a se battre soi-meme. Et une egalite n'est pas un record — il
 * faut faire mieux que le detenteur, pas aussi bien.
 *
 * Il faut AUSSI que ce chrono soit le meilleur du joueur tous appareils
 * confondus : un record personnel s'ecrit par ligne (appareil + nom), et un
 * joueur qui detient deja le record du monde depuis sa tablette ne le bat pas
 * une seconde fois en courant moins vite sur son telephone.
 *
 * @returns {Promise<{titres: string[], pays: string|null, continent: string|null}>}
 *   `titres` parmi 'monde', 'continent', 'pays', du plus grand au plus petit.
 */
export async function titresDeLaCourse(db, { epreuve, nameKey, ms }) {
  verifierSens(epreuve);
  const vide = { titres: [], pays: null, continent: null };
  if (!nameKey || estAnonyme(nameKey) || !Number.isFinite(ms) || ms <= 0) return vide;
  await ensureChampTables(db);
  const pays = await paysDuJoueur(db, nameKey);
  const continent = continentDe(pays);
  const r = await db.prepare(
    `WITH b AS (${meilleursSql()})
     SELECT MIN(CASE WHEN b.cle = ? THEN b.ms END) AS moi,
            MIN(CASE WHEN b.cle <> ? THEN b.ms END) AS monde,
            MIN(CASE WHEN b.cle <> ? AND g.continent = ? THEN b.ms END) AS continent,
            MIN(CASE WHEN b.cle <> ? AND upper(g.pays) = ? THEN b.ms END) AS pays
       FROM b LEFT JOIN player_pays g ON g.name_key = b.cle`
  ).bind(epreuve, plancherMs(epreuve), nameKey, nameKey, nameKey, continent || '', nameKey, pays || '').first();
  if (!r || r.moi == null || ms > r.moi) return { ...vide, pays, continent };
  const bat = (autre) => autre == null || ms < autre;
  const titres = [];
  if (bat(r.monde)) titres.push('monde');
  if (continent && bat(r.continent)) titres.push('continent');
  if (pays && bat(r.pays)) titres.push('pays');
  return { titres, pays, continent, zones: { pays: noms(pays, 'national'), continent: noms(continent, 'continental') } };
}

/**
 * Une course nommee vient de finir sur un stade : devient-elle son record ?
 *
 * Une seule ecriture, conditionnelle : l'UPSERT ne remplace la ligne que si
 * le nouveau chrono est strictement meilleur. Deux arrivees simultanees ne
 * peuvent donc pas s'ecraser dans le mauvais sens — la base tranche, pas
 * l'ordre dans lequel les deux requetes ont lu.
 *
 * @returns {Promise<{record: boolean, ancien: {ms, nom, pays}|null}>}
 */
export async function noterRecordStade(db, { stade, epreuve, nameKey, nom, pays, ms }) {
  verifierSens(epreuve);
  if (!stadeValide(stade) || !nameKey || estAnonyme(nom) || !Number.isFinite(ms) || ms <= 0) {
    return { record: false, ancien: null };
  }
  await ensureRecordsStade(db);
  const avant = await db.prepare(
    `SELECT ms, nom, pays FROM records_stade WHERE stade = ? AND race_key = ?`
  ).bind(stade, epreuve).first();
  const res = await db.prepare(
    `INSERT INTO records_stade (stade, race_key, ms, name_key, nom, pays, le)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(stade, race_key) DO UPDATE SET
       ms = excluded.ms, name_key = excluded.name_key, nom = excluded.nom,
       pays = excluded.pays, le = excluded.le
     WHERE excluded.ms < records_stade.ms`
  ).bind(stade, epreuve, Math.round(ms), nameKey, nom, pays || null, Date.now()).run();
  const record = Number(res && res.meta && res.meta.changes) > 0;
  return { record, ancien: detenteur(avant) };
}

/** Le record d'un stade sur une epreuve, ou null. */
export async function recordDuStade(db, stade, epreuve) {
  if (!stadeValide(stade)) return null;
  await ensureRecordsStade(db);
  const r = await db.prepare(
    `SELECT ms, nom, pays, le FROM records_stade WHERE stade = ? AND race_key = ?`
  ).bind(stade, epreuve).first();
  return r ? { stade, ms: r.ms, nom: r.nom, pays: r.pays || null, le: r.le } : null;
}

/** Les records de tous les stades sur une epreuve, du plus rapide au plus lent. */
export async function recordsDesStades(db, epreuve) {
  await ensureRecordsStade(db);
  const { results } = await db.prepare(
    `SELECT stade, ms, nom, pays, le FROM records_stade WHERE race_key = ? ORDER BY ms ASC, stade ASC`
  ).bind(epreuve).all();
  return (results || []).map(r => ({ stade: r.stade, ms: r.ms, nom: r.nom, pays: r.pays || null, le: r.le }));
}
