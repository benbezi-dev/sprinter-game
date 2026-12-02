// L'argent du jeu : chaque video recompensee et chaque achat, cote serveur (2/12/2026).
//
// CE QUE PERSONNE NE SAVAIT. AdMob et les stores comptent l'argent, mais chacun
// dans sa console et sans lien avec nos joueurs : on ne savait ni combien de
// videos etaient proposees puis regardees, ni a quel endroit du jeu, ni combien
// de joueurs avaient deja paye. Le jeu envoie donc une ligne par evenement.
// Rien de nominatif : l'identifiant anonyme du classement, la plateforme, et
// l'endroit du jeu. Aucun montant ne vient du client : le revenu se calcule au
// tableau, a partir du nombre de videos vues et du prix public de l'achat.

/** Les evenements que le jeu sait envoyer. Toute autre valeur est refusee. */
export const TYPES_REVENU = [
  'pub_demandee',   // le joueur a appuye sur « Regarder une video »
  'pub_vue',        // la video est allee jusqu'a la recompense
  'pub_ratee',      // pas de video servie, ou fermee avant la recompense
  'achat_lance',    // la fenetre du store s'ouvre
  'achat_ok',       // au retour du store, le joueur possede l'offre
  'achat_rate',     // annule, refuse, ou paiement en attente
  'restauration',   // « Restaurer mes achats » a rendu l'offre
];
const TYPES = new Set(TYPES_REVENU);

/** Les endroits du jeu ou une video ou un achat se proposent. */
export const LIEUX_REVENU = ['reprise', 'gains', 'parametres', 'autre'];
const LIEUX = new Set(LIEUX_REVENU);
const PLATEFORMES = new Set(['android', 'ios', 'web']);

/** Un detail court et sans espace (code d'erreur AdMob, identifiant de produit). */
const DETAIL = /^[A-Za-z0-9_.:-]{1,40}$/;

export const typeRevenuConnu = t => typeof t === 'string' && TYPES.has(t);

const pret = new WeakSet();
export async function ensureRevenus(db) {
  if (pret.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS revenus_evenements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    at INTEGER NOT NULL,
    device_id TEXT NOT NULL,
    type TEXT NOT NULL,
    lieu TEXT NOT NULL,
    plateforme TEXT NOT NULL,
    detail TEXT
  )`).run();
  await db.prepare(
    `CREATE INDEX IF NOT EXISTS revenus_jour ON revenus_evenements (day, type)`).run();
  pret.add(db);
}

/** Plafond par appareil et par jour : au-dela, c'est une boucle ou un abus, pas un joueur. */
const PLAFOND_JOUR = 200;

/**
 * Note un evenement. Rend { ok } ou { erreur }. Un champ facultatif invalide
 * (lieu, plateforme, detail) est remplace plutot que de faire perdre la ligne.
 */
export async function noterRevenu(db, deviceId, corps, now = Date.now()) {
  if (!typeRevenuConnu(corps?.type)) return { erreur: 'type inconnu' };
  const lieu = LIEUX.has(corps.lieu) ? corps.lieu : 'autre';
  const plateforme = PLATEFORMES.has(corps.plateforme) ? corps.plateforme : 'web';
  const detail = typeof corps.detail === 'string' && DETAIL.test(corps.detail) ? corps.detail : null;
  const day = new Date(now).toISOString().slice(0, 10);
  await ensureRevenus(db);
  const deja = await db.prepare(
    `SELECT COUNT(*) n FROM revenus_evenements WHERE day = ? AND device_id = ?`).bind(day, deviceId).first();
  if ((deja?.n ?? 0) >= PLAFOND_JOUR) return { ok: true, ignoree: true };
  await db.prepare(
    `INSERT INTO revenus_evenements (day, at, device_id, type, lieu, plateforme, detail)
     VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(day, now, deviceId, corps.type, lieu, plateforme, detail).run();
  return { ok: true };
}

/**
 * Ce que le tableau affiche : par jour, les videos et les achats, et sur toute
 * la periode, les appareils qui ont regarde ou paye, par plateforme et par lieu.
 * Les joueurs actifs du jour viennent de `visits`, pour rapporter l'argent a
 * l'audience (revenu par joueur actif et par jour).
 */
export async function lireRevenus(db, jours = 30, now = Date.now()) {
  await ensureRevenus(db);
  const depuis = new Date(now - (jours - 1) * 86400000).toISOString().slice(0, 10);
  const parJour = (await db.prepare(
    `SELECT day,
            SUM(type = 'pub_demandee') pubs_demandees,
            SUM(type = 'pub_vue') pubs_vues,
            SUM(type = 'pub_ratee') pubs_ratees,
            SUM(type = 'achat_ok') achats,
            COUNT(DISTINCT CASE WHEN type = 'pub_vue' THEN device_id END) spectateurs
       FROM revenus_evenements WHERE day >= ? GROUP BY day ORDER BY day`).bind(depuis).all()).results || [];
  const actifs = (await db.prepare(
    `SELECT day, COUNT(*) n FROM visits WHERE day >= ? GROUP BY day`).bind(depuis).all()).results || [];
  const actifsDuJour = Object.fromEntries(actifs.map(a => [a.day, a.n]));
  const parPlateforme = (await db.prepare(
    `SELECT plateforme, SUM(type = 'pub_vue') pubs_vues, SUM(type = 'achat_ok') achats
       FROM revenus_evenements WHERE day >= ? GROUP BY plateforme`).bind(depuis).all()).results || [];
  const parLieu = (await db.prepare(
    `SELECT lieu, SUM(type = 'pub_demandee') demandees, SUM(type = 'pub_vue') vues
       FROM revenus_evenements WHERE day >= ? GROUP BY lieu`).bind(depuis).all()).results || [];
  const echecs = (await db.prepare(
    `SELECT COALESCE(detail, '?') raison, COUNT(*) n FROM revenus_evenements
      WHERE day >= ? AND type = 'pub_ratee' GROUP BY 1 ORDER BY n DESC LIMIT 6`).bind(depuis).all()).results || [];
  const payeurs = (await db.prepare(
    `SELECT COUNT(DISTINCT device_id) n FROM revenus_evenements WHERE type IN ('achat_ok', 'restauration')`).first())?.n ?? 0;
  return {
    jours,
    parJour: parJour.map(j => ({ ...j, actifs: actifsDuJour[j.day] ?? 0 })),
    parPlateforme, parLieu, echecs, payeurs,
  };
}
