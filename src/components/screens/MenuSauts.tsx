import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRetour } from '@/hooks/use-retour';
import { motion } from 'framer-motion';
import { ChevronRight, Ghost, Globe2, Loader2, Lock, Radio, Swords, X } from 'lucide-react';
import { SprinterApp, useGameStore } from '@/game/engine';
import '@/game/sauts-mots.js'; // les mots des sauts, hors de la table commune
import { LONGUEUR_OUVERTE, TRIPLE_OUVERT, HAUTEUR_OUVERTE } from '@/game/canal';
import { lireHauteur } from '@/game/hauteur.js';
import { PLATEAU as PLATEAU_LONGUEUR } from '@/game/longueur-jeu.js';
import { PLATEAU_TRIPLE } from '@/game/triple-jeu.js';
import { PLATEAU as PLATEAU_HAUTEUR } from '@/game/hauteur-jeu.js';
import { CartePage } from './Repliable';
import { DUELS_OUVERTS } from '@/game/duels';
import { lireTableau, publierSaut, defierSauteur, type ClassementSaut, type LigneSaut, type TableauSaut } from '@/game/sauts-classement';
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

/** L'onglet ONE SHOT : un concours, a l'etape de son choix parmi celles qu'on a ouvertes. */
export function OneShotSauts() {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  const memoire = useMemoire(e);
  const ouverte = EPREUVES_SAUT.find(x => x.cle === e)!.ouverte;
  return (
    <div className="flex flex-col gap-3">
      <LigneSauts />
      <div className="bg-card/70 backdrop-blur-xl border border-white/10 rounded-2xl p-3 md:p-4 shadow-2xl flex flex-col gap-2">
        <p className="text-[10px] tracking-widest uppercase text-muted-foreground">{N.t('jumper_oneshot_choix')}</p>
        {plateauDe(e).map(([lo, hi], i) => {
          const ok = ouverte && i <= memoire.debloque;
          return (
            <button key={i} disabled={!ok} onClick={() => lancerSaut(i, false)}
              className={`w-full px-3 py-2.5 rounded-xl border flex items-center gap-3 text-left transition-colors
                ${ok ? 'border-white/15 bg-black/30 hover:bg-white/10' : 'border-white/5 bg-black/20'}`}>
              <span className="w-5 font-mono text-[11px] text-primary">{i + 1}</span>
              <span className="flex-1 min-w-0 flex flex-col">
                <span className={`font-bold tracking-widest text-[11px] md:text-sm ${ok ? 'text-foreground' : 'text-foreground/35'}`}>
                  {N.levelName(i)}
                </span>
                <span className="font-mono text-[9px] text-muted-foreground/70">
                  {marque(lo, e)} – {marque(hi, e)} m
                </span>
              </span>
              {ok ? <span className="text-[9px] tracking-widest text-primary">{N.t('monde_jouer')}</span>
                  : <Lock className="w-3.5 h-3.5 text-white/30" />}
            </button>
          );
        })}
        <p className="text-center text-[9px] text-muted-foreground/60">{N.t('saut_verrou')}</p>
      </div>
    </div>
  );
}

export function AccesAreneSauts({ ouvrir }: { ouvrir: () => void }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  return <button onClick={ouvrir} className="flex items-stretch overflow-hidden rounded-xl border border-primary/60 bg-neutral-950/95 text-left text-primary">
    <span className="bg-primary -skew-x-12 -ml-2 pl-5 pr-3 flex items-center text-background"><Swords className="w-5 h-5 skew-x-12" /></span>
    <span className="flex-1 min-w-0 px-3 py-1.5">
      <span className="block font-display font-black italic text-[11px] tracking-wider">{N.t('pouls_titre')}</span>
      <span className="block text-[10px] text-white/85 font-bold tracking-wide">{N.t(TITRES_SAUT[e])}</span>
    </span>
    <span className="flex items-center bg-primary text-background -skew-x-12 -mr-2 pl-3 pr-4">
      <span className="flex items-center gap-1 skew-x-12 font-black italic font-display text-xs tracking-wider">
        {N.t('challenge_them')} <ChevronRight className="w-4 h-4 motion-safe:animate-pulse" />
      </span>
    </span>
  </button>;
}

const boutonPrincipal = 'w-full rounded-xl bg-primary text-background font-display font-black text-sm tracking-wider py-3 disabled:opacity-50';

export function DefiSauts({ ouvrir }: { ouvrir: () => void }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  return <div className="flex flex-col gap-2">
    <LigneSauts />
    <CartePage titre={N.t('sj_titre')} sous={N.t('sj_desc')} icone={<Radio size={17} />}
      couleur="text-primary" ouverte={false} onOuvrir={ouvrirConcoursDirect} />
    <CartePage titre={N.t('sf_titre')} sous={N.t('sf_desc')} icone={<Ghost size={17} />}
      couleur="text-cyan-300" ouverte={false} onOuvrir={ouvrirFantomeSaut} />
    {DUELS_OUVERTS && <CartePage titre={N.t('saut_defier')} sous={N.t(e === 'hauteur' ? 'saut_duel_haut' : 'saut_defi_txt')}
      icone={<Swords size={17} />} couleur="text-yellow-300" ouverte={false} onOuvrir={ouvrir} />}
  </div>;
}

export function TableauSauts({ tableau, ouvrir }: { tableau: TableauSaut; ouvrir: (t: TableauSaut | null) => void }) {
  const { N } = SprinterApp;
  const e = useEpreuveSaut();
  useRetour(() => ouvrir(null));
  return createPortal(<div className="fixed inset-0 z-[60] pointer-events-auto flex items-center justify-center bg-black/70 backdrop-blur-sm p-3"
              onClick={() => ouvrir(null)}>
    <section role="dialog" aria-modal="true" aria-label={N.t(TITRES_SAUT[e])}
      onClick={ev => ev.stopPropagation()}
      className="flex flex-col gap-3 p-3 w-full max-w-md max-h-[90dvh] rounded-2xl bg-[#090e18] border border-primary/30 shadow-2xl">
      <header className="flex items-center justify-between">
        <h2 className="font-display font-black italic text-primary text-base max-[359px]:text-sm sm:text-lg">JUMPER <span className="text-white">· {N.t(TITRES_SAUT[e])}</span></h2>
        <button className="p-2 rounded-full bg-white/10" aria-label={N.t('close')} onClick={() => ouvrir(null)}><X size={16} /></button>
      </header>
      <LigneSauts />
      <div className="flex rounded-xl bg-black/60 p-1 gap-1">
        {(['top', 'arene'] as const).map(t => (t === 'top' || DUELS_OUVERTS) &&
          <button key={t} onClick={() => ouvrir(t)} aria-pressed={t === tableau}
            className={'flex-1 flex justify-center items-center gap-1.5 py-2 rounded-lg text-[10px] font-bold tracking-wide ' +
              (t === tableau ? 'bg-primary text-background' : 'text-white/70')}>
            {t === 'top' ? <Globe2 size={14} /> : <Swords size={14} />}
            {N.t(t === 'top' ? 'top500_court' : 'pouls_titre')}
          </button>)}
      </div>
      <ListeSauts key={e + tableau} e={e} tableau={tableau} />
    </section>
  </div>, document.body);
}

function ListeSauts({ e, tableau }: { e: EpreuveSaut; tableau: TableauSaut }) {
  const { N } = SprinterApp;
  const { pb } = useMemoire(e);
  const [data, setData] = useState<ClassementSaut | null>(null);
  const [erreur, setErreur] = useState('');
  const [version, actualiser] = useState(0);
  const [attente, patienter] = useState(false);
  const [rival, choisir] = useState<LigneSaut | null>(null);
  useRetour(() => choisir(null), !!rival);
  const actif = React.useRef(false);
  const arene = tableau === 'arene';
  const distance = (cm: number) => marque(cm / 100, e) + ' m';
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
  if (erreur) return <div className="text-center text-sm py-4">
    <p role="alert">{N.t(erreur)}</p>
    <button className="mt-3 p-2 text-primary font-bold" onClick={() => actualiser(v => v + 1)}>{N.t('saut_reessayer')}</button>
  </div>;
  if (!data) return <Loader2 className="mx-auto my-6 animate-spin text-primary" />;
  if (rival) return <div className="text-center flex flex-col gap-3 py-2">
    <p className="font-bold text-base truncate">{rival.name}</p>
    <p className="text-4xl font-display font-black text-primary">{distance(rival.cm)}</p>
    <p className="text-sm text-white/80">{N.t(e === 'hauteur' ? 'saut_duel_haut' : 'saut_defi_txt')}</p>
    <button disabled={attente} onClick={confirmer} className={boutonPrincipal}>{N.t('challenge_them')}</button>
    <button disabled={attente} onClick={() => choisir(null)} className="text-[11px] tracking-wide py-2 text-white/70">{N.t('saut_defier')}</button>
  </div>;
  const moi = data.moi;
  return <>
    <p className="text-[11px] leading-snug text-white/70">{N.t(arene ? 'saut_arene_tri' : 'saut_top_txt')}</p>
    {moi && <div className="flex justify-between items-center rounded-xl bg-primary/10 px-3 py-2 text-primary text-xs font-bold">
      <span>#{moi.place} · {N.t('you')}</span>
      {arene && <span className="flex items-center gap-1"><Swords size={13} />{moi.victoires}</span>}
      <span className="font-mono">{distance(moi.cm)}</span>
    </div>}
    {pb && Math.round(pb.m * 100) > (moi?.cm ?? 0) && (e === 'hauteur' || (pb.vent != null && pb.vent <= 2)) &&
      <button disabled={attente} className="text-xs font-bold text-primary py-2" onClick={confirmer}>{N.t('saut_publier')} · {marque(pb.m, e)} m</button>}
    {(!data.lignes.length || (arene && data.lignes.every(l => l.moi))) &&
      <p className="text-sm text-center my-4 text-white/80">{N.t(moi ? 'saut_seul' : 'saut_vide')}</p>}
    <ol className="min-h-0 overflow-y-auto overscroll-contain space-y-1 touch-pan-y">
      {data.lignes.map(l => <li key={l.id} className={'flex gap-2 items-center px-2 py-2 rounded-lg text-xs ' + (l.moi ? 'bg-primary/10 text-primary' : 'bg-white/5')}>
        <span className="w-6 font-mono text-white/60">{l.place}</span>
        <span className="flex-1 truncate font-bold">{l.name}</span>
        {arene && <span className="text-primary flex items-center gap-1 font-bold" title={N.t('saut_victoires')}><Swords size={12}/>{l.victoires}</span>}
        <span className="font-mono font-bold">{distance(l.cm)}</span>
        {DUELS_OUVERTS && !!l.moi && <span className={'text-center text-[10px] font-bold ' + (arene ? 'w-[51px]' : 'w-[30px]')}>{N.t('you')}</span>}
        {DUELS_OUVERTS && !l.moi && <button disabled={attente} onClick={() => choisir(l)} aria-label={N.t('challenge_them') + ' ' + l.name}
          className="p-2 text-[10px] bg-primary/10 rounded-lg text-primary font-bold">{arene ? N.t('challenge_them') : <Swords size={14} />}</button>}
      </li>)}
    </ol>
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
