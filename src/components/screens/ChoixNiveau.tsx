import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, type MotionStyle } from 'motion/react';
import { ArrowLeft, Check, ChevronRight, Lock } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { useRetour } from '@/hooks/use-retour';
import { DUREE, COURBE, useAnimationsReduites } from '@/lib/mouvement';
import { sonArene, sonChoix } from '@/game/ui-son';
import { attendreClignotement } from './arene/ArenaDuels';
import './choix-niveau.css';

/**
 * LE CHOIX DU NIVEAU ET DU STADE (22/12/2026, l'auteur : « l'ecran de selection de niveau est pas
 * travaille », « je n'ai pas les choix des stades dans le one shot »).
 *
 * C'etait un <select> : le menu gris du telephone, ou rien ne disait a quoi ressemble un lieu. C'est
 * une carte a toucher, et une page d'images prises dans le jeu (public/stades, un depart dans chaque
 * lieu). Un seul ecran pour Sprinter, Hurdlers et Jumper, a la couleur du jeu courant.
 *
 * LE STYLE D'ARCADE (le meme jour : « apporte un aspect plus arcade a la grille ») est dans choix-niveau.css.
 * Le lieu touche clignote trois fois, comme les boutons de l'arene des duels, puis la page se ferme.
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

/** Le temps que la page s'allume, en ms (borne-allume dans choix-niveau.css). */
const ALLUMAGE = 500;

const barres = (n: number) => Array.from({ length: n }, (_, i) => i);

function Carte({ lieu, choisi, clignote, sur, rang = 0, onClick, ouvre }: {
  lieu: LieuAChoisir; choisi?: boolean; clignote?: boolean; onClick: () => void;
  /** Le nombre de niveaux : la jauge de difficulte en a autant de segments. */ sur: number;
  /** L'ordre dans lequel la plaque s'allume. */ rang?: number;
  /** La carte du panneau : elle ouvre la page au lieu de choisir. */
  ouvre?: { titre: string; ouvert: boolean };
}) {
  const ferme = !!lieu.ferme, sous = lieu.ferme || lieu.detail;
  return (
    <div style={{ '--r': rang } as CSSProperties} className={`borne borne-puce ${ouvre ? 'borne-ouvre' : ''}
      ${choisi ? 'borne-choisi' : ''} ${ferme ? 'borne-ferme' : ''} ${clignote ? 'clignote-arcade' : ''}`}>
      <button type="button" onClick={onClick} disabled={ferme} className="borne-carte"
        aria-pressed={ouvre ? undefined : !!choisi}
        aria-haspopup={ouvre ? 'dialog' : undefined} aria-expanded={ouvre ? ouvre.ouvert : undefined}
        aria-label={ouvre ? `${ouvre.titre} : ${lieu.nom}` : undefined}>
        <span className="borne-cadre">
          <span className="borne-vue">
            <img src={`${BASE}/stades/${lieu.vue}.webp`} alt="" loading="lazy" decoding="async" draggable={false}
              onError={ev => { ev.currentTarget.style.visibility = 'hidden'; }} />
            {lieu.numero != null && <span className="borne-numero">{lieu.numero}</span>}
            {lieu.numero != null && (
              <span className="borne-jauge" aria-hidden>{barres(sur).map(i => <i key={i} className={i < lieu.numero! ? 'on' : ''} />)}</span>
            )}
            {ferme && <span className="borne-cadenas"><Lock className="w-6 h-6" strokeWidth={2.5} /></span>}
          </span>
          <span className="borne-nom">
            <b>{lieu.nom}</b>
            {sous && <small>{sous}</small>}
            {ouvre && <ChevronRight className="borne-fleche w-4 h-4" strokeWidth={3} />}
          </span>
          {choisi && <span className="borne-coche"><Check className="w-3.5 h-3.5" strokeWidth={4} /></span>}
        </span>
      </button>
      <span className="borne-curseur" aria-hidden />
    </div>
  );
}

/** La carte du lieu choisi, dans le panneau ; la toucher ouvre la page des images. */
export function ChoixNiveau({ titre, valeur, rayons, onChoisir }: {
  titre: string; valeur: string | number; rayons: Rayon[]; onChoisir: (cle: any) => void;
}) {
  const { N } = SprinterApp;
  const [ouvert, setOuvert] = useState(false);
  // Le lieu touche, le temps qu'il clignote. Refermer la page pendant ce temps annule le choix.
  const [touche, setTouche] = useState<string | number | null>(null);
  const essai = useRef(0);
  // Une double touche sur la carte tombait sur la plaque apparue sous le doigt, et choisissait un lieu
  // jamais vu : la page n'ecoute pas les plaques tant qu'elle s'allume.
  const ouvertA = useRef(0);
  useEffect(() => () => { essai.current++; }, []);
  const reduit = useAnimationsReduites();
  const ouvrir = () => { sonChoix(); ouvertA.current = performance.now(); setOuvert(true); };
  const fermer = () => { essai.current++; setTouche(null); setOuvert(false); };
  const choisir = async (cle: string | number) => {
    if (touche !== null || performance.now() - ouvertA.current < ALLUMAGE) return;
    const n = ++essai.current;
    setTouche(cle);
    sonArene();
    await attendreClignotement(reduit);
    if (n !== essai.current) return;
    onChoisir(cle);
    fermer();
  };
  useRetour(fermer, ouvert);
  const tous = rayons.flatMap(r => r.lieux);
  const actuel = tous.find(l => l.cle === valeur) || tous[0];
  if (!actuel) return null;
  const sur = tous.filter(l => l.numero != null).length;
  const vise = touche ?? valeur;
  const rangees = (colonnes: number) => rayons.reduce((n, r) => n + Math.ceil(r.lieux.length / colonnes), 0);
  return <>
    <Carte lieu={actuel} sur={sur} onClick={ouvrir} ouvre={{ titre, ouvert }} />
    {createPortal(
      <AnimatePresence>
        {ouvert && (
          <motion.div role="dialog" aria-modal="true" aria-label={titre}
            initial={reduit ? { opacity: 0 } : { opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }} transition={{ duration: DUREE.rapide, ease: COURBE.sortie }}
            style={{ '--l': rangees(2), '--l4': rangees(4) } as MotionStyle}
            className="borne borne-page fixed inset-0 z-[60] isolate pointer-events-auto flex flex-col items-center
              pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-foreground">
            <div className="borne-fond" aria-hidden />
            <div className="w-full max-w-3xl shrink-0 flex items-center gap-3 px-3 pt-3 pb-2 court:pt-2 court:pb-1">
              <button type="button" onClick={fermer} aria-label={N.t('choix_retour')} className="borne-retour">
                <ArrowLeft className="w-5 h-5" strokeWidth={3} />
              </button>
              <h2 className="borne-titre font-display font-black italic tracking-tight text-[26px] leading-none court:text-xl">{titre}</h2>
            </div>
            <div className="w-full max-w-3xl flex-1 min-h-0 overflow-y-auto px-3 pt-1 pb-3 flex flex-col gap-3 court:gap-2">
              {rayons.filter(r => r.lieux.length).map((r, k, l) => {
                const avant = l.slice(0, k).reduce((n, x) => n + x.lieux.length, 0);
                return (
                  <section key={r.titre} className="flex flex-col gap-2 court:gap-1.5">
                    <div className="borne-rayon flex items-center gap-2">
                      <span className="borne-chevrons" aria-hidden><i>›</i><i>›</i><i>›</i></span>
                      <h3 className="shrink-0 font-display font-black italic uppercase text-[12.5px] leading-none tracking-[0.14em] text-foreground">{r.titre}</h3>
                      <span className="borne-damier" aria-hidden />
                      {r.aide && <p className="text-right text-[10.5px] leading-tight text-foreground/65">{r.aide}</p>}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 sm:court:grid-cols-4 gap-2">
                      {r.lieux.map((x, i) => (
                        <Carte key={x.cle} lieu={x} sur={sur} rang={avant + i} choisi={x.cle === vise}
                          clignote={x.cle === touche} onClick={() => choisir(x.cle)} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
  </>;
}
