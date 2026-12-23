import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/game/engine';
import { tempoDuMonde } from '@/game/tempo';
import { dureeFlash, FIN_IMPACT, impactsOuverts, type Impact } from '@/game/impact-parfait';
import { ImpactParfait } from './ImpactParfait';

/** Un geste parfait du sauteur : la poussee (depart, MONSTER KICK) ou la transition de l'elan (BEAST MODE). */
export type CoupSaut = { type: Impact; cle: number };

/**
 * LES ANNONCES DE SPRINTER, AU SAUTOIR (l'auteur, 23/12 : « ajoute monster kick pour une poussee parfaite et beast mode
 * pour une transition parfaite avant le saut »). Le meme lettrage, le meme mouvement que sur la piste
 * (ImpactParfait.tsx) ; seule l'horloge est ici : au 100 m le moteur la tient, au sautoir on compte le temps du monde,
 * qui ralentit a l'appel et en vol.
 */
export function ImpactSaut({ coup, onFin }: { coup: CoupSaut | null; onFin?: () => void }) {
  const [temps, setTemps] = useState(FIN_IMPACT);
  const pause = useRef(false), fini = useRef(onFin);
  fini.current = onFin;
  pause.current = !!useGameStore(s => s.paused);
  useEffect(() => {
    if (!coup) return;
    let id = 0, avant = performance.now(), t = 0;
    setTemps(0);
    const boucle = (la: number) => {
      const dt = Math.max(0, Math.min(0.1, (la - avant) / 1000)); avant = la;
      // (jamais plus lent que la moitie : le mot doit avoir fini quand le sauteur touche le sable)
      if (!pause.current) t += dt * Math.max(0.5, tempoDuMonde());
      setTemps(t);
      if (t < FIN_IMPACT) id = requestAnimationFrame(boucle); else fini.current?.();
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, [coup]);
  if (!coup || temps >= FIN_IMPACT || !impactsOuverts()) return null;
  return (
    <div className="absolute inset-x-0 top-[21%] flex justify-center">
      <ImpactParfait key={coup.cle} type={coup.type} reste={dureeFlash[coup.type] - temps} />
    </div>
  );
}
