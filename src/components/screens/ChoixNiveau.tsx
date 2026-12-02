import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { sonChoix, sonSelection } from '@/game/ui-son';

// LE CHOIX DU NIVEAU DU ONE SHOT (l'auteur, 02/12).
//
// C'etait un <select> natif : sur Android, la boite grise du systeme, restee
// telle qu'au premier jour du jeu. Il parle maintenant la langue des cases
// d'epreuves juste au-dessus (LigneEpreuves) : memes cases arrondies sur fond
// sombre, meme liseré bas, meme jaune (ou bleu) qui s'allume a la selection,
// meme ressort au toucher, memes sons. Rien d'autre : pas de style a part.
//
// Sur l'ecran, une ligne : ‹ [niveau] ›. Les fleches changent de niveau sur
// place ; toucher le niveau ouvre le panneau de tous les lieux.

export interface ChoixOption {
  value: number;
  label: string;
  /** Le numero de l'etape du championnat ; absent pour un stade hors serie. */
  numero?: number;
  /** Un lieu a gagner : il se montre, grise, avec ce texte, sans se choisir. */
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

const CASE = 'rounded-xl font-bold tracking-wider uppercase border-b-2 transition-colors';
const CASE_ON = 'bg-primary/20 text-primary border-primary shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.2)]';
const CASE_OFF = 'bg-black/30 text-muted-foreground border-transparent hover:bg-white/10';
const RESSORT = { type: 'spring', stiffness: 600, damping: 28 } as const;

export function ChoixNiveau({ value, onChange, titre, etapes, stades, titreStades }: Props) {
  const [ouvert, setOuvert] = useState(false);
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
    if (n) { onChange(n.value); sonChoix(); }
  };

  const choisir = (o: ChoixOption) => {
    if (o.verrou) return;
    sonSelection(o.value !== value);
    onChange(o.value);
    setOuvert(false);
  };

  const nom = (o: ChoixOption) => (o.numero != null ? `${o.numero}. ${o.label}` : o.label);

  const caseLieu = (o: ChoixOption) => {
    const oui = o.value === value;
    return (
      <motion.button
        key={o.value}
        type="button"
        data-son="propre"
        role="option"
        aria-selected={oui}
        disabled={!!o.verrou}
        onClick={() => choisir(o)}
        whileTap={o.verrou ? undefined : { scale: 0.93 }}
        animate={{ scale: oui ? 1 : 0.98 }}
        transition={RESSORT}
        className={`${CASE} min-h-10 md:min-h-12 px-2 py-1.5 text-[11px] md:text-sm leading-tight text-center
          flex items-center justify-center gap-1.5
          ${o.verrou ? 'bg-black/20 text-foreground/30 border-transparent' : oui ? CASE_ON : CASE_OFF}`}
      >
        {o.verrou && <Lock className="w-3 h-3 shrink-0" />}
        <span>{o.verrou || nom(o)}</span>
      </motion.button>
    );
  };

  const fleche = (d: number) => (
    <motion.button
      type="button"
      data-son="propre"
      onClick={() => pas(d)}
      whileTap={{ scale: 0.9 }}
      transition={RESSORT}
      aria-label={d < 0 ? '‹' : '›'}
      className={`${CASE} ${CASE_OFF} shrink-0 w-10 md:w-12 h-10 md:h-12 grid place-items-center hover:text-foreground`}
    >
      {d < 0 ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
    </motion.button>
  );

  return (
    <>
      <div className="flex gap-2">
        {fleche(-1)}
        <motion.button
          type="button"
          data-son="propre"
          onClick={() => { sonChoix(); setOuvert(true); }}
          whileTap={{ scale: 0.97 }}
          transition={RESSORT}
          aria-haspopup="listbox"
          aria-expanded={ouvert}
          aria-label={titre}
          className={`${CASE} ${CASE_ON} relative flex-1 min-w-0 h-10 md:h-12 overflow-hidden text-sm md:text-base`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {courant && (
              <motion.span
                key={courant.value}
                initial={{ y: 18, opacity: 0, filter: 'blur(3px)' }}
                animate={{ y: 0, opacity: 1, filter: 'blur(0px)' }}
                exit={{ y: -18, opacity: 0, filter: 'blur(3px)' }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="absolute inset-0 flex items-center justify-center px-2 truncate"
              >
                {nom(courant)}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.button>
        {fleche(1)}
      </div>

      {/* Dans un portail : un parent anime (transform) casserait le `fixed`. */}
      {createPortal(
        <AnimatePresence>
          {ouvert && (
            <motion.div
              key="choix-niveau"
              className="fixed inset-0 z-[200] flex items-center justify-center p-4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOuvert(false)} />
              <motion.div
                role="listbox"
                aria-label={titre}
                initial={{ scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.94, opacity: 0 }}
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className="relative w-full max-w-md max-h-[85vh] overflow-y-auto bg-card/90 backdrop-blur-xl border border-white/10 rounded-2xl p-4 md:p-6 shadow-2xl flex flex-col gap-2"
              >
                <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary">{titre}</h3>
                <div className="grid grid-cols-2 gap-2">{etapes.map(caseLieu)}</div>
                {stades.length > 0 && (
                  <>
                    <h3 className="mt-2 text-[10px] md:text-xs font-bold tracking-widest text-primary">{titreStades}</h3>
                    <div className="grid grid-cols-2 gap-2">{stades.map(caseLieu)}</div>
                  </>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
