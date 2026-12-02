import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Lock } from 'lucide-react';

// LE CHOIX DU NIVEAU, AUX COULEURS DU JEU (l'auteur, 02/12).
//
// C'etait un <select> natif : sur Android, il s'ouvrait dans la boite grise du
// systeme (police Roboto, boutons radio bleus), restee telle qu'au premier jour
// du jeu, et qui ne ressemblait ni a Sprinter, ni a Hurdlers, ni a Jumper. Le
// choix se fait maintenant dans une feuille du jeu : memes cartes sombres, meme
// couleur primaire (jaune ou bleu selon le jeu), memes lignes que le one shot
// de Jumper — le numero de l'etape a gauche, le nom en capitales espacees.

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

export function ChoixNiveau({ value, onChange, titre, etapes, stades, titreStades }: Props) {
  const [ouvert, setOuvert] = useState(false);
  const courant = [...etapes, ...stades].find(o => o.value === value);

  // Le bouton retour d'Android et Echap ferment la feuille, comme le menu natif.
  useEffect(() => {
    if (!ouvert) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOuvert(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ouvert]);

  const choisir = (o: ChoixOption) => {
    if (o.verrou) return;
    onChange(o.value);
    setOuvert(false);
  };

  const ligne = (o: ChoixOption) => {
    const choisi = o.value === value;
    return (
      <button
        key={o.value}
        type="button"
        role="option"
        aria-selected={choisi}
        disabled={!!o.verrou}
        onClick={() => choisir(o)}
        className={`w-full px-3 py-2.5 rounded-xl border flex items-center gap-3 text-left transition-colors
          ${choisi ? 'border-primary/60 bg-primary/15'
            : o.verrou ? 'border-white/5 bg-black/20' : 'border-white/10 bg-black/30 hover:bg-white/10'}`}
      >
        {o.numero != null && (
          <span className="w-5 font-mono text-[11px] text-primary">{o.numero}</span>
        )}
        <span className={`flex-1 min-w-0 font-bold tracking-widest uppercase text-[11px] md:text-sm truncate
          ${o.verrou ? 'text-foreground/35' : choisi ? 'text-primary' : 'text-foreground'}`}>
          {o.verrou || o.label}
        </span>
        {o.verrou ? <Lock className="w-3.5 h-3.5 shrink-0 text-white/30" />
          : choisi ? <Check className="w-4 h-4 shrink-0 text-primary" /> : null}
      </button>
    );
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-haspopup="listbox"
        aria-expanded={ouvert}
        className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground flex items-center gap-2 text-left hover:border-primary/50 focus:outline-none focus:border-primary/50 transition-colors"
      >
        {courant?.numero != null && (
          <span className="font-mono text-[11px] text-primary">{courant.numero}</span>
        )}
        <span className="flex-1 min-w-0 truncate">{courant?.label ?? ''}</span>
        <ChevronDown className="w-4 h-4 shrink-0 text-primary" />
      </button>

      {/* Dans un portail : un parent anime (transform) casserait le `fixed`. */}
      {createPortal(
        <AnimatePresence>
          {ouvert && (
            <motion.div
              key="choix-niveau"
              className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-3"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOuvert(false)} />
              <motion.div
                role="listbox"
                aria-label={titre}
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                transition={{ type: 'spring', damping: 26, stiffness: 320 }}
                className="relative w-full max-w-md max-h-[80vh] overflow-y-auto bg-card/95 backdrop-blur-xl border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl flex flex-col gap-2"
                style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
              >
                <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary px-1">{titre}</h3>
                {etapes.map(ligne)}
                {stades.length > 0 && (
                  <>
                    <h3 className="mt-2 text-[10px] md:text-xs font-bold tracking-widest text-primary px-1">{titreStades}</h3>
                    {stades.map(ligne)}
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
