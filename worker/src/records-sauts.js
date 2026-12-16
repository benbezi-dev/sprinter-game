/* ---------------------------------------------------------------------------
   JUMPER — LES RECORDS DU MONDE, DES CONTINENTS, DES PAYS ET DES STADES
   ---------------------------------------------------------------------------
   « Ajoute les » (l'auteur, 16/12/2026) : l'onglet RECORDS de Sprinter
   (records-monde.js, PanneauRecords.tsx), pour les sauts.

   LA MEME LECTURE QUE SPRINTER, DANS L'AUTRE SENS. Le record du monde est le
   meilleur saut de tous les joueurs, celui d'un pays le meilleur de ceux dont
   le drapeau (`player_pays`) est le sien, celui d'un continent le meilleur
   des records nationaux de ce continent. Ils ne se stockent pas : ils se
   lisent dans `sauts_records`, ou vit deja le meilleur saut de chaque joueur
   (sauts.js). Mais au saut, LE PLUS LOIN GAGNE : MAX, `>` et DESC partout, la
   ou records-monde.js ecrit MIN, `<` et ASC — et refuse justement, par
   verifierSens, une epreuve qui se gagne au plus haut.

   LE RECORD DU STADE SE STOCKE, comme a Sprinter : `sauts_records` ne dit pas
   ou un saut a eu lieu. Une ligne par stade et par epreuve, ecrite a chaque
   saut valable (sauts.js, action `record`) et seulement pour s'ameliorer. Elle
   commence vide.

   Ces records naissent avec la regle des records du monde (sauts.js,
   sousLaRegle) : le jour ou elle s'ouvre, `sauts_records` est vide.
--------------------------------------------------------------------------- */

import { ensureChampTables, continentDe, nomZone } from './championnats.js';

/**
 * Les stades ou l'on saute (src/game/sauts-stades.js, cleDuStadeSaut) : le
 * theme du niveau construit a chaque etape. Une liste fermee, et non la forme
 * libre des stades de Sprinter : sans elle, n'importe quel nom ouvrirait sa
 * ligne dans l'onglet RECORDS.
 */
export const STADES_SAUTS = new Set(['day', 'riviera', 'champdemars', 'danube', 'mondiaux', 'cosmos']);
const stadeValide = s => typeof s === 'string' && STADES_SAUTS.has(s);

export async function ensureRecordsStadeSauts(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS sauts_records_stade (
    stade TEXT NOT NULL, epreuve TEXT NOT NULL, cm INTEGER NOT NULL,
    name_key TEXT NOT NULL, nom TEXT NOT NULL, pays TEXT, le INTEGER NOT NULL,
    PRIMARY KEY (stade, epreuve))`).run();
}

const noms = (code, echelon) => (code ? nomZone(code, echelon) : null);

/**
 * Tous les records d'une epreuve : le monde, chaque continent, chaque pays,
 * chaque stade. A egalite, le premier arrive (`at`), puis l'ordre des noms :
 * celui qui a saute le premier garde le record, comme dans la vraie vie.
 */
export async function tableauRecordsSauts(db, epreuve) {
  await ensureChampTables(db);
  await ensureRecordsStadeSauts(db);
  const monde = await db.prepare(
    `SELECT r.cm, r.name AS nom, g.pays FROM sauts_records r
       LEFT JOIN player_pays g ON g.name_key = r.name_key
      WHERE r.epreuve = ? ORDER BY r.cm DESC, r.at ASC, r.name_key ASC LIMIT 1`
  ).bind(epreuve).first();
  const { results } = await db.prepare(
    `WITH r AS (
       SELECT g.pays AS pays, s.cm AS cm, s.name AS nom,
              ROW_NUMBER() OVER (PARTITION BY g.pays ORDER BY s.cm DESC, s.at ASC, s.name_key ASC) AS n
         FROM sauts_records s JOIN player_pays g ON g.name_key = s.name_key
        WHERE s.epreuve = ? AND g.pays IS NOT NULL AND trim(g.pays) <> ''
     )
     SELECT pays, cm, nom FROM r WHERE n = 1 ORDER BY cm DESC, pays ASC`
  ).bind(epreuve).all();
  const nationaux = (results || []).map(r => ({
    pays: String(r.pays).toUpperCase(), continent: continentDe(r.pays), cm: r.cm, nom: r.nom,
    zone: noms(String(r.pays).toUpperCase(), 'national'),
  }));
  const parContinent = new Map();
  for (const n of nationaux) {
    if (!n.continent || parContinent.has(n.continent)) continue;   // deja trie : le premier est le meilleur
    parContinent.set(n.continent, { continent: n.continent, cm: n.cm, nom: n.nom, pays: n.pays, zone: noms(n.continent, 'continental') });
  }
  const stades = await db.prepare(
    `SELECT stade, cm, nom, pays, le FROM sauts_records_stade WHERE epreuve = ? ORDER BY cm DESC, stade ASC`
  ).bind(epreuve).all();
  return {
    epreuve,
    monde: monde && monde.cm ? { cm: monde.cm, nom: monde.nom, pays: monde.pays ? String(monde.pays).toUpperCase() : null } : null,
    continentaux: [...parContinent.values()],
    nationaux,
    stades: (stades.results || []).map(r => ({ stade: r.stade, cm: r.cm, nom: r.nom, pays: r.pays || null, le: r.le })),
  };
}

/**
 * Un saut valable vient d'etre fait sur un stade : devient-il son record ?
 * Une seule ecriture conditionnelle : l'UPSERT ne remplace la ligne que si le
 * saut va strictement plus loin. Rend vrai s'il l'a fait.
 */
export async function noterRecordStadeSaut(db, { stade, epreuve, nameKey, nom, cm }) {
  if (!stadeValide(stade) || !nameKey || !Number.isInteger(cm) || cm <= 0) return false;
  await ensureChampTables(db);
  await ensureRecordsStadeSauts(db);
  const g = await db.prepare(`SELECT pays FROM player_pays WHERE name_key = ?`).bind(nameKey).first();
  const res = await db.prepare(
    `INSERT INTO sauts_records_stade (stade, epreuve, cm, name_key, nom, pays, le)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(stade, epreuve) DO UPDATE SET
       cm = excluded.cm, name_key = excluded.name_key, nom = excluded.nom,
       pays = excluded.pays, le = excluded.le
     WHERE excluded.cm > sauts_records_stade.cm`
  ).bind(stade, epreuve, cm, nameKey, nom, g && g.pays ? String(g.pays).toUpperCase() : null, Date.now()).run();
  return Number(res && res.meta && res.meta.changes) > 0;
}
