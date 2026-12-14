import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SprinterApp } from '@/game/engine';
import { MONTEE, VOILE } from '@/lib/mouvement';
import { compteA, lesClasses, passerLeSpectacle, QUALIFIES, secondeDuSpectacle, sur60, T_SPECTACLE, useSpectacle } from '@/game/spectacle-ouverture';

/**
 * CE QUI SE POSE SUR LE SPECTACLE D'OUVERTURE, et c'est presque rien : le rideau noir pendant que le stade se charge,
 * le nom de la serie quand le geant eclate, et « passer » quand personne d'autre n'attend (championnat accelere,
 * rejeu). Et deux reperes (14/12, l'auteur : « un message qui indique bien qu'on est a Val-de-Reuil », « le nombre de
 * personnes dans le classement du 60 m ») : ou l'on est, salle allumee ; combien ils etaient, pendant que la comete
 * tourne — le « 32 » qui suit bat sur l'ecran geant (spectacle-3d.ts). Un lieu, un nombre : toutes les langues les lisent.
 */

const OR = '#F8CD4A', VILLE = 'Val-de-Reuil';

/** La seconde du spectacle, relue dix fois par seconde. */
export function useSeconde(actif: boolean): number | null {
  const [s, poser] = useState<number | null>(null);
  useEffect(() => {
    if (!actif) { poser(null); return; }
    const t = setInterval(() => poser(secondeDuSpectacle()), 100);
    return () => clearInterval(t);
  }, [actif]);
  return s;
}

/** Combien ils etaient au classement du 60 m : un compteur, en haut, dans la charpente noire. */
function Classes({ n }: { n: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let id = 0;
    const tic = () => { if (ref.current) ref.current.textContent = String(compteA(secondeDuSpectacle() ?? 0, n)); id = requestAnimationFrame(tic); };
    tic();
    return () => cancelAnimationFrame(id);
  }, [n]);
  return (
    <motion.div {...VOILE} transition={{ duration: 0.4 }}
      className="fixed inset-x-0 top-[17%] court:top-[12%] z-40 pointer-events-none text-center px-6 [text-shadow:0_0_24px_rgba(0,0,0,0.9)]">
      <div ref={ref} className="font-display font-black text-8xl court:text-7xl tracking-tight leading-none text-white tabular-nums" />
      <div className="mt-2 text-[12px] font-bold tracking-[0.25em] text-white/85 uppercase">{SprinterApp.N.t('champ_spect_classes')}</div>
    </motion.div>
  );
}

export function TitreDeSerie({ titre, course, couloir, detail }: { titre: ReactNode; course: string; couloir?: number | null; detail?: string }) {
  return (
    <motion.div {...VOILE}
      className="fixed inset-x-0 bottom-0 z-40 pointer-events-none text-center px-6 pt-24
                 pb-[calc(max(env(safe-area-inset-bottom),1rem)+3rem)] court:pb-6
                 bg-gradient-to-t from-black/85 to-transparent">
      <motion.div {...MONTEE}>
        <div className="text-[11px] font-bold tracking-[0.35em] text-white/80 uppercase">{titre}</div>
        <div className="font-display font-black text-5xl court:text-4xl tracking-tight leading-none mt-2 uppercase"
             style={{ color: OR }}>
          {course}
        </div>
        <div className="mx-auto mt-3 flex h-1 w-40">
          <span className="flex-1 bg-[#1f4fe0]" /><span className="flex-1 bg-white" /><span className="flex-1 bg-[#e8202f]" />
        </div>
        {couloir != null && (
          <div className="text-[12px] font-bold tracking-widest text-white/85 mt-3">
            {SprinterApp.N.t('champ_ton_couloir', { c: couloir })}
            {detail && <span className="text-white/65"> · {detail}</span>}
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function SpectacleOuverture({ titre, course, couloir }: { titre: string; course: string; couloir?: number | null }) {
  const vue = useSpectacle();
  const s = useSeconde(vue.ouvert), N = SprinterApp.N, T = T_SPECTACLE, n = lesClasses();
  if (!vue.ouvert) return null;
  return (
    <AnimatePresence>
      {vue.rideau && (
        <motion.div key="rideau" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          transition={{ duration: 0.6 }}
          className="fixed inset-0 z-40 bg-black pointer-events-none flex flex-col items-center justify-center gap-3 px-6 text-center">
          <span className="text-[10px] font-bold tracking-[0.4em] text-white/60 uppercase">{titre}</span>
          <span className="font-display font-black text-4xl tracking-tight text-white uppercase leading-none">{course}</span>
          <span className="mt-2 flex h-1 w-32 animate-pulse">
            <span className="flex-1 bg-[#1f4fe0]" /><span className="flex-1 bg-white" /><span className="flex-1 bg-[#e8202f]" />
          </span>
        </motion.div>
      )}
      {!vue.rideau && s != null && s >= T_SPECTACLE.eclat + 0.4 && s < T_SPECTACLE.fin + 6 && (
        <TitreDeSerie key="titre" titre={<>{titre}<span className="hidden court:inline"> · </span><span className="block court:inline mt-1">{VILLE}</span></>} course={course} couloir={couloir}
                      detail={sur60() ? N.t('champ_spect_parmi', { n: QUALIFIES }) : undefined} />
      )}
      {!vue.rideau && s != null && s >= 0.5 && s < T.rangees[0] - 0.3 && (
        <TitreDeSerie key="lieu" titre={N.t('champ_spect_stade')} course={VILLE} />
      )}
      {!vue.rideau && n != null && s != null && s >= T.classes && s < T.droite && <Classes key="classes" n={n} />}
      {!vue.rideau && vue.passable && s != null && s > 1.5 && s < T_SPECTACLE.eclat - 1 && (
        <motion.button key="passer" type="button" {...VOILE} onClick={passerLeSpectacle}
          className="fixed z-40 pointer-events-auto right-[max(env(safe-area-inset-right),1rem)]
                     top-[calc(max(env(safe-area-inset-top),0.5rem)+2.4rem)] min-h-[44px] rounded-full border border-white/25
                     bg-black/45 px-4 text-[11px] font-bold tracking-[0.2em] text-white/85 active:scale-95">
          {SprinterApp.N.t('bv_passer')}
        </motion.button>
      )}
    </AnimatePresence>
  );
}
