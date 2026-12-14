/* ---------------------------------------------------------------------------
   LE FEU DE CAMP — LE TCHAT DE LA TREVE DES CLANS (demande de l'auteur, 10/12/2026)
   ---------------------------------------------------------------------------
   « Ajoute un chat dans l'evenement pour des reactions a chaud apres des
   defaites ou des victoires, ou par rapport aux equipes, s'ils voient qu'ils
   sont en retard. Pour que les gens puissent communiquer et s'exprimer. »

   DEUX SALONS :
   - TOUS LES CLANS ('tous') : le feu de camp commun. Tout le monde le lit
     et y ecrit, membre d'un clan ou non (l'auteur, 10/12 : « les joueurs
     doivent pouvoir ecrire ce qu'ils souhaitent ») ; un membre ecrit a la
     couleur de son clan, les autres sans clan (equipe = -1). Le jeu y intercale les faits du fil (points,
     duels, eliminations) : on reagit a ce qui vient d'arriver.
   - MON CLAN ('clan') : entre membres d'un meme clan seulement — la
     strategie, « on est en retard, tout le monde court ». Un membre deplace
     apres l'elimination de son clan lit et ecrit dans son NOUVEAU clan.

   CE QUI TIENT LE TEXTE LIBRE (les memes regles que le tchat du jeu,
   tchat-marques.js) :
   - ecrire demande un nom RESERVE sur cet appareil : un banni l'est par son
     nom, et un nom libre se porte par n'importe qui ; lire le salon d'un clan
     aussi, sinon taper le nom d'un membre suffirait a l'ecouter ;
   - le filtre de la chambre d'appel (`texteRecevable`, 280 caracteres, une
     ligne) : pas de lien, pas de contact, pas d'insulte ;
   - les bannis n'ecrivent plus ; les messages de qui l'on a bloque
     disparaissent a la lecture (moderation.js) ;
   - signaler copie le message dans la file de moderation (`signalements`,
     duel = 'tchat-treve:<id>') ; `trancher` le retire du feu de camp ;
   - cadences en base : deux secondes entre deux messages, huit par minute,
     cent cinquante par jour.
   Le nom de l'auteur sort sous la cle `name` : un pseudo interdit y est masque
   comme dans les classements (index.js, ROUTES_MASQUEES).
   Les notifications sont reservees aux membres de la Treve. Seul le salon
   est annonce sur le telephone, le texte se lit dans le jeu.
--------------------------------------------------------------------------- */
import { texteRecevable } from './mot.js';
import { estBanni, listeBloques, motifPropre, ensureModerationTables } from './moderation.js';
import { imiteOfficiel } from './tchat-marques.js';

export const SALONS = ['tous', 'clan'];
export const ECART_MS = 2000;
export const PAR_MINUTE = 8;
export const PAR_JOUR = 150;
/** Ce qu'une lecture rend au plus, par salon. */
export const LOT = 60;
/** La longueur d'un message : le double du tchat du jeu, pour s'exprimer. */
export const FEU_MAX = 280;
/** Le « clan » de qui ecrit sans en avoir rejoint un. */
export const SANS_CLAN = -1;
export const PREFIXE_SIGNALEMENT = 'tchat-treve:';

const pret = new WeakSet();
export async function ensureTchatTreve(db) {
  if (pret.has(db)) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS noel_eq_tchat (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      evenement TEXT NOT NULL,
      quand INTEGER NOT NULL,
      auteur_key TEXT NOT NULL,
      auteur_name TEXT NOT NULL,
      equipe INTEGER NOT NULL,
      salon TEXT NOT NULL,
      texte TEXT NOT NULL,
      retire INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_noel_eq_tchat ON noel_eq_tchat(evenement, salon, equipe, id)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_noel_eq_tchat_auteur ON noel_eq_tchat(evenement, auteur_key, quand)`),
  ]);
  pret.add(db);
}

/** Le clan ou ce joueur est aujourd'hui, ou null. */
async function clanDe(db, ev, nameKey) {
  if (!nameKey) return null;
  const m = await db.prepare(`SELECT equipe FROM noel_eq_membres WHERE evenement = ? AND name_key = ?`)
    .bind(ev, nameKey).first().catch(() => null);
  return m ? m.equipe : null;
}

async function cadence(db, ev, auteurKey, maintenant) {
  const r = await db.prepare(
    `SELECT MAX(quand) AS dernier,
            SUM(CASE WHEN quand > ? THEN 1 ELSE 0 END) AS minute,
            COUNT(*) AS jour
       FROM noel_eq_tchat WHERE evenement = ? AND auteur_key = ? AND quand > ?`
  ).bind(maintenant - 60_000, ev, auteurKey, maintenant - 86_400_000).first();
  if (!r || !r.jour) return null;
  if (r.dernier && maintenant - r.dernier < ECART_MS) return 'trop vite';
  if ((r.minute || 0) >= PAR_MINUTE) return 'trop vite';
  if (r.jour >= PAR_JOUR) return 'assez pour aujourd hui';
  return null;
}

const enLigne = (m, cleLecteur) => ({
  id: m.id, quand: m.quand, name: m.auteur_name, equipe: m.equipe, salon: m.salon, texte: m.texte,
  a_moi: m.auteur_key === cleLecteur,
});

/** Uniquement les appareils des membres qui peuvent lire ce message.
 * Le clan est celui du message enregistre et, pour les destinataires, celui
 * d'aujourd'hui (il peut changer apres une elimination). */
export async function appareilsDuFeu(db, ev, auteurKey, { salon, equipe }) {
  if (!SALONS.includes(salon)) return [];
  const { results } = await db.prepare(
    `SELECT DISTINCT d.device_id
       FROM noel_eq_membres m JOIN player_devices d ON d.name_key = m.name_key
      WHERE m.evenement = ? AND m.equipe >= 0 AND (? = 'tous' OR m.equipe = ?)
        AND NOT EXISTS (SELECT 1 FROM bloques b WHERE b.bloqueur = m.name_key AND b.bloque = ?)
        AND NOT EXISTS (SELECT 1 FROM player_devices a WHERE a.name_key = ? AND a.device_id = d.device_id)
        AND (EXISTS (SELECT 1 FROM push_subscriptions s WHERE s.device_id = d.device_id)
          OR EXISTS (SELECT 1 FROM push_jetons j WHERE j.device_id = d.device_id))`
  ).bind(ev, salon, equipe, auteurKey, auteurKey).all();
  return results.map(r => r.device_id);
}

/**
 * Ecrire au feu de camp. L'appelant a verifie que le nom est reserve sur cet
 * appareil. Rend `{ status, corps }`.
 */
export async function poster(db, { ev, auteurKey, auteurName, salon, texte, maintenant = Date.now() }) {
  await ensureTchatTreve(db);
  if (!SALONS.includes(salon)) return { status: 400, corps: { error: 'salon inconnu' } };
  if (imiteOfficiel(auteurName) || imiteOfficiel(auteurKey)) return { status: 403, corps: { error: 'nom du jeu' } };
  const clan = await clanDe(db, ev, auteurKey);
  // le salon d'un clan est a ses membres ; le commun, a tout le monde
  if (clan == null && salon === 'clan') return { status: 409, corps: { error: 'aucun clan' } };
  const equipe = clan ?? SANS_CLAN;
  if (await estBanni(db, auteurKey)) return { status: 403, corps: { error: 'depot refuse' } };
  const lu = texteRecevable(texte, FEU_MAX, false);
  if (!lu.ok) return { status: 422, corps: { error: 'texte refuse', raison: lu.raison } };
  const trop = await cadence(db, ev, auteurKey, maintenant);
  if (trop) return { status: 429, corps: { error: trop } };
  const r = await db.prepare(
    `INSERT INTO noel_eq_tchat (evenement, quand, auteur_key, auteur_name, equipe, salon, texte) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(ev, maintenant, auteurKey, auteurName, equipe, salon, lu.texte).run();
  const id = r && r.meta ? r.meta.last_row_id : r && r.lastInsertRowid != null ? Number(r.lastInsertRowid) : null;
  return { status: 200, corps: { ok: true, message: enLigne({ id, quand: maintenant, auteur_key: auteurKey, auteur_name: auteurName, equipe, salon, texte: lu.texte }, auteurKey) } };
}

/**
 * Lire le feu de camp. `cleLecteur` : un nom reserve sur cet appareil, ou
 * null (on lit alors le salon commun seulement). `depuis` : le dernier id
 * deja recu dans le salon commun, `depuisClan` dans celui du clan : chaque
 * salon a son curseur, sinon un message du commun plus recent cacherait ceux
 * du clan qu'on n'a pas encore lus.
 */
export async function lire(db, { ev, cleLecteur = null, depuis = 0, depuisClan = depuis }) {
  await ensureTchatTreve(db);
  const curseur = (x) => (Number.isFinite(Number(x)) && Number(x) > 0 ? Math.floor(Number(x)) : 0);
  const apres = curseur(depuis);
  const bloques = cleLecteur ? new Set(await listeBloques(db, cleLecteur)) : new Set();
  const garder = (rs) => (rs || []).filter(m => !bloques.has(m.auteur_key)).reverse().map(m => enLigne(m, cleLecteur));
  const { results: tous } = await db.prepare(
    `SELECT id, quand, auteur_key, auteur_name, equipe, salon, texte FROM noel_eq_tchat
      WHERE evenement = ? AND salon = 'tous' AND retire = 0 AND id > ? ORDER BY id DESC LIMIT ${LOT}`
  ).bind(ev, apres).all();
  const equipe = await clanDe(db, ev, cleLecteur);
  let clan = [];
  if (equipe != null) {
    const { results } = await db.prepare(
      `SELECT id, quand, auteur_key, auteur_name, equipe, salon, texte FROM noel_eq_tchat
        WHERE evenement = ? AND salon = 'clan' AND equipe = ? AND retire = 0 AND id > ? ORDER BY id DESC LIMIT ${LOT}`
    ).bind(ev, equipe, curseur(depuisClan)).all();
    clan = garder(results);
  }
  return { tous: garder(tous), clan, equipe };
}

/** Signaler un message qu'on a pu lire. */
export async function signaler(db, { ev, id, cleLecteur, motif }) {
  await ensureTchatTreve(db);
  await ensureModerationTables(db);
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return { status: 400, corps: { error: 'message invalide' } };
  const m = await db.prepare(`SELECT id, auteur_key, equipe, salon, texte FROM noel_eq_tchat WHERE evenement = ? AND id = ?`).bind(ev, n).first();
  if (!m) return { status: 404, corps: { error: 'message introuvable' } };
  if (m.salon === 'clan' && (await clanDe(db, ev, cleLecteur)) !== m.equipe) return { status: 403, corps: { error: 'pas ton clan' } };
  if (m.auteur_key === cleLecteur) return { status: 400, corps: { error: 'rien a signaler' } };
  await db.prepare(
    `INSERT OR IGNORE INTO signalements (duel, auteur_cle, signale_par, motif, mot, cree_le) VALUES (?, ?, ?, ?, ?, ?)`
  ).bind(PREFIXE_SIGNALEMENT + n, m.auteur_key, cleLecteur, motifPropre(motif), m.texte, Date.now()).run();
  return { status: 200, corps: { ok: true } };
}
