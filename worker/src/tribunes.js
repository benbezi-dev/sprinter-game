import { calendrierDe, ensureChampTables, fichesDe } from './championnats.js';
import { maLigne } from './duels.js';

// Un sondage indépendant des résultats. L'identifiant aléatoire du navigateur
// ne sert qu'à cette édition. Ni compte joueur, ni appareil de jeu, ni IP ici.
const pretes = new WeakSet();
async function preparer(db) {
  if (pretes.has(db)) return;
  await ensureChampTables(db);
  await db.prepare(`CREATE TABLE IF NOT EXISTS champ_votes (
    edition TEXT NOT NULL, empreinte TEXT NOT NULL, name_key TEXT NOT NULL,
    PRIMARY KEY (edition, empreinte)
  )`).run();
  pretes.add(db);
}

export async function tribunes(db, edition, bulletin = null, maintenant = Date.now()) {
  await preparer(db);
  const e = await db.prepare(`SELECT debut, etat, decalage_min, express FROM champ_editions
    WHERE id = ?`).bind(edition).first();
  if (!e) return { error: 'edition', code: 404 };
  const fin = calendrierDe(edition, e.debut, e.decalage_min, e.express)
    .find(r => r.phase === 'finale' && r.course === 1)?.at;
  const ouverte = e.etat === 'ouverte' && maintenant < fin;
  if (bulletin !== null) {
    if (!ouverte) return { error: 'ferme', code: 409 };
    const { jeton, athlete } = bulletin;
    if (typeof jeton !== 'string' || !/^[a-f0-9]{64}$/.test(jeton)
        || typeof athlete !== 'string' || !athlete || athlete.length > 128) {
      return { error: 'bulletin', code: 400 };
    }
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(edition + '/' + jeton));
    const empreinte = Array.from(new Uint8Array(hash), n => n.toString(16).padStart(2, '0')).join('');
    // La vérification du partant et le remplacement du choix sont atomiques.
    const r = await db.prepare(`INSERT INTO champ_votes (edition, empreinte, name_key)
      SELECT p.edition, ?, p.name_key FROM champ_partants p JOIN champ_editions e ON p.edition=e.id
      WHERE p.edition=? AND p.name_key=? AND e.etat='ouverte' AND p.sorti_en IS NULL AND p.course IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM champ_resultats WHERE edition=p.edition AND phase='finale')
      ON CONFLICT(edition, empreinte) DO UPDATE SET name_key=excluded.name_key`)
      .bind(empreinte, edition, athlete).run();
    if (!r.meta.changes) return { error: 'indisponible', code: 409 };
  }
  const { results } = await db.prepare(`SELECT name_key, COUNT(*) AS voix FROM champ_votes
    WHERE edition=? GROUP BY name_key ORDER BY voix DESC, name_key`).bind(edition).all();
  return { ouverte, fin, votes: results };
}

export async function profilPublic(db, edition, cle) {
  const d = await fichesDe(db, edition, [cle]);
  if (!d || !Object.hasOwn(d.fiches, cle)) return null;
  const [duel, score] = await Promise.all([
    maLigne(db, cle, d.epreuve),
    db.prepare(`SELECT MIN(best_split_ms) AS ms FROM scores WHERE race_key=?
      AND best_split_ms>0 AND lower(trim(name))=?`).bind(d.epreuve, cle).first(),
  ]);
  return { ...d.fiches[cle], rang: duel?.rank ?? null, record: score?.ms ?? null };
}
