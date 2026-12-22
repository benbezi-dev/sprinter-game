// LA VIE D'UNE CARRIERE (lot 4 de l'audit du 14/11) — le reve qu'on poursuit,
// et la fin : le corps qui vieillit apres 30 ans, la retraite, la vitrine.
//
// LES ASPIRATIONS (docs/carriere-athlete.md, « aspirations ») : un but choisi
// a la creation, trois paliers. Un palier rend du moral et un message, jamais
// des stats (le bonus de carriere reste <= 0,1 s, regles.ts).
//
// LA VITRINE garde le resume de chaque carriere finie, sous sa propre cle
// (sprinter_athlete_vitrine_v1, sauvee avec le profil : profil-fusion.js).

import { type Athlete, type Statut, statutDe, noter, borne, piece, COMPETITIONS, NATIONAL, METIERS, metierDe } from './regles';
import { envoyer } from './telephone';
import { GARDE_ROBE_DE_DEPART, tenue } from './garde-robe';

type Texte = [string, string];
export type AspirationId = 'sommet' | 'travail' | 'vivre';
export type Aspiration = { id: AspirationId; nom: Texte; phrase: Texte; paliers: { nom: Texte; atteint: (a: Athlete) => boolean }[] };

/** Un podium (ou mieux) au championnat `niveau`, hors meetings. */
const podium = (a: Athlete, niveau: number, place = 3) => a.palmares.some(p => !p.meeting && p.niveau >= niveau && p.place <= place);
/** La categorie (regles.ts, statutDe) : 1 est la meilleure. */
const auMoins = (a: Athlete, st: Statut) => statutDe(a) <= st;

export const ASPIRATIONS: Aspiration[] = [
  { id: 'sommet', nom: ['Aller au sommet', 'Reach the top'], phrase: ['Les titres, rien d’autre.', 'Titles, nothing else.'], paliers: [
    { nom: ['Un podium aux France', 'A national podium'], atteint: a => podium(a, NATIONAL) },
    { nom: ['Un podium à l’Europe', 'A European podium'], atteint: a => podium(a, NATIONAL + 1) },
    { nom: ['Champion·ne du monde', 'World champion'], atteint: a => podium(a, NATIONAL + 2, 1) },
  ] },
  { id: 'travail', nom: ['Le travail paie', 'Hard work pays'], phrase: ['Ne jamais rater une séance.', 'Never miss a session.'], paliers: [
    { nom: ['50 séances', '50 sessions'], atteint: a => (a.seances ?? 0) >= 50 },
    { nom: ['150 séances', '150 sessions'], atteint: a => (a.seances ?? 0) >= 150 },
    { nom: ['400 séances', '400 sessions'], atteint: a => (a.seances ?? 0) >= 400 },
  ] },
  { id: 'vivre', nom: ['Vivre de son sport', 'Live off your sport'], phrase: ['Que l’athlé paie les factures.', 'Let athletics pay the bills.'], paliers: [
    { nom: ['Un club ou un sponsor (catégorie 3)', 'A club or a sponsor (category 3)'], atteint: a => auMoins(a, 3) },
    { nom: ['Sponsor et France (catégorie 2)', 'Sponsor and nationals (category 2)'], atteint: a => auMoins(a, 2) },
    { nom: ['Pro : tu vis du sport (catégorie 1)', 'Pro: you live off sport (category 1)'], atteint: a => auMoins(a, 1) },
  ] },
];
export const aspiration = (id?: string | null) => ASPIRATIONS.find(x => x.id === id) || null;

/**
 * Les paliers nouvellement atteints : moral, message, journal. Un palier n'est jamais repris
 * (la categorie peut redescendre, le palier reste). Rend le nombre de paliers gagnes a l'instant.
 */
export function suivreAspiration(a: Athlete): number {
  const asp = aspiration(a.aspiration);
  if (!asp || a.retraite) return 0;
  let n = 0;
  while ((a.paliers ?? 0) < asp.paliers.length && asp.paliers[a.paliers ?? 0].atteint(a)) {
    const p = asp.paliers[a.paliers ?? 0];
    a.paliers = (a.paliers ?? 0) + 1;
    a.moral = borne(a.moral + 15, 0, 100);
    const fin = a.paliers === asp.paliers.length;
    noter(a, `Aspiration « ${asp.nom[0]} » : ${p.nom[0]}${fin ? ' — rêve accompli !' : ''}`, `Aspiration “${asp.nom[1]}”: ${p.nom[1]}${fin ? ' — dream achieved!' : ''}`);
    envoyer(a, 'maman', fin ? [`Tu l’as fait. « ${asp.nom[0]} » : on est tellement fiers de toi.`, `You did it. “${asp.nom[1]}”: we’re so proud of you.`]
      : [`${p.nom[0]} ! Une étape de plus vers ton rêve.`, `${p.nom[1]}! One step closer to your dream.`]);
    n++;
  }
  return n;
}

/* ------------------------------------------------------------ la fin de carriere */

/** L'age ou l'on peut raccrocher, et celui ou le corps decide. */
export const AGE_RETRAITE = 30, AGE_FIN = 40;
export const peutRaccrocher = (a: Athlete) => !a.retraite && (a.age ?? 14) >= AGE_RETRAITE;

/**
 * Le corps vieillit, a chaque anniversaire passe 30 ans : -2 % par annee au-dessus de 30 sur chaque
 * qualite (31 ans -2 %, 35 ans -10 %). A 40 ans, la carriere s'arrete. Appele au changement d'age
 * (regles.ts, finirLaSemaine).
 */
export function vieillir(a: Athlete) {
  const age = a.age ?? 14;
  if (age > AGE_RETRAITE) {
    const f = 1 - 0.02 * (age - AGE_RETRAITE);
    for (const k of Object.keys(a.stats) as (keyof Athlete['stats'])[]) a.stats[k] = Math.round(a.stats[k] * f * 10) / 10;
    noter(a, `${age} ans : le corps récupère moins vite (qualités −${Math.round((1 - f) * 100)} %).`, `${age}: the body recovers more slowly (qualities −${Math.round((1 - f) * 100)}%).`);
  }
  if (age >= AGE_FIN) raccrocher(a);
}

export function raccrocher(a: Athlete) {
  if (a.retraite) return;
  a.retraite = { s: a.semaine, age: a.age ?? 14 };
  noter(a, `Fin de carrière à ${a.age} ans.`, `Career over at ${a.age}.`);
}

/** Le resume d'une carriere finie, tel que la vitrine le garde. */
export type Trophee = {
  nee: number; nom: string; debut: number; fin: number; semaines: number;
  /** Les titres (1re place) par niveau de championnat (index de COMPETITIONS). */
  titres: Record<number, number>;
  /** Le plus haut championnat couru. */
  sommet: number;
  jeux: number; podiumsJeux: number;
  records: Athlete['records'];
  aspiration: AspirationId | null; paliers: number;
};

export function bilan(a: Athlete): Trophee {
  const titres: Record<number, number> = {};
  let sommet = 0;
  for (const p of a.palmares) {
    if (p.meeting) continue;
    sommet = Math.max(sommet, p.niveau);
    if (p.place === 1) titres[p.niveau] = (titres[p.niveau] || 0) + 1;
  }
  const jeux = a.jeux || [];
  const fin = a.retraite?.age ?? a.age ?? 14;
  return {
    nee: a.nee ?? 0, nom: a.nom, fin,
    // l'age au depart : une annee par saison de 36 semaines
    debut: fin - Math.floor((a.semaine - 1) / 36),
    semaines: a.semaine, titres, sommet: Math.min(sommet, COMPETITIONS.length - 1),
    jeux: jeux.length, podiumsJeux: jeux.filter(j => j.place <= 3).length,
    records: { ...(a.records || {}) }, aspiration: (a.aspiration as AspirationId) ?? null, paliers: a.paliers ?? 0,
  };
}

/* ------------------------------------------------------------ la vitrine */

export const CLE_VITRINE = 'sprinter_athlete_vitrine_v1';
export const VITRINE_MAX = 20;

export function vitrine(): Trophee[] {
  try { const v = JSON.parse(localStorage.getItem(CLE_VITRINE) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
/** Ranger la carriere dans la vitrine (une fois par carriere : la meme `nee` remplace). */
export function ranger(a: Athlete) {
  const t = bilan(a);
  const v = [t, ...vitrine().filter(x => x.nee !== t.nee)].slice(0, VITRINE_MAX);
  try { localStorage.setItem(CLE_VITRINE, JSON.stringify(v)); } catch { /* stockage plein : la carriere reste a l'ecran */ }
}

/* ------------------------------------------------------------ la serie quotidienne */

/**
 * LA SERIE (docs/carriere-athlete.md, tranche 5, point 1) : les jours REELS d'affilee ou l'on ouvre sa
 * carriere. Un GEL (un tous les 7 jours de serie, 2 au plus) couvre un jour manque. Les paliers J3, J7,
 * J30, J100, J365 donnent un cadeau : de l'argent, une tenue, des pointes — jamais des qualites.
 */
export const GELS_MAX = 2;
type Cadeau = { argent?: number; tenue?: string; materiel?: string; texte: Texte };
export const CADEAUX_SERIE: Record<number, Cadeau> = {
  3: { argent: 20, texte: ['3 jours d’affilée : 20 BC de côté.', '3 days in a row: 20 BC saved.'] },
  7: { tenue: 'survetement', texte: ['Une semaine sans lâcher : un survêtement offert.', 'A week without quitting: a free tracksuit.'] },
  30: { materiel: 'pointes1', texte: ['30 jours : des pointes offertes (ou leur prix si tu en as).', '30 days: free spikes (or their price if you have some).'] },
  100: { tenue: 'veste-jean', argent: 100, texte: ['100 jours : une veste et 100 BC.', '100 days: a jacket and 100 BC.'] },
  365: { argent: 365, texte: ['Un an, chaque jour. 365 BC et le respect de tout le stade.', 'A year, every day. 365 BC and the whole stadium’s respect.'] },
};
/** Le prochain palier de cadeau apres `n` jours (null au-dela de 365). */
export const prochainCadeau = (n: number) => Object.keys(CADEAUX_SERIE).map(Number).find(k => k > n) ?? null;

/** Le jour local, AAAA-MM-JJ. */
export const aujourdhui = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ecartJours = (de: string, a: string) => Math.round((Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 864e5);

/**
 * Pointer le jour `j` (a l'ouverture de la carriere). Rend ce qui s'est passe, ou null si le jour est deja
 * compte (ou si l'horloge recule : on ne retire rien).
 */
export function pointerLeJour(a: Athlete, j = aujourdhui()): null | { n: number; gels: number; perdue: number; cadeau: Cadeau | null } {
  if (a.retraite) return null;
  const s = a.serie;
  if (s && ecartJours(s.j, j) <= 0) return null;
  const ecart = s ? ecartJours(s.j, j) : Infinity;
  const manques = ecart - 1;
  let n: number, gels = s?.gels ?? 0, perdue = 0, utilises = 0;
  if (s && manques <= gels) { n = s.n + 1; gels -= manques; utilises = manques; }
  else { perdue = s?.n ?? 0; n = 1; gels = 0; }
  if (n % 7 === 0) gels = Math.min(GELS_MAX, gels + 1);
  const cadeau = CADEAUX_SERIE[n] || null;
  if (cadeau) {
    if (cadeau.argent) a.argent += cadeau.argent;
    if (cadeau.tenue && tenue(cadeau.tenue)) {
      const g = (a.garde ||= { possede: [...GARDE_ROBE_DE_DEPART.possede], porte: { ...GARDE_ROBE_DE_DEPART.porte } });
      if (!g.possede.includes(cadeau.tenue)) g.possede.push(cadeau.tenue);
    }
    // deja des pointes : leur prix, plutot qu'une paire moins bonne
    if (cadeau.materiel) { if (a.materiel.some(m => m.startsWith('pointes'))) a.argent += piece(cadeau.materiel)?.prix ?? 0; else a.materiel.push(cadeau.materiel); }
    a.moral = borne(a.moral + 5, 0, 100);
    noter(a, `Série de ${n} jours : ${cadeau.texte[0]}`, `${n}-day streak: ${cadeau.texte[1]}`);
  }
  if (perdue > 1) noter(a, `Série perdue après ${perdue} jours. On repart.`, `Streak lost after ${perdue} days. Starting over.`);
  if (utilises) noter(a, `Un gel a sauvé ta série (${utilises} jour${utilises > 1 ? 's' : ''} manqué${utilises > 1 ? 's' : ''}).`, `A freeze saved your streak (${utilises} missed day${utilises > 1 ? 's' : ''}).`);
  a.serie = { n, j, gels, record: Math.max(s?.record ?? 0, n), total: (s?.total ?? s?.n ?? 0) + 1, gain: cadeau ? cadeau.texte : null };
  return { n, gels, perdue, cadeau };
}

/* ------------------------------------------------------------ l'XP et les niveaux */

/**
 * L'XP (docs/carriere-athlete.md, tranche 5, point 1) se LIT dans ce qui est deja garde : les seances,
 * les courses, les jours de serie, les paliers du reve. Rien a synchroniser de plus, rien a tricher :
 * deux telephones qui fusionnent la carriere (profil-fusion.js) tombent sur la meme XP.
 * Chaque niveau ouvre une chose — une tenue, ou de l'argent —, jamais des qualites.
 */
export const XP = { seance: 10, course: 20, podium: 15, victoire: 30, jour: 5, palier: 50 };
export function xpDe(a: Athlete): number {
  let x = (a.xpDefis ?? 0) + (a.seances ?? 0) * XP.seance + (a.serie?.total ?? a.serie?.n ?? 0) * XP.jour + (a.paliers ?? 0) * XP.palier;
  for (const p of a.palmares) x += XP.course + (p.place === 1 ? XP.victoire : p.place <= 3 ? XP.podium : 0);
  return x;
}
export type NiveauXp = { nom: Texte; xp: number; tenue?: string; argent?: number };
export const NIVEAUX_XP: NiveauXp[] = [
  { nom: ['Benjamin', 'Benjamin'], xp: 0 },
  { nom: ['Minime', 'Minime'], xp: 150, tenue: 'polo-bermuda' },
  { nom: ['Cadet', 'Cadet'], xp: 500, tenue: 'tshirt-cuissard' },
  { nom: ['Junior', 'Junior'], xp: 1200, tenue: 'chemise-chino' },
  { nom: ['Espoir', 'Espoir'], xp: 2500, tenue: 'wax' },
  { nom: ['Senior', 'Senior'], xp: 5000, tenue: 'veste-jean' },
  { nom: ['Élite', 'Elite'], xp: 10000, argent: 500 },
];
export const niveauXpDe = (xp: number) => NIVEAUX_XP.reduce((n, v, i) => (xp >= v.xp ? i : n), 0);
/** L'XP gagnee depuis le debut de la semaine de jeu (remise a zero quand la semaine tourne : carriere.ts). */
export const xpDeLaSemaine = (a: Athlete) => Math.max(0, xpDe(a) - (a.xpDebut ?? xpDe(a)));
export const nouvelleSemaineXp = (a: Athlete) => { a.xpDebut = xpDe(a); };

/** Ce que le niveau `i` ouvre, en clair. */
export function deblocage(i: number): Texte | null {
  const v = NIVEAUX_XP[i];
  const t = v.tenue ? tenue(v.tenue) : null;
  if (t) return [`Tenue offerte : ${t.nom[0]}`, `Free outfit: ${t.nom[1]}`];
  if (v.argent) return [`${v.argent} BC de prime`, `${v.argent} BC bonus`];
  return null;
}

/**
 * Fêter les niveaux nouvellement atteints : la tenue (ou son prix si on l'a deja), le message du club.
 * Une vieille sauvegarde (sans `niveauXp`) prend son niveau sans recevoir d'un coup tous les cadeaux.
 * Rend les niveaux gagnes.
 */
export function suivreNiveau(a: Athlete): number[] {
  const n = niveauXpDe(xpDe(a));
  if (a.niveauXp === undefined) { a.niveauXp = n; return []; }
  const gagnes: number[] = [];
  while (a.niveauXp < n) {
    const i = ++a.niveauXp, v = NIVEAUX_XP[i];
    if (v.tenue && tenue(v.tenue)) {
      const g = (a.garde ||= { possede: [...GARDE_ROBE_DE_DEPART.possede], porte: { ...GARDE_ROBE_DE_DEPART.porte } });
      if (g.possede.includes(v.tenue)) a.argent += tenue(v.tenue)!.prix; else g.possede.push(v.tenue);
    }
    if (v.argent) a.argent += v.argent;
    a.moral = borne(a.moral + 10, 0, 100);
    const d = deblocage(i);
    noter(a, `Niveau ${v.nom[0]} !${d ? ` ${d[0]}.` : ''}`, `Level ${v.nom[1]}!${d ? ` ${d[1]}.` : ''}`);
    envoyer(a, 'club', [`Tu passes ${v.nom[0]}. Le club est fier de toi.`, `You reach ${v.nom[1]}. The club is proud of you.`]);
    gagnes.push(i);
  }
  return gagnes;
}

/* ------------------------------------------------------------ les filieres a echelons */

/**
 * LES FILIERES (docs/carriere-athlete.md, tranche 5, point 5), comme les carrieres de Lagos Life : au club, de la
 * nouvelle recrue au capitaine ; pour un adulte, le metier (regles.ts, METIERS). On monte en faisant — des seances
 * avec le groupe, du temps avec lui, des jours de travail —, jamais au hasard. Un echelon donne du moral, de
 * l'argent, un titre ; jamais de qualites. Un echelon fete le reste, meme si le lien avec le club retombe.
 */
export type EchelonClub = { nom: Texte; seances: number; lien: number; age?: number; podium?: boolean; argent?: number; dit: Texte };
export const ECHELONS_CLUB: EchelonClub[] = [
  { nom: ['Nouvelle recrue', 'New recruit'], seances: 0, lien: -100, dit: ['La licence est signée. Tout reste à prouver.', 'Licence signed. Everything still to prove.'] },
  { nom: ['Membre du groupe', 'Squad member'], seances: 15, lien: 10, dit: ['On te garde une place à l’échauffement.', 'They save you a spot in the warm-up.'] },
  { nom: ['Pilier du groupe', 'Squad stalwart'], seances: 45, lien: 25, argent: 50, dit: ['Le groupe compte sur toi. Prime du club : 50 BC.', 'The squad counts on you. Club bonus: 50 BC.'] },
  { nom: ['Mentor des jeunes', 'Youth mentor'], seances: 90, lien: 40, age: 16, argent: 80, dit: ['Les benjamins t’écoutent. Prime du club : 80 BC.', 'The young ones listen to you. Club bonus: 80 BC.'] },
  { nom: ['Capitaine', 'Captain'], seances: 150, lien: 55, podium: true, argent: 150, dit: ['Le brassard est à toi. Prime du club : 150 BC.', 'The armband is yours. Club bonus: 150 BC.'] },
];

/** Ce qu'il faut pour l'echelon `i` du club : chaque condition, ou l'on en est, ce qu'il faut. */
export function conditionsClub(a: Athlete, i: number): { t: Texte; v: number; max: number }[] {
  const e = ECHELONS_CLUB[i];
  const r: { t: Texte; v: number; max: number }[] = [{ t: ['Séances au club', 'Club sessions'], v: a.seancesClub ?? 0, max: e.seances }];
  if (e.lien > -100) r.push({ t: ['Lien avec le club', 'Bond with the club'], v: a.relations.club, max: e.lien });
  if (e.age) r.push({ t: ['Âge', 'Age'], v: a.age ?? 14, max: e.age });
  if (e.podium) r.push({ t: ['Un podium', 'A podium'], v: a.palmares.some(p => p.place <= 3) ? 1 : 0, max: 1 });
  return r;
}
export const echelonClub = (a: Athlete) => a.echelons?.club ?? 0;

/** Fêter les echelons nouvellement atteints, au club et au travail. Rend ce qui a ete dit. */
export function suivreFilieres(a: Athlete): Texte[] {
  const e = (a.echelons ||= { club: 0, metier: 0 }), dits: Texte[] = [];
  while (a.club && e.club + 1 < ECHELONS_CLUB.length && conditionsClub(a, e.club + 1).every(c => c.v >= c.max)) {
    const x = ECHELONS_CLUB[++e.club];
    if (x.argent) a.argent += x.argent;
    a.moral = borne(a.moral + 8, 0, 100);
    noter(a, `Au club : ${x.nom[0]}. ${x.dit[0]}`, `At the club: ${x.nom[1]}. ${x.dit[1]}`);
    envoyer(a, 'club', [`Tu deviens ${x.nom[0]}. ${x.dit[0]}`, `You become ${x.nom[1]}. ${x.dit[1]}`]);
    dits.push(x.nom);
  }
  while (e.metier < metierDe(a)) {
    const m = METIERS[++e.metier];
    a.moral = borne(a.moral + 8, 0, 100);
    noter(a, `Au travail : ${m.nom[0]}. La journée paie ${m.salaire} BC.`, `At work: ${m.nom[1]}. A day now pays ${m.salaire} BC.`);
    envoyer(a, 'banque', [`Nouveau poste : ${m.nom[0]}. Ton salaire passe à ${m.salaire} BC par jour.`, `New position: ${m.nom[1]}. Your pay rises to ${m.salaire} BC a day.`]);
    dits.push(m.nom);
  }
  return dits;
}
