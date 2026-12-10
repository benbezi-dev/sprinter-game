import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Share2, Volume2, X } from 'lucide-react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { useSourdineMusique } from '@/game/sourdine-musique';
import { FlashSpecial, AToiDeCourir, eteindre, ETEINDRE_MS, peuDeMouvement } from './VideoHabillage';
import { useRangeePastilles } from '@/hooks/use-pastilles';
import { estAuCalme } from '@/hooks/use-sondage';
import { useRetour } from '@/hooks/use-retour';
import { VOILE } from '@/lib/mouvement';
import {
  VIDEO_URL, VIDEO_IMAGE, videoVisible, videoDejaLancee, marquerVideoLancee, partagerVideo, type SortieVideo,
} from '@/game/video-sprinter';

const OR = '#ffd426';

/**
 * La video « Sprinter » (voir video-sprinter.ts) : elle s'ouvre seule la premiere fois que le joueur arrive sur
 * l'accueil, se passe d'un toucher, puis reste a portee par une pastille de l'accueil jusqu'a la fin de sa semaine.
 */
export function VideoSprinter() {
  const state = useGameStore(s => s.state);
  const rangee = useRangeePastilles(state);
  const fr = SprinterApp.N.getLang() === 'fr';
  const [ouvert, setOuvert] = useState(false);
  const [, rafraichir] = useState(0);

  // la premiere arrivee sur l'accueil, une seule fois
  useEffect(() => {
    if (ouvert || state !== 'title' || !videoVisible() || videoDejaLancee()) return;
    const id = setTimeout(() => { if (SprinterApp.G.state === 'title' && !videoDejaLancee()) { marquerVideoLancee(); setOuvert(true); } }, 900);
    return () => clearTimeout(id);
  }, [state, ouvert]);

  // la semaine finit pendant que le jeu est ouvert : la pastille s'en va a l'heure
  useEffect(() => { const id = setInterval(() => rafraichir(x => x + 1), 60_000); return () => clearInterval(id); }, []);

  const fermer = () => setOuvert(false);
  useRetour(fermer, ouvert);

  if (!videoVisible()) return null;
  const pastille = !ouvert && estAuCalme() && rangee && createPortal(
    <button onClick={() => { marquerVideoLancee(); setOuvert(true); }}
      className="order-3 z-[58] pointer-events-auto flex items-center gap-1.5 rounded-full bg-black font-bold border
                 text-[10px] md:text-xs tracking-widest uppercase px-3 py-2"
      style={{ color: OR, borderColor: OR + '77' }}>
      <Play className="w-3.5 h-3.5" fill={OR} aria-hidden /> {fr ? 'La vidéo' : 'The video'}
    </button>, rangee);

  return (
    <>
      {pastille}
      <AnimatePresence>{ouvert && <Lecteur fr={fr} onClose={fermer} />}</AnimatePresence>
    </>
  );
}

type Phase = 'flash' | 'video' | 'eteinte' | 'fin';

function Lecteur({ fr, onClose }: { fr: boolean; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const [muet, setMuet] = useState(false);
  const [envoi, setEnvoi] = useState<SortieVideo | 'en-cours' | null>(null);
  // flash special -> video -> la tele s'eteint -> « a toi de courir » (VideoHabillage.tsx)
  const [phase, setPhase] = useState<Phase>(peuDeMouvement() ? 'video' : 'flash');
  const [sortie, setSortie] = useState(false);   // « Passer » : la tele s'eteint, puis on ferme
  const [flash, setFlash] = useState(!peuDeMouvement());   // le flash special est a l'ecran
  const fini = phase === 'fin';

  // LA VIDEO ENTRE DOUCEMENT : elle part quand le logo se fend, et son son monte en un peu plus
  // d'une seconde au lieu de tomber d'un coup. Avec le son d'abord ; un navigateur qui refuse
  // (pas encore de geste du joueur) : sans le son, et un bouton pour le remettre.
  const lancer = () => {
    const el = v.current;
    if (!el) return;
    el.muted = false; el.volume = 0;
    const t0 = performance.now();
    const monter = () => {
      const k = Math.min(1, (performance.now() - t0) / 1400);
      try { el.volume = k * k; } catch { /* iOS : volume fixe */ }
      if (k < 1) requestAnimationFrame(monter);
    };
    el.play().then(() => requestAnimationFrame(monter))
      .catch(() => { el.muted = true; el.volume = 1; setMuet(true); el.play().catch(() => { /* les controles restent */ }); });
  };
  useEffect(() => {
    if (phase === 'video' && peuDeMouvement()) { lancer(); return; }
    // LE DECODEUR CHAUFFE PENDANT LE FLASH. Demarrer une video fige l'image un instant (mesure :
    // 0,5 s sans une image) ; au moment ou le logo s'ouvre, c'etait l'ouverture qui sautait. On la
    // fait donc partir en silence pendant le flash, et on la remet aussitot a zero : a l'ouverture,
    // elle n'a plus qu'a reprendre.
    const el = v.current;
    if (!el) return;
    el.muted = true;
    el.play().then(() => { el.pause(); el.currentTime = 0; }).catch(() => { /* elle partira a l'ouverture */ });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const passer = () => {
    if (peuDeMouvement() || phase === 'fin') { onClose(); return; }
    if (sortie) return;
    setSortie(true);
    try { v.current?.pause(); } catch { /* */ }
    setTimeout(onClose, ETEINDRE_MS + 80);
  };

  // La musique du jeu se tait pendant la video (sourdine-musique.ts).
  useSourdineMusique();

  const partager = async () => {
    if (envoi === 'en-cours') return;
    setEnvoi('en-cours');
    setEnvoi(await partagerVideo(fr));
  };
  const revoir = () => { const el = v.current; if (!el) return; el.currentTime = 0; setPhase('video'); el.play().catch(() => {}); };

  const msg = envoi === 'lien' ? (fr ? 'Lien copié' : 'Link copied')
    : envoi === 'telechargement' ? (fr ? 'Vidéo enregistrée' : 'Video saved')
    : envoi === 'echec' ? (fr ? 'Partage impossible ici' : 'Sharing unavailable here') : null;

  return (
    <motion.div {...VOILE} className="fixed inset-0 z-[80] bg-black flex items-center justify-center pointer-events-auto">
      {/* l'image : elle entre floue et sombre, et se met au point ; elle s'eteint comme une tele */}
      <motion.div className="absolute inset-0 flex items-center justify-center origin-center"
        initial={false}
        animate={sortie || phase === 'eteinte' || phase === 'fin'
          ? eteindre.animate
          : phase === 'flash'
            ? { opacity: 0, scale: 1.08, filter: 'blur(12px) brightness(0.5)' }
            : { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)' }}
        transition={sortie || phase === 'eteinte' || phase === 'fin' ? eteindre.transition : { duration: 1.4, ease: [0.2, 0.7, 0.2, 1] }}>
        <video ref={v} src={VIDEO_URL} poster={VIDEO_IMAGE} playsInline controls={!muet && phase === 'video' && !sortie} preload="auto"
          onEnded={() => {
            if (peuDeMouvement()) { setPhase('fin'); return; }
            setPhase('eteinte');
            setTimeout(() => setPhase(p => (p === 'eteinte' ? 'fin' : p)), ETEINDRE_MS);
          }}
          className="w-full h-full object-contain" />
      </motion.div>

      {/* le flash reste pose jusqu'a ce que ses deux moities soient sorties de l'ecran */}
      {flash && (
        <FlashSpecial fr={fr} onOuverture={() => { setPhase('video'); lancer(); }} onFin={() => setFlash(false)} />
      )}
      {fini && !sortie && <AToiDeCourir fr={fr} onJouer={onClose} onRevoir={revoir} onPartager={partager} />}

      {muet && (
        <button onClick={() => { const el = v.current; if (el) { el.muted = false; el.play().catch(() => {}); } setMuet(false); }}
          className="absolute bottom-[max(env(safe-area-inset-bottom),1.5rem)] left-1/2 -translate-x-1/2 flex items-center gap-2
                     rounded-full bg-black/70 border px-4 py-2 text-xs font-black tracking-widest uppercase"
          style={{ color: OR, borderColor: OR + '88' }}>
          <Volume2 className="w-4 h-4" aria-hidden /> {fr ? 'Activer le son' : 'Turn sound on'}
        </button>
      )}

      <div className="absolute top-[max(env(safe-area-inset-top),0.75rem)] right-[max(env(safe-area-inset-right),0.75rem)] flex items-center gap-2">
        <button onClick={partager} disabled={envoi === 'en-cours'}
          className="flex items-center gap-1.5 rounded-full bg-black/70 border px-3 py-2 text-[11px] font-black tracking-widest uppercase disabled:opacity-60"
          style={{ color: OR, borderColor: OR + '88' }}>
          <Share2 className="w-4 h-4" aria-hidden /> {fr ? 'Partager' : 'Share'}
        </button>
        <button onClick={passer} aria-label={fr ? 'Passer' : 'Skip'}
          className="flex items-center gap-1.5 rounded-full bg-black/70 border border-white/30 px-3 py-2 text-[11px] font-black tracking-widest uppercase text-white">
          {fini ? <X className="w-4 h-4" aria-hidden /> : null}{fini ? (fr ? 'Fermer' : 'Close') : (fr ? 'Passer' : 'Skip')}
        </button>
      </div>
      {msg && <div className="absolute top-[calc(max(env(safe-area-inset-top),0.75rem)+3rem)] right-4 text-[11px] text-white/85 bg-black/70 rounded-lg px-2 py-1">{msg}</div>}

    </motion.div>
  );
}
