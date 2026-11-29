// LES VRAIS JOUEURS DE LA CARRIERE D'ATHLETE (worker/src/athletes.js) : envoyer son record apres une
// course, et lire ceux des autres pour le classement (telephone.ts, `classement`, qui les mele aux inventes).
//
// L'envoi ne promet rien : sans pseudo reserve sur cet appareil, ou sans reseau, le serveur ne garde rien
// et la carriere continue comme avant. Le record part avec la TRACE de la course qui l'a fait : c'est elle
// que le serveur juge.

import { type Athlete, type Epreuve, categorie } from './regles';
import { type Echelle, type Reel } from './telephone';
import { regionDe, DEPARTEMENT_DEFAUT } from './departements';
import { getDeviceId, getSavedName } from '../leaderboard';

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

/** Ce qui range un athlete : sa categorie, son sexe, son departement et sa region. */
function rangement(a: Athlete) {
  const departement = a.departement || DEPARTEMENT_DEFAUT;
  return { categorie: categorie(a.age ?? 14)[0], sexe: a.apparence?.corps || 'f', departement, region: regionDe(departement) || 'NOR' };
}

/** Envoyer le record qu'on vient de battre, avec la trace de la course (en decimetres, tous les 0,08 s). */
export async function envoyerRecord(a: Athlete, epreuve: Epreuve, chronoS: number, trace: readonly number[] | null): Promise<'ok' | 'refuse' | 'reseau'> {
  const nom = getSavedName();
  if (!nom || !trace || trace.length < 2) return 'refuse';
  try {
    const r = await fetch(`${API_BASE}/athlete/record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device_id: getDeviceId(), name: nom, epreuve, chrono_ms: Math.round(chronoS * 1000), trace, ...rangement(a) }),
    });
    if (r.ok) { cache.clear(); return 'ok'; }
    return 'refuse';
  } catch { return 'reseau'; }
}

// Cinq minutes : assez pour ne pas redemander a chaque image de la ville, assez court pour voir arriver les autres.
const DUREE_CACHE = 5 * 60 * 1000;
const cache = new Map<string, { t: number; lignes: Reel[] }>();
const enVol = new Map<string, Promise<Reel[] | null>>();
// un echec (hors ligne, serveur absent) : on ne redemande pas avant une minute — la ville redessine sans cesse
const echecs = new Map<string, number>();
const cleDe = (a: Athlete, e: Epreuve, z: Echelle) => { const r = rangement(a); return `${e}|${r.categorie}|${r.sexe}|${z}|${z === 'dep' ? r.departement : z === 'region' ? r.region : ''}`; };

/** Les vrais joueurs deja lus pour cette question, sans soi ; null si on ne les a pas encore. */
export function joueursEnCache(a: Athlete, e: Epreuve, z: Echelle): Reel[] | null {
  return cache.get(cleDe(a, e, z))?.lignes ?? null;
}

/** Lire les vrais joueurs (une fois toutes les cinq minutes par question). Sans reseau : null, on garde les inventes. */
export function chargerJoueurs(a: Athlete, e: Epreuve, z: Echelle): Promise<Reel[] | null> {
  const k = cleDe(a, e, z), c = cache.get(k);
  if (c && Date.now() - c.t < DUREE_CACHE) return Promise.resolve(c.lignes);
  if (enVol.has(k)) return enVol.get(k)!;
  if (Date.now() - (echecs.get(k) ?? 0) < 60 * 1000) return Promise.resolve(c?.lignes ?? null);
  const r = rangement(a), moi = (getSavedName() || '').trim().toLowerCase();
  const q = new URLSearchParams({ epreuve: e, categorie: r.categorie, sexe: r.sexe, echelle: z, ...(z === 'dep' ? { code: r.departement } : z === 'region' ? { region: r.region } : {}) });
  const p = fetch(`${API_BASE}/athlete/classement?${q}`)
    .then(x => (x.ok ? x.json() : null))
    .then((j: { lignes?: { nom: string; chrono_ms: number; departement: string; region: string }[] } | null) => {
      if (!j?.lignes) { echecs.set(k, Date.now()); return null; }
      // soi-meme : on court avec son record du telephone, pas avec celui du serveur
      const lignes = j.lignes.filter(l => l.nom.trim().toLowerCase() !== moi)
        .map(l => ({ nom: l.nom, temps: Math.round(l.chrono_ms / 10) / 100, departement: l.departement, region: l.region }));
      cache.set(k, { t: Date.now(), lignes });
      return lignes;
    })
    .catch(() => { echecs.set(k, Date.now()); return null; })
    .finally(() => enVol.delete(k));
  enVol.set(k, p);
  return p;
}
