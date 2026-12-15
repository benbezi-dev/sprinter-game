import React from 'react';
import { Trophy } from 'lucide-react';
import { SprinterApp } from '@/game/engine';

export function OptionTournoi({ tournoi, tournoiPossible, changer, aide, minimum }: {
  tournoi: boolean; tournoiPossible: boolean; changer: (oui: boolean) => void; aide: string; minimum: string;
}) {
  const { N } = SprinterApp;
  return (
    <button
      onClick={() => changer(!tournoi)}
      disabled={!tournoiPossible}
      aria-pressed={tournoi && tournoiPossible}
      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition-colors
        disabled:opacity-40 disabled:pointer-events-none
        ${tournoi && tournoiPossible
          ? 'bg-primary/10 border-primary/50'
          : 'bg-black/30 border-white/10 hover:bg-white/5'}`}
    >
      <Trophy className={`w-4 h-4 shrink-0 ${tournoi && tournoiPossible ? 'text-primary' : 'text-muted-foreground'}`} />
      <span className="flex-1 min-w-0 flex flex-col">
        <span className={`text-[10px] font-bold tracking-widest
          ${tournoi && tournoiPossible ? 'text-primary' : 'text-foreground'}`}>
          {N.t('tournoi_titre')}
        </span>
        <span className="text-[9px] text-muted-foreground leading-snug">
          {tournoiPossible ? aide : minimum}
        </span>
      </span>
      {/* L'interrupteur lui-meme : il dit l'etat sans qu'on ait a lire. */}
      <span className={`relative shrink-0 w-8 h-[18px] rounded-full transition-colors
        ${tournoi && tournoiPossible ? 'bg-primary' : 'bg-white/15'}`}>
        <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all
          ${tournoi && tournoiPossible ? 'left-[16px]' : 'left-[2px]'}`} />
      </span>
    </button>
  );
}
