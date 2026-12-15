// Un code par défi. Le créateur conserve uniquement la trace de son meilleur
// saut. Chaque adversaire a une seule feuille, du même format que le créateur.
import { MAX_CM } from './sauts.js';

const erreur = status => ({ status, corps: { error: 'défi invalide' } });
const compatible = ep => ep === 'longueur' || ep === 'triple';

export async function fantomeSauts(db, name, body, makeCode) {
  try {
    return await traiter(db, name, body, makeCode);
  } catch (e) {
    if (!/no such table: (?:main\.)?sauts_fantomes/i.test(String(e))) throw e;
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS sauts_fantomes (
        code TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL,
        epreuve TEXT NOT NULL, essais TEXT NOT NULL, cm INTEGER NOT NULL,
        trace TEXT, requete TEXT UNIQUE, at INTEGER NOT NULL, PRIMARY KEY(code, name_key))`),
      db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS sauts_createur ON sauts_fantomes(code)
        WHERE trace IS NOT NULL`),
    ]);
    return traiter(db, name, body, makeCode);
  }
}

// Une image est composée de 21 entiers : temps, position et pose du sauteur.
// Bornes communes avec fantome-saut.js, sans données arbitraires à rejouer.
function traceValide(trace) {
  return Array.isArray(trace) && trace.length >= 2 && trace.length <= 600 &&
    trace.every((f, i) => Array.isArray(f) && f.length === 21 &&
      f.every((v, k) => Number.isInteger(v) && Math.abs(v) <= (k === 3 ? 250000 : k < 2 ? 75000 : 16000)) &&
      f[0] >= 0 && (i ? f[0] > trace[i - 1][0] : f[0] <= 100) &&
      f[1] >= 0 && f[6] >= 0 && f[6] <= 1000);
}
const marquesValides = (ep, essais) => compatible(ep) && Array.isArray(essais) &&
  [1, 3].includes(essais.length) && essais.every(cm => Number.isInteger(cm) && cm >= 0 && cm <= MAX_CM[ep]);

async function traiter(db, name, body, makeCode) {
  const { operation, epreuve, essais, trace, requete } = body;
  let { code } = body;
  const cle = name.trim().toLowerCase();
  if (operation === 'creer') {
    code = null;
    if (!marquesValides(epreuve, essais) || !Math.max(...essais) || !traceValide(trace) ||
        typeof requete !== 'string' || !/^[a-f0-9-]{36}$/.test(requete)) return erreur(400);
    // Même après une coupure, rejouer la requête rend le même code.
    for (let i = 0; i < 3; i++) {
      const nouveau = makeCode();
      const res = await db.prepare(`INSERT OR IGNORE INTO sauts_fantomes
        (code, name_key, name, epreuve, essais, cm, trace, requete, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(nouveau, cle, name, epreuve, JSON.stringify(essais), Math.max(...essais),
          JSON.stringify(trace), requete, Date.now()).run();
      if (res.meta.changes) { code = nouveau; break; }
      const deja = await db.prepare('SELECT code FROM sauts_fantomes WHERE requete = ? AND name_key = ?')
        .bind(requete, cle).first();
      if (deja) { code = deja.code; break; }
    }
    if (!code) return erreur(409);
  } else if (operation !== 'lire' && operation !== 'repondre') return erreur(400);
  if (typeof code !== 'string' || !/^[A-Z0-9]{6}$/.test(code)) return erreur(400);
  const h = await db.prepare(`SELECT name_key, name, epreuve, essais, cm, trace FROM sauts_fantomes
    WHERE code = ? AND trace IS NOT NULL`).bind(code).first();
  if (!h) return erreur(404);
  const createur = h.name_key === cle;
  const marques = JSON.parse(h.essais);
  const format = marques.length;
  if (operation === 'repondre') {
    if (createur || epreuve !== h.epreuve || !marquesValides(epreuve, essais) || essais.length !== format)
      return erreur(400);
    const notes = JSON.stringify(essais);
    const res = await db.prepare(`INSERT INTO sauts_fantomes(code, name_key, name, epreuve, essais, cm, at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(code, name_key) DO UPDATE SET essais = excluded.essais
      WHERE sauts_fantomes.essais = excluded.essais AND sauts_fantomes.trace IS NULL`)
      .bind(code, cle, name, h.epreuve, notes, Math.max(...essais), Date.now()).run();
    if (!res.meta.changes) return erreur(409);
  }
  const { results } = await db.prepare(`SELECT name, cm, essais, name_key = ? AS moi FROM sauts_fantomes
    WHERE code = ? AND trace IS NULL AND (name_key = ? OR ?) ORDER BY cm DESC, at LIMIT 100`)
    .bind(cle, code, cle, +createur).all();
  return { status: 200, corps: { code, createur, nom: h.name, epreuve: h.epreuve, format, cible: h.cm,
    marques, resultats: results.map(r => ({ ...r, essais: JSON.parse(r.essais) })),
    trace: !createur && !results.length ? JSON.parse(h.trace) : null } };
}
