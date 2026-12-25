import React, { useEffect, useMemo, useRef, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { drapeauDe } from '@/components/Insignes';
import { tirageDesBoss } from '@/game/legende/legende';
import type { Lieu } from '@/game/legende/etapes';
import { mot, dans } from '@/game/legende/mots';
import { PORTRAITS } from './legende-commun';

/* ---------------------------------------------------------------------------
   QUI VA COURIR ? — la cinematique d'avant chaque etape de la Legende
   ---------------------------------------------------------------------------
   « Une cinematique avant chaque depart entre les boss pour savoir qui va courir » (l'auteur, 25/12/2026). Elle passe avant
   l'affiche, une fois par tirage (legende.ts, tirageAMontrer), et se passe d'une touche. Trois formes, une seule regle — un
   projecteur saute d'un boss a l'autre, de plus en plus lentement, et s'arrete :
     - trois ou quatre candidats (regional, national, mondial, l'Olympe) : il s'arrete sur UN, les autres s'eteignent ;
     - un seul (la plage, l'apotheose) : il sort du noir ;
     - Dion : dix boss, sept places. Il en retient sept un par un, le meneur en dernier ; trois restent dans le noir.
   Le tirage est deja fait quand elle commence : elle le montre, elle ne le decide pas.
--------------------------------------------------------------------------- */

type Pas = { a: number; vise: number | null; prend?: number; fin?: boolean };

/** Le deroule, en millisecondes : ou est le projecteur, qui est retenu, quand tout s'arrete. */
function deroule(n: number, partants: number[]): { pas: Pas[]; duree: number } {
  const pas: Pas[] = [];
  let a = 750;                                    // le titre d'abord
  if (n === 1) return { pas: [{ a: 700, vise: 0, prend: 0, fin: true }], duree: 3000 };
  if (partants.length === 1) {
    // il fait au moins trois tours et finit sur l'elu
    const K = 3 * n + 2, depart = (((partants[0] - (K - 1)) % n) + n) % n;
    for (let k = 0; k < K; k++) { pas.push({ a, vise: (depart + k) % n }); a += 75 + 300 * Math.pow(k / (K - 1), 2.6); }
    pas.push({ a: a + 60, vise: partants[0], prend: partants[0], fin: true });
    return { pas, duree: a + 2300 };
  }
  const pris = new Set<number>();
  partants.forEach((p, i) => {
    const meneur = i === partants.length - 1, libres = [...Array(n).keys()].filter(k => !pris.has(k) && k !== p);
    const sauts = meneur ? 6 : 2;
    for (let k = 0; k < sauts && libres.length; k++) { pas.push({ a, vise: libres[(k * 3 + i) % libres.length] }); a += meneur ? 90 + 38 * k : 85; }
    pris.add(p);
    pas.push({ a, vise: p, prend: p, fin: meneur });
    a += meneur ? 0 : 260;
  });
  return { pas, duree: a + 2700 };
}

const son = (nom: string, gain: number, rate = 1) => { try { (SprinterApp as any).Audio_.sfx(nom, { gain, rate }); } catch { /* muet */ } };

export function TirageDesBoss({ teinte, onFin }: { teinte: string; onFin: () => void }) {
  const { candidats, partants } = useMemo(tirageDesBoss, []);
  const plan = useMemo(() => deroule(candidats.length, partants.map(p => candidats.findIndex(c => c.boss === p.boss))), [candidats, partants]);
  const [i, setI] = useState(-1);
  const [large, setLarge] = useState(() => window.innerWidth > window.innerHeight);
  const surFin = useRef(onFin);
  surFin.current = onFin;

  useEffect(() => {
    const tourner = () => setLarge(window.innerWidth > window.innerHeight);
    window.addEventListener('resize', tourner);
    let minuteurs: number[] = [], parti = false;
    // les portraits d'abord (une seconde et demie au plus) : le projecteur ne s'arrete pas sur un cadre vide
    const partir = () => {
      if (parti) return;
      parti = true;
      plan.pas.forEach((p, k) => minuteurs.push(window.setTimeout(() => {
        setI(k);
        if (p.fin) son('go', 0.5, 0.6); else if (p.prend !== undefined) son('beep', 0.45, 0.8 + 0.06 * k); else son('tic', 0.5);
      }, p.a)));
      minuteurs.push(window.setTimeout(() => surFin.current(), plan.duree));
    };
    let reste = candidats.length;
    for (const c of candidats) {
      const im = new Image();
      im.onload = im.onerror = () => { if (--reste === 0) partir(); };
      im.src = PORTRAITS[c.boss] || '';
      if (!PORTRAITS[c.boss] && --reste === 0) partir();
    }
    minuteurs.push(window.setTimeout(partir, 1500));
    return () => { window.removeEventListener('resize', tourner); minuteurs.forEach(clearTimeout); minuteurs = []; parti = true; };
  }, [plan, candidats]);

  const pas = i >= 0 ? plan.pas[i] : null;
  const vise = pas ? pas.vise : null, fin = !!(pas && pas.fin);
  const pris = new Set(plan.pas.slice(0, i + 1).filter(p => p.prend !== undefined).map(p => p.prend as number));
  const n = candidats.length, reunis = partants.length > 1, elu = partants[partants.length - 1];
  const colonnes = reunis ? (large ? 5 : 2) : large ? n : 1;

  /** Un boss : son portrait dans le noir ; le projecteur l'allume, le tirage le garde. */
  const case_ = (l: Lieu, k: number) => {
    const garde = pris.has(k), allume = vise === k || garde, eteint = fin && !garde;
    // (un seul elu : les autres se retirent et lui laissent la place)
    const part = !reunis && n > 1 && fin ? (garde ? 6 : 0.55) : 1;
    const drapeau = drapeauDe(l.drapeau);
    return (
      <div key={l.boss} data-boss={l.boss} data-court={garde ? 'oui' : 'non'}
           className="relative overflow-hidden min-w-0 min-h-0 rounded-lg"
           style={{ flex: `${part} 1 0`, transition: 'flex 520ms cubic-bezier(.2,.9,.25,1), box-shadow 160ms',
                    boxShadow: allume ? `inset 0 0 0 3px ${teinte}, 0 0 34px ${teinte}88` : 'inset 0 0 0 1px rgba(255,255,255,0.09)',
                    background: allume ? `radial-gradient(90% 120% at 50% 40%, ${teinte}AA, #12070D 78%)` : '#0A070E' }}>
        {PORTRAITS[l.boss] && (
          <img src={PORTRAITS[l.boss]} alt="" draggable={false}
               className="absolute inset-0 w-full h-full"
               style={{ objectFit: 'cover', objectPosition: '50% 12%',
                        filter: allume ? 'none' : `brightness(${eteint ? 0.12 : 0.26}) saturate(0.25)`,
                        transform: allume ? 'scale(1.06)' : 'scale(1)', transition: 'filter 110ms linear, transform 420ms ease-out' }} />
        )}
        <div className="absolute inset-x-0 bottom-0 pt-6 pb-1.5 px-2 text-left"
             style={{ background: 'linear-gradient(to top, rgba(4,2,8,0.9), rgba(4,2,8,0))', opacity: eteint ? (reunis ? 0.35 : 0) : allume ? 1 : 0.62, transition: 'opacity 160ms' }}>
          <div className={`font-black font-display uppercase leading-[0.95] text-white truncate ${
                !reunis && (garde || n === 1) && fin ? 'text-4xl md:text-6xl' : reunis ? '' : 'text-xl md:text-2xl'}`}
               style={reunis ? { fontSize: large ? 'min(1.65vw, 24px)' : 'min(3.6vw, 24px)' } : undefined}>
            {drapeau && <span className="mr-1.5">{drapeau}</span>}{l.boss}
          </div>
          {!reunis && garde && fin && (
            <div className="text-base md:text-xl font-black italic" style={{ color: teinte }}>« {dans(l.surnom).toUpperCase()} »</div>
          )}
          {reunis && fin && l.boss === elu.boss && (
            <div className="text-[10px] md:text-xs font-bold truncate" style={{ color: '#FFD9A0' }}>{mot('mene')}</div>
          )}
        </div>
      </div>
    );
  };

  const titre = fin ? (reunis ? mot('les_sept') : mot('court')) : reunis ? mot('qui_sept') : n === 1 ? mot('qui_un') : mot('qui');
  return (
    <div data-legende="tirage" onPointerDown={() => surFin.current()}
         className="fixed inset-0 z-[55] flex flex-col gap-2 pointer-events-auto select-none cursor-pointer
                    px-[max(env(safe-area-inset-left),0.75rem)] pr-[max(env(safe-area-inset-right),0.75rem)]
                    pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.5rem)]"
         style={{ background: `radial-gradient(120% 70% at 50% 45%, ${teinte}26, #050308 75%), #050308` }}>
      <div className="shrink-0 text-center">
        <div key={titre} className="legende-tirage-titre font-black font-display uppercase tracking-tight leading-none text-white text-3xl md:text-5xl court:text-2xl"
             style={{ textShadow: `0 0 26px ${teinte}` }}>
          {titre}
        </div>
        {reunis && (
          <div className="mt-1 flex justify-center gap-1.5">
            {partants.map((p, k) => (
              <span key={p.boss} className="h-1.5 w-6 rounded-full" style={{ background: k < pris.size ? teinte : 'rgba(255,255,255,0.18)' }} />
            ))}
          </div>
        )}
      </div>
      {reunis ? (
        <div className="flex-1 min-h-0 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))`, gridAutoRows: 'minmax(0, 1fr)' }}>
          {candidats.map(case_)}
        </div>
      ) : (
        <div className={`flex-1 min-h-0 flex gap-1.5 ${large ? 'flex-row' : 'flex-col'}`}>{candidats.map(case_)}</div>
      )}
      <div className="shrink-0 text-center text-[10px] font-semibold text-white/50">{mot('passer')}</div>
      {/* l'eclair de l'arret */}
      {fin && <div className="legende-tirage-eclair absolute inset-0 pointer-events-none bg-white" />}
      <style>{`
        @keyframes legende-tirage-titre { from { transform: scale(1.5); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes legende-tirage-eclair { from { opacity: .75 } to { opacity: 0 } }
        .legende-tirage-titre { animation: legende-tirage-titre 260ms cubic-bezier(.2,.9,.25,1) both }
        .legende-tirage-eclair { animation: legende-tirage-eclair 420ms ease-out both }
        @media (prefers-reduced-motion: reduce) { .legende-tirage-titre { animation: none } .legende-tirage-eclair { display: none } }
      `}</style>
    </div>
  );
}
