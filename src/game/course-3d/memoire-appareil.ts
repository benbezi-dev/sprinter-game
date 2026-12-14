// LA COURSE EN VRAIE 3D — le telephone a petite memoire (14/12/2026, perf mobile : « saturation RAM/VRAM sur les
// petits telephones, < 3 Go »).
//
// navigator.deviceMemory (Chromium, Android) arrondit la memoire vive a la puissance de deux inferieure et plafonne
// a 8 : un telephone de 2 ou 3 Go repond 2, un de 4 a 7 Go repond 4. PETITE_MEMOIRE vise donc les telephones qui
// repondent 2 ou moins. Safari ne donne pas la valeur : un iPhone n'est jamais range ici (il garde tout).
// Ce que la petite memoire change, et rien d'autre :
//   - la definition plafonne a 1,5 pixel par point a tous les paliers (paliers.ts, RATIO) — le plancher de 1,5
//     voulu pour les lignes de couloir (24/10) reste ;
//   - la foule lit son atlas en demi-definition (public.ts) : 4,7 Mo de memoire graphique au lieu de 18,8 ;
//   - la lumiere cuite de la salle se lit en 1024 px (salle-3d.ts) : 6,2 Mo au lieu de 35.
// ?memoire=petite force ce mode (pour le voir ou le mesurer), ?memoire=pleine l'ote.

const Q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(); } })();

export const TELEPHONE = (() => {
  try { return matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); } catch { return false; }
})();

export const PETITE_MEMOIRE = (() => {
  const force = Q.get('memoire');
  if (force === 'petite') return true;
  if (force === 'pleine') return false;
  const go = (globalThis.navigator as any)?.deviceMemory;
  return TELEPHONE && typeof go === 'number' && go <= 2;
})();
