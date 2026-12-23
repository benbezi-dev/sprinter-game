import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronLeft, ChevronRight, Hand, RotateCcw, Star, X } from 'lucide-react';
import { SprinterApp, SprinterCore, buzz } from '@/game/engine';
import '@/game/tuto-echelle-mots';
import { BandeauPhases } from './BandeauPhases';
import { MONTEE, SURGISSEMENT, TRANSITION } from '@/lib/mouvement';
import { useRetour } from '@/hooks/use-retour';
import {
  LECONS, phaseDuSprint, MODELE, appuyer, avancer, noterTransition, nouvelEtat, relacher, jugerJauge,
  CADENCE_MACHINE, ETOILES, FINALE, PAS, TENIR, TOTAL, VERT, V_MAX, coureur, coureurLance, etoilesDe, zoneCasse,
  type Bilan, type Jauge as JaugeDef, type Cote, type Etat, type Fil, type Lecon, type Temps,
} from '@/game/tuto-echelle';
import { vaEtVient } from '@/game/poids-jeu.js';
import { BOUTON, prendreLaManette } from '@/game/manette';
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

/** Le casse se lit comme en course (TouchControls.tsx) : 24 px vers l'exterieur, les deux pouces a moins de 180 ms. */
const SEUIL_GLISSE = 24, PAIRE_MS = 180;
const AU_CLAVIER = () => { try { return matchMedia('(hover: hover) and (pointer: fine)').matches; } catch { return false; } };

type Vue = { d: number; v: number; fantome: number | null; etoiles: (boolean | null)[]; parti: boolean };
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
  const [geste, setGeste] = useState(0);                    // la suite : le temps en cours

  const [vue, setVue] = useState<Vue | null>(null);         // la piste
  const [ecarte, setEcarte] = useState(false);              // les deux pouces sont partis
  const [bilan, setBilan] = useState<Bilan | null>(null);   // la course finie
  const [rates, setRates] = useState(0);                    // les essais rates de cette etape
  const [clavier, setClavier] = useState(() => (SprinterApp.G.auClavier || AU_CLAVIER()) as boolean);
  /** Sa meilleure course de ce tuto : le point qui court contre lui a l'essai suivant. */
  const meilleure = useRef<{ chrono: number; trace: number[] } | null>(null);

  const fini = etape >= L.length;
  const lecon = L[Math.min(etape, L.length - 1)];
  const avecTemoin = lecon.genre === 'suite' && lecon.temps.some(x => x.type === 'touche' && x.cote === 'temoin');

  const jeu = useRef<{ etat: Etat | null; dernier: Cote | null; vert: number; clos: boolean; appuis: number[]; alt: number; jauge: ((heure: number) => void) | null;
    piste: { presser: (f: Cote, heure: number) => void; casser: () => void } | null }>(
    { etat: null, dernier: null, vert: 0, clos: true, appuis: [], alt: 0, jauge: null, piste: null });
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

  // Le bandeau des phases et la piste repartent AVEC l'etape : remis a zero dans l'effet, ils montraient une image de
  // l'etape d'avant.
  const relancer = (montrer: boolean) => { oublier(); setDemo(montrer); setTour(n => n + 1); setGeste(0); setStade(0); setVue(null); };
  // La course ne se montre pas : tout ce qu'elle demande vient d'etre appris.
  const seMontre = (e: number) => { const l = L[e]; return !(l?.genre === 'piste' && l.mode === 'course'); };
  const allerA = (e: number) => { setEtape(e); setRates(0); relancer(seMontre(e)); };

  const conclure = (v: Verdict) => {
    jeu.current.clos = true;
    if (!v.ok) setRates(n => n + 1);
    setVerdict(v); son(v.ok ? 'win' : 'trip', 0.4);
    attendre(v.ok ? 1200 : 1500, () => (v.ok ? allerA(etape + 1) : relancer(false)));
  };

  // Une etape commence : la demonstration, ou la main au joueur.
  useEffect(() => {
    if (fini) return;
    const j = jeu.current;
    j.etat = null; j.dernier = null; j.vert = 0; j.clos = demo; j.appuis = []; j.alt = 0; j.jauge = null; j.piste = null;
    setAllume({}); setVerdict(null); setAlt(0); setCompte(null); setAppuis([]); setPleins([]);
    setCurseurs([]); setEcarte(false);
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
      /* La vraie jauge : elle balaye sans fin ; comme au jeu (Poids.tsx, `brut`), c'est la valeur A L'ECRAN quand le
         doigt se pose qui fait le verdict — ce que le joueur a vu, pas une image plus loin. */
      const G = lecon.jauges, h0 = performance.now() / 1000 + 0.7;
      let s = 0, g0 = h0, fige: number[] = [], pire = 0, rendu = false, avant = 0, vu = 0, affichee = 0;
      const valeur = (t: number) => vaEtVient(Math.max(0, t - g0), G[s].cadence);
      const presser = (heure: number) => {
        if (rendu || heure / 1000 < g0) return;
        const g = G[s], v = affichee, r = jugerJauge(g, v);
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
        s++; setStade(s); g0 = heure / 1000; affichee = 0;
      };
      j.jauge = presser;
      const boucle = () => {
        const t = performance.now() / 1000;
        if (t >= h0 && !rendu) {
          if (j.clos && !demo) j.clos = false;
          const v = affichee = valeur(t);
          setCurseurs([...fige, v, ...G.slice(s + 1).map(() => 0)]);
          // La demonstration appuie au milieu de la cible, en montant — au milieu juste, meme si l'image a saute.
          const milieu = (G[s].cible[0] + G[s].cible[1]) / 2;
          if (demo && vu === s && avant < milieu && v >= milieu) { vu = s + 1; affichee = milieu; taper('left', 160); presser(t * 1000); }
          avant = v;
        }
        image = requestAnimationFrame(boucle);
      };
      image = requestAnimationFrame(boucle);
    }
    if (lecon.genre === 'piste') {
      /* LE VRAI COUREUR DU MOTEUR (Runner) : sa vitesse, ses notes, son chrono. Rien n'est juge ici. */
      const mode = lecon.mode, course = mode === 'course';
      const r = course ? coureur() : coureurLance(mode === 'vitesse' ? TENIR[0] : TOTAL - FINALE);
      const [pres, loin] = zoneCasse(), trace: number[] = [];
      // `t0` : l'instant zero de la course. Au coup de feu ; au premier appui pour tenir sa vitesse.
      let t0: number | null = null, t = 0, vert = 0, chemin = 0, rendu = false, prochain = 0, touche = 0, cote: Cote = 'left';
      const frapper = (f: Cote) => { r.press(f, t); };
      const partir = (heure: number) => { t0 = heure; j.vert = heure; };
      const montrer = () => {
        const m = course ? meilleure.current : null;
        setVue({ d: r.d, v: r.v / V_MAX, parti: t0 !== null && (!course || r.reaction !== null),
          fantome: m && t0 !== null ? m.trace[Math.min(m.trace.length - 1, Math.floor(t * 60))] : null,
          etoiles: etoilesDe(r, chemin ? vert / chemin : null) });
      };
      j.piste = {
        presser: (f, heure) => {
          if (rendu) return;
          if (t0 === null) {
            if (course) { rendu = true; oublier(); conclure({ ok: false, mot: 'tuto_v_early' }); return; }
            if (mode === 'casse') return;
            partir(heure);
          }
          touche = t;
          // au casse, la machine court : on n'apprend qu'un geste a la fois
          if (mode !== 'casse') r.press(f, course && r.reaction === null ? Math.max(0, heure - t0!) / 1000 : t);
        },
        casser: () => {
          if (rendu || t0 === null || r.casseT != null || mode === 'vitesse') return;
          r.casser(t);
          if (r.casseT != null) { setEcarte(true); buzz(24); son('beep', 0.35, 1.5); }
        },
      };
      montrer();
      if (course) {
        [3, 2, 1].forEach((n, i) => attendre(400 + i * 1000, () => { setCompte(n); son('beep', 0.3); }));
        attendre(3400, () => { setCompte(0); son('go', 0.45); partir(performance.now()); });
        j.clos = false;
      } else if (mode === 'casse') attendre(900, () => { partir(performance.now()); if (!demo) j.clos = false; });
      else if (demo) attendre(700, () => partir(performance.now()));
      else j.clos = false;

      const juger = () => {
        rendu = true;
        const part = chemin ? vert / chemin : 0;
        if (demo) { attendre(900, main); return; }
        if (mode === 'vitesse') conclure(part >= 0.7 ? { ok: true, mot: part >= 0.95 ? 'tuto_v_perfect' : 'tuto_v_good' } : { ok: false, mot: 'tuto_v_slow' });
        else if (mode === 'casse') {
          const n = r.casseNote, ok = n === 'parfait' || n === 'bon';
          conclure({ ok, mot: n === 'parfait' ? 'tuto_v_perfect' : n === 'bon' ? 'tuto_v_good' : n === 'tot' ? 'tuto_v_early' : 'te_v_tard',
            chiffre: ok ? `−${r.casseGain.toFixed(2)} s` : undefined });
        } else {
          const etoiles = etoilesDe(r, part), m = meilleure.current;
          setBilan({ chrono: r.finishTime, etoiles });
          if (!m || r.finishTime < m.chrono) meilleure.current = { chrono: r.finishTime, trace };
          conclure({ ok: true, mot: etoiles.every(Boolean) ? 'tuto_v_perfect' : 'te_arrivee', chiffre: `${r.finishTime.toFixed(2)} s` });
        }
      };
      const boucle = () => {
        if (t0 !== null && !rendu) {
          const but = Math.min(t + 0.25, Math.max(0, performance.now() - t0) / 1000);   // (un onglet qui revient ne rattrape pas tout)
          if (t + 0.25 < (performance.now() - t0) / 1000) t0 = performance.now() - but * 1000;
          while (t < but && !r.finished) {
            if ((demo || mode === 'casse') && t >= prochain) {
              prochain = t + CADENCE_MACHINE; frapper(cote);
              if (demo && mode === 'vitesse') taper(cote, 70);
              cote = cote === 'left' ? 'right' : 'left';
            }
            if (demo && mode === 'casse' && r.casseT == null && TOTAL - r.d <= (pres + loin) / 2) {
              r.casser(t); setEcarte(true); eclairer('left', true); eclairer('right', true);
            }
            const d = r.d;
            t += PAS; r.stepPlayer(PAS, t);
            // le vert ne compte qu'une fois lance (30 m), et pas pendant le casse
            if (r.d >= 30 && r.casseT == null) { chemin += r.d - d; if (r.v >= VERT * V_MAX) vert += r.d - d; }
            if (Math.floor(t * 60) > trace.length - 1) trace.push(r.d);
          }
          montrer();
          if (r.finished || (mode === 'vitesse' && r.d >= TENIR[1])) juger();
          // Plus un doigt depuis trois secondes : on recommence. Un faux pas, lui, laisse repartir.
          else if (mode !== 'casse' && !demo && t - touche > 3) { rendu = true; conclure({ ok: false, mot: 'tuto_v_slow' }); }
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
          setGeste(Math.min(e.k, e.temps.length - 1));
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
    if (j.clos || fini || (f === 'temoin' && !avecTemoin)) return;
    SprinterApp.Audio_.init?.();
    eclairer(f, true); buzz(8); son('beep', 0.25, f === 'left' ? 0.8 : f === 'right' ? 1 : 1.3);
    if (lecon.genre === 'jauge') { j.jauge?.(heure); return; }
    if (lecon.genre === 'suite') { if (j.etat) appuyer(j.etat, f, heure / 1000); return; }
    if (f === 'temoin') return;
    if (lecon.genre === 'piste') { j.piste?.presser(f, heure); return; }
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
    eclairer(f, false);   // (le verdict tombe sur l'appui : le pave s'eteint quand meme)
    if (j.clos) return;
    if (j.etat) relacher(j.etat, f, heure / 1000);
  }, []);

  // LE BOUTON QU'ON VIENT DE CLIQUER GARDE LE FOCUS, celui qui a ouvert le tuto compris : Espace l'aurait rejoue.
  useEffect(() => { (document.activeElement as HTMLElement | null)?.blur?.(); }, []);

  // Le clavier, pour qui joue sur ordinateur. En capture : l'accueil est dessous — ou l'ecran du poids, qui lirait
  // Espace, Entree et Echap pour lui, et jouerait un essai derriere le tuto.
  useEffect(() => {
    const jauge = lecon.genre === 'jauge';
    const fil = (k: string): Fil | null => (k === 'ArrowLeft' ? 'left' : k === 'ArrowRight' ? 'right'
      : k === ' ' || (k === 'Enter' && jauge) ? (jauge ? 'left' : 'temoin') : null);
    const touche = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') { ev.stopPropagation(); if (ev.type === 'keydown' && !ev.repeat) onFermer(); return; }
      // Un bouton choisi au clavier (Tab) garde Entree et Espace ; rien de tout cela ne descend a l'ecran du dessous.
      if ((ev.key === 'Enter' || ev.key === ' ') && (fini || (ev.target as Element)?.closest?.('[data-tuto] button:not([data-pave])'))) { ev.stopPropagation(); return; }
      if (ev.isTrusted && ev.key.startsWith('Arrow')) setClavier(true);   // (la manette envoie des fleches fabriquees)
      if (ev.key === 'ArrowDown' && jeu.current.piste) {   // le casse au clavier, comme en course
        ev.stopPropagation(); ev.preventDefault();
        if (ev.type === 'keydown' && !ev.repeat && !jeu.current.clos) jeu.current.piste.casser();
        return;
      }
      const f = fil(ev.key);
      if (!f) { if (ev.key === 'Enter') ev.stopPropagation(); return; }
      ev.stopPropagation(); ev.preventDefault();
      if (ev.type === 'keyup') lever(f, ev.timeStamp); else if (!ev.repeat) enfoncer(f, ev.timeStamp);
    };
    window.addEventListener('keydown', touche, true); window.addEventListener('keyup', touche, true);
    return () => { window.removeEventListener('keydown', touche, true); window.removeEventListener('keyup', touche, true); };
  }, [enfoncer, lever, lecon, fini, onFermer]);

  // La manette : prise tant que le tuto est la (l'ecran du poids la tient, dessous). A et X : l'appui du poids, le
  // casse, le temoin. Tranches et gachettes arrivent en fleches (manette.ts), B en Echap.
  useEffect(() => prendreLaManette(m => {
    if (fini) return null;
    const jauge = lecon.genre === 'jauge', piste = lecon.genre === 'piste' && lecon.mode !== 'vitesse';
    if (!jauge && !piste && !avecTemoin) return null;
    if (m.bas(BOUTON.A) || m.bas(BOUTON.X)) {
      if (piste) { if (!jeu.current.clos) jeu.current.piste?.casser(); }
      else { const f: Fil = jauge ? 'left' : 'temoin'; enfoncer(f, performance.now()); window.setTimeout(() => lever(f, performance.now()), 120); }
    }
    return { a: true };
  }), [enfoncer, lever, lecon, fini, avecTemoin]);

  /* LES DEUX POUCES VERS L'EXTERIEUR : lu comme en course (TouchControls.tsx). */
  const pouces = useRef<Partial<Record<Fil, { x: number; y: number; fait: boolean }>>>({});
  const partis = useRef({ left: -1e9, right: -1e9 });
  const glisser = (f: Fil, ev: React.PointerEvent) => {
    const g = pouces.current[f];
    if (!g || g.fait || f === 'temoin' || !jeu.current.piste || jeu.current.clos) return;
    const dx = ev.clientX - g.x, dy = ev.clientY - g.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SEUIL_GLISSE) return;
    g.fait = true;
    if (Math.abs(dx) <= Math.abs(dy) * 1.2 || (f === 'left' ? dx > 0 : dx < 0)) return;
    partis.current[f] = ev.timeStamp;
    if (Math.abs(partis.current.left - partis.current.right) < PAIRE_MS) jeu.current.piste.casser();
  };

  const doigt = (f: Fil) => ({
    onPointerDown: (ev: React.PointerEvent) => {
      ev.preventDefault();
      try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* sans capture, le lever suffit */ }
      pouces.current[f] = { x: ev.clientX, y: ev.clientY, fait: false };
      enfoncer(f, ev.timeStamp);
    },
    onPointerMove: (ev: React.PointerEvent) => glisser(f, ev),
    onPointerUp: (ev: React.PointerEvent) => lever(f, ev.timeStamp),
    onPointerCancel: (ev: React.PointerEvent) => lever(f, ev.timeStamp),
    onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  });

  /* EN COURSE, LE TITRE DIT LE GESTE DU MOMENT : le signal, la montee, le vert, la ligne. */
  const casseT = SprinterApp.G.aLaManette ? 'te_casse_pad_t' : clavier ? 'te_casse_kb_t' : 'te_casse_t';
  const titre = lecon.genre !== 'piste' ? lecon.t : lecon.mode === 'casse' ? casseT
    : lecon.mode === 'vitesse' || !vue ? lecon.t
    : !vue.parti ? 'tuto_2_t' : vue.d < C.DRIVE_END ? 'tuto_3_t' : vue.d < TOTAL - SprinterCore.CASSE.consigne ? 'te_vitesse_t' : casseT;
  /* LA PHASE : a quel moment de l'epreuve sert ce geste. Elle avance avec lui quand la lecon en traverse plusieurs. */
  const ph = lecon.phase;
  const phase = !Array.isArray(ph) ? ph
    : ph[lecon.genre === 'suite' ? geste : lecon.genre === 'jauge' ? stade
      : vue ? phaseDuSprint(vue.parti, vue.d) : 0];
  const resteAvant = vue ? TOTAL - vue.d : Infinity;
  const aCasser = lecon.genre === 'piste' && lecon.mode !== 'vitesse' && !ecarte
    && resteAvant >= zoneCasse()[0] && resteAvant <= zoneCasse()[1];

  return (
    <div className="fixed inset-0 z-[60] bg-[#060913] flex flex-col pointer-events-auto select-none touch-none
                    pl-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]"
         data-tuto={discipline} data-etape={etape} data-phase={fini ? 'fin' : demo ? 'demo' : 'essai'}
         onClick={(ev: React.MouseEvent) => { if (ev.detail > 0) (document.activeElement as HTMLElement | null)?.blur?.(); }}
         onPointerDownCapture={(ev: React.PointerEvent) => { if (ev.pointerType === 'touch') setClavier(false); }}
         onPointerUp={lecon.genre === 'jauge' ? () => eclairer('left', false) : undefined}
         onPointerCancel={lecon.genre === 'jauge' ? () => eclairer('left', false) : undefined}
         // Le poids : on touche n'importe ou, comme au jeu (hors boutons : fermer, revoir, passer).
         onPointerDown={lecon.genre === 'jauge' && !fini
           ? (ev: React.PointerEvent) => { if (!(ev.target as Element).closest('button:not([data-pave])')) enfoncer('left', ev.timeStamp); }
           : undefined}>

      <div className="w-full max-w-lg mx-auto flex items-center landscape:items-start gap-3 shrink-0">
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

      {!fini && <BandeauPhases discipline={discipline} ici={phase} demo={demo} />}

      {fini ? (
        <motion.div {...MONTEE} className="flex-1 w-full max-w-sm mx-auto flex flex-col items-center justify-center gap-3">
          {bilan ? (<>
            <span className="text-sm font-black tracking-[0.35em] text-primary">{N.t('te_course_t')}</span>
            <span data-chrono className="text-6xl landscape:text-4xl font-black font-display text-white leading-none">{bilan.chrono.toFixed(2)} s</span>
            {/* Une etoile manque : on la touche, et sa lecon revient. */}
            <div className="w-full grid grid-cols-4 gap-2 my-3 landscape:my-1">
              {ETOILES.map((e, i) => (
                <button key={e.cle} onClick={() => allerA(e.lecon)} data-etoile={e.cle} data-gagnee={bilan.etoiles[i] ? 1 : 0}
                  className={`flex flex-col items-center gap-1.5 py-3 landscape:py-1.5 rounded-xl border ${bilan.etoiles[i] ? 'border-amber-300/50 bg-amber-300/10' : 'border-white/15 bg-white/5'}`}>
                  <Star className={`w-8 h-8 landscape:w-6 landscape:h-6 ${bilan.etoiles[i] ? 'text-amber-300 fill-amber-300' : 'text-white/30'}`} />
                  <span className={`text-[10px] font-bold tracking-wider ${bilan.etoiles[i] ? 'text-amber-200' : 'text-white/60'}`}>{N.t(e.mot)}</span>
                </button>
              ))}
            </div>
          </>) : (<>
          <div className="w-16 h-16 landscape:w-11 landscape:h-11 rounded-full bg-primary/15 border border-primary/40 flex items-center justify-center">
            <Check className="w-8 h-8 text-primary" />
          </div>
          <h2 className="text-3xl font-black font-display tracking-tight uppercase text-primary mb-2 landscape:mb-0">{N.t('te_fini_t')}</h2>
          </>)}
          <button onClick={onJouer || onFermer}
            className="w-full py-4 rounded-xl font-black font-display text-xl tracking-widest text-background bg-primary
                       border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
            {N.t(onJouer ? 'tuto_start' : 'te_ok')}
          </button>
          {bilan ? (
            <button onClick={() => allerA(L.length - 1)} data-refaire className="w-full py-3 rounded-xl font-bold tracking-widest text-sm text-foreground bg-white/5 border border-white/15">
              {N.t('te_refaire')}
            </button>
          ) : onPiste && (
            <button onClick={onPiste} className="w-full py-3 rounded-xl font-bold tracking-widest text-xs text-foreground bg-white/5 border border-white/15">
              {N.t('te_piste')}
            </button>
          )}
          <button onClick={() => allerA(0)} className="py-2 text-[11px] tracking-widest text-muted-foreground">{N.t('tuto_replay')}</button>
        </motion.div>
      ) : (<>
        <div className="flex-1 min-h-0 w-full max-w-lg mx-auto pt-2 flex flex-col items-center justify-center gap-8 portrait:[@media(max-height:620px)]:gap-3 landscape:gap-2">
          <motion.div key={etape} {...MONTEE} className="flex flex-col items-center gap-2 landscape:gap-0 text-center">
            <span className={`text-sm landscape:text-xs font-black tracking-[0.35em] ${demo ? 'text-cyan-300' : 'text-primary'}`}>
              {N.t(demo ? 'tuto_watch' : 'tuto_your_turn')}
            </span>
            <h2 className={`${lecon.genre === 'piste' && lecon.mode === 'course' ? 'portrait:min-h-[2em] flex items-center' : ''} text-4xl portrait:[@media(max-height:620px)]:text-3xl md:text-5xl landscape:text-2xl font-black font-display tracking-tight uppercase text-white leading-none`}>
              {N.t(titre)}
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
            {lecon.genre === 'piste' && (lecon.mode === 'course' && !vue?.parti ? (
              <div data-feu={compte ?? ''} className={`h-44 w-44 portrait:[@media(max-height:620px)]:h-28 portrait:[@media(max-height:620px)]:w-28 landscape:h-24 landscape:w-24 shrink-0 rounded-full border-8 flex items-center justify-center
                ${compte === 0 ? 'border-emerald-300 bg-emerald-400' : 'border-white/20 bg-card/60'}`}>
                <span className={`font-black font-display ${compte === 0 ? 'text-3xl portrait:[@media(max-height:620px)]:text-xl landscape:text-lg text-black' : 'text-6xl portrait:[@media(max-height:620px)]:text-4xl landscape:text-4xl text-white'}`}>
                  {compte === 0 ? N.t('go') : compte ?? ''}
                </span>
              </div>
            ) : vue && <Piste vue={vue} mode={lecon.mode} demo={demo} zone={zoneCasse()} />)}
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
                  className={`h-32 ${avecTemoin ? 'portrait:[@media(max-height:620px)]:h-24 landscape:h-16' : 'portrait:[@media(max-height:620px)]:h-28 landscape:h-20'} rounded-2xl border-2 flex items-center justify-center
                    ${aCasser ? 'border-emerald-300 bg-emerald-400/60 text-white' : !allume[c] ? 'border-white/15 bg-white/[0.06] text-white/60'
                      : demo ? 'border-cyan-300 bg-cyan-300/50 text-white' : 'border-primary bg-primary/50 text-white'}`}>
                  <Fleche className={`w-12 h-12 transition-transform duration-150 ${ecarte ? (c === 'left' ? '-translate-x-10' : 'translate-x-10') : ''}`} />
                </button>
              );
            })}
          </div>
          )}
          <div className="flex items-center justify-between">
            <button onClick={() => relancer(true)} className={`${seMontre(etape) ? '' : 'invisible'} flex items-center gap-1.5 px-2 py-2 text-xs text-white/60`}>
              <RotateCcw className="w-3.5 h-3.5" />{N.t('tuto_replay_demo')}
            </button>
            <button onClick={() => allerA(etape + 1)} data-suivant
              // Trois rates : personne ne reste coince, la suite se propose.
              className={rates >= 3 ? 'px-4 py-2 text-xs font-bold rounded-xl text-primary border border-primary/60 bg-primary/10' : 'px-2 py-2 text-xs text-white/60'}>{N.t('tuto_skip')} ›</button>
          </div>
        </div>
      </>)}
    </div>
  );
}

/**
 * LA PISTE : un point qui court, la ligne au bout, sa vitesse dessous. Le vert dit
 * toujours « maintenant » : la vitesse a tenir, l'endroit ou casser. Les
 * derniers metres se voient de pres.
 */
function Piste({ vue, mode, demo, zone }: { vue: Vue; mode: 'vitesse' | 'casse' | 'course'; demo: boolean; zone: [number, number] }) {
  const { N } = SprinterApp;
  const pres = mode === 'casse' || (mode === 'course' && vue.d >= TOTAL - FINALE);
  const [a, b] = mode === 'vitesse' ? TENIR : pres ? [TOTAL - FINALE, TOTAL + 2] : [0, TOTAL + 2];
  const x = (d: number) => `${Math.max(0, Math.min(100, ((d - a) / (b - a)) * 100))}%`;
  const point = demo ? 'bg-cyan-300' : 'bg-primary';
  return (
    <div className="w-full max-w-sm flex flex-col gap-5 portrait:[@media(max-height:620px)]:gap-2 landscape:gap-2" data-d={vue.d.toFixed(1)}>
      <div className="relative h-12 portrait:[@media(max-height:620px)]:h-8 landscape:h-8 rounded-xl bg-white/10">
        {pres && <div className="absolute inset-y-0 bg-emerald-400/50 border-x-2 border-emerald-300"
          style={{ left: x(TOTAL - zone[1]), width: `${((zone[1] - zone[0]) / (b - a)) * 100}%` }} />}
        {mode !== 'vitesse' && <div className="absolute inset-y-0 w-1 bg-white" style={{ left: x(TOTAL) }} />}
        {vue.fantome != null && <div className="absolute top-1/2 w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white/50" style={{ left: x(vue.fantome) }} />}
        <div className={`absolute top-1/2 w-6 h-6 -ml-3 -mt-3 rounded-full ${point}`} style={{ left: x(vue.d) }} />
      </div>
      {mode !== 'casse' && (
        <div className="relative h-7 portrait:[@media(max-height:620px)]:h-5 landscape:h-5 rounded-full bg-white/15 overflow-hidden">
          <div className="absolute inset-y-0 right-0 bg-emerald-400/45 border-l-2 border-emerald-300" style={{ left: `${VERT * 100}%` }} />
          <div data-vitesse={vue.v.toFixed(2)} className={`absolute inset-y-0 left-0 ${vue.v >= VERT ? 'bg-emerald-400' : point}`} style={{ width: `${Math.min(1, vue.v) * 100}%` }} />
        </div>
      )}
      {mode === 'course' && (
        <div className="grid grid-cols-4 gap-2">
          {ETOILES.map((e, i) => (
            <div key={e.cle} className="flex flex-col items-center gap-1">
              <Star className={`w-6 h-6 landscape:w-4 landscape:h-4 ${vue.etoiles[i] ? 'text-amber-300 fill-amber-300' : vue.etoiles[i] === false ? 'text-white/15' : 'text-white/45'}`} />
              <span className="text-[9px] font-bold tracking-wider text-white/60 landscape:hidden">{N.t(e.mot)}</span>
            </div>
          ))}
        </div>
      )}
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
