import React, { useState } from 'react';
import { Ghost, Home, RotateCcw, Swords } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { SERIE_OUVERTE } from '@/game/canal';
import { DUELS_OUVERTS, nomDiscipline } from '@/game/duels';
import { getSavedName } from '@/game/leaderboard';
import { boostSaut, piqueSaut } from '@/game/piques';
import type { DefiFantome } from '@/game/sauts-classement';
import { Approche, ComboBreak, Flamme, nomDuRang } from '@/components/Insignes';
import { EnvoiFantomeConcours } from './FantomeConcours';
import { LaisserUnMot } from './MotDuel';
import { PartageDuel } from './PartageDuel';

/**
 * L'APRES-DUEL DE JUMPER (22/12/2026), celui de Sprinter.
 *
 * L'auteur : « il n'y a pas le meme menu d'apres course comme dans Sprinter
 * [...] ne donne pas de revanche et casse le mecanisme ». L'ecran s'arretait
 * sur les marques et un retour. Il suit maintenant OneShotEndScreen : l'issue
 * et l'ecart, la carte du duel, les marques, DEFIER A NOUVEAU (les sauts qu'on
 * vient de faire partent chez l'adversaire), RECOMMENCER, QUI D'AUTRE ?.
 *
 * Puis : « Le mot du vainqueur n'y est pas. Garde exactement les memes
 * mecanismes que sur Sprinter ». La rencontre est donc reglee par le serveur
 * comme un duel de Sprinter (worker/src/duel-sauts.js) : points, division,
 * serie, mot du vainqueur ; l'image et le replay sont ceux de Sprinter aussi.
 *
 * La regle de la revanche est la meme : le resultat du defi est definitif ;
 * perdu, on ressaute contre les memes fantomes, et le defi ne repart chez
 * l'adversaire, tout seul, que si on l'a battu.
 */

/** Les sauts a envoyer : ceux de la reponse, puis ceux de chaque reprise. */
export type Sauts = { essais: number[]; traces: (number[][] | null)[] };

/** Le saut a rejouer pour le meilleur essai ; vide s'il n'a pas ete enregistre. */
const traceDuMeilleur = ({ essais, traces }: Sauts) => traces[essais.indexOf(Math.max(...essais))] ?? [];

export function FinDuelFantome({ defi, officiel, sauts, reprise, record, metres, tableau, onRejouer, onQuitter }: {
  defi: DefiFantome;
  /** Ma meilleure marque retenue par le defi, en centimetres. */
  officiel: number;
  /** Les derniers sauts faits ici ; absents quand on rouvre un duel ancien. */
  sauts: Sauts | null;
  /** Ces sauts sont une reprise, pas la reponse officielle. */
  reprise: boolean;
  /** Mon record d'avant ces sauts, en metres : null s'il n'y en avait pas, absent si on ne sait pas. */
  record?: number | null;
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
  // Les points sont ceux de la reponse officielle : une reprise n'en rapporte pas.
  const duel = reprise ? null : defi.duel ?? null;
  const pb = record == null ? 0 : Math.round(record * 100);
  const nombre = (c: number) => metres(c).replace(' m', '');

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
      {typeof duel?.lp === 'number' && <div className="flex flex-col items-center gap-1">
        <span className="font-mono font-black text-2xl md:text-3xl tabular-nums text-foreground">
          {duel.lp > 0 ? '+' : ''}{duel.lp}
          <span className="text-xs font-normal ml-1 text-muted-foreground">{N.t('duel_lp')}</span>
        </span>
        {duel.rang && (duel.monte || duel.descend) &&
          <span className={`text-[10px] md:text-xs font-bold tracking-widest ${duel.monte ? 'text-emerald-400' : 'text-destructive'}`}>
            {N.t(duel.monte ? 'duel_promu' : 'duel_relegue', {
              r: nomDuRang(duel.rang.etage, duel.rang.division), e: nomDiscipline(duel.epreuve ?? defi.epreuve) })}
          </span>}
        {SERIE_OUVERTE && ((duel.serie ?? 0) >= 1
          ? <span className="flex items-center gap-2"><Flamme serie={duel.serie} taille="grand" /><Approche serie={duel.serie} /></span>
          : <ComboBreak serie={duel.serie_avant} />)}
      </div>}
      {gagne && <p className="text-sm font-semibold text-primary leading-snug">{boostSaut(defi.code)}</p>}
      {/* LE MOT DU VAINQUEUR : le meme champ, la meme voix, une seule fois par duel. */}
      {DUELS_OUVERTS && duel?.issue === 'opponent' && !duel.dit && <LaisserUnMot duel={duel.id} adversaire={defi.nom} />}
      {!gagne && !nul && !reprise && <p className="text-sm text-foreground leading-snug">« {piqueSaut(defi.code, defi.nom)} »</p>}
      {revanche && !gagne && <p className="text-xs text-amber-300/90 leading-snug">
        {N.t('sf_revanche_ratee', { m: metres(defi.cible), n: defi.nom })}</p>}
      {!gagne && <button onClick={onRejouer}
        className="mt-1 px-5 py-2.5 rounded-xl font-black font-display tracking-widest text-background bg-primary hover:bg-primary/90 transition-colors flex flex-col items-center leading-tight text-sm">
        {N.t('duel_revanche')}
        <span className="font-sans font-normal text-[10px] tracking-normal opacity-80">{N.t('sf_revanche_sous')}</span>
      </button>}
      <span className="text-[10px] md:text-xs text-muted-foreground">
        {N.t('duel_vs', { n: defi.nom })} · {reprise ? N.t('sf_officiel', { m: officiel ? metres(officiel) : 'X' }) : N.t(duel?.deja ? 'duel_seen' : 'duel_final')}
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
      {record !== undefined && cm > 0 && <p className={`text-[11px] text-center ${cm > pb ? 'text-primary font-bold' : 'text-muted-foreground'}`}>
        {cm > pb ? <>{N.t('pb_new')}{pb > 0 && <> · {N.t('sf_pb_gain', { n: nombre(cm - pb) })}</>}</>
          : <>{N.t('pb_mine')} {metres(pb)}{cm < pb && <> {N.t('sf_pb_manque', { n: nombre(pb - cm) })}</>}</>}
      </p>}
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

    <p className="text-center text-[10px] md:text-xs text-muted-foreground">
      {N.t('challenge_from', { n: defi.nom })} · <span className="font-mono">{defi.code}</span>
    </p>

    <PartageDuel avecFilm={!!sauts} course={cm > 0 ? { chronoMs: 0, epreuves: [defi.epreuve], sautCm: cm,
      nom: getSavedName() || undefined, fantomeNom: defi.nom, fantomeCm: defi.cible } : null} />

    <button onClick={onRejouer}
      className="w-full py-3 md:py-4 rounded-xl font-black font-display text-base sm:text-lg md:text-xl tracking-widest text-background bg-emerald-400 hover:bg-emerald-300 transition-all border-b-4 border-emerald-600 active:border-b-0 active:translate-y-1 flex flex-col items-center leading-tight gap-0.5">
      <span className="flex items-center gap-2"><RotateCcw className="w-4 h-4" />{N.t('os_rejouer')}</span>
      <span className="font-sans font-normal text-[10px] md:text-xs tracking-normal opacity-80">{N.t(gagne ? 'sf_rejouer_sous' : 'os_rejouer_fantome_sub', { n: defi.nom })}</span>
    </button>
    {!reprise && sauts && <p className="-mt-1 text-center text-[10px] md:text-xs text-muted-foreground">{N.t('sf_parti')}</p>}
    {peutEnvoyer && !autre && <button onClick={() => chercher(true)}
      className="w-full py-3 md:py-4 rounded-xl font-black font-display text-base sm:text-lg md:text-xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 flex flex-col items-center leading-tight gap-0.5">
      <span className="flex items-center gap-2"><Swords className="w-4 h-4" />{N.t('relance_gagne_2')}</span>
      <span className="font-sans font-normal text-[10px] md:text-xs tracking-normal opacity-80">{N.t('relance_gagne_2_sub')}</span>
    </button>}
    <button onClick={() => { SprinterApp.goHome(); onQuitter(); }}
      className="w-full py-3 md:py-4 rounded-xl font-bold tracking-widest text-foreground bg-secondary hover:bg-secondary/80 transition-all border-b-4 border-black active:border-b-0 active:translate-y-1 flex items-center justify-center gap-2">
      <Home className="w-4 h-4" />{N.t('home')}
    </button>
  </>;
}
