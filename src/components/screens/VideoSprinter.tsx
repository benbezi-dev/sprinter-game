import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Play, Share2, Volume2, X, RotateCcw } from 'lucide-react';
import { SprinterApp, useGameStore } from '@/game/engine';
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

function Lecteur({ fr, onClose }: { fr: boolean; onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const [muet, setMuet] = useState(false);
  const [fini, setFini] = useState(false);
  const [envoi, setEnvoi] = useState<SortieVideo | 'en-cours' | null>(null);

  // Avec le son d'abord ; un navigateur qui refuse (pas encore de geste du joueur) : sans le son, et un bouton
  // pour le remettre plutot qu'une video figee.
  useEffect(() => {
    const el = v.current;
    if (!el) return;
    el.muted = false;
    el.play().catch(() => { el.muted = true; setMuet(true); el.play().catch(() => { /* les controles restent */ }); });
  }, []);

  // LA MUSIQUE DU JEU SE TAIT PENDANT LA VIDEO (l'auteur, 10/12 : « lorsque la video Sprinter se lance, la
  // musique du jeu tourne toujours »). L'accueil relance son morceau a chaque image : l'arreter ne tiendrait
  // pas. On baisse donc a zero le volume de la musique (le meme bouton que `retrait`, sprinter-app.js), et
  // on le remet a la fermeture. Les bruitages ne passent pas par lui : ils restent.
  useEffect(() => {
    const A = (SprinterApp as any).Audio_;
    const g = A && A.ctx && A.gain && A.gain.gain;
    if (!g) return;
    const t = A.ctx.currentTime;
    g.cancelScheduledValues(t); g.setTargetAtTime(0, t, 0.08);
    return () => {
      const t1 = A.ctx.currentTime;
      g.cancelScheduledValues(t1); g.setTargetAtTime(0.34, t1, 0.25);
    };
  }, []);

  const partager = async () => {
    if (envoi === 'en-cours') return;
    setEnvoi('en-cours');
    setEnvoi(await partagerVideo(fr));
  };
  const revoir = () => { const el = v.current; if (!el) return; el.currentTime = 0; setFini(false); el.play().catch(() => {}); };

  const msg = envoi === 'lien' ? (fr ? 'Lien copié' : 'Link copied')
    : envoi === 'telechargement' ? (fr ? 'Vidéo enregistrée' : 'Video saved')
    : envoi === 'echec' ? (fr ? 'Partage impossible ici' : 'Sharing unavailable here') : null;

  return (
    <motion.div {...VOILE} className="fixed inset-0 z-[80] bg-black flex items-center justify-center pointer-events-auto">
      <video ref={v} src={VIDEO_URL} poster={VIDEO_IMAGE} playsInline controls={!muet} preload="auto"
        onEnded={() => setFini(true)}
        className="w-full h-full object-contain" />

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
        <button onClick={onClose} aria-label={fr ? 'Passer' : 'Skip'}
          className="flex items-center gap-1.5 rounded-full bg-black/70 border border-white/30 px-3 py-2 text-[11px] font-black tracking-widest uppercase text-white">
          {fini ? <X className="w-4 h-4" aria-hidden /> : null}{fini ? (fr ? 'Fermer' : 'Close') : (fr ? 'Passer' : 'Skip')}
        </button>
      </div>
      {msg && <div className="absolute top-[calc(max(env(safe-area-inset-top),0.75rem)+3rem)] right-4 text-[11px] text-white/85 bg-black/70 rounded-lg px-2 py-1">{msg}</div>}

      {fini && (
        <div className="absolute inset-x-0 bottom-[max(env(safe-area-inset-bottom),2rem)] flex justify-center gap-3">
          <button onClick={revoir} className="flex items-center gap-2 rounded-full bg-black/70 border border-white/30 px-4 py-2.5 text-xs font-black tracking-widest uppercase text-white">
            <RotateCcw className="w-4 h-4" aria-hidden /> {fr ? 'Revoir' : 'Replay'}
          </button>
          <button onClick={partager} className="flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-black tracking-widest uppercase text-black" style={{ background: OR }}>
            <Share2 className="w-4 h-4" aria-hidden /> {fr ? 'Partager la vidéo' : 'Share the video'}
          </button>
        </div>
      )}
    </motion.div>
  );
}
