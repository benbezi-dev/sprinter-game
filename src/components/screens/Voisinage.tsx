import React, { useState } from 'react';
import { type Athlete } from '@/game/athlete/regles';
import { dans } from '@/game/athlete/mots';
import {
  VOISINS,
  QUARTIER,
  type VoisinId,
  choixQuartier,
  lienQuartier,
  OPTIONS_SOCIALES,
  relation,
  voirVoisin,
  type InteractionQuartier,
} from '@/game/athlete/quartier';

export function Voisinage({ a, ouvrir }: { a: Athlete; ouvrir: (id: VoisinId) => void }) {
  const connus = QUARTIER.filter((id) => relation(a, id).rencontres);
  return (
    <section className="cc-carte mx-3 mb-2 p-3 text-white">
      <h3 className="cc-etiquette">
        {dans(['Mon quartier', 'My neighbourhood'])} · {connus.length}/{QUARTIER.length}
      </h3>
      {!connus.length && (
        <p className="text-[13.5px] font-medium leading-snug mt-1 text-white/65">
          {dans(['Parle aux passants dans la rue pour garder le contact.', 'Talk to people in town to stay in touch.'])}
        </p>
      )}
      {connus.map((id) => (
        <button
          key={id}
          onClick={() => ouvrir(id)}
          className="w-full py-2.5 flex items-center justify-between text-left text-[13.5px] leading-snug border-b border-white/10 last:border-0"
        >
          <span>
            <b>{VOISINS[id].nom}</b> · {dans(VOISINS[id].metier)}
            <br />
            {dans(lienQuartier(a, id))}
          </span>
          <b className="font-black text-[var(--vert-texte,#63e7a5)]">{relation(a, id).affinite} ›</b>
        </button>
      ))}
    </section>
  );
}

export function RencontreVoisin({
  a,
  id,
  changer,
  partir,
}: {
  a: Athlete;
  id: VoisinId;
  changer: (f: () => void) => void;
  partir: () => void;
}) {
  const [reponse, texte] = useState<[string, string]>(['Salut !', 'Hi!']);
  const [confirmer, setConfirmer] = useState<InteractionQuartier | null>(null);
  const v = VOISINS[id],
    r = relation(a, id);
  const action = (x: InteractionQuartier) => {
    if (['mariage', 'rupture', 'couple', 'dispute'].includes(x) && confirmer !== x) {
      setConfirmer(x);
      return;
    }
    setConfirmer(null);
    changer(() => texte(voirVoisin(a, id, x)));
    if (x === 'balade' && a.accompagnant === id) partir();
  };
  return (
    <div className="flex flex-col gap-3 text-white">
      <div className="flex justify-between items-center text-xs">
        <strong>{dans(lienQuartier(a, id))}</strong>
        <span>
          {dans(['Affinité', 'Affinity'])} · {r.affinite}/100
        </span>
      </div>
      <div className="h-1 rounded-full bg-white/10">
        <div className="h-full rounded-full bg-[#63e7a5]" style={{ width: Math.max(0, r.affinite) + '%' }} />
      </div>
      <div
        className="self-start rounded-2xl rounded-tl-none bg-[#fff] text-[#10251c] px-4 py-3 text-sm font-bold"
        aria-live="polite"
      >
        {dans(reponse)}
      </div>
      {r.souvenir && (
        <p className="text-xs text-white/80">
          {dans(['Dernière sortie ensemble', 'Last outing together'])} · {r.souvenir.lieu}
        </p>
      )}
      {a.accompagnant === id && (
        <p className="text-xs">
          {Math.floor(a.pasEnsemble ?? 0)} m ·{' '}
          {dans([
            'Marchez 60 m puis terminez la balade pour gagner 12 points. Une sortie ensemble rapporte 6 points de plus. Chaque bonus vaut une fois par jour.',
            'Walk 60 m and end the walk for 12 points. Go out together for another 6 points. Each bonus applies once a day.',
          ])}
        </p>
      )}
      {!r.dispute && v.age >= 18 && (a.age ?? 14) >= 18 && !r.maries && (!a.couple || a.couple === id) && (
        <p className="text-xs text-white/70">
          {r.ensemble === undefined
            ? dans([
                'Rendez-vous à 55 d’affinité après quatre jours de discussion.',
                'Date at 55 affinity after chatting on four days.',
              ])
            : dans([
                'Mariage possible à 85 après quatre semaines de couple.',
                'Marriage at 85 after four weeks together.',
              ])}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        {(confirmer ? [confirmer] : choixQuartier(a, id)).map((x) => (
          <button
            key={x}
            className={
              'rounded-xl text-xs font-bold px-3 py-3 ' +
              (x === 'dispute' || x === 'rupture' ? 'text-red-200 bg-red-500/15' : 'bg-emerald-300/15 text-emerald-100')
            }
            onClick={() => action(x)}
          >
            {confirmer ? dans(['Confirmer', 'Confirm']) + ' · ' : ''}
            {dans(OPTIONS_SOCIALES[x])}
          </button>
        ))}
        {confirmer && <button onClick={() => setConfirmer(null)}>{dans(['Annuler', 'Cancel'])}</button>}
      </div>
    </div>
  );
}
