/* LA NOTIFICATION DES REPECHAGES DU 19/12 (l'auteur, 21:30 : « envoie a tous
   les participants une notification »).

   Une fois, au premier passage du cron entre 21:44 et 21:58 heure de Paris :
   chaque appareil lie a un partant de 8FSNUVQP recoit l'annonce des trois
   repechages et de la revelation repoussee. La ligne de `champ_notifs` empeche
   un second envoi (deux cron qui se chevauchent, un redeploiement). */
import { notifierAppareils } from './push.js';

const EDITION = '8FSNUVQP';
const DEBUT = Date.UTC(2026, 11, 19, 20, 44);
const FIN = Date.UTC(2026, 11, 19, 20, 58);

const TEXTES = {
  fr: ['Championnat de France : repêchages ce soir',
       'Pas qualifié d’office ? Recours ta chance : repêchages à 22 h 00, 22 h 10 et 22 h 20. Révélation des demies à 22 h 35. Ouvre le jeu pour voir ta course.'],
  en: ['French Championship: repechage races tonight',
       'Not through directly? Run again: repechage races at 22:00, 22:10 and 22:20 (Paris). Semi-final line-up revealed at 22:35. Open the game to see your race.'],
};

export async function notifierRepechages(env, maintenant = Date.now()) {
  const db = env.DB;
  if (!db || maintenant < DEBUT || maintenant > FIN) return null;
  await db.prepare(`CREATE TABLE IF NOT EXISTS champ_notifs (cle TEXT PRIMARY KEY, au INTEGER NOT NULL)`).run();
  const r = await db.prepare(`INSERT OR IGNORE INTO champ_notifs (cle, au) VALUES (?, ?)`)
    .bind(EDITION + ':repechages', maintenant).run();
  if (!r.meta || !r.meta.changes) return null;               // deja envoyee
  const { results } = await db.prepare(
    `SELECT DISTINCT d.device_id FROM player_devices d
       JOIN champ_partants p ON p.name_key = d.name_key
      WHERE p.edition = ?`).bind(EDITION).all();
  const appareils = (results || []).map(x => x.device_id).filter(Boolean);
  if (appareils.length) {
    await notifierAppareils(db, appareils, 'annonce', env, langue => (langue === 'en' ? TEXTES.en : TEXTES.fr), 'championnats');
  }
  return { appareils: appareils.length };
}
