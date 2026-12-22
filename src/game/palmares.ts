// LE PALMARES D'UN JOUEUR — `GET /champ/palmares`, voir `palmaresDe` cote worker.

const API_BASE = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';

/** Une medaille gagnee : quel championnat, quelle distance, quel jour. */
export type MedailleGagnee = {
  edition: string;
  echelon: 'national' | 'continental' | 'mondial';
  zone: string; zoneNom: string; zoneNomEn: string;
  /** « Championnat de France » — l'anglais se compose par `N.titreEdition`. */
  titre: string;
  epreuve: string;
  /** 1 or, 2 argent, 3 bronze. */
  place: number;
  obtenu_le: number;
};

/** Ses medailles, la plus recente d'abord ; `null` si le serveur ne repond pas. */
export async function chargerPalmares(nom: string): Promise<MedailleGagnee[] | null> {
  try {
    const r = await fetch(API_BASE + '/champ/palmares?name=' + encodeURIComponent(nom.trim().toLowerCase()));
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d.palmares) ? d.palmares : null;
  } catch { return null; }
}

/**
 * Le jour de la medaille, a l'heure de Paris comme le programme des courses :
 * une finale de dimanche soir ne doit pas dater du lundi vue de la Reunion.
 */
export function dateMedaille(ms: number, lang: string, court = false): string {
  return new Date(ms).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', {
    timeZone: 'Europe/Paris',
    day: court ? '2-digit' : 'numeric', month: court ? '2-digit' : 'long', year: 'numeric',
  });
}
