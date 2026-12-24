import { getDeviceId } from '@/game/leaderboard';
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  acheterBenbedollars,
  HEURES_SOMMET,
  intervenant,
  finDeuxCycles,
  changeRestant,
  TAUX_CHANGE,
  LOTS_CARRIERE,
  plafondEffectif,
  soldeCarriere,
  type Athlete,
} from '@/game/athlete/regles';
import { dans } from '@/game/athlete/mots';

type Props = { a: Athlete; changer: (f: () => void) => void };

export function Portefeuille({ a, changer }: Props) {
  const [choix, setChoix] = useState(0);
  return (
    <section className="p-3 bg-[var(--bourse,#172f31)] rounded-2xl border border-[#f5c54255] flex flex-col gap-2 text-white">
      <div className="flex items-center justify-between gap-2">
        <strong className="text-sm">Benbedollars · {dans(['Carrière', 'Career'])}</strong>
        <b className="text-[var(--or-texte,#f5c542)] tabular-nums">{soldeCarriere(a)} B$</b>
      </div>
      <p className="text-xs text-white/75">
        {dans([
          'Pour les trajets et les accélérations. Échange tes Benbecoins (BC). Aucun paiement réel.',
          'For travel and speed-ups. Use career Benbecoins (BC). No real payment.',
        ])}
      </p>
      <div className="text-xs">
        {a.argent} BC · {changeRestant(a)} {dans(['B$ encore disponibles aujourd’hui', 'B$ left to exchange today'])}
      </div>
      {choix ? (
        <div className="flex gap-2">
          <button
            className="flex-1 rounded-xl p-3 text-xs bg-[#f5c542] font-bold text-black"
            disabled={a.argent < choix * TAUX_CHANGE || choix > changeRestant(a)}
            onClick={() => {
              changer(() => acheterBenbedollars(a, choix, Date.now(), getDeviceId()));
              setChoix(0);
            }}
          >
            {dans(['Confirmer', 'Confirm'])} · {choix * TAUX_CHANGE} BC → {choix} B$
          </button>
          <button className="px-2 text-xs" onClick={() => setChoix(0)}>
            {dans(['Annuler', 'Cancel'])}
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          {LOTS_CARRIERE.map((n) => (
            <button
              key={n}
              className="flex-1 rounded-xl bg-white/10 py-2 text-xs font-bold disabled:opacity-40"
              disabled={a.argent < n * TAUX_CHANGE || n > changeRestant(a)}
              onClick={() => setChoix(n)}
            >
              +{n} B$
              <br />
              {n * TAUX_CHANGE} BC
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

export function CoachSemaine({ a }: { a: Athlete }) {
  const c = intervenant(a);
  return (
    <div className="bg-[var(--carte,rgba(255,255,255,0.065))] rounded-xl px-3 py-2 text-white flex flex-col gap-1">
      <div className="flex items-center gap-2 justify-between text-xs font-bold">
        <span>
          {dans(['Coach invité', 'Guest coach'])} · {c.nom}
        </span>
        <span className="text-[var(--or-texte,#f5c542)]">
          {dans(c.rang)} +{c.bonus} %
        </span>
      </div>
      <div className="text-[11px] text-white/70">
        {dans(['Gains de la semaine', 'Weekly gains'])} · {dans(['Plafond actuel', 'Current cap'])} {plafondEffectif(a)}{' '}
        / 100
      </div>
    </div>
  );
}

export function Rythme({ a }: { a: Athlete }) {
  const jours = Math.max(0, Math.ceil((finDeuxCycles(a.nee ?? Date.now()) - Date.now()) / 86400000));
  return (
    <div className="text-[11px] text-white/75">
      {dans(['Objectif de progression', 'Progress target'])} · {jours}{' '}
      {dans(['jours restants sur 2 cycles', 'days left in 2 cycles'])} · {((a.secondesActives ?? 0) / 3600).toFixed(1)}/
      {HEURES_SOMMET} h
      {a.age === 29 && (jours > 0 || (a.secondesActives ?? 0) < HEURES_SOMMET * 3600) && (
        <p className="text-amber-200">
          {dans([
            'Ton âge reste à 29 ans jusqu’à la fin des deux cycles et des 100 h de jeu actif.',
            'You stay 29 until both cycles and 100 active hours are complete.',
          ])}
        </p>
      )}
      <p>
        {dans([
          'Les deux compteurs et le niveau sportif déterminent le plafond. Les B$ ne le modifient pas.',
          'Both counters and your competition level set the cap. B$ cannot raise it.',
        ])}
      </p>
    </div>
  );
}

// Cartons documentaires, sans portrait ni dialogue attribué au coach.
// https://valdereuil-ac.fr/team/pierre-grondin/
// https://www.valdereuil.fr/actualites/meba-mickael-zeze-un-rolivalois-qui-rentre-dans-lhistoire
export function RencontreCoach({ suite }: { suite: () => void }) {
  const [plan, setPlan] = useState(0);
  const textes: [string, string][] = [
    [
      'Au Val-de-Reuil AC, cet ancien athlète régional entraîne les sprinteurs et les spécialistes des sauts horizontaux.',
      'A former regional athlete, he coaches sprinting and horizontal jumps at Val-de-Reuil AC.',
    ],
    [
      'Il a entraîné jusqu’au niveau international. C’est lui qui a fait découvrir la piste à Méba-Mickaël Zézé lors d’une rencontre scolaire.',
      'He has coached at international level. He introduced Méba-Mickaël Zézé to athletics at a school meet.',
    ],
    [
      'En 2022, Zézé a signé 9 s 99 sur 100 m et 19 s 97 sur 200 m. À toi de travailler tes appuis cette semaine.',
      'In 2022, Zézé ran 9.99 in the 100 m and 19.97 in the 200 m. Now it’s your turn to work on your stride.',
    ],
  ];
  useEffect(() => {
    if (plan >= 2) return;
    const id = setTimeout(() => setPlan(plan + 1), 5400);
    return () => clearTimeout(id);
  }, [plan]);
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pierre Grondin"
      className="fixed inset-0 z-[120] bg-[#061926] flex items-center justify-center text-white overflow-auto px-6 py-3"
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          initial={{ x: '-10%' }}
          animate={{ x: '5%' }}
          transition={{ duration: 15, ease: 'linear' }}
          className="absolute -inset-x-1/4 inset-y-0"
          style={{ background: 'repeating-linear-gradient(117deg,#a24431 0px,#bb5036 78px,#ffeeaa 79px,#ffeeaa 81px)' }}
        />
        <div
          className="absolute inset-0"
          style={{ background: 'linear-gradient(100deg,#041828 5%,#061926ea 49%,#06192644)' }}
        />
      </div>
      <div className="relative w-full max-w-2xl my-auto">
        <p className="text-[#ffdb71] font-black text-xs tracking-[.18em] uppercase">
          {dans(['Coach légendaire · Val-de-Reuil', 'Legendary coach · Val-de-Reuil'])}
        </p>
        <h2 className="font-display font-black text-[clamp(34px,7vw,72px)] uppercase leading-none my-3">
          Pierre Grondin
        </h2>
        <p className="text-[#79efbd] font-black text-sm mb-3">
          +20 % · {dans(['Gains à l’entraînement cette semaine', 'Training gains this week'])}
        </p>
        <p className="text-base max-w-lg min-h-24" aria-live="polite">
          {dans(textes[plan])}
        </p>
        <div className="flex items-center gap-4 mt-2">
          <button
            autoFocus
            className="bg-white rounded-xl px-5 py-3 text-black font-bold"
            onClick={() => (plan === 2 ? suite() : setPlan(plan + 1))}
          >
            {plan === 2 ? dans(['S’entraîner', 'Train']) : dans(['Suite', 'Next']) + ' · ' + (plan + 1) + '/3'}
          </button>
          {plan < 2 && (
            <button onClick={suite} className="text-sm px-4 py-3">
              {dans(['Passer', 'Skip'])}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
