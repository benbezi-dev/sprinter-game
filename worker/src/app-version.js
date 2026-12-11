/* -------------------------------------------------- LES VERSIONS DES STORES
   GET /app/version — ce que l'application installee compare a sa propre
   version au lancement (src/game/mise-a-jour/).

   Par plateforme :
     latestVersion        la derniere version EN LIGNE sur le store ;
     minSupportedVersion  en dessous, la partie est bloquee jusqu'a la mise a
                          jour (modale non fermable) ;
     storeUrl             la fiche du store.

   `latestVersion` SE MET A JOUR TOUT SEUL. La tache planifiee (scheduled,
   index.js) relit la version publiee sur chaque store au plus une fois par
   heure — l'API iTunes Lookup pour l'App Store, la fiche publique pour Google
   Play — et la garde dans la table `versions_stores`. La route sert la plus
   haute de cette valeur lue et de APP_*_LATEST (wrangler.toml), qui n'est plus
   qu'un plancher de secours. Une nouvelle version validee et en ligne est
   donc annoncee dans l'heure, sans commit ni deploiement. Et la regle « LATEST
   ne monte qu'une fois la version EN LIGNE » tient d'elle-meme : c'est le
   store qui la donne, pas une version en relecture.

   Une lecture douteuse ne passe pas : forme invalide, plusieurs versions sur
   la fiche Play, retour en arriere, ou saut de plus d'une version majeure —
   la valeur precedente reste. Un store muet (reseau, page changee) ne fait
   que figer la derniere valeur connue.

   `minSupportedVersion` reste A LA MAIN (APP_IOS_MIN, APP_ANDROID_MIN), et ne
   depasse JAMAIS la version soumise a la relecture d'Apple : le relecteur
   ouvrirait l'application sur la modale bloquante, et c'est un refus assure.

   Une valeur absente ou mal formee retombe sur la valeur par defaut : une
   faute de frappe dans wrangler.toml ne doit pas bloquer tous les joueurs.
   Aucun canal, aucun secret : la reponse est la meme pour tous, et se met en
   cache cinq minutes. */

export const ID_APPLE = '6829487830';
export const PAQUET_ANDROID = 'dev.benbezi.sprinter';

const DEFAUTS = {
  ios: { latest: '1.0.33', min: '1.0.0' },
  android: { latest: '1.0.32', min: '1.0.0' },
};

const FORME = /^\d+(\.\d+){0,2}$/;

function valeur(brute, defaut) {
  const v = String(brute ?? '').trim();
  return FORME.test(v) ? v : defaut;
}

const morceaux = (v) => { const p = v.split('.').map(Number); while (p.length < 3) p.push(0); return p; };

/** <0, 0, >0 comme un tri ; « 1.2 » vaut « 1.2.0 ». */
export function comparer(a, b) {
  const x = morceaux(a), y = morceaux(b);
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
  return 0;
}

const plusHaute = (...vs) => vs.filter(v => v && FORME.test(v)).reduce((m, v) => (comparer(v, m) > 0 ? v : m));

/* ------------------------------------------------ CE QUE DISENT LES STORES */

export const URL_APPLE = `https://itunes.apple.com/lookup?id=${ID_APPLE}&country=fr`;
export const URL_PLAY = `https://play.google.com/store/apps/details?id=${PAQUET_ANDROID}&hl=en&gl=US`;

/** La version de la reponse iTunes Lookup, ou null. */
export function versionApple(json) {
  const r = json && Array.isArray(json.results) ? json.results.find(x => String(x.trackId) === ID_APPLE) : null;
  const v = String(r?.version ?? '').trim();
  return FORME.test(v) ? v : null;
}

/** La version affichee sur la fiche Play (« [[["1.0.32"]] »), ou null si
 *  absente ou ambigue — deux valeurs differentes, on ne choisit pas. */
export function versionPlay(html) {
  const vues = new Set([...String(html || '').matchAll(/\[\[\["(\d+(?:\.\d+){1,2})"\]\]/g)].map(m => m[1]));
  return vues.size === 1 ? [...vues][0] : null;
}

/** Une nouvelle lecture n'est retenue que si elle avance, sans sauter plus
 *  d'une version majeure : un « 9.0.0 » lu par erreur harcelerait tous les
 *  joueurs d'une mise a jour qui n'existe pas. */
export function lectureAcceptable(lue, actuelle) {
  // (egale : acceptee, la table reflete alors ce que montre le store)
  if (!lue || !FORME.test(lue)) return false;
  if (!actuelle) return true;
  return comparer(lue, actuelle) >= 0 && morceaux(lue)[0] <= morceaux(actuelle)[0] + 1;
}

export const RELIRE_MS = 60 * 60 * 1000;
const DELAI_STORE_MS = 10000;

async function table(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS versions_stores (
    plateforme TEXT PRIMARY KEY, version TEXT, lu_a INTEGER NOT NULL)`).run();
}

/** { ios, android } : la derniere version lue sur chaque store (null si jamais). */
export async function versionsLues(db) {
  if (!db) return {};
  await table(db);
  const { results } = await db.prepare('SELECT plateforme, version, lu_a FROM versions_stores').all();
  const out = {};
  for (const r of results || []) out[r.plateforme] = { version: r.version, luA: r.lu_a };
  return out;
}

async function lire(fetchFn, url, mode) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), DELAI_STORE_MS);
  try {
    const r = await fetchFn(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SprinterVersions/1.0)', 'Accept-Language': 'en' },
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return mode === 'json' ? versionApple(await r.json()) : versionPlay(await r.text());
  } finally { clearTimeout(t); }
}

/**
 * Relit les stores si la derniere lecture date de plus d'une heure. Appelee
 * par la tache planifiee toutes les cinq minutes : le plus souvent, une
 * lecture de table et rien d'autre. Ne leve jamais ; rend ce qui a change.
 */
export async function rafraichirVersionsStores(db, fetchFn = fetch, quand = Date.now(), env = {}) {
  if (!db) return { relu: false };
  const avant = await versionsLues(db);
  const plancher = versionsDesStores(env);
  const bilan = { relu: false, changees: {}, echecs: {} };
  for (const [plateforme, url, mode] of [['ios', URL_APPLE, 'json'], ['android', URL_PLAY, 'html']]) {
    const prec = avant[plateforme];
    if (prec && quand - prec.luA < RELIRE_MS) continue;
    bilan.relu = true;
    let lue = null;
    try { lue = await lire(fetchFn, url, mode); }
    catch (e) { bilan.echecs[plateforme] = String(e && e.message || e); }
    const actuelle = plusHaute(prec?.version, plancher[plateforme].latestVersion);
    const ok = lectureAcceptable(lue, actuelle);
    const garder = ok ? lue : (prec?.version ?? null);
    if (ok && lue !== prec?.version) bilan.changees[plateforme] = lue;
    if (lue && !ok) bilan.echecs[plateforme] = `ecartee : ${lue} (actuelle ${actuelle})`;
    if (!lue && !bilan.echecs[plateforme]) bilan.echecs[plateforme] = 'version introuvable';
    // L'heure est notee meme sur un echec : on ne martele pas un store muet.
    await db.prepare(`INSERT INTO versions_stores (plateforme, version, lu_a) VALUES (?, ?, ?)
      ON CONFLICT(plateforme) DO UPDATE SET version = excluded.version, lu_a = excluded.lu_a`)
      .bind(plateforme, garder, quand).run();
  }
  return bilan;
}

/* ------------------------------------------------------------- LA REPONSE */

/** `lues` : ce que versionsLues a rendu (facultatif). */
export function versionsDesStores(env = {}, lues = {}) {
  return {
    ios: {
      latestVersion: plusHaute(valeur(env.APP_IOS_LATEST, DEFAUTS.ios.latest), lues.ios?.version),
      minSupportedVersion: valeur(env.APP_IOS_MIN, DEFAUTS.ios.min),
      storeUrl: `https://apps.apple.com/app/id${ID_APPLE}`,
    },
    android: {
      latestVersion: plusHaute(valeur(env.APP_ANDROID_LATEST, DEFAUTS.android.latest), lues.android?.version),
      minSupportedVersion: valeur(env.APP_ANDROID_MIN, DEFAUTS.android.min),
      storeUrl: `https://play.google.com/store/apps/details?id=${PAQUET_ANDROID}`,
    },
  };
}
