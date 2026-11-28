// LA VIE D'UNE CARRIERE (lot 4 de l'audit du 14/11) — le reve qu'on poursuit,
// et la fin : le corps qui vieillit apres 30 ans, la retraite, la vitrine.
//
// LES ASPIRATIONS (docs/carriere-athlete.md, « aspirations ») : un but choisi
// a la creation, trois paliers. Un palier rend du moral et un message, jamais
// des stats (le bonus de carriere reste <= 0,1 s, regles.ts).
//
// LA VITRINE garde le resume de chaque carriere finie, sous sa propre cle
// (sprinter_athlete_vitrine_v1, sauvee avec le profil : profil-fusion.js).

import { type Athlete, type Statut, statutDe, noter, borne, COMPETITIONS, NATIONAL } from './regles';
import { envoyer } from './telephone';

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
