/**
 * SOIXANTE IMAGES PAR SECONDE, MEME SUR UN ECRAN A 120 HZ (etape 2 de la fluidite, 15/12/2026).
 *
 * `requestAnimationFrame` suit l'ecran : 120 rappels par seconde sur un telephone a 120 Hz (Galaxy,
 * Pixel, iPad Pro), 144 sur certains. Le jeu y faisait tout son travail a chaque rappel — logique,
 * course en 3D, calque 2D — soit deux fois plus qu'a 60 Hz, pour une image que l'oeil ne distingue
 * pas, et le telephone chauffait puis ralentissait (le regulateur de la 3D baissait alors les
 * reglages). Ici, on garde un rappel sur deux (sur trois a 240 Hz...) : l'image dessinee arrive a
 * intervalle regulier, cale sur l'ecran, et rien de ce qui est dessine ne change.
 *
 * LA PERIODE DE L'ECRAN SE MESURE, ELLE NE SE DEVINE PAS. La mediane des 120 derniers ecarts entre
 * rappels : quelques images en retard (ecarts doubles) ne la faussent pas — les rappels sautes ne coutent
 * presque rien, ils tombent a la cadence de l'ecran meme quand le jeu peine. Tant qu'on n'a pas 60
 * ecarts, ou si l'ecran est sous 100 Hz (60 Hz, 90 Hz), toutes les images sont dessinees, comme
 * avant. Le pas est choisi pour ne jamais tomber sous ~57 images : 2 a 120, 144 ou 165 Hz.
 *
 * Un ecran qui change de frequence en route (LTPO) ne pose pas de probleme : a 60 Hz reels, un pas
 * de 2 laisse passer chaque rappel (l'ecart depasse le seuil), et l'estimation suit.
 *
 * `?cadence=libre` dans l'adresse rend toutes les images, comme avant (comparaison sur telephone).
 */
const LIBRE = typeof location !== 'undefined' && /[?&]cadence=libre(&|$)/.test(location.search);
const CIBLE_MS = 1000 / 60;
const N = 120;

export type Cadence = (maintenant: number) => boolean;

/** Un cadenceur par boucle d'animation : rend vrai quand ce rappel doit dessiner une image. */
export function cadence60(): Cadence {
  const ecarts = new Float64Array(N), tri = new Float64Array(N);
  let n = 0, i = 0, depuis = 0;
  let precedent = -1;
  let periode = 0, pas = 1;
  let derniere = -Infinity;
  const estimer = () => {
    const s = tri.subarray(0, n);
    s.set(ecarts.subarray(0, n));
    s.sort();
    periode = s[Math.floor(n * 0.5)];
    pas = periode > 0 && 1000 / periode >= 100 ? Math.max(1, Math.floor(CIBLE_MS / periode + 0.15)) : 1;
  };
  return (maintenant: number) => {
    if (LIBRE) return true;
    if (precedent >= 0) {
      const e = maintenant - precedent;
      // (un onglet en veille, un rappel en double : hors mesure)
      if (e > 2 && e < 50) { ecarts[i] = e; i = (i + 1) % N; if (n < N) n++; }
    }
    precedent = maintenant;
    if (++depuis >= 30 && n >= 60) { depuis = 0; estimer(); }
    if (pas <= 1) { derniere = maintenant; return true; }
    const intervalle = pas * periode;
    if (maintenant - derniere < intervalle - periode * 0.5) return false;
    // (cale sur ce rappel-ci : ses instants suivent l'ecran. Ajouter l'intervalle estime derivait d'un rien a
    //  chaque image, et toutes les vingt-cinq images en laissait passer deux de suite)
    derniere = maintenant;
    return true;
  };
}
