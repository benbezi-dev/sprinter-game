// Les distances sont des centimètres entiers. Aucun chrono ni classement de piste ici.
import { tableauRecordsSauts, noterRecordStadeSaut } from './records-sauts.js';

export const MAX_CM = { longueur: 1100, triple: 2300, hauteur: 300 };

/* LA RÈGLE DES RECORDS DU MONDE (l'auteur, 16/12/2026 : « sur Jumper applique
   les mêmes règles que Sprinter en terme de records et l'impossibilité de
   passer au-dessus des records du monde ; on prend pour référence les records
   du monde homme ; efface les précédents records et repars sur une base
   propre »). Le jeu la porte derrière SAUTS_RECORDS_DU_MONDE (src/game/canal.ts).

   Sous elle, aucune marque au-dessus du record du monde masculin, et un record
   n'entre au classement que s'il dit avoir été sauté sous elle (`regle`) : une
   ancienne version de l'appli saute encore sans plafond, avec un saut parfait
   à 10,44 m en longueur, et ses marques ne valent pas celles d'aujourd'hui.
   Ouverte à tout le monde le 16/12/2026 (« ouvre direct au public ») :
   sauts_records et sauts_duels ont été vidés en production au même moment,
   pour repartir d'une base propre. */
export const RECORDS_DU_MONDE_CM = { longueur: 895, triple: 1829, hauteur: 245 };
export const REGLE_SAUTS = 'records-du-monde';
export const PLAFOND_SAUTS_PUBLIC = true;
/** La règle des records s'applique-t-elle à cette requête ? */
export const sousLaRegle = (test = false) => PLAFOND_SAUTS_PUBLIC || !!test;
/** LA HAUTEUR AU PUBLIC (23/12/2026), avec HAUTEUR_OUVERTE dans src/game/canal.ts. */
export const HAUTEUR_PUBLIQUE = true;
/** La marque la plus longue acceptée, en centimètres. */
export const maxCm = (ep, test = false) => (sousLaRegle(test) ? RECORDS_DU_MONDE_CM[ep] : MAX_CM[ep]);
/** Un envoi qui écrit une marque : sous la règle, il doit la porter. */
export const envoiAJour = (body, test = false) => !sousLaRegle(test) || (!!body && body.regle === REGLE_SAUTS);

async function tables(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS sauts_records (
      id INTEGER PRIMARY KEY, epreuve TEXT NOT NULL, name_key TEXT NOT NULL,
      name TEXT NOT NULL, cm INTEGER NOT NULL, at INTEGER NOT NULL, UNIQUE(epreuve, name_key))`),
    db.prepare(`CREATE INDEX IF NOT EXISTS sauts_top ON sauts_records(epreuve, cm DESC, at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS sauts_duels (
      id TEXT PRIMARY KEY, epreuve TEXT NOT NULL, name_key TEXT NOT NULL,
      rival INTEGER NOT NULL, cible INTEGER NOT NULL, at INTEGER NOT NULL, cm INTEGER)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS sauts_arene ON sauts_duels(epreuve, name_key, rival)`),
  ]);
}

function record(db, ep, key, name, cm, duelId = null) {
  // En duel, la marque doit correspondre au résultat accepté dans la même
  // transaction. Un deuxième envoi différent ne peut pas modifier le record.
  return db.prepare(`INSERT INTO sauts_records(epreuve, name_key, name, cm, at)
    SELECT ?, ?, ?, ?, ? WHERE ? IS NULL OR EXISTS (
      SELECT 1 FROM sauts_duels WHERE id = ? AND epreuve = ? AND name_key = ? AND cm = ?)
    ON CONFLICT(epreuve, name_key) DO UPDATE SET
    name = excluded.name, cm = excluded.cm, at = excluded.at WHERE excluded.cm > sauts_records.cm`)
    .bind(ep, key, name, cm, Date.now(), duelId, duelId, ep, key, cm);
}

const erreur = (status) => ({ status, corps: { error: 'saut invalide' } });
const ok = corps => ({ status: 200, corps });

export async function sauts(db, action, ep, name, body, test = false) {
  if (!Object.hasOwn(MAX_CM, ep) || (ep === 'hauteur' && !HAUTEUR_PUBLIQUE && !test)) return erreur(400);
  const key = name.trim().toLowerCase();
  // Un GET habituel reste en lecture seule, y compris sur une réplique D1.
  try {
    return await traiter(db, action, ep, name, key, body, test);
  } catch (err) {
    if (!/no such table: (?:main\.)?sauts_(records|duels)/i.test(String(err))) throw err;
    await tables(db);
    return traiter(db, action, ep, name, key, body, test);
  }
}

async function traiter(db, action, ep, name, key, body, test = false) {
  const valide = cm => Number.isInteger(cm) && cm > 0 && cm <= maxCm(ep, test);
  // Les records du monde, des continents, des pays et des stades (records-sauts.js) :
  // l'onglet RECORDS, avec la règle des records seulement.
  if (action === 'records') {
    if (!sousLaRegle(test)) return erreur(404);
    return ok(await tableauRecordsSauts(db, ep));
  }
  // Une marque écrite sans la règle, quand elle s'applique : refusée (voir sousLaRegle).
  if ((action === 'record' || action === 'defier' || action === 'resultat') && !envoiAJour(body, test)) return erreur(426);
  if (action === 'top' || action === 'arene') {
    // Une victoire par adversaire distinct. Rejouer le même duel ne gonfle pas le classement.
    const arene = action === 'arene';
    const ordre = arene ? 'victoires DESC, cm DESC' : 'cm DESC';
    const { results } = await db.prepare(`WITH scores AS (
      SELECT r.id, r.name, r.cm, r.at, r.name_key = ? AS moi,
        ${arene ? `(SELECT COUNT(DISTINCT d.rival) FROM sauts_duels d
          WHERE d.epreuve = r.epreuve AND d.name_key = r.name_key AND d.cm > d.cible)` : '0'} AS victoires
      FROM sauts_records r WHERE r.epreuve = ?
    ), rangs AS (
      SELECT *, RANK() OVER (ORDER BY ${ordre}) AS place,
        ROW_NUMBER() OVER (ORDER BY ${ordre}, at, id) AS numero FROM scores
    ) SELECT id, name, cm, moi, victoires, place FROM rangs
      WHERE numero <= 500 OR moi ORDER BY numero`).bind(key, ep).all();
    return ok({ lignes: results.slice(0, 500), moi: results.find(l => l.moi) || null });
  }
  if (action === 'record') {
    if (!valide(body.cm) || (ep !== 'hauteur' &&
        (!Number.isFinite(body.vent) || body.vent < -2.1 || body.vent > 2))) return erreur(400);
    await record(db, ep, key, name, body.cm).run();
    // Le record du stade : chaque saut valable sur un stade nommé peut le prendre.
    const stade = sousLaRegle(test) && typeof body.stade === 'string'
      && await noterRecordStadeSaut(db, { stade: body.stade, epreuve: ep, nameKey: key, nom: name, cm: body.cm });
    return ok({ ok: true, ...(stade ? { record_stade: true } : {}) });
  }
  if (action === 'defier') {
    if (!Number.isInteger(body.rival) || !valide(body.cible)) return erreur(400);
    // Figer la marque vue par le joueur, même si le rival améliore son record ensuite.
    const id = crypto.randomUUID();
    const res = await db.prepare(`INSERT INTO sauts_duels(id, epreuve, name_key, rival, cible, at)
      SELECT ?, epreuve, ?, id, cm, ? FROM sauts_records
      WHERE epreuve = ? AND id = ? AND name_key <> ? AND cm = ?`)
      .bind(id, key, Date.now(), ep, body.rival, key, body.cible).run();
    return res.meta.changes ? ok({ id }) : erreur(409);
  }
  if (action === 'resultat') {
    if (typeof body.id !== 'string' || !Array.isArray(body.essais) || body.essais.length !== 3 ||
        !body.essais.every(cm => cm === 0 || valide(cm))) return erreur(400);
    const duel = await db.prepare(`SELECT cible FROM sauts_duels
      WHERE id = ? AND epreuve = ? AND name_key = ?`).bind(body.id, ep, key).first();
    if (!duel) return erreur(404);
    const cm = Math.max(...body.essais);
    if (ep === 'hauteur' && cm && cm !== Math.min(duel.cible + 1, maxCm(ep, test))) return erreur(400);
    // Requête rejouable après une coupure, sans pouvoir changer le résultat.
    const ops = [db.prepare(`UPDATE sauts_duels SET cm = ?
      WHERE id = ? AND epreuve = ? AND name_key = ? AND (cm IS NULL OR cm = ?)`)
      .bind(cm, body.id, ep, key, cm)];
    if (cm) ops.push(record(db, ep, key, name, cm, body.id));
    const [res] = await db.batch(ops);
    if (!res.meta.changes) return erreur(409);
    return ok({ cm, cible: duel.cible });
  }
  return erreur(404);
}
