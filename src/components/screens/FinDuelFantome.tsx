import React, { useState } from 'react';
import { Ghost, RotateCcw, Swords } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import type { DefiFantome } from '@/game/sauts-classement';
import { EnvoiFantomeConcours } from './FantomeConcours';

/**
 * L'APRES-DUEL DE JUMPER (22/12/2026), celui de Sprinter.
 *
 * L'auteur : « il n'y a pas le meme menu d'apres course comme dans Sprinter
 * [...] ne donne pas de revanche et casse le mecanisme ». L'ecran s'arretait
 * sur les marques et un retour. Il suit maintenant OneShotEndScreen : l'issue
 * et l'ecart, la carte du duel, les marques, DEFIER A NOUVEAU (les sauts qu'on
 * vient de faire partent chez l'adversaire), RECOMMENCER, QUI D'AUTRE ?.
 *
 * La regle de la revanche est la meme : le resultat du defi est definitif ;
 * perdu, on ressaute contre les memes fantomes, et le defi ne repart chez
 * l'adversaire, tout seul, que si on l'a battu.
 */

/** Les sauts a envoyer : ceux de la reponse, puis ceux de chaque reprise. */
export type Sauts = { essais: number[]; traces: (number[][] | null)[] };

/** Les mots de Sprinter (piques.ts) qui valent aussi pour un saut : ni chrono, ni
    course, ni ligne d'arrivee. Tires du code du defi, donc toujours les memes. */
const BOOSTS = ['boost_1', 'boost_5'];
const PIQUES = ['pique_0', 'pique_2', 'pique_4', 'pique_9', 'pique_10', 'pique_14', 'pique_15'];
const tirer = (mots: string[], graine: string) => mots[[...graine].reduce((n, c) => n + c.charCodeAt(0), 0) % mots.length];

/** Le saut a rejouer pour le meilleur essai ; vide s'il n'a pas ete enregistre. */
const traceDuMeilleur = ({ essais, traces }: Sauts) => traces[essais.indexOf(Math.max(...essais))] ?? [];

export function FinDuelFantome({ defi, officiel, sauts, reprise, metres, tableau, onRejouer, onQuitter }: {
  defi: DefiFantome;
  /** Ma meilleure marque retenue par le defi, en centimetres. */
  officiel: number;
  /** Les derniers sauts faits ici ; absents quand on rouvre un duel ancien. */
  sauts: Sauts | null;
  /** Ces sauts sont une reprise, pas la reponse officielle. */
  reprise: boolean;
  metres: (cm: number) => string;
  tableau: (marques: number[]) => React.ReactNode;
  onRejouer: () => void; onQuitter: () => void;
}) {
  const { N } = SprinterApp;
  // QUI D'AUTRE ? : le meme envoi, sans l'adversaire, la liste deja ouverte.
  const [autre, chercher] = useState(false);
  const cm = reprise && sauts ? Math.max(...sauts.essais) : officiel;
  const gagne = cm > defi.cible, nul = cm === defi.cible;
  const revanche = reprise && officiel <= defi.cible;
  const ton = gagne ? 'text-primary' : nul ? 'text-foreground' : 'text-destructive';
  const peutEnvoyer = !!sauts && Math.max(...sauts.essais) > 0 && traceDuMeilleur(sauts).length > 1;
  // Battu, on ne lui renvoie pas des sauts qu'il a deja battus : c'est la
  // revanche qui s'en charge. Ils peuvent partir chez quelqu'un d'autre.
  const versRival = !autre && (gagne || nul);

  return <>
    <div className="text-center flex flex-col gap-1">
      <h2 className={`font-black font-display tracking-tight uppercase text-3xl md:text-5xl ${ton}`}>
        {N.t(revanche ? (gagne ? 'sf_revanche_gagnee' : 'duel_revanche_ratee_titre')
          : gagne ? 'challenge_won' : nul ? 'duel_tie' : 'challenge_lost')}
      </h2>
      {cm > 0 && !nul && <p className="text-xs md:text-sm font-bold tracking-widest text-cyan-300 uppercase">
        {N.t('sf_ecart', { m: metres(Math.abs(cm - defi.cible)) })}
      </p>}
    </div>

    <div className={`w-full rounded-2xl border px-4 py-3 flex flex-col items-center gap-1.5 text-center
      ${gagne ? 'border-primary/50 bg-primary/10' : nul ? 'border-white/20 bg-white/5' : 'border-destructive/50 bg-destructive/10'}`}>
      <span className={`flex items-center gap-2 font-black font-display tracking-tight uppercase text-lg md:text-2xl ${ton}`}>
        <Swords className="w-4 h-4" />{N.t(gagne ? 'duel_won' : nul ? 'duel_tie' : 'duel_lost')}
      </span>
      {gagne && <p className="text-sm font-semibold text-primary leading-snug">{N.t(tirer(BOOSTS, defi.code))}</p>}
      {!gagne && !nul && !reprise && <p className="text-sm text-foreground leading-snug">« {N.t(tirer(PIQUES, defi.code))} »</p>}
      {revanche && !gagne && <p className="text-xs text-amber-300/90 leading-snug">
        {N.t('sf_revanche_ratee', { m: metres(defi.cible), n: defi.nom })}</p>}
      {!gagne && <button onClick={onRejouer}
        className="mt-1 px-5 py-2.5 rounded-xl font-black font-display tracking-widest text-background bg-primary hover:bg-primary/90 transition-colors flex flex-col items-center leading-tight text-sm">
        {N.t('duel_revanche')}
        <span className="font-sans font-normal text-[10px] tracking-normal opacity-80">{N.t('sf_revanche_sous')}</span>
      </button>}
      <span className="text-[10px] md:text-xs text-muted-foreground">
        {N.t('duel_vs', { n: defi.nom })} · {reprise ? N.t('sf_officiel', { m: officiel ? metres(officiel) : 'X' }) : N.t('duel_final')}
      </span>
    </div>

    <div className="w-full bg-card/60 border border-white/10 rounded-2xl p-3 flex flex-col gap-2">
      <div className="flex justify-between gap-2 text-xs font-bold tracking-wide text-muted-foreground">
        <span>{N.t('disc_' + defi.epreuve)}</span><span>{N.t(defi.format === 1 ? 'sf_un' : 'sf_trois')}</span>
      </div>
      <div className="flex justify-between items-center font-bold">
        <span className="tracking-widest uppercase text-sm">{N.t('you_label')}</span>
        <span className="font-mono font-black text-xl text-primary">{cm ? metres(cm) : 'X'}</span>
      </div>
      {tableau(sauts?.essais ?? defi.resultats.find(r => r.moi)?.essais ?? [officiel])}
      <div className="flex justify-between items-center gap-2 font-bold text-cyan-300">
        <span className="tracking-widest uppercase text-sm min-w-0 flex items-center gap-2">
          <Ghost className="w-4 h-4 shrink-0" /><span className="truncate">{defi.nom}</span>
        </span>
        <span className="font-mono font-black text-xl shrink-0">{metres(defi.cible)}</span>
      </div>
      {tableau(defi.marques)}
    </div>

    {/* DEFIER A NOUVEAU : ces sauts-la, chez lui. Une revanche gagnee part toute seule. */}
    {peutEnvoyer && <EnvoiFantomeConcours key={autre ? 'autre' : 'rival'}
      epreuve={defi.epreuve} essais={sauts!.essais} trace={traceDuMeilleur(sauts!)} traces={sauts!.traces}
      rival={versRival ? defi.nom : undefined} choisirDAbord={autre} auto={versRival && revanche && gagne}
      titre={versRival ? N.t('challenge_rematch') : undefined} bouton={versRival ? N.t('challenge_rematch') : undefined}
      sous={!versRival ? undefined : N.t(gagne ? 'sf_rendre_gagne' : 'sf_rendre')} />}

    <button onClick={onRejouer}
      className="w-full py-3 md:py-4 rounded-xl font-black font-display text-base sm:text-lg md:text-xl tracking-widest text-background bg-emerald-400 hover:bg-emerald-300 transition-all border-b-4 border-emerald-600 active:border-b-0 active:translate-y-1 flex flex-col items-center leading-tight gap-0.5">
      <span className="flex items-center gap-2"><RotateCcw className="w-4 h-4" />{N.t('os_rejouer')}</span>
      <span className="font-sans font-normal text-[10px] md:text-xs tracking-normal opacity-80">{N.t('os_rejouer_fantome_sub', { n: defi.nom })}</span>
    </button>
    {peutEnvoyer && !autre && <button onClick={() => chercher(true)}
      className="w-full py-3 md:py-4 rounded-xl font-black font-display text-base sm:text-lg md:text-xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 flex flex-col items-center leading-tight gap-0.5">
      <span className="flex items-center gap-2"><Swords className="w-4 h-4" />{N.t('relance_gagne_2')}</span>
      <span className="font-sans font-normal text-[10px] md:text-xs tracking-normal opacity-80">{N.t('relance_gagne_2_sub')}</span>
    </button>}
    <button onClick={onQuitter}
      className="w-full py-3 md:py-4 rounded-xl font-bold tracking-widest text-foreground bg-secondary hover:bg-secondary/80 transition-all border-b-4 border-black active:border-b-0 active:translate-y-1">
      {N.t('sj_terminer')}
    </button>
  </>;
}
