// LA VIE D'UNE CARRIERE (lot 4 de l'audit du 14/11) — le reve qu'on poursuit,
// et la fin : le corps qui vieillit apres 30 ans, la retraite, la vitrine.
//
// LES ASPIRATIONS (docs/carriere-athlete.md, « aspirations ») : un but choisi
// a la creation, trois paliers. Un palier rend du moral et un message, jamais
// des stats (le bonus de carriere reste <= 0,1 s, regles.ts).
//
// LA VITRINE garde le resume de chaque carriere finie, sous sa propre cle
// (sprinter_athlete_vitrine_v1, sauvee avec le profil : profil-fusion.js).

import { type Athlete, type Statut, statutDe, noter, borne, piece, COMPETITIONS, NATIONAL } from './regles';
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
    { nom: ['50 séances', '50 sessions'], atteint: a => a.assiduite.faites >= 50 },
    { nom: ['150 séances', '150 sessions'], atteint: a => a.assiduite.faites >= 150 },
    { nom: ['400 séances', '400 sessions'], atteint: a => a.assiduite.faites >= 400 },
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
  3: { argent: 20, texte: ['3 jours d’affilée : 20 € de côté.', '3 days in a row: €20 saved.'] },
  7: { tenue: 'survetement', texte: ['Une semaine sans lâcher : un survêtement offert.', 'A week without quitting: a free tracksuit.'] },
  30: { materiel: 'pointes1', texte: ['30 jours : des pointes offertes (ou leur prix si tu en as).', '30 days: free spikes (or their price if you have some).'] },
  100: { tenue: 'veste-jean', argent: 100, texte: ['100 jours : une veste et 100 €.', '100 days: a jacket and €100.'] },
  365: { argent: 365, texte: ['Un an, chaque jour. 365 € et le respect de tout le stade.', 'A year, every day. €365 and the whole stadium’s respect.'] },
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
  a.serie = { n, j, gels, record: Math.max(s?.record ?? 0, n), gain: cadeau ? cadeau.texte : null };
  return { n, gels, perdue, cadeau };
}
