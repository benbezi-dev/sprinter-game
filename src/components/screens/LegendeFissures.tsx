/* ===========================================================================
   LA CARRIERE CLASSIQUE EST DERRIERE UNE VITRE. ELLE SE FELE, PUIS ECLATE
   SUR LA LEGENDE — VERSION VERRE
   ===========================================================================
   L'auteur, 23/12/2026 : « comme une vitre qui se casse, avec une qualite de
   verre ». Elle remplace la premiere version, trop legere (fissures dorees en
   CSS, 19/12) ; la regle ne change pas : une victoire, une felure de plus.

   - chaque victoire frappe la vitre : de nouvelles felures partent de l'impact,
     les anciennes courent plus loin, jusqu'aux bords ;
   - LA CASSE : la vitre crepite, se retient, et cede. Le temps se suspend, les
     eclats flottent en renvoyant les projecteurs, la Legende est derriere ;
     puis tout tombe.

   Au repos rien ne se calcule : deux toiles fixes, dont une (les reflets)
   respire en CSS. Le verre lui-meme est dans `vitre.ts`.
   =========================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CARRIERES_REQUISES, marquerLegendeDecouverte, retenirFissuresVues } from '@/game/legende/compte';
import { SprinterApp } from '@/game/engine';
import { vibrationActive } from '@/game/reglages';
import { ECONOME, Vitre, borne, mele, photographier, tailler, tirage, tracer } from './vitre';

const MAX = CARRIERES_REQUISES;
/** Ce que la toile deborde du panneau : la place des miettes qui sautent (px). */
const MARGE = 72;
/** Ce que l'accueil en laisse voir, sur les cotes et en bas, sans se mettre a defiler. */
const COTE = 28, BAS = 11;

const mouvementReduit = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};
const densite = () => Math.min(ECONOME ? 1.5 : 2, window.devicePixelRatio || 1);

/* --------------------------------------------------------------- les sons */

const SONS = { fele: 'legende-verre-fele', crepite: 'legende-verre-crepite', souffle: 'legende-verre-souffle', eclat: 'legende-verre-eclat' } as const;
type Son = keyof typeof SONS;

/** Du verre : des modes aigus et faux entre eux, tres brefs, sur un claquement sec. */
function fabriquer(ctx: AudioContext, quoi: Son): AudioBuffer {
  const sr = 32000, duree = { fele: 0.6, crepite: 1.0, souffle: 0.34, eclat: 3.4 }[quoi];
  const n = Math.floor(duree * sr), buf = ctx.createBuffer(1, n, sr), o = buf.getChannelData(0);
  const r = tirage({ fele: 7, crepite: 19, souffle: 31, eclat: 53 }[quoi]);
  const tinte = (t0: number, f: number, g: number, chute: number) => {       // un mode : une recurrence, pas un sinus par point
    const w = (2 * Math.PI * f) / sr, d = Math.exp(-chute / sr), a = 2 * Math.cos(w) * d, b = d * d, de = Math.floor(t0 * sr), fin = Math.min(n, de + Math.floor((6 / chute) * sr));
    let y1 = Math.sin(w) * g, y2 = 0;
    for (let i = de; i < fin; i++) { o[i] += y1; const y = a * y1 - b * y2; y2 = y1; y1 = y; }
  };
  const claque = (t0: number, g: number, chute: number) => {
    const de = Math.floor(t0 * sr), fin = Math.min(n, de + Math.floor((6 / chute) * sr)), k = Math.exp(-chute / sr);
    let e = g, av = 0;
    for (let i = de; i < fin; i++) { const b = r() * 2 - 1; o[i] += (b - av * 0.86) * e; av = b; e *= k; }
  };
  /** Un morceau qui en frappe un autre : trois modes d'une meme lame. */
  const lame = (t0: number, f: number, g: number, chute: number) => { claque(t0, g * 0.5, 700); [1, 1.58, 2.41].forEach((m, i) => f * m < 13000 && tinte(t0, f * m * (0.98 + 0.04 * r()), g / (1 + i * 0.7), chute * (1 + 0.5 * i))); };
  const sourd = (haut: number, bas: number, g: number, chute: number) => {
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, e = Math.exp(-t * chute); if (e < 0.003) break; ph += (2 * Math.PI * (bas + (haut - bas) * Math.exp(-t * 26))) / sr; o[i] += (Math.sin(ph) + 0.4 * Math.sin(2 * ph)) * e * g; }
  };
  if (quoi === 'fele') {
    claque(0, 1.1, 260); sourd(190, 78, 0.75, 26);
    for (let i = 0; i < 9; i++) claque(0.008 + 0.16 * r() * r(), 0.25 + 0.4 * r(), 900);
    for (let i = 0; i < 12; i++) lame(0.003 + 0.1 * r() * r(), mele(2300, 6200, r()), 0.10 + 0.12 * r(), mele(26, 70, r()));
  } else if (quoi === 'crepite') {
    for (let i = 0; i < 90; i++) { const t = 0.94 * Math.pow(r(), 0.6), g = 0.2 + 0.6 * t; claque(t, g * (0.3 + 0.7 * r()), 1100); if (r() < 0.55) lame(t, mele(2800, 7000, r()), 0.13 * g, mele(60, 130, r())); }
  } else if (quoi === 'souffle') {
    let av = 0;
    for (let i = 0; i < n; i++) { const u = i / n, b = r() * 2 - 1, e = Math.pow(u, 2.6); o[i] = (b - av * 0.8) * e * 0.5 + (Math.sin((i / sr) * 2 * Math.PI * 1210) + Math.sin((i / sr) * 2 * Math.PI * 1873)) * e * 0.16; av = b; }
  } else {
    claque(0, 1.5, 15); claque(0.012, 0.9, 6.5); sourd(150, 44, 1.15, 6);
    for (let i = 0; i < 95; i++) lame(0.5 * r() * r(), mele(1500, 6400, r()), 0.10 + 0.16 * r(), mele(14, 46, r()));
    // le temps suspendu, puis la pluie de verre au sol
    for (let i = 0; i < 80; i++) { const t = 1.05 + 1.9 * Math.pow(r(), 1.5); lame(t, mele(2000, 7400, r()), (0.05 + 0.13 * r()) * (3.3 - t) * 0.55, mele(22, 70, r())); }
  }
  let haut = 0;
  for (let i = 0; i < n; i++) { o[i] = Math.tanh(o[i] * 1.15); haut = Math.max(haut, Math.abs(o[i])); }
  const queue = Math.floor(sr * 0.03);
  for (let i = 0; i < n; i++) o[i] *= (0.95 / (haut || 1)) * Math.min(1, (n - i) / queue);
  return buf;
}

function preparerSon(quoi: Son): boolean {
  const A = (SprinterApp as any)?.Audio_;
  if (!A || !A.ctx || !A.buf) return false;
  try { if (!A.buf[SONS[quoi]]) A.buf[SONS[quoi]] = fabriquer(A.ctx, quoi); return true; } catch { return false; }
}

function jouer(quoi: Son, gain: number, rate = 1) {
  if (!preparerSon(quoi)) return;
  try { (SprinterApp as any).Audio_.sfx(SONS[quoi], { gain, rate }); } catch { /* muet */ }
}

function vibrer(motif: number[]) {
  if (vibrationActive()) try { navigator.vibrate?.(motif); } catch { /* sans vibreur */ }
}

/**
 * Ou est le panneau a l'ecran, en px du panneau, et de combien l'accueil le
 * reduit (`zoom`, use-menu-sans-defiler). Selon le navigateur, les rectangles
 * d'un bloc reduit sont rendus reduits, ou non : on regarde lequel.
 */
function cadrer(el: HTMLElement): { x: number; y: number; z: number } {
  const b = el.getBoundingClientRect();
  let z = b.width / (el.offsetWidth || b.width || 1) || 1;
  if (Math.abs(z - 1) < 0.004) {
    let css = 1;
    for (let e: HTMLElement | null = el; e; e = e.parentElement) css *= parseFloat(getComputedStyle(e).getPropertyValue('zoom')) || 1;
    if (Math.abs(css - 1) > 0.004) return { x: b.left, y: b.top, z: css };
    z = 1;
  }
  return { x: b.left / z, y: b.top / z, z };
}

/** Une vitre encaisse sec : un sursaut, et elle est deja immobile. */
function encaisser(el: HTMLElement, f: number) {
  const A = 2.5 + 6 * f;
  el.animate([{ transform: 'none' }, { transform: `translate(${-A * 0.5}px, ${A}px) scale(${1 - 0.008 - 0.014 * f})`, offset: 0.1 }, { transform: `translate(${A * 0.35}px, ${-A * 0.45}px)`, offset: 0.3 },
    { transform: `translate(${-A * 0.14}px, ${A * 0.18}px)`, offset: 0.58 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
}

/* ------------------------------------------------------------ le panneau */

/**
 * Le panneau de la carriere classique, et sa vitre par-dessus.
 * `n` : les fissures meritees (0 a MAX). `vues` : celles deja vues, les autres
 * s'ouvrent sous les yeux du joueur, un choc chacune. `casser` : la derniere
 * est la, la vitre cede ensuite ; `onCasse` met la Legende a sa place.
 */
export default function LegendeFissures({ n, vues, casser, onCasse, children }:
  { n: number; vues: number; casser: boolean; onCasse: () => void; children: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null), corps = useRef<HTMLDivElement>(null), contenu = useRef<HTMLDivElement>(null);
  const matiere = useRef<HTMLCanvasElement>(null), reflets = useRef<HTMLCanvasElement>(null);
  const [taille, setTaille] = useState<{ w: number; h: number } | null>(null);
  const [montrees, setMontrees] = useState(() => Math.min(n, vues));
  const [cachee, setCachee] = useState(false);
  const reduit = useMemo(mouvementReduit, []);
  const k = useRef(Math.min(n, vues));           // l'etat dessine, entre deux victoires pendant un choc
  const cederMaintenant = useRef<(() => void) | null>(null);
  const suite = useRef(onCasse);
  suite.current = onCasse;

  useLayoutEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setTaille(t => (t && t.w === el.offsetWidth && t.h === el.offsetHeight ? t : { w: el.offsetWidth, h: el.offsetHeight }));
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const geo = useMemo(() => (taille && taille.w > 40 && taille.h > 40 ? tailler(taille.w, taille.h, MAX) : null), [taille]);
  const laGeo = useRef(geo);
  laGeo.current = geo;

  useEffect(() => {
    let arrete = false, fini = false, occupee = false, attente = 0, image = 0, repos = 0;
    let vitre: Vitre | null = null, sansVerre = false, enVol = false, enSerie = false;
    const minuteries: number[] = [];
    const apres = (ms: number, f: () => void) => { minuteries.push(window.setTimeout(() => quandVisible(f), ms)); };
    /** Onglet masque : les minuteries courent, les images non. Le choc attend le retour du joueur. */
    const attentes = new Set<() => void>();
    const quandVisible = (f: () => void) => {
      if (arrete) return;
      if (!document.hidden) { f(); return; }
      const reprendre = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', reprendre); attentes.delete(reprendre); if (!arrete) f(); };
      attentes.add(reprendre); document.addEventListener('visibilitychange', reprendre);
    };

    // Rien ne commence tant que le joueur ne voit pas le panneau : l'accueil se
    // monte derriere l'ecran titre, et la casse s'y jouait sans temoin.
    const regarde = () => {
      const el = boite.current;
      if (!el || document.hidden || !laGeo.current) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 40 || r.bottom < 0 || r.top > innerHeight) return false;
      const dessus = document.elementFromPoint(r.left + r.width / 2, borne(r.top + r.height * 0.3, 1, innerHeight - 2));
      return !!dessus && el.contains(dessus);
    };

    /** La vitre a la taille du panneau, avec une photo fraiche de ce qu'il y a derriere. */
    const poser = async (essais = 4): Promise<Vitre | null> => {
      const g = laGeo.current;
      if (!g || sansVerre || !contenu.current) return null;
      const photo = await photographier(contenu.current, g.w, g.h).catch(() => null);
      if (arrete) return null;
      // Le panneau a change de taille pendant la photo : la refaire, ne pas perdre la scene.
      if (g !== laGeo.current) return essais > 0 ? poser(essais - 1) : null;
      try {
        if (!vitre || vitre.finie || vitre.g !== g) { vitre?.liberer(); vitre = new Vitre(g); }
        if (photo) vitre.poser(photo);
        const v = vitre;
        await v.prete();
        if (arrete || v !== vitre) return null;
      } catch (e) { console.warn('vitre', e); sansVerre = true; vitre = null; }
      return vitre;
    };
    const peindre = (v: Vitre, vif = 0, avecReflets = true) => {
      if (!matiere.current || !reflets.current) return;
      v.auRepos(matiere.current, k.current, MAX, MARGE, densite(), false, vif);
      if (avecReflets) v.auRepos(reflets.current, k.current, MAX, MARGE, densite() / 2, true);
    };
    /** Peint l'etat fixe, puis rend la carte graphique. */
    const fixer = async () => {
      if (occupee || fini || enSerie || k.current <= 0) return;
      occupee = true;
      const v = await poser();
      occupee = false;
      if (arrete || enVol || enSerie) return;
      if (!v) { if (sansVerre && matiere.current && laGeo.current) tracer(matiere.current, laGeo.current, k.current, MARGE, densite()); return; }
      try { peindre(v); } catch (e) { console.warn('vitre', e); sansVerre = true; }
      clearTimeout(repos);
      repos = window.setTimeout(() => { if (!enVol && !enSerie) vitre?.liberer(); }, ECONOME ? 500 : 2500);
    };

    /** Une victoire : le coup, et les felures qui courent. */
    const coup = (cible: number) => {
      const f = Math.pow(cible / MAX, 0.8), v = vitre, g = laGeo.current;
      setMontrees(cible);
      jouer('fele', 0.5 + 0.45 * f, 1.16 - 0.26 * f);
      vibrer([Math.round(15 + 35 * f)]);
      // Vue des qu'elle est ouverte ; la derniere, seulement quand la vitre a cede.
      if (!(casser && cible >= n)) retenirFissuresVues(cible);
      const dUnBloc = () => { image = 0; k.current = cible; enSerie = false; void fixer(); };
      if (!v || v.finie || !g || reduit) { dUnBloc(); return; }
      cancelAnimationFrame(image);
      const de = k.current, t0 = performance.now();
      let avant = t0;
      encaisser(corps.current!, f);
      v.semer(Math.round(10 + 34 * f), MARGE + g.I[0], MARGE + g.I[1], 6 + 10 * f, 0.55 + 0.4 * f);
      const pas = (t: number) => {
        if (arrete) return;
        if (v.finie || v !== vitre) { dUnBloc(); return; }
        // La felure file en deux images ; ce qui dure, c'est l'eclat et la chute des miettes.
        const s = Math.max(0, t - t0) / 1000, u = borne(s / 0.17), reste = v.bouger(Math.min(0.05, Math.max(0, t - avant) / 1000), g.h + 2 * MARGE);
        avant = t;
        k.current = mele(de, cible, 1 - Math.pow(1 - u, 3));
        const vif = Math.exp(-s * 6) * (0.6 + 0.6 * f), encore = u < 1 || vif > 0.02 || reste > 0;
        try { peindre(v, encore ? vif : 0, !encore); } catch (e) { console.warn('vitre', e); sansVerre = true; dUnBloc(); return; }
        if (encore) image = requestAnimationFrame(pas); else image = 0;
      };
      image = requestAnimationFrame(pas);
    };

    const finir = () => {
      if (fini) return;
      fini = true;
      cederMaintenant.current = null;
      minuteries.forEach(clearTimeout); cancelAnimationFrame(image);
      retenirFissuresVues(MAX);
      suite.current();
    };

    // UNE SEULE FOIS (l'auteur, 24/12/2026) : retenue des que la vitre commence a ceder, pas a la fin. Quitter en
    // plein eclat ne le fait pas recommencer : la Legende est la, directement, la fois d'apres.
    const laCasse = async () => {
      void import('@/components/screens/Legende').catch(() => {});  // prete avant l'eclat
      const v = reduit ? null : await poser();
      if (arrete || fini) return;
      cancelAnimationFrame(image); image = 0;
      /** Moins d'animations, ou pas de carte graphique : la vitre felee se laisse voir, puis cede d'un bloc. */
      const sobre = () => { enVol = false; marquerLegendeDecouverte(); apres(900, () => { jouer('eclat', 1); vibrer([140, 30, 50]); finir(); }); };
      if (!v || !boite.current) { sobre(); return; }
      enVol = true; clearTimeout(repos);
      let pret = false;
      try {
        cederMaintenant.current = v.casser({
          ou: () => {
            // Le panneau s'efface quand la vitre a pris sa place a l'ecran, pas avant.
            if (!pret && v.toile.isConnected) { pret = true; setCachee(true); }
            return boite.current ? cadrer(boite.current) : null;
          },
          quand: quoi => {
            if (quoi === 'crepite') { marquerLegendeDecouverte(); jouer('crepite', 0.85); vibrer([12, 40, 14, 60, 18, 50, 24, 40, 30, 30, 40]); }
            else if (quoi === 'souffle') jouer('souffle', 0.7);
            else { jouer('eclat', 1); vibrer([140, 30, 50]); finir(); }
          },
        });
      } catch (e) { console.warn('vitre', e); v.liberer(); sobre(); }
    };

    const lancer = async () => {
      const deja = Math.min(n, vues), plus = Math.max(0, n - deja);
      enSerie = plus > 0 || casser;
      clearTimeout(repos);
      if (enSerie && !reduit) { const v = await poser(); if (arrete) return; try { v?.preparer(); } catch (e) { console.warn('vitre', e); sansVerre = true; vitre = null; } }
      const pas = reduit ? 0 : borne(2600 / Math.max(1, plus), 300, 700);
      for (let i = 1; i <= plus; i++) apres(300 + pas * (i - 1), () => coup(deja + i));
      const fin = 300 + pas * plus;
      if (casser) apres(fin + 350, () => void laCasse());
      else { retenirFissuresVues(Math.max(deja, 0)); apres(fin + 1500, () => { enSerie = false; if (!image) void fixer(); }); }
    };
    const guetter = () => {
      if (arrete) return;
      if (regarde() && !occupee) void lancer(); else attente = window.setTimeout(guetter, 250);
    };

    // Le panneau change (une epreuve choisie, la langue, la taille) : la vitre le deforme tel qu'il est.
    let change = 0;
    const refaire = () => { clearTimeout(change); change = window.setTimeout(() => { if (arrete || enVol) return; if (image || enSerie || occupee) refaire(); else void fixer(); }, 180); };
    const guet = new MutationObserver(refaire);
    if (contenu.current) guet.observe(contenu.current, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'src'] });
    const mesure = new ResizeObserver(refaire);
    if (boite.current) mesure.observe(boite.current);

    // Les sons se fabriquent avant le premier choc, un par un.
    if (!reduit && (casser || n > vues)) (Object.keys(SONS) as Son[]).filter(s => casser || s === 'fele').forEach((s, i) => window.setTimeout(() => preparerSon(s), 30 + 60 * i));
    if (k.current > 0) void fixer();
    guetter();
    return () => {
      arrete = true;
      clearTimeout(attente); clearTimeout(repos); clearTimeout(change); minuteries.forEach(clearTimeout); cancelAnimationFrame(image);
      attentes.forEach(f => document.removeEventListener('visibilitychange', f));
      guet.disconnect(); mesure.disconnect();
      cederMaintenant.current = null;
      // Parti avant la fin (autre onglet) : rien ne reste sur la page. Sinon les eclats finissent de tomber seuls.
      if (!(fini && enVol)) vitre?.liberer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const p = borne(montrees / MAX);
  const toile = { position: 'absolute', left: COTE - MARGE, top: 0, width: (taille?.w ?? 0) + 2 * MARGE, height: (taille?.h ?? 0) + 2 * MARGE, maxWidth: 'none', pointerEvents: 'none' } as const;
  return (
    <div ref={boite} className="relative" onClick={cachee ? () => cederMaintenant.current?.() : undefined}>
      <div ref={corps} style={{ visibility: cachee ? 'hidden' : undefined }}>
        <div ref={contenu}>{children}</div>
        {/* Rogne : l'accueil n'a que 32 px de marge a droite et 12 en bas, une toile plus large le ferait defiler dans le vide. */}
        {(n > 0 || casser) && <div aria-hidden="true" style={{ position: 'absolute', overflow: 'hidden', left: -COTE, right: -COTE, top: -MARGE, bottom: -BAS, pointerEvents: 'none', zIndex: 20 }}>
          <canvas ref={matiere} style={toile} />
          <canvas ref={reflets} style={{ ...toile, mixBlendMode: 'screen', opacity: reduit ? 0.4 : undefined, animation: reduit || !montrees ? undefined : `vitre-reflet ${5.5 - 2.5 * p}s ease-in-out infinite` }} />
          <style>{`@keyframes vitre-reflet { 0%, 100% { opacity: 0; } 50% { opacity: .85; } }`}</style>
        </div>}
      </div>
    </div>
  );
}

/** La Legende etait derriere la vitre : elle s'eclaire pendant que le verre tombe. */
export function ApparitionLegende({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null), reflet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const boite = el.current;
    if (!boite) return;
    const anims = mouvementReduit()
      ? [boite.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'backwards' })]
      : [
        boite.animate([{ opacity: 0, transform: 'scale(.93)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 1300, delay: 180, easing: 'cubic-bezier(.16,.8,.3,1)', fill: 'backwards' }),
        reflet.current!.animate([{ opacity: 0, transform: 'translateX(-120%)' }, { opacity: 1, offset: 0.25 }, { opacity: 0, transform: 'translateX(120%)' }], { duration: 1000, delay: 1750, easing: 'ease-in-out', fill: 'both' }),
      ];
    return () => anims.forEach(a => a.cancel());
  }, []);
  return (
    <div ref={el} className="relative">
      {children}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none rounded-2xl" style={{ overflow: 'hidden', zIndex: 21 }}>
        <div ref={reflet} style={{ position: 'absolute', inset: '-10% 0', opacity: 0, mixBlendMode: 'screen',
                                   background: 'linear-gradient(105deg, transparent 32%, rgba(232,240,255,.22) 45%, rgba(255,255,255,.6) 50%, rgba(232,184,74,.25) 55%, transparent 68%)' }} />
      </div>
    </div>
  );
}
