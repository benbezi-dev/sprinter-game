// LE CLASSEMENT DES VRAIS JOUEURS DE LA CARRIERE D'ATHLETE (docs/carriere-athlete.md, tranche 5, point 6).
//
// L'auteur, 29/11 : « le rang de l'athlete doit etre base sur tous les joueurs qui participent au mode
// carriere ». Le jeu garde la carriere sur le telephone ; ici, on ne garde que le MEILLEUR CHRONO de
// chaque joueur par epreuve, avec ce qui le range : sa categorie, son sexe, son departement et sa region.
// Le jeu complete avec des athletes inventes tant qu'il y a peu de monde (src/game/athlete/telephone.ts).
//
// CE QUI ENTRE, ET CE QUI N'ENTRE PAS.
//   1. Un nom RESERVE, envoye d'un appareil qui lui est relie (la meme preuve que le profil) : un nom
//      libre pourrait etre ecrit par n'importe qui.
//   2. LA TRACE DE LA COURSE, jugee comme celle d'un record du jeu (preuve.js, verifierTrace) : elle
//      avance sans reculer, ne depasse pas la physique, et passe la ligne au chrono annonce. Sans trace
//      qui tienne, rien n'entre — ici on refuse, au lieu de signaler apres coup : ce classement n'a
//      d'autre raison d'etre que d'etre juste.
//   3. Le plancher de l'epreuve (plancher.js) : plus vite que le moteur ne sait courir, c'est non.
// La categorie, le sexe et le departement sont declares par le jeu, comme le departement l'est a la
// creation : mentir ne fait que se ranger ailleurs.
//
// Un chrono de carriere ne va JAMAIS au classement du jeu (`scores`) : il vit dans sa propre table.

import { verifierTrace } from './preuve.js';
import { sousLePlancher } from './plancher.js';

export const EPREUVES_ATHLETE = ['100', '200', '400'];
export const CATEGORIES_ATHLETE = ['Benjamin', 'Minime', 'Cadet', 'Junior', 'Espoir', 'Senior', 'Master'];
export const REGIONS_ATHLETE = ['ARA', 'BFC', 'BRE', 'CVL', 'COR', 'GES', 'HDF', 'IDF', 'NOR', 'NAQ', 'OCC', 'PDL', 'PAC',
  'GUA', 'MTQ', 'GUY', 'REU', 'MAY'];
const DEPARTEMENT = /^(0[1-9]|[1-8]\d|9[0-5]|2A|2B|97[1-46])$/;
/** Le bilan d'une saison : douze mois. Plus vieux, un record ne range plus personne. */
export const FENETRE_MS = 365 * 24 * 3600 * 1000;
/** Le plus grand classement que le jeu montre (la France). */
export const MAX_LIGNES = 600;

const pret = new WeakSet();
export async function ensureAthletes(db) {
  if (pret.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS athletes_records (
    name_key TEXT NOT NULL,
    nom TEXT NOT NULL,
    epreuve TEXT NOT NULL,
    categorie TEXT NOT NULL,
    sexe TEXT NOT NULL,
    departement TEXT NOT NULL,
    region TEXT NOT NULL,
    chrono_ms INTEGER NOT NULL,
    couru_at INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    PRIMARY KEY (name_key, epreuve)
  )`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_athletes_rang ON athletes_records(epreuve, categorie, sexe, chrono_ms)`).run();
  pret.add(db);
}

/** Ce que dit la requete, verifie : rend la raison du refus, ou null. */
export function refusDuRecord(b) {
  if (!b || typeof b !== 'object') return 'corps invalide';
  if (!EPREUVES_ATHLETE.includes(b.epreuve)) return 'epreuve invalide';
  if (!CATEGORIES_ATHLETE.includes(b.categorie)) return 'categorie invalide';
  if (b.sexe !== 'f' && b.sexe !== 'm') return 'sexe invalide';
  if (!DEPARTEMENT.test(String(b.departement || ''))) return 'departement invalide';
  if (!REGIONS_ATHLETE.includes(b.region)) return 'region invalide';
  const t = Math.round(Number(b.chrono_ms));
  if (!Number.isFinite(t) || t < 5000 || t > 120000) return 'chrono invalide';
  if (sousLePlancher(b.epreuve, t)) return 'chrono impossible';
  const griefs = verifierTrace(b.trace, t, b.epreuve);
  if (griefs.length) return `trace refusee : ${griefs.join(', ')}`;
  return null;
}

/**
 * Garder le record : le meilleur des douze derniers mois. Un record plus vieux que la fenetre, ou couru
 * dans une autre categorie (on a vieilli), est remplace meme par moins bien ; le departement suit toujours
 * le dernier declare.
 * shortcut: on ne garde qu'un chrono par epreuve, pas l'historique — quand le meilleur sort de la
 * fenetre, le joueur disparait jusqu'a sa prochaine course ; garder l'historique si cela gene.
 */
export async function noterRecordAthlete(db, { nameKey, nom, deviceId, epreuve, categorie, sexe, departement, region, chronoMs, now = Date.now() }) {
  await ensureAthletes(db);
  const t = Math.round(chronoMs);
  const avant = await db.prepare(
    `SELECT chrono_ms, couru_at, categorie FROM athletes_records WHERE name_key = ? AND epreuve = ?`
  ).bind(nameKey, epreuve).first();
  const remplace = !avant || t < avant.chrono_ms || avant.couru_at < now - FENETRE_MS || avant.categorie !== categorie;
  if (remplace) {
    await db.prepare(
      `INSERT INTO athletes_records (name_key, nom, epreuve, categorie, sexe, departement, region, chrono_ms, couru_at, device_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(name_key, epreuve) DO UPDATE SET nom = excluded.nom, categorie = excluded.categorie,
         sexe = excluded.sexe, departement = excluded.departement, region = excluded.region,
         chrono_ms = excluded.chrono_ms, couru_at = excluded.couru_at, device_id = excluded.device_id`
    ).bind(nameKey, nom, epreuve, categorie, sexe, departement, region, t, now, deviceId).run();
  } else {
    // pas mieux : seuls le nom affiche et le departement declare suivent
    await db.prepare(`UPDATE athletes_records SET nom = ?, departement = ?, region = ?, sexe = ? WHERE name_key = ? AND epreuve = ?`)
      .bind(nom, departement, region, sexe, nameKey, epreuve).run();
  }
  const r = await db.prepare(`SELECT chrono_ms FROM athletes_records WHERE name_key = ? AND epreuve = ?`).bind(nameKey, epreuve).first();
  return { ok: true, nouveau: remplace, chrono_ms: r.chrono_ms };
}

/**
 * Les joueurs d'une epreuve, d'une categorie et d'un sexe, a une echelle : le departement `code`, sa region
 * `region`, ou la France. Du plus rapide au plus lent, 600 au plus. Chaque ligne dit ou le joueur court,
 * pour que le jeu sache quels athletes inventes il remplace.
 */
export async function classementAthletes(db, { epreuve, categorie, sexe, echelle, code, region, now = Date.now() }) {
  await ensureAthletes(db);
  const filtre = echelle === 'dep' ? ' AND departement = ?' : echelle === 'region' ? ' AND region = ?' : '';
  const args = [epreuve, categorie, sexe, now - FENETRE_MS, ...(echelle === 'dep' ? [code] : echelle === 'region' ? [region] : [])];
  const { results } = await db.prepare(
    `SELECT nom, chrono_ms, departement, region FROM athletes_records
      WHERE epreuve = ? AND categorie = ? AND sexe = ? AND couru_at >= ?${filtre}
      ORDER BY chrono_ms ASC, couru_at ASC LIMIT ${MAX_LIGNES}`
  ).bind(...args).all();
  return results;
}
