import React, { useEffect, useState } from 'react';
import { Swords } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { conclureDuel, type DuelSaut } from '@/game/sauts-classement';
import type { EpreuveSaut } from '@/game/sauts-partie';

function metres(cm: number) {
  return (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') + ' m';
}

export function CibleDuel({ duel }: { duel: DuelSaut }) {
  return <div className="flex items-center gap-2 rounded-lg py-2 px-3 text-xs bg-black/80 border border-primary/30">
    <Swords size={14} className="text-primary" />
    <strong className="truncate max-w-[28vw]">{duel.rival}</strong>
    <span className="font-bold text-primary font-mono">{metres(duel.cible)}</span>
  </div>;
}

export function FinDuel({ duel, epreuve, essais, quitter, children }: {
  duel: DuelSaut; epreuve: EpreuveSaut; essais: number[]; quitter: () => void;
  /** Le fantome du duel, a envoyer au rival (FantomeConcours) : Sprinter le fait. */
  children?: React.ReactNode;
}) {
  const { N } = SprinterApp;
  const [etat, sauver] = useState<'envoi' | 'ok' | 'erreur'>('envoi');
  const [motif, expliquer] = useState('saut_indisponible');
  const [tentative, reessayer] = useState(0);
  const [marques] = useState(essais);
  const meilleur = Math.max(...marques);
  useEffect(() => {
    let actif = true;
    sauver('envoi');
    conclureDuel(epreuve, duel, marques).then(() => { if (actif) sauver('ok'); })
      .catch((e: unknown) => {
        if (!actif) return;
        expliquer(e instanceof Error && e.message.startsWith('saut_') ? e.message : 'saut_indisponible');
        sauver('erreur');
      });
    return () => { actif = false; };
  }, [duel, epreuve, marques, tentative]);

  return <div className="w-[min(94vw,23rem)] flex flex-col gap-3 text-center p-5 rounded-2xl bg-[#090e18]/95 border border-primary/30">
    <p className="text-xs tracking-widest">{N.t('disc_' + epreuve)}</p>
    <h2 className="font-display font-black text-primary text-3xl">
      {N.t(meilleur > duel.cible ? 'saut_gagne_duel' : meilleur === duel.cible ? 'saut_nul_duel' : 'saut_perdu_duel')}
    </h2>
    <p className="flex justify-between font-bold"><span>{N.t('you')}</span><span>{meilleur ? metres(meilleur) : N.t('saut_nm')}</span></p>
    <p className="flex justify-between"><span className="truncate">{duel.rival}</span><span>{metres(duel.cible)}</span></p>
    <div aria-live="polite" className="text-xs text-white/70">
      {etat === 'erreur'
        ? <button className="p-2" onClick={() => reessayer(t => t + 1)}>{N.t(motif)} <strong className="text-primary">{N.t('saut_reessayer')}</strong></button>
        : N.t(etat === 'ok' ? 'saut_resultat_ok' : 'saut_envoi')}
    </div>
    {children}
    <button className="bg-primary text-background font-bold rounded-xl py-3" onClick={quitter}>{N.t('close')}</button>
  </div>;
}
