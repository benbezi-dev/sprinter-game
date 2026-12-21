import React, { useEffect, useRef, useState } from 'react';
import { Check, Gauge, Mountain, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { MODES, niveauGraphique, type ModeGraphique } from '@/game/athlete/graphismes';
import { dans } from '@/game/athlete/mots';

const choix = {
  auto: { nom: ['Auto', 'Auto'], icone: Sparkles },
  fluide: { nom: ['Fluide', 'Smooth'], icone: Gauge },
  equilibre: { nom: ['Équilibré', 'Balanced'], icone: SlidersHorizontal },
  detaille: { nom: ['Détaillé', 'Detailed'], icone: Mountain },
} satisfies Record<ModeGraphique, {nom: [string, string]; icone: typeof Check}>;

export function GraphismesCarriere({ actuel, fermer, appliquer }: {
  actuel: ModeGraphique; fermer: () => void; appliquer: (mode: ModeGraphique) => void;
}) {
  const [mode, changer] = useState(actuel);
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = boite.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const auto = dans(choix[niveauGraphique('auto')].nom);
  const descriptions: Record<ModeGraphique, string> = {
    auto: dans([`Profil conseillé sur cet appareil · ${auto}`, `Suggested on this device · ${auto}`]),
    fluide: dans(['Moins de pixels et sans lissage pour économiser la mémoire.', 'Fewer pixels and no anti-aliasing to save memory.']),
    equilibre: dans(['Contours lissés et résolution intermédiaire.', 'Smooth edges and medium resolution.']),
    detaille: dans(['Résolution élevée et ombres plus précises.', 'Higher resolution and sharper shadows.']),
  };
  return (
    <dialog ref={boite} aria-labelledby="titre-graphismes" onCancel={fermer}
      className="fixed m-auto w-[min(92vw,410px)] max-h-[88dvh] rounded-3xl bg-[#fff9e9] text-[#122342] p-5 shadow-2xl backdrop:bg-[#101b36]/55 overflow-y-auto">
      <div className="flex items-center justify-between">
        <h2 id="titre-graphismes" className="font-display font-black text-xl italic">{dans(['Graphismes', 'Graphics'])}</h2>
        <button onClick={fermer} aria-label={dans(['Fermer', 'Close'])} className="grid place-items-center size-11 rounded-full bg-[#122342]/5"><X size={20}/></button>
      </div>
      <fieldset className="flex flex-col gap-2 my-3">
        {MODES.map(m => {
          const { icone: Icone, nom } = choix[m];
          return <label key={m} className={`cursor-pointer flex items-center gap-3 p-3 rounded-2xl border-2 focus-within:ring-2 focus-within:ring-blue-500 ${mode===m ? 'bg-[#122342] border-[#122342] text-white' : 'bg-white/75 border-[#122342]/10'}`}>
            <input type="radio" name="graphismes" value={m} checked={mode===m} onChange={()=>changer(m)} className="sr-only" aria-label={dans(nom)}/>
            <Icone size={21} className={mode===m ? 'text-amber-300' : 'text-[#247969]'}/>
            <span className="flex-1"><strong className="block text-sm">{dans(nom)}</strong>
              <span className="block text-xs leading-snug opacity-85">{descriptions[m]}</span></span>
            {mode===m && <Check size={18} className="text-amber-300"/>}
          </label>;
        })}
      </fieldset>
      <p className="text-xs leading-relaxed mb-4">{dans(['Même ville, mêmes personnages. La résolution s’ajuste si le jeu ralentit.', 'Same town and characters. Resolution adjusts if the game slows down.'])}</p>
      <button onClick={()=>appliquer(mode)} className="w-full rounded-full bg-[#ffce3d] py-3 font-black text-sm">
        {mode===actuel ? dans(['Retour au jeu','Back to game']) : dans(['Appliquer','Apply'])}
      </button>
    </dialog>
  );
}
