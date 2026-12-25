// LES DISTANCES DE LA LEGENDE : 100, 200 et 400 m (l'auteur, 23/12/2026 : « ouvre la carriere des legendes sur 200 m
// et 400 m » ; le 100 m seul avant). Les trois s'ouvrent ensemble, aux 10 carrieres gagnees. Memes lieux et memes
// boss ; chaque distance a ses chronos (DIFFICULTE, stades.ts) et sa memoire : la plus loin, les meilleurs temps et
// les Legendes accomplies (legende.ts).

export const EPREUVES = ['100', '200', '400'] as const;
export type Epreuve = typeof EPREUVES[number];

const CLE = 'sprinter_legende_epreuve_v1';
let choisie: Epreuve | null = null;   // sans stockage, le choix tient le temps de la visite
const estUne = (v: unknown): v is Epreuve => EPREUVES.includes(v as Epreuve);

/** La distance choisie sur le panneau de la Legende, retenue sur l'appareil (100 m au premier passage). */
export function epreuveChoisie(): Epreuve {
  if (!choisie) try { const v = localStorage.getItem(CLE); choisie = estUne(v) ? v : '100'; } catch { choisie = '100'; }
  return choisie as Epreuve;
}

export function choisirEpreuve(e: Epreuve): void {
  if (!estUne(e)) return;
  choisie = e;
  try { localStorage.setItem(CLE, e); } catch { /* sans stockage */ }
}
