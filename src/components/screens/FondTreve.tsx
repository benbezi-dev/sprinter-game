import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useAnimationsReduites } from '@/lib/mouvement';
import { CLANS, type Ligne } from '@/game/noel-clans';

const L = (l: Ligne, fr: boolean) => (fr ? l[0] : l[1]);

/* ---------------------------------------------------------------------------
   LA TREVE DES QUATRE CLANS — LE DECOR VIVANT (test, 10/12).

   Repris du decor du 9/12 (bleu nuit Sprinter, neige et braises, image en
   travelling, titre jaune a reflet, ouverture plein ecran une fois par jour),
   avec une regle de l'auteur : les QUATRE clans sont a egalite, pas seulement
   deux. L'image met en scene un champion par clan, dans le style 3D de Zuka et
   Kyro (ElevenLabs, 10/12, assets-sources/mascotte/quatre-clans-2026-12-10) :
     Pere Noel sprinter (dossard 1) -> Braises · Zuka (2) -> Etoiles
     Kyro (3) -> Givres · l'athlete aux tresses vertes (4) -> Sapins
   Mouvement reduit : l'image et les couleurs restent, rien ne bouge.
--------------------------------------------------------------------------- */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const OR = '#ffd426';
const IMAGE = `${BASE}/noel/treve/quatre-clans.webp`;

/** Les quatre de l'image, de gauche a droite : nom, clan, et ou est le visage (en % de l'image 768×1376).
 *  Un champion par clan, d'apres leurs tenues (l'auteur, 10/12 : « laisse le Pere Noel chez les rouges et Zuka
 *  chez les jaunes, plus simple ») : Zuka les Etoiles, Kyro les Givres, le Pere Noel les Braises, Lyra les Sapins. */
const CHAMPIONS: readonly { nom: readonly [string, string]; x: number; y: number; clan?: number; titre?: readonly [string, string]; sous?: readonly [string, string]; couleur?: string }[] = [
  { clan: 2, nom: ['ZUKA', 'ZUKA'], x: 16.7, y: 43.5 },
  { clan: 3, nom: ['KYRO', 'KYRO'], x: 39.3, y: 41 },
  { clan: 0, nom: ['PÈRE NOËL', 'SANTA'], x: 62.9, y: 38 },
  { clan: 1, nom: ['LYRA', 'LYRA'], x: 85.7, y: 43 },
];
const teinte = (h: (typeof CHAMPIONS)[number]) => (h.clan != null ? CLANS[h.clan].couleur : h.couleur ?? OR);
/** Le badge (court, il tient sous un personnage) et la petite ligne dessous : le nom du clan dans la serie, ou le role. */
const etiquette = (h: (typeof CHAMPIONS)[number], fr: boolean): [string, string] =>
  h.clan != null
    ? [L(CLANS[h.clan].nom, fr).replace(/^(Les|The) /, '').toUpperCase(), `${fr ? 'dit' : 'aka'} ${CLANS[h.clan].serie}`]
    : [h.titre![fr ? 0 : 1], h.sous![fr ? 0 : 1]];

const CITATION = { fr: '« Chaque hiver, quatre clans courent pour le Feu. »', en: '"Every winter, four clans race for the Fire."' };
const CITATION_COURTE = { fr: 'Quatre clans courent pour le Feu', en: 'Four clans race for the Fire' };

/** La toile : flocons qui tombent, braises qui montent. Une seule boucle, en pause quand l'onglet est cache. */
function NeigeEtBraises() {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = toile.current;
    const ctx = cv?.getContext('2d');
    if (!cv || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = 0, H = 0;
    const mesurer = () => {
      W = cv.clientWidth || window.innerWidth; H = cv.clientHeight || window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    mesurer();
    // La toile est montee pendant l'animation d'entree de l'ecran, quand elle n'a pas encore sa taille : mesuree
    // a ce moment-la, son image (69 points de haut pour 812 a l'ecran) etait etiree en hauteur et chaque flocon
    // devenait une longue bande de lumiere (l'auteur, 10/12). On la remesure des que sa taille change.
    const suivi = new ResizeObserver(() => {
      if (cv.clientWidth === W && cv.clientHeight === H) return;
      const avantH = H;
      mesurer();
      // nes dans la petite toile, les flocons seraient tous en haut : on les repartit sur la nouvelle hauteur
      if (H > avantH * 1.5) for (const p of ps) { p.x = Math.random() * W; p.y = Math.random() * H; }
    });
    suivi.observe(cv);
    window.addEventListener('resize', mesurer);
    type P = { x: number; y: number; v: number; r: number; o: number; ph: number; braise: boolean };
    const nouveau = (braise: boolean, partout: boolean): P => ({
      x: Math.random() * W,
      y: partout ? Math.random() * H : braise ? H + 10 : -10,
      v: braise ? 28 + Math.random() * 46 : 18 + Math.random() * 38,
      r: braise ? 0.9 + Math.random() * 1.4 : 0.7 + Math.random() * 1.8,
      o: braise ? 0.3 + Math.random() * 0.4 : 0.22 + Math.random() * 0.38, ph: Math.random() * Math.PI * 2, braise,
    });
    const ps: P[] = [
      ...Array.from({ length: 55 }, () => nouveau(false, true)),
      ...Array.from({ length: 22 }, () => nouveau(true, true)),
    ];
    let id = 0, avant = performance.now();
    const pas = (now: number) => {
      const dt = Math.min(0.05, (now - avant) / 1000); avant = now;
      ctx.clearRect(0, 0, W, H);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i];
        p.ph += dt * (p.braise ? 2.2 : 1.1);
        p.x += Math.sin(p.ph) * (p.braise ? 14 : 10) * dt;
        p.y += (p.braise ? -p.v : p.v) * dt;
        if (p.braise ? p.y < -10 : p.y > H + 10) { ps[i] = nouveau(p.braise, false); continue; }
        if (p.braise) {
          const vie = Math.max(0, Math.min(1, p.y / H));
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255,${120 + Math.round(80 * (1 - vie))},40,${p.o * (0.25 + vie)})`;
        } else {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(235,246,255,${p.o})`;
        }
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
      id = requestAnimationFrame(pas);
    };
    const visible = () => {
      cancelAnimationFrame(id);
      if (!document.hidden) { avant = performance.now(); id = requestAnimationFrame(pas); }
    };
    visible();
    document.addEventListener('visibilitychange', visible);
    return () => { cancelAnimationFrame(id); suivi.disconnect(); window.removeEventListener('resize', mesurer); document.removeEventListener('visibilitychange', visible); };
  }, []);
  return <canvas ref={toile} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />;
}

function Lueur({ couleur, x, y, taille, duree, reduit }: { couleur: string; x: string; y: string; taille: string; duree: number; reduit: boolean }) {
  return (
    <motion.span className="absolute rounded-full pointer-events-none" aria-hidden
      style={{ left: x, top: y, width: taille, height: taille, marginLeft: `calc(${taille} / -2)`, marginTop: `calc(${taille} / -2)`,
        background: `radial-gradient(circle, ${couleur}55 0%, ${couleur}1c 38%, transparent 70%)` }}
      animate={reduit ? {} : { x: ['-8%', '10%', '-8%'], y: ['-6%', '8%', '-6%'], scale: [1, 1.15, 1] }}
      transition={reduit ? {} : { duration: duree, repeat: Infinity, ease: 'easeInOut' }} />
  );
}

/** Le fond fixe : bleu nuit Sprinter, une lueur par clan aux quatre coins, neige et braises. */
export function FondTreve() {
  const reduit = useAnimationsReduites();
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #0c1530 0%, #111c3a 45%, #0d1430 100%)' }} />
      <Lueur couleur={CLANS[0].couleur} x="4%" y="72%" taille="80vmax" duree={14} reduit={reduit} />
      <Lueur couleur={CLANS[3].couleur} x="98%" y="24%" taille="75vmax" duree={17} reduit={reduit} />
      <Lueur couleur={CLANS[1].couleur} x="96%" y="86%" taille="60vmax" duree={19} reduit={reduit} />
      <Lueur couleur={CLANS[2].couleur} x="6%" y="18%" taille="60vmax" duree={16} reduit={reduit} />
      {!reduit && <NeigeEtBraises />}
    </div>
  );
}

/** L'image des quatre champions en haut de l'ecran : elle defile avec le contenu, en lent travelling. */
export function ImageTreve() {
  const reduit = useAnimationsReduites();
  const op = 0.42;
  const masque = 'linear-gradient(180deg, #000 0%, #000 38%, transparent 78%)';
  return (
    <div className="absolute inset-x-0 top-0 h-[680px] overflow-hidden pointer-events-none -z-10" aria-hidden>
      <motion.img src={IMAGE} alt="" draggable={false}
        className="absolute left-0 top-0 w-full h-[680px] object-cover object-[50%_32%]"
        style={{ WebkitMaskImage: masque, maskImage: masque, opacity: op }}
        initial={reduit ? false : { scale: 1.18, opacity: 0 }}
        animate={reduit ? { opacity: op } : { scale: [1.06, 1.16, 1.06], x: ['-2%', '2%', '-2%'], opacity: op }}
        transition={reduit ? {} : { scale: { duration: 26, repeat: Infinity, ease: 'easeInOut' }, x: { duration: 26, repeat: Infinity, ease: 'easeInOut' }, opacity: { duration: 1.2 } }} />
      <div className="absolute inset-x-0 top-0 h-56" style={{ background: 'linear-gradient(180deg, rgba(12,21,48,0.9), transparent)' }} />
    </div>
  );
}

/** Le titre : le jaune plein de Sprinter, balaye d'un seul reflet, et les quatre couleurs de clan dessous. */
export function TitreTreve({ fr, sousTitre }: { fr: boolean; sousTitre: string }) {
  const reduit = useAnimationsReduites();
  const reflet = `linear-gradient(100deg, ${OR} 0%, ${OR} 42%, #fff7cf 50%, ${OR} 58%, ${OR} 100%)`;
  return (
    <div className="flex flex-col min-w-0">
      <motion.span className="text-[10px] font-black tracking-[0.3em] text-white/80"
        initial={reduit ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
        {fr ? 'ÉVÉNEMENT DE NOËL' : 'CHRISTMAS EVENT'}
      </motion.span>
      <motion.h2 className="font-display font-black italic text-[1.9rem] md:text-5xl leading-[0.92] tracking-tight"
        style={{ backgroundImage: reflet, backgroundSize: '300% 100%', backgroundPosition: '100% 50%', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent',
          filter: 'drop-shadow(0 3px 0 rgba(0,0,0,0.55))' }}
        initial={reduit ? false : { opacity: 0, scale: 1.3, x: -16 }}
        animate={reduit ? { opacity: 1 } : { opacity: 1, scale: 1, x: 0, backgroundPosition: ['100% 50%', '0% 50%', '0% 50%'] }}
        transition={reduit ? {} : { opacity: { duration: 0.35 }, scale: { type: 'spring', stiffness: 320, damping: 18 }, x: { type: 'spring', stiffness: 320, damping: 18 }, backgroundPosition: { duration: 4.5, times: [0, 0.35, 1], repeat: Infinity, ease: 'easeInOut' } }}>
        {fr ? <>LA TRÊVE DES<br />QUATRE CLANS</> : <>THE TRUCE OF<br />THE FOUR CLANS</>}
      </motion.h2>
      <div className="flex items-center gap-1.5 mt-2">
        {CLANS.map((c, i) => (
          <motion.span key={c.cle} className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: c.couleur, boxShadow: `0 0 8px ${c.couleur}` }}
            initial={reduit ? false : { opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.35 + i * 0.09, type: 'spring', stiffness: 420, damping: 16 }} />
        ))}
        <span className="text-[10px] text-white/75 font-semibold ml-1 leading-tight">{sousTitre}</span>
      </div>
    </div>
  );
}

/** L'ouverture en grand : les quatre champions, chacun nomme sous son clan. Passable d'un appui, part seule apres 4 s. */
function GrandeOuverture({ fr, onFin }: { fr: boolean; onFin: () => void }) {
  useEffect(() => { const id = setTimeout(onFin, 4000); return () => clearTimeout(id); }, [onFin]);
  return (
    <motion.div className="fixed inset-0 z-[70] bg-[#0c1530] overflow-hidden" onClick={onFin} role="button" aria-label={fr ? 'Passer' : 'Skip'}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      {/* l'image garde ses proportions : les quatre restent dans le cadre sur tout ecran */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="relative" style={{ aspectRatio: '768 / 1376', width: 'min(100vw, calc(100dvh * 768 / 1376))' }}>
          <motion.img src={IMAGE} alt="" draggable={false} className="absolute inset-0 w-full h-full object-cover"
            initial={{ scale: 1.22 }} animate={{ scale: 1.02 }} transition={{ duration: 4, ease: 'easeOut' }} />
          <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #0c1530 0%, rgba(12,21,48,0.35) 12%, transparent 24%, transparent 62%, rgba(12,21,48,0.85) 88%, #0c1530 100%)' }} />
          {CHAMPIONS.map((h, i) => {
            const c = teinte(h);
            return (
              <motion.div key={h.nom[0]} className="absolute -translate-x-1/2 flex flex-col items-center text-center" style={{ left: `${h.x}%`, top: '73%' }}
                initial={{ opacity: 0, y: 24, scale: 0.6 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: 0.5 + i * 0.22, type: 'spring', stiffness: 360, damping: 16 }}>
                <span className="font-display font-black italic text-[12px] sm:text-[15px] leading-none text-white whitespace-nowrap" style={{ textShadow: '0 2px 0 rgba(0,0,0,0.6)' }}>{h.nom[fr ? 0 : 1]}</span>
                <span className="mt-1 px-1.5 py-0.5 rounded-md text-[7px] sm:text-[8px] font-black tracking-[0.14em] text-black whitespace-nowrap" style={{ background: c, boxShadow: `0 0 12px ${c}aa` }}>
                  {etiquette(h, fr)[0]}
                </span>
                <span className="mt-0.5 text-[7px] sm:text-[9px] font-bold italic text-white/85 whitespace-nowrap" style={{ textShadow: '0 1px 0 rgba(0,0,0,0.7)' }}>{etiquette(h, fr)[1]}</span>
              </motion.div>
            );
          })}
        </div>
      </div>
      <motion.div className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+3.5rem)] text-center font-display font-black italic text-3xl leading-[0.95]"
        style={{ color: OR, textShadow: '0 3px 0 rgba(0,0,0,0.6)' }}
        initial={{ opacity: 0, scale: 1.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.15, type: 'spring', stiffness: 300, damping: 16 }}>
        {fr ? <>LA TRÊVE DES<br />QUATRE CLANS</> : <>THE TRUCE OF<br />THE FOUR CLANS</>}
      </motion.div>
      <motion.p className="absolute inset-x-6 bottom-6 text-center text-sm font-semibold italic text-white"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
        {CITATION[fr ? 'fr' : 'en']}
        <span className="block not-italic text-[10px] tracking-[0.2em] text-white/60 mt-2">{fr ? 'TOUCHE POUR PASSER' : 'TAP TO SKIP'}</span>
      </motion.p>
    </motion.div>
  );
}

/** Les quatre champions : en grand une fois par jour, puis un bandeau fin a quatre visages qui la rejoue. */
export function BandeauTreve({ fr, pause = false, auto = true }: { fr: boolean; pause?: boolean; auto?: boolean }) {
  const reduit = useAnimationsReduites();
  const cle = `sprinter_treve_ouverture_${new Date().toISOString().slice(0, 10)}`;
  const [grand, setGrand] = useState(() => {
    if (reduit || !auto) return false;
    try { return !localStorage.getItem(cle); } catch { return false; }
  });
  // `pause` : un episode du drama passe d'abord (NoelEquipes, l'ordre des ouvertures) ; la journee n'est
  // comptee comme vue qu'une fois l'ouverture vraiment montree.
  const montre = grand && !pause;
  useEffect(() => { if (montre) { try { localStorage.setItem(cle, '1'); } catch { /* */ } } }, [montre, cle]);
  const fin = useCallback(() => setGrand(false), []);
  return (
    <>
      <AnimatePresence>{montre && <GrandeOuverture key="ouverture" fr={fr} onFin={fin} />}</AnimatePresence>
      <motion.button type="button" onClick={() => setGrand(true)}
        className="w-full rounded-2xl border border-white/10 px-2.5 py-2 flex items-center gap-2 text-left"
        style={{ background: `linear-gradient(90deg, ${teinte(CHAMPIONS[0])}30, ${teinte(CHAMPIONS[1])}26 30%, ${teinte(CHAMPIONS[2])}26 70%, ${teinte(CHAMPIONS[3])}30), rgba(12,21,48,0.85)` }}
        initial={reduit ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
        <span className="flex -space-x-2 shrink-0">
          {CHAMPIONS.map((h, i) => {
            const c = teinte(h);
            return (
              <motion.span key={h.nom[0]} className="w-9 h-9 rounded-full overflow-hidden border-2 bg-[#0c1530]" style={{ borderColor: c, boxShadow: `0 0 10px ${c}88`, zIndex: 4 - i }}
                animate={reduit ? {} : { y: [0, -2, 0] }} transition={reduit ? {} : { duration: 2.4, repeat: Infinity, delay: i * 0.3, ease: 'easeInOut' }}>
                {/* le visage, recadre dans l'image des quatre */}
                <span className="block w-full h-full" style={{ backgroundImage: `url(${IMAGE})`, backgroundSize: '520% auto', backgroundPosition: `${(h.x - 10) / 0.8}% ${h.y - 4}%` }} />
              </motion.span>
            );
          })}
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display font-black italic text-sm leading-none" style={{ color: OR }}>
            {fr ? 'QUATRE CLANS, UN SEUL FEU' : 'FOUR CLANS, ONE FIRE'}
          </span>
          <span className="block text-[10px] text-white/75 italic truncate mt-0.5">{CITATION_COURTE[fr ? 'fr' : 'en']}</span>
        </span>
      </motion.button>
    </>
  );
}
