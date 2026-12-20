// LE SACRE DU CHAMPIONNAT, EN LUMIERE (14/12/2026 ; canal de test, puis Championnat de France public : Championnat.tsx, sacreEnLumiere).
//
// L'auteur, devant l'ancien podium (trois blocs, des icones, un bouton) : « c'est trop simple, pas a la hauteur de
// l'evenement comme presentation de podium ». Celui-ci reprend le langage de la salle noire et du nom au couloir
// (course-3d/couloir-nom.ts) : TOUT EST DE LA LUMIERE. Pas d'aplat, pas de lettre etiree ni cernee de noir ; la fonte
// Outfit a ses vraies proportions ; le rouge du neon pour les noms, l'or pour le joueur et pour le titre ; le filet
// bleu, blanc, rouge sous le podium.
//
// UNE CEREMONIE, PAS UN TABLEAU. Elle se deroule en neuf secondes, dans l'ordre du suspense :
//   le noir ; le titre de l'edition qui s'allume ; le podium que trace une lumiere, tube par tube ; le filet tricolore ;
//   le bronze, puis l'argent, chacun sous son projecteur, son nom qui s'allume lettre a lettre avec le hoquet du neon ;
//   un silence ; l'or — un eclair, deux faisceaux qui tombent sur la plus haute marche, une gerbe d'etincelles — et le
//   nom du champion qui s'ecrit en grand, puis qu'un reflet traverse. Alors seulement, de quoi continuer.
// Sur un ecran qui refuse le mouvement, tout est deja pose.
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { SprinterApp, SprinterCore, buzz } from '@/game/engine';
import { EST_TEST } from '@/game/canal';
import { arrivee, type Edition } from '@/game/championnats';
import { nomEnLigne } from '@/game/jeux';
import { getSavedName } from '@/game/leaderboard';
import { avatarPose } from '@/game/vestiaire';
import { niveauDuLieu } from '@/game/champ-rejeu';
import { Drapeau } from '@/components/Insignes';
import type { Horaire, Podium3D, Rang, Reperes } from '@/game/ceremonie-3d';

const OR = '#F8CD4A';
const ROUGE = '#ff2433';
const METAL = { 1: OR, 2: '#d9e6ff', 3: '#ff9a52' } as const;
const POLICE = 'Outfit, system-ui, sans-serif';

/** Les instants de la ceremonie, en secondes. */
const T = { titre: 0.3, trace: 0.8, filet: 1.75, bronze: 2.2, argent: 3.4, silence: 4.5, or: 5.2, nom: 5.75, reflet: 7.3, fin: 8.1 } as const;
const REVELE = { 3: T.bronze, 2: T.argent, 1: T.or } as const;

/** Le halo d'un neon : un coeur presque blanc, puis sa couleur, de plus en plus large. */
const halo = (c: string, k = 1) =>
  `0 0 ${1.5 * k}px #fff, 0 0 ${5 * k}px ${c}, 0 0 ${12 * k}px ${c}, 0 0 ${26 * k}px ${c}, 0 0 ${46 * k}px ${c}99`;
/** Le coeur d'un tube : sa couleur, tiree vers le blanc. */
const coeur = (c: string) => `color-mix(in srgb, ${c} 38%, white)`;

/** LE HOQUET DU NEON (le meme que couloir-nom.ts) : allume, coupe, presque, faible, allume. */
const HOQUET = { opacity: [0, 1, 0.15, 0.85, 0.35, 1], times: [0, 0.2, 0.4, 0.62, 0.8, 1] };
const DUREE_HOQUET = 0.25;

const chrono = (ms: number | null | undefined) => ms == null ? ''
  : (ms / 1000).toFixed(3).replace('.', SprinterApp.N.getLang() === 'en' ? '.' : ',') + ' s';

/** Un mot en neon, qui s'allume lettre a lettre a partir de `a` secondes (en `duree` secondes pour tout le mot). */
function MotNeon({ texte, couleur, taille, a, duree, doux, poids = 900, espace = 0, className = '' }: {
  texte: string; couleur: string; taille: number; a: number; duree: number; doux: boolean; poids?: number; espace?: number; className?: string;
}) {
  const lettres = [...texte];
  const n = Math.max(1, lettres.filter(l => l !== ' ').length - 1);
  let k = -1;
  return (
    <span className={`inline-flex whitespace-pre ${className}`} aria-label={texte}
      style={{ fontFamily: POLICE, fontWeight: poids, fontSize: taille, lineHeight: 1.05, letterSpacing: espace,
               color: coeur(couleur), textShadow: halo(couleur, taille / 40 + 0.6) }}>
      {lettres.map((l, i) => {
        if (l !== ' ') k++;
        return (
          <motion.span key={i} aria-hidden
            initial={doux ? false : { opacity: 0 }}
            animate={doux ? undefined : { opacity: HOQUET.opacity }}
            transition={{ delay: a + (l === ' ' ? 0 : (duree * k) / n), duration: DUREE_HOQUET, times: HOQUET.times, ease: 'linear' }}>
            {l}
          </motion.span>
        );
      })}
    </span>
  );
}

/** La plus grande taille de fonte qui tienne `texte` dans `large` pixels, sans jamais deformer les lettres. */
function tailleQuiTient(texte: string, large: number, max: number, poids = 900, espace = 0, min = 12): number {
  try {
    const c = document.createElement('canvas').getContext('2d');
    if (!c) return max;
    c.font = `${poids} 100px ${POLICE}`;
    const w = c.measureText(texte).width + espace * 100 / max * Math.max(0, [...texte].length - 1);
    return Math.max(min, Math.min(max, (large / Math.max(1, w)) * 100));
  } catch { return max; }
}

/** Une marche : un tube de lumiere qui se trace, puis s'allume sous son projecteur. */
function Marche({ rang, large, haut, doux }: { rang: 1 | 2 | 3; large: number; haut: number; doux: boolean }) {
  const c = METAL[rang], a = REVELE[rang], r = 7, w = Math.max(10, large - 4), h = haut;
  // le contour, du pied gauche au pied droit en passant par le haut (le bas est le sol : le filet le porte)
  const d = `M 2 ${h + 2} L 2 ${r + 2} Q 2 2 ${r + 2} 2 L ${w + 2 - r} 2 Q ${w + 2} 2 ${w + 2} ${r + 2} L ${w + 2} ${h + 2}`;
  const trace = T.trace + (rang === 2 ? 0 : rang === 1 ? 0.18 : 0.36);
  const id = `marche-${rang}`;
  return (
    <div className="relative" style={{ width: large, height: haut }}>
      <svg width={large} height={haut + 4} className="absolute left-0 top-0 overflow-visible" aria-hidden>
        <defs>
          <filter id={`${id}-lueur`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" /></filter>
          <linearGradient id={`${id}-verre`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={c} stopOpacity="0.30" />
            <stop offset="0.55" stopColor={c} stopOpacity="0.07" />
            <stop offset="1" stopColor={c} stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* la lumiere qui monte dans la marche quand elle est revelee : un degrade, jamais un aplat */}
        <motion.rect x="2" y="2" width={w} height={h} rx={r} fill={`url(#${id}-verre)`}
          initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }}
          transition={{ delay: a, duration: 0.5 }} />
        {/* le tube : sa lueur large, puis son coeur. Il se trace, encore eteint (pale), et s'allume a sa revelation. */}
        <motion.path d={d} fill="none" stroke={c} strokeWidth={6} filter={`url(#${id}-lueur)`} strokeLinecap="round"
          initial={doux ? false : { pathLength: 0, opacity: 0 }}
          animate={doux ? undefined : { pathLength: 1, opacity: [0, 0.25, 0.25, 1, 0.3, 1] }}
          transition={{ pathLength: { delay: trace, duration: 0.8, ease: [0.4, 0, 0.2, 1] },
                        opacity: { delay: trace, duration: a - trace + DUREE_HOQUET, times: [0, 0.1, 0.92, 0.95, 0.97, 1] } }} />
        <motion.path d={d} fill="none" stroke={coeur(c)} strokeWidth={2} strokeLinecap="round"
          initial={doux ? false : { pathLength: 0, opacity: 0 }}
          animate={doux ? undefined : { pathLength: 1, opacity: [0, 0.45, 0.45, 1, 0.4, 1] }}
          transition={{ pathLength: { delay: trace, duration: 0.8, ease: [0.4, 0, 0.2, 1] },
                        opacity: { delay: trace, duration: a - trace + DUREE_HOQUET, times: [0, 0.1, 0.92, 0.95, 0.97, 1] } }} />
      </svg>
      {/* le chiffre, en neon, au coeur de la marche */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center" style={{ height: haut }}>
        <div className="flex items-center">
          <MotNeon texte={String(rang)} couleur={c} taille={Math.min(haut * 0.5, rang === 1 ? 84 : 60)} a={a + 0.05} duree={0} doux={doux} />
        </div>
      </div>
    </div>
  );
}

/** Le faisceau d'un projecteur, qui tombe du haut de l'ecran sur une marche. */
function Faisceau({ de, vers, a, couleur, doux, fort = 1 }: { de: number; vers: number; a: number; couleur: string; doux: boolean; fort?: number }) {
  // `de` et `vers` en fractions de la largeur ; le faisceau est un trapeze de lumiere, flou sur ses bords
  const ang = Math.atan2((vers - de) * 100, 100) * 180 / Math.PI;
  return (
    <motion.div aria-hidden className="absolute top-[-10%] pointer-events-none"
      style={{ left: `${de * 100}%`, width: '34vmin', height: '92%', marginLeft: '-17vmin', transformOrigin: '50% 0%',
               rotate: -ang, mixBlendMode: 'screen', filter: 'blur(6px)',
               background: `linear-gradient(to bottom, ${couleur}00 0%, ${couleur}${fort > 1 ? '55' : '33'} 35%, ${couleur}22 85%, ${couleur}00 100%)`,
               clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)' }}
      initial={doux ? false : { opacity: 0 }}
      animate={doux ? { opacity: 0.8 } : { opacity: [0, 1, 0.75] }}
      transition={{ delay: a, duration: 0.9, times: [0, 0.25, 1] }} />
  );
}

/** La gerbe d'etincelles de l'or : une fois, de la marche du champion, puis quelques braises. */
function Etincelles({ origine, a, doux }: { origine: () => { x: number; y: number } | null; a: number; doux: boolean }) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (doux) return;
    const cv = toile.current;
    if (!cv) return;
    const x = cv.getContext('2d');
    if (!x) return;
    let raf = 0, debut = 0, parts: { x: number; y: number; vx: number; vy: number; vie: number; age: number; c: string; t: number }[] = [];
    const COUL = [OR, OR, '#fff3c4', '#ffffff', '#2a5bff', '#ff2a3a'];
    const taille = () => { const d = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; x.setTransform(d, 0, 0, d, 0, 0); };
    taille();
    const lancer = () => {
      const o = origine(), c = cv.getBoundingClientRect();
      const ox = o ? o.x - c.left : c.width / 2, oy = o ? o.y - c.top : c.height * 0.6;
      for (let i = 0; i < 260; i++) {
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.95, v = 220 + Math.random() * 520;
        parts.push({ x: ox + (Math.random() - 0.5) * 60, y: oy, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, vie: 1.2 + Math.random() * 1.6, age: 0,
                     c: COUL[(Math.random() * COUL.length) | 0], t: 1 + Math.random() * 2 });
      }
    };
    let avant = 0, lance = false;
    const image = (ms: number) => {
      if (!debut) { debut = ms; avant = ms; }
      const dt = Math.min(0.05, (ms - avant) / 1000); avant = ms;
      const e = (ms - debut) / 1000;
      if (!lance && e >= a) { lance = true; lancer(); }
      x.globalCompositeOperation = 'source-over';
      x.clearRect(0, 0, cv.clientWidth, cv.clientHeight);
      x.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        p.age += dt;
        const px = p.x, py = p.y;
        p.vy += 520 * dt; p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.1 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const f = Math.max(0, 1 - p.age / p.vie), sc = f * f;
        if (sc <= 0) continue;
        x.strokeStyle = p.c; x.globalAlpha = sc; x.lineWidth = p.t; x.lineCap = 'round';
        x.beginPath(); x.moveTo(px, py); x.lineTo(p.x, p.y); x.stroke();
      }
      x.globalAlpha = 1;
      parts = parts.filter(p => p.age < p.vie);
      if (!lance || parts.length) raf = requestAnimationFrame(image);
    };
    raf = requestAnimationFrame(image);
    addEventListener('resize', taille);
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', taille); };
  }, [doux, a, origine]);
  return <canvas ref={toile} aria-hidden className="absolute inset-0 w-full h-full pointer-events-none" />;
}

/** La largeur d'un element, suivie. (Une ref par fonction : l'element n'existe qu'une fois la police chargee.) */
function useLargeur(): [(el: HTMLDivElement | null) => void, number] {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [l, setL] = useState(0);
  useLayoutEffect(() => {
    if (!el) return;
    const o = new ResizeObserver(() => setL(el.clientWidth));
    o.observe(el); setL(el.clientWidth);
    return () => o.disconnect();
  }, [el]);
  return [setEl, l];
}

/** Le sacre dessine, sans corps : celui d'avant le podium en 3D, garde quand le WebGL manque ou que les corps tardent. */
function SacreDessine({ e, onFerme }: { e: Edition; onFerme: () => void }) {
  const { N } = SprinterApp;
  const doux = !!useReducedMotion();
  const trois = arrivee(e, 'finale', 1).slice(0, 3);
  const moi = (getSavedName() || '').trim().toLowerCase();
  const paysDe = (cle: string) => e.partants.find(p => p.name_key === cle)?.pays || null;
  const ordre = [trois[1], trois[0], trois[2]].filter(Boolean);
  const [rangee, large] = useLargeur();
  const or = useRef<HTMLDivElement>(null);
  const origineOr = useCallback(() => {
    const o = or.current?.getBoundingClientRect();
    return o ? { x: o.left + o.width / 2, y: o.top } : null;
  }, []);

  // La hauteur de l'ecran regle tout : un telephone couche n'a que 390 px pour la ceremonie entiere.
  const [vh, setVh] = useState(() => innerHeight);
  useEffect(() => { const f = () => setVh(innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const k = Math.max(0.42, Math.min(1, (vh - 300) / 540));
  const MARCHES = { 1: 196 * k, 2: 142 * k, 3: 98 * k } as const;

  // La police doit etre la avant de mesurer quoi que ce soit : sinon le nom serait taille dans une autre fonte.
  const [pret, setPret] = useState(false);
  useEffect(() => {
    let vu = true;
    const fini = () => { if (vu) setPret(true); };
    try { Promise.race([document.fonts.load(`900 40px ${POLICE}`), new Promise(r => setTimeout(r, 1200))]).then(fini, fini); } catch { fini(); }
    return () => { vu = false; };
  }, []);

  // Le son et ce qu'on sent dans la main : un coup par marche, puis l'or.
  useEffect(() => {
    if (!pret) return;
    if (doux) { try { SprinterApp.Audio_.sfx('win'); } catch { /* muet */ } return; }
    const rdv: [number, () => void][] = [
      [T.bronze, () => buzz(12)], [T.argent, () => buzz(16)], [T.silence, () => buzz(8)],
      [T.or, () => { buzz(40); try { SprinterApp.Audio_.sfx('win'); } catch { /* muet */ } }],
    ];
    const t = rdv.map(([s, f]) => setTimeout(f, s * 1000));
    return () => t.forEach(clearTimeout);
  }, [pret, doux]);

  const champion = trois[0];
  const nomChampion = String(e.champion || champion?.nom || '').toUpperCase();
  const tailleChampion = useMemo(() => pret && large ? tailleQuiTient(nomChampion, Math.min(large, 560) * 0.96, 64 * Math.max(0.7, k)) : 40,
    [pret, large, nomChampion, k]);
  const colonne = large ? (large - 16) / 3 : 0;
  const titre = `${N.titreEdition(e)} · ${nomEnLigne(e.epreuve)}`.toUpperCase();

  if (!pret) return <div className="fixed inset-0 z-50 bg-[#020309]" />;

  return (
    <motion.div className="fixed inset-0 z-50 overflow-hidden select-none"
      style={{ background: 'radial-gradient(90% 60% at 50% 78%, #0b1230 0%, #04060f 55%, #020309 100%)' }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: doux ? 0 : 0.4 }}>

      {/* le silence avant l'or : la salle baisse d'un cran, puis l'eclair */}
      {!doux && (
        <motion.div aria-hidden className="absolute inset-0 pointer-events-none bg-black"
          initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.45, 0.45, 0] }}
          transition={{ duration: T.or + 0.1, times: [0, T.silence / (T.or + 0.1), (T.silence + 0.3) / (T.or + 0.1), 0.98, 1] }} />
      )}
      {!doux && (
        <motion.div aria-hidden className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(70% 50% at 50% 62%, #fff8e0, ${OR}55 40%, transparent 75%)`, mixBlendMode: 'screen' }}
          initial={{ opacity: 0 }} animate={{ opacity: [0, 0.95, 0] }}
          transition={{ delay: T.or, duration: 0.7, times: [0, 0.12, 1] }} />
      )}

      {/* les projecteurs : un par marche revelee, deux croises sur l'or */}
      <Faisceau de={0.12} vers={0.84} a={T.bronze} couleur={METAL[3]} doux={doux} />
      <Faisceau de={0.88} vers={0.17} a={T.argent} couleur={METAL[2]} doux={doux} />
      <Faisceau de={0.2} vers={0.5} a={T.or} couleur={OR} doux={doux} fort={2} />
      <Faisceau de={0.8} vers={0.5} a={T.or + 0.08} couleur={OR} doux={doux} fort={2} />

      <Etincelles origine={origineOr} a={T.or + 0.05} doux={doux} />

      <div className="relative h-full w-full flex flex-col items-center justify-center px-5
                      pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
        <div ref={rangee} className="w-full max-w-[560px] flex flex-col items-center">

          {/* le titre de l'edition, en blanc */}
          <MotNeon texte={titre} couleur="#9fb6ff" taille={Math.max(11, 13 * k)} poids={700} espace={2.5}
            a={T.titre} duree={0.35} doux={doux} className="text-center" />

          {/* le champion : son nom s'ecrit en grand, en or, apres les trois marches */}
          <div className="relative mt-[3vh] flex flex-col items-center" style={{ minHeight: tailleChampion * 1.15 + 34 * k }}>
            <div className="relative">
              <MotNeon texte={nomChampion} couleur={OR} taille={tailleChampion} a={T.nom} duree={0.9} doux={doux} />
              {/* le reflet qui le traverse une fois */}
              {!doux && (
                <motion.span aria-hidden className="absolute inset-y-0 w-1/4 pointer-events-none"
                  style={{ background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.75), transparent)', mixBlendMode: 'overlay', filter: 'blur(2px)' }}
                  initial={{ left: '-30%', opacity: 0 }} animate={{ left: '110%', opacity: [0, 1, 1, 0] }}
                  transition={{ delay: T.reflet, duration: 0.8, ease: 'easeInOut' }} />
              )}
            </div>
            <motion.div className="flex items-center gap-2 mt-1"
              initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: T.nom + 1.0, duration: 0.5 }}>
              <Drapeau pays={champion ? paysDe(champion.name_key) : null} className="text-lg" />
              <MotNeon texte={N.getLang() === 'en' ? 'CHAMPION OF FRANCE' : 'CHAMPION DE FRANCE'} couleur={ROUGE} taille={Math.max(12, 15 * k)}
                poids={700} espace={2} a={T.nom + 1.0} duree={0.4} doux={doux} />
            </motion.div>
          </div>

          {/* les noms au-dessus des marches, puis les marches, puis le filet et le reflet au sol */}
          <div className="w-full flex items-end justify-center gap-2 mt-[3vh]">
            {ordre.map(r => {
              const rang = (trois.indexOf(r) + 1) as 1 | 2 | 3;
              const estMoi = r.name_key === moi;
              const t = Math.max(11, Math.min(rang === 1 ? 18 : 15, tailleQuiTient(String(r.nom).toUpperCase(), colonne * 0.94, 18) * k + 2));
              return (
                <div key={r.name_key} className="flex flex-col items-center" style={{ width: colonne }}>
                  <div className="flex flex-col items-center gap-1 pb-2 w-full">
                    <MotNeon texte={String(r.nom).toUpperCase()} couleur={estMoi ? OR : ROUGE} taille={t} a={REVELE[rang] + 0.15} duree={0.45} doux={doux}
                      className="max-w-full justify-center" />
                    <motion.span className="flex items-center gap-1 font-mono tabular-nums"
                      style={{ fontSize: Math.max(10, 12 * k), color: '#dfe7ff', textShadow: halo('#5b7cff', 0.5) }}
                      initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: REVELE[rang] + 0.6, duration: 0.4 }}>
                      <Drapeau pays={paysDe(r.name_key)} className="text-[11px]" />
                      {chrono(r.ms)}
                    </motion.span>
                  </div>
                  <div ref={rang === 1 ? or : undefined}>
                    <Marche rang={rang} large={colonne} haut={MARCHES[rang]} doux={doux} />
                  </div>
                </div>
              );
            })}
          </div>

          {/* le filet tricolore, qui file sous le podium comme sous le nom du couloir */}
          <div className="relative w-full h-[5px] mt-px flex" aria-hidden>
            {(['#2a5bff', '#ffffff', '#ff2a3a'] as const).map((c, i) => (
              <motion.div key={c} className="h-full flex-1 origin-left"
                style={{ background: c, boxShadow: `0 0 8px ${c}, 0 0 18px ${c}aa` }}
                initial={doux ? false : { scaleX: 0, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }}
                transition={{ delay: T.filet + i * 0.12, duration: 0.18, ease: 'linear' }} />
            ))}
          </div>
          {/* le sol brille sous l'or */}
          <motion.div aria-hidden className="w-full h-16 -mt-px pointer-events-none"
            style={{ background: `radial-gradient(45% 100% at 50% 0%, ${OR}33, transparent 75%)` }}
            initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: T.or + 0.2, duration: 0.8 }} />

          <motion.p className="text-center -mt-8" style={{ fontFamily: POLICE, fontSize: 11, color: 'rgba(223,231,255,0.55)', letterSpacing: 1 }}
            initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: T.fin, duration: 0.5 }}>
            {N.t('champ_titre_duree')}
          </motion.p>
          <motion.button onClick={onFerme}
            className="mt-3 px-7 py-2.5 rounded-xl tracking-widest text-sm"
            style={{ fontFamily: POLICE, fontWeight: 900, color: coeur(OR), border: `1.5px solid ${OR}`,
                     boxShadow: `0 0 10px ${OR}88, inset 0 0 12px ${OR}44`, textShadow: halo(OR, 0.4), background: 'rgba(248,205,74,0.06)' }}
            initial={doux ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: T.fin + 0.15, duration: 0.4 }}>
            {N.t('champ_continue')}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ le podium en 3D */

// LES ATHLETES MONTENT SUR LE PODIUM (15/12/2026, canal de test). L'auteur : « Est-ce qu'il y a du motion design sur la
// ceremonie ? Les assets doivent monter sur le podium et lever les bras. » Les trois medailles ont leur corps du jeu
// (game/ceremonie-3d.ts) : le bronze sort du noir derriere le podium, marche jusqu'a sa marche, y monte face au public,
// et leve les bras quand son projecteur s'allume ; puis l'argent ; puis un silence, et l'or. Le reste du sacre — le
// titre, le nom du champion qui s'ecrit en grand, les etincelles — est celui du sacre en lumiere, recale sur eux.

/** Les instants du sacre en 3D (s). Chacun : il sort du noir, il monte, sa lumiere s'allume. */
const T3 = {
  titre: 0.3, trace: 0.55, filet: 1.4, silence: 4.75, nom: 6.95, reflet: 8.4, fin: 9.0,
  passages: {
    3: { entree: 1.2, monte: 2.45, revele: 3.05 },
    2: { entree: 2.4, monte: 3.65, revele: 4.25 },
    1: { entree: 4.55, monte: 5.85, revele: 6.45 },
  },
} as const satisfies Horaire & Record<string, unknown>;
const OR3 = T3.passages[1].revele;
/** Au-dela, les corps ne sont pas venus : le sacre se joue dessine. */
const ATTENTE_MAX = 9000;
const FOND = 'radial-gradient(90% 60% at 50% 78%, #0b1230 0%, #04060f 55%, #020309 100%)';

/** Le corps de chaque medaille, comme la course l'a montre : le joueur avec son avatar, les autres par leur nom. */
function lookDe(e: Edition, r: { name_key: string; nom: string }, moi: string): any {
  const C = SprinterCore as any;
  if (r.name_key === moi && C.PLAYER_LOOK) { try { avatarPose(); } catch { /* le look par defaut */ } return C.PLAYER_LOOK; }
  const pool = (SprinterApp as any).LEVELS?.[niveauDuLieu(e.lieu)]?.pool || 'divers';
  return C.lookFor(r.nom || r.name_key, pool);
}

/** Le panneau annonce le sacre : les corps et les clips commencent a venir pendant ce qui le precede. Une fois par edition. */
const prechargees = new Set<string>();
export function prechargerLeSacre(e: Edition) {
  if (prechargees.has(e.id)) return;
  const trois = arrivee(e, 'finale', 1).slice(0, 3);
  if (trois.length < 3) return;
  prechargees.add(e.id);
  const moi = (getSavedName() || '').trim().toLowerCase();
  import('@/game/ceremonie-3d').then((M) => M.prechargerPodium3D(trois.map((r) => lookDe(e, r, moi)))).catch(() => { /* le sacre attendra */ });
}

const Cloture = EST_TEST ? React.lazy(() => import('./ClotureChampionnat')) : null;
type PropsPodium = { e: Edition; onFerme: () => void };

export function CeremonieNeon(props: PropsPodium) {
  if (Cloture && props.e.etat === 'terminee' && (props.e.id === '8FSNUVQP' ||
      (props.e.expressJoueur && props.e.echelon === 'national' && props.e.zone === 'FR' && props.e.epreuve === '60'))) {
    return <PodiumPuisCloture {...props} />;
  }
  return <PodiumNeon {...props} />;
}

function PodiumPuisCloture({ e, onFerme }: PropsPodium) {
  const [suite, ouvrir] = useState(false);
  const continuer = useCallback(() => ouvrir(true), []);
  if (!suite || !Cloture) return <PodiumNeon e={e} onFerme={continuer} enchaine />;
  return <React.Suspense fallback={<div className="fixed inset-0 z-50 bg-black" />}>
    <Cloture onFerme={onFerme} />
  </React.Suspense>;
}

function PodiumNeon({ e, onFerme, enchaine }: PropsPodium & { enchaine?: boolean }) {
  const doux = !!useReducedMotion();
  const trois = arrivee(e, 'finale', 1).slice(0, 3);
  const [mode, setMode] = useState<'attente' | '3d' | '2d'>(() => (trois.length === 3 ? 'attente' : '2d'));
  const podium = useRef<Podium3D | null>(null);

  useEffect(() => {
    if (mode !== 'attente') return;
    let fini = false, minuteur = 0;
    const debut = performance.now();
    const moi = (getSavedName() || '').trim().toLowerCase();
    const repli = () => { if (fini) return; podium.current?.detruire(); podium.current = null; setMode('2d'); };
    // la fonte d'abord : les chiffres des marches sont dessines avec elle
    const fonte = Promise.race([document.fonts.load(`900 40px ${POLICE}`), new Promise((r) => setTimeout(r, 1200))]).catch(() => null);
    Promise.all([fonte, import('@/game/ceremonie-3d')]).then(([, M]) => {
      if (fini) return;
      const medailles = trois.map((r, i) => ({ rang: (i + 1) as Rang, look: lookDe(e, r, moi) }));
      const p = M.creerPodium3D(medailles, T3, doux);
      if (!p) { repli(); return; }
      podium.current = p;
      const essai = () => {
        if (fini) return;
        let ok = false;
        try { ok = p.pret(); } catch { repli(); return; }
        if (ok) { setMode('3d'); return; }
        if (performance.now() - debut > ATTENTE_MAX) { repli(); return; }
        minuteur = window.setTimeout(essai, 100);
      };
      essai();
    }).catch(repli);
    return () => { fini = true; clearTimeout(minuteur); };
  }, []);   // (une fois : le sacre ne recommence pas)
  useEffect(() => () => { podium.current?.detruire(); podium.current = null; }, []);

  useEffect(() => {
    if (!EST_TEST || !enchaine || mode === 'attente') return;
    const fin = window.setTimeout(onFerme, ((mode === '3d' ? T3.fin : T.fin) + 6) * 1000);
    return () => clearTimeout(fin);
  }, [enchaine, mode, onFerme]);

  if (mode === '2d') return <SacreDessine e={e} onFerme={onFerme} />;
  if (mode === 'attente' || !podium.current) return <div className="fixed inset-0 z-50" style={{ background: FOND }} />;
  return <Sacre3D e={e} onFerme={onFerme} podium={podium.current} doux={doux} />;
}

function Sacre3D({ e, onFerme, podium, doux }: { e: Edition; onFerme: () => void; podium: Podium3D; doux: boolean }) {
  const { N } = SprinterApp;
  const trois = arrivee(e, 'finale', 1).slice(0, 3);
  const moi = (getSavedName() || '').trim().toLowerCase();
  const paysDe = (cle: string) => e.partants.find(p => p.name_key === cle)?.pays || null;
  const racine = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const [rep, setRep] = useState<Reperes | null>(null);
  const repRef = useRef<Reperes | null>(null);
  const [dim, setDim] = useState(() => ({ l: innerWidth, h: innerHeight }));
  const k = Math.max(0.42, Math.min(1, (dim.h - 300) / 540));

  // la toile du podium, sous tout le reste, cadree sur la zone que la mise en page lui laisse
  useLayoutEffect(() => {
    const el = racine.current, z = zone.current;
    if (!el || !z) return;
    el.prepend(podium.toile);
    const maj = () => {
      const r = el.getBoundingClientRect(), q = z.getBoundingClientRect();
      podium.cadrer(r.width, r.height, q.left - r.left, q.top - r.top, q.width, q.height);
      const rp = podium.reperes();
      repRef.current = rp; setRep(rp);
      setDim({ l: r.width, h: r.height });
    };
    const o = new ResizeObserver(maj);
    o.observe(el); o.observe(z);
    maj();
    podium.demarrer();
    return () => o.disconnect();
  }, [podium]);

  // le son et ce qu'on sent dans la main : un coup a chaque marche, le silence, puis l'or
  useEffect(() => {
    if (doux) { try { SprinterApp.Audio_.sfx('win'); } catch { /* muet */ } return; }
    const P = T3.passages;
    const rdv: [number, () => void][] = [
      [P[3].revele, () => buzz(12)], [P[2].revele, () => buzz(16)], [T3.silence, () => buzz(8)],
      [P[1].revele, () => { buzz(40); try { SprinterApp.Audio_.sfx('win'); } catch { /* muet */ } }],
    ];
    const t = rdv.map(([s, f]) => setTimeout(f, s * 1000));
    return () => t.forEach(clearTimeout);
  }, [doux]);

  const origineOr = useCallback(() => repRef.current ? repRef.current[1].sommet : null, []);
  const champion = trois[0];
  const nomChampion = String(e.champion || champion?.nom || '').toUpperCase();
  const couche = dim.l > dim.h * 1.15;
  const tailleChampion = useMemo(() => tailleQuiTient(nomChampion, Math.min((dim.l - 40) / (couche ? 2 : 1), 560) * 0.96, 64 * Math.max(0.7, k)),
    [nomChampion, dim.l, k, couche]);
  const titre = `${N.titreEdition(e)} · ${nomEnLigne(e.epreuve)}`.toUpperCase();

  const pied = (
    <>
      <motion.p className="text-center" style={{ fontFamily: POLICE, fontSize: 11, color: 'rgba(223,231,255,0.55)', letterSpacing: 1 }}
        initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: T3.fin, duration: 0.5 }}>
        {N.t('champ_titre_duree')}
      </motion.p>
      <motion.button onClick={onFerme}
        className="mt-3 px-7 py-2.5 rounded-xl tracking-widest text-sm"
        style={{ fontFamily: POLICE, fontWeight: 900, color: coeur(OR), border: `1.5px solid ${OR}`,
                 boxShadow: `0 0 10px ${OR}88, inset 0 0 12px ${OR}44`, textShadow: halo(OR, 0.4), background: 'rgba(248,205,74,0.06)' }}
        initial={doux ? false : { opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: T3.fin + 0.15, duration: 0.4 }}>
        {N.t('champ_continue')}
      </motion.button>
    </>
  );

  return (
    <motion.div ref={racine} className="fixed inset-0 z-50 overflow-hidden select-none" style={{ background: FOND }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: doux ? 0 : 0.4 }}>

      {/* le silence avant l'or : la salle baisse d'un cran, puis l'eclair */}
      {!doux && (
        <motion.div aria-hidden className="absolute inset-0 pointer-events-none bg-black"
          initial={{ opacity: 0 }} animate={{ opacity: [0, 0, 0.35, 0.35, 0] }}
          transition={{ duration: OR3 + 0.1, times: [0, T3.silence / (OR3 + 0.1), (T3.silence + 0.3) / (OR3 + 0.1), 0.98, 1] }} />
      )}
      {!doux && (
        <motion.div aria-hidden className="absolute inset-0 pointer-events-none"
          style={{ background: `radial-gradient(70% 45% at 50% 58%, #fff8e0, ${OR}55 40%, transparent 75%)`, mixBlendMode: 'screen' }}
          initial={{ opacity: 0 }} animate={{ opacity: [0, 0.85, 0] }}
          transition={{ delay: OR3, duration: 0.7, times: [0, 0.12, 1] }} />
      )}
      <Etincelles origine={origineOr} a={OR3 + 0.05} doux={doux} />

      {/* (debout : tout en colonne ; couche, le titre et le nom du champion a gauche, le podium a droite sur toute la
          hauteur — en colonne, il ne lui restait que 140 px et les noms ne tenaient plus sous les marches) */}
      <div className={`relative h-full w-full flex ${couche ? 'flex-row gap-4' : 'flex-col'} items-center px-5
                      pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]`}>
        <div className={couche ? 'flex-1 min-w-0 h-full flex flex-col items-center justify-center' : 'contents'}>
          {/* le titre de l'edition */}
          <MotNeon texte={titre} couleur="#9fb6ff" taille={Math.max(11, 13 * k)} poids={700} espace={2.5}
            a={T3.titre} duree={0.35} doux={doux} className="text-center mt-[2vh]" />

          {/* le champion : son nom s'ecrit en grand, en or, une fois l'or sur sa marche */}
          <div className="relative mt-[2.5vh] flex flex-col items-center" style={{ minHeight: tailleChampion * 1.15 + 34 * k }}>
            <div className="relative">
              <MotNeon texte={nomChampion} couleur={OR} taille={tailleChampion} a={T3.nom} duree={0.9} doux={doux} />
              {!doux && (
                <motion.span aria-hidden className="absolute inset-y-0 w-1/4 pointer-events-none"
                  style={{ background: 'linear-gradient(100deg, transparent, rgba(255,255,255,0.75), transparent)', mixBlendMode: 'overlay', filter: 'blur(2px)' }}
                  initial={{ left: '-30%', opacity: 0 }} animate={{ left: '110%', opacity: [0, 1, 1, 0] }}
                  transition={{ delay: T3.reflet, duration: 0.8, ease: 'easeInOut' }} />
              )}
            </div>
            <motion.div className="flex items-center gap-2 mt-1"
              initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: T3.nom + 1.0, duration: 0.5 }}>
              <Drapeau pays={champion ? paysDe(champion.name_key) : null} className="text-lg" />
              <MotNeon texte={N.getLang() === 'en' ? 'CHAMPION OF FRANCE' : 'CHAMPION DE FRANCE'} couleur={ROUGE} taille={Math.max(12, 15 * k)}
                poids={700} espace={2} a={T3.nom + 1.0} duree={0.4} doux={doux} />
            </motion.div>
          </div>

          {couche && pied}
        </div>
        <div className={couche ? 'flex-1 min-w-0 h-full flex flex-col' : 'contents'}>
          {/* la zone du podium : la toile 3D y cadre les marches et l'or bras leves */}
          <div ref={zone} className="w-full flex-1" style={{ minHeight: 90 + 90 * k }} />
          {/* la place des noms, sous les marches */}
          <div className="w-full shrink-0" style={{ height: 50 + 44 * k }} />
        </div>
        {!couche && pied}
      </div>

      {/* les noms et les chronos, au pied de chaque marche, qui s'allument quand la marche s'allume. Le prenom, puis le
          nom : sur une ligne, trois noms ne tenaient pas sous trois marches serrees et se mordaient. */}
      {rep && trois.map((r, i) => {
        const rang = (i + 1) as Rang, R = rep[rang], a = T3.passages[rang].revele;
        const estMoi = r.name_key === moi;
        const large = Math.max(40, rep[1].pied.x - rep[2].pied.x - 6);
        const mots = String(r.nom).toUpperCase().trim().split(/\s+/);
        const lignes = mots.length > 1 ? [mots[0], mots.slice(1).join(' ')] : mots;
        const max = (rang === 1 ? 19 : 16) * Math.max(0.8, k);
        // (0,84 et non 0,94 : lettre a lettre, MotNeon perd le crenage de la fonte et s'ecrit un peu plus large que mesure)
        const t = Math.min(...lignes.map(l => tailleQuiTient(l, large * 0.84, max, 900, 0, 8)));
        return (
          <div key={r.name_key} className="absolute flex flex-col items-center pointer-events-none"
            style={{ left: R.pied.x - large / 2, top: R.pied.y + 9, width: large }}>
            {lignes.map((l, j) => (
              <MotNeon key={j} texte={l} couleur={estMoi ? OR : ROUGE} taille={t} a={a + 0.15 + j * 0.2} duree={0.3} doux={doux}
                className="max-w-full justify-center" />
            ))}
            {/* (sous des marches etroites — un telephone couche — le chrono rapetisse et le drapeau s'efface) */}
            <motion.span className="flex items-center gap-1 font-mono tabular-nums mt-1 whitespace-nowrap"
              style={{ fontSize: Math.max(8, Math.min(12 * Math.max(k, 0.85), large / 7.4)), color: '#dfe7ff', textShadow: halo('#5b7cff', 0.5) }}
              initial={doux ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: a + 0.6, duration: 0.4 }}>
              {large >= 90 && <Drapeau pays={paysDe(r.name_key)} className="text-[11px]" />}
              {chrono(r.ms)}
            </motion.span>
          </div>
        );
      })}
    </motion.div>
  );
}
