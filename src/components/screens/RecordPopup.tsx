import React, { useEffect, useRef, useState } from 'react';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { SprinterApp, useGameStore } from '@/game/engine';
import { motion, AnimatePresence } from 'motion/react';
import { VOILE, PANNEAU, RESSORT, TRANSITION } from '@/lib/mouvement';
import { Trophy, Loader2 } from 'lucide-react';
import {
  fetchRaceBest, submitRaceRecord, fetchLeaderboardRaw,
  rankByRaceTime, rankOf, getSavedName, saveName, raisonDe,
  type RaceKey, type RaisonRefus,
} from '@/game/leaderboard';
import { garder, oublier } from '@/game/record-attente';
import { LeaderboardScreen } from './LeaderboardScreen';
import { feterRecordDuMonde } from '@/game/fete';
import { MascotteFin } from '@/components/MascotteFin';

/** Ecrans qui suivent une course. La cinematique n'en fait pas partie. */
const AFTER_RACE = new Set(['result', 'winall', 'over']);

/** Chrono qui defile jusqu'a sa valeur : le record se lit en arrivant. */
function Counter({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const dur = 900;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      // depart rapide, arrivee posee : on lit la valeur finale sans a-coup
      setV(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toFixed(2)}</>;
}

export function RecordPopup() {
  const state = useGameStore(s => s.state);
  const player = useGameStore(s => s.player);
  const raceKey = useGameStore(s => s.raceKey);
  const { N } = SprinterApp;

  const [open, setOpen] = useState(false);
  const [split, setSplit] = useState(0);      // chrono du record, en secondes
  const [prev, setPrev] = useState<number | null>(null);
  const [race, setRace] = useState<RaceKey>('100');
  const [name, setName] = useState(getSavedName());
  const [status, setStatus] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  // Pourquoi le dernier envoi a echoue. Un nom reserve par un autre appareil
  // ne se debloque pas en reappuyant : l'ecran doit dire autre chose que
  // « reessaie », sans quoi le joueur reessaie jusqu'a renoncer.
  const [refus, setRefus] = useState<RaisonRefus>('reseau');
  const [rank, setRank] = useState<number | null>(null);
  const [showTop, setShowTop] = useState(false);

  // Un coureur neuf est cree a chaque course : son identite sert de jeton
  // pour ne verifier qu'une fois par course, sans compteur a maintenir.
  const checked = useRef<unknown>(null);
  // La trace de cette course, relevee a l'arrivee : la preuve du record. Le
  // classement repond apres un aller-retour, et une course relancee entre-temps
  // aurait deja vide celle du moteur.
  const trace = useRef<number[] | null>(null);

  useEffect(() => {
    if (!AFTER_RACE.has(state)) return;
    if (!player || checked.current === player) return;
    checked.current = player;

    const t = player.finishTime;
    if (t == null) return;               // abandon : pas de chrono a comparer
    // Le corps de la carriere d'athlete (game/athlete/) n'est pas celui des autres :
    // son chrono reste dans son palmares, jamais au classement mondial.
    if (SprinterApp.G.reglagesJoueur) return;
    // Une etape de la Legende se court sur une allure a part (legende/stades.ts, ALLURES) : au 100 m elle descend jusqu'a
    // 9"58 quand le reste du jeu s'arrete a 9"85. Son chrono n'entre donc jamais au classement mondial (audit, 26/12/2026).
    if (SprinterApp.LEVELS[SprinterApp.G.levelIdx]?.horsClassement) return;
    const key = raceKey as RaceKey;
    let cancelled = false;
    const t0 = SprinterApp.G.recTrace;
    trace.current = Array.isArray(t0) && t0.length ? t0.slice() : null;

    fetchRaceBest(key)
      .then(best => {
        if (cancelled) return;
        // Tableau vide : le premier chrono en est forcement le meilleur.
        if (best !== null && t * 1000 >= best) return;
        setSplit(t); setPrev(best); setRace(key);
        const nom = getSavedName();
        setName(nom);
        // LE CIEL PART AVEC LA FENETRE. Le record du monde est le seul chrono
        // du jeu qui merite autre chose que des confettis : il s'en prend un
        // par an, pas un par soiree. Les feux sont armes ici, la ou le
        // classement vient de trancher, et joues par le calque de la fete —
        // qui les gardera si l'on ferme la fenetre avant la derniere gerbe.
        feterRecordDuMonde(player);
        setStatus('idle'); setRank(null);
        setOpen(true);
        // Nom deja connu : le record part tout seul. C'est souvent la seule
        // occasion de l'enregistrer — en carriere, le chrono d'une etape ne
        // remonte qu'a la fin des six, et un joueur qui s'arrete la perdrait
        // son record mondial.
        if (nom.trim()) envoyer(nom.trim(), key, t);
      })
      .catch(() => { /* classement injoignable : pas de record annonce */ });

    return () => { cancelled = true; };
  }, [state, player, raceKey]);

  const envoyer = async (finalName: string, key: RaceKey, chrono: number) => {
    saveName(finalName);
    setStatus('sending');
    const ms = chrono * 1000;
    try {
      await submitRaceRecord(key, finalName, ms, trace.current);
      oublier(key);                  // s'il attendait depuis une course d'avant
      // On relit le tableau pour annoncer une place reellement constatee.
      const list = rankByRaceTime(await fetchLeaderboardRaw(key));
      setRank(rankOf(list, ms));
      setStatus('done');
    } catch (e) {
      // LE RECORD NE SE PERD PLUS ICI. Il est garde sur l'appareil avant meme
      // que l'ecran annonce l'echec : le joueur peut fermer la fenetre, elle
      // ne reviendra pas pour cette course, et le renvoi ne depend plus de lui
      // — voir `record-attente.ts`.
      const raison = raisonDe(e);
      garder(key, ms, finalName, raison, trace.current);
      setRefus(raison);
      setStatus('error');
    }
  };

  const handleSave = () => {
    const finalName = name.trim();
    if (!finalName) return;
    envoyer(finalName, race, split);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md pointer-events-auto"
            {...VOILE}
          >
            <TenirDansLEcran className="w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] py-4 court:py-2">
            <motion.div
              {...PANNEAU}
              className="relative w-full max-w-sm rounded-3xl border-2 border-primary/60 bg-card/95 p-6 md:p-8 flex flex-col items-center gap-3 shadow-[0_0_60px_rgb(var(--primaire-rgb)/0.35)]"
            >
              {/* halo qui respire : le record doit se voir de loin */}
              <motion.div
                aria-hidden
                className="absolute inset-0 rounded-3xl border-2 border-primary/50 pointer-events-none"
                animate={{ opacity: [0.15, 0.7, 0.15], scale: [1, 1.035, 1] }}
                transition={TRANSITION.battement}
              />

              {/* le heros n'en revient pas de rire : un record du monde (components/MascotteFin.tsx) */}
              <MascotteFin hauteur={140} heros="recordMonde" />
              <motion.div
                initial={{ rotate: -18, scale: 0.5 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ ...RESSORT.trophee, delay: 0.1 }}
              >
                <Trophy className="w-10 h-10 md:w-12 md:h-12 text-primary drop-shadow-[0_0_16px_rgb(var(--primaire-rgb)/0.7)]" />
              </motion.div>

              <h2 className="font-black font-display tracking-tight uppercase text-2xl md:text-3xl text-primary text-center leading-none">
                {N.t('wr_title')}
              </h2>
              <p className="text-[10px] md:text-xs tracking-widest uppercase text-muted-foreground -mt-1 text-center">
                {N.t('wr_sub', { d: race })}
              </p>

              <div className="font-mono font-black text-5xl md:text-6xl text-foreground tabular-nums my-1">
                <Counter to={split} /> <span className="text-2xl md:text-3xl text-primary">s</span>
              </div>

              <p className="text-[11px] md:text-xs text-muted-foreground text-center -mt-1">
                {prev === null
                  ? N.t('wr_first')
                  : `${N.t('wr_old', { s: (prev / 1000).toFixed(2) })} · ${N.t('wr_gain', { s: (prev / 1000 - split).toFixed(2) })}`}
              </p>

              {status === 'done' && rank !== null ? (
                <div className="flex flex-col items-center gap-3 w-full mt-2">
                  <p className="text-center text-primary font-bold text-sm md:text-base">
                    {N.t('wr_done', { n: name.trim(), r: N.ord(rank) })}
                  </p>
                  <button
                    onClick={() => setShowTop(true)}
                    className="w-full py-3 rounded-xl font-black font-display tracking-widest text-background bg-primary hover:bg-primary/90 transition-colors"
                  >
                    {N.t('wr_see')}
                  </button>
                  <button
                    onClick={() => setOpen(false)}
                    className="text-[10px] md:text-xs tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {N.t('close')}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 w-full mt-2">
                  <div className="flex gap-2">
                    <input
                      value={name}
                      onChange={e => setName(e.target.value)}
                      onKeyDown={e => { if (e.key === 'Enter') handleSave(); }}
                      placeholder={N.t('your_name')}
                      aria-label={N.t('your_name')}
                      maxLength={20}
                      className="flex-1 min-w-0 bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary/60"
                    />
                    <button
                      onClick={handleSave}
                      disabled={!name.trim() || status === 'sending'}
                      className="shrink-0 px-4 rounded-xl font-bold tracking-wide text-xs md:text-sm text-background bg-primary hover:bg-primary/90 disabled:opacity-40 disabled:pointer-events-none transition-colors flex items-center gap-2"
                    >
                      {status === 'sending' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {status === 'sending' ? N.t('wr_saving') : N.t('wr_save')}
                    </button>
                  </div>
                  {/* L'echec, et ce qu'il reste a faire.

                      Le record est deja garde quand ce bloc s'affiche : les
                      trois messages disent donc ce qui se passe ensuite, et
                      aucun ne demande de reessayer bêtement. Le nom reserve
                      est le seul qui attende un geste — et le champ pour le
                      poser est juste au-dessus. */}
                  {status === 'error' && (
                    <div className="flex flex-col gap-1">
                      <p className="text-center text-xs text-destructive">
                        {refus === 'nom-reserve' ? N.t('name_taken')
                          : refus === 'trop-vite' ? N.t('wr_too_fast')
                          : N.t('wr_fail')}
                      </p>
                      <p className="text-center text-[10px] leading-snug text-muted-foreground">
                        {refus === 'nom-reserve' ? N.t('wr_taken_help') : N.t('wr_kept')}
                      </p>
                    </div>
                  )}
                  <button
                    onClick={() => setOpen(false)}
                    className="text-[10px] md:text-xs tracking-widest text-muted-foreground hover:text-foreground transition-colors pt-1"
                  >
                    {N.t('wr_later')}
                  </button>
                </div>
              )}
            </motion.div>
            </TenirDansLEcran>
          </motion.div>
        )}
      </AnimatePresence>

      {showTop && (
        <LeaderboardScreen initialRace={race} onClose={() => { setShowTop(false); setOpen(false); }} />
      )}
    </>
  );
}
