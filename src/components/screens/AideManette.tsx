import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { VOILE, PANNEAU } from '@/lib/mouvement';
import { SprinterApp } from '@/game/engine';
import { ecouterAideManette, montrerAideManette } from '@/game/manette';

/**
 * LES BOUTONS DE LA MANETTE, A SON ARRIVEE (manette.ts).
 *
 * Une manette qui se branche ne dit pas a quoi servent ses boutons, et le jeu
 * n'en parle nulle part ailleurs que dans la consigne de course. La premiere
 * fois qu'une manette arrive dans la session, cette carte s'ouvre ; n'importe
 * quel bouton de la manette la ferme (le premier appui ne fait rien d'autre),
 * le doigt ou Echap aussi. Select la rouvre, a tout moment.
 */

type Ligne = [string[], [string, string]];

const COURSE: Ligne[] = [
  [['LB', 'LT', 'X', '◀'], ['jambe gauche', 'left leg']],
  [['RB', 'RT', 'B', '▶'], ['jambe droite', 'right leg']],
  [['A', '▼'], ['le casse sur la ligne', 'dip at the line']],
  [['Y', '▲'], ['coup de coude', 'elbow']],
  [['L3', 'R3'], ['couloir 2 / retour à la corde', 'lane 2 / back to the rail']],
  [['START'], ['pause', 'pause']],
];
const MENUS: Ligne[] = [
  [['✚', 'STICK_G'], ['se déplacer', 'move']],
  [['A'], ['valider', 'confirm']],
  [['B'], ['retour, fermer', 'back, close']],
  [['STICK_D'], ['faire défiler', 'scroll']],
  [['SELECT'], ['revoir cette aide', 'show this help again']],
];
const AILLEURS: Ligne[] = [
  [['LB', 'RB', 'X', 'B'], ['sauts : les deux jambes (✚ et A pour les boutons)', 'jumps: both legs (✚ and A for buttons)']],
  [['STICK_G', '✚'], ['ville : marcher, LT/RT tenu pour courir', 'town: walk, hold LT/RT to run']],
  [['LB', 'RB'], ['ville : tourner la vue', 'town: turn the view']],
  [['A'], ['poids : la poussée, comme au doigt', 'shot put: the push, as with a tap']],
];

const STICKS: Record<string, [string, string]> = {
  STICK_G: ['STICK G', 'L STICK'], STICK_D: ['STICK D', 'R STICK'],
};

function Touche({ t }: { t: string }) {
  const fr = SprinterApp.N.getLang() === 'fr';
  const nom = STICKS[t] ? STICKS[t][fr ? 0 : 1] : t;
  return (
    <kbd className="inline-flex items-center justify-center min-w-[1.7rem] h-6 px-1.5 rounded-md
                    border border-white/15 bg-white/10 text-[10px] font-black tracking-wider text-foreground
                    shadow-[inset_0_-2px_0_rgba(0,0,0,0.35)]">
      {nom}
    </kbd>
  );
}

function Bloc({ titre, lignes, fr }: { titre: string; lignes: Ligne[]; fr: boolean }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-[10px] font-black tracking-widest uppercase text-primary">{titre}</h3>
      {lignes.map(([t, l]) => (
        <div key={l[1]} className="flex items-center gap-2">
          <div className="flex flex-wrap gap-1 shrink-0 w-[8.5rem] sm:w-[9.5rem]">
            {t.map(x => <Touche key={x} t={x} />)}
          </div>
          <span className="text-xs text-muted-foreground leading-tight">{fr ? l[0] : l[1]}</span>
        </div>
      ))}
    </div>
  );
}

export function AideManette() {
  const [ouverte, setOuverte] = useState(false);
  useEffect(() => ecouterAideManette(setOuverte), []);
  useEffect(() => {
    if (!ouverte) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' && e.isTrusted) montrerAideManette(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ouverte]);
  const fr = SprinterApp.N.getLang() === 'fr';

  return (
    <AnimatePresence>
      {ouverte && (
        <motion.div {...VOILE} onClick={() => montrerAideManette(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/75 backdrop-blur-sm
                     pointer-events-auto px-[max(env(safe-area-inset-left),1rem)] py-4">
          <motion.div {...PANNEAU} role="dialog" aria-modal="true" aria-labelledby="aide-manette-titre"
            className="w-full max-w-2xl max-h-full overflow-y-auto rounded-2xl border border-white/10 bg-card/95
                       p-4 sm:p-6 shadow-2xl flex flex-col gap-4">
            <div>
              <h2 id="aide-manette-titre"
                className="text-xl sm:text-2xl font-black font-display tracking-tight uppercase text-foreground">
                {fr ? 'Manette connectée' : 'Controller connected'}
              </h2>
              <p className="text-xs text-muted-foreground">
                {fr ? 'Voici tes boutons. Appuie sur n’importe lequel pour jouer.'
                    : 'Here are your buttons. Press any of them to play.'}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Bloc titre={fr ? 'En course' : 'Racing'} lignes={COURSE} fr={fr} />
              <Bloc titre={fr ? 'Dans les menus' : 'In menus'} lignes={MENUS} fr={fr} />
            </div>
            <Bloc titre={fr ? 'Sauts, ville, poids' : 'Jumps, town, shot put'} lignes={AILLEURS} fr={fr} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
