import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { drapeauDe } from '@/components/Insignes';
import {
  chargerRecordsCourse, nomDuStade, titreDuRecord, secondes,
  type RecordsCourse as Records, type Titres,
} from '@/game/records-monde';

/**
 * LE RECORD DU STADE, QUAND LE STADE EST PRESENTE (records-monde.ts).
 *
 * « Le record du stade doit apparaitre lorsque le stade est presente » (l'auteur,
 * 10/12/2026) : pendant le tour de camera au-dessus du stade (la cinematique
 * `intro`, camera.ts) et pendant la presentation des athletes, un cartouche
 * donne le nom du stade, son record et celui qui le tient. Pas pendant le
 * « 3, 2, 1 » : il couvrirait le decompte. Le stade lui-meme le porte aussi,
 * sur le panneau au-dessus du chrono de l'arrivee et sur les panneaux LED
 * (course-3d/stade.ts) : c'est la qu'on le voit quand une course part sans
 * presentation (one shot, duel).
 *
 * Les records du monde, du continent et du pays n'ont PAS leur place ici :
 * « le record de France doit etre indique dans un endroit ou il y a les
 * records » (meme jour) — c'est l'onglet RECORDS du Top 500 (PanneauRecords).
 *
 * « Le record du stade apparait lorsque le record du stade est battu » (meme
 * jour) : quand `/race` repond que ce chrono bat le record du stade
 * (`record_stade`, noterTitres), un cartouche « NOUVEAU RECORD DU STADE »
 * s'affiche quelques secondes, avec l'ancien detenteur.
 *
 * Rien hors ligne, ni en rejeu, ni pour un relais.
 */

/** Combien de temps reste affiche le nouveau record du stade. */
const DUREE_BATTU_MS = 7000;

const OR = '#ffd23a';

function CartoucheStade({ rc }: { rc: Records }) {
  const st = rc.recordStade!;
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
      className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-30 w-[min(88vw,21rem)]
                 rounded-xl border border-white/15 bg-black/65 backdrop-blur-sm px-4 py-2.5 flex flex-col items-center gap-0.5
                 text-center shadow-2xl"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 7.75rem)' }}
      data-record-stade
    >
      <div className="text-[10px] md:text-xs tracking-[0.22em] font-bold text-white/65 truncate max-w-full">
        {nomDuStade(st.stade).toUpperCase()}
      </div>
      <div className="text-[11px] md:text-sm font-black tracking-wider" style={{ color: OR }}>{titreDuRecord('stade')}</div>
      {st.ms ? (
        <div className="flex items-baseline gap-2 max-w-full">
          <span className="font-mono font-black text-lg md:text-xl tabular-nums text-white">{secondes(st.ms)}</span>
          <span className="truncate text-xs md:text-sm text-white/85">{drapeauDe(st.pays)} {st.nom}</span>
        </div>
      ) : (
        <div className="text-[11px] md:text-xs text-white/70">
          {SprinterApp.N?.getLang?.() === 'en' ? 'No record yet: set it!' : 'Pas encore de record : pose-le !'}
        </div>
      )}
    </motion.div>
  );
}

function CartoucheBattu({ t }: { t: Titres }) {
  const en = SprinterApp.N?.getLang?.() === 'en';
  const ancien = t.stade!.ancien;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: -10 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18 }}
      className="pointer-events-none fixed left-1/2 -translate-x-1/2 z-[60] w-[min(88vw,21rem)]
                 rounded-xl border-2 bg-black/75 backdrop-blur-sm px-4 py-3 flex flex-col items-center gap-1
                 text-center shadow-2xl"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 7.75rem)', borderColor: OR, boxShadow: `0 0 28px ${OR}55` }}
      data-record-stade-battu
    >
      <div className="text-[10px] md:text-xs tracking-[0.22em] font-bold text-white/65 truncate max-w-full">
        {nomDuStade(t.stade!.cle).toUpperCase()}
      </div>
      <div className="text-sm md:text-base font-black tracking-wider" style={{ color: OR }}>
        {en ? 'NEW STADIUM RECORD!' : 'NOUVEAU RECORD DU STADE !'}
      </div>
      <div className="flex items-baseline gap-2 max-w-full">
        <span className="font-mono font-black text-2xl md:text-3xl tabular-nums text-white">{secondes(t.ms)}</span>
        <span className="truncate text-sm md:text-base text-white/90">{drapeauDe(t.pays)} {t.nom}</span>
      </div>
      {ancien && ancien.ms ? (
        <div className="text-[11px] md:text-xs text-white/60 truncate max-w-full">
          {en ? 'previous' : 'ancien'} : {secondes(ancien.ms)} {drapeauDe(ancien.pays)} {ancien.nom}
        </div>
      ) : (
        <div className="text-[11px] md:text-xs text-white/60">{en ? 'first record of this stadium' : 'premier record de ce stade'}</div>
      )}
    </motion.div>
  );
}

/** Le record du stade vient de tomber : la reponse de `/race` l'a dit (noterTitres). */
function useRecordBattu() {
  const [t, setT] = useState<Titres | null>(null);
  useEffect(() => {
    let vu = 0;
    const id = setInterval(() => {
      const G = SprinterApp.G;
      const tc = G && (G.titresCourse as Titres | undefined);
      const frais = !!(tc && tc.stade && !G.rejeu && Date.now() - tc.at < DUREE_BATTU_MS);
      if (frais && tc!.at !== vu) { vu = tc!.at; setT(tc!); }
      if (!frais) setT(null);
    }, 300);
    return () => clearInterval(id);
  }, []);
  return t;
}

export function RecordsCourse() {
  const battu = useRecordBattu();
  const state = useGameStore(s => s.state);
  const [rc, setRc] = useState<Records | null>(null);

  // La presentation du stade (cinematique `intro`), puis le decompte : on
  // demande le record du stade de cette course, puis on lit ce qui arrive dans
  // G (le panneau du stade 3D lit le meme objet).
  useEffect(() => {
    if (state !== 'cut' && state !== 'count') { setRc(null); return; }
    const G = SprinterApp.G;
    // Lu a chaque fois : au passage a `cut`, la cinematique n'est pas toujours
    // deja marquee `intro` — un seul regard l'aurait manquee.
    const lire = () => {
      // le tour du stade (cinematique `intro`), ou la presentation des athletes (countT = -99) ;
      // jamais pendant le « 3, 2, 1 » : le cartouche couvrirait le decompte
      const presente = (G.state === 'cut' && G.cut && G.cut.kind === 'intro') || (G.state === 'count' && G.countT < 0);
      if (G.rejeu) { setRc(null); return; }
      // charge avant TOUT depart, presentation ou non : le panneau du stade 3D en a besoin aussi
      if (G.state === 'count' || presente) chargerRecordsCourse(G.raceKey);   // une requete par course (records-monde.ts)
      if (!presente) { setRc(null); return; }
      const r = G.recordsCourse as Records | undefined;
      setRc(r && r.race === G.raceKey && r.recordStade ? r : null);
    };
    lire();
    const id = setInterval(lire, 400);
    return () => clearInterval(id);
  }, [state]);

  return (
    <AnimatePresence>
      {battu ? <CartoucheBattu key={'battu' + battu.at} t={battu} />
        : rc && <CartoucheStade key="stade" rc={rc} />}
    </AnimatePresence>
  );
}
