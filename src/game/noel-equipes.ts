// NOEL 2026 — LES QUATRE EQUIPES (23/11/2026). Les regles vivent dans
// worker/src/noel-equipes.js ; ce module ne fait que lire, voter, entrer,
// defier et envoyer. Le drapeau d'ouverture est NOEL_EQUIPES_OUVERT (canal.ts) : seul, le 7/12.

import { getDeviceId, getSavedName } from './leaderboard';
import { SprinterApp } from './engine';
import { jeuDe, jeuCourant } from './jeux';
import { allerAu } from './mondes';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type Candidat = { key: string; name: string; rang: number; ms: number; voix: number };
export type MembreEq = { key: string; name: string; fantomes: Record<string, number>; chef: boolean; a_couru: boolean };
export type EquipeNoel = {
  n: number; chef: string; chef_key: string; eliminee: number | null;
  scores: Record<string, number>; score: number; effectif: number; membres: MembreEq[];
  /** La place du chef : les demandes de duel en attente dans ce clan (worker, « la place du chef »). */
  pretendants?: Pretendant[];
};
export type Pretendant = { key: string; name: string; quand: number; echeance: number; couru: boolean };
/** ok, chef (c'est toi), deja (ta demande court), demain (une par jour), complet (6 deja), ferme (hors manche ou pause). */
export type PeutPretendre = 'ok' | 'chef' | 'deja' | 'demain' | 'complet' | 'ferme';
export type PlaceChef = { peut: PeutPretendre; pretendants: number; mienne: { quand: number; echeance: number; ms: number | null } | null };
/** Un changement de chef : `a` prend la place de `b` (forfait : `b` n'a pas couru de 200 m a temps). */
export type Couronne = { equipe: number; a: string; b: string; ms: number | null; chef_ms: number | null; quand: number; forfait: boolean };
export type FilEq = { manche: number; equipe: number; points: number; genre: 'ffa' | 'duel' | 'direct' | 'defense' | 'eliminee' | 'vainqueur'; a: string | null; b: string | null; ms: number | null; quand: number; epreuve: string | null };
export type TableauEq = {
  maintenant: number; phase: 'avant' | 'vote' | 'departage' | 'manche' | 'fini'; manche: number | null; pause: boolean;
  calendrier: { vote: number; voteFin: number; departageFin: number; manches: { n: number; debut: number; fin: number }[]; pause: { debut: number; fin: number } };
  regles: { candidats: number; chefs: number; duel: number; defense: number; direct?: number; epreuves: string[];
            pretendants?: number; duree_pretention?: number; epreuve_chef?: string };
  candidats: Candidat[]; mon_vote?: string | null;
  departage?: { places: number; egalite: (Candidat & { ms: number | null })[] };
  /** Phase 'departage' sans egalite : les equipes sont formees, le Serment est ouvert (worker, sermentOuvert). */
  serment?: boolean;
  equipes: EquipeNoel[];
  moi?: { equipe: number; fantomes: Record<string, number>; a_couru: boolean; place_chef?: PlaceChef;
    /** les fantomes deja affrontes aujourd'hui, par epreuve (un duel compte une fois par jour) */ affrontes?: Record<string, string[]> } | null;
  couronnes?: Couronne[];
  eliminations: { equipe: number; chef: string; points: number }[];
  vainqueur: { equipe: number; chef: string; points: number } | null;
  fil: FilEq[];
};

/* ---------------------------------------------------- qui ecoute le tableau */
const ecouteurs = new Set<() => void>();
export function ecouterEq(f: () => void) { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; }
function prevenir() { for (const f of [...ecouteurs]) { try { f(); } catch { /* */ } } }

export async function fetchTableau(): Promise<TableauEq> {
  const nom = (getSavedName() || '').trim();
  const q = new URLSearchParams({ device_id: getDeviceId() });
  if (nom) q.set('name', nom);
  const r = await fetch(`${API_BASE}/noel-equipes?${q}`);
  if (!r.ok) throw new Error(`noel-equipes ${r.status}`);
  return r.json();
}

/* LES EPISODES DE LA SERIE « Le Feu de l'Hiver » (worker/src/noel-equipes.js, EPISODES) : le serveur dit ce que
   ce joueur peut voir et ne sert la video qu'a qui y a droit — le clan d'origine encore en lice. */
export type AccesEpisode = 'ouvert' | 'bientot' | 'elimine' | 'vainqueur' | 'hors';
export type Episode = { n: number; ouvre: number; acces: AccesEpisode };
function qui() {
  const q = new URLSearchParams({ device_id: getDeviceId() });
  const nom = (getSavedName() || '').trim();
  if (nom) q.set('name', nom);
  return q;
}
export async function fetchEpisodes(): Promise<Episode[]> {
  const r = await fetch(`${API_BASE}/noel-equipes/episodes?${qui()}`);
  if (!r.ok) throw new Error(`episodes ${r.status}`);
  return ((await r.json()).episodes || []) as Episode[];
}
export function urlEpisode(n: number, fr: boolean) {
  const q = qui();
  q.set('n', String(n));
  q.set('lang', fr ? 'fr' : 'en');
  return `${API_BASE}/noel-equipes/episode?${q}`;
}

async function poster(chemin: string, corps: Record<string, unknown>) {
  try {
    const r = await fetch(`${API_BASE}/noel-equipes/${chemin}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: getDeviceId(), name: getSavedName(), ...corps }),
    });
    const d = await r.json().catch(() => ({}));
    if (r.ok) prevenir();
    return r.ok ? { ok: true as const, ...d } : { ok: false as const, error: String(d.error || 'reseau') };
  } catch { return { ok: false as const, error: 'reseau' }; }
}

export const voter = (cible: string) => poster('voter', { cible });
/** Entrer dans la Treve : `equipe` est le clan choisi (0..3), DEFINITIF (worker/src/noel-equipes.js, entrer). */
export const entrer = (equipe?: number) => poster('entrer', Number.isInteger(equipe) ? { equipe } : {});

/** Demander le duel pour la place du chef de son clan (6 pretendants au plus a la fois). */
export const pretendre = () => poster('pretendre', {});

/**
 * Courir le 200 m pour la place du chef : contre son fantome 200 m s'il en a un,
 * seul sinon (le chrono attend alors que le chef pose le sien). Faux si le
 * fantome existe mais ne vient pas.
 */
export async function courirPourLaPlace(chef: string, aUnFantome: boolean): Promise<boolean> {
  if (!aUnFantome) {
    (SprinterApp as any).startOneShot(['200s'], { levelIdx: 4, noelEquipes: { cible: null, chef: true } });
    return true;
  }
  try {
    const r = await fetch(`${API_BASE}/noel-equipes/fantome?cible=${encodeURIComponent(chef)}&epreuve=200s`);
    if (!r.ok) return false;
    const f = await r.json();
    if (!Array.isArray(f.trace) || f.trace.length < 2) return false;
    (SprinterApp as any).startOneShot(['200s'], {
      levelIdx: 4, ghosts: [f.trace], ghostSplits: [f.ms / 1000], ghostName: f.name, ghostTime: f.ms / 1000,
      etiquette: 'fantome', noelEquipes: { cible: null, chef: true },
    });
    return true;
  } catch { return false; }
}

/** Les epreuves en salle du jeu de Noel, et leur nom a l'ecran. */
export const EPREUVES_NOEL = ['60', '200s', '400s', '60h'] as const;
export const NOM_EPREUVE: Record<string, { fr: string; en: string }> = {
  '60': { fr: '60 m', en: '60 m' }, '200s': { fr: '200 m', en: '200 m' },
  '400s': { fr: '400 m', en: '400 m' }, '60h': { fr: '60 m haies', en: '60 m hurdles' },
};

/** Courir sans cible : points du barème et nouveau fantome dans l'epreuve. */
export function courir(epreuve: string) {
  (SprinterApp as any).startOneShot([epreuve], { levelIdx: 4, noelEquipes: { cible: null } });
}

/** Le 200 m en salle du departage des chefs. */
export function courirDepartage() {
  (SprinterApp as any).startOneShot(['200s'], { levelIdx: 4, noelEquipes: { cible: null } });
}

/** Defier le fantome d'un joueur d'une autre equipe. Faux si le fantome n'est pas venu. */
export async function defier(nom: string, epreuve: string): Promise<boolean> {
  try {
    const r = await fetch(`${API_BASE}/noel-equipes/fantome?cible=${encodeURIComponent(nom)}&epreuve=${encodeURIComponent(epreuve)}`);
    if (!r.ok) return false;
    const f = await r.json();
    if (!Array.isArray(f.trace) || f.trace.length < 2) return false;
    (SprinterApp as any).startOneShot([epreuve], {
      levelIdx: 4, ghosts: [f.trace], ghostSplits: [f.ms / 1000], ghostName: f.name, ghostTime: f.ms / 1000,
      etiquette: 'fantome', noelEquipes: { cible: f.name },
    });
    return true;
  } catch { return false; }
}

/**
 * Un duel EN DIRECT contre un joueur d'une autre equipe : le vainqueur rapporte
 * le double d'un duel de fantome (worker/src/noel-equipes.js, noterDirect). Le
 * salon est celui de l'accueil (LivePanel) : on lui demande d'ouvrir une piste
 * a deux sur l'epreuve choisie.
 */
export const DEMANDE_DIRECT_NOEL = 'sprinter:noel-direct';
let enAttente: { epreuve: string; quand: number } | null = null;
/**
 * La demande pas encore servie. Le changement de monde remonte l'accueil : le
 * salon qui la sert est celui dont le jeu court l'epreuve, pas forcement le
 * premier monte. Perimee au bout de 20 s : elle n'ouvre pas une piste plus tard.
 */
export function demandeDirect(): string | null {
  if (enAttente && Date.now() - enAttente.quand > 20_000) enAttente = null;
  return enAttente ? enAttente.epreuve : null;
}
export function servirDemandeDirect() { enAttente = null; }
export function demanderDuelDirect(epreuve: string) {
  // Le salon ne court que les epreuves du jeu courant : le 60 m haies demande
  // Hurdlers, les autres Sprinter. On change de monde d'abord ; le salon garde
  // la demande et ouvre la piste des que ses epreuves sont celles du bon jeu.
  const jeu = jeuDe(epreuve);
  if (jeuCourant() !== jeu) allerAu(jeu === 'hurdlers' ? 'hurdlers' : 'sprinter');
  // Le salon vit dans l'onglet DEFI de l'accueil : l'accueil y passe a
  // l'evenement, et le salon, monte apres coup, retrouve la demande ici.
  enAttente = { epreuve, quand: Date.now() };
  window.dispatchEvent(new CustomEvent(DEMANDE_DIRECT_NOEL, { detail: { epreuve } }));
}

/* ------------------------------------------------- le retour dans la Treve
   Une course lancee depuis l'ecran de la Treve y ramene. Le drapeau vit ici et
   non dans NoelEquipes.tsx (charge a la demande) : l'accueil le lit a chaque
   retour. Le 60 m haies se court dans Hurdlers, dont l'accueil ne montre pas la
   banderole de Noel : l'accueil repasse d'abord a Sprinter (signale par
   l'auteur, 10/12/2026 : « le retour se fait dans le menu des haies »). */
let retourTreve = false;
export function demanderRetourTreve() { retourTreve = true; }
export function retourTreveAttendu() { return retourTreve; }
/** La banderole l'a servi : l'ecran de la Treve est rouvert. */
export function retourTreveServi() { retourTreve = false; }

/* ------------------------------------------------- le verdict d'une course */
export type VerdictEq = {
  ms: number; epreuve?: string; departage?: boolean; meilleur?: number;
  niveau?: string | null; ffa?: number; gain?: number;
  duel?: null | { cible: string; cible_ms: number; gagne: boolean; compte: boolean; points: number };
  /** Le duel pour la place du chef : gagne, perdu, attente (le chef n'a pas de 200 m), deja (essai deja couru). */
  chef?: null | { etat: 'gagne' | 'perdu' | 'attente' | 'deja'; chef: string; chef_ms: number | null; ms: number | null; echeance?: number };
  error?: string;
};
/** Le dernier verdict, pour l'ecran qui se rouvre apres la course. */
export let dernierVerdict: VerdictEq | null = null;
export function oublierVerdict() { dernierVerdict = null; }

/** Une course de Noel vient de finir (engine.ts). Jamais bloquant. */
export async function envoyerCourse(race: string, tempsS: number, trace: number[], cible: string | null, chef = false) {
  if (!getSavedName() || !trace.length) return;
  const ms = Math.round(tempsS * 1000);
  const d = await poster('course', { race_key: race, time_ms: ms, trace, ...(cible ? { cible } : {}), ...(chef ? { chef: true } : {}) });
  dernierVerdict = d.ok ? (d as unknown as VerdictEq) : { ms, error: d.error };
  prevenir();
}

/** 10 240 ms → « 10,24 ». */
export const secondes = (ms: number, fr = true) => { const s = (ms / 1000).toFixed(2); return fr ? s.replace('.', ',') : s; };
