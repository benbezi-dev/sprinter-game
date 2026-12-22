import React from 'react';
import { SprinterApp, useGameStore, abandonnerLeDirect } from '@/game/engine';
import { motion } from 'motion/react';
import { MONTEE } from '@/lib/mouvement';
import { EcartRecord } from './RecordPerso';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { ligneCadence } from '@/game/cadence';
import { MascotteFin } from '@/components/MascotteFin';
import { LigneNiveauFFA, PastilleFFA, TableauBaremeFFA } from '@/components/NiveauFFA';

export function ResultScreen() {
  const levelIdx = useGameStore(s => s.levelIdx);
  const player = useGameStore(s => s.player);
  const runTime = useGameStore(s => s.runTime);
  const ranking = useGameStore(s => s.ranking);
  const badge = useGameStore(s => s.badge);
  const mode = useGameStore(s => s.mode);
  const shotRaces = useGameStore(s => s.shotRaces);
  const shotIdx = useGameStore(s => s.shotIdx);
  const raceKey = useGameStore(s => s.raceKey);
  const liveOn = useGameStore(s => s.liveOn);
  const { N } = SprinterApp;
  const oneShot = mode === 'oneshot';

  const startRecap = () => {
    if (!player || player.reaction === null) return N.t('no_start');
    const g = player.transGrade === null ? 0 : player.transGrade;
    return N.t('start_line', { r: player.jumped ? '--' : player.reaction.toFixed(3), g: N.t('trans_' + g) });
  };

  // En one-shot il n'y a pas d'etape suivante au sens de la carriere :
  // on enchaine sur l'epreuve suivante du programme choisi.
  const handleNext = () => {
    if (oneShot) SprinterApp.nextShotRace();
    else SprinterApp.startLevel(levelIdx + 1);
  };

  const handleHome = () => SprinterApp.goHome();

  return (
    <TenirDansLEcran className="w-full h-full flex flex-col pointer-events-auto bg-black/80 backdrop-blur-sm overflow-y-auto px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)] overflow-x-hidden">
        <motion.div {...MONTEE} className="flex flex-col items-center max-w-md w-full py-6 md:py-8 gap-4 md:gap-6 sm:court:grid sm:court:grid-cols-2 sm:court:max-w-4xl sm:court:py-2 sm:court:gap-x-6 sm:court:gap-y-1 sm:court:content-center sm:court:[&>*]:col-start-2">
          <MascotteFin />
          <div className="flex flex-col items-center text-center gap-1 md:gap-2">
            <h1 className="text-3xl sm:text-4xl md:text-5xl sm:court:text-2xl font-black font-display text-emerald-400 tracking-tight uppercase drop-shadow-md">
              {oneShot
                ? N.t('event_n', { n: shotIdx + 1, t: shotRaces.length })
                : N.t('stage_done', { n: levelIdx + 1 })}
            </h1>

            {/* total_of commence par " s   -   cumul " : le "s" du chrono de
                l'epreuve vient de la, il ne faut pas le doubler. */}
            <div className="text-sm sm:text-base font-medium text-foreground/80 tracking-wide">
              {oneShot
                ? <>{SprinterApp.RACES[SprinterApp.G.raceKey].label}{' '}</>
                : N.t('first_in')}
              {player?.finishTime != null
                ? <><span className="text-white font-bold">{player.finishTime.toFixed(2)}</span>{N.t('total_of')}</>
                : <><span className="text-destructive font-bold">{N.t('dnf')}</span>{N.t('total_of').replace(' s ', ' ')}</>}
              <span className="text-white font-bold">{runTime.toFixed(2)}</span> s
            </div>

            {/* Ce que la course vient de faire au record. C'est ici, sous le
                chrono, et pas dans une fenetre par-dessus : un record personnel
                tombe dix fois la premiere semaine, et dix fenetres a fermer
                feraient de la bonne nouvelle une corvee. */}
            <EcartRecord race={raceKey as any} ms={player?.finishTime != null
              ? player.finishTime * 1000 : null} />

            {/* Le niveau au barème FFA (hommes, classement des clubs) : IA,
                N2, R4… avec ce qui manque pour le niveau d'au-dessus. */}
            <LigneNiveauFFA cle={raceKey} perf={player?.finishTime} />
            
            <div className="text-[10px] sm:text-xs md:text-sm font-bold tracking-widest text-cyan-400 uppercase">
              {startRecap()}
            </div>
            {ligneCadence(player, N.t) && (
              <div className="text-[10px] sm:text-xs md:text-sm font-bold tracking-widest text-cyan-200 uppercase">
                {ligneCadence(player, N.t)}
              </div>
            )}
          </div>

          {/* Leaderboard Card */}
          <div className="w-full bg-card/70 border border-white/10 rounded-2xl p-3 sm:p-4 md:p-6 shadow-2xl sm:court:p-2 sm:court:col-start-1! sm:court:row-[1/span_7]">
            <div className="flex flex-col gap-1.5 md:gap-2 sm:court:gap-1">
              {ranking.map((r, i) => {
                const isMe = r.isPlayer;
                const mc = i === 0 ? 'text-primary' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-amber-600' : 'text-muted-foreground';
                const nc = isMe ? 'text-primary' : r.isGhost ? 'text-cyan-300'
                  : r.name === SprinterApp.G.champion ? 'text-fuchsia-400' : 'text-foreground';
                const tc = r.finishTime ? 'text-foreground' : 'text-destructive';
                
                return (
                  <div key={i} className={`flex items-center justify-between px-3 py-2 md:px-4 md:py-3 sm:court:py-1 rounded-xl border ${isMe ? 'bg-primary/10 border-primary/30' : r.isGhost ? 'bg-cyan-400/5 border-cyan-400/25' : 'border-white/5 bg-black/20'}`}>
                    <div className="flex items-center gap-2 md:gap-4 overflow-hidden pr-2">
                      <span className={`font-bold w-6 md:w-8 shrink-0 text-sm md:text-base ${mc}`}>{N.ord(i + 1)}</span>
                      <span className={`font-bold tracking-wide truncate text-sm md:text-base ${nc}`}>{isMe ? N.t('you') : r.name}</span>
                      {r.isGhost && (
                        <span className="shrink-0 text-[9px] md:text-[10px] font-bold tracking-widest text-cyan-300/80 border border-cyan-400/30 rounded px-1.5 py-0.5">
                          {N.t('ghost_label')}
                        </span>
                      )}
                    </div>
                    <span className="flex items-center gap-2 shrink-0">
                      {r.finishTime ? <PastilleFFA cle={raceKey} perf={r.finishTime} compact points={false} /> : null}
                      <span className={`font-mono font-bold text-sm md:text-base ${tc}`}>
                        {r.finishTime ? `${r.finishTime.toFixed(2)} s` : N.t('dnf')}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Le barème complet de l'epreuve, replie : ou se situe le chrono
              parmi les 23 niveaux de la Federation. */}
          <TableauBaremeFFA cle={raceKey} perf={player?.finishTime} />

          {/* Badge */}
          {badge && (
            <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-primary text-background font-black font-display tracking-widest uppercase px-4 py-2 md:px-6 md:py-3 sm:court:py-1 rounded-xl text-lg sm:text-xl md:text-2xl sm:court:text-base shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] text-center">
              {N.t(badge[0])}
            </motion.div>
          )}

          {/* EN DIRECT, LA SUITE NE SE CHOISIT PAS : la salle donne le depart
              de la distance suivante a tout le monde en meme temps, des que
              les autres ont franchi la ligne (LivePanel, lancerCourse). Le
              bouton partirait seul, et l'accueil laisserait la piste sans nous. */}
          {oneShot && liveOn ? (
            <div className="flex items-center justify-center gap-2 w-full max-w-md mt-2 px-4 py-3 rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-center">
              <span className="w-2 h-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs md:text-sm font-medium text-emerald-200 leading-snug">
                {N.t('live_entre_etapes')}
              </span>
            </div>
          ) : null}
          {oneShot && liveOn ? (
            <button onClick={abandonnerLeDirect} className="text-[11px] tracking-widest text-muted-foreground underline underline-offset-4 hover:text-foreground">
              {N.t('live_abandon_serie')}
            </button>
          ) : (
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4 w-full max-w-md mt-2 sm:court:mt-1">
            <button onClick={handleNext} className="flex-1 py-3 md:py-4 sm:court:py-2 rounded-xl font-black font-display text-lg sm:text-xl md:text-2xl sm:court:text-base tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
              {oneShot ? N.t('next_event') : N.t('next_stage', { n: levelIdx + 2 })}
            </button>
            <button onClick={handleHome} className="flex-1 py-3 md:py-4 sm:court:py-2 rounded-xl font-bold tracking-widest text-foreground bg-secondary hover:bg-secondary/80 transition-all border-b-4 border-black active:border-b-0 active:translate-y-1">
              {N.t('home')}
            </button>
          </div>
          )}

        </motion.div>
    </TenirDansLEcran>
  );
}
