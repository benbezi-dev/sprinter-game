/* ---------------------------------------------------------------------------
   LE DUEL DE SAUT, SUR LES MECANISMES DE SPRINTER (22/12/2026)
   ---------------------------------------------------------------------------
   L'auteur : « Garde exactement les memes mecanismes que sur Sprinter ». Un
   fantome de Jumper releve devient donc une VRAIE rencontre : une ligne de
   `duel_results`, celle ou vivent deja les points, la serie, le mot du
   vainqueur, sa voix et la reponse du perdant. Rien de tout cela n'est refait
   ici ; ce fichier ne fait que relier le code d'un fantome a cette ligne.

   L'IDENTIFIANT. Un defi de course porte un code de six caracteres, un duel en
   direct commence par « LIVE- ». Un duel de saut s'appelle 'SJ' + son code,
   soit huit caracteres : aucun des deux autres ne peut lui ressembler.

   LES MARQUES sont rangees en centimetres dans les colonnes `_ms`, et c'est le
   sens de l'epreuve (epreuves.js) qui dit que la plus grande gagne.

   C'est index.js qui decide de regler un duel ou non (DUEL_SAUT_PUBLIC). Sans
   reglement il n'y a pas de ligne, donc rien a lire nulle part.
--------------------------------------------------------------------------- */
import { appliquerDuel, ensureDuelTables } from './duels.js';

/** Au public depuis le 23/12/2026, avec DUEL_SAUT_ALTERNE dans src/game/canal.ts ; `false` : canal de test seul. */
export const DUEL_SAUT_PUBLIC = true;

const PREFIXE = 'SJ';
const FORME = /^SJ([A-Z0-9]{6})$/;

export const idDuelSaut = code => PREFIXE + code;
/** Le code du fantome derriere une rencontre, ou null si ce n'est pas un duel de saut. */
export const codeDuelSaut = id => (FORME.exec(String(id || '')) || [])[1] || null;

/**
 * Regle le duel d'une reponse, du point de vue de celui qui vient de sauter.
 *
 * `corps` est la reponse de fantome-sauts.js : le createur, sa marque, la
 * mienne. Rejouee apres une coupure, la demande ne redistribue rien mais rend
 * les memes points : sans quoi l'ecran de fin d'un joueur mal connecte
 * n'afficherait jamais ce qu'il a gagne.
 */
export async function reglerDuelSaut(db, corps, nom) {
  const moi = corps && !corps.createur && corps.resultats.find(r => r.moi);
  if (!moi) return null;
  const id = idDuelSaut(corps.code);
  const duel = await appliquerDuel(db, {
    id, challengerName: corps.nom, opponentName: nom,
    challengerMs: corps.cible, opponentMs: moi.cm, epreuves: [corps.epreuve],
  });
  if (!duel) return null;
  return duel.deja ? lireDuelSaut(db, corps.code, nom) : { ...duel, id, role: 'opponent' };
}

/** La rencontre deja tranchee, vue par celui qui a releve ; null si elle n'a jamais ete reglee. */
export async function lireDuelSaut(db, code, nom) {
  await ensureDuelTables(db);
  const id = idDuelSaut(code);
  const r = await db.prepare(`SELECT outcome, epreuve, lp_opponent, mot IS NOT NULL OR voix IS NOT NULL OR mot_vu = 1 AS dit
    FROM duel_results WHERE challenge_id = ? AND opponent_key = ?`)
    .bind(id, String(nom || '').trim().toLowerCase()).first();
  return r ? { id, role: 'opponent', issue: r.outcome, epreuve: r.epreuve, deja: true,
    lp: r.lp_opponent ?? undefined, dit: !!r.dit } : null;
}

/**
 * Ce que l'annonce des duels doit dire a ce joueur : les memes cinq cas que
 * /duel/results pour les courses (le resultat, le mot, la reponse), mais par le
 * nom seul — un fantome de saut n'existe que sous un nom reserve.
 */
export async function annoncesSauts(db, nom, mots) {
  if (!nom) return [];
  const m = mots ? 1 : 0;
  let results;
  try {
    ({ results } = await db.prepare(
      `SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.challenger_key, r.outcome,
              r.challenger_ms, r.opponent_ms, r.created_at, r.lp_challenger, r.lp_opponent,
              r.mot, r.voix, r.voix_type, r.serie_challenger, r.serie_avant_challenger, r.reponse,
              r.seen_by_challenger, f.name AS owner_name, f.epreuve AS saut,
              CASE WHEN r.challenger_key = ? THEN 'challenger' ELSE 'opponent' END AS role
         FROM duel_results r
         JOIN sauts_fantomes f ON f.code = substr(r.challenge_id, 3) AND f.trace IS NOT NULL
        WHERE r.challenge_id LIKE 'SJ______'
          AND ((r.challenger_key = ? AND (r.seen_by_challenger = 0
                 OR (? = 1 AND r.mot_vu = 0 AND r.outcome = 'opponent' AND (r.mot IS NOT NULL OR r.voix IS NOT NULL))
                 OR (? = 1 AND r.reponse_vue = 0 AND r.outcome = 'challenger' AND r.reponse IS NOT NULL)))
            OR (r.opponent_key = ? AND ? = 1 AND (
                 (r.mot_vu = 0 AND r.outcome = 'challenger' AND (r.mot IS NOT NULL OR r.voix IS NOT NULL))
                 OR (r.reponse_vue = 0 AND r.outcome = 'opponent' AND r.reponse IS NOT NULL))))
        ORDER BY r.created_at ASC LIMIT 20`).bind(nom, nom, m, m, nom, m).all());
  } catch (e) {
    if (/no such table/i.test(String(e))) return []; // aucun fantome n'a jamais ete envoye ici
    throw e;
  }
  return results.map(({ saut, ...r }) => ({ ...r, races: JSON.stringify([saut]),
    pourquoi: r.role === 'challenger' && !r.seen_by_challenger ? 'resultat'
      : r.outcome === r.role ? 'reponse' : 'mot' }));
}

/**
 * Accuser reception d'un duel de saut : les memes ecritures que
 * /duel/results/seen, ou le lanceur se reconnait a son nom et non a l'appareil
 * inscrit sur le defi. Rend le nombre de resultats qui ont bascule cote lanceur.
 */
export async function accuserSauts(db, ids, nom) {
  const sauts = nom ? ids.filter(codeDuelSaut) : [];
  if (!sauts.length) return 0;
  const ou = `challenge_id IN (${sauts.map(() => '?').join(',')}) AND challenger_key = ?`;
  const maj = async (pose, si) => (await db.prepare(`UPDATE duel_results SET ${pose} WHERE ${ou} AND ${si}`)
    .bind(...sauts, nom).run()).meta.changes || 0;
  const n = await maj('seen_by_challenger = 1', 'seen_by_challenger = 0');
  // Le mot n'est lu que par le perdant, et seulement s'il y avait quelque chose a lire (voir index.js).
  await maj('mot_vu = 1', `mot_vu = 0 AND outcome = 'opponent' AND (mot IS NOT NULL OR voix IS NOT NULL)`);
  await maj('reponse_vue = 1', `reponse_vue = 0 AND outcome = 'challenger' AND reponse IS NOT NULL`);
  return n;
}
