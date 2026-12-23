import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SURGISSEMENT } from '@/lib/mouvement';
import { SprinterApp } from '@/game/engine';
import { RENDU_3D } from '@/game/canal';
import { etatSaut, passerLeGrosPlan } from '@/game/longueur-course.js';
import { chiffreA, DEROULE } from '@/game/sauts-verdict.js';
import { VITRE } from './sauts-habillage';

/**
 * LE GROS PLAN SUR LA PLANCHE, CE QUI S'ECRIT PAR-DESSUS (l'auteur, 23/12 : « un zoom sur la plasticine pour indiquer
 * de combien de cm le saut est mordu […] des petites animations pour creer de la tension et apprendre a se corriger »).
 *
 * Trois temps, sur l'horloge du jeu (sauts-verdict.js) : on retient son souffle, le chiffre monte avec la regle, puis
 * le conseil. Le milieu de l'image reste libre : c'est la qu'est le pied. Un toucher mene au chiffre, un second ferme.
 */
const ROUGE = '#f87171', ORANGE = 'rgb(251,146,60)', VERT = 'rgb(74,222,128)';

type Vue = { v: any; n: number; unite: string; etape: 0 | 1 | 2 | 3 };

function lire(): Vue | null {
  const e = etatSaut() as any, v = e && e.verdict;
  if (!v || v.fini) return null;
  const c = chiffreA(v, v.t);
  return { v, n: c.n, unite: c.unite, etape: v.t < DEROULE.regle ? 0 : v.t < DEROULE.chiffre ? 1 : v.t < DEROULE.conseil ? 2 : 3 };
}

export function VerdictPlanche() {
  const [vue, setVue] = useState<Vue | null>(lire);
  useEffect(() => {
    let id = 0;
    const boucle = () => {
      const n = lire();
      setVue(a => (a && n && a.v === n.v && a.n === n.n && a.etape === n.etape ? a : n));
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    return () => cancelAnimationFrame(id);
  }, []);
  const { N } = SprinterApp;
  const virgule = (m: number) => m.toFixed(2).replace('.', N.getLang() === 'fr' ? ',' : '.');
  if (!vue) return null;
  const { v, n, unite, etape } = vue, mordu = v.sorte === 'mordu', couleur = mordu ? ROUGE : ORANGE;
  const ms = Math.round(v.ms);
  const duree = ms < 1 ? N.t('planche_ms_0') : ms === 1 ? N.t('planche_ms_1') : N.t('planche_ms', { n: String(ms) });
  return (
    <div className="absolute inset-0 pointer-events-auto" onPointerDown={ev => { ev.stopPropagation(); passerLeGrosPlan(); }}>
      {/* les bords s'assombrissent : on ne regarde plus que la planche */}
      <motion.div aria-hidden className="absolute inset-0 -z-10" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        style={{ background: 'linear-gradient(rgba(4,7,16,0.55) 0%, rgba(4,7,16,0.4) 26%, transparent 38%), radial-gradient(ellipse 85% 42% at 50% 52%, transparent 55%, rgba(4,7,16,0.62) 100%)' }} />

      <div className="absolute inset-x-0 top-[17%] flex flex-col items-center">
        <span className={`flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-extrabold tracking-widest text-white/90 ${VITRE}`}>
          {etape === 0 && RENDU_3D && <motion.span className="block w-1.5 h-1.5 rounded-full" style={{ background: ROUGE }}
            animate={{ opacity: [1, 0.2, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />}
          {etape === 0 && RENDU_3D ? N.t('planche_ralenti') : N.t(mordu ? 'planche_apres' : 'planche_avant')}
        </span>
        <motion.div key={etape >= 2 ? 'dit' : 'monte'} className="mt-1 flex items-baseline gap-2 font-display font-black tracking-tight leading-none"
          initial={etape >= 2 ? { scale: 1.45 } : { scale: 1 }} animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 520, damping: 16 }}
          style={{ color: etape === 0 ? 'rgba(255,255,255,0.9)' : couleur, textShadow: '0 0 4px rgba(4,7,16,0.85), 0 3px 18px rgba(4,7,16,0.85)' }}>
          {etape === 0
            ? <motion.span className="text-7xl" animate={{ scale: [1, 1.12, 1] }} transition={{ duration: 0.65, repeat: Infinity }}>?</motion.span>
            : <><span className="text-7xl tabular-nums">{n}</span><span className="text-3xl">{unite}</span></>}
        </motion.div>
        <AnimatePresence>
          {etape >= 2 && (
            <motion.span key="ms" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
              className={`mt-1.5 rounded-full px-3 py-0.5 text-[12px] font-bold text-white ${VITRE}`}>
              {N.t(mordu ? 'planche_tard' : 'planche_tot', { n: duree })}
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {etape >= 3 && (
          <motion.div key="conseil" {...SURGISSEMENT} className="absolute inset-x-3 bottom-[9%] flex justify-center">
            <div className={`w-full max-w-sm rounded-2xl px-4 py-3 ${VITRE}`}>
              <div className="flex items-center justify-center gap-3 font-display font-black tracking-tight text-2xl leading-none tabular-nums">
                {!mordu && <><span className="text-white/60">{virgule(v.marque)} m</span><span className="text-white/45 text-lg">→</span></>}
                <span style={{ color: mordu ? 'rgba(255,255,255,0.92)' : VERT }}>{virgule(v.valait)} m</span>
              </div>
              <p className="mt-1 text-center text-[11px] font-semibold text-white/70">{N.t(mordu ? 'planche_valait_mordu' : 'planche_valait_loin')}</p>
              <p className="mt-2 text-center text-[15px] font-bold leading-snug" style={{ color: VERT }}>{N.t('planche_c_' + v.conseil)}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <span className="absolute inset-x-0 bottom-[4%] text-center text-[11px] font-semibold text-white/60">{N.t('saut_passer')}</span>
    </div>
  );
}
