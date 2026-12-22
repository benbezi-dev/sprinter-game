/*
  LES REGLAGES DE NOTIFICATIONS (21/12/2026, demande de l'auteur)

  Chaque appareil peut couper toutes ses notifications, ou une famille a la
  fois : le tchat, « on t'a double », les championnats, les defis et duels,
  l'objectif du jour, les annonces du jeu. Le reglage suit l'appareil — c'est
  l'appareil qu'on fait vibrer — et vit dans `push_coupes` : une ligne par
  famille coupee, `tout` pour tout couper.

  Le filtre est pose a un seul endroit, `notifierAppareils` (push.js), par
  ou passent le web push et Firebase. La boite du jeu (la pastille quand il
  est ouvert) n'est pas touchee : ce n'est pas une notification du telephone.
  Le diagnostic (diagnostiquerAppareil) ne filtre pas, expres.

  Restent toujours envoyees, quoi qu'on coupe sauf « tout » : la recuperation
  d'un nom et la reponse a une demande de pseudo — on les a demandees.
*/

export const CATEGORIES = ['tchat', 'classement', 'championnats', 'defis', 'objectif', 'annonces'];

const PAR_TYPE = {
  marques_tchat: 'tchat', treve_clan: 'tchat', treve_tous: 'tchat', mot: 'tchat', reponse: 'tchat',
  record_battu: 'classement', duel_depasse: 'classement', noel_etoile: 'classement', noel_neige: 'classement',
  defi: 'defis', defi_saut: 'defis', duel: 'defis', direct: 'defis', direct_saut: 'defis',
  relais: 'defis', relais_defi: 'defis', marques_invit: 'defis',
  objectif: 'objectif',
  annonce: 'annonces',
};

/** La famille d'une notification ; `null` = demandee par le joueur, jamais coupee a part. */
export function categorieDe(type, categorie) {
  if (categorie && CATEGORIES.includes(categorie)) return categorie;
  return PAR_TYPE[type] || null;
}

export async function ensureCoupes(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS push_coupes (
    device_id TEXT NOT NULL,
    categorie TEXT NOT NULL,
    PRIMARY KEY (device_id, categorie)
  )`).run();
}

/** Les familles coupees sur cet appareil (`tout` compris). */
export async function coupesDe(db, deviceId) {
  await ensureCoupes(db);
  const r = await db.prepare('SELECT categorie FROM push_coupes WHERE device_id = ?').bind(deviceId).all();
  return (r.results || []).map(l => l.categorie);
}

/** Remplace le reglage de l'appareil. Rend la liste retenue. */
export async function poserCoupes(db, deviceId, coupes) {
  await ensureCoupes(db);
  const garde = [...new Set((Array.isArray(coupes) ? coupes : [])
    .filter(c => c === 'tout' || CATEGORIES.includes(c)))];
  const ops = [db.prepare('DELETE FROM push_coupes WHERE device_id = ?').bind(deviceId)];
  for (const c of garde) ops.push(db.prepare('INSERT INTO push_coupes (device_id, categorie) VALUES (?, ?)').bind(deviceId, c));
  await db.batch(ops);
  return garde;
}

/**
 * Les appareils du lot qui veulent encore cette notification. Une seule
 * lecture. Une erreur de lecture laisse tout passer : mieux vaut une
 * notification de trop qu'une perdue sans trace.
 */
export async function filtrerAppareils(db, appareils, type, categorie) {
  if (!appareils.length) return appareils;
  const cat = categorieDe(type, categorie);
  const visees = cat ? ['tout', cat] : ['tout'];
  try {
    const r = await db.prepare(
      `SELECT DISTINCT device_id FROM push_coupes
        WHERE categorie IN (${visees.map(() => '?').join(',')})
          AND device_id IN (${appareils.map(() => '?').join(',')})`
    ).bind(...visees, ...appareils).all();
    const coupes = new Set((r.results || []).map(l => l.device_id));
    return coupes.size ? appareils.filter(d => !coupes.has(d)) : appareils;
  } catch {
    return appareils;           // table pas encore creee : personne n'a rien coupe
  }
}
