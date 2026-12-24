import React from 'react';
import { SprinterApp } from '@/game/engine';
import { PHASES, type Phase } from '@/game/tuto-phases';
import type { Discipline } from '@/game/tuto-ouvert';

/**
 * LES PHASES DE L'EPREUVE, dans l'ordre, comme des fleches qui se suivent : celle ou sert le geste est allumee, en
 * grand ; les autres disent ce qui vient avant et apres. `tout` les allume toutes. Chaque case prend la place de son mot.
 * En paysage, la hauteur manque : il remonte sous la barre de progression, a cote de la croix. Il ne prend aucun appui,
 * sinon sa marge, meme vide, couvrirait la croix.
 */
export function BandeauPhases({ discipline, ici, demo }: { discipline: Discipline; ici: Phase; demo: boolean }) {
  const { N } = SprinterApp;
  const noms = PHASES[discipline], tout = ici === 'tout', plein = demo ? 'bg-cyan-300 text-black' : 'bg-primary text-black';
  return (
    <div data-ph={tout ? 'tout' : noms[ici]} className="pointer-events-none relative w-full max-w-lg mx-auto shrink-0 mt-4 portrait:[@media(max-height:620px)]:mt-2 landscape:-mt-6 landscape:pr-12 flex">
      {noms.map((nom, i) => {
        const la = i === ici;
        return (
          <div key={nom} aria-current={la || tout ? 'step' : undefined} style={{ clipPath: FLECHE(i === 0, i === noms.length - 1), marginLeft: i ? -5 : 0 }}
            className={`h-10 portrait:[@media(max-height:620px)]:h-8 landscape:h-6 basis-[min-content] flex items-center justify-center text-center uppercase font-black font-display leading-[1.05]
              ${i ? 'pl-3' : 'pl-2'} ${i === noms.length - 1 ? 'pr-2' : 'pr-2.5'}
              ${la ? `grow-[2] text-[15px] max-[350px]:text-[13px] landscape:text-sm ${plein}`
                : `grow text-[9px] max-[350px]:text-[8px] ${tout ? plein : 'bg-[#1b1f2b] text-white/70'}`}`}>
            {N.t(nom)}
          </div>
        );
      })}
    </div>
  );
}

const FLECHE = (debut: boolean, bout: boolean) =>
  `polygon(0 0, ${bout ? '100% 0, 100% 100%' : 'calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%'}, 0 100%${debut ? '' : ', 9px 50%'})`;
