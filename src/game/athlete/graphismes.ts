// Préférence propre à l'appareil. Elle ne suit ni le compte ni la sauvegarde de l'athlète.
export const MODES = ['auto', 'fluide', 'equilibre', 'detaille'] as const;
export type ModeGraphique = typeof MODES[number];
export type NiveauGraphique = Exclude<ModeGraphique, 'auto'>;

// Un seul décor, une seule direction artistique. Les profils ne décrivent que
// le coût technique du rendu. Aucun choix de modèle ou de palette ici.
export const PROFILS = {
  fluide:    { ratio: 1,   pixels: 650000,  lissage: false, ombres: 512,  interieur: 256 },
  equilibre: { ratio: 1.5, pixels: 1350000, lissage: true,  ombres: 1024, interieur: 512 },
  detaille:  { ratio: 2,   pixels: 2600000, lissage: true,  ombres: 2048, interieur: 1024 },
} as const;

export function recommander(memoire?: number, coeurs?: number): NiveauGraphique {
  if ((memoire && memoire <= 4) || (coeurs && coeurs <= 4)) return 'fluide';
  if (memoire && memoire >= 8 && coeurs && coeurs >= 8) return 'detaille';
  return 'equilibre';
}

const CLE = 'sprinter_graphismes_carriere_v1';
let secours: ModeGraphique | undefined;
export function lireGraphismes(): ModeGraphique {
  if (secours) return secours;
  try {
    const v = localStorage.getItem(CLE);
    return MODES.find(m => m === v) ?? 'auto';
  } catch { return 'auto'; }
}

export function choisirGraphismes(mode: ModeGraphique) {
  try { localStorage.setItem(CLE, mode); secours = undefined; }
  catch { secours = mode; }
}

export function niveauGraphique(mode = lireGraphismes()): NiveauGraphique {
  if (mode !== 'auto') return mode;
  const n = globalThis.navigator as (Navigator & {deviceMemory?: number}) | undefined;
  return recommander(n?.deviceMemory, n?.hardwareConcurrency);
}

export function profilGraphique(mode = lireGraphismes()) {
  const niveau = niveauGraphique(mode);
  return { niveau, ...PROFILS[niveau] };
}

// Borner aussi la surface du tampon sur les tablettes et les écrans pliables.
export function ratioRendu(profil: typeof PROFILS[NiveauGraphique], largeur: number, hauteur: number, densite: number) {
  return Math.min(densite || 1, profil.ratio, Math.sqrt(profil.pixels / Math.max(1, largeur * hauteur)));
}
