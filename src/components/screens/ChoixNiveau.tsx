import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ChevronRight, Lock } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { useRetour } from '@/hooks/use-retour';
import { DUREE, COURBE, useAnimationsReduites } from '@/lib/mouvement';

/**
 * LE CHOIX DU NIVEAU ET DU STADE (22/12/2026, l'auteur : « l'ecran de selection de niveau est pas
 * travaille », « je n'ai pas les choix des stades dans le one shot »).
 *
 * C'etait un <select> : le menu gris du telephone, ou rien ne disait a quoi ressemble un lieu. C'est
 * une carte a toucher, et une page d'images prises dans le jeu (public/stades, un depart dans chaque
 * lieu). Un seul ecran pour Sprinter, Hurdlers et Jumper, a la couleur du jeu courant.
 */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export type LieuAChoisir = {
  cle: string | number;
  nom: string;
  /** Le fichier de public/stades, sans extension (voir `vueDuNiveau`). */
  vue: string;
  /** Le rang dans la carriere ; un stade n'en a pas. */
  numero?: number;
  detail?: string;
  /** Pas encore ouvert : ce qu'il faut faire pour l'ouvrir. */
  ferme?: string;
};
export type Rayon = { titre: string; aide?: string; lieux: LieuAChoisir[] };

/** L'image d'une entree de LEVELS : son stade, ou l'etape quand le stade municipal grandit avec elle. */
export function vueDuNiveau(l: any, i: number): string {
  if (l && l.horsSerie) return l.cle;
  return !l || l.theme === 'day' ? `etape-${i + 1}` : l.theme;
}

function Carte({ lieu, choisi, onClick, ouvre, className = '' }: {
  lieu: LieuAChoisir; choisi?: boolean; onClick: () => void;
  /** La carte du panneau : elle ouvre la page au lieu de choisir. */
  ouvre?: { titre: string; ouvert: boolean }; className?: string;
}) {
  const ferme = !!lieu.ferme;
  return (
    <motion.button type="button" onClick={onClick} disabled={ferme} whileTap={ferme ? undefined : { scale: 0.97 }}
      aria-pressed={ouvre ? undefined : !!choisi}
      aria-haspopup={ouvre ? 'dialog' : undefined} aria-expanded={ouvre ? ouvre.ouvert : undefined}
      aria-label={ouvre ? `${ouvre.titre} : ${lieu.nom}` : undefined}
      className={`relative isolate w-full overflow-hidden rounded-xl border text-left bg-black/40 transition-[border-color,box-shadow]
        ${choisi ? 'border-primary shadow-[0_0_18px_rgb(var(--primaire-rgb)/0.35)]'
          : ouvre ? 'border-primary/45' : 'border-white/12'} ${className}`}>
      <img src={`${BASE}/stades/${lieu.vue}.webp`} alt="" loading="lazy" decoding="async" draggable={false}
        onError={ev => { ev.currentTarget.style.visibility = 'hidden'; }}
        className={`absolute inset-0 -z-10 w-full h-full object-cover ${ferme ? 'grayscale opacity-40' : ''}`} />
      <span className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
      {lieu.numero != null && (
        <span className={`absolute left-0 top-0 pl-2 pr-3.5 py-0.5 font-display font-black text-sm court:text-xs leading-tight
          [clip-path:polygon(0_0,100%_0,calc(100%-8px)_100%,0_100%)]
          ${choisi || ouvre ? 'bg-primary text-background' : 'bg-black/75 text-foreground'}`}>{lieu.numero}</span>
      )}
      {(ferme || choisi) && !ouvre && (
        <span className={`absolute right-1.5 top-1.5 w-5 h-5 rounded-full flex items-center justify-center
          ${choisi ? 'bg-primary text-background' : 'bg-black/70 text-white/70'}`}>
          {ferme ? <Lock className="w-3 h-3" /> : <Check className="w-3.5 h-3.5" strokeWidth={3} />}
        </span>
      )}
      <span className="absolute inset-x-0 bottom-0 px-2.5 pb-1.5 flex items-end gap-1.5">
        <span className="flex-1 min-w-0 flex flex-col [text-shadow:0_1px_3px_rgb(0_0_0/0.9)]">
          <span className={`font-display font-black text-[13px] md:text-base court:text-xs leading-tight ${ferme ? 'text-foreground/60' : 'text-foreground'}`}>{lieu.nom}</span>
          {(lieu.ferme || lieu.detail) && (
            <span className={`text-[10px] md:text-xs leading-tight ${ferme ? 'text-foreground/70' : 'font-mono text-foreground/80'}`}>{lieu.ferme || lieu.detail}</span>
          )}
        </span>
        {ouvre && <ChevronRight className="w-4 h-4 mb-0.5 shrink-0 text-primary" />}
      </span>
    </motion.button>
  );
}

/** La carte du lieu choisi, dans le panneau ; la toucher ouvre la page des images. */
export function ChoixNiveau({ titre, valeur, rayons, onChoisir }: {
  titre: string; valeur: string | number; rayons: Rayon[]; onChoisir: (cle: any) => void;
}) {
  const { N } = SprinterApp;
  const [ouvert, setOuvert] = useState(false);
  const reduit = useAnimationsReduites();
  const fermer = () => setOuvert(false);
  useRetour(fermer, ouvert);
  const tous = rayons.flatMap(r => r.lieux);
  const actuel = tous.find(l => l.cle === valeur) || tous[0];
  if (!actuel) return null;
  return <>
    <Carte lieu={actuel} onClick={() => setOuvert(true)} ouvre={{ titre, ouvert }} className="h-[88px] md:h-28 serre:h-[76px] sm:court:h-[52px]!" />
    {createPortal(
      <AnimatePresence>
        {ouvert && (
          <motion.div role="dialog" aria-modal="true" aria-label={titre}
            initial={reduit ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: DUREE.rapide, ease: COURBE.sortie }}
            className="fixed inset-0 z-[60] pointer-events-auto flex flex-col items-center bg-[#060912]/95 backdrop-blur-xl
              pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-foreground">
            <div className="w-full max-w-3xl shrink-0 flex items-center gap-3 px-4 pt-3 pb-2 court:pt-2 court:pb-1">
              <button type="button" onClick={fermer} aria-label={N.t('choix_retour')}
                className="shrink-0 w-10 h-10 court:w-8 court:h-8 rounded-xl border border-white/15 bg-white/5 flex items-center justify-center active:bg-white/15">
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-display font-black tracking-tight text-2xl court:text-lg text-primary">{titre}</h2>
            </div>
            <div className="w-full max-w-3xl flex-1 min-h-0 overflow-y-auto px-4 pb-3 flex flex-col gap-3 court:gap-2">
              {rayons.filter(r => r.lieux.length).map(r => (
                <section key={r.titre} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="shrink-0 text-[11px] font-bold tracking-widest text-foreground/90">{r.titre}</h3>
                    {r.aide && <p className="min-w-0 text-right text-[10px] leading-tight text-foreground/60">{r.aide}</p>}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 sm:court:grid-cols-4 gap-2">
                    {r.lieux.map(l => (
                      <Carte key={l.cle} lieu={l} choisi={l.cle === valeur} className="h-[100px] sm:h-32 court:h-[84px]"
                        onClick={() => { onChoisir(l.cle); fermer(); }} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
  </>;
}
