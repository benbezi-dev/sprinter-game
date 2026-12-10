import { useEffect } from 'react';
import { SprinterApp } from '@/game/engine';

/**
 * LA MUSIQUE DU JEU SE TAIT PENDANT UNE VIDEO (l'auteur, 10/12/2026 : la musique de fond
 * tournait sous la video Sprinter, puis sous les episodes de la Treve des clans).
 *
 * L'accueil relance son morceau a chaque image : l'arreter ne tiendrait pas. On baisse donc a
 * zero le volume de la musique (`Audio_.gain`, le meme bouton que `retrait` dans sprinter-app.js)
 * tant qu'au moins une video est ouverte, et on le rend quand la derniere se ferme. Les
 * bruitages ne passent pas par lui : ils restent.
 */
const VOLUME_MUSIQUE = 0.34;   // sprinter-app.js, Audio_.preparer
let ouvertes = 0;

function regler(volume: number, delai: number) {
  const A = (SprinterApp as any).Audio_;
  const g = A && A.ctx && A.gain && A.gain.gain;
  if (!g) return;
  const t = A.ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(volume, t, delai);
}

/** A appeler dans le composant qui montre la video ; `actif` : la video est-elle a l'ecran ? */
export function useSourdineMusique(actif = true) {
  useEffect(() => {
    if (!actif) return;
    ouvertes++;
    regler(0, 0.08);
    return () => {
      ouvertes = Math.max(0, ouvertes - 1);
      if (!ouvertes) regler(VOLUME_MUSIQUE, 0.25);
    };
  }, [actif]);
}
