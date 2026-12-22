import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Hand, RotateCcw, X } from 'lucide-react';
import { SprinterApp, SprinterCore, buzz } from '@/game/engine';
import '@/game/tuto-echelle-mots';
import { MONTEE, SURGISSEMENT, TRANSITION } from '@/lib/mouvement';
import { useRetour } from '@/hooks/use-retour';
import {
  LECONS, MODELE, appuyer, avancer, noterTransition, nouvelEtat, relacher, jugerJauge,
  type Jauge as JaugeDef, type Cote, type Etat, type Fil, type Lecon, type Temps,
} from '@/game/tuto-echelle';
import { vaEtVient } from '@/game/poids-jeu.js';
import type { Discipline } from '@/game/tuto-ouvert';

/**
 * LE TUTO SIMPLE — montre, puis fais. L'ecran du premier tutoriel du jeu
 * (27/08/2026), rendu a toutes les disciplines : les paves s'allument tout
 * seuls, puis on rend la main. Un titre, pas de phrase, pas de personnage.
 */

const { C } = SprinterCore;
const ALT_CIBLE = 6;

const son = (nom: string, gain: number, rate = 1) => {
  try { SprinterApp.Audio_.sfx(nom, { gain, rate }); } catch { /* muet */ }
};
/** Hauteur d'une barre d'intervalle, bornee pour rester lisible. */
const hauteur = (g: number) => Math.max(5, Math.min(100, (g / 0.34) * 100));

type Verdict = { ok: boolean; mot: string; chiffre?: string };

export default function TutoEchelle({ discipline, onFermer, onJouer, onPiste }: {
  discipline: Discipline; onFermer: () => void;
  /** Lancer l'epreuve apres le tuto ; absent, on ferme simplement. */
  onJouer?: () => void;
  /** Le tutoriel sur la piste (Sprinter et Hurdlers). */
  onPiste?: () => void;
}) {
  const { N } = SprinterApp;
  useRetour(onFermer);
  const [L] = useState<Lecon[]>(() => LECONS[discipline]());

  const [etape, setEtape] = useState(0);
  const [demo, setDemo] = useState(true);
  const [tour, setTour] = useState(0);                      // relance l'etape
  const [allume, setAllume] = useState<Partial<Record<Fil, boolean>>>({});
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [alt, setAlt] = useState(0);
  const [compte, setCompte] = useState<number | null>(null);
  const [appuis, setAppuis] = useState<number[]>([]);       // le rythme joue
  const [pleins, setPleins] = useState<number[]>([]);       // les barres de la suite, 0 a 1
  const [curseurs, setCurseurs] = useState<number[]>([]);   // le poids : ou en est chaque jauge, 0 a 1
  const [stade, setStade] = useState(0);                    // le poids : la jauge qui balaye

  const fini = etape >= L.length;
  const lecon = L[Math.min(etape, L.length - 1)];

  const jeu = useRef<{ etat: Etat | null; dernier: Cote | null; vert: number; clos: boolean; appuis: number[]; alt: number; jauge: ((heure: number) => void) | null }>(
    { etat: null, dernier: null, vert: 0, clos: true, appuis: [], alt: 0, jauge: null });
  const minuteurs = useRef<number[]>([]);
  const attendre = (ms: number, f: () => void) => { minuteurs.current.push(window.setTimeout(f, ms)); };
  const oublier = () => { minuteurs.current.forEach(clearTimeout); minuteurs.current = []; };
  // Pour le harnais de verification seulement : retire de tout build.
  if (import.meta.env.DEV) (window as any).__tuto = { jeu: jeu.current, lecon, demo, verdict };

  const eclairer = (f: Fil, oui: boolean) => setAllume(a => ({ ...a, [f]: oui }));
  const taper = (f: Fil, ms = 110) => {
    eclairer(f, true); attendre(ms, () => eclairer(f, false));
    son('beep', 0.25, f === 'left' ? 0.8 : f === 'right' ? 1 : 1.3);
  };

  const relancer = (montrer: boolean) => { oublier(); setDemo(montrer); setTour(n => n + 1); };
  const allerA = (e: number) => { setEtape(e); relancer(true); };

  const conclure = (v: Verdict) => {
    jeu.current.clos = true;
    setVerdict(v); son(v.ok ? 'win' : 'trip', 0.4);
    attendre(v.ok ? 1200 : 1500, () => (v.ok ? allerA(etape + 1) : relancer(false)));
  };

  // Une etape commence : la demonstration, ou la main au joueur.
  useEffect(() => {
    if (fini) return;
    const j = jeu.current;
    j.etat = null; j.dernier = null; j.vert = 0; j.clos = demo; j.appuis = []; j.alt = 0; j.jauge = null;
    setAllume({}); setVerdict(null); setAlt(0); setCompte(null); setAppuis([]); setPleins([]);
    setCurseurs([]); setStade(0);
    let image = 0;
    const main = () => relancer(false);

    if (lecon.genre === 'alterne' && demo) {
      for (let i = 0; i < ALT_CIBLE; i++) attendre(500 + i * 340, () => { taper(i % 2 ? 'right' : 'left', 160); setAlt(i + 1); });
      attendre(500 + ALT_CIBLE * 340 + 300, main);
    }
    if (lecon.genre === 'signal') {
      const pas = demo ? 700 : 1000;
      [3, 2, 1].forEach((n, i) => attendre(300 + i * pas, () => { setCompte(n); son('beep', 0.3); }));
      attendre(300 + 3 * pas, () => {
        setCompte(0); son('go', 0.45); j.vert = performance.now();
        if (demo) { attendre(140, () => taper('left', 200)); attendre(1000, main); }
      });
    }
    if (lecon.genre === 'rythme' && demo) {
      let t = 500;
      [0, ...MODELE].forEach((g, i) => {
        t += g * 1000;
        attendre(t, () => { taper(i % 2 ? 'right' : 'left', Math.min(90, g * 500 || 90)); setAppuis(a => [...a, i]); });
      });
      attendre(t + 700, main);
    }
    if (lecon.genre === 'jauge') {
      /* La vraie jauge : elle balaye sans fin ; la valeur AU MOMENT DU DOIGT fait le verdict. */
      const G = lecon.jauges, h0 = performance.now() / 1000 + 0.7;
      let s = 0, g0 = h0, fige: number[] = [], pire = 0, rendu = false, avant = 0, vu = 0;
      const valeur = (t: number) => vaEtVient(Math.max(0, t - g0), G[s].cadence);
      const presser = (heure: number) => {
        if (rendu || heure / 1000 < g0) return;
        const g = G[s], v = valeur(heure / 1000), r = jugerJauge(g, v);
        fige = [...fige, v]; setCurseurs([...fige, ...G.slice(s + 1).map(() => 0)]);
        const milieu = (g.cible[0] + g.cible[1]) / 2;
        pire = Math.max(pire, Math.abs(v - milieu));
        if (!r.ok || s === G.length - 1) {
          rendu = true; j.clos = true;
          const v2 = r.ok ? { ok: true, mot: pire <= 0.04 ? 'tuto_v_perfect' : 'tuto_v_good' } : r;
          const chiffre = g.lire && (r.ok || r.mot !== 'poids_mordu') ? g.lire(v) : undefined;
          if (demo) attendre(900, main); else conclure({ ...v2, chiffre });
          return;
        }
        s++; setStade(s); g0 = heure / 1000;
      };
      j.jauge = presser;
      const boucle = () => {
        const t = performance.now() / 1000;
        if (t >= h0 && !rendu) {
          if (j.clos && !demo) j.clos = false;
          const v = valeur(t);
          setCurseurs([...fige, v, ...G.slice(s + 1).map(() => 0)]);
          // La demonstration appuie au milieu de la cible, en montant.
          const milieu = (G[s].cible[0] + G[s].cible[1]) / 2;
          if (demo && vu === s && avant < milieu && v >= milieu) { vu = s + 1; taper('left', 160); presser(t * 1000); }
          avant = v;
        }
        image = requestAnimationFrame(boucle);
      };
      image = requestAnimationFrame(boucle);
    }
    if (lecon.genre === 'suite') {
      const h0 = performance.now() / 1000 + 0.7;
      let dernierGeste = h0, rendu = false;
      const boucle = () => {
        const t = performance.now() / 1000;
        if (!j.etat && t >= h0) j.etat = nouvelEtat(lecon.temps, t);
        const e = j.etat;
        // (un geste du joueur a pu finir la suite entre deux images)
        if (e && !rendu) {
          if (demo && !e.fin) {
            // La demonstration joue avec les memes regles que le joueur.
            const x = e.temps[e.k], k = e.k;
            const pret = x.type === 'attente' ? t >= e.debut! + x.duree : e.debut === null && t >= dernierGeste + 0.34;
            if (pret) {
              const g = x.type === 'attente' ? e.temps[e.k + 1] : x;
              if (g.type === 'tenir') { appuyer(e, g.cote, t); eclairer(g.cote, true); son('beep', 0.25); }
              else if (g.type === 'touche') for (const c of (g.cote === 'deux' ? ['left', 'right'] : [g.cote]) as Fil[]) { appuyer(e, c, t); taper(c, 200); }
            } else if (x.type === 'tenir' && e.debut !== null && t >= e.debut + x.duree) { relacher(e, x.cote, t); eclairer(x.cote, false); }
            if (e.k !== k) dernierGeste = t;
          }
          avancer(e, t);
          setPleins(e.temps.map((x, i) => (i < e.k ? 1 : i > e.k || x.type === 'touche' || e.debut === null ? 0
            : Math.min(1, (t - e.debut) / x.duree))));
          if (e.fin) { rendu = true; if (demo) attendre(800, main); else conclure(e.fin); }
        }
        image = requestAnimationFrame(boucle);
      };
      image = requestAnimationFrame(boucle);
    }
    return () => { cancelAnimationFrame(image); oublier(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tour, fini]);

  /** `heure` : celle du doigt, pas celle ou une image en retard le traite. */
  const enfoncer = useCallback((f: Fil, heure: number) => {
    const j = jeu.current;
    if (j.clos || fini) return;
    SprinterApp.Audio_.init?.();
    eclairer(f, true); buzz(8); son('beep', 0.25, f === 'left' ? 0.8 : f === 'right' ? 1 : 1.3);
    if (lecon.genre === 'jauge') { j.jauge?.(heure); return; }
    if (lecon.genre === 'suite') { if (j.etat) appuyer(j.etat, f, heure / 1000); return; }
    if (f === 'temoin') return;
    if (lecon.genre === 'signal') {
      if (!j.vert) { oublier(); conclure({ ok: false, mot: 'tuto_v_early' }); return; }
      const r = Math.max(0, heure - j.vert) / 1000;
      conclure({ ok: r <= C.REACT_WINDOW, mot: r > C.REACT_WINDOW ? 'te_v_tard' : r <= (C.REACT_BEST + C.REACT_WINDOW) / 2 ? 'tuto_v_perfect' : 'tuto_v_good', chiffre: `${r.toFixed(2)} s` });
      return;
    }
    if (j.dernier === f) { conclure({ ok: false, mot: 'te_v_cote' }); return; }
    j.dernier = f;
    if (lecon.genre === 'alterne') {
      setAlt(++j.alt);
      if (j.alt >= ALT_CIBLE) conclure({ ok: true, mot: 'tuto_v_good' });
      return;
    }
    j.appuis.push(heure / 1000); setAppuis([...j.appuis]);
    if (j.appuis.length > MODELE.length) {
      const n = noterTransition(j.appuis), a = j.appuis;
      const lent = (a[a.length - 1] - a[a.length - 6]) / 5 > C.TRANS_FLOOR;
      conclure(n ? { ok: true, mot: n > 1 ? 'tuto_v_perfect' : 'tuto_v_good' } : { ok: false, mot: lent ? 'tuto_v_slow' : 'tuto_v_flat' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecon, etape, fini]);

  const lever = useCallback((f: Fil, heure: number) => {
    const j = jeu.current;
    if (j.clos) return;
    eclairer(f, false);
    if (j.etat) relacher(j.etat, f, heure / 1000);
  }, []);

  // Le clavier, pour qui joue sur ordinateur. En capture : l'accueil est dessous.
  useEffect(() => {
    const fil = (k: string): Fil | null => (k === 'ArrowLeft' ? 'left' : k === 'ArrowRight' ? 'right' : k === ' ' ? 'temoin' : null);
    const touche = (ev: KeyboardEvent) => {
      const f = fil(ev.key);
      if (!f) return;
      ev.stopPropagation(); ev.preventDefault();
      if (ev.type === 'keyup') lever(f, ev.timeStamp); else if (!ev.repeat) enfoncer(f, ev.timeStamp);
    };
    window.addEventListener('keydown', touche, true); window.addEventListener('keyup', touche, true);
    return () => { window.removeEventListener('keydown', touche, true); window.removeEventListener('keyup', touche, true); };
  }, [enfoncer, lever]);

  const doigt = (f: Fil) => ({
    onPointerDown: (ev: React.PointerEvent) => {
      ev.preventDefault();
      try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* sans capture, le lever suffit */ }
      enfoncer(f, ev.timeStamp);
    },
    onPointerUp: (ev: React.PointerEvent) => lever(f, ev.timeStamp),
    onPointerCancel: (ev: React.PointerEvent) => lever(f, ev.timeStamp),
    onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  });

  const avecTemoin = lecon.genre === 'suite' && lecon.temps.some(x => x.type === 'touche' && x.cote === 'temoin');

  return (
    <div className="fixed inset-0 z-[60] bg-[#060913] flex flex-col pointer-events-auto select-none touch-none
                    pl-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]"
         data-tuto={discipline} data-etape={etape} data-phase={fini ? 'fin' : demo ? 'demo' : 'essai'}
         // Le poids : on touche n'importe ou, comme au jeu (hors boutons : fermer, revoir, passer).
         onPointerDown={lecon.genre === 'jauge' && !fini
           ? (ev: React.PointerEvent) => { if (!(ev.target as Element).closest('button:not([data-pave])')) enfoncer('left', ev.timeStamp); }
           : undefined}>

      <div className="w-full max-w-lg mx-auto flex items-center gap-3 shrink-0">
        <div className="flex-1 flex gap-1.5">
          {L.map((_, i) => (
            <div key={i} className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
              <motion.div className="h-full bg-primary" initial={false} transition={TRANSITION.progression}
                animate={{ width: i < etape || (i === etape && verdict?.ok) ? '100%' : '0%' }} />
            </div>
          ))}
        </div>
        <button onClick={onFermer} aria-label="fermer" className="shrink-0 p-2 rounded-xl bg-card/80 border border-white/10">
          <X className="w-4 h-4 opacity-70" />
        </button>
      </div>

      {fini ? (
        <motion.div {...MONTEE} className="flex-1 w-full max-w-sm mx-auto flex flex-col items-center justify-center gap-3">
          <div className="w-16 h-16 landscape:w-11 landscape:h-11 rounded-full bg-primary/15 border border-primary/40 flex items-center justify-center">
            <Check className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-3xl font-black font-display tracking-tight uppercase text-primary mb-2 landscape:mb-0">{N.t('te_fini_t')}</h2>
          <button onClick={onJouer || onFermer}
            className="w-full py-4 rounded-xl font-black font-display text-xl tracking-widest text-background bg-primary
                       border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
            {N.t(onJouer ? 'tuto_start' : 'te_ok')}
          </button>
          {onPiste && (
            <button onClick={onPiste} className="w-full py-3 rounded-xl font-bold tracking-widest text-xs text-foreground bg-white/5 border border-white/15">
              {N.t('te_piste')}
            </button>
          )}
          <button onClick={() => allerA(0)} className="py-2 text-[11px] tracking-widest text-muted-foreground">{N.t('tuto_replay')}</button>
        </motion.div>
      ) : (<>
        <div className="flex-1 min-h-0 w-full max-w-lg mx-auto flex flex-col items-center justify-center gap-8 portrait:[@media(max-height:620px)]:gap-3 landscape:gap-2">
          <motion.div key={etape} {...MONTEE} className="flex flex-col items-center gap-2 landscape:gap-0 text-center">
            <span className={`text-sm landscape:text-xs font-black tracking-[0.35em] ${demo ? 'text-cyan-300' : 'text-primary'}`}>
              {N.t(demo ? 'tuto_watch' : 'tuto_your_turn')}
            </span>
            <h2 className="text-4xl portrait:[@media(max-height:620px)]:text-3xl md:text-5xl landscape:text-2xl font-black font-display tracking-tight uppercase text-white leading-none">
              {N.t(lecon.t)}
            </h2>
          </motion.div>

          <div className="w-full h-44 portrait:[@media(max-height:620px)]:h-32 landscape:h-24 flex items-center justify-center">
            {lecon.genre === 'alterne' && (
              <div className="flex gap-3">
                {Array.from({ length: ALT_CIBLE }, (_, i) => (
                  <div key={i} className={`w-7 h-7 rounded-full transition-all duration-100
                    ${i < alt ? (demo ? 'bg-cyan-300' : 'bg-primary') : 'bg-white/20 scale-75'}`} />
                ))}
              </div>
            )}
            {lecon.genre === 'signal' && (
              <div className={`h-44 w-44 portrait:[@media(max-height:620px)]:h-28 portrait:[@media(max-height:620px)]:w-28 landscape:h-24 landscape:w-24 shrink-0 rounded-full border-8 flex items-center justify-center
                ${compte === 0 ? 'border-emerald-300 bg-emerald-400' : 'border-white/20 bg-card/60'}`}>
                <span className={`font-black font-display ${compte === 0 ? 'text-3xl portrait:[@media(max-height:620px)]:text-xl landscape:text-lg text-black' : 'text-6xl portrait:[@media(max-height:620px)]:text-4xl landscape:text-4xl text-white'}`}>
                  {compte === 0 ? N.t('go') : compte ?? ''}
                </span>
              </div>
            )}
            {lecon.genre === 'rythme' && (
              <div className="w-full max-w-sm h-full flex items-end gap-1">
                {MODELE.map((g, i) => {
                  const mien = !demo && appuis[i + 1] != null ? appuis[i + 1] - appuis[i] : null;
                  return (
                    <div key={i} className="flex-1 h-full relative">
                      <div className={`absolute bottom-0 w-full rounded-t ${demo && i + 1 < appuis.length ? 'bg-cyan-300' : 'bg-cyan-400/30'}`}
                           style={{ height: `${hauteur(g)}%` }} />
                      {mien != null && <div className="absolute bottom-0 inset-x-[20%] rounded-t bg-primary" style={{ height: `${hauteur(mien)}%` }} />}
                    </div>
                  );
                })}
              </div>
            )}
            {lecon.genre === 'suite' && <Suite temps={lecon.temps} pleins={pleins} demo={demo} />}
            {lecon.genre === 'jauge' && <Jauges jauges={lecon.jauges} curseurs={curseurs} stade={stade} demo={demo} />}
          </div>

          <div className="h-10 landscape:h-7 flex items-center">
            {verdict && (
              <motion.div {...SURGISSEMENT} data-verdict={verdict.mot} className="flex items-baseline gap-3">
                <span className={`text-3xl landscape:text-2xl font-black font-display uppercase ${verdict.ok ? 'text-emerald-400' : 'text-[#ff7a7d]'}`}>
                  {N.t(verdict.mot)}
                </span>
                {verdict.chiffre && <span className="font-mono text-sm text-white/70">{verdict.chiffre}</span>}
              </motion.div>
            )}
          </div>
        </div>

        <div className="w-full max-w-lg mx-auto shrink-0 flex flex-col gap-2">
          {avecTemoin && (
            <button {...doigt('temoin')} data-pave="temoin"
              className={`h-16 portrait:[@media(max-height:620px)]:h-12 landscape:h-11 rounded-2xl border-2 flex items-center justify-center gap-2 font-black font-display tracking-widest
                ${allume.temoin ? 'border-amber-300 bg-amber-400 text-black' : 'border-amber-400/70 bg-amber-400/10 text-amber-300'}`}>
              <Hand className="w-5 h-5" />{N.t('te_temoin')}
            </button>
          )}
          {lecon.genre === 'jauge' ? (
            <button data-pave="any" aria-label="appuie"
              className={`h-32 portrait:[@media(max-height:620px)]:h-28 landscape:h-20 rounded-2xl border-2 flex items-center justify-center
                ${allume.left ? (demo ? 'border-cyan-300 bg-cyan-300/50' : 'border-primary bg-primary/50') : 'border-white/15 bg-white/[0.06]'} text-white/70`}>
              <Hand className="w-12 h-12" />
            </button>
          ) : (
          <div className="grid grid-cols-2 gap-3">
            {(['left', 'right'] as Cote[]).map(c => {
              const Fleche = c === 'left' ? ChevronLeft : ChevronRight;
              return (
                <button key={c} {...doigt(c)} data-pave={c} aria-label={c === 'left' ? 'gauche' : 'droite'}
                  className={`h-32 portrait:[@media(max-height:620px)]:h-28 landscape:h-20 rounded-2xl border-2 flex items-center justify-center
                    ${!allume[c] ? 'border-white/15 bg-white/[0.06] text-white/60'
                      : demo ? 'border-cyan-300 bg-cyan-300/50 text-white' : 'border-primary bg-primary/50 text-white'}`}>
                  <Fleche className="w-12 h-12" />
                </button>
              );
            })}
          </div>
          )}
          <div className="flex items-center justify-between">
            <button onClick={() => relancer(true)} className="flex items-center gap-1.5 px-2 py-2 text-xs text-white/60">
              <RotateCcw className="w-3.5 h-3.5" />{N.t('tuto_replay_demo')}
            </button>
            <button onClick={() => allerA(etape + 1)} data-suivant className="px-2 py-2 text-xs text-white/60">{N.t('tuto_skip')} ›</button>
          </div>
        </div>
      </>)}
    </div>
  );
}

/**
 * LA SUITE : une barre par geste, avec sa fleche dessous. Une barre haute se
 * remplit pendant qu'on tient ; la barre fine se remplit seule (on est en
 * l'air) : quand elle est pleine, on fait le geste suivant.
 */
/**
 * LES JAUGES DU POIDS, comme au jeu : horizontales, la zone rouge au bout (la
 * poussee), la cible juste avant ; le curseur monte et redescend sans cesse.
 */
function Jauges({ jauges, curseurs, stade, demo }: { jauges: JaugeDef[]; curseurs: number[]; stade: number; demo: boolean }) {
  const { N } = SprinterApp;
  return (
    <div className="w-full max-w-sm flex flex-col gap-3 portrait:[@media(max-height:620px)]:gap-2 landscape:gap-1">
      {jauges.map((g, i) => {
        const actif = i === stade, v = curseurs[i] ?? 0;
        return (
          <div key={g.nom} className={`flex flex-col gap-1 transition-opacity ${actif ? '' : 'opacity-60'}`}>
            <span className="text-[10px] tracking-widest text-white/50 uppercase">{N.t(g.nom)}</span>
            <div className="relative h-7 landscape:h-5 rounded-full bg-white/15 overflow-hidden">
              {g.rouge != null && <div className="absolute inset-y-0 right-0 bg-red-500/45" style={{ left: `${g.rouge * 100}%` }} />}
              <div className="absolute inset-y-0 bg-emerald-400/45 border-x-2 border-emerald-300"
                   style={{ left: `${g.cible[0] * 100}%`, width: `${(g.cible[1] - g.cible[0]) * 100}%` }} />
              <div data-curseur={i} data-valeur={v.toFixed(3)}
                   className={`absolute inset-y-0 w-1.5 -ml-[3px] rounded-full ${demo ? 'bg-cyan-300' : 'bg-primary'}`}
                   style={{ left: `${v * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Suite({ temps, pleins, demo }: { temps: Temps[]; pleins: number[]; demo: boolean }) {
  const plein = demo ? 'bg-cyan-300' : 'bg-primary';
  return (
    <div className="h-full flex items-end justify-center gap-2.5">
      {temps.map((x, i) => (
        <div key={i} className="h-full flex flex-col items-center justify-end gap-1.5">
          <div className={`relative overflow-hidden ${x.type === 'attente' ? 'flex-1 w-2.5 rounded-full bg-white/15'
            : x.type === 'tenir' ? `flex-1 rounded-xl bg-white/10 border-2 border-white/30 ${temps.length > 4 ? 'w-12' : 'w-16'}`
            : `h-9 rounded-xl bg-white/10 border-2 border-white/30 ${temps.length > 4 ? 'w-12' : 'w-14'}`}`}>
            <div className={`absolute inset-x-0 bottom-0 ${x.type === 'attente' ? 'bg-white' : plein}`} style={{ height: `${(pleins[i] || 0) * 100}%` }} />
          </div>
          <div className="h-6 flex items-center text-white">
            {x.type !== 'attente' && (x.cote === 'temoin' ? <Hand className="w-5 h-5 text-amber-300" /> : <>
              {x.cote !== 'right' && <ChevronLeft className="w-6 h-6" />}
              {x.cote !== 'left' && <ChevronRight className="w-6 h-6" />}
            </>)}
          </div>
        </div>
      ))}
    </div>
  );
}
