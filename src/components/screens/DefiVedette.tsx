import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Lock, Shirt } from 'lucide-react';
import { Repliable } from './Repliable';
import { MONTEE, VOILE, PANNEAU, DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';
import { SprinterApp, useGameStore } from '@/game/engine';
import {
  VEDETTES, defiPossible, defiEnCours, lancerLeDefi, rangerLeDefi, conclureLeDefi,
  meilleurDuDefi, epreuveDuDefi, chronoDeLaVedette, battuSur, stadeDonne, demanderSonMaillage,
  type Vedette, type Verdict,
} from '@/game/vedettes';
import { useVestiaire, porterSkin, MAILLOTS } from '@/game/vestiaire';
import { RENDU_3D } from '@/game/canal';
import { mot, chrono, ligne, aLeMot, phraseDeDefaite, type CasDeDefaite, type PhraseDeDefaite } from '@/game/vedettes-mots';
import { useRetour } from '@/hooks/use-retour';
import { tutoHaiesVu, marquerTutoHaiesVu } from './TutorialHaies';
import { ouvrirTutoCourse } from '@/game/tuto-ouvert';
import { chargerLaMusiqueDuDefi as musiqueAurel } from '@/game/musique-defi-aurel';
import { chargerLaMusiqueDuDefi as musiqueMebaSeule, chargerLeCri } from '@/game/musique-defi-meba';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';

/** Le morceau de Meba-Mickael Zeze, et son cri avant les blocs. */
const musiqueMeba = () => Promise.all([musiqueMebaSeule(), chargerLeCri()]).then(r => r[0]);

/* ---------------------------------------------------------------------------
   LE DEFI DES VEDETTES — la banniere, la fiche, le verdict
   ---------------------------------------------------------------------------
   Trois ecrans, et un seul fichier : ils ne vivent que sur le canal ou le defi
   est ouvert (canal.ts, DEFI_VEDETTE_OUVERT), et App.tsx comme TitleScreen.tsx
   les chargent a la demande. Fermes, ils ne partent pas dans le paquet public.

   LA COULEUR EST CELLE DE SA TENUE (`couleurs`, game/vedettes.ts). Le violet
   d'Aurel Manga, avec le blanc de son bandeau ; le bleu et le blanc de l'equipe
   de France pour Meba-Mickael Zeze : la banniere doit se lire comme la sienne
   avant meme qu'on lise son nom — et se distinguer de l'or de Sprinter.

   UNE BANNIERE PAR DEFI, et chacune dans le jeu qui est le sien (`jeux`) :
   Aurel sur l'accueil de Hurdlers, Meba-Mickael sur celui de Sprinter (02/10,
   a la demande de l'auteur ; Aurel etait d'abord sur les deux, pour annoncer
   Hurdlers).
--------------------------------------------------------------------------- */

/** Chaque defi charge son morceau quand sa fiche s'ouvre. */
const MUSIQUES: Record<string, () => Promise<boolean>> = {
  manga: musiqueAurel,
  meba: musiqueMeba,
};
const chargerLaMusique = (v: Vedette) => { const f = MUSIQUES[v.cle]; if (f) void f(); };

/** Le defi se court-il avec des haies ? (le tutoriel de la haie ne sert qu'a lui) */
const avecHaies = (v: Vedette) => v.epreuves.some(e => /h$/.test(e));

/** Une epreuve comme la fiche l'ecrit : « 100 M », « 110 M HAIES ». */
const nomEpreuve = (e: string) => `${e.replace(/h$/, '')} M`;

/** Le chemin d'une image de public/, sous la base du deploiement (/ ou /test/). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/**
 * SON PORTRAIT 3D — l'image rendue dans Blender, pas le coureur du jeu.
 *
 * Le coureur de la piste est fait de troncs de cone : il se reconnait a sa
 * silhouette, pas a son visage. De pres, on montre donc l'athlete modele et
 * eclaire dans Blender (tools/blender/portrait_vedette.py). `cadre` dit quoi
 * garder de l'image : le visage seul, le buste, ou le corps entier.
 */
function Portrait({ v, cadre, largeur, hauteur }: {
  v: Vedette; cadre: 'visage' | 'buste' | 'pied'; largeur: number; hauteur: number;
}) {
  const src = `${BASE}/${cadre === 'pied' ? v.portraits.pied : v.portraits.buste}`;
  // Le visage : le haut du buste, agrandi. Le buste : l'image entiere.
  const style: React.CSSProperties = cadre === 'visage'
    ? { width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 4%', transform: 'scale(1.9)', transformOrigin: '50% 12%' }
    : { width: '100%', height: '100%', objectFit: cadre === 'pied' ? 'contain' : 'cover', objectPosition: '50% 0%' };
  return (
    <span className="block overflow-hidden" style={{ width: largeur, height: hauteur }}>
      <img src={src} alt={`${v.prenom} ${v.nom}`} draggable={false} style={style}
           onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden'; }} />
    </span>
  );
}

/* ---------------------------------------------------------------------------
   LA BANNIERE DE L'ACCUEIL
--------------------------------------------------------------------------- */

export function BanderoleVedette({ haies }: { haies: boolean }) {
  // L'ouverture et la fin d'un defi se lisent a l'horloge (defiPossible) : un
  // battement par minute, l'accueil ne se redessinant plus a chaque image.
  const [, battement] = useState(0);
  React.useEffect(() => {
    const id = setInterval(() => battement(n => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const jeu = haies ? 'haies' : 'sprint';
  const defis = Object.values(VEDETTES).filter(v => v.jeux.includes(jeu) && defiPossible(v));
  if (!defis.length) return null;
  return <>{defis.map(v => <Banderole key={v.cle} v={v} haies={haies} />)}</>;
}

function Banderole({ v, haies }: { v: Vedette; haies: boolean }) {
  const vest = useVestiaire();
  const [fiche, setFiche] = useState(false);
  const gagne = vest.gagnes.includes(v.skin);
  const porte = vest.porte === v.skin;
  // Le meilleur des epreuves du defi : pour Meba-Mickael, celui du 100 m ou
  // du 200 m, ecrit avec son epreuve.
  const meilleurs = v.epreuves.map(e => [e, meilleurDuDefi(v, e)] as const).filter(([, t]) => t !== null);
  const meilleur = meilleurs.length
    ? meilleurs.map(([e, t]) => (v.epreuves.length > 1 ? `${nomEpreuve(e)} ` : '') + chrono(t)).join(' · ')
    : null;
  const nom = `${v.prenom} ${v.nom}`;
  const { vive: VIVE, fonce: FONCE, halo } = v.couleurs;

  return (
    <motion.div {...MONTEE}>
      <div className="w-full rounded-2xl border-2 overflow-hidden flex items-stretch"
           style={{ borderColor: `${VIVE}B0`, background: `linear-gradient(100deg, ${FONCE}F0, #0E0A1ACC)` }}>
        <button onClick={() => setFiche(true)}
                className="flex-1 min-w-0 flex items-center gap-2 pl-1 pr-3 py-2 text-left hover:bg-white/5 transition-colors">
          <span className="shrink-0 rounded-xl overflow-hidden border border-white/15"
                style={{ background: `radial-gradient(circle at 50% 35%, ${halo}, #0A0C18)` }}>
            <Portrait v={v} cadre="visage" largeur={58} hauteur={64} />
          </span>
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-[9px] font-bold tracking-[0.22em] uppercase text-white/90">
              {haies ? mot('vd_sur_haies', undefined, v.cle) : mot('vd_sur', undefined, v.cle)}
            </span>
            <span className="font-bold text-sm md:text-base leading-tight text-foreground">
              {mot('vd_titre', { nom }, v.cle)}
            </span>
            <span className="text-[10px] md:text-xs text-foreground/65 leading-snug">
              {gagne && meilleur ? mot('vd_meilleur', { s: meilleur }) : mot('vd_sous', undefined, v.cle)}
            </span>
          </span>
          {!gagne && (
            <span className="shrink-0 px-2 py-1 rounded-lg text-black text-[10px] font-black tracking-widest bg-white">
              {mot('vd_courir')}
            </span>
          )}
        </button>
        {/* LE SKIN GAGNE SE PORTE D'ICI : c'est la ou le joueur revient, et le
            seul endroit ou il voit le skin a cote de son proprietaire. */}
        {gagne && (
          <button onClick={() => porterSkin(porte ? null : v.skin)}
                  className="shrink-0 flex flex-col items-center justify-center gap-0.5 px-3 border-l border-white/10 hover:bg-white/5 transition-colors">
            <span className="text-[8px] font-bold tracking-[0.18em] text-white/60">{mot('vd_gagne')}</span>
            <span className="px-2 py-1 rounded-lg text-[10px] font-black tracking-widest"
                  style={porte ? { background: VIVE, color: '#fff' } : { background: '#fff', color: '#000' }}>
              {porte ? mot('vd_porte') : mot('vd_porter')}
            </span>
          </button>
        )}
      </div>
      <AnimatePresence>
        {fiche && <FicheVedette v={v} onFermer={() => setFiche(false)} />}
      </AnimatePresence>
    </motion.div>
  );
}

/* ---------------------------------------------------------------------------
   LA FICHE, AVANT LA COURSE
   ---------------------------------------------------------------------------
   Qui il est, ce qu'il a gagne, la regle, ce qu'on gagne. C'est l'annonce de
   Hurdlers autant qu'un ecran de jeu : la premiere fois qu'on y arrive, on
   doit comprendre en cinq secondes contre qui on court et pourquoi.
--------------------------------------------------------------------------- */

function FicheVedette({ v, onFermer, onPartir }: {
  v: Vedette; onFermer: () => void;
  /** Ouverte depuis un ecran qui couvre le jeu (TOP 500) : le fermer avant la course. */
  onPartir?: () => void;
}) {
  useRetour(onFermer, true);
  // LA MUSIQUE DU DEFI SE CHARGE ICI, quelques secondes avant la course. Si
  // le contexte audio n'etait pas encore ouvert, le geste de « courir » le
  // trouve ouvert et relance le chargement ; arrivee en retard, elle prend le
  // relais en pleine course (musique-defi-aurel.ts, relayer).
  // SON MAILLAGE AUSSI, s'il n'est pas deja venu a l'accueil (chargement.ts) :
  // il ne doit pas arriver pendant la presentation de la course.
  React.useEffect(() => { chargerLaMusique(v); demanderSonMaillage(v); }, [v]);
  const apprendre = avecHaies(v) && !tutoHaiesVu();
  const courir = (e: string) => { chargerLaMusique(v); onFermer(); onPartir?.(); lancerLeDefi(v, e); };
  const tuto = () => { onFermer(); onPartir?.(); marquerTutoHaiesVu(); ouvrirTutoCourse(true); };
  const { vive: VIVE, fonce: FONCE, pale, halo } = v.couleurs;
  // EN MOUVEMENT (demande de l'auteur, 09/10) : la fiche s'ouvre comme une
  // presentation de finale — le portrait monte dans sa lumiere, le nom tombe,
  // le palmares defile ligne a ligne, la recompense luit, les boutons battent.
  // Que transform, opacite et ombres ; rien pour qui a demande moins
  // d'animations.
  const reduit = useAnimationsReduites();
  const vivant = !reduit;
  const entree = (delai: number, de: Record<string, number> = { opacity: 0, y: 14 }) => reduit
    ? { initial: false as const }
    : { initial: de, animate: { opacity: 1, x: 0, y: 0, scale: 1 },
        transition: { duration: 0.42, ease: COURBE.sortie as any, delay: delai } };
  const BAT = { scale: [1, 1.05, 1, 1.03, 1, 1] };
  const BAT_T = (d: number) => ({ duration: 1.8, times: [0, 0.08, 0.18, 0.26, 0.4, 1], repeat: Infinity, ease: 'easeOut' as const, delay: d });

  return (
    <motion.div {...VOILE} onClick={onFermer}
                className="fixed inset-0 z-[59] flex items-center justify-center bg-black/85 pointer-events-auto
                           px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]">
      <motion.div {...PANNEAU} onClick={e => e.stopPropagation()}
                  className="relative w-full max-w-md rounded-2xl">
       {/* le cadre qui luit, sur un calque a lui : PANNEAU garde son entree */}
       {vivant && (
         <motion.div aria-hidden className="absolute inset-0 rounded-2xl pointer-events-none"
           animate={{ boxShadow: [`0 0 0px ${VIVE}00`, `0 0 38px ${VIVE}88`, `0 0 0px ${VIVE}00`] }}
           transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }} />
       )}
       <div className="relative rounded-2xl overflow-hidden">
        {/* une lumiere qui derive lentement derriere le texte, comme un projecteur */}
        {vivant && (
          <motion.div aria-hidden className="absolute -inset-1/4 pointer-events-none z-0"
            style={{ background: `radial-gradient(circle at 30% 30%, ${VIVE}38, transparent 45%)` }}
            animate={{ x: ['-8%', '14%', '-8%'], y: ['-6%', '10%', '-6%'] }}
            transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
        )}
        <div className="relative z-10 w-full rounded-2xl border-2 p-5 flex flex-col gap-3 max-h-[88dvh] overflow-y-auto"
             style={{ borderColor: `${VIVE}90`, background: `linear-gradient(170deg, ${FONCE}E6, #09060FEE 70%)` }}>
        <div className="flex items-end gap-3">
          <motion.div className="relative shrink-0 rounded-xl overflow-hidden border border-white/10"
               style={{ background: `radial-gradient(circle at 50% 35%, ${halo}, #0A0C18)` }}
               {...(reduit ? { initial: false as const } : {
                 initial: { opacity: 0, y: 40, scale: 0.92 }, animate: { opacity: 1, y: 0, scale: 1 },
                 transition: { ...RESSORT.glissement, delay: 0.08 } })}>
            {/* le halo du portrait respire */}
            {vivant && (
              <motion.div aria-hidden className="absolute inset-0 pointer-events-none"
                style={{ background: `radial-gradient(circle at 50% 38%, ${halo}, transparent 62%)` }}
                animate={{ opacity: [0.25, 0.9, 0.25], scale: [0.95, 1.08, 0.95] }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }} />
            )}
            <motion.div className="relative"
              animate={vivant ? { y: [0, -4, 0] } : undefined}
              transition={vivant ? { duration: 3.4, repeat: Infinity, ease: 'easeInOut', delay: 0.6 } : undefined}>
              <Portrait v={v} cadre="buste" largeur={132} hauteur={160} />
            </motion.div>
            {/* un reflet qui passe sur le cadre, de temps en temps */}
            {vivant && (
              <motion.div aria-hidden className="absolute inset-y-0 -left-1/2 w-1/2 pointer-events-none"
                style={{ background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.28), transparent)', skewX: -16 }}
                initial={{ x: '-120%' }} animate={{ x: ['-120%', '320%'] }}
                transition={{ duration: 1.1, ease: 'easeInOut', repeat: Infinity, repeatDelay: 4.2, delay: 1.1 }} />
            )}
          </motion.div>
          <div className="flex-1 min-w-0 flex flex-col gap-1 pb-2">
            <motion.span className="text-[10px] font-bold tracking-[0.24em] text-white/70"
              {...entree(0.2, { opacity: 0, x: -12 })}>{mot('vd_fiche_sur')}</motion.span>
            <h2 className="font-black font-display text-3xl leading-[0.9] tracking-tight text-white">
              <motion.span className="inline-block origin-left" {...(reduit ? { initial: false as const } : {
                initial: { opacity: 0, x: 30 }, animate: { opacity: 1, x: 0 },
                transition: { ...RESSORT.glissement, delay: 0.28 } })}>{v.prenom}</motion.span><br />
              <motion.span className="inline-block origin-left"
                style={{ textShadow: `0 0 18px ${VIVE}` }}
                {...(reduit ? { initial: false as const } : {
                  initial: { opacity: 0, scale: 1.8 }, animate: { opacity: 1, scale: 1 },
                  transition: { ...RESSORT.trophee, delay: 0.42 } })}>{v.nom}</motion.span>
            </h2>
            <motion.span className="text-[11px] font-bold tracking-widest uppercase" style={{ color: pale }}
              {...entree(0.6, { opacity: 0, y: 8 })}>
              {mot('vd_pays', undefined, v.cle)} · {mot('vd_epreuve', undefined, v.cle)}
            </motion.span>
            <motion.span className="text-[10px] text-white/55" {...entree(0.68, { opacity: 0, y: 8 })}>
              {mot('vd_lieu', undefined, v.cle)}
            </motion.span>
          </div>
        </div>

        <ul className="flex flex-col gap-1">
          {v.palmares.map((p, i) => (
            <motion.li key={i} className="text-[12px] text-white/85 flex gap-2"
              {...entree(0.72 + 0.09 * i, { opacity: 0, x: -18 })}>
              <motion.span style={{ color: VIVE }} className="inline-block"
                animate={vivant ? { x: [0, 3, 0], opacity: [1, 0.5, 1] } : undefined}
                transition={vivant ? { duration: 0.6, repeat: Infinity, repeatDelay: 2.4, delay: 1.4 + 0.18 * i } : undefined}>
                ▸
              </motion.span>{ligne(p)}
            </motion.li>
          ))}
        </ul>

        <motion.div className="rounded-xl bg-white/5 border border-white/10 p-3 flex flex-col gap-1"
          {...entree(0.85 + 0.09 * v.palmares.length)}>
          <span className="text-[10px] font-bold tracking-[0.2em] text-white/60">{mot('vd_regle_titre')}</span>
          <p className="text-[12px] leading-snug text-white/85">{mot('vd_regle', undefined, v.cle)}</p>
        </motion.div>

        <motion.div className="relative overflow-hidden rounded-xl p-3 flex flex-col gap-0.5"
          style={{ background: `${VIVE}22`, border: `1px solid ${VIVE}55` }}
          {...entree(0.95 + 0.09 * v.palmares.length)}>
          {/* la recompense luit : un liseré qui s'allume, un reflet qui passe */}
          {vivant && (
            <motion.div aria-hidden className="absolute inset-0 rounded-xl pointer-events-none"
              style={{ boxShadow: `inset 0 0 22px ${VIVE}AA` }}
              animate={{ opacity: [0.15, 0.85, 0.15] }}
              transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 1.6 }} />
          )}
          {vivant && (
            <motion.div aria-hidden className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none"
              style={{ background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.18), transparent)', skewX: -18 }}
              initial={{ x: '-120%' }} animate={{ x: ['-120%', '420%'] }}
              transition={{ duration: 1.2, ease: 'easeInOut', repeat: Infinity, repeatDelay: 3.6, delay: 2 }} />
          )}
          <span className="relative text-[10px] font-bold tracking-[0.2em]" style={{ color: pale }}>{mot('vd_recompense')}</span>
          <span className="relative text-[12px] text-white/85">{mot('vd_recompense_sous', undefined, v.cle)}</span>
          {aLeMot('vs_bonus', v.cle) && (
            <motion.span className="relative text-[11px] font-bold text-white/90"
              animate={vivant ? { textShadow: ['0 0 0px rgba(255,255,255,0)', `0 0 12px ${VIVE}`, '0 0 0px rgba(255,255,255,0)'] } : undefined}
              transition={vivant ? { duration: 1.4, delay: 1.5, repeat: Infinity, repeatDelay: 3 } : undefined}>
              <span style={{ color: pale }}>{mot('vs_bonus_titre')} · </span>{mot('vs_bonus', undefined, v.cle)}
            </motion.span>
          )}
          {/* LE STADE QUE SA DOUBLE VICTOIRE DEBLOQUE, et ou l'on en est :
              une coche par epreuve deja gagnee. */}
          {stadeDonne(v) && aLeMot('vd_stade', v.cle) && (
            <span className="relative mt-1 text-[11px] text-white/85 leading-snug">
              {mot('vd_stade', undefined, v.cle)}
              <span className="ml-1 font-bold tabular-nums">
                {v.epreuves.map(e => `${nomEpreuve(e)} ${battuSur(v, e) ? '✓' : '·'}`).join('  ')}
              </span>
            </span>
          )}
        </motion.div>

        {/* UNE EPREUVE, UN BOUTON. Avec plusieurs, chaque bouton dit son chrono
            a battre et le meilleur du joueur : c'est le choix qu'on fait ici. */}
        {v.epreuves.length === 1 ? (
          <motion.button onClick={() => courir(v.epreuves[0])} whileTap={{ scale: 0.97 }}
                  {...entree(1.05 + 0.09 * v.palmares.length, { opacity: 0, y: 20 })}
                  className="relative overflow-hidden w-full py-3 rounded-xl font-black font-display text-xl tracking-widest text-black bg-white hover:bg-white/90 transition-colors">
            <motion.span className="relative inline-block"
              animate={vivant ? BAT : undefined} transition={vivant ? BAT_T(1.8) : undefined}>
              {mot('vd_partir')}
            </motion.span>
          </motion.button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {v.epreuves.map((e, i) => {
              const cible = chronoDeLaVedette(v, e);
              const moi = meilleurDuDefi(v, e);
              return (
                <motion.button key={e} onClick={() => courir(e)} whileTap={{ scale: 0.96 }}
                        {...entree(1.05 + 0.09 * v.palmares.length + 0.08 * i, { opacity: 0, y: 20 })}
                        className="py-2.5 rounded-xl bg-white hover:bg-white/90 transition-colors text-black flex flex-col items-center gap-0.5">
                  {/* les deux boutons battent tour a tour */}
                  <motion.span className="font-black font-display text-lg tracking-widest leading-none inline-block"
                    animate={vivant ? BAT : undefined} transition={vivant ? BAT_T(1.8 + 0.9 * i) : undefined}>
                    {mot('vd_courir_sur', { e: nomEpreuve(e) })}
                  </motion.span>
                  <span className="text-[10px] font-bold tracking-wide tabular-nums opacity-70">
                    {mot('vd_a_battre', { s: chrono(cible) })}
                  </span>
                  {moi !== null && (
                    <span className="text-[10px] tracking-wide tabular-nums opacity-60">
                      {mot('vd_meilleur', { s: chrono(moi) })}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>
        )}
        {/* La premiere course de haies se joue avec un geste qu'on n'a jamais
            fait. On le propose sans l'imposer : le defi reste a un toucher. */}
        {apprendre && (
          <button onClick={tuto} className="text-[11px] tracking-wide text-white/70 hover:text-white underline underline-offset-4">
            {mot('vd_apprendre')}
          </button>
        )}
        <button onClick={onFermer} className="text-[11px] tracking-widest text-white/45 hover:text-white/80">
          {mot('vd_fermer')}
        </button>
        </div>
       </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------------------
   LE VERDICT
   ---------------------------------------------------------------------------
   Il remplace le recapitulatif du one shot : apres un duel contre un seul
   homme, la seule question est de savoir si on l'a battu — et, si oui, ce
   qu'on vient de gagner.
--------------------------------------------------------------------------- */

export function defiVedetteEnCours(): boolean { return defiEnCours() !== null; }

/**
 * En dessous de cet ecart, la defaite est serree : il ne chambre plus de la
 * meme facon. Un dixieme, c'est une poitrine sur la ligne, au 100 m comme au
 * 110 m haies.
 */
const SERRE_S = 0.10;

/** La situation d'une defaite, pour la phrase qu'il te dit ; null si tu l'as battu. */
function casDeDefaite(verdict: Verdict): CasDeDefaite | null {
  if (verdict.battu) return null;
  // Pas de chrono : le faux depart (c'est aussi ce que dit le titre).
  if (verdict.moi === null) return 'faux';
  return verdict.ecart !== null && -verdict.ecart < SERRE_S ? 'serre' : 'perdu';
}

export function FinDuDefiVedette() {
  const state = useGameStore(s => s.state);
  const vest = useVestiaire();
  // LE VERDICT SE RANGE UNE SEULE FOIS, au montage : React ne monte cet ecran
  // qu'une fois par course, et c'est la que le skin se gagne. La phrase de
  // defaite se tire au meme moment : un nouveau rendu ne doit pas en changer.
  const [res] = useState<{ v: Vedette; epreuve: string; verdict: Verdict; phrase: PhraseDeDefaite | null } | null>(() => {
    const v = defiEnCours();
    if (!v) return null;
    const epreuve = epreuveDuDefi() || v.epreuves[0];
    const verdict = conclureLeDefi(v);
    const cas = casDeDefaite(verdict);
    return { v, epreuve, verdict, phrase: cas ? phraseDeDefaite(v.cle, cas) : null };
  });
  if (state !== 'winall' || !res) return null;
  const { v, epreuve, verdict, phrase } = res;
  const { vive: VIVE, fonce: FONCE, pale, halo } = v.couleurs;
  const nom = `${v.prenom} ${v.nom}`.toUpperCase();
  const gagne = vest.gagnes.includes(v.skin);
  const porte = vest.porte === v.skin;
  const titre = verdict.moi === null ? mot('vd_faux')
              : verdict.battu ? mot('vd_battu', { nom }) : mot('vd_perdu', { nom });
  const accueil = () => { rangerLeDefi(); (SprinterApp as any).goHome(); };
  const rejouer = () => lancerLeDefi(v, epreuve);

  return (
    <TenirDansLEcran className="absolute inset-0 z-30 pointer-events-auto overflow-y-auto overflow-x-hidden bg-[rgba(8,5,16,0.88)] px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      <motion.div {...PANNEAU} className="w-full max-w-md flex flex-col items-center gap-3 text-center">
        <span className={`font-black font-display text-3xl sm:text-4xl uppercase tracking-tight leading-[0.95]
                          ${verdict.battu ? 'text-white' : 'text-destructive'}`}>
          {titre}
        </span>

        <div className="w-full grid grid-cols-2 gap-2 font-mono tabular-nums">
          <div className="rounded-xl bg-white/5 border border-white/10 py-2">
            <div className="text-[10px] tracking-widest text-white/55">{mot('vd_toi')}</div>
            <div className="text-xl font-bold text-white">{chrono(verdict.moi)}</div>
          </div>
          <div className="rounded-xl border py-2" style={{ background: `${VIVE}22`, borderColor: `${VIVE}55` }}>
            <div className="text-[10px] tracking-widest" style={{ color: pale }}>{nom}</div>
            <div className="text-xl font-bold text-white">{chrono(verdict.lui)}</div>
          </div>
        </div>
        {verdict.ecart !== null && (
          <span className="text-sm text-white/75">
            {verdict.battu ? mot('vd_avance', { s: chrono(verdict.ecart) })
                           : mot('vd_retard', { s: chrono(-verdict.ecart) })}
          </span>
        )}

        {/* CE QU'ON TE DIT, quand il t'a battu : son visage et une phrase. Elle
            arrive juste apres le verdict, pour qu'on lise d'abord le chrono.
            La sienne est signee de son nom ; celle du jeu (« il t'a fumé… »)
            ne l'est pas. */}
        {phrase && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35, duration: DUREE.base, ease: COURBE.sortie }}
                      className="w-full rounded-2xl border p-2 pr-3 flex items-center gap-3 text-left"
                      style={{ borderColor: `${VIVE}66`, background: `linear-gradient(100deg, ${FONCE}, #0E0A1A)` }}>
            <span className="shrink-0 rounded-xl overflow-hidden border border-white/15"
                  style={{ background: `radial-gradient(circle at 50% 35%, ${halo}, #0A0C18)` }}>
              <Portrait v={v} cadre="visage" largeur={52} hauteur={58} />
            </span>
            <span className="flex-1 min-w-0 flex flex-col gap-1">
              <span className={`text-[13px] sm:text-sm leading-snug text-white ${phrase.voix === 'lui' ? 'italic' : 'font-semibold'}`}>
                {phrase.texte}
              </span>
              {phrase.voix === 'lui' && (
                <span className="text-[10px] font-bold tracking-[0.22em] uppercase" style={{ color: pale }}>
                  {v.prenom} {v.nom}
                </span>
              )}
            </span>
          </motion.div>
        )}

        {/* LE SKIN, quand il vient d'etre gagne : le coureur leve les bras, et
            le bouton pour le porter est la, sous le pouce. */}
        {verdict.nouveauSkin && (
          <div className="w-full rounded-2xl border-2 p-3 flex items-center gap-3 text-left"
               style={{ borderColor: `${VIVE}B0`, background: `linear-gradient(100deg, ${FONCE}, #0E0A1A)` }}>
            <Portrait v={v} cadre="pied" largeur={90} hauteur={120} />
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <span className="text-[10px] font-bold tracking-[0.22em]" style={{ color: pale }}>{mot('vd_debloque')}</span>
              <span className="font-black font-display text-xl leading-none text-white">{v.prenom} {v.nom}</span>
              <span className="text-[11px] text-white/65">{mot('vd_debloque_sous', undefined, v.cle)}</span>
              {gagne && (
                <button onClick={() => porterSkin(porte ? null : v.skin)}
                        className="self-start mt-1 px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest"
                        style={porte ? { background: VIVE, color: '#fff' } : { background: '#fff', color: '#000' }}>
                  {porte ? mot('vd_porte') : mot('vd_porter')}
                </button>
              )}
            </div>
          </div>
        )}

        {/* PLUS QU'UNE EPREUVE : battu ici, il reste a le battre ailleurs
            avant que le skin (et le stade) ne tombe. */}
        {verdict.battu && !verdict.nouveauSkin && !gagne && (() => {
          const reste = v.epreuves.filter(e => !battuSur(v, e));
          return reste.length ? (
            <div className="w-full rounded-2xl border p-3 flex flex-col gap-0.5 text-left"
                 style={{ borderColor: `${VIVE}66`, background: `${VIVE}18` }}>
              <span className="text-[10px] font-bold tracking-[0.22em]" style={{ color: pale }}>{mot('vd_encore_titre')}</span>
              <span className="text-[12px] text-white/85">
                {mot('vd_encore', { e: reste.map(nomEpreuve).join(' · ') }, v.cle)}
              </span>
            </div>
          ) : null;
        })()}

        {/* LE STADE, quand cette course vient de le debloquer. */}
        {verdict.nouveauStade && (
          <div className="w-full rounded-2xl border-2 p-3 flex flex-col gap-0.5 text-left"
               style={{ borderColor: `${VIVE}B0`, background: `linear-gradient(100deg, ${FONCE}, #0E0A1A)` }}>
            <span className="text-[10px] font-bold tracking-[0.22em]" style={{ color: pale }}>{mot('vd_stade_debloque')}</span>
            <span className="font-black font-display text-xl leading-none text-white">{verdict.nouveauStade}</span>
            <span className="text-[11px] text-white/65">{mot('vd_stade_debloque_sous')}</span>
          </div>
        )}

        <div className="w-full flex gap-2 mt-1">
          <button onClick={rejouer}
                  className="flex-1 py-3 rounded-xl font-black tracking-widest text-sm text-black bg-white hover:bg-white/90 transition-colors">
            {verdict.battu ? mot('vd_rejouer') : mot('vd_revanche')}
          </button>
          <button onClick={accueil}
                  className="flex-1 py-3 rounded-xl font-bold tracking-widest text-sm text-white border border-white/25 hover:bg-white/10 transition-colors">
            {mot('vd_accueil')}
          </button>
        </div>
      </motion.div>
    </TenirDansLEcran>
  );
}

/* ---------------------------------------------------------------------------
   LE VESTIAIRE — TOP 500 > MES COURSES > SKINS
   ---------------------------------------------------------------------------
   L'ESPACE DEDIE AU CHOIX DES SKINS (02/10, a la demande de l'auteur), dans un
   panneau deroulable de MES COURSES, sous le journal des defis : c'est l'ecran
   de ce qui est a soi — ses chronos, son nom, ses skins. Il etait d'abord un
   bouton de l'accueil ; l'auteur l'a voulu ici.

   CE QU'ON Y VOIT : son maillot, toujours ; et chaque skin dont le defi est
   ouvert ou qu'il a deja gagne. Un skin gagne se porte ou se retire d'un
   toucher ; un skin a gagner dit comment, et ouvre la fiche de son defi.
   Rien d'un defi encore ferme : le vestiaire n'annonce pas d'evenement.
   REPLIE PAR DEFAUT, comme le journal : son titre dit ce qu'on porte, pour
   qu'un panneau replie ne cache pas l'essentiel.
--------------------------------------------------------------------------- */

/** Les skins que montre le vestiaire : defi ouvert, ou deja gagne. */
function skinsMontres(gagnes: string[]): Vedette[] {
  return Object.values(VEDETTES).filter(v => defiPossible(v) || gagnes.includes(v.skin));
}

/** Les couleurs du maillot du joueur (PLAYER_LOOK, sprinter-core.js). */
const MAILLOT = 'rgb(248, 205, 74)';
const SHORT = 'rgb(38, 40, 68)';

/** Le maillot du joueur, en vignette : le haut or, le short bleu nuit. */
function VignetteMaillot({ largeur, hauteur }: { largeur: number; hauteur: number }) {
  return (
    <span className="block relative" style={{ width: largeur, height: hauteur }}>
      <span className="absolute left-[22%] right-[22%] top-[10%] h-[50%] rounded-t-[40%] rounded-b-md"
            style={{ background: MAILLOT }} />
      <span className="absolute left-[26%] right-[26%] top-[58%] h-[24%] rounded-b-lg"
            style={{ background: SHORT }} />
    </span>
  );
}

/** Le maillot du Val-de-Reuil Athletique Club (game/vestiaire.ts, MAILLOTS), en vignette : haut blanc au logo, bande verte, bas bleu. */
const VRAC_BLEU = 'rgb(28, 64, 196)', VRAC_VERT = 'rgb(76, 178, 72)';
function VignetteVRAC({ largeur, hauteur }: { largeur: number; hauteur: number }) {
  return (
    <span className="block relative" style={{ width: largeur, height: hauteur }}>
      <span className="absolute left-[22%] right-[22%] top-[10%] h-[50%] rounded-t-[40%] rounded-b-md overflow-hidden"
            style={{ background: `linear-gradient(180deg, #fff 0 42%, ${VRAC_VERT} 42% 52%, ${VRAC_BLEU} 52%)` }}>
        <img src={`${import.meta.env.BASE_URL}modeles/maillots/vrac-logo.png`} alt=""
             className="absolute left-[8%] right-[8%] top-[14%] w-[84%]" />
      </span>
      <span className="absolute left-[26%] right-[26%] top-[58%] h-[24%] rounded-b-lg"
            style={{ background: 'rgb(22, 22, 26)' }} />
    </span>
  );
}

/** Le panneau SKINS de MES COURSES. `onPartir` ferme le TOP 500 quand un defi se lance. */
export function SkinsMesCourses({ onPartir }: { onPartir: () => void }) {
  const vest = useVestiaire();
  const [fiche, setFiche] = useState<Vedette | null>(null);
  const montres = skinsMontres(vest.gagnes);
  // (en 3D, il y a toujours le maillot du club a choisir)
  if (!montres.length && !RENDU_3D) return null;
  const porte = montres.find(v => v.skin === vest.porte) || null;
  const aGagner = montres.filter(v => !vest.gagnes.includes(v.skin)).length;
  const club = RENDU_3D && vest.porte && MAILLOTS[vest.porte] ? vest.porte : null;
  const maillotPorte = !porte && !club;

  return (
    <div className="w-full">
      <Repliable
        titre={mot('vs_titre')}
        sous={mot('vs_sous')}
        icone={<Shirt className="w-4 h-4" />}
        couleur="text-primary"
        marque={
          <span className="shrink-0 text-[9px] font-bold tracking-widest uppercase text-muted-foreground text-right">
            {porte ? `${porte.prenom} ${porte.nom}` : club ? mot('vs_club') : mot('vs_maillot_porte')}
            {aGagner > 0 && <><br />{mot('vs_a_gagner_n', { n: String(aGagner) })}</>}
          </span>
        }
      >
        <div className="flex flex-col gap-3">
          {/* SON MAILLOT, TOUJOURS EN PREMIER : c'est ce qu'il porte sans rien
              avoir gagne, et ce qu'il reprend en retirant un skin. */}
          <div className="rounded-2xl border-2 p-3 flex items-center gap-3"
               style={{ borderColor: maillotPorte ? MAILLOT : 'rgba(255,255,255,0.15)',
                        background: 'linear-gradient(100deg, #2A2412, #0E0A1A)' }}>
            <span className="shrink-0 rounded-xl overflow-hidden border border-white/10"
                  style={{ background: 'radial-gradient(circle at 50% 35%, #3A3320, #0A0C18)' }}>
              <VignetteMaillot largeur={56} hauteur={64} />
            </span>
            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="font-black font-display text-lg leading-none text-white">{mot('vs_maillot')}</span>
              <span className="text-[11px] text-white/65">{mot('vs_maillot_sous')}</span>
            </div>
            <button onClick={() => porterSkin(null)} disabled={maillotPorte}
                    className="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest"
                    style={maillotPorte ? { background: MAILLOT, color: '#000' } : { background: '#fff', color: '#000' }}>
              {maillotPorte ? mot('vd_porte') : mot('vd_porter')}
            </button>
          </div>

          {/* LE MAILLOT DU CLUB, offert, en 3D seulement (game/vestiaire.ts, MAILLOTS) */}
          {RENDU_3D && (
            <div className="rounded-2xl border-2 p-3 flex items-center gap-3"
                 style={{ borderColor: club ? VRAC_BLEU : 'rgba(255,255,255,0.15)',
                          background: 'linear-gradient(100deg, #0E1A3A, #0E0A1A)' }}>
              <span className="shrink-0 rounded-xl overflow-hidden border border-white/10"
                    style={{ background: 'radial-gradient(circle at 50% 35%, #22305A, #0A0C18)' }}>
                <VignetteVRAC largeur={56} hauteur={64} />
              </span>
              <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[10px] font-bold tracking-[0.22em]" style={{ color: VRAC_VERT }}>{mot('vs_club')}</span>
                <span className="font-black font-display text-lg leading-none text-white">{mot('vs_club_nom')}</span>
                <span className="text-[11px] text-white/65">{mot('vs_club_sous')}</span>
              </div>
              <button onClick={() => porterSkin(club ? null : 'vrac')}
                      className="shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest"
                      style={club ? { background: VRAC_BLEU, color: '#fff' } : { background: '#fff', color: '#000' }}>
                {club ? mot('vd_porte') : mot('vd_porter')}
              </button>
            </div>
          )}

          {montres.map(v => (
            <CarteSkin key={v.cle} v={v} gagne={vest.gagnes.includes(v.skin)} porte={vest.porte === v.skin}
                       onDefi={() => setFiche(v)} />
          ))}

          <p className="text-[10px] leading-snug text-white/45">{mot('vs_ou')}</p>
        </div>
      </Repliable>
      <AnimatePresence>
        {fiche && <FicheVedette key="fiche" v={fiche} onFermer={() => setFiche(null)} onPartir={onPartir} />}
      </AnimatePresence>
    </div>
  );
}

function CarteSkin({ v, gagne, porte, onDefi }: {
  v: Vedette; gagne: boolean; porte: boolean; onDefi: () => void;
}) {
  const { vive: VIVE, fonce: FONCE, pale, halo } = v.couleurs;
  return (
    <div className="rounded-2xl border-2 p-3 flex items-stretch gap-3"
         style={{ borderColor: porte ? VIVE : `${VIVE}66`, background: `linear-gradient(100deg, ${FONCE}, #0E0A1A)` }}>
      <span className="shrink-0 relative rounded-xl overflow-hidden border border-white/10"
            style={{ background: `radial-gradient(circle at 50% 35%, ${halo}, #0A0C18)` }}>
        <Portrait v={v} cadre="pied" largeur={84} hauteur={112} />
        {!gagne && (
          <span className="absolute inset-0 bg-black/45 flex items-center justify-center">
            <Lock className="w-6 h-6 text-white/85" />
          </span>
        )}
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <span className="text-[10px] font-bold tracking-[0.22em]" style={{ color: pale }}>
          {gagne ? mot('vd_gagne') : mot('vs_a_gagner')}
        </span>
        <span className="font-black font-display text-xl leading-[0.95] text-white">{v.prenom}<br />{v.nom}</span>
        <span className="text-[11px] text-white/65">{mot('vd_debloque_sous', undefined, v.cle)}</span>
        {aLeMot('vs_bonus', v.cle) && (
          <span className="text-[11px] font-bold leading-snug text-white/90">
            <span style={{ color: pale }}>{mot('vs_bonus_titre')} · </span>{mot('vs_bonus', undefined, v.cle)}
          </span>
        )}
        {gagne ? (
          <button onClick={() => porterSkin(porte ? null : v.skin)}
                  className="self-start mt-auto px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest"
                  style={porte ? { background: VIVE, color: '#fff' } : { background: '#fff', color: '#000' }}>
            {porte ? mot('vd_porte') : mot('vd_porter')}
          </button>
        ) : (
          <>
            <span className="text-[11px] text-white/80 leading-snug">{mot('vs_comment', undefined, v.cle)}</span>
            {defiPossible(v) && (
              <button onClick={onDefi}
                      className="self-start mt-auto px-3 py-1.5 rounded-lg text-[11px] font-black tracking-widest text-black bg-white">
                {mot('vd_courir')}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
