import React, { useEffect } from 'react';
import { motion } from 'motion/react';

/**
 * L'HABILLAGE DE LA VIDEO SPRINTER (l'auteur, 10/12/2026) : « une intro qui fasse flash info
 * special Sprinter, avec des effets sprinters, le logo qui s'ouvre en deux pour faire apparaitre la
 * video ; la video qui entre plus doucement ; a la fin, une coupure de tele ou une fin de
 * transmission, et un effet qui te dise : allez, go, on va jouer ».
 *
 *  - FlashSpecial : traînées de vitesse, bandeau « FLASH SPÉCIAL », le logo SPRINTER, puis le logo
 *    qui se fend en deux (moitie haute vers le haut, moitie basse vers le bas) sur une fente de
 *    lumiere : `onOuverture` part a ce moment-la, la video apparait dans la fente.
 *  - EteindreTele : l'image s'ecrase en une ligne blanche, puis en un point, puis le noir.
 *  - AToiDeCourir : « FIN DE TRANSMISSION », puis « À TOI DE COURIR ! » et le bouton qui ramene au jeu.
 */

export const OR = '#ffd23a';
const ORANGE = '#ff7a1a';
const ROUGE = '#e02424';

/** Moins de mouvement demande par le telephone : on va droit a la video. */
export const peuDeMouvement = () =>
  typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Duree de l'ouverture avant que le logo ne se fende (ms), puis duree de la fente. */
export const OUVERTURE_MS = 1700;
const FENTE_MS = 750;

function Trainees({ nombre = 9, duree = 0.55 }: { nombre?: number; duree?: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {Array.from({ length: nombre }, (_, i) => {
        const haut = 8 + ((i * 37) % 84);
        const epais = 2 + ((i * 7) % 5);
        const couleur = i % 3 === 0 ? OR : i % 3 === 1 ? ORANGE : '#ffffff';
        return (
          <motion.div key={i} className="absolute left-0 rounded-full"
            style={{ top: `${haut}%`, height: epais, width: '70%', background: `linear-gradient(90deg, transparent, ${couleur})`, boxShadow: `0 0 12px ${couleur}` }}
            initial={{ x: '-110%', opacity: 0 }}
            animate={{ x: '160%', opacity: [0, 1, 1, 0] }}
            transition={{ duration: duree, delay: 0.05 + (i % 5) * 0.09 + Math.floor(i / 5) * 0.5, ease: 'easeIn' }} />
        );
      })}
    </div>
  );
}

function Logo() {
  return (
    <span className="font-display font-black tracking-tight text-primary text-6xl sm:text-7xl"
      style={{ textShadow: `0 0 28px ${ORANGE}aa, 0 4px 0 rgba(0,0,0,0.6)` }}>
      SPRINTER
    </span>
  );
}

export function FlashSpecial({ fr, onOuverture, onFin }: { fr: boolean; onOuverture: () => void; onFin: () => void }) {
  useEffect(() => {
    const a = setTimeout(onOuverture, OUVERTURE_MS);
    const b = setTimeout(onFin, OUVERTURE_MS + FENTE_MS);
    return () => { clearTimeout(a); clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ouvre = { delay: OUVERTURE_MS / 1000, duration: FENTE_MS / 1000, ease: [0.7, 0, 0.3, 1] as const };
  // le logo, en deux moities exactement superposees : chacune ne montre que sa moitie
  const moitie = (haut: boolean) => (
    <motion.div className="absolute inset-0 flex items-center justify-center"
      style={{ clipPath: haut ? 'inset(0 0 50% 0)' : 'inset(50% 0 0 0)', background: '#05070b' }}
      initial={{ y: 0, x: 0 }}
      animate={{ y: haut ? '-52%' : '52%', x: haut ? -14 : 14 }}
      transition={ouvre}>
      <motion.div initial={{ scale: 1.35, opacity: 0, filter: 'blur(10px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
        transition={{ delay: 0.45, duration: 0.45, ease: 'easeOut' }}>
        <Logo />
      </motion.div>
      {/* les traînées vivent dans chaque moitie : elles partent avec elle a l'ouverture */}
      <Trainees />
    </motion.div>
  );
  return (
    <div className="absolute inset-0 z-20 pointer-events-none" data-flash-special>
      {moitie(true)}
      {moitie(false)}
      {/* la fente de lumiere qui s'ouvre au milieu */}
      <motion.div className="absolute left-0 right-0 top-1/2 -translate-y-1/2"
        style={{ height: 3, background: '#fff', boxShadow: `0 0 24px 6px ${OR}, 0 0 60px 12px ${ORANGE}` }}
        initial={{ scaleX: 0, opacity: 0 }}
        animate={{ scaleX: [0, 1, 1], opacity: [0, 1, 0] }}
        transition={{ delay: OUVERTURE_MS / 1000 - 0.18, duration: 0.7, times: [0, 0.3, 1] }} />
      {/* le bandeau d'information, en bas, qui file avec la moitie basse */}
      <motion.div className="absolute left-0 bottom-[22%] flex items-stretch"
        initial={{ x: '-105%' }} animate={{ x: ['-105%', '0%', '0%', '0%'], y: [0, 0, 0, 260], opacity: [1, 1, 1, 0] }}
        transition={{ duration: OUVERTURE_MS / 1000 + FENTE_MS / 1000, times: [0, 0.16, 0.7, 1], ease: 'easeOut' }}>
        <div className="px-3 py-1.5 font-black text-white text-sm tracking-[0.18em] -skew-x-12" style={{ background: ROUGE }}>
          <span className="inline-block skew-x-12">{fr ? 'FLASH SPÉCIAL' : 'BREAKING NEWS'}</span>
        </div>
        <div className="px-3 py-1.5 font-black text-black text-sm tracking-[0.14em] -skew-x-12" style={{ background: OR }}>
          <span className="inline-block skew-x-12">SPRINTER</span>
        </div>
      </motion.div>
      {/* le point rouge du direct */}
      <motion.div className="absolute top-[max(env(safe-area-inset-top),0.9rem)] left-4 flex items-center gap-1.5 text-[11px] font-black tracking-widest text-white"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }}
        transition={{ duration: OUVERTURE_MS / 1000 + 0.3, times: [0, 0.1, 0.85, 1] }}>
        <motion.span className="w-2.5 h-2.5 rounded-full" style={{ background: ROUGE }}
          animate={{ opacity: [1, 0.25, 1] }} transition={{ duration: 0.8, repeat: Infinity }} />
        {fr ? 'EN DIRECT' : 'LIVE'}
      </motion.div>
    </div>
  );
}

/** L'image s'eteint comme un vieux televiseur : une ligne, un point, le noir (~0,7 s). */
export const ETEINDRE_MS = 700;
export const eteindre = {
  animate: { scaleY: [1, 0.008, 0.008, 0.008], scaleX: [1, 1, 0.02, 0], filter: ['brightness(1)', 'brightness(3)', 'brightness(4)', 'brightness(4)'] },
  transition: { duration: ETEINDRE_MS / 1000, times: [0, 0.45, 0.8, 1], ease: 'easeIn' as const },
};

export function AToiDeCourir({ fr, onJouer, onRevoir, onPartager }: {
  fr: boolean; onJouer: () => void; onRevoir: () => void; onPartager: () => void;
}) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-5 px-6 overflow-hidden" data-a-toi>
      <Trainees nombre={10} duree={0.5} />
      <motion.div className="font-mono text-[11px] tracking-[0.35em] text-white/60"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 0.3, 1] }} transition={{ duration: 0.9 }}>
        {fr ? '— FIN DE TRANSMISSION —' : '— END OF TRANSMISSION —'}
      </motion.div>
      <motion.div className="text-center font-display font-black leading-none"
        initial={{ scale: 2.4, opacity: 0, rotate: -4 }} animate={{ scale: 1, opacity: 1, rotate: -4 }}
        transition={{ delay: 0.7, type: 'spring', stiffness: 420, damping: 16 }}>
        <div className="text-white text-3xl sm:text-4xl tracking-wide">{fr ? 'À TOI DE' : 'YOUR TURN'}</div>
        <div className="text-6xl sm:text-7xl" style={{ color: OR, textShadow: `0 0 26px ${ORANGE}, 0 5px 0 rgba(0,0,0,0.65)` }}>
          {fr ? 'COURIR !' : 'TO RUN!'}
        </div>
      </motion.div>
      <motion.button onClick={onJouer}
        className="mt-2 rounded-full px-9 py-3.5 font-black tracking-[0.2em] text-black text-base"
        style={{ background: OR, boxShadow: `0 0 0 3px #000, 0 0 30px ${ORANGE}` }}
        initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1, scale: [1, 1.06, 1] }}
        transition={{ delay: 1.15, duration: 0.4, scale: { delay: 1.6, duration: 1.1, repeat: Infinity } }}>
        {fr ? 'GO, ON COURT !' : 'GO, LET\'S RUN!'}
      </motion.button>
      <motion.div className="flex gap-3" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }}>
        <button onClick={onRevoir} className="rounded-full bg-black/70 border border-white/30 px-4 py-2 text-[11px] font-black tracking-widest uppercase text-white">
          {fr ? 'Revoir' : 'Replay'}
        </button>
        <button onClick={onPartager} className="rounded-full bg-black/70 border px-4 py-2 text-[11px] font-black tracking-widest uppercase" style={{ color: OR, borderColor: OR + '88' }}>
          {fr ? 'Partager la vidéo' : 'Share the video'}
        </button>
      </motion.div>
    </div>
  );
}
