// LES RECORDS DU PAYS, DU CONTINENT, DU MONDE — ET DU STADE (9/12/2026).
//
// « Selon ton drapeau tu peux faire le record de ton pays, de ton continent et
// du monde, comme dans la vraie vie. Sur chaque stade doit etre indique le
// meilleur chrono effectue dessus et le nom du joueur. » (l'auteur)
//
// Le serveur tient tout (worker/src/records-monde.js) ; ce module fait trois
// choses cote jeu :
//   1. dire SUR QUEL STADE on court, pour que `/race` puisse en tenir le record ;
//   2. lire les records d'une course avant le depart — le panneau du stade
//      (course-3d/stade.ts) et le bandeau du depart (RecordsDepart.tsx) les
//      lisent dans `G.recordsCourse` ;
//   3. garder les titres que `/race` vient d'annoncer dans `G.titresCourse`,
//      et mettre aussitot le nouveau detenteur sur le panneau du stade.
//
// Les records du monde, du continent et du pays ne s'affichent PAS pendant la
// course : « dans un endroit ou il y a les records » (l'auteur, 10/12) — c'est
// l'onglet RECORDS du Top 500 (PanneauRecords.tsx). Pendant la course, seul le
// record du stade se montre, quand le stade est presente (RecordsCourse.tsx).

import { getSavedName, estEpreuveIndividuelle, type RaceKey } from './leaderboard';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

export type Zone = { nom: string; avec: string; nomEn: string };
export type Detenteur = { ms: number; nom: string; pays: string | null };
export type RecordZone = { code: string; zone: Zone | null; ms?: number; nom?: string; pays?: string | null };
export type RecordStade = { stade: string; ms?: number; nom?: string; pays?: string | null; le?: number };
export type RecordsCourse = {
  race: RaceKey;
  stade: string | null;
  monde: Detenteur | null;
  continent: RecordZone | null;
  pays: RecordZone | null;
  recordStade: RecordStade | null;
};
export type Titres = {
  race: RaceKey;
  ms: number;
  nom: string;
  pays: string | null;
  titres: ('monde' | 'continent' | 'pays')[];
  zones: { pays: Zone | null; continent: Zone | null };
  stade: { cle: string; ancien: Detenteur | null } | null;
  at: number;
};

const App = () => (globalThis as any).SprinterApp;

/**
 * Deux themes, un seul stade : l'edition Championnat de France d'Amsalem
 * habille le meme stade Bernard Amsalem. Son record est le sien.
 */
const MEME_STADE: Record<string, string> = { amsalemFrance: 'amsalem' };

/**
 * La cle du stade de la course en cours : celle du theme, comme la course 3D
 * la passe a `construireLeStade`. Le stade force par l'adresse (`?stade=`,
 * reglages.ts) l'emporte, comme dans la 3D : c'est celui qu'on voit.
 */
export function stadeDuMoment(): string | null {
  const A = App();
  if (!A || !A.THEMES) return null;
  const TH = A.THEMES;
  let cle: string | null = null;
  try {
    const force = new URLSearchParams(location.search).get('stade');
    if (force && TH[force]) cle = force;
  } catch { /* pas de location : harnais */ }
  if (!cle) {
    const brut = A.themeBrut ? A.themeBrut() : null;
    const b = (brut && brut.base) || brut;
    cle = Object.keys(TH).find(k => TH[k] === b) || null;
  }
  return cle ? (MEME_STADE[cle] || cle) : null;
}

/**
 * Le nom d'un stade, pour l'ecran. Les stades hors serie portent le leur
 * (sprinter-core.js, STADES_HORS_SERIE) ; les stades de la carriere n'en ont
 * pas — leurs etapes ont un nom de niveau (« Niveau national »), pas de lieu.
 */
const NOMS_CARRIERE: Record<string, [string, string]> = {
  day: ['Stade municipal', 'Municipal Stadium'],
  mondiaux: ['Stade des 0.Games', '0.Games Stadium'],
  cosmos: ['Stade Cosmos', 'Cosmos Stadium'],
  nuit: ['Stade de la Nuit étoilée', 'Starry Night Stadium'],
  salle: ['Stade couvert Jesse Owens', 'Jesse Owens Indoor Arena'],
  noel: ["Village de l'Étoile", 'Star Village'],
  halloween: ['Cimetière municipal', 'Town Cemetery'],
};
export function nomDuStade(cle: string | null | undefined): string {
  if (!cle) return '';
  const en = App()?.N?.getLang?.() === 'en' || (globalThis as any).SprinterI18N?.getLang?.() === 'en';
  const fixe = NOMS_CARRIERE[cle];
  if (fixe) return fixe[en ? 1 : 0];
  const hs = ((globalThis as any).SprinterCore?.STADES_HORS_SERIE || []) as any[];
  const s = hs.find(x => x.theme === cle);
  return (s && s.name) || cle;
}

/** « RECORD DE FRANCE », « RECORD D'EUROPE », « RECORD DU MONDE ». */
export function titreDuRecord(echelon: 'monde' | 'continent' | 'pays' | 'stade', zone?: Zone | null): string {
  const en = (globalThis as any).SprinterI18N?.getLang?.() === 'en';
  if (echelon === 'monde') return en ? 'WORLD RECORD' : 'RECORD DU MONDE';
  if (echelon === 'stade') return en ? 'STADIUM RECORD' : 'RECORD DU STADE';
  if (!zone) return en ? (echelon === 'pays' ? 'NATIONAL RECORD' : 'CONTINENTAL RECORD')
    : (echelon === 'pays' ? 'RECORD NATIONAL' : 'RECORD CONTINENTAL');
  return en ? `${zone.nomEn} RECORD`.toUpperCase() : `RECORD ${zone.avec}`.toUpperCase();
}

/** Le sigle, comme sur les tableaux d'affichage : WR, AR, NR... en francais RM, RC, RN. */
export function sigle(echelon: 'monde' | 'continent' | 'pays' | 'stade'): string {
  const en = (globalThis as any).SprinterI18N?.getLang?.() === 'en';
  return ({ monde: en ? 'WR' : 'RM', continent: en ? 'AR' : 'RC', pays: en ? 'NR' : 'RN', stade: en ? 'SR' : 'RS' })[echelon];
}

/** Le drapeau emoji d'un pays (comme drapeauDe d'Insignes.tsx, sans React : la 3D le peint aussi). */
export function drapeau(code?: string | null): string {
  const c = String(code || '').trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '';
  return String.fromCodePoint(0x1F1E6 + c.charCodeAt(0) - 65, 0x1F1E6 + c.charCodeAt(1) - 65);
}

export const secondes = (ms?: number | null) => (ms ? (ms / 1000).toFixed(2) : '—');

/**
 * Les records de la course qui va partir, ranges dans `G.recordsCourse`.
 *
 * Un seul appel par (epreuve, stade, nom) a la fois ; le resultat d'une course
 * precedente reste affiche jusqu'a ce que le nouveau arrive, puis le remplace.
 * Hors ligne : rien, et le panneau garde son accroche ordinaire.
 */
let enCours = '';
export function chargerRecordsCourse(race: RaceKey, stade: string | null = stadeDuMoment()) {
  if (!estEpreuveIndividuelle(race)) return;
  const nom = getSavedName();
  const cle = `${race}|${stade}|${nom}`;
  if (cle === enCours) return;
  enCours = cle;
  const q = new URLSearchParams({ race });
  if (nom) q.set('nom', nom);
  if (stade) q.set('stade', stade);
  fetch(`${API_BASE}/records?${q}`)
    .then(r => (r.ok ? r.json() : null))
    .then(d => {
      if (!d || d.error) return;
      const G = App()?.G;
      if (!G) return;
      G.recordsCourse = {
        race, stade,
        monde: d.monde || null,
        continent: d.continent || null,
        pays: d.pays || null,
        recordStade: d.stade || null,
      } as RecordsCourse;
    })
    .catch(() => { /* hors ligne : pas de records a montrer */ })
    .finally(() => { setTimeout(() => { if (enCours === cle) enCours = ''; }, 30000); });
}

/** Apres une course : on relira les records au prochain depart (ils ont pu bouger). */
export function oublierRecordsCourse() { enCours = ''; }

/**
 * `/race` vient de repondre : des titres ? Ils vont dans `G.titresCourse`. Et
 * le panneau du stade prend tout de suite le nouveau detenteur, sans attendre
 * un aller-retour.
 */
export function noterTitres(race: RaceKey, ms: number, nom: string, reponse: any) {
  const G = App()?.G;
  if (!G || !reponse) return;
  const titres = (reponse.titres && reponse.titres.titres) || [];
  const stade = reponse.record_stade || null;
  if (!titres.length && !stade) return;
  const rc0 = G.recordsCourse as RecordsCourse | undefined;
  G.titresCourse = {
    race, ms, nom,
    pays: (rc0 && rc0.race === race && rc0.pays && rc0.pays.code) || null,
    titres,
    zones: (reponse.titres && reponse.titres.zones) || { pays: null, continent: null },
    stade: stade ? { cle: stade.stade, ancien: stade.ancien || null } : null,
    at: Date.now(),
  } as Titres;
  const rc = G.recordsCourse as RecordsCourse | undefined;
  if (rc && rc.race === race) {
    const moi: Detenteur = { ms, nom, pays: (rc.pays && rc.pays.code) || null };
    if (stade && rc.stade === stade.stade) rc.recordStade = { stade: stade.stade, ...moi };
    if (titres.includes('monde')) rc.monde = moi;
    if (titres.includes('continent') && rc.continent) Object.assign(rc.continent, moi);
    if (titres.includes('pays') && rc.pays) Object.assign(rc.pays, moi);
    G.recordsCourse = { ...rc };
  }
  oublierRecordsCourse();
}

/** Tous les records d'une epreuve, pour l'onglet RECORDS du Top 500. */
export async function fetchTableauRecords(race: RaceKey) {
  const r = await fetch(`${API_BASE}/records/tableau?race=${race}`);
  if (!r.ok) throw new Error('indisponible');
  return r.json() as Promise<{
    epreuve: string;
    monde: Detenteur | null;
    continentaux: (Detenteur & { continent: string; zone: Zone | null })[];
    nationaux: (Detenteur & { pays: string; continent: string | null; zone: Zone | null })[];
    stades: (Detenteur & { stade: string; le: number })[];
  }>;
}
