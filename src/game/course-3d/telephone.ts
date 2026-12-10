// LA COURSE EN VRAIE 3D — la detection du telephone, partagee (10/12, fluidite des applis Capacitor).
//
// Un seul endroit pour dire « telephone » : paliers.ts (les paliers de qualite) et reglages.ts, scene.ts
// (l'anisotropie des textures) s'y fient. Module sans import, donc sans cycle.
//
// L'ANISOTROPIE AU TELEPHONE (10/12) : seize echantillons par texel, c'est de la lecture de texture en
// plus a chaque pixel, et les textes du stade et les herbes en prennent le plus. Quatre sur telephone,
// seize ailleurs. Choix non mesure sur un vrai telephone : a verifier a la mesure ?ips=1.

export const TELEPHONE = (() => {
  try { return matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); } catch { return false; }
})();

/** L'anisotropie des textures : 4 sur telephone, 16 ailleurs (10/12). */
export const ANISOTROPIE = TELEPHONE ? 4 : 16;
