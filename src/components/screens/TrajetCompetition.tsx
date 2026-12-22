import type { DateJeu } from '@/game/athlete/calendrier-visuel';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BusFront, Car, SkipForward } from 'lucide-react';
import { dans } from '@/game/athlete/mots';
import { DUREE_TRAJET, filmer, planDuTrajet, type Vehicule } from '@/game/athlete/trajet-3d';

type Props = { date?:DateJeu; mode: Vehicule; club: string; course: string; onFin: () => void };

export function TrajetCompetition({ mode, club, course, onFin, date }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    progression = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState(0),
    [leger, setLeger] = useState(false);
  const fin = useRef(onFin),
    termine = useRef(false);
  fin.current = onFin;
  function passer() {
    if (termine.current) return;
    termine.current = true;
    fin.current();
  }
  useEffect(() => {
    const cible = canvas.current!;
    let film: ReturnType<typeof filmer> | undefined;
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      film = filmer(cible, mode, club, dans(['Entrée des athlètes', 'Athletes entrance']), date);
    } catch {
      setLeger(true);
    }
    let raf = 0,
      debut: number | undefined,
      precedent = -1;
    function animer(heure: number) {
      if (termine.current) return;
      debut ??= heure;
      const t = Math.min(1, (heure - debut) / (reduit ? 2400 : DUREE_TRAJET));
      const i = planDuTrajet(t);
      if (i !== precedent) setPlan(i);
      if (film && (!reduit || i !== precedent)) {
        try {
          film.dessiner(reduit ? [0, 0.49, 0.99][i] : t);
        } catch {
          film.detruire();
          film = undefined;
          setLeger(true);
        }
      }
      precedent = i;
      if (progression.current) progression.current.style.transform = 'scaleX(' + t + ')';
      if (t >= 1) passer();
      else raf = requestAnimationFrame(animer);
    }
    raf = requestAnimationFrame(animer);
    return () => {
      cancelAnimationFrame(raf);
      film?.detruire();
    };
  }, [mode, club]);
  const Icone = mode === 'bus' ? BusFront : Car;
  const lieu = [
    dans(['Parc des sports · Val-de-Reuil', 'Sports park · Val-de-Reuil']),
    dans(['En route · Vallée de l’Eure', 'On the road · Eure Valley']),
    dans(['Arrivée · Entrée des athlètes', 'Arrival · Athletes entrance']),
  ][plan];
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={course}
      className="fixed inset-0 z-[120] bg-[#102e36] text-white select-none overflow-hidden"
    >
      <canvas ref={canvas} className="block h-full w-full" />
      {leger && (
        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1a636a] to-[#092437]">
          <Icone size={92} strokeWidth={1.3} />
        </div>
      )}
      <div
        className="absolute inset-0 flex flex-col justify-between px-[max(5vw,env(safe-area-inset-left),env(safe-area-inset-right))] pt-[max(3vh,env(safe-area-inset-top))] pb-[max(5vh,env(safe-area-inset-bottom))]"
        style={{ background: 'linear-gradient(#071427a8, transparent 26%,transparent 60%,#031421f5)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2 items-center min-w-0">
            <Icone size={23} className="shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-black uppercase tracking-widest">
                {mode === 'bus' ? 'BenbeVoyage' : 'Benbezi'}
              </p>
              {mode === 'bus' && <p className="text-xs truncate">{club}</p>}
            </div>
          </div>
          <button
            autoFocus
            style={{ outlineOffset: 3 }}
            onClick={passer}
            className="shrink-0 flex gap-2 items-center min-h-11 px-4 rounded-full text-sm font-bold bg-black/50 hover:bg-black/70"
          >
            {dans(['Passer', 'Skip'])}
            <SkipForward size={15} />
          </button>
        </div>
        <div>
          <p className="font-black text-[clamp(10px,1.3vw,15px)] tracking-[.16em] uppercase text-[#89f0be]">{lieu}</p>
          <h2 className="font-display font-black uppercase leading-tight my-[1vh] text-[clamp(19px,3.8vw,46px)]">
            {course}
          </h2>
          <div className="relative mt-[2vh] bg-white/25 h-[3px]">
            <div className="h-full origin-left bg-[#89f0be]" ref={progression} />
            {[34, 68].map((x) => (
              <i key={x} className="absolute top-0 h-full w-1 bg-[#031421]" style={{ left: x + '%' }} />
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
