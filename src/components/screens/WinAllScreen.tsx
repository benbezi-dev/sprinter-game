import React, { useEffect, useState } from 'react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { motion } from 'motion/react';
import { MONTEE, SURGISSEMENT, retarde } from '@/lib/mouvement';
import { Globe2 } from 'lucide-react';
import {
  getSavedName, saveName, submitScore, fetchLeaderboardRaw,
  rankByRaceTime, rankOf, TOP_N, NO_RUN_MS,
} from '@/game/leaderboard';
import { LeaderboardScreen } from './LeaderboardScreen';
import { useFilmDeLaCourse, partagerLeFilm } from '@/game/film-course';
import { ReviewVideo } from './ReviewVideo';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { GainsCarriere } from './GainsCarriere';
import { MascotteFin } from '@/components/MascotteFin';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

export function WinAllScreen() {
  const runTime = useGameStore(s => s.runTime);
  const runSplits = useGameStore(s => s.runSplits);
  const runRank = useGameStore(s => s.runRank);
  const raceKey = useGameStore(s => s.raceKey);
  const { N } = SprinterApp;

  // LA VIDEO DE LA DERNIERE COURSE DE LA CARRIERE — la finale, ici (demande du
  // 20/10/2026). Le crochet pose a la racine (film-course.ts) l'a tournee
  // pendant qu'on courait ; `ReviewVideo` ne s'affiche que s'il y a un film a
  // proposer, et disparait tout seul sur un appareil qui ne sait pas encoder.
  const film = useFilmDeLaCourse();

  const [name, setName] = useState(getSavedName());
  // 'checking' : on regarde d'abord si le chrono entre au tableau. On ne
  // propose la saisie du nom que dans ce cas — inutile de faire saisir un nom
  // pour un chrono qui ne sera jamais affiche.
  const [status, setStatus] = useState<'checking' | 'outside' | 'idle' | 'sending' | 'done' | 'error'>('checking');
  const [worldRank, setWorldRank] = useState<number | null>(null);
  // chrono qui a valu ce rang : le meilleur temps sur une course, pas le cumul
  const [worldSplit, setWorldSplit] = useState<number | null>(null);
  const [wouldBe, setWouldBe] = useState<number | null>(null);
  const [showTop500, setShowTop500] = useState(false);

  // Meilleur chrono realise sur une seule course du parcours : c'est lui qui
  // est classe, pas le cumul.
  const bestSplitMs = runSplits.length ? Math.min(...runSplits) * 1000 : runTime * 1000;
  // La trace de ce meilleur chrono : la preuve qui part avec lui au classement.
  // Relevee une fois au montage, avant qu'une course neuve ne vide la liste.
  // Si les deux listes ne vont pas ensemble (un parcours repris d'une version
  // qui ne rangeait pas les traces), on n'envoie rien plutot qu'une trace
  // d'une autre course, qui ferait signaler un chrono honnete.
  const [traceDuMeilleur] = useState<number[] | null>(() => {
    const traces = SprinterApp.G.runTraces;
    if (!runSplits.length || !Array.isArray(traces) || traces.length !== runSplits.length) return null;
    const t = traces[runSplits.indexOf(Math.min(...runSplits))];
    return Array.isArray(t) && t.length ? t.slice() : null;
  });

  // UNE CARRIERE REPRISE PAR UN CONTINUE n'entre pas au classement des
  // parcours : son meilleur chrono d'une course part au TOP 500 comme les
  // autres (il a ete couru d'une traite), mais le cumul part en NO_RUN_MS,
  // que le classement des parcours ignore. Lu au montage, avant qu'une
  // carriere neuve ne remette le compte a zero.
  const [reprise] = useState(() => (SprinterApp.G.runContinues || 0) > 0);

  // Un seul envoi par parcours termine, meme si le composant se re-rend.
  useEffect(() => {
    let cancelled = false;
    fetchLeaderboardRaw(raceKey)
      .then(list => {
        if (cancelled) return;
        const rank = rankOf(rankByRaceTime(list), bestSplitMs);
        setWouldBe(rank);
        if (rank > TOP_N) { setStatus('outside'); return; }
        if (getSavedName()) handleSave(getSavedName());
        else setStatus('idle');
      })
      // Classement injoignable : on laisse la possibilite d'envoyer plutot
      // que de retenir un chrono qui meritait peut-etre sa place.
      .catch(() => { if (!cancelled) setStatus('idle'); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (nameToUse?: string) => {
    const finalName = (nameToUse ?? name).trim();
    if (!finalName) return;
    saveName(finalName);
    setStatus('sending');
    try {
      const bestSplit = bestSplitMs;
      const res = await submitScore(raceKey, finalName, reprise ? NO_RUN_MS : runTime * 1000,
                                    bestSplit, traceDuMeilleur);
      // Le rang se joue sur le meilleur chrono d'une course. On le recalcule
      // depuis la liste renvoyee plutot que de dependre du champ du serveur.
      const mine = res.best_split_ms ?? bestSplit;
      setWorldSplit(mine);
      setWorldRank(rankOf(rankByRaceTime(res.entries || []), mine));
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  const handleReplay = () => {
    SprinterApp.startRun();
  };

  const handleHome = () => SprinterApp.goHome();

  return (
    <TenirDansLEcran className="w-full h-full flex flex-col pointer-events-auto bg-black/90 backdrop-blur-md overflow-y-auto px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)] overflow-x-hidden">
        <motion.div {...SURGISSEMENT} className="flex flex-col items-center max-w-md w-full py-6 md:py-8 gap-4 md:gap-6 sm:court:grid sm:court:grid-cols-2 sm:court:max-w-4xl sm:court:py-2 sm:court:gap-x-6 sm:court:gap-y-1 sm:court:content-center sm:court:[&>*]:col-start-2">
          <MascotteFin />
          <div className="flex flex-col items-center text-center gap-1 md:gap-2">
            <h1 className="text-4xl sm:text-5xl md:text-7xl sm:court:text-3xl font-black font-display text-primary tracking-tighter uppercase drop-shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)]">
              {N.t('run_done')}
            </h1>
            
            <div className="text-[10px] sm:text-xs md:text-base font-medium text-foreground/80 tracking-widest uppercase">
              {N.t('six_in')}<span className="text-white font-bold ml-1 md:ml-2">{runTime.toFixed(2)} s</span>
            </div>
            {reprise && (
              <div className="text-[10px] sm:text-xs text-amber-300/90 tracking-wide">{N.t('pieces_hors_rang')}</div>
            )}
          </div>
          
          {/* Splits Card */}
          <div className="w-full bg-card/60 border border-white/10 rounded-2xl p-3 sm:p-4 md:p-8 shadow-2xl sm:court:p-2 sm:court:col-start-1! sm:court:row-[1/span_7]">
            <div className="flex flex-col gap-1.5 md:gap-3 sm:court:gap-1">
              {runSplits.map((split, i) => (
                <div key={i} className="flex items-center justify-between px-3 py-2 md:px-4 md:py-3 sm:court:py-1.5 rounded-xl border border-white/5 bg-black/20">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-4 overflow-hidden pr-2">
                    <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground uppercase shrink-0">
                      {N.t('stage_low')} {i + 1}
                    </span>
                    <span className="font-bold tracking-wide text-foreground text-sm md:text-base truncate">
                      {N.levelName(i)}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-primary text-base md:text-lg shrink-0">
                    {split.toFixed(2)} s
                  </span>
                </div>
              ))}
            </div>
            
            <div className="mt-3 md:mt-4 pt-3 md:pt-4 border-t border-white/10 flex justify-between items-center px-2 md:px-4">
              <span className="font-bold tracking-widest text-foreground uppercase text-sm md:text-base">TOTAL</span>
              <span className="font-mono font-black text-xl md:text-2xl text-primary">{runTime.toFixed(2)} s</span>
            </div>
          </div>

          {/* Rank Badge */}
          {runRank && (
            <motion.div {...retarde(MONTEE, 0.5)} className="bg-primary text-background font-black font-display tracking-widest uppercase px-6 py-3 md:px-8 md:py-4 rounded-xl text-lg sm:text-xl md:text-2xl shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)] text-center flex items-center gap-2 md:gap-3">
              <img
                src={`${BASE}/icons/${runRank === 1 ? 'medal1' : runRank <= 3 ? 'medal2' : 'star'}.png`}
                alt=""
                className="w-6 h-6 md:w-8 md:h-8"
              />
              {runRank === 1 ? N.t('best_run') : runRank <= 3 ? N.t('top3_runs') : N.t('top10_runs')}
            </motion.div>
          )}

          {/* Les pieces de la carriere, et leur doublement par une pub */}
          <GainsCarriere />

          {/* Classement mondial TOP 500 */}
          <div className="w-full bg-card/60 border border-white/10 rounded-2xl p-3 sm:p-4 md:p-6 shadow-2xl flex flex-col gap-2 md:gap-3">
            <div className="flex items-center gap-2 justify-center">
              <Globe2 className="w-4 h-4 text-primary" />
              <h2 className="font-bold tracking-widest text-primary text-xs md:text-sm">{N.t('top500')}</h2>
            </div>

            {status === 'done' && worldRank !== null && (
              <div className="text-center text-primary font-bold text-sm md:text-base tracking-wide">
                {worldSplit
                  ? N.t('score_saved_race', { r: N.ord(worldRank), s: (worldSplit / 1000).toFixed(2) })
                  : N.t('score_saved', { r: N.ord(worldRank) })}
              </div>
            )}
            {status === 'error' && (
              <div className="text-center text-destructive text-xs md:text-sm">{N.t('score_save_fail')}</div>
            )}
            {status === 'checking' && (
              <div className="text-center text-xs md:text-sm text-muted-foreground animate-pulse">
                {N.t('loading_ranks')}
              </div>
            )}
            {/* Hors des 500 : on ne demande pas de nom, on annonce simplement
                le chrono qu'il aurait fallu battre pour entrer. */}
            {status === 'outside' && (
              <div className="flex flex-col items-center gap-1 py-1">
                <span className="text-sm md:text-base font-bold text-muted-foreground tracking-wide">
                  {N.t('outside_top500')}
                </span>
                <span className="font-mono text-xs md:text-sm text-foreground/70">
                  {(bestSplitMs / 1000).toFixed(2)} s
                </span>
              </div>
            )}

            {status === 'idle' && wouldBe !== null && (
              <div className="text-center text-primary font-bold text-sm md:text-base tracking-wide">
                {N.t('will_enter', { s: (bestSplitMs / 1000).toFixed(2), r: N.ord(wouldBe) })}
              </div>
            )}

            {status !== 'sending' && status !== 'checking' && status !== 'outside' && (
              <div className="flex flex-wrap gap-2">
                <input
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={N.t('your_name')}
                  aria-label={N.t('your_name')}
                  maxLength={20}
                  className="flex-[999_1_5rem] min-w-0 bg-black/30 border border-white/10 rounded-xl px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/50"
                />
                <button
                  onClick={() => handleSave()}
                  disabled={!name.trim()}
                  className="grow shrink-0 max-w-full px-4 py-2 rounded-xl font-bold tracking-wide text-xs md:text-sm text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors"
                >
                  {status === 'done' ? N.t('edit_name') : N.t('save_score')}
                </button>
              </div>
            )}
            {status === 'sending' && (
              <div className="text-center text-xs md:text-sm text-muted-foreground animate-pulse">{N.t('saving_score')}</div>
            )}

            <button
              onClick={() => setShowTop500(true)}
              className="text-xs md:text-sm text-muted-foreground hover:text-primary transition-colors underline underline-offset-2"
            >
              {N.t('view_top500')}
            </button>
          </div>

          {/* La video de la course, au-dessus des boutons : elle se partage,
              comme sur l'ecran de fin du one shot. */}
          <div className="w-full max-w-md">
            <ReviewVideo etat={film} onPartager={partagerLeFilm} />
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 md:gap-4 w-full max-w-md mt-2 sm:court:mt-1">
            <button onClick={handleReplay} className="flex-1 py-3 md:py-4 sm:court:py-2 rounded-xl font-black font-display text-lg sm:text-xl md:text-2xl sm:court:text-base tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
              {N.t('replay')}
            </button>
            <button onClick={handleHome} className="flex-1 py-3 md:py-4 sm:court:py-2 rounded-xl font-bold tracking-widest text-foreground bg-secondary hover:bg-secondary/80 transition-all border-b-4 border-black active:border-b-0 active:translate-y-1">
              {N.t('home')}
            </button>
          </div>

        </motion.div>
    </TenirDansLEcran>
  );
}
