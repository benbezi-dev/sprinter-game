// MON ATHLETE (24/12/2026) : son corps, ses quatre qualites, et neuf sujets. Toucher un sujet l'ouvre par-dessus, avec sa
// fleche retour ; rien a faire defiler tant qu'on n'a rien ouvert.
import React, { useState } from 'react';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { dans } from '@/game/athlete/mots';
import { AthleteEnScene, DecorStade, POSES, Retour, useEcran } from './CarriereClair';

export type Sujet = { id: string; icone: LucideIcon; couleur: string; nom: string; valeur: string; alerte?: boolean; contenu: () => React.ReactNode };
export type Qualite = { nom: string; v: number; couleur: string };

export function EcranAthlete({ nom, sous, look, secours, qualites, sujets, fermer }: {
  nom: string; sous: string; look: any; secours: React.ReactNode; qualites: Qualite[]; sujets: Sujet[]; fermer: () => void;
}) {
  const [ouvert, setOuvert] = useState<string | null>(null);
  const { large, h } = useEcran();
  const s = sujets.find(x => x.id === ouvert);
  return (
    <div className="cc-ecran z-10">
      <DecorStade />
      <AthleteEnScene look={look} pose={POSES.pret} x={large ? -0.24 : 0} y={large ? 0 : h < 700 ? -0.17 : -0.15} secours={secours}
        plan={{ vise: [0, 1, 0], dist: large ? 5.6 : h < 700 ? 8.4 : 7.4, angle: -0.2, plongee: -0.05, champ: 25 }} />
      <div className="absolute z-[2] left-[max(12px,env(safe-area-inset-left))] top-[max(10px,env(safe-area-inset-top))] flex items-start gap-3">
        <button onClick={fermer} aria-label={dans(['Retour en ville', 'Back to town'])} className="cc-rond"><ArrowLeft size={21} strokeWidth={3} /></button>
        <div className="max-w-[34vw]"><h2 className="cc-titre text-[25px] truncate pr-1">{nom}</h2><p className="cc-sous text-[13px] leading-tight">{sous}</p></div>
      </div>
      <div className="cc-panneau cc-cote cc-vient z-[2]">
        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-1 mb-2.5">
          {qualites.map(q => (
            <div key={q.nom} style={{ ['--c' as any]: q.couleur }}>
              <span className="flex justify-between items-baseline text-[13px] font-bold"><span>{q.nom}</span><b className="font-black text-[16px] tabular-nums">{Math.floor(q.v)}</b></span>
              <span className="cc-barre block"><u style={{ width: `${Math.min(100, q.v)}%` }} /></span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {sujets.map((x, i) => (
            <button key={x.id} onClick={() => setOuvert(x.id)} className="cc-carte cc-tuile cc-vient" style={{ ['--c' as any]: x.couleur, ['--i' as any]: i }}>
              <span className="cc-pastille"><x.icone size={17} strokeWidth={2.6} /></span>
              <b>{x.nom}</b><i>{x.valeur}</i>{x.alerte && <em aria-label={dans(['À voir', 'Check this'])} />}
            </button>
          ))}
        </div>
      </div>
      {/* le detail prend la place du panneau : le visage reste visible au-dessus */}
      {s && (
        <div className="cc-panneau cc-cote carriere-clair cc-vient z-[3] flex flex-col max-h-[72%] landscape:max-h-none" role="dialog" aria-label={s.nom}>
          <Retour titre={s.nom} onClick={() => setOuvert(null)} />
          <div className="overflow-y-auto min-h-0 landscape:flex-1 flex flex-col gap-2 pb-2">{s.contenu()}</div>
        </div>
      )}
    </div>
  );
}
