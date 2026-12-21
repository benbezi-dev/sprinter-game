/* ===========================================================================
   LA CARRIERE CLASSIQUE SE FISSURE, PUIS CASSE SUR LA LEGENDE
   ===========================================================================
   L'auteur, 19/12/2026 : « tu dois passer 30 fois le mode carriere classique
   pour acceder au mode carriere de legende. Et a chaque fois que tu te
   rapproches, le mode carriere classique se fissure et finit par casser et par
   faire decouvrir le mode carriere des legendes. »

   Aucune carte, aucun compte : la carriere classique garde son aspect, et
   chaque carriere gagnee y ajoute une fissure. Passe la moitie, une lumiere
   doree filtre par les fentes — la Legende est derriere. Les fissures gagnees
   depuis la derniere visite se dessinent sous les yeux du joueur, avec un
   craquement. A la 30e, le panneau tremble, se couvre de fissures, eclate en
   morceaux de verre, et la Legende apparait a sa place (une fois pour toutes :
   compte.ts, legendeDecouverte).

   Charge a la demande (TitleScreen.tsx, derriere LEGENDE_OUVERTE) : ce fichier
   ne part pas dans le build public tant que la Legende n'est pas ouverte.
   Les eclats vivent hors de React (un calque pose sur la page) : le panneau
   casse disparait des l'eclat, ses morceaux finissent de tomber par-dessus la
   Legende qui arrive.
   =========================================================================== */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CARRIERES_REQUISES, retenirFissuresVues } from '@/game/legende/compte';
import { SprinterApp } from '@/game/engine';
import { vibrationActive } from '@/game/reglages';

const OR = '#E8B84A';
type Pt = [number, number];

/* ------------------------------------------------------------ la geometrie */

/** Le meme tirage a chaque visite : une fissure ne change pas de place. */
function tirage(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Le point d'impact : en haut a droite, loin du gros bouton COMMENCER. */
const impact = (w: number, h: number): Pt => [w * 0.76, h * 0.26];

/**
 * Les fissures (une par carriere requise), dans l ordre ou elles arrivent. Les huit premieres partent
 * de l'impact en etoile ; les suivantes se ramifient sur les anciennes, et
 * une sur quatre relie deux branches autour de l'impact (la toile d'un pare-brise).
 * Chaque fissure est plus longue que la precedente : la casse s'etend.
 */
function lesFissures(w: number, h: number): Pt[][] {
  const r = tirage(1912);
  const I = impact(w, h);
  const L = Math.hypot(w, h);
  const dedans = ([x, y]: Pt): Pt => [Math.min(w - 1, Math.max(1, x)), Math.min(h - 1, Math.max(1, y))];
  const out: Pt[][] = [];
  for (let k = 0; k < CARRIERES_REQUISES; k++) {
    const p = k / (CARRIERES_REQUISES - 1);
    if (k >= 10 && k % 4 === 2) {
      // Un anneau autour de l'impact, entre deux angles.
      const rayon = L * (0.06 + 0.05 * p) * (0.85 + 0.3 * r());
      const a0 = r() * Math.PI * 2, da = 0.7 + r() * 0.9;
      const pts: Pt[] = [];
      for (let i = 0; i <= 5; i++) {
        const a = a0 + (da * i) / 5;
        const rr = rayon * (0.9 + 0.2 * r());
        pts.push(dedans([I[0] + Math.cos(a) * rr, I[1] + Math.sin(a) * rr]));
      }
      out.push(pts);
      continue;
    }
    let depart: Pt = I;
    let angle = (Math.PI * 2 * k) / 8 + (r() - 0.5) * 0.6;
    if (k >= 8 && k % 3 !== 0) {
      const mere = out[Math.floor(r() * out.length)];
      depart = mere[1 + Math.floor(r() * (mere.length - 1))];
      angle = Math.atan2(depart[1] - I[1], depart[0] - I[0]) + (r() - 0.5) * 1.6;
    } else if (k >= 8) {
      angle = r() * Math.PI * 2;
    }
    const longueur = L * (0.10 + 0.32 * p) * (0.75 + 0.5 * r());
    const n = 5 + Math.floor(r() * 4);
    const pts: Pt[] = [depart];
    let [x, y] = depart;
    for (let i = 0; i < n; i++) {
      angle += (r() - 0.5) * 0.85;
      const pas = (longueur / n) * (0.6 + 0.8 * r());
      x += Math.cos(angle) * pas;
      y += Math.sin(angle) * pas;
      pts.push(dedans([x, y]));
    }
    out.push(pts);
  }
  return out;
}

const chemin = (pts: Pt[]) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
const longueurDe = (pts: Pt[]) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

/* --------------------------------------------------------------- les sons */

const SON_CRAQUE = 'legende-craque';
const SON_BRIS = 'legende-bris';

function craque(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(0.16 * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  const r = tirage(7);
  const coups = [0, 0.018, 0.041, 0.07, 0.096].map(t => t + r() * 0.01);
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const bruit = r() * 2 - 1;
    lp += 0.5 * (bruit - lp);
    let env = 0;
    for (const c of coups) if (t >= c) env += Math.exp(-(t - c) * 260);
    out[i] = (bruit - lp) * env * 0.9;
  }
  return buf;
}

function bris(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(1.1 * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  const r = tirage(31);
  // Le choc : un bruit blanc tres bref, puis les eclats qui tintent en tombant.
  let lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const bruit = r() * 2 - 1;
    lp += 0.3 * (bruit - lp);
    out[i] = ((bruit - lp) * Math.exp(-t * 16) + lp * 0.8 * Math.exp(-t * 30)) * 0.8;
  }
  for (let k = 0; k < 26; k++) {
    const debut = Math.floor((0.03 + Math.pow(r(), 1.6) * 0.75) * sr);
    const f = 2200 + r() * 5200, g = 0.06 + r() * 0.12, d = 30 + r() * 50;
    for (let i = debut; i < n; i++) {
      const t = (i - debut) / sr;
      const e = Math.exp(-t * d);
      if (e < 0.001) break;
      out[i] += Math.sin(2 * Math.PI * f * t) * e * g;
    }
  }
  return buf;
}

function jouer(nom: string, gain: number, rate = 1) {
  const A = (SprinterApp as any)?.Audio_;
  if (!A || !A.ctx || !A.buf) return;
  try {
    if (!A.buf[SON_CRAQUE]) A.buf[SON_CRAQUE] = craque(A.ctx);
    if (!A.buf[SON_BRIS]) A.buf[SON_BRIS] = bris(A.ctx);
    A.sfx(nom, { gain, rate });
  } catch { /* muet */ }
}

function vibrer(motif: number[]) {
  if (vibrationActive()) try { navigator.vibrate?.(motif); } catch { /* sans vibreur */ }
}

const mouvementReduit = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/* ------------------------------------------------------------- les eclats */

/** Ou un rayon parti de `I` sort du panneau. */
function sortie(I: Pt, a: number, w: number, h: number): Pt {
  const dx = Math.cos(a), dy = Math.sin(a);
  const ts = [dx > 0 ? (w - I[0]) / dx : dx < 0 ? -I[0] / dx : Infinity,
              dy > 0 ? (h - I[1]) / dy : dy < 0 ? -I[1] / dy : Infinity];
  const t = Math.min(...ts);
  return [I[0] + dx * t, I[1] + dy * t];
}

/**
 * Le panneau en morceaux : des parts taillees en etoile depuis l'impact, chacune
 * coupee en deux par un anneau. Les coins du panneau restent dans la part qui
 * les contient, pour que les morceaux recouvrent tout le panneau.
 */
function lesEclats(w: number, h: number): Pt[][] {
  const r = tirage(4471);
  const I = impact(w, h);
  const m = 12;
  const angles = Array.from({ length: m }, (_, i) => ((i + 0.2 + r() * 0.6) / m) * Math.PI * 2).sort((a, b) => a - b);
  const coins: Pt[] = [[0, 0], [w, 0], [w, h], [0, h]];
  const tour = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
  const marge = Math.min(I[0], w - I[0], I[1], h - I[1]);
  const out: Pt[][] = [];
  for (let i = 0; i < m; i++) {
    const a0 = angles[i], a1 = i + 1 < m ? angles[i + 1] : angles[0] + Math.PI * 2;
    const rayon = Math.min(marge * 0.85, Math.hypot(w, h) * 0.16) * (0.75 + 0.5 * r());
    const p0: Pt = [I[0] + Math.cos(a0) * rayon, I[1] + Math.sin(a0) * rayon];
    const p1: Pt = [I[0] + Math.cos(a1) * rayon, I[1] + Math.sin(a1) * rayon];
    const entre = coins
      .map(c => ({ c, a: tour(Math.atan2(c[1] - I[1], c[0] - I[0]) - a0) }))
      .filter(x => x.a > 0 && x.a < a1 - a0)
      .sort((x, y) => x.a - y.a)
      .map(x => x.c);
    out.push([I, p0, p1]);
    out.push([p0, sortie(I, a0, w, h), ...entre, sortie(I, a1, w, h), p1]);
  }
  return out;
}

/** Fait voler les morceaux d'un panneau de la taille `rect`, par-dessus la page. */
function eclater(rect: DOMRect, reduit: boolean) {
  const { width: w, height: h } = rect;
  const I = impact(w, h);
  const ns = 'http://www.w3.org/2000/svg';
  const calque = document.createElement('div');
  calque.setAttribute('aria-hidden', 'true');
  Object.assign(calque.style, {
    position: 'fixed', left: `${rect.left}px`, top: `${rect.top}px`, width: `${w}px`, height: `${h}px`,
    pointerEvents: 'none', zIndex: '80', overflow: 'visible',
  });

  // L'eclair : la lumiere de la Legende, depuis l'impact.
  const eclair = document.createElement('div');
  Object.assign(eclair.style, {
    position: 'absolute', left: '-40%', top: '-40%', width: '180%', height: '180%',
    background: `radial-gradient(circle at ${((I[0] + 0.4 * w) / (1.8 * w)) * 100}% ${((I[1] + 0.4 * h) / (1.8 * h)) * 100}%, #FFF6D8 0%, ${OR}CC 12%, ${OR}33 38%, transparent 62%)`,
    opacity: '0', mixBlendMode: 'screen',
  });
  calque.appendChild(eclair);
  eclair.animate([{ opacity: 0 }, { opacity: 1, offset: 0.18 }, { opacity: 0 }],
    { duration: reduit ? 600 : 1100, easing: 'ease-out', fill: 'forwards' });

  if (!reduit) {
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', String(w));
    svg.setAttribute('height', String(h));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    Object.assign(svg.style, { position: 'absolute', inset: '0', overflow: 'visible' });
    svg.innerHTML = `<defs><linearGradient id="verre-legende" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2B2740" stop-opacity="0.97"/>
      <stop offset="0.55" stop-color="#15141F" stop-opacity="0.95"/>
      <stop offset="1" stop-color="#0B0B12" stop-opacity="0.95"/></linearGradient></defs>`;
    const r = tirage(Date.now() & 0xffff);
    for (const morceau of lesEclats(w, h)) {
      const poly = document.createElementNS(ns, 'polygon');
      poly.setAttribute('points', morceau.map(p => p.map(v => v.toFixed(1)).join(',')).join(' '));
      poly.setAttribute('fill', 'url(#verre-legende)');
      poly.setAttribute('stroke', r() < 0.4 ? OR : 'rgba(255,255,255,0.7)');
      poly.setAttribute('stroke-width', '1.2');
      poly.setAttribute('stroke-linejoin', 'round');
      Object.assign(poly.style, { transformBox: 'fill-box', transformOrigin: 'center' });
      svg.appendChild(poly);
      // Chaque morceau part loin de l'impact, saute un peu, puis tombe.
      const cx = morceau.reduce((s, p) => s + p[0], 0) / morceau.length;
      const cy = morceau.reduce((s, p) => s + p[1], 0) / morceau.length;
      const d = Math.hypot(cx - I[0], cy - I[1]) || 1;
      const ux = (cx - I[0]) / d, uy = (cy - I[1]) / d;
      const v = 90 + r() * 170;
      const tourne = (r() - 0.5) * 260;
      const chute = h * (0.9 + r() * 0.8);
      poly.animate([
        { transform: 'translate(0px,0px) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate(${ux * v * 0.45}px,${uy * v * 0.45 - 26}px) rotate(${tourne * 0.3}deg) scale(1.03)`, opacity: 1, offset: 0.22 },
        { transform: `translate(${ux * v}px,${uy * v + chute}px) rotate(${tourne}deg) scale(0.9)`, opacity: 0 },
      ], { duration: 1050 + r() * 450, delay: Math.min(140, d * 0.25), easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' });
    }
    calque.appendChild(svg);
  }

  document.body.appendChild(calque);
  setTimeout(() => calque.remove(), reduit ? 800 : 1900);
}

/* ------------------------------------------------------------ le panneau */

type Phase = 'repos' | 'tremble' | 'casse';

/**
 * Le panneau de la carriere classique, et ses fissures par-dessus.
 * `n` : les fissures meritees (0 a 30). `vues` : celles deja vues, les autres
 * se dessinent a l'ouverture. `casser` : la 30e est la, le panneau casse
 * apres s'etre montre ; `onCasse` met la Legende a sa place.
 */
export default function LegendeFissures({ n, vues, casser, onCasse, children }:
  { n: number; vues: number; casser: boolean; onCasse: () => void; children: ReactNode }) {
  const boite = useRef<HTMLDivElement>(null);
  const [taille, setTaille] = useState<{ w: number; h: number } | null>(null);
  const [phase, setPhase] = useState<Phase>('repos');
  const reduit = useMemo(mouvementReduit, []);
  // Les fissures dessinees : d'abord celles deja vues, puis les nouvelles.
  const [montrees, setMontrees] = useState(() => Math.min(n, vues));
  const fini = useRef(false);

  useLayoutEffect(() => {
    const el = boite.current;
    if (!el) return;
    const mesurer = () => setTaille({ w: el.offsetWidth, h: el.offsetHeight });
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fissures = useMemo(() => (taille ? lesFissures(taille.w, taille.h) : []), [taille]);

  const casse = () => {
    if (fini.current || !boite.current) return;
    fini.current = true;
    setPhase('casse');
    eclater(boite.current.getBoundingClientRect(), reduit);
    jouer(SON_BRIS, 0.75);
    vibrer([30, 40, 90, 30, 160]);
    retenirFissuresVues(CARRIERES_REQUISES);
    onCasse();
  };

  // Les nouvelles fissures, une par une ; puis, a 30, la casse. Rien ne
  // commence tant que le joueur ne voit pas le panneau : l'accueil se monte
  // derriere l'ecran titre, et la casse s'y jouait sans temoin.
  useEffect(() => {
    let attente = 0, arrete = false;
    const regarde = () => {
      const el = boite.current;
      if (!el || document.hidden) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 40 || r.bottom < 0 || r.top > innerHeight) return false;
      const x = r.left + r.width / 2, y = Math.min(innerHeight - 2, Math.max(1, r.top + r.height * 0.3));
      const dessus = document.elementFromPoint(x, y);
      return !!dessus && el.contains(dessus);
    };
    const guetter = () => {
      if (arrete) return;
      if (regarde()) lancer();
      else attente = window.setTimeout(guetter, 250);
    };
    const minuteries: number[] = [];
    const lancer = () => {
    const plus = Math.max(0, n - Math.min(n, vues));
    const pas = reduit ? 0 : Math.max(140, Math.min(380, 1500 / Math.max(1, plus)));
    for (let i = 1; i <= plus; i++) {
      minuteries.push(window.setTimeout(() => {
        setMontrees(Math.min(n, vues) + i);
        if (i <= 4) jouer(SON_CRAQUE, 0.35, 0.85 + 0.1 * i);
        if (i === plus && !reduit) vibrer([18]);
      }, 450 + pas * (i - 1)));
    }
    const apres = 450 + pas * plus;
    if (!casser) {
      minuteries.push(window.setTimeout(() => retenirFissuresVues(n), apres));
    } else {
      // Le panneau se couvre de ce qui manquait, tremble, puis casse.
      minuteries.push(window.setTimeout(() => {
        setPhase('tremble');
        setMontrees(CARRIERES_REQUISES);
        jouer(SON_CRAQUE, 0.5, 0.7);
        vibrer([40, 60, 40, 60, 60]);
      }, apres + 500));
      minuteries.push(window.setTimeout(casse, apres + 500 + (reduit ? 200 : 1500)));
    }
    };
    guetter();
    return () => { arrete = true; clearTimeout(attente); minuteries.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Le tremblement monte jusqu'a la casse.
  useEffect(() => {
    if (phase !== 'tremble' || reduit || !boite.current) return;
    const cadres: Keyframe[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = 1 + 6 * (i / 24);
      cadres.push({ transform: i === 24 ? 'none' : `translate(${(Math.random() - 0.5) * a}px,${(Math.random() - 0.5) * a}px) rotate(${(Math.random() - 0.5) * a * 0.12}deg)` });
    }
    const anim = boite.current.animate(cadres, { duration: 1500, easing: 'linear' });
    return () => anim.cancel();
  }, [phase, reduit]);

  // La lumiere de la Legende passe par les fentes, de plus en plus fort : un
  // filet des la premiere fissure, une coulee d'or a la 29e.
  const k = phase === 'repos' ? montrees : CARRIERES_REQUISES;
  const avance = k / CARRIERES_REQUISES;
  const lueur = phase === 'tremble' ? 1 : k > 0 ? 0.12 + 0.88 * Math.pow(avance, 1.2) : 0;
  const I = taille ? impact(taille.w, taille.h) : [0, 0];
  // La respiration de la lumiere : lente au debut (3,2 s), haletante a la fin (1 s).
  const souffle = 3.2 - 2.2 * avance;

  // LE PANNEAU EST VIVANT (l'auteur, 19/12 : « quelque chose de vivant, qui
  // montre qu'il se passe quelque chose »). Au repos, un eclat de lumiere court
  // le long d'une fissure, de plus en plus souvent ; passe les deux tiers, le
  // panneau frissonne a chaque fois.
  const [eclair, setEclair] = useState<{ i: number; n: number } | null>(null);
  useEffect(() => {
    if (phase !== 'repos' || reduit || k === 0 || !fissures.length) return;
    let t = 0;
    const suivant = () => {
      const attente = (4200 - 3000 * avance) * (0.7 + 0.6 * Math.random());
      t = window.setTimeout(() => {
        if (!document.hidden) {
          setEclair(e => ({ i: Math.floor(Math.random() * Math.min(k, fissures.length)), n: (e?.n ?? 0) + 1 }));
          if (avance >= 0.66 && boite.current) {
            const a = 1 + 2.5 * avance;
            boite.current.animate([{ transform: 'none' }, { transform: `translate(${a}px,${-a * 0.5}px)` },
              { transform: `translate(${-a * 0.7}px,${a * 0.4}px)` }, { transform: 'none' }], { duration: 180 });
          }
        }
        suivant();
      }, attente);
    };
    suivant();
    return () => clearTimeout(t);
  }, [phase, reduit, k, avance, fissures]);

  // Les poussieres d'or qui s'echappent des fentes : 2 au debut, 18 a la fin.
  const poussieres = useMemo(() => {
    if (!fissures.length || k === 0 || reduit) return [];
    const r = tirage(77 + k);
    const nb = Math.round(2 + 16 * avance);
    return Array.from({ length: nb }, () => {
      const f = fissures[Math.floor(r() * Math.min(k, fissures.length))];
      const [x, y] = f[Math.floor(r() * f.length)];
      return { x, y, dx: (r() - 0.5) * 26, dy: -(14 + r() * 34), d: 2.4 + r() * 2.6, t: -r() * 5, rayon: 0.7 + r() * 1.3 };
    });
  }, [fissures, k, avance, reduit]);

  return (
    <div ref={boite} className="relative"
         onClick={phase === 'tremble' ? casse : undefined}
         style={{ visibility: phase === 'casse' ? 'hidden' : undefined }}>
      {children}
      {taille && k > 0 && (
        <svg aria-hidden="true" width={taille.w} height={taille.h} viewBox={`0 0 ${taille.w} ${taille.h}`}
             className="absolute inset-0 pointer-events-none rounded-2xl" style={{ overflow: 'hidden', zIndex: 20 }}>
          <defs>
            <filter id="lueur-legende" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.6" />
            </filter>
            <radialGradient id="impact-legende">
              <stop offset="0" stopColor="#FFF6D8" stopOpacity={0.35 + 0.5 * lueur} />
              <stop offset="0.4" stopColor={OR} stopOpacity={0.25 * lueur} />
              <stop offset="1" stopColor={OR} stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* L'impact : un eclat blanc, puis dore a mesure que la Legende approche. */}
          <circle cx={I[0]} cy={I[1]} r={8 + 22 * Math.min(1, k / 12) + 18 * lueur} fill="url(#impact-legende)" />
          {lueur > 0 && (
            <g filter="url(#lueur-legende)" opacity={lueur}
               style={reduit ? undefined : { animation: `fissure-souffle ${phase === 'tremble' ? 0.35 : souffle}s ease-in-out infinite` }}>
              {fissures.slice(0, k).map((f, i) => (
                <path key={i} d={chemin(f)} fill="none" stroke={OR} strokeWidth={2.4} strokeLinecap="round" />
              ))}
            </g>
          )}
          {fissures.slice(0, k).map((f, i) => {
            const neuve = i >= Math.min(n, vues) && phase === 'repos' && !reduit;
            const len = longueurDe(f) + 2;
            const trace = neuve ? { strokeDasharray: len, strokeDashoffset: len, animation: 'fissure-trace 260ms ease-out forwards' } : undefined;
            return (
              <g key={i}>
                <path d={chemin(f)} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" style={trace} />
                <path d={chemin(f)} fill="none" stroke={lueur > 0.6 ? '#FFF3CF' : 'rgba(255,255,255,0.82)'}
                      strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round" style={trace} />
              </g>
            );
          })}
          {eclair && fissures[eclair.i] && (() => {
            const f = fissures[eclair.i], len = longueurDe(f) + 24;
            return (
              <path key={eclair.n} d={chemin(f)} fill="none" stroke="#FFF6D8" strokeWidth={2.2} strokeLinecap="round"
                    filter="url(#lueur-legende)"
                    style={{ strokeDasharray: `22 ${len}`, strokeDashoffset: 22,
                             ['--len' as string]: `${-len}`, animation: `fissure-eclair ${0.5 + 0.004 * len}s ease-in forwards` }} />
            );
          })()}
          {phase === 'repos' && poussieres.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.rayon} fill="#FFE9A8"
                    style={{ ['--dx' as string]: `${p.dx}px`, ['--dy' as string]: `${p.dy}px`,
                             animation: `fissure-poussiere ${p.d}s ease-out ${p.t}s infinite` }} />
          ))}
          <style>{`@keyframes fissure-trace { to { stroke-dashoffset: 0; } }
@keyframes fissure-souffle { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
@keyframes fissure-eclair { 0% { opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } 100% { stroke-dashoffset: var(--len); opacity: 0; } }
@keyframes fissure-poussiere { 0% { transform: translate(0,0); opacity: 0; } 15% { opacity: .95; } 100% { transform: translate(var(--dx), var(--dy)); opacity: 0; } }`}</style>
        </svg>
      )}
    </div>
  );
}

/** La Legende qui arrive derriere les eclats. */
export function ApparitionLegende({ children }: { children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!el.current) return;
    const reduit = mouvementReduit();
    const anim = el.current.animate(
      reduit
        ? [{ opacity: 0 }, { opacity: 1 }]
        : [{ opacity: 0, transform: 'scale(0.94)', filter: 'brightness(2.4)' },
           { opacity: 1, transform: 'scale(1.01)', filter: 'brightness(1.4)', offset: 0.55 },
           { opacity: 1, transform: 'scale(1)', filter: 'brightness(1)' }],
      { duration: reduit ? 400 : 1100, delay: reduit ? 0 : 180, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'backwards' });
    return () => anim.cancel();
  }, []);
  return <div ref={el}>{children}</div>;
}
