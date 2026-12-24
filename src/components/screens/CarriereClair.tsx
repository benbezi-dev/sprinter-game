// LES MORCEAUX DU STYLE CLAIR (24/12/2026), communs a la creation, a la ville, a la semaine et a l'athlete.
// Reference : tools/carriere-v3/ et maquettes-carriere/STYLE-CARRIERE.md. Les images sont importees, pas posees dans
// public/ : elles suivent le morceau « Carriere » et n'entrent donc pas dans la version publique.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { SceneAthlete, type Jeu, type Plan } from '@/game/athlete/scene-athlete';
import { troisDPossible } from '@/game/athlete/ville-legere';
import { dans } from '@/game/athlete/mots';
import stade from '@/game/athlete/decors/stade-or.webp';
import './carriere-clair.css';

/** Des poses tenues, jamais une course : les foulees de la carriere restent celles des corps pros du jeu. */
export const POSES = {
  pret: { nom: 'Victory_Fist_Pump', de: 0, a: 0.14, boucle: false, respire: 0.8, vitesse: 0.7 },
  biceps: { nom: 'Show_Both_Arm_Muscles', de: 0.55, a: 1.25, boucle: false, respire: 0.12, vitesse: 1.3 },
  bras: { nom: 'Cheer_with_Both_Hands_Up', de: 0.25, a: 0.9, boucle: false, respire: 0.16 },
} satisfies Record<string, Jeu>;

export function useEcran() {
  const lire = () => ({ l: window.innerWidth, h: window.innerHeight, large: window.innerWidth > window.innerHeight });
  const [e, setE] = useState(lire);
  useEffect(() => {
    const maj = () => setE(lire());
    window.addEventListener('resize', maj);
    return () => window.removeEventListener('resize', maj);
  }, []);
  return e;
}

export const DecorStade = () => <img src={stade} alt="" aria-hidden className="cc-decor respire" />;

/**
 * L'ATHLETE EN SCENE (scene-athlete.ts) dans un ecran React : une toile transparente devant le decor. `secours` le
 * remplace en vue legere, sans WebGL, ou tant que le corps et les gestes ne sont pas arrives.
 */
export function AthleteEnScene({ look, plan, pose, x = 0, y = 0, secours }: {
  look: any; plan: Plan; pose: Jeu; x?: number; y?: number; secours: React.ReactNode;
}) {
  const hote = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneAthlete | null>(null);
  const [vu, setVu] = useState(false);
  const [attend, setAttend] = useState(true);
  const voulu = useRef({ look, plan, pose, x, y }); voulu.current = { look, plan, pose, x, y };
  useEffect(() => {
    // (la vue legere allege la VILLE ; un seul corps reste leger, et son visage se voit)
    if (!hote.current || !troisDPossible()) { setAttend(false); return; }
    let s: SceneAthlete;
    try { s = new SceneAthlete(hote.current, voulu.current.look); } catch { setAttend(false); return; }
    scene.current = s;
    const premier = JSON.stringify(voulu.current.look);
    const cadre = new ResizeObserver(() => s.tailler());
    cadre.observe(hote.current);
    const id = setInterval(() => {
      if (!s.pret()) return;
      clearInterval(id);
      const v = voulu.current;
      s.viser(v.plan, 0.001); s.decalage = { x: v.x, y: v.y }; s.jouer(v.pose, 0);
      if (JSON.stringify(v.look) !== premier) s.habiller(v.look);   // change pendant le chargement
      s.demarrer(); setVu(true);
    }, 80);
    const tard = setTimeout(() => setAttend(false), 3500);
    return () => { clearInterval(id); clearTimeout(tard); cadre.disconnect(); scene.current = null; s.detruire(); };
  }, []);
  const habit = JSON.stringify(look);
  useEffect(() => { if (vu) scene.current?.habiller(look); }, [habit]);
  useEffect(() => { if (vu) scene.current?.jouer(pose); }, [pose.nom]);
  useEffect(() => { if (vu && scene.current) { scene.current.viser(plan, 0.6); scene.current.decalage = { x, y }; } }, [x, y, plan.dist, plan.angle]);
  return <>
    <div ref={hote} className="cc-scene" />
    {!vu && !attend && <div className="brightness-150 contrast-90">{secours}</div>}
  </>;
}

/** La tete d'un sujet ouvert : sa fleche retour et son nom. */
export function Retour({ titre, onClick }: { titre: string; onClick: () => void }) {
  return (
    <div className="flex items-center gap-3 mb-2">
      <button onClick={onClick} aria-label={dans(['Retour', 'Back'])} className="cc-rond"><ArrowLeft size={21} strokeWidth={3} /></button>
      <h3 className="font-black italic text-xl leading-tight">{titre}</h3>
    </div>
  );
}
