import React, { useEffect, useRef, useState } from 'react';
import { SprinterApp } from '@/game/engine';
import { drapeauDe } from '@/components/Insignes';
import type { Lieu } from '@/game/legende/etapes';
import { histoireDe } from '@/game/legende/histoires';
import { mot, dans } from '@/game/legende/mots';
import { PORTRAITS } from './legende-commun';

/* ---------------------------------------------------------------------------
   SON HISTOIRE — qui est le boss, avant de courir contre lui
   ---------------------------------------------------------------------------
   Entre « qui va courir ? » et l'affiche. Une page par moment du recit, la derniere pour sa replique. On touche pour
   avancer (le tiers gauche recule), PASSER saute tout. Rien n'avance seul : chacun lit a son rythme. Rien ne defile :
   une page est un paragraphe court, et la taille du texte suit la largeur ET la hauteur de l'ecran.
--------------------------------------------------------------------------- */

export function HistoireDuBoss({ lieu, teinte, onFin }: { lieu: Lieu; teinte: string; onFin: () => void }) {
  const pages = histoireDe(lieu.cle) || [];
  const n = pages.length + 1;                       // (+ la replique)
  const [i, setI] = useState(0);
  const ouvert = useRef(performance.now());
  const fini = useRef(false);
  const finir = () => { if (!fini.current) { fini.current = true; onFin(); } };
  const aller = (pas: number) => {
    // (la touche qui vient de passer « qui va courir ? » ne doit pas tourner la premiere page)
    if (performance.now() - ouvert.current < 350) return;
    if (i + pas >= n) return finir();
    if (i + pas < 0) return;
    try { (SprinterApp as any).Audio_.sfx('tic', { gain: 0.4 }); } catch { /* muet */ }
    setI(i + pas);
  };
  const surTouche = useRef(aller);
  surTouche.current = aller;
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finir();
      else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') surTouche.current(1);
      else if (e.key === 'ArrowLeft') surTouche.current(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const drapeau = drapeauDe(lieu.drapeau), derniere = i === n - 1;
  const trad = dans([lieu.replique.fr, lieu.replique.en]);
  return (
    <div data-legende="histoire" data-page={i + 1} data-pages={n} role="dialog" aria-label={mot('histoire_de', { b: lieu.boss })}
         onClick={e => aller(e.clientX < window.innerWidth / 3 ? -1 : 1)}
         className="lh fixed inset-0 z-[55] overflow-hidden pointer-events-auto select-none cursor-pointer"
         style={{ background: `radial-gradient(110% 60% at 50% 28%, ${teinte}55, #07050F 74%), #07050F`, ['--lh' as any]: teinte }}>
      {/* le boss, qui se rapproche a mesure que le vieux raconte */}
      <div className="lh-image">
        {PORTRAITS[lieu.boss] && <img src={PORTRAITS[lieu.boss]} alt="" draggable={false}
          style={{ transform: `scale(${1 + 0.16 * (i / (n - 1))})` }} />}
      </div>
      <div className="lh-voile" />

      <div className="lh-haut">
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: n }, (_, k) => (
            <span key={k} className="h-1 flex-1 rounded-full" style={{ background: k <= i ? teinte : 'rgba(255,255,255,0.28)' }} />
          ))}
        </div>
        <div className="flex justify-end">
          <button onClick={e => { e.stopPropagation(); finir(); }}
                  className="min-h-11 px-4 -mr-2 text-[13px] font-black tracking-widest text-white"
                  style={{ textShadow: '0 1px 6px #000' }}>
            {mot('passer_court')}
          </button>
        </div>
      </div>

      <div className="lh-texte">
        <div className="font-black font-display uppercase leading-[0.95] text-white lh-nom">
          {drapeau && <span className="mr-2">{drapeau}</span>}{lieu.boss}
        </div>
        <div key={i} className="lh-page" aria-live="polite">
          {derniere ? (
            <>
              <p className="lh-replique font-black italic" style={{ color: teinte }}>« {lieu.replique.vo || trad} »</p>
              {lieu.replique.vo && lieu.replique.vo !== trad && <p className="lh-trad text-white">« {trad} »</p>}
            </>
          ) : <p className="lh-recit text-white">{dans(pages[i])}</p>}
        </div>
        <div className="lh-suite text-white/70">{mot(derniere ? 'histoire_fin' : 'histoire_suite')}</div>
      </div>
      <style>{`
        .lh-image { position:absolute; inset:0 0 38% 0 }
        .lh-image img { width:100%; height:100%; object-fit:contain; object-position:50% 100%; transform-origin:50% 40%; transition:transform 900ms cubic-bezier(.2,.8,.2,1) }
        .lh-voile { position:absolute; inset:0; background:linear-gradient(to top, #07050F 0 40%, rgba(7,5,15,0) 62%) }
        .lh-haut { position:absolute; z-index:2; top:max(env(safe-area-inset-top),.75rem); left:max(env(safe-area-inset-left),1rem); right:max(env(safe-area-inset-right),1rem) }
        .lh-texte { position:absolute; left:max(env(safe-area-inset-left),1.25rem); right:max(env(safe-area-inset-right),1.25rem);
                    top:56%; bottom:max(env(safe-area-inset-bottom),.75rem); display:flex; flex-direction:column; max-width:40rem; margin:0 auto }
        .lh-nom { font-size:clamp(22px,7.4vmin,46px) }
        .lh-page { flex:1; min-height:0; margin-top:.5rem; animation:lh-page 320ms ease-out both }
        .lh-recit { font-size:clamp(14px,min(5.4vw,2.5vh),30px); line-height:1.42; text-wrap:pretty }
        .lh-replique { font-size:clamp(22px,6.8vmin,42px); line-height:1.15; text-wrap:balance }
        .lh-trad { margin-top:.5rem; font-size:clamp(15px,4.4vmin,24px); line-height:1.35 }
        .lh-suite { flex:none; font-size:12px; font-weight:700; text-align:center; padding-top:.25rem }
        @media (orientation:landscape) {
          .lh-image { inset:0 54% 0 0 }
          .lh-voile { background:linear-gradient(to left, #07050F 0 48%, rgba(7,5,15,0) 66%) }
          .lh-texte { left:47%; top:calc(max(env(safe-area-inset-top),.75rem) + 3.5rem); margin:0; max-width:44rem }
          .lh-page { flex:none; margin-bottom:auto }
          .lh-recit { font-size:clamp(14px,5vh,30px) }
          .lh-suite { text-align:left }
        }
        @keyframes lh-page { from { opacity:0; transform:translateY(10px) } to { opacity:1; transform:none } }
        @media (prefers-reduced-motion: reduce) { .lh-page { animation:none } .lh-image img { transition:none } }
      `}</style>
    </div>
  );
}
