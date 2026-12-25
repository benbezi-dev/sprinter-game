// LE COMPTE DES CARRIERES GAGNEES — la clef de la carriere Legende.
//
// La Legende ne s'ouvre qu'apres 10 carrieres (30 jusqu au 21/12) classiques gagnees jusqu'au
// bout, toutes epreuves confondues (decision de l'auteur : 99 le 6 octobre
// 2026, baisse a 30 le 7).
// Gagnee jusqu'au bout, parce qu'une carriere ne se termine pas autrement :
// elle s'arrete a la premiere defaite.
//
// LES 10 SE COMPTENT A PARTIR DU MESSAGE (l'auteur, 25/12/2026 : « les 10
// victoires a partir du moment ou le message est lu »). Le message prend la
// place du bouton COMMENCER dans l'onglet CARRIERE (MessageLegende,
// screens/Legende.tsx) ; le lire met le compte de la Legende a zero, et rien de
// ce qui a ete gagne avant n'y entre. Qui l'avait deja ouverte avec l'ancienne
// regle la garde. Le compte de toutes les carrieres, lui, continue tel quel —
// ce qui suit ne vaut plus que pour lui :
//
// CELLES D'AVANT COMPTENT AUSSI (l'auteur, 06/10 : « on comptabilise le
// nombre de fois le mode carriere deja termine avant »). Rien ne les comptait :
// on les RETROUVE une fois, a la premiere ouverture du jeu qui porte ce
// fichier, dans ce que l'appareil a garde (`estimerLesCarrieresDAvant`). Ce
// n'est qu'un MINIMUM — l'appareil ne garde pas tout —, et il est range a part
// (`avant`) pour qu'on sache toujours ce qui a ete compte et ce qui a ete
// retrouve.
//
// IL COMPTE SUR LES DEUX CANAUX, et depuis le 17/12/2026 la Legende s'ouvre
// sur les deux (LEGENDE_OUVERTE, canal.ts) : les carrieres courues avant y sont
// deja. Ce fichier ne dessine rien et n'importe que le canal (EST_TEST : la
// Legende libre et la porte `?legende=99` restent au canal de test). Le
// harnais (tools/legende-test.mjs) le charge seul, sur les deux canaux.
//
// SUR L'APPAREIL SEULEMENT : perdu au changement de telephone, et modifiable
// par qui ouvre la console — la meme reserve que les skins gagnes
// (game/vestiaire.ts). Le site et sa version de test vivent a la meme origine
// (sprinter-game.com et /test/) : ils partagent ce compte. L'application
// installee a le sien.

import { EST_TEST } from '../canal';

/** Le seuil d'ouverture de la Legende. */
export const CARRIERES_REQUISES = 10;   // 30 jusqu au 21/12/2026 : l auteur la baisse a 10

const CLE = 'sprinter_carrieres_gagnees_v1';

export type Compte = {
  /** Comptees depuis l'arrivee de ce fichier, toutes epreuves confondues. */
  total: number;
  /** Par epreuve (`RACES`), pour le jour ou l'on voudra le montrer. */
  par: Record<string, number>;
  /** Horodatage de la premiere et de la derniere carriere comptees. */
  premiere: number;
  derniere: number;
  /** Retrouvees d'avant le compte (un minimum), ou null tant qu'on n'a pas cherche. */
  avant: number | null;
};

const VIDE: Compte = { total: 0, par: {}, premiere: 0, derniere: 0, avant: null };

/** Un entier positif ou zero ; tout le reste vaut zero. */
function entier(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

export function lireCompte(): Compte {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!d || typeof d !== 'object') return { ...VIDE, par: {} };
    const par: Record<string, number> = {};
    if (d.par && typeof d.par === 'object') {
      for (const k of Object.keys(d.par)) { const n = entier(d.par[k]); if (n) par[k] = n; }
    }
    return { total: entier(d.total), par, premiere: entier(d.premiere), derniere: entier(d.derniere),
             avant: typeof d.avant === 'number' ? entier(d.avant) : null };
  } catch {
    return { ...VIDE, par: {} };
  }
}

/**
 * Une carriere de plus, gagnee jusqu'au bout dans l'epreuve `epreuve`.
 * Rend le compte tel qu'il est apres — tel qu'il a ete ecrit, ou tel qu'il
 * aurait du l'etre si l'appareil refuse d'ecrire (navigation privee pleine).
 */
export function compterCarriere(epreuve: string, quand: number = Date.now()): Compte {
  const c = lireCompte();
  c.total += 1;
  c.par[epreuve] = (c.par[epreuve] || 0) + 1;
  if (!c.premiere) c.premiere = quand;
  c.derniere = quand;
  try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* compte perdu, jeu intact */ }
  return c;
}

/** Toutes les carrieres gagnees : comptees, plus celles retrouvees d'avant. */
export function carrieresGagnees(): number {
  const c = lireCompte();
  return c.total + (c.avant || 0);
}

/* ------------------------------------------------ les carrieres d'avant */

/**
 * Combien de carrieres l'appareil prouve-t-il avoir ete gagnees, avant ce
 * compte ? Deux traces, et on garde la plus haute — elles se recouvrent, les
 * additionner compterait deux fois les memes :
 *
 *  - LES MEILLEURS PARCOURS (`sprinter_web_v1`, `runs`) : le cumul d'une
 *    carriere n'y entre qu'au bout de la sixieme etape gagnee, et le jeu en
 *    garde les dix meilleurs par epreuve. Un parcours = une carriere.
 *  - L'HISTORIQUE (`sprinter_history`, les 300 dernieres courses) : une
 *    sixieme etape de carriere courue plus vite que le plus rapide possible
 *    de son plateau (`plusRapide`, le bas de la fourchette de l'etape 6) est
 *    forcement gagnee. Plus lente, on ne sait pas : on ne la compte pas.
 *
 * Un joueur qui en a gagne quarante au 100 m n'en a garde que dix : c'est un
 * minimum, jamais une estimation par le haut.
 */
export function estimerLesCarrieresDAvant(plusRapide: (epreuve: string) => number | null): number {
  let parcours = 0;
  try {
    const d = JSON.parse(localStorage.getItem('sprinter_web_v1') || '{}');
    const runs = d && typeof d === 'object' ? d.runs : null;
    if (runs && typeof runs === 'object') {
      for (const k of Object.keys(runs)) {
        const l = runs[k];
        if (Array.isArray(l)) parcours += l.filter(t => typeof t === 'number' && t > 0).length;
      }
    }
  } catch { /* sauvegarde illisible : rien a retrouver la */ }

  let sixiemes = 0;
  try {
    const h = JSON.parse(localStorage.getItem('sprinter_history') || '[]');
    if (Array.isArray(h)) {
      for (const c of h) {
        if (!c || c.m === 'oneshot' || c.l !== 5 || typeof c.t !== 'number') continue;
        const lo = plusRapide(String(c.r));
        if (lo !== null && c.t < lo) sixiemes += 1;
      }
    }
  } catch { /* historique illisible : idem */ }

  return Math.max(parcours, sixiemes);
}

/**
 * Chercher les carrieres d'avant, UNE fois par appareil : a l'ouverture du jeu
 * (engine.ts), avant qu'aucune course ne soit lancee — faite pendant le sacre,
 * la recherche compterait deux fois la carriere qu'on vient de gagner. Rend le
 * nombre retrouve (0 si deja cherche).
 */
export function poserLesCarrieresDAvant(plusRapide: (epreuve: string) => number | null): number {
  const c = lireCompte();
  if (c.avant !== null) return 0;
  // Les carrieres deja comptees ici (`total`) sont peut-etre aussi parmi les
  // meilleurs parcours : on les retire, quitte a retrouver un peu moins.
  c.avant = Math.max(0, estimerLesCarrieresDAvant(plusRapide) - c.total);
  try { localStorage.setItem(CLE, JSON.stringify(c)); } catch { /* on recherchera a la prochaine ouverture */ }
  return c.avant;
}

/* ------------------------------------------------ le message, et le compte */

const CLE_MESSAGE = 'sprinter_legende_message_v1';

/** Ce que l'appareil retient du message : quand il a ete lu, et le compte des carrieres a ce moment. */
function messageLu(): { lu: number; depart: number } | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLE_MESSAGE) || 'null');
    return d && typeof d === 'object' && entier(d.lu) ? { lu: entier(d.lu), depart: entier(d.depart) } : null;
  } catch { return null; }
}

/** Ouverte avec l'ancienne regle, avant que le message existe : on ne la reprend a personne. */
function dejaOuverte(): boolean {
  return !messageLu() && legendeDecouverte() && (EST_TEST || carrieresGagnees() >= CARRIERES_REQUISES);
}

/** Le message reste-t-il a lire ? */
export function messageALire(): boolean {
  return !messageLu() && !dejaOuverte();
}

/** Le message est lu : le compte de la Legende part d'ici. Une seule fois par appareil. */
export function lireLeMessage(quand: number = Date.now()): void {
  if (!messageALire()) return;
  try {
    localStorage.setItem(CLE_MESSAGE, JSON.stringify({ lu: quand, depart: lireCompte().total }));
    localStorage.removeItem(CLE_FISSURES_VUES);   // la vitre repart intacte
    localStorage.removeItem(CLE_DECOUVERTE);
  } catch { /* sans stockage : il se relira a la prochaine ouverture */ }
}

/** Les carrieres gagnees depuis que le message est lu : celles qui ouvrent la Legende. */
export function victoiresPourLaLegende(): number {
  const m = messageLu();
  // `total` seul : les carrieres retrouvees d'avant (`avant`) n'y entrent jamais.
  return m ? Math.max(0, lireCompte().total - m.depart) : 0;
}

/** La Legende est-elle gagnee au compte ? */
export function legendeMeritee(): boolean {
  return dejaOuverte() || victoiresPourLaLegende() >= CARRIERES_REQUISES;
}

// LE FORCAGE DU CANAL DE TEST. 30 carrieres gagnees, ce sont des heures de
// jeu : sans porte de service, personne ne pourrait essayer la Legende. Elle se
// force par l'adresse seulement (`?legende=99`, et `?legende=0` pour la
// refermer), retenu sur l'appareil. Le bouton ESSAYER de l'onglet a ete retire
// le 07/10 : la Legende se montre FERMEE, avec le compte qui manque (l'auteur).
// La clef a change le meme jour (`_v2`) : les appareils forces par l'ancien
// bouton la revoient fermee.
//
// LA PORTE RESTE AU CANAL DE TEST. Tant que la Legende ne vivait que la,
// LEGENDE_OUVERTE suffisait a la cacher ; ouverte a tous (17/12/2026), elle est
// tenue par `EST_TEST && ...` dans legendeAccessible : en production la
// condition se replie en `false` et `?legende=99` n'ouvre rien.
const CLE_FORCE = 'sprinter_legende_force_v2';

export function legendeForcee(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('legende');
    if (q === '99') localStorage.setItem(CLE_FORCE, '1');
    else if (q === '0') localStorage.removeItem(CLE_FORCE);
    return localStorage.getItem(CLE_FORCE) === '1';
  } catch { return false; }
}

/**
 * La Legende est-elle ouverte a ce joueur : meritee (CARRIERES_REQUISES), ou forcee
 * pour l'essai. Elle NE REMPLACE PAS la carriere classique (l'auteur, 07/10) :
 * l'onglet CARRIERE propose les deux, la Legende fermee tant qu'il manque des
 * carrieres. A appeler derriere `LEGENDE_OUVERTE && ...`.
 */
export function legendeAccessible(): boolean {
  const essai = fissuresDEssai();
  if (essai !== null) return essai >= CARRIERES_REQUISES;
  return LIBRE_SUR_LE_CANAL_DE_TEST || legendeMeritee() || (EST_TEST && legendeForcee());
}

/* --------------------------------------- la carriere qui se fissure */

// LA LEGENDE SE DECOUVRE (l'auteur, 19/12/2026) : « tu dois passer 30 fois le
// mode carriere classique pour acceder au mode carriere de legende. Et a chaque
// fois que tu te rapproches, le mode carriere classique se fissure et finit par
// casser et par faire decouvrir le mode carriere des legendes. » Avant d'etre
// decouverte, la Legende ne se montre pas : ni carte, ni compte. La carriere
// classique a son aspect de toujours, et chaque carriere gagnee y ajoute une
// fissure (screens/LegendeFissures.tsx). A la 30e, elle casse une fois pour
// toutes ; l'appareil retient qu'elle est decouverte.
const CLE_DECOUVERTE = 'sprinter_legende_decouverte_v1';
const CLE_FISSURES_VUES = 'sprinter_legende_fissures_vues_v1';
const CLE_ESSAI = 'sprinter_legende_fissures_essai';

/** La Legende a-t-elle deja casse la carriere classique sur cet appareil ? */
export function legendeDecouverte(): boolean {
  try { return localStorage.getItem(CLE_DECOUVERTE) === '1'; } catch { return false; }
}

export function marquerLegendeDecouverte(): void {
  try { localStorage.setItem(CLE_DECOUVERTE, '1'); } catch { /* sans stockage */ }
}

/**
 * L'ESSAI DES FISSURES, pour l'auteur sur le canal de test : `?fissures=12`
 * montre la carriere comme apres 12 victoires (et oublie la decouverte, pour
 * revoir la casse a 30) ; `?fissures=-1` rend le vrai compte. Retenu sur
 * l'appareil. Canal de test seulement : en production, rien ne s'y ouvre.
 */
export function fissuresDEssai(): number | null {
  if (!EST_TEST) return null;
  try {
    const q = new URLSearchParams(location.search).get('fissures');
    if (q !== null) {
      const n = Math.round(Number(q));
      if (Number.isFinite(n) && n >= 0) {
        if (localStorage.getItem(CLE_ESSAI) !== String(n)) {
          localStorage.setItem(CLE_ESSAI, String(n));
          localStorage.removeItem(CLE_DECOUVERTE);
          localStorage.removeItem(CLE_FISSURES_VUES);
          localStorage.removeItem(CLE_MESSAGE);   // et le message se relit
        }
      } else localStorage.removeItem(CLE_ESSAI);
    }
    const v = localStorage.getItem(CLE_ESSAI);
    return v === null ? null : Math.max(0, Number(v) || 0);
  } catch { return null; }
}

/** Combien de fissures porte la carriere classique (30 = elle casse). */
export function fissures(): number {
  return Math.min(CARRIERES_REQUISES, fissuresDEssai() ?? victoiresPourLaLegende());
}

/** Les fissures deja vues : les suivantes se dessinent sous les yeux du joueur. */
export function fissuresVues(): number {
  try { return Math.max(0, Number(localStorage.getItem(CLE_FISSURES_VUES)) || 0); } catch { return 0; }
}

export function retenirFissuresVues(n: number): void {
  try { localStorage.setItem(CLE_FISSURES_VUES, String(n)); } catch { /* sans stockage */ }
}

// OUVERTE A TOUS SUR LE CANAL DE TEST, le temps de l'essayer (l'auteur,
// 07/10/2026 : « ouvre la carriere legende dans le mode test pour que je
// puisse le tester »). La regle des 30 ne s'y voit donc pas.
// SUR LE CANAL DE TEST SEULEMENT (17/12/2026) : c'etait `true` en dur, du temps
// ou la Legende n'existait que la ; ouverte a tous, `true` l'aurait donnee a
// chaque joueur sans une carriere gagnee. `false` pour revoir, sur /test, la
// carte fermee et son compte.
const LIBRE_SUR_LE_CANAL_DE_TEST = EST_TEST;

/* ------------------------------------------------ le choix de l'onglet */

/** Les carrieres de l'onglet CARRIERE (TitleScreen.tsx) ; `athlete` : game/athlete/. */
export type ChoixCarriere = 'classique' | 'legende' | 'athlete';
