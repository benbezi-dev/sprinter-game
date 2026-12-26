import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getSavedName } from '@/game/leaderboard';
import { tirageDesBoss } from '@/game/legende/legende';
import { inscrireLesStades } from '@/game/legende/stades';
import { formerLesRonds, quiBat, type Signe } from '@/game/legende/chifoumi';
import { preparerLesSons, sonDesMains, sonDuCoup, sonDuDepart, sonDuPerdant } from '@/game/legende/chifoumi-sons';
import type { Chifoumi3D } from '@/game/legende/chifoumi-3d';
import { mot, dans } from '@/game/legende/mots';
import { PORTRAITS } from './legende-commun';

/* ---------------------------------------------------------------------------
   PIERRE, FEUILLE, CISEAUX — qui ne court pas a Dion
   ---------------------------------------------------------------------------
   « Le seul niveau ou il y a un pierre-feuille-ciseaux, c'est celui ou tu cours contre tous les boss humains [...] il y a une
   animation ou chaque boss font pierre, feuille, ciseaux, et celui qui perd ne court pas » (l'auteur, 26/12/2026). Partout
   ailleurs, aucune selection : l'affiche, et l'on y va.

   La scene est en trois dimensions (game/legende/chifoumi-3d.ts). Ici, seulement ce qui s'ecrit par-dessus : les mots sur les
   coups, le nom pres de chaque main, qui sort, et les sept a la fin. Une touche passe tout ; si la scene ne peut pas se jouer
   (pas de WebGL, un corps qui ne vient pas), on va droit a l'affiche, qui montre deja les sept.
--------------------------------------------------------------------------- */

const OR = '#F2C14E', ROUGE = '#FF4A4A';
/** Ce que l'ecran dit, plan par plan. */
type Dit = { rond: number; quoi: 'attente' | 'titre' | 'rien' | 'coup' | 'mains' | 'perdant' | 'fin'; coup: number };
const SIGNES: Signe[] = ['pierre', 'feuille', 'ciseaux'];
/** Au-dela, on n'attend plus la scene. */
const PATIENCE = 12000;

export function ChifoumiDeDion({ onFin }: { onFin: () => void }) {
  const { candidats, partants } = useMemo(tirageDesBoss, []);
  const ronds = useMemo(() => formerLesRonds(candidats, partants), [candidats, partants]);
  const cadre = useRef<HTMLDivElement>(null), noms = useRef<Record<string, HTMLDivElement | null>>({});
  const [dit, setDit] = useState<Dit>({ rond: 0, quoi: 'attente', coup: -1 });
  const surFin = useRef(onFin);
  surFin.current = onFin;

  useEffect(() => {
    let scene: Chifoumi3D | null = null, mort = false, fini = false;
    const finir = () => { if (!fini && !mort) { fini = true; surFin.current(); } };
    const patience = window.setTimeout(finir, PATIENCE);
    const taille = () => { const c = cadre.current; if (c && scene) scene.taille(c.clientWidth, c.clientHeight); };
    window.addEventListener('resize', taille);
    preparerLesSons();
    (async () => {
      try {
        inscrireLesStades();   // (les corps des boss)
        const { creerChifoumi3D } = await import('@/game/legende/chifoumi-3d');
        if (mort) return;
        scene = creerChifoumi3D(ronds);
        if (!scene) return finir();
        cadre.current!.prepend(scene.toile);
        scene.toile.style.opacity = '0';
        taille();
        await scene.preparer();
        if (mort || fini) return;
        clearTimeout(patience);
        scene.toile.style.transition = 'opacity 260ms linear';
        scene.toile.style.opacity = '1';
        const H = scene.horaires;
        let avant = '';
        scene.demarrer((t) => {
          const k = scene!.rondA(t), h = H[k];
          let quoi: Dit['quoi'], coup = -1;
          if (t >= h.fin) quoi = 'fin';
          else if (t >= h.perdant) quoi = 'perdant';
          else if (t >= h.revele - 0.02) quoi = 'mains';
          else {
            coup = h.coups.slice(0, 3).filter((c) => t >= c - 0.04).length - 1;
            quoi = coup >= 0 ? 'coup' : k === 0 && t < h.debut + 0.35 ? 'titre' : 'rien';
          }
          const cle = `${k}${quoi}${coup}`;
          if (cle !== avant) {
            avant = cle;
            setDit({ rond: k, quoi, coup });
            if (quoi === 'coup') sonDuCoup(coup);
            else if (quoi === 'mains') sonDesMains();
            else if (quoi === 'perdant') sonDuPerdant();
            else if (quoi === 'fin') sonDuDepart();
          }
          // les noms suivent les mains : ecrits a la main, sans repasser par React
          if (quoi === 'mains') {
            const L = cadre.current?.clientWidth || 0;
            for (const e of scene!.etiquettes(t)) {
              const el = noms.current[e.boss];
              if (!el) continue;
              const demi = el.offsetWidth / 2 + 8;
              el.style.transform = `translate(${Math.max(demi, Math.min(L - demi, e.x))}px, ${e.y}px) translate(-50%, -50%)`;
              el.style.opacity = '1';
            }
          }
        }, finir);
      } catch { finir(); }
    })();
    return () => { mort = true; clearTimeout(patience); window.removeEventListener('resize', taille); scene?.detruire(); };
  }, [ronds]);

  // (la touche qui a ouvert l'affiche ne passe pas la scene)
  const depuis = useRef(performance.now());
  const passer = () => { if (performance.now() - depuis.current > 500) surFin.current(); };

  const { rond: k, quoi, coup } = dit, R = ronds[k];
  const perdu = R?.boss[R.perdant], signeFort = R ? quiBat(R.signes[R.perdant]) : 'pierre';
  // ceux qui sont deja sortis, et ceux qui jouent en ce moment
  const sortis = new Set(ronds.slice(0, quoi === 'fin' ? ronds.length : quoi === 'perdant' ? k + 1 : k).map(r => r.boss[r.perdant].boss));
  const jouent = new Set(quoi === 'fin' || quoi === 'attente' || quoi === 'titre' ? [] : R?.boss.map(b => b.boss));
  const ombre = '0 2px 0 rgba(0,0,0,0.55), 0 0 28px rgba(0,0,0,0.75)';

  return (
    <div data-legende="chifoumi" data-plan={quoi} data-rond={k} onPointerDown={passer} ref={cadre}
         className="fixed inset-0 z-[55] overflow-hidden pointer-events-auto select-none cursor-pointer text-white text-center"
         style={{ background: 'radial-gradient(110% 60% at 50% 40%, #3A2A3E, #0B0710 78%)' }}>
      {/* ce qui s'ecrit tient sur un voile, en haut et en bas */}
      <div className="absolute inset-x-0 top-0 h-[30%] pointer-events-none" style={{ background: 'linear-gradient(to bottom, rgba(8,4,12,0.62), rgba(8,4,12,0))' }} />
      <div className="absolute inset-x-0 bottom-0 h-[34%] pointer-events-none" style={{ background: 'linear-gradient(to top, rgba(8,4,12,0.86), rgba(8,4,12,0))' }} />

      {(quoi === 'attente' || quoi === 'titre') && (
        <div className="absolute inset-x-0 top-[13%] court:top-[12%] px-4 chifoumi-titre">
          <div className="font-black font-display uppercase tracking-tight leading-[0.95] text-balance text-[clamp(30px,9.4vw,64px)] court:text-[clamp(26px,5vw,48px)]" style={{ textShadow: ombre }}>
            {mot('qui_sept')}
          </div>
          <div className="mt-2 font-bold text-[clamp(15px,4.2vw,22px)] court:text-base" style={{ textShadow: ombre }}>{mot('chi_regle')}</div>
        </div>
      )}

      {quoi === 'coup' && (
        <div key={`${k}-${coup}`} className="absolute inset-x-0 top-[13%] px-4 chifoumi-mot font-black font-display uppercase italic leading-none text-[clamp(48px,16vw,110px)] court:inset-x-auto court:left-[max(env(safe-area-inset-left),4%)] court:top-[36%] court:px-0 court:text-[clamp(34px,6.6vw,64px)]"
             style={{ textShadow: `0 3px 0 rgba(0,0,0,0.55), 0 0 44px ${OR}AA` }}>
          {mot(`chi_${SIGNES[coup]}`)}
        </div>
      )}

      {quoi === 'mains' && R && (
        <>
          <div className="chifoumi-eclair absolute inset-0 pointer-events-none bg-white" />
          <div className="absolute inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+5.4rem)] court:bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+4rem)] px-4 chifoumi-mot">
            <div className="font-black font-display uppercase italic leading-[0.95] text-balance text-[clamp(28px,9.2vw,68px)] court:text-[clamp(24px,4.6vw,44px)]"
                 style={{ textShadow: `0 3px 0 rgba(0,0,0,0.55), 0 0 40px ${OR}99` }}>
              {mot(`chi_bat_${signeFort}`)}
            </div>
          </div>
          {R.boss.map((b, i) => (
            <div key={b.boss} ref={(el) => { noms.current[b.boss] = el; }}
                 className="absolute left-0 top-0 px-2.5 py-1 rounded-md font-black font-display uppercase text-[13px] md:text-lg leading-none whitespace-nowrap"
                 style={{ opacity: 0, background: i === R.perdant ? ROUGE : OR, color: i === R.perdant ? '#fff' : '#1A1008', boxShadow: '0 3px 14px rgba(0,0,0,0.55)' }}>
              {b.boss.split(' ')[0]}
            </div>
          ))}
        </>
      )}

      {quoi === 'perdant' && perdu && (
        <div className="absolute inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+5.2rem)] px-4 chifoumi-perdu court:inset-x-auto court:left-[max(env(safe-area-inset-left),4%)] court:bottom-[32%] court:px-0 court:text-left">
          <div className="font-black font-display uppercase leading-[0.95] text-[clamp(30px,10vw,72px)] court:text-[clamp(24px,4.2vw,40px)]" style={{ textShadow: ombre }}>{perdu.boss}</div>
          <div className="inline-block mt-1.5 px-3 py-1 rounded-md font-black uppercase tracking-wide text-[clamp(15px,4.4vw,26px)] court:text-lg leading-none text-white" style={{ background: ROUGE }}>
            {mot('chi_sort')}
          </div>
        </div>
      )}

      {quoi === 'fin' && (
        <div className="absolute inset-x-0 top-[11%] court:top-[8%] bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+2.2rem)] px-3 flex flex-col items-center justify-between gap-4 chifoumi-titre">
          <div>
            <div className="font-black font-display uppercase tracking-tight leading-[0.95] text-[clamp(30px,9vw,64px)] court:text-[clamp(24px,4.4vw,42px)]" style={{ textShadow: ombre }}>{mot('les_sept')}</div>
            <div className="mt-1 font-bold text-[clamp(15px,4.2vw,22px)] court:text-sm" style={{ textShadow: ombre }}>{mot('chi_contre_toi')}</div>
          </div>
          <div className="w-full max-w-5xl grid grid-cols-4 landscape:grid-cols-8 gap-1.5">
            {[...partants].reverse().map((l, i) => (
              <div key={l.boss} data-court={l.boss} className="chifoumi-carte relative aspect-[3/4] rounded-lg overflow-hidden"
                   style={{ animationDelay: `${120 + 70 * i}ms`, background: 'radial-gradient(circle at 50% 35%, #7A3A44, #150A14)', boxShadow: `inset 0 0 0 2px ${OR}` }}>
                <img src={PORTRAITS[l.boss]} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover object-top" />
                <div className="absolute inset-x-0 bottom-0 pt-5 pb-1 px-0.5 font-black font-display uppercase text-[13px] md:text-lg court:text-xs leading-none truncate"
                     style={{ background: 'linear-gradient(to top, rgba(6,3,10,0.94), rgba(6,3,10,0))' }}>{l.boss.split(' ')[0]}</div>
              </div>
            ))}
            <div className="chifoumi-carte aspect-[3/4] rounded-lg flex flex-col items-center justify-center px-1 text-[#1A1008]" style={{ animationDelay: '610ms', background: OR }}>
              <span className="font-black font-display uppercase text-2xl md:text-4xl court:text-xl leading-none">{mot('toi')}</span>
              {getSavedName() && <span className="mt-1 max-w-full truncate font-bold text-[11px] md:text-sm">{getSavedName()}</span>}
            </div>
          </div>
        </div>
      )}

      {/* les dix : ceux qui jouent s'allument, ceux qui sortent s'eteignent */}
      {quoi !== 'fin' && (
        <div className="absolute inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.5rem)+1.25rem)] px-2 flex justify-center gap-1">
          {ronds.flatMap(r => r.boss).map(b => {
            const hors = sortis.has(b.boss), joue = jouent.has(b.boss) && !hors;
            return (
              <div key={b.boss} data-boss={b.boss} data-sorti={hors ? 'oui' : 'non'} className="relative rounded-md overflow-hidden shrink aspect-square w-[min(9vw,52px)] court:w-[36px]"
                   style={{ background: joue ? 'radial-gradient(circle at 50% 35%, #A8553A, #1B0E18)' : '#17101C', transform: joue ? 'translateY(-5px)' : 'none',
                            boxShadow: `inset 0 0 0 2px ${hors ? ROUGE : joue ? OR : 'rgba(255,255,255,0.16)'}`, transition: 'transform 240ms ease-out, box-shadow 200ms' }}>
                <img src={PORTRAITS[b.boss]} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover object-top"
                     style={{ transform: 'scale(1.7)', transformOrigin: '50% 3%', filter: hors ? 'grayscale(1) brightness(0.45)' : joue ? 'none' : 'brightness(0.72)', transition: 'filter 200ms' }} />
                <div className="absolute inset-0 rounded-md" style={{ boxShadow: `inset 0 0 0 2px ${hors ? ROUGE : joue ? OR : 'rgba(255,255,255,0.16)'}` }} />
                {hors && <div className="absolute left-1/2 top-1/2 w-[130%] h-[3px]" style={{ background: ROUGE, transform: 'translate(-50%,-50%) rotate(-45deg)' }} />}
              </div>
            );
          })}
        </div>
      )}
      <div className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),0.35rem)] text-[10px] font-semibold tracking-wide text-white/60">{mot('passer')}</div>
      <span className="sr-only">{dans(['Pierre-feuille-ciseaux entre les boss', 'Rock paper scissors between the bosses'])}</span>
      <style>{`
        @keyframes chifoumi-mot { 0% { transform: scale(1.7); opacity: 0 } 60% { transform: scale(0.97); opacity: 1 } 100% { transform: none; opacity: 1 } }
        @keyframes chifoumi-titre { from { transform: translateY(14px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes chifoumi-eclair { from { opacity: .7 } to { opacity: 0 } }
        .chifoumi-mot { animation: chifoumi-mot 190ms cubic-bezier(.2,.9,.25,1) both }
        .chifoumi-titre, .chifoumi-perdu { animation: chifoumi-titre 280ms cubic-bezier(.2,.9,.25,1) both }
        .chifoumi-carte { animation: chifoumi-titre 300ms cubic-bezier(.2,.9,.25,1) both }
        .chifoumi-eclair { animation: chifoumi-eclair 260ms ease-out both }
        @media (prefers-reduced-motion: reduce) { .chifoumi-mot, .chifoumi-titre, .chifoumi-perdu, .chifoumi-carte { animation: none } .chifoumi-eclair { display: none } }
      `}</style>
    </div>
  );
}
