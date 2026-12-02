import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';

// LE CHOIX DU STADE, COMME UN « STAGE SELECT » D'ARCADE (l'auteur, 02/12).
//
// C'etait un <select> natif : sur Android, la boite grise du systeme, restee
// telle qu'au premier jour. Une premiere reprise en liste de cartes « faisait
// plus liste que jeu d'arcade ». Ici, le vocabulaire est celui que le jeu a
// deja (l'Arene des duels) : etiquette inclinee en couleur primaire, chiffres
// en font-display italique, clignotement a la validation. Et chaque lieu se
// montre par son DECOR — ciel, tribune, piste — peint avec les couleurs memes
// du stade (THEMES), pas par une ligne de texte.
//
// Sur l'ecran du one shot, la barre tient en une ligne : les fleches font
// defiler les lieux sur place, un toucher au milieu ouvre l'ecran de choix.

export interface ChoixOption {
  value: number;
  label: string;
  /** Le numero de l'etape du championnat ; absent pour un stade hors serie. */
  numero?: number;
  /** Un lieu a gagner : il se montre, eteint, avec ce texte, sans se choisir. */
  verrou?: string;
}

interface Props {
  value: number;
  onChange: (v: number) => void;
  titre: string;
  etapes: ChoixOption[];
  stades: ChoixOption[];
  titreStades: string;
}

type RGB = [number, number, number];
const css = (c: RGB | undefined, a = 1) => (c ? `rgb(${c[0]} ${c[1]} ${c[2]} / ${a})` : 'transparent');

/** Le decor d'un lieu, en trois bandes : ciel, tribune, piste a couloirs. */
function Vignette({ idx, eteinte }: { idx: number; eteinte?: boolean }) {
  const { THEMES, LEVELS } = SprinterApp as any;
  const th = (THEMES && THEMES[LEVELS[idx]?.theme]) || (THEMES && THEMES.day) || {};
  // La tribune grandit et se remplit avec l'importance du lieu (fouleDe, comme en course) :
  // c'est ce qui distingue les quatre premieres etapes, qui partagent le meme stade.
  const f: number = Math.max(0.15, Math.min(1, (SprinterApp as any).fouleDe?.(idx) ?? 1));
  const ciel = `linear-gradient(${css(th.skyTop)}, ${css(th.skyBot)})`;
  const foule = `radial-gradient(circle at 50% 40%, ${css(th.crowdHi, 0.25 + 0.7 * f)} 0 1px, transparent 1.6px) 0 0 / 5px 4px,
                 linear-gradient(${css(th.riser)}, ${css(th.tread)})`;
  const piste = `repeating-linear-gradient(180deg, ${css(th.trackA)} 0 5px, ${css(th.lane, 0.85)} 5px 6px)`;
  return (
    <span aria-hidden className={`absolute inset-0 flex flex-col ${eteinte ? 'grayscale brightness-50' : ''}`}>
      <span style={{ background: ciel, flex: th.sansGradins ? 8 : 8 - 5 * f }} />
      {!th.sansGradins && <span style={{ background: foule, flex: 5 * f }} />}
      <span className="h-[3px]" style={{ background: css(th.barrier) }} />
      <span className="flex-[4] origin-bottom [transform:perspective(60px)_rotateX(28deg)] scale-x-150"
            style={{ background: piste }} />
    </span>
  );
}

/** L'etiquette inclinee : le numero de l'etape, ou une etoile pour un stade. */
function Etiquette({ o, grande }: { o: ChoixOption; grande?: boolean }) {
  return (
    <span className={`shrink-0 flex items-center bg-primary text-background ${grande ? 'px-3 h-9' : 'px-2 h-6'}`}
          style={{ transform: 'skewX(-12deg)' }}>
      <span className={`font-display font-black italic leading-none tabular-nums ${grande ? 'text-2xl' : 'text-base'}`}
            style={{ transform: 'skewX(12deg)' }}>
        {o.numero ?? '★'}
      </span>
    </span>
  );
}

export function ChoixNiveau({ value, onChange, titre, etapes, stades, titreStades }: Props) {
  const reduit = useAnimationsReduites();
  const [ouvert, setOuvert] = useState(false);
  const [valide, setValide] = useState<number | null>(null);
  const tous = [...etapes, ...stades];
  const libres = tous.filter(o => !o.verrou);
  const courant = tous.find(o => o.value === value) ?? libres[0];

  useEffect(() => {
    if (!ouvert) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ouvert]);

  const pas = (d: number) => {
    const i = libres.findIndex(o => o.value === value);
    const n = libres[(i + d + libres.length) % libres.length];
    if (n) onChange(n.value);
  };

  // La validation clignote trois fois, comme un « PRESS START », puis l'ecran se ferme.
  const choisir = (o: ChoixOption) => {
    if (o.verrou) return;
    onChange(o.value);
    if (reduit) { setOuvert(false); return; }
    setValide(o.value);
    setTimeout(() => { setValide(null); setOuvert(false); }, 380);
  };

  const tuile = (o: ChoixOption, i: number) => {
    const choisi = o.value === value;
    return (
      <motion.button
        key={o.value}
        type="button"
        data-son="propre"
        role="option"
        aria-selected={choisi}
        disabled={!!o.verrou}
        onClick={() => choisir(o)}
        initial={reduit ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reduit ? { duration: 0 } : { duration: DUREE.base, ease: COURBE.elan, delay: 0.03 * i }}
        className={`relative flex flex-col text-left overflow-hidden
          ${choisi ? 'ring-[3px] ring-primary shadow-[4px_4px_0_rgb(0_0_0/0.9)] z-10'
                   : 'ring-1 ring-white/15 shadow-[3px_3px_0_rgb(0_0_0/0.8)]'}
          ${valide === o.value ? 'clignote-arcade' : ''} active:translate-x-[2px] active:translate-y-[2px] active:shadow-none`}
      >
        <span className="relative h-16 sm:h-20">
          <Vignette idx={o.value} eteinte={!!o.verrou} />
          <span className="absolute top-1.5 left-1.5"><Etiquette o={o} /></span>
          {o.verrou && <Lock className="absolute top-2 right-2 w-4 h-4 text-white/70" />}
          {choisi && !reduit && (
            <motion.span aria-hidden className="absolute inset-y-0 left-0 w-1/2
                           bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.35),transparent)]"
                         initial={{ x: '-120%' }} animate={{ x: '260%' }}
                         transition={{ duration: 0.7, ease: COURBE.sortie, repeat: Infinity, repeatDelay: 2.2 }} />
          )}
        </span>
        <span className={`px-2 py-1.5 font-display font-black italic uppercase leading-tight text-[11px] sm:text-xs
          ${choisi ? 'bg-primary text-background' : o.verrou ? 'bg-black text-white/40' : 'bg-black text-white'}`}>
          <span className="line-clamp-2">{o.verrou || o.label}</span>
        </span>
      </motion.button>
    );
  };

  const grille = (liste: ChoixOption[], decal: number) => (
    <div className="grid grid-cols-2 gap-2.5">{liste.map((o, i) => tuile(o, decal + i))}</div>
  );

  const titreBloc = (t: string) => (
    <div className="flex items-center gap-2">
      <span className="font-display font-black italic text-primary tracking-wider text-sm">{t}</span>
      <span className="flex-1 h-[2px] bg-primary/40" />
    </div>
  );

  return (
    <>
      {/* La barre du one shot : ‹ [etiquette + decor + nom] › */}
      <div className="flex items-stretch h-12 ring-1 ring-white/15 shadow-[3px_3px_0_rgb(0_0_0/0.8)] bg-black">
        <button type="button" data-son="propre" onClick={() => pas(-1)} aria-label="‹"
                className="shrink-0 w-10 grid place-items-center text-primary active:bg-white/10">
          <ChevronLeft className="w-5 h-5" strokeWidth={3} />
        </button>
        <button type="button" data-son="propre" onClick={() => setOuvert(true)}
                aria-haspopup="listbox" aria-expanded={ouvert} aria-label={titre}
                className="relative flex-1 min-w-0 overflow-hidden flex items-center gap-2.5 px-2">
          {courant && <span className="absolute inset-0 opacity-45"><Vignette idx={courant.value} /></span>}
          <span className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/30" />
          <AnimatePresence initial={false} mode="popLayout">
            {courant && (
              <motion.span key={courant.value} className="relative flex items-center gap-2.5 min-w-0"
                           initial={reduit ? false : { x: 24, opacity: 0 }}
                           animate={{ x: 0, opacity: 1 }}
                           exit={reduit ? { opacity: 0 } : { x: -24, opacity: 0 }}
                           transition={reduit ? { duration: 0 } : { duration: DUREE.rapide, ease: COURBE.elan }}>
                <Etiquette o={courant} />
                <span className="font-display font-black italic uppercase text-sm text-white truncate">{courant.label}</span>
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <button type="button" data-son="propre" onClick={() => pas(1)} aria-label="›"
                className="shrink-0 w-10 grid place-items-center text-primary active:bg-white/10">
          <ChevronRight className="w-5 h-5" strokeWidth={3} />
        </button>
      </div>

      {/* L'ecran de choix. Dans un portail : un parent anime casserait le `fixed`. */}
      {createPortal(
        <AnimatePresence>
          {ouvert && (
            <motion.div
              key="choix-niveau"
              role="listbox"
              aria-label={titre}
              className="fixed inset-0 z-[200] bg-[#07080d] overflow-y-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: DUREE.rapide }}
            >
              {/* les rayures qui defilent, comme sous la banniere des duels */}
              {!reduit && (
                <span aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
                  <motion.span className="absolute inset-y-0 left-0 w-[calc(100%+80px)]
                      bg-[repeating-linear-gradient(115deg,transparent_0_14px,rgb(var(--primaire-rgb)/0.06)_14px_16px)]"
                               animate={{ x: [0, -70.6] }}
                               transition={{ duration: 1.6, ease: 'linear', repeat: Infinity }} />
                </span>
              )}
              <div className="relative max-w-md mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))]
                              pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <motion.h2 className="font-display font-black italic uppercase text-3xl text-white leading-none"
                             initial={reduit ? false : { x: -30, opacity: 0 }}
                             animate={{ x: 0, opacity: 1 }}
                             transition={reduit ? { duration: 0 } : RESSORT.panneau}>
                    {titre}
                  </motion.h2>
                  <button type="button" data-son="propre" onClick={() => setOuvert(false)} aria-label="✕"
                          className="shrink-0 px-3 h-8 bg-white/10 text-white font-display font-black italic text-sm
                                     active:bg-white/20" style={{ transform: 'skewX(-12deg)' }}>
                    <span className="block" style={{ transform: 'skewX(12deg)' }}>✕</span>
                  </button>
                </div>
                {grille(etapes, 0)}
                {stades.length > 0 && (
                  <>
                    <div className="mt-2">{titreBloc(titreStades)}</div>
                    {grille(stades, etapes.length)}
                  </>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
