import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRetour } from '@/hooks/use-retour';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowUp, Check, ChevronRight, Globe2, Loader2, Lock, Radio, Swords } from 'lucide-react';
import { SprinterApp, useGameStore, buzz } from '@/game/engine';
import { sonArene, sonDefi } from '@/game/ui-son';
import { DUREE, COURBE, RESSORT, useAnimationsReduites } from '@/lib/mouvement';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { LONGUEUR_OUVERTE, TRIPLE_OUVERT, HAUTEUR_OUVERTE, SAUTS_RECORDS_DU_MONDE, JUMPER_CORRECTIFS } from '@/game/canal';
import { lireHauteur } from '@/game/hauteur.js';
import { PLATEAU as PLATEAU_LONGUEUR, PLATEAU_RECORDS as PLATEAU_LONGUEUR_RECORDS } from '@/game/longueur-jeu.js';
import { PLATEAU_TRIPLE, PLATEAU_TRIPLE_RECORDS } from '@/game/triple-jeu.js';
import { PLATEAU as PLATEAU_HAUTEUR, PLATEAU_RECORDS as PLATEAU_HAUTEUR_RECORDS } from '@/game/hauteur-jeu.js';
import { CartePage } from './Repliable';
import { ChoixNiveau } from './ChoixNiveau';
import { lieuxDesSauts, stadeDeLEtape } from '@/game/sauts-stades.js';
import { nomDuStade } from '@/game/records-monde';
import { DefisRecusSauts } from './FantomeConcours';
import { DUELS_OUVERTS } from '@/game/duels';
import { lireTableau, lireRecordsSauts, publierSaut, defierSauteur, renvoyerEnAttente, type ClassementSaut, type LigneSaut, type TableauSaut } from '@/game/sauts-classement';
import { PanneauRecords } from './PanneauRecords';
import { lireMemoire, type MemoireSaut } from './sauts-commun';
import {
  choisirEpreuveSaut, lancerSaut, ouvrirAideSaut, ouvrirConcoursDirect, ouvrirFantomeSaut, useAideSaut, useEpreuveSaut, usePartieSaut,
  type EpreuveSaut,
} from '@/game/sauts-partie';

/**
 * LES PANNEAUX DE JUMPER DANS L'ACCUEIL DE SPRINTER (9/12/2026).
 *
 * L'auteur : « le menu de Jumpers n'est pas du tout le meme que Sprinter, je
 * veux le meme menu mais dedie a Jumpers ». L'en-tete, le titre, les
 * evenements, les onglets, l'arene des duels et le pied sont ceux de
 * TitleScreen ; ici vivent seulement ce qui change : les meilleurs sauts, les
 * quatre sauts a la place des distances, le ONE SHOT par etape, et l'aide.
 */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export const EPREUVES_SAUT: { cle: EpreuveSaut; nom: string; ouverte: boolean }[] = [
  { cle: 'longueur', nom: 'saut_court_longueur', ouverte: LONGUEUR_OUVERTE },
  { cle: 'triple', nom: 'saut_court_triple', ouverte: TRIPLE_OUVERT },
  { cle: 'hauteur', nom: 'saut_court_hauteur', ouverte: HAUTEUR_OUVERTE },
  { cle: 'perche', nom: 'saut_court_perche', ouverte: false },
];
const CLES: Record<string, string> = {
  longueur: 'sprinter.longueur.v1', triple: 'sprinter.triple.v1', hauteur: 'sprinter.hauteur.v1',
};
export const TITRES_SAUT: Record<string, string> = {
  longueur: 'disc_longueur', triple: 'disc_triple', hauteur: 'disc_hauteur', perche: 'disc_perche',
};
const AIDES: Record<string, string[]> = {
  longueur: ['saut_aide_1', 'saut_aide_2', 'saut_aide_3', 'saut_aide_4'],
  triple: ['triple_aide_1', 'triple_aide_2', 'triple_aide_3', 'triple_aide_4'],
  hauteur: ['haut_aide_1', 'haut_aide_2', 'haut_aide_3', 'haut_aide_4', 'haut_aide_5'],
};

function plateauDe(e: EpreuveSaut): [number, number][] {
  // La regle des records (canal.ts) : les plateaux convertis, sous le record du monde.
  const R = SAUTS_RECORDS_DU_MONDE;
  if (e === 'triple') return (R ? PLATEAU_TRIPLE_RECORDS : PLATEAU_TRIPLE) as [number, number][];
  if (e === 'hauteur') return ((R ? PLATEAU_HAUTEUR_RECORDS : PLATEAU_HAUTEUR) as any[]).map(p => p.niveaux as [number, number]);
  return (R ? PLATEAU_LONGUEUR_RECORDS : PLATEAU_LONGUEUR) as [number, number][];
}
const marque = (m: number, e: EpreuveSaut) => e === 'hauteur'
  ? lireHauteur(m, SprinterApp.N.getLang() === 'fr' ? ',' : '.')
  : m.toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.');

/** Les marques de l'appareil, relues apres chaque concours. */
function useMemoire(e: EpreuveSaut): MemoireSaut {
  const partie = usePartieSaut();
  const [m, setM] = useState<MemoireSaut>(() => lireMemoire(CLES[e] || CLES.longueur));
  useEffect(() => { setM(lireMemoire(CLES[e] || CLES.longueur)); }, [e, partie]);
  // Les records et les resultats de duel restes sans reseau repartent au retour au menu (sauts-classement.ts).
  useEffect(() => { void renvoyerEnAttente(); }, [partie]);
  return m;
}

/** Le sous-titre de la carte JUMPER. */
export function SousTitreSauts({ tab }: { tab: string }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  useGameStore(() => N.getLang());
  return <>{tab === 'career'
    ? <>{N.t(TITRES_SAUT[e])} &mdash; {N.t('six_stages_bare')}</>
    : N.t(tab === 'oneshot' ? 'jumper_oneshot_desc' : 'jumper_versus_desc')}</>;
}

/** Les quatre sauts, a la place des distances (memes cases que LigneEpreuves). */
function LigneSauts() {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  return (
    <div className="grid grid-cols-4 gap-2">
      {EPREUVES_SAUT.map((x, i) => {
        const oui = e === x.cle;
        return (
          <motion.button key={x.cle} disabled={!x.ouverte} data-son="propre"
            onClick={() => { if (!oui) choisirEpreuveSaut(x.cle); }}
            whileTap={x.ouverte ? { scale: 0.93 } : undefined}
            animate={{ scale: oui ? 1 : 0.98 }}
            transition={{ type: 'spring', stiffness: 600, damping: 28, delay: i * 0.01 }}
            className={`h-10 md:h-14 rounded-xl font-bold tracking-wider border-b-2 text-[11px] max-[359px]:text-[9px] max-[359px]:tracking-normal md:text-sm transition-colors
              flex items-center justify-center gap-1
              ${oui
                ? 'bg-primary/20 text-primary border-primary shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.2)]'
                : x.ouverte ? 'bg-card/80 text-muted-foreground border-transparent hover:bg-white/10'
                            : 'bg-card/50 text-muted-foreground/40 border-transparent'}`}>
            {!x.ouverte && <Lock className="w-3 h-3 shrink-0" />}
            {N.t(x.nom)}
          </motion.button>
        );
      })}
    </div>
  );
}

/** L'onglet CARRIERE : les meilleurs sauts, puis les sauts et COMMENCER colles au bas. */
export function CarriereSauts({ ouvrir }: { ouvrir: () => void }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  const memoire = useMemoire(e);
  const ouverte = EPREUVES_SAUT.find(x => x.cle === e)!.ouverte;
  return <>
    <div className="bg-card/70 backdrop-blur-xl border border-white/10 rounded-2xl p-3 md:p-5 serre:py-2 shadow-2xl flex flex-col gap-2 md:gap-3 serre:gap-1.5">
      <div className="flex items-center gap-2">
        <img src={`${BASE}/icons/trophy.png`} alt="" className="w-4 h-4 shrink-0" />
        <h2 className="flex-1 min-w-0 font-bold tracking-widest text-primary text-[11px] md:text-sm leading-tight">
          {N.t('saut_meilleurs')}
        </h2>
        <button onClick={ouvrir} className="shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary font-bold tracking-widest text-[9px] md:text-[11px] hover:bg-primary/20">
          <Globe2 className="w-3 h-3" />{N.t('top500_court')}
        </button>
      </div>
      {memoire.pb && <p className="text-[10px] tracking-widest text-primary">
        {N.t('saut_record_perso')} <strong className="ml-1 font-mono text-white text-xs">{marque(memoire.pb.m, e)} m</strong>
      </p>}
      {!memoire.marques.length ? (
        <p className="text-[11px] md:text-sm text-center leading-snug text-muted-foreground">
          {N.t('saut_aucun')}{' — '}
          <span className="text-foreground/90 font-bold uppercase tracking-wide">
            {N.t('furthest')} {memoire.plusLoin} {N.t('of_six')}
          </span>
        </p>
      ) : (
        <div className="flex flex-col gap-1 serre:[&>*:nth-child(n+4)]:hidden">
          {memoire.marques.slice(0, 5).map((r, i) => (
            <div key={i} className="flex items-center text-[11px] md:text-sm font-mono bg-black/20 rounded-md px-2 py-1 md:px-3 md:py-1.5 border border-white/5">
              <span className="w-4 md:w-6 text-muted-foreground/50">{i + 1}.</span>
              <span className={`font-bold ml-1 md:ml-2 ${i === 0 ? 'text-primary' : i < 3 ? 'text-cyan-400' : 'text-foreground'}`}>
                {marque(r.m, e)} m
              </span>
              <div className="flex-1 ml-2 md:ml-4 h-1 md:h-1.5 bg-black/40 rounded-full overflow-hidden">
                <div className={`h-full ${i === 0 ? 'bg-primary' : i < 3 ? 'bg-cyan-400' : 'bg-white/40'}`}
                     style={{ width: `${(r.m / memoire.marques[0].m) * 100}%` }} />
              </div>
              <span className="ml-2 text-[9px] text-muted-foreground/60 truncate max-w-[6rem]">{N.levelName(r.etape)}</span>
            </div>
          ))}
        </div>
      )}
    </div>

    <div className="sticky bottom-0 z-10 flex flex-col gap-2 pt-2 pb-1 -mx-1 px-1 rounded-2xl bg-neutral-950/90 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2 px-1">
        <span className="text-[10px] md:text-xs font-bold tracking-widest text-primary">{N.t('pick_events')}</span>
      </div>
      <LigneSauts />
      <button onClick={() => lancerSaut(0, true)} disabled={!ouverte}
        className="w-full py-3 md:py-5 rounded-xl font-black font-display text-xl md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40">
        {N.t('start')}
      </button>
    </div>
  </>;
}

/**
 * LE NIVEAU ET LE STADE d'un concours, cote a cote (ChoixNiveau.tsx). Le niveau dit les adversaires, et une
 * etape s'ouvre d'un podium a la precedente ; le stade, lui, se choisit librement, ou reste celui du niveau.
 */
function ChoixSaut({ e, etape, setEtape, stade, setStade, debloque }: {
  e: EpreuveSaut; etape: number; setEtape: (i: number) => void; stade: string; setStade: (s: string) => void; debloque: number;
}) {
  const { N, LEVELS } = SprinterApp;
  const theme = (i: number) => String(LEVELS[stadeDeLEtape(i)]?.theme || 'day');
  const niveaux = plateauDe(e).map(([lo, hi], i) => ({
    cle: i, nom: N.levelName(i), vue: `saut-${theme(i)}`, numero: i + 1, detail: `${marque(lo, e)} – ${marque(hi, e)} m`,
    ferme: i > debloque ? N.t('saut_verrou') : undefined,
  }));
  const stades = [
    { cle: '', nom: N.t('choix_saut_auto'), vue: `saut-${theme(etape)}`, detail: nomDuStade(theme(etape)) },
    ...lieuxDesSauts().map(l => ({ cle: l.theme, nom: nomDuStade(l.theme), vue: `saut-${l.theme}` })),
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="min-w-0">
        <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary mb-2 serre:mb-1.5">{N.t('pick_level')}</h3>
        <ChoixNiveau titre={N.t('choix_saut_niveau')} valeur={etape} onChoisir={setEtape}
          rayons={[{ titre: N.t('choix_niveaux'), aide: N.t('choix_saut_marques'), lieux: niveaux }]} />
      </div>
      <div className="min-w-0">
        <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary mb-2 serre:mb-1.5">{N.t('choix_saut_ou')}</h3>
        <ChoixNiveau titre={N.t('choix_saut_stade')} valeur={stade} onChoisir={setStade}
          rayons={[{ titre: N.t('pick_venue'), lieux: stades }]} />
      </div>
    </div>
  );
}

/**
 * L'onglet ONE SHOT, comme celui de Sprinter (ModePanels, OneShotPanel) : les
 * epreuves, le NIVEAU et le STADE en images, puis LANCER.
 */
export function OneShotSauts() {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  const memoire = useMemoire(e);
  const ouverte = EPREUVES_SAUT.find(x => x.cle === e)!.ouverte;
  const plateau = plateauDe(e);
  const [etape, setEtape] = useState(() => Math.min(memoire.debloque, plateau.length - 1));
  useEffect(() => { setEtape(x => Math.min(x, memoire.debloque)); }, [e, memoire.debloque]);
  const [stade, setStade] = useState('');
  const possible = ouverte && etape <= memoire.debloque;
  return (
    <div className="flex flex-col gap-3 md:gap-4 serre:gap-2">
      <div className="bg-card/70 backdrop-blur-xl border border-white/10 rounded-2xl p-4 md:p-6 serre:p-3 shadow-2xl flex flex-col gap-4 serre:gap-2.5">
        <div>
          <h3 className="text-[10px] md:text-xs font-bold tracking-widest text-primary mb-2">{N.t('pick_events')}</h3>
          <LigneSauts />
        </div>
        <ChoixSaut e={e} etape={etape} setEtape={setEtape} stade={stade} setStade={setStade} debloque={ouverte ? memoire.debloque : -1} />
      </div>
      <button onClick={() => lancerSaut(etape, false, e, undefined, undefined, stade || undefined)} disabled={!possible}
        className="w-full py-3 md:py-5 serre:py-2.5 rounded-xl font-black font-display text-xl md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none">
        {N.t('launch_oneshot')}
      </button>
    </div>
  );
}

const distanceDe = (cm: number, e: EpreuveSaut) => marque(cm / 100, e) + ' m';

/**
 * LE POULS DE L'ARENE DES SAUTS — le meme bloc que celui de Sprinter
 * (arene/PoulsDuels) : le rang dans son etiquette inclinee, le titre, un fil
 * qui tourne, l'epee a droite et la jauge en liseré. Les donnees sont celles
 * de l'arene des sauts (/sauts/arene) : sa place, ses adversaires battus, celui
 * qui est juste devant. Toucher le bloc ouvre l'arene ; l'epee part en duel
 * contre le sauteur du dessus (ou le premier classe, si l'on n'y est pas).
 */
export function PoulsSauts({ ouvrir }: { ouvrir: () => void }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  const reduit = useAnimationsReduites();
  const [data, setData] = useState<ClassementSaut | null>(null);
  const [charge, setCharge] = useState(true);
  const [defiEnCours, setDefiEnCours] = useState(false);
  const [clignote, setClignote] = useState(false);
  const [flash, setFlash] = useState(0);

  useEffect(() => {
    let vivant = true;
    const ctl = new AbortController();
    const lire = () => lireTableau(e, 'arene', ctl.signal)
      .then(d => { if (vivant) { setData(d); setCharge(false); } })
      .catch(() => { if (vivant) setCharge(false); });
    setData(null); setCharge(true);
    void lire();
    const id = setInterval(() => { void lire(); }, 30000);
    return () => { vivant = false; ctl.abort(); clearInterval(id); };
  }, [e]);

  const lignes = data?.lignes || [];
  const moi = data?.moi || null;
  const dessus = moi ? lignes.find(l => !l.moi && l.place === moi.place - 1) || null : null;
  const cible = moi ? (dessus || lignes.find(l => !l.moi && l.place === moi.place + 1) || null)
    : lignes.find(l => !l.moi) || null;
  const part = moi && lignes.length ? Math.max(0.08, (lignes.length - moi.place + 1) / lignes.length) : 0;

  const fil: { cle: string; contenu: React.ReactNode }[] = [];
  if (moi && dessus) fil.push({ cle: 'rival' + dessus.id, contenu: <span className="text-foreground"><ArrowUp className="inline w-3 h-3 -mt-0.5 mr-0.5 text-primary" aria-hidden />
    {N.t('sp_pouls_rival', { nom: dessus.name, m: distanceDe(dessus.cm, e) })}</span> });
  if (moi && !dessus) fil.push({ cle: 'tete', contenu: <span className="text-primary">{N.t('pouls_tete')}</span> });
  if (!moi) fil.push({ cle: 'entrer', contenu: <span className="text-foreground">{N.t('pouls_entrer')}</span> });
  if (moi) fil.push({ cle: 'vict' + moi.victoires, contenu: <span>{N.t('sp_pouls_victoires', { n: String(moi.victoires), e: N.t(TITRES_SAUT[e]) })}</span> });
  if (moi) fil.push({ cle: 'rec' + moi.cm, contenu: <span>{N.t('sp_pouls_record', { m: distanceDe(moi.cm, e) })}</span> });
  if (!moi) fil.push({ cle: 'ep' + e, contenu: <span>{N.t(TITRES_SAUT[e])}</span> });

  const [tour, setTour] = useState(0);
  useEffect(() => {
    if (reduit || fil.length < 2) return;
    const id = setInterval(() => setTour(t => t + 1), 3600);
    return () => clearInterval(id);
  }, [reduit, fil.length]);
  const courant = fil.length ? fil[tour % fil.length] : null;

  const toucher = () => { sonArene(); buzz(12); setFlash(f => f + 1); ouvrir(); };
  const defier = async () => {
    if (!cible || defiEnCours) return;
    sonDefi(); buzz(22); setFlash(f => f + 1);
    setDefiEnCours(true); setClignote(true);
    await new Promise(r => setTimeout(r, reduit ? 0 : 420));
    setClignote(false);
    try {
      const duel = await defierSauteur(e, cible);
      lancerSaut(5, false, e, duel);
    } catch {
      // sans nom, ou sans reseau : l'arene s'ouvre, elle dit ce qui manque
      setDefiEnCours(false);
      ouvrir();
    }
  };

  return (
    <motion.div
      initial={reduit ? false : { opacity: 0, x: -24 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: DUREE.base, ease: COURBE.elan }}
      whileTap={reduit ? undefined : { scale: 0.985 }}
      className="relative w-full h-14 serre:h-12 flex items-stretch rounded-xl bg-black/80 backdrop-blur-md
                 border border-primary/55 overflow-hidden
                 shadow-[0_0_22px_rgb(var(--primaire-rgb)/0.18)]">
      {!reduit && (
        <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <motion.span className="absolute inset-y-0 -left-0 w-[calc(100%+80px)]
                                  bg-[repeating-linear-gradient(115deg,transparent_0_14px,rgb(var(--primaire-rgb)/0.07)_14px_16px)]"
                       animate={{ x: [0, -70.6] }}
                       transition={{ duration: 1.6, ease: 'linear', repeat: Infinity }} />
        </span>
      )}
      {!reduit && (
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-inset ring-primary"
                     initial={{ opacity: 0 }} animate={{ opacity: [0, 0.9, 0] }}
                     transition={{ duration: 1.1, ease: COURBE.respiration, repeat: Infinity, repeatDelay: 5, delay: 2 }} />
      )}
      {flash > 0 && (
        <motion.span key={flash} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-white"
                     initial={{ opacity: 0.45 }} animate={{ opacity: 0 }}
                     transition={{ duration: 0.28, ease: COURBE.sortie }} />
      )}
      <button onClick={toucher} aria-label={N.t('pouls_titre')} data-son="propre"
              className="relative flex-1 min-w-0 flex items-stretch text-left
                         hover:bg-white/[0.03] active:bg-white/[0.06] transition-colors">
        <motion.span className="relative shrink-0 -ml-2 pl-4 pr-3.5 flex items-center bg-primary text-background"
                     style={{ skewX: -12 }}
                     initial={reduit ? false : { scale: 1.25, opacity: 0 }}
                     animate={{ scale: 1, opacity: 1 }}
                     transition={reduit ? { duration: 0 } : { ...RESSORT.panneau, delay: 0.12 }}>
          <span className="skew-x-12 relative overflow-hidden h-8 flex items-center">
            {charge && !data ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : (
              <AnimatePresence initial={false} mode="popLayout">
                <motion.span key={moi?.place ?? 'non'}
                             initial={reduit ? false : { y: '100%', opacity: 0 }}
                             animate={{ y: 0, opacity: 1 }}
                             exit={reduit ? { opacity: 0 } : { y: '-100%', opacity: 0 }}
                             transition={{ duration: DUREE.base, ease: COURBE.elan }}
                             className="font-display font-black text-2xl serre:text-xl leading-none tabular-nums">
                  {moi ? N.ord(moi.place) : '—'}
                </motion.span>
              </AnimatePresence>
            )}
          </span>
        </motion.span>
        <span className="flex-1 min-w-0 flex flex-col justify-center gap-0.5 pl-3 pr-2">
          <span className="flex items-center gap-1.5 min-w-0">
            <motion.span className="shrink-0 text-primary"
                         animate={reduit ? undefined : { rotate: [0, -16, 0] }}
                         transition={{ duration: 0.45, ease: COURBE.elan, repeat: Infinity, repeatDelay: 7.6, delay: 1.2 }}>
              <Swords className="w-3.5 h-3.5" aria-hidden />
            </motion.span>
            <span className="font-display font-black italic tracking-wider text-primary text-[11px] serre:text-[10px] whitespace-nowrap">
              {N.t('pouls_titre')}
            </span>
          </span>
          <span className="relative h-4 overflow-hidden" aria-live="polite">
            <AnimatePresence initial={false} mode="wait">
              {courant && (
                <motion.span key={courant.cle}
                             initial={reduit ? { opacity: 0 } : { y: 10, opacity: 0 }}
                             animate={{ y: 0, opacity: 1, transition: { duration: DUREE.rapide, ease: COURBE.elan } }}
                             exit={reduit ? { opacity: 0 } : { y: -10, opacity: 0, transition: { duration: DUREE.instant, ease: [0.4, 0, 1, 1] } }}
                             className="absolute inset-0 flex items-center font-mono text-[10px] font-bold
                                        tracking-wide tabular-nums text-foreground/80 whitespace-nowrap overflow-hidden">
                  {courant.contenu}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </span>
      </button>

      {cible ? (
        <motion.button onClick={() => void defier()} disabled={defiEnCours} data-son="propre"
                aria-label={`${N.t('challenge_them')} ${cible.name}`}
                style={{ skewX: -12 }}
                initial={reduit ? false : { x: 40, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={reduit ? { duration: 0 } : { duration: DUREE.base, ease: COURBE.elan, delay: 0.18 }}
                className={`relative shrink-0 -mr-2 pl-3.5 pr-5 flex items-center overflow-hidden ${clignote ? 'clignote-arcade' : ''}
                           bg-primary text-background
                           hover:bg-primary/90 active:brightness-95 transition-[background-color,filter] disabled:opacity-70`}>
          {!reduit && (
            <motion.span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/2
                                                bg-[linear-gradient(90deg,transparent,rgb(255_255_255/0.45),transparent)]"
                         initial={{ x: '-120%' }} animate={{ x: '260%' }}
                         transition={{ duration: 0.7, ease: COURBE.sortie, repeat: Infinity, repeatDelay: 6.5, delay: 1.6 }} />
          )}
          <span className="skew-x-12 relative flex items-center gap-1.5">
            {defiEnCours && !clignote ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Swords className="w-4 h-4" aria-hidden />}
            <span className="font-display font-black italic text-sm serre:text-xs tracking-wider">{N.t('challenge_them')}</span>
            <span className="flex -ml-0.5" aria-hidden>
              {[0, 1, 2].map(i => (
                <motion.span key={i} className="-mx-[3px]"
                             animate={reduit ? { opacity: 0.8 } : { opacity: [0.25, 1, 0.25] }}
                             transition={reduit ? { duration: 0 } : { duration: 0.9, ease: 'linear', repeat: Infinity, delay: i * 0.15 }}>
                  <ChevronRight className="w-3.5 h-3.5" strokeWidth={3} />
                </motion.span>
              ))}
            </span>
          </span>
        </motion.button>
      ) : (
        <span className="relative shrink-0 w-8 flex items-center justify-center text-primary/60" aria-hidden>
          <ChevronRight className="w-4 h-4" />
        </span>
      )}

      <span className="pointer-events-none absolute left-0 right-0 bottom-0 h-[3px] bg-white/10" aria-hidden>
        <motion.span className="block h-full w-full bg-primary origin-left"
                     initial={reduit ? false : { scaleX: 0 }}
                     animate={{ scaleX: part }}
                     transition={reduit ? { duration: 0 } : { ...RESSORT.jauge, delay: 0.3 }} />
      </span>
    </motion.div>
  );
}

/**
 * L'onglet DEFI, dans l'ordre de Sprinter (ModePanels, ChallengePanel) : le
 * direct d'abord, puis le CODE DU DEFI — ou l'on charge le fantome d'un autre
 * et ou l'on envoie le sien, sur 1 saut ou sur 3. Choisir un adversaire passe,
 * comme chez Sprinter, par l'arene juste au-dessus (son bloc et son epee).
 */
export function DefiSauts() {
  const { N } = SprinterApp;
  return <div className="flex flex-col gap-3 md:gap-4">
    <DefisRecusSauts ouvrir={code => ouvrirFantomeSaut(code)} />
    <CartePage titre={N.t('sj_titre')} sous={N.t(JUMPER_CORRECTIFS ? 'sj_desc_mini' : 'sj_desc')} icone={<Radio size={17} />}
      couleur="text-primary" ouverte={false} onOuvrir={() => ouvrirConcoursDirect()} />
    <CartePage titre={N.t('challenge_code')} sous={N.t('sf_code_sous')} icone={<Swords size={17} />}
      couleur="text-primary" ouverte={false} onOuvrir={() => ouvrirFantomeSaut()} />
  </div>;
}

const PUCE = 'shrink-0 min-w-[3.75rem] flex-1 px-3 py-2 rounded-xl font-bold tracking-wider whitespace-nowrap transition-all flex items-center justify-center gap-1 leading-tight text-xs md:text-sm';
const PUCE_ON = 'bg-primary text-background shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.25)]';
const PUCE_OFF = 'text-muted-foreground hover:text-foreground hover:bg-white/5';

/** Les sauts, en pastilles : la rangee des epreuves du TOP 500 de Sprinter. */
function PucesSauts() {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  return (
    <div className="flex gap-1 p-1 w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden rounded-2xl bg-black/30 border border-white/10">
      {EPREUVES_SAUT.map(x => (
        <button key={x.cle} disabled={!x.ouverte} aria-pressed={e === x.cle}
          onClick={() => { if (e !== x.cle) choisirEpreuveSaut(x.cle); }}
          className={`${PUCE} ${e === x.cle ? PUCE_ON : PUCE_OFF} disabled:opacity-40 disabled:pointer-events-none`}>
          {!x.ouverte && <Lock className="w-3 h-3 shrink-0" />}{N.t(x.nom)}
        </button>
      ))}
    </div>
  );
}

/**
 * L'ONGLET RECORDS DE JUMPER (16/12/2026, « ajoute les ») : celui de Sprinter
 * (PanneauRecords.tsx) — le record du monde, ceux des continents, ceux des
 * pays selon le drapeau de leur detenteur, ceux des stades — en metres, sur
 * l'epreuve choisie dans la rangee du haut.
 */
function RecordsSauts({ e }: { e: EpreuveSaut }) {
  const charger = React.useCallback(() => lireRecordsSauts(e), [e]);
  const valeur = React.useCallback((l: { cm?: number } | null | undefined) => (l && l.cm ? marque(l.cm / 100, e) : '—'), [e]);
  return <PanneauRecords epreuve={e} charger={charger} valeur={valeur} />;
}

/**
 * LE TOP 500 ET L'ARENE DES SAUTS, EN PLEIN ECRAN, comme ceux de Sprinter
 * (LeaderboardScreen et DuelRanking) : le meme en-tete, la meme croix, les
 * memes pastilles d'epreuve et les memes lignes. Le TOP 500 a, comme celui de
 * Sprinter, ses marques a soi a cote du classement (MES SAUTS).
 *
 * OUVERT DEPUIS LE SALON D'UN CONCOURS EN DIRECT (`surInviter`), il sert a
 * convier, comme le classement des duels depuis le salon de Sprinter : chaque
 * ligne porte INVITER au lieu de defier, l'epreuve est celle de la salle, et
 * DUELS / TOP 500 se choisissent d'une touche (15/12/2026).
 */
export function TableauSauts({ tableau, ouvrir, epreuve, surInviter, convies = [] }: {
  tableau: TableauSaut; ouvrir: (t: TableauSaut | null) => void;
  epreuve?: EpreuveSaut; surInviter?: (nom: string) => Promise<boolean>; convies?: string[];
}) {
  const { N } = SprinterApp;
  const choix = useEpreuveSaut();
  const e = epreuve ?? choix;
  const [cat, setCat] = useState<'concours' | 'mes' | 'records'>('concours');
  useRetour(() => ouvrir(null));
  const arene = tableau === 'arene';
  const invite = !!surInviter;
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm flex flex-col items-center pointer-events-auto overflow-y-auto overflow-x-hidden
                    px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]"
         role="dialog" aria-modal="true" aria-label={N.t(arene ? 'duel_title' : 'top500')}>
      <div className="w-full max-w-lg mx-auto flex flex-col items-center py-6 md:py-8 gap-4">
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {arene ? <Swords className="w-5 h-5 text-primary shrink-0" /> : <img src={`${BASE}/icons/trophy.png`} alt="" className="w-5 h-5" />}
            <div className="flex flex-col min-w-0">
              <h2 className="font-black font-display tracking-tight text-primary text-xl md:text-2xl leading-tight">
                {N.t(arene ? 'duel_title' : 'top500')}
              </h2>
              <span className="text-[9px] md:text-[10px] text-muted-foreground tracking-wide">
                {N.t(arene ? 'duel_sub' : cat === 'mes' ? 'sp_mes_sub' : cat === 'records' ? 'saut_records_sub' : 'sp_top_sub')}
              </span>
            </div>
          </div>
          <button onClick={() => ouvrir(null)} aria-label={N.t('close')}
            className="shrink-0 p-2 rounded-xl bg-card/80 border border-white/10 hover:bg-white/10 transition-colors">
            <img src={`${BASE}/icons/cross.png`} alt="" className="w-4 h-4 opacity-80" />
          </button>
        </div>

        {invite ? <>
          <p className="w-full text-[9px] md:text-[10px] text-muted-foreground/80 text-center leading-snug px-2">
            {N.t('disc_' + e)} · {N.t('live_choisir_sub')}
          </p>
          <div className="flex gap-1 p-1 w-full rounded-2xl bg-black/30 border border-white/10">
            {(['arene', 'top'] as const).map(t => (
              <button key={t} onClick={() => { if (t !== tableau) ouvrir(t); }} aria-pressed={t === tableau}
                className={`${PUCE} ${t === tableau ? PUCE_ON : PUCE_OFF}`}>
                {N.t(t === 'arene' ? 'defi_onglet_duels' : 'defi_onglet_top')}
              </button>
            ))}
          </div>
        </> : <>
        {(arene || cat === 'concours') && <p className="w-full text-[9px] md:text-[10px] text-muted-foreground/80 text-center leading-snug px-2">{N.t(arene ? 'saut_arene_tri' : 'saut_top_txt')}</p>}

        <div className="w-full flex flex-col gap-1.5">
          {arene && <span className="text-[9px] md:text-[10px] font-bold tracking-widest text-muted-foreground text-center">{N.t('sp_duel_sur')}</span>}
          <PucesSauts />
        </div>
        </>}

        {!arene && !invite && (
          <div className="flex gap-1 p-1 rounded-2xl bg-black/30 border border-white/10 w-full">
            {/* RECORDS : le monde, les continents, les pays, les stades — sous la regle des records (canal.ts) */}
            {([['concours', 'sp_cat_concours'], ['mes', 'sp_cat_mes'], ...(SAUTS_RECORDS_DU_MONDE ? [['records', 'cat_records'] as const] : [])] as const).map(([id, cle]) => (
              <button key={id} onClick={() => setCat(id)} aria-pressed={cat === id}
                className={`flex-1 min-w-0 px-1 py-2 rounded-xl font-bold tracking-wide md:tracking-wider text-center text-[10px] md:text-[11px] leading-tight transition-all
                  ${cat === id ? 'bg-primary text-background shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.25)]' : 'text-muted-foreground hover:text-foreground hover:bg-white/5'}`}>
                {N.t(cle)}
              </button>
            ))}
          </div>
        )}

        {!arene && !invite && cat === 'mes' ? <MesSauts e={e} />
          : !arene && !invite && cat === 'records' ? <RecordsSauts key={e} e={e} />
          : <ListeSauts key={e + tableau} e={e} tableau={tableau} surInviter={surInviter} convies={convies} />}
      </div>
    </div>, document.body);
}

/** MES SAUTS : les meilleurs concours gardes sur l'appareil, comme MES COURSES. */
function MesSauts({ e }: { e: EpreuveSaut }) {
  const { N } = SprinterApp;
  const memoire = useMemoire(e);
  return (
    <div className="w-full bg-card/70 border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl">
      {!memoire.marques.length ? (
        <p className="text-center text-sm text-muted-foreground py-6">{N.t('sp_mes_vide')}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {memoire.pb && <div className="flex items-baseline justify-between px-1 pb-2 mb-1 border-b border-white/10">
            <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground">{N.t('saut_record_perso')}</span>
            <span className="font-mono font-bold text-sm text-primary">{marque(memoire.pb.m, e)} m</span>
          </div>}
          {memoire.marques.map((r, i) => (
            <div key={i} className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${i === 0 ? 'bg-primary/10 border-primary/30' : 'border-white/5 bg-black/20'}`}>
              <span className="text-[10px] md:text-xs text-muted-foreground truncate">{i + 1}. {N.levelName(r.etape)}</span>
              <span className={`font-mono font-bold text-sm md:text-base shrink-0 tabular-nums ${i === 0 ? 'text-primary' : 'text-foreground'}`}>{marque(r.m, e)} m</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ListeSauts({ e, tableau, surInviter, convies = [] }: {
  e: EpreuveSaut; tableau: TableauSaut; surInviter?: (nom: string) => Promise<boolean>; convies?: string[];
}) {
  const { N } = SprinterApp;
  /** La ligne dont l'invitation part : une a la fois, comme dans Sprinter. */
  const [invitEnCours, inviterEnCours] = useState<string | null>(null);
  const { pb } = useMemoire(e);
  const [data, setData] = useState<ClassementSaut | null>(null);
  const [erreur, setErreur] = useState('');
  const [version, actualiser] = useState(0);
  const [attente, patienter] = useState(false);
  const [rival, choisir] = useState<LigneSaut | null>(null);
  useRetour(() => choisir(null), !!rival);
  const actif = React.useRef(false);
  const arene = tableau === 'arene';
  const distance = (cm: number) => distanceDe(cm, e);
  useEffect(() => {
    const ctl = new AbortController();
    actif.current = true;
    setErreur(''); setData(null); choisir(null);
    lireTableau(e, tableau, ctl.signal).then(setData).catch(() => {
      if (!ctl.signal.aborted) setErreur('saut_indisponible');
    });
    return () => { actif.current = false; ctl.abort(); };
  }, [e, tableau, version]);
  async function confirmer() {
    patienter(true);
    try {
      if (rival) {
        const duel = await defierSauteur(e, rival);
        if (actif.current) lancerSaut(5, false, e, duel);
      } else if (pb) {
        await publierSaut(e, pb.m, pb.vent);
        actualiser(v => v + 1);
      }
    } catch (err) {
      setErreur(err instanceof Error && err.message.startsWith('saut_') ? err.message : 'saut_indisponible');
    } finally { patienter(false); }
  }
  async function inviter(nom: string) {
    if (!surInviter || invitEnCours || convies.includes(nom)) return;
    inviterEnCours(nom);
    try { await surInviter(nom); } catch { /* le salon dit qui n'a pas ete joint */ }
    finally { if (actif.current) inviterEnCours(null); }
  }
  const cadre = 'w-full bg-card/70 border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl';
  if (erreur) return <div className={cadre + ' text-center py-6'}>
    <p role="alert" className="text-sm text-muted-foreground">{N.t(erreur)}</p>
    <button className="mt-3 px-4 py-2 rounded-xl bg-card/80 border border-white/10 text-xs font-bold tracking-widest text-primary" onClick={() => actualiser(v => v + 1)}>{N.t('saut_reessayer')}</button>
  </div>;
  if (!data) return <div className={cadre}><p className="text-center text-sm text-muted-foreground py-6">{N.t('loading_ranks')}</p></div>;
  if (rival) return <div className={cadre + ' text-center flex flex-col gap-3'}>
    <p className="font-bold text-base truncate">{rival.name}</p>
    <p className="text-4xl font-display font-black text-primary">{distance(rival.cm)}</p>
    <p className="text-sm text-white/80">{N.t(e === 'hauteur' ? 'saut_duel_haut' : 'saut_defi_txt')}</p>
    <button disabled={attente} onClick={confirmer}
      className="w-full py-3 rounded-xl font-black font-display text-lg tracking-widest text-background bg-primary hover:bg-primary/90 border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 disabled:opacity-50">
      {N.t('challenge_them')}
    </button>
    <button disabled={attente} onClick={() => choisir(null)} className="text-[11px] tracking-wide py-2 text-white/70">{N.t('saut_defier')}</button>
  </div>;
  const moi = data.moi;
  return <>
    {moi && <div className="w-full bg-primary/10 border border-primary/30 rounded-xl px-4 py-2 flex items-center justify-between gap-2">
      <span className="font-bold text-primary tracking-widest text-sm">{N.t('your_rank', { r: String(moi.place) })}</span>
      {arene && <span className="flex items-center gap-1 text-primary text-xs font-bold"><Swords size={13} />{moi.victoires}</span>}
      <span className="font-mono font-bold text-primary text-sm">{distance(moi.cm)}</span>
    </div>}
    {!surInviter && pb && Math.round(pb.m * 100) > (moi?.cm ?? 0) && (e === 'hauteur' || (pb.vent != null && pb.vent <= 2)) &&
      <button disabled={attente} className="text-xs font-bold tracking-widest text-primary py-1" onClick={confirmer}>{N.t('saut_publier')} · {marque(pb.m, e)} m</button>}
    <div className={cadre}>
      {(!data.lignes.length || (arene && data.lignes.every(l => l.moi))) ? (
        <p className="text-sm text-center py-6 text-muted-foreground">{N.t(moi ? 'saut_seul' : 'saut_vide')}</p>
      ) : <>
        <div className="flex items-baseline justify-between px-1 pb-2 mb-1 border-b border-white/10">
          <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground">{N.t('sp_compte', { n: String(data.lignes.length) })}</span>
          <span className="text-[9px] md:text-[10px] text-muted-foreground/70 text-right">{N.t(arene ? 'saut_victoires' : TITRES_SAUT[e])}</span>
        </div>
        <ol className="flex flex-col gap-1.5 max-h-[calc(100dvh-22rem)] min-h-[40vh] overflow-y-auto overscroll-contain pr-1 touch-pan-y">
          {data.lignes.map(l => {
            const r = l.place;
            return <li key={l.id} className={`flex items-center justify-between px-3 py-2 rounded-xl border ${l.moi ? 'bg-primary/15 border-primary/40' : 'border-white/5 bg-black/20'}`}>
              <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0 pr-2">
                <span className={`font-bold w-6 md:w-8 shrink-0 text-xs md:text-sm ${r === 1 ? 'text-primary' : r === 2 ? 'text-slate-300' : r === 3 ? 'text-amber-600' : 'text-muted-foreground'}`}>{r}.</span>
                <span className={`font-bold tracking-wide truncate text-xs md:text-sm ${l.moi ? 'text-primary' : 'text-foreground'}`}>{l.name}</span>
              </div>
              {arene && <span className="shrink-0 mr-2 text-primary flex items-center gap-1 text-xs font-bold" title={N.t('saut_victoires')}><Swords size={12} />{l.victoires}</span>}
              {surInviter ? !l.moi && (
                // Une ligne deja conviee reste allumee et ne se reclique pas
                // (DuelRanking, la meme regle) : sinon trois invitations
                // partiraient a la meme personne sans qu'on s'en apercoive.
                <button disabled={!!invitEnCours || convies.includes(l.name)} onClick={() => inviter(l.name)}
                  title={`${N.t('live_inviter')} — ${l.name}`} aria-label={`${N.t('live_inviter')} ${l.name}`}
                  className={`shrink-0 mr-2 w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center border transition-colors disabled:opacity-100 ${
                    convies.includes(l.name) ? 'text-background bg-emerald-400 border-emerald-400'
                      : 'text-primary/70 border-primary/30 hover:bg-primary/15 hover:text-primary'}`}>
                  {invitEnCours === l.name ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    : convies.includes(l.name) ? <Check className="w-3.5 h-3.5 md:w-4 md:h-4" />
                    : <Radio className="w-3.5 h-3.5 md:w-4 md:h-4" />}
                </button>
              ) : DUELS_OUVERTS && !l.moi && (
                <button disabled={attente} onClick={() => choisir(l)}
                  title={`${N.t('challenge_them')} — ${l.name}`} aria-label={`${N.t('challenge_them')} ${l.name}`}
                  className="shrink-0 mr-2 w-7 h-7 md:w-8 md:h-8 rounded-lg flex items-center justify-center text-primary/70 border border-primary/30 hover:bg-primary/15 hover:text-primary transition-colors">
                  <Swords className="w-3.5 h-3.5 md:w-4 md:h-4" />
                </button>
              )}
              <span className={`font-mono font-bold text-sm md:text-base whitespace-nowrap tabular-nums ${r === 1 ? 'text-primary' : 'text-foreground'}`}>{distance(l.cm)}</span>
            </li>;
          })}
        </ol>
      </>}
    </div>
  </>;
}

/** Le reglement et « comment on saute », ouverts depuis le pied de l'accueil. */
export function AideSauts() {
  const { N } = SprinterApp;
  const aide = useAideSaut();
  const e = useEpreuveSaut();
  if (!aide) return null;
  return (
    <div className="fixed inset-0 z-[48] flex items-center justify-center bg-black/60 pointer-events-auto" onClick={() => ouvrirAideSaut(null)}>
      <div className="w-[min(92vw,24rem)] rounded-2xl border border-white/12 bg-[rgba(9,12,24,0.92)] p-4 flex flex-col gap-3" onClick={ev => ev.stopPropagation()}>
        <p className="font-display font-black text-xl text-primary tracking-tight">{N.t(TITRES_SAUT[e])}</p>
        {aide === 'jeu' ? (
          <ol className="flex flex-col gap-1.5">
            {(AIDES[e] || []).map((k, i) => (
              <li key={k} className="flex gap-2 text-[12px] leading-snug text-white/80">
                <span className="font-mono font-bold shrink-0 text-primary">{i + 1}</span><span>{N.t(k)}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="flex flex-col gap-1.5 text-[12px] leading-snug text-white/80">
            <p>{N.t(e === 'hauteur' ? 'haut_cotes' : e === 'triple' ? 'triple_cotes' : 'saut_cotes')}</p>
            <p>{N.t(e === 'hauteur' ? 'haut_regle' : 'saut_regle')}</p>
            <p className="text-white/50">{N.t('saut_verrou')}</p>
          </div>
        )}
        <button onClick={() => ouvrirAideSaut(null)} className="py-2 rounded-xl bg-primary text-black font-black tracking-widest text-sm">OK</button>
      </div>
    </div>
  );
}
