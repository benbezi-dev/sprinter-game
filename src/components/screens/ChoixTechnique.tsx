import React from 'react';
import { motion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { type Athlete, type Jour, exerciceDuJour } from '@/game/athlete/regles';
import { dans, EXOS, lang } from '@/game/athlete/mots';
import { useAnimationsReduites } from '@/lib/mouvement';

/**
 * LE VENDREDI, DEUX SEANCES AU CHOIX (l'auteur, 23/12) : celle du programme, ou le sautoir, pour travailler sa course
 * d'elan du saut en longueur. Tout a vue, un toucher suffit. Style : maquettes-carriere/STYLE-CARRIERE.md.
 */
const ENCRE = '#0B2250', SECOND = '#4A6087';
const LANCEMENT = { arrete: ['départ arrêté', 'standing start'], marche: ['départ marché', 'walk-in start'], trottine: ['départ trottiné', 'jog-in start'] } as const;

/** LE SAUTOIR, DESSINE : la piste d'elan file vers le sable, et les appuis y courent. (Z : metres devant l'oeil.) */
const HORIZON = 300, vue = (X: number, Z: number) => [222 + (X - 0.55) * 520 / Z, HORIZON + 2050 / Z] as const;
const bande = (x0: number, x1: number, z0: number, z1: number) => [vue(x0, z0), vue(x1, z0), vue(x1, z1), vue(x0, z1)].map(p => p.map(v => v.toFixed(1)).join(',')).join(' ');
const PUBLIC = Array.from({ length: 108 }, (_, i) => ({ x: 6 + (i % 27) * 14.6 + (i % 2) * 5, y: 226 + Math.floor(i / 27) * 17, c: ['#FFFDF4', '#F5B301', '#FF5147', '#5FF0A0', '#0B2250'][(i * 7 + (i >> 2)) % 5], saute: i % 5 === 0 }));
function Sautoir() {
  const calme = useAnimationsReduites(), PIEDS = 12;
  return (
    <svg aria-hidden viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice" className="absolute inset-0 w-full h-full">
      <motion.g animate={calme ? {} : { x: [-60, 60, -60] }} transition={{ duration: 60, repeat: Infinity, ease: 'linear' }} fill="#ffffffb8">
        <ellipse cx="90" cy="104" rx="52" ry="15" /><ellipse cx="122" cy="94" rx="32" ry="17" /><ellipse cx="306" cy="150" rx="42" ry="11" /><ellipse cx="282" cy="143" rx="24" ry="12" />
      </motion.g>
      <path d="M-40 206H430V300H-40z" fill="#2C62D6" /><path d="M-40 206H430V213H-40z" fill="#FFFDF4" />
      {PUBLIC.map((p, i) => <motion.circle key={i} cx={p.x} cy={p.y} r="4.2" fill={p.c} animate={calme || !p.saute ? {} : { y: [0, -5, 0] }} transition={{ duration: 0.7, delay: (i % 9) * 0.13, repeat: Infinity, repeatDelay: 0.5 }} />)}
      <path d="M-40 288H430V302H-40z" fill="#0B2250" />
      <path d="M-40 302H430V844H-40z" fill="#48B257" />
      <path d="M-40 302H430V322H-40z" fill="#D9573F" /><path d="M-40 308H430M-40 315H430" stroke="#ffffffb0" strokeWidth="1.2" />
      <polygon points={bande(-2.7, 2.7, 18, 34)} fill="#FFFDF4" /><polygon points={bande(-2.45, 2.45, 18.6, 33)} fill="#F2D79A" />
      <polygon points={bande(-1.2, 1.2, 2.6, 18)} fill="#2F6BE6" />
      <polygon points={bande(-1.28, -1.2, 2.6, 18)} fill="#fff" /><polygon points={bande(1.2, 1.28, 2.6, 18)} fill="#fff" />
      <polygon points={bande(-1.2, 1.2, 14.6, 15.6)} fill="#fff" /><polygon points={bande(-1.2, 1.2, 15.6, 16)} fill="#FF5147" />
      {Array.from({ length: PIEDS }, (_, k) => {
        const Z = 4.4 + k * 0.92, [x, y] = vue(k % 2 ? 0.34 : -0.34, Z), r = 46 / Z;
        return <motion.ellipse key={k} cx={x} cy={y} rx={r * 0.75} ry={r * 1.5} fill="#fff" initial={{ opacity: 0.35 }} animate={calme ? { opacity: 0.9 } : { opacity: [0.35, 1, 0.35], scale: [1, 1.3, 1] }}
          transition={calme ? {} : { duration: 0.45, delay: k * 0.11, repeat: Infinity, repeatDelay: PIEDS * 0.11 + 0.6 }} />;
      })}
    </svg>
  );
}

export function ChoixTechnique({ a, jour, onProgramme, onElan, onRetour }: { a: Athlete; jour: Jour; onProgramme: () => void; onElan: () => void; onRetour: () => void }) {
  const e = EXOS[exerciceDuJour(a, jour)], E = a.elan;
  const marque = E?.marques[`${E.lancement}-${E.appuis}`];
  const cartes = [
    { cle: 'elan', nom: dans(['Saut en longueur', 'Long jump']), titre: dans(['Ma course d’élan', 'My run-up']), onClick: onElan,
      dit: E && marque ? `${E.appuis} ${dans(['appuis', 'steps'])} · ${dans([...LANCEMENT[E.lancement]])} · ${marque.toFixed(2).replace('.', lang() === 'fr' ? ',' : '.')} m`
        : dans(['Lancement, nombre d’appuis, marque : 4 essais au sautoir.', 'Start, number of steps, mark: 4 attempts at the pit.']) },
    { cle: 'programme', nom: dans(['Séance du programme', 'Scheduled session']), titre: dans(e.nom), onClick: onProgramme, dit: dans(a.coach ? e.serie : e.seul) },
  ];
  return (
    <div className="fixed inset-0 z-[60] flex flex-col justify-end select-none" style={{ background: 'linear-gradient(#3FA9FF 0%, #BFE4FF 36%, #48B257 37%)', color: ENCRE }}>
      <Sautoir />
      <button onClick={onRetour} aria-label={dans(['Retour', 'Back'])} className="absolute z-10 right-4 top-[max(env(safe-area-inset-top),0.9rem)] w-11 h-11 rounded-full flex items-center justify-center" style={{ background: '#FFFDF4', boxShadow: '0 4px 12px #0b225040' }}>
        <X className="w-5 h-5" color={ENCRE} strokeWidth={3} />
      </button>
      <div className="relative mx-auto w-full max-w-lg px-4 pb-[max(env(safe-area-inset-bottom),1.4rem)] flex flex-col gap-3">
        <motion.h1 initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-display font-black italic text-white leading-none text-[clamp(30px,9vw,42px)]" style={{ textShadow: '0 2px 0 #0B2250, 0 6px 18px #0B2250aa' }}>
          {dans(['Technique : que travailles-tu ?', 'Technique: what will you work on?'])}
        </motion.h1>
        {cartes.map((c, i) => (
          <motion.button key={c.cle} onClick={c.onClick} whileTap={{ scale: 0.97 }} initial={{ y: 70, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.07 * (i + 1) }}
            className="text-left flex items-center gap-3 px-4 py-4 min-h-[104px]" style={{ background: '#FFFDF4', borderRadius: 20, boxShadow: '0 8px 22px #0b225033, inset 0 -3px 0 #0b22500f' }}>
            <span className="self-stretch w-1.5 rounded-full" style={{ background: i ? '#0b225026' : '#1E90FF' }} />
            <span className="flex-1 min-w-0">
              <span className="block text-[11px] font-bold tracking-[0.12em] uppercase" style={{ color: i ? '#6B80A6' : '#1E90FF' }}>{c.nom}</span>
              <b className="block font-display font-black text-[23px] leading-tight">{c.titre}</b>
              <span className="block text-[14px] leading-snug font-medium" style={{ color: SECOND }}>{c.dit}</span>
            </span>
            <ChevronRight className="shrink-0 w-6 h-6" color={ENCRE} strokeWidth={3} />
          </motion.button>
        ))}
      </div>
    </div>
  );
}
