import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Swords } from 'lucide-react';
import { SprinterApp, useGameStore } from '@/game/engine';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { LONGUEUR_OUVERTE, TRIPLE_OUVERT, HAUTEUR_OUVERTE } from '@/game/canal';
import { lireHauteur } from '@/game/hauteur.js';
import { PLATEAU as PLATEAU_LONGUEUR } from '@/game/longueur-jeu.js';
import { PLATEAU_TRIPLE } from '@/game/triple-jeu.js';
import { PLATEAU as PLATEAU_HAUTEUR } from '@/game/hauteur-jeu.js';
import { ChoixNiveau } from './ChoixNiveau';
import { lieuxDesSauts, stadeDeLEtape } from '@/game/sauts-stades.js';
import { nomDuStade } from '@/game/records-monde';
import { lireMemoire, type MemoireSaut } from './sauts-commun';
import {
  choisirEpreuveSaut, lancerSaut, ouvrirAideSaut, useAideSaut, useEpreuveSaut, usePartieSaut,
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
  if (e === 'triple') return PLATEAU_TRIPLE as [number, number][];
  if (e === 'hauteur') return (PLATEAU_HAUTEUR as any[]).map(p => p.niveaux as [number, number]);
  return PLATEAU_LONGUEUR as [number, number][];
}
const marque = (m: number, e: EpreuveSaut) => e === 'hauteur'
  ? lireHauteur(m, SprinterApp.N.getLang() === 'fr' ? ',' : '.')
  : m.toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.');

/** Les marques de l'appareil, relues apres chaque concours. */
function useMemoire(e: EpreuveSaut): MemoireSaut {
  const partie = usePartieSaut();
  const [m, setM] = useState<MemoireSaut>(() => lireMemoire(CLES[e] || CLES.longueur));
  useEffect(() => { setM(lireMemoire(CLES[e] || CLES.longueur)); }, [e, partie]);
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
            className={`h-10 md:h-14 rounded-xl font-bold tracking-wider border-b-2 text-[11px] md:text-sm transition-colors
              flex items-center justify-center gap-1
              ${oui
                ? 'bg-primary/20 text-primary border-primary shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.2)]'
                : x.ouverte ? 'bg-card/80 text-muted-foreground border-transparent hover:bg-white/10'
                            : 'bg-card/50 text-muted-foreground/40 border-transparent'}`}>
            {!x.ouverte && <Lock className="w-3 h-3" />}
            {N.t(x.nom)}
          </motion.button>
        );
      })}
    </div>
  );
}

/** L'onglet CARRIERE : les meilleurs sauts, puis les sauts et COMMENCER colles au bas. */
export function CarriereSauts() {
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
        {memoire.pb && (
          <span className="shrink-0 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary font-bold tracking-widest text-[9px] md:text-[11px]">
            {N.t('saut_rp')} {marque(memoire.pb.m, e)} m
          </span>
        )}
      </div>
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
      <button onClick={() => lancerSaut(etape, false, e, stade || undefined)} disabled={!possible}
        className="w-full py-3 md:py-5 serre:py-2.5 rounded-xl font-black font-display text-xl md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] disabled:opacity-40 disabled:pointer-events-none disabled:shadow-none">
        {N.t('launch_oneshot')}
      </button>
    </div>
  );
}

/** L'onglet DEFI : les sauts n'ont pas encore de duels. */
export function DefiSauts() {
  const { N } = SprinterApp;
  return (
    <div className="bg-card/70 backdrop-blur-xl border border-primary/30 rounded-2xl p-4 shadow-2xl flex flex-col items-center gap-2 text-center">
      <Swords className="w-6 h-6 text-primary" />
      <p className="font-bold tracking-widest text-primary text-sm">{N.t('jumper_versus_titre')}</p>
      <p className="text-[11px] leading-snug text-foreground/70">{N.t('jumper_versus_txt')}</p>
      <span className="mt-1 flex items-center gap-1.5 text-[9px] tracking-widest text-white/40">
        <Lock className="w-3 h-3" /> {N.t('monde_bientot')}
      </span>
    </div>
  );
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
