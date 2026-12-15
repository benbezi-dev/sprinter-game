// Les distances sont des centimètres entiers. Aucun chrono ni classement de piste ici.
export const MAX_CM = { longueur: 1100, triple: 2300, hauteur: 300 };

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
  if (!Object.hasOwn(MAX_CM, ep) || (ep === 'hauteur' && !test)) return erreur(400);
  const key = name.trim().toLowerCase();
  // Un GET habituel reste en lecture seule, y compris sur une réplique D1.
  try {
    return await traiter(db, action, ep, name, key, body);
  } catch (err) {
    if (!/no such table: (?:main\.)?sauts_(records|duels)/i.test(String(err))) throw err;
    await tables(db);
    return traiter(db, action, ep, name, key, body);
  }
}

async function traiter(db, action, ep, name, key, body) {
  const valide = cm => Number.isInteger(cm) && cm > 0 && cm <= MAX_CM[ep];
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
    return ok({ ok: true });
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
    if (ep === 'hauteur' && cm && cm !== duel.cible + 1) return erreur(400);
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
