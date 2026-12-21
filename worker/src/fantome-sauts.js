// Un code par défi. Le créateur conserve uniquement la trace de son meilleur
// saut. Chaque adversaire a une seule feuille, du même format que le créateur.
// Depuis le 21/12/2026, la trace de CHAQUE essai est gardée à côté, dans
// sauts_fantomes_traces : le duel se joue comme un concours, l'adversaire
// saute son premier essai, on répond, puis le deuxième… Un défi plus ancien,
// ou créé par une version plus ancienne, n'a que la trace du meilleur saut.
// Depuis le 22/12/2026, celui qui relève envoie aussi ses sauts (`traces`), et
// l'opération `revanche` les rend au créateur battu : il ressaute contre
// l'adversaire qui l'a battu, comme la revanche d'une course de Sprinter.
// Le créateur peut viser des adversaires (15/12/2026, comme le défi de
// Sprinter) : ils le retrouvent dans leurs défis reçus (`recus`), et index.js
// les prévient sur leurs appareils.
import { maxCm, envoiAJour } from './sauts.js';

const erreur = status => ({ status, corps: { error: 'défi invalide' } });
const compatible = ep => ep === 'longueur' || ep === 'triple';

export async function fantomeSauts(db, name, body, makeCode) {
  try {
    return await traiter(db, name, body, makeCode);
  } catch (e) {
    if (!/no such table: (?:main\.)?sauts_fantomes(?:_cibles|_traces|_reponses)?\b/i.test(String(e))) throw e;
    await db.batch([
      db.prepare(`CREATE TABLE IF NOT EXISTS sauts_fantomes (
        code TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL,
        epreuve TEXT NOT NULL, essais TEXT NOT NULL, cm INTEGER NOT NULL,
        trace TEXT, requete TEXT UNIQUE, at INTEGER NOT NULL, PRIMARY KEY(code, name_key))`),
      db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS sauts_createur ON sauts_fantomes(code)
        WHERE trace IS NOT NULL`),
      db.prepare(`CREATE TABLE IF NOT EXISTS sauts_fantomes_cibles (
        code TEXT NOT NULL, name_key TEXT NOT NULL, name TEXT NOT NULL, at INTEGER NOT NULL,
        PRIMARY KEY(code, name_key))`),
      db.prepare(`CREATE INDEX IF NOT EXISTS sauts_cibles_nom ON sauts_fantomes_cibles(name_key, at)`),
      db.prepare(`CREATE TABLE IF NOT EXISTS sauts_fantomes_traces (
        code TEXT NOT NULL, rang INTEGER NOT NULL, trace TEXT NOT NULL, PRIMARY KEY(code, rang))`),
      db.prepare(`CREATE TABLE IF NOT EXISTS sauts_fantomes_reponses (
        code TEXT NOT NULL, name_key TEXT NOT NULL, rang INTEGER NOT NULL, trace TEXT NOT NULL,
        PRIMARY KEY(code, name_key, rang))`),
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
/** Une trace par essai, dans l'ordre ; null pour un essai jamais élancé. Facultatif. */
const tracesValides = (traces, essais) => traces == null || (Array.isArray(traces) &&
  traces.length === essais.length && traces.every((t, i) => (t === null && essais[i] === 0) || traceValide(t)));
/** Cinquante adversaires au plus, le plafond du défi de Sprinter ; jamais soi-même. */
export const MAX_CIBLES = 50;
function ciblesValides(cibles, cle) {
  if (!Array.isArray(cibles)) return [];
  const vus = new Map();
  for (const n of cibles) {
    if (typeof n !== 'string') continue;
    const nom = n.trim();
    const k = nom.toLowerCase();
    if (!nom || nom.length > 24 || k === cle || k === 'anonyme' || vus.has(k)) continue;
    vus.set(k, nom);
  }
  return [...vus].slice(0, MAX_CIBLES);
}
const JOURS_RECUS = 30;

const marquesValides = (ep, essais) => compatible(ep) && Array.isArray(essais) &&
  [1, 3].includes(essais.length) && essais.every(cm => Number.isInteger(cm) && cm >= 0 && cm <= maxCm(ep));

/** Les sauts à rejouer, essai par essai ; null si le défi n'en a gardé aucun. */
async function tracesDe(db, code, format, releveur = null) {
  const { results } = await (releveur === null
    ? db.prepare('SELECT rang, trace FROM sauts_fantomes_traces WHERE code = ?').bind(code)
    : db.prepare('SELECT rang, trace FROM sauts_fantomes_reponses WHERE code = ? AND name_key = ?').bind(code, releveur)).all();
  if (!results.length) return null;
  const traces = Array(format).fill(null);
  for (const l of results) if (l.rang < format) traces[l.rang] = JSON.parse(l.trace);
  return traces;
}

async function traiter(db, name, body, makeCode) {
  const { operation, epreuve, essais, trace, requete } = body;
  let { code } = body;
  const cle = name.trim().toLowerCase();
  // Les fantômes qu'on m'a envoyés : les plus récents d'abord, avec ma réponse.
  if (operation === 'recus') {
    const { results } = await db.prepare(`SELECT c.code, f.name AS nom, f.epreuve, f.essais, f.cm AS cible, c.at,
        (SELECT r.cm FROM sauts_fantomes r WHERE r.code = c.code AND r.name_key = ? AND r.trace IS NULL) AS moi
      FROM sauts_fantomes_cibles c JOIN sauts_fantomes f ON f.code = c.code AND f.trace IS NOT NULL
      WHERE c.name_key = ? AND c.at > ? ORDER BY c.at DESC LIMIT 20`)
      .bind(cle, cle, Date.now() - JOURS_RECUS * 864e5).all();
    return { status: 200, corps: { recus: results.map(({ essais, ...r }) =>
      ({ ...r, format: JSON.parse(essais).length, fait: r.moi != null })) } };
  }
  let cibles = [];
  // La regle des records du monde (sauts.js) : une marque envoyee sans elle, une fois
  // ouverte a tous, vient d'une version sans plafond.
  if ((operation === 'creer' || operation === 'repondre') && !envoiAJour(body)) return erreur(426);
  if (operation === 'creer') {
    code = null;
    if (!marquesValides(epreuve, essais) || !Math.max(...essais) || !traceValide(trace) || !tracesValides(body.traces, essais) ||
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
    // Rejouée après une coupure, la requête ne remplace aucun saut.
    const sauts = (body.traces || []).flatMap((t, i) => t ? [[i, JSON.stringify(t)]] : []);
    if (sauts.length) await db.batch(sauts.map(([i, t]) => db.prepare(
      'INSERT OR IGNORE INTO sauts_fantomes_traces(code, rang, trace) VALUES (?, ?, ?)').bind(code, i, t)));
    const visees = ciblesValides(body.cibles, cle);
    if (visees.length) {
      // Rejouée après une coupure, la requête ne vise personne deux fois.
      const res = await db.batch(visees.map(([k, nom]) => db.prepare(`INSERT OR IGNORE INTO
        sauts_fantomes_cibles(code, name_key, name, at) VALUES (?, ?, ?, ?)`).bind(code, k, nom, Date.now())));
      cibles = visees.filter((_, i) => res[i].meta.changes).map(([, nom]) => nom);
    }
  } else if (!['lire', 'repondre', 'revanche'].includes(operation)) return erreur(400);
  const vises = operation === 'creer' ? cibles : undefined;
  if (typeof code !== 'string' || !/^[A-Z0-9]{6}$/.test(code)) return erreur(400);
  const h = await db.prepare(`SELECT name_key, name, epreuve, essais, cm, trace FROM sauts_fantomes
    WHERE code = ? AND trace IS NOT NULL`).bind(code).first();
  if (!h) return erreur(404);
  const createur = h.name_key === cle;
  const marques = JSON.parse(h.essais);
  const format = marques.length;
  if (operation === 'repondre') {
    if (createur || epreuve !== h.epreuve || !marquesValides(epreuve, essais) || essais.length !== format ||
        !tracesValides(body.traces, essais)) return erreur(400);
    const notes = JSON.stringify(essais);
    const res = await db.prepare(`INSERT INTO sauts_fantomes(code, name_key, name, epreuve, essais, cm, at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(code, name_key) DO UPDATE SET essais = excluded.essais
      WHERE sauts_fantomes.essais = excluded.essais AND sauts_fantomes.trace IS NULL`)
      .bind(code, cle, name, h.epreuve, notes, Math.max(...essais), Date.now()).run();
    if (!res.meta.changes) return erreur(409);
    const sauts = (body.traces || []).flatMap((t, i) => t ? [[i, JSON.stringify(t)]] : []);
    if (sauts.length) await db.batch(sauts.map(([i, t]) => db.prepare(
      'INSERT OR IGNORE INTO sauts_fantomes_reponses(code, name_key, rang, trace) VALUES (?, ?, ?, ?)').bind(code, cle, i, t)));
  }
  // LA REVANCHE DU CRÉATEUR : les rôles s'inversent. La cible devient celui qui
  // l'a battu (nommé, ou le meilleur d'entre eux), et ses propres marques sont
  // sa réponse — déjà faite, donc définitive : rien ne se rejoue au serveur.
  if (operation === 'revanche' && createur) {
    const contre = typeof body.contre === 'string' ? body.contre.trim().toLowerCase() : '';
    const v = await db.prepare(`SELECT name_key, name, cm, essais FROM sauts_fantomes
      WHERE code = ? AND trace IS NULL AND cm > ? AND (? = '' OR name_key = ?) ORDER BY cm DESC, at LIMIT 1`)
      .bind(code, h.cm, contre, contre).first();
    if (!v) return erreur(404);
    const siennes = JSON.parse(v.essais);
    const traces = await tracesDe(db, code, format, v.name_key);
    return { status: 200, corps: { code, createur: false, nom: v.name, epreuve: h.epreuve, format, cible: v.cm,
      marques: siennes, resultats: [{ name: h.name, cm: h.cm, essais: marques, moi: 1 }],
      trace: traces ? traces[siennes.indexOf(v.cm)] : null, traces } };
  }
  const { results } = await db.prepare(`SELECT name, cm, essais, name_key = ? AS moi FROM sauts_fantomes
    WHERE code = ? AND trace IS NULL AND (name_key = ? OR ?) ORDER BY cm DESC, at LIMIT 100`)
    .bind(cle, code, cle, +createur).all();
  // Un défi déjà relevé ne rend plus ses sauts, sauf pour la revanche.
  if (operation === 'revanche' && !results.length) return erreur(400);
  const aRejouer = !createur && (operation === 'revanche' || !results.length);
  const traces = aRejouer ? await tracesDe(db, code, format) : null;
  return { status: 200, corps: { code, createur, nom: h.name, epreuve: h.epreuve, format, cible: h.cm,
    marques, resultats: results.map(r => ({ ...r, essais: JSON.parse(r.essais) })),
    trace: aRejouer ? JSON.parse(h.trace) : null, traces,
    ...(vises ? { cibles: vises } : {}) } };
}
