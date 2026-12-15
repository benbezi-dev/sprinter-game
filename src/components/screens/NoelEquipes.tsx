import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Crown, Ghost, RotateCcw, Swords, Vote, Trophy, Snowflake, Users, Timer, Play, Radio, BookOpen, ChevronRight } from 'lucide-react';
import { MONTEE, useAnimationsReduites } from '@/lib/mouvement';
import { SprinterApp } from '@/game/engine';
import { getSavedName, fetchLeaderboard } from '@/game/leaderboard';
import { EST_TEST } from '@/game/canal';
import { DUELS_OUVERTS } from '@/game/duels';
import { useSourdineMusique } from '@/game/sourdine-musique';
import { useRetour } from '@/hooks/use-retour';
import { FondTreve, ImageTreve, TitreTreve, BandeauTreve } from '@/components/screens/FondTreve';
import {
  fetchEpisodes, urlEpisode, type Episode,
  fetchTableau, ecouterEq, voter, entrer, courir, courirDepartage, defier, secondes, EPREUVES_NOEL, NOM_EPREUVE,
  pretendre, courirPourLaPlace, type Couronne,
  dernierVerdict, oublierVerdict, demanderDuelDirect, demanderRetourTreve, retourTreveAttendu, retourTreveServi,
  type TableauEq, type EquipeNoel, type VerdictEq, type FilEq,
} from '@/game/noel-equipes';
import { FeuDeCamp } from '@/components/screens/FeuDeCamp';
import { posterFeu, REACTIONS, type OuvertureFeu } from '@/game/feu-de-camp';
import { CLANS, clanDe, LEGENDE, MOMENTS, HEROS, PAROLES, RENCONTRE, ATTERRISSAGE, urlBanniere, type Ligne } from '@/game/noel-clans';

/* ---------------------------------------------------------------------------
   NOEL 2026 — LES QUATRE EQUIPES. Une vue par phase du calendrier :
   avant → vote des chefs → departage au 200 m → manches (et leurs
   eliminations) → vainqueur. Les regles : worker/src/noel-equipes.js.

   L'HISTOIRE : LA TREVE DES QUATRE CLANS (game/noel-clans.ts, docs/NOEL_CLANS.md).
   Les quatre equipes sont quatre clans du Grand Nord — les Braises, les Sapins, les
   Etoiles, les Givres —, chacun avec sa banniere et sa devise ; chaque etape du
   calendrier a son recit. Les regles ne changent pas : seule la facon de les dire.
--------------------------------------------------------------------------- */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const GLACE = '#bfe6ff';
const OR = '#ffd426';
export const COULEURS = ['#ff5a5a', '#4ade80', OR, GLACE];
const L = (l: Ligne, fr: boolean) => (fr ? l[0] : l[1]);

/** Le moment de l'histoire qui correspond a l'etat du tableau. */
function momentDe(t: TableauEq): keyof typeof MOMENTS {
  if (t.phase === 'manche') return t.pause ? 'pause' : t.manche === 3 ? 'finale' : t.manche === 2 ? 'manche2' : 'manche1';
  if (t.serment) return 'tirage';
  return t.phase;
}

function useFr() { return SprinterApp.N.getLang() === 'fr'; }

function useTableau() {
  const [t, setT] = useState<TableauEq | null>(null);
  const [erreur, setErreur] = useState(false);
  const relire = useCallback(async () => {
    try { setT(await fetchTableau()); setErreur(false); } catch { setErreur(true); }
  }, []);
  useEffect(() => {
    relire();
    const id = setInterval(relire, 30_000);
    const off = ecouterEq(relire);
    return () => { clearInterval(id); off(); };
  }, [relire]);
  return { t, erreur, relire };
}

const date = (ms: number, fr: boolean) => new Date(ms).toLocaleString(fr ? 'fr-FR' : 'en-GB',
  { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
const nomEquipe = (e: { n: number; chef: string }, fr: boolean) => `${L(clanDe(e.n).nom, fr)} (${e.chef})`;

/** Ce que dit la banniere selon la phase. */
function resume(t: TableauEq, fr: boolean): { titre: string; ligne: string } {
  const C = t.calendrier;
  const m = MOMENTS[momentDe(t)];
  switch (t.phase) {
    case 'avant': return { titre: L(m.titre, fr),
      ligne: fr ? `L’Appel des Champions le ${date(C.vote, fr)}` : `Call of Champions on ${date(C.vote, fr)}` };
    case 'vote': return { titre: L(m.titre, fr),
      ligne: fr ? `Élis les 4 champions · clôture ${date(C.voteFin, fr)}` : `Elect the 4 champions · closes ${date(C.voteFin, fr)}` };
    case 'departage': if (t.serment) return { titre: L(m.titre, fr),
      ligne: fr ? `Champions élus · manche 1 le ${date(C.departageFin, fr)}` : `Champions elected · round 1 on ${date(C.departageFin, fr)}` };
      return { titre: L(m.titre, fr),
      ligne: (t.departage?.egalite || []).map(x => x.name).join(' · ') };
    case 'manche': {
      const tete = [...t.equipes].filter(e => e.eliminee == null).sort((a, b) => b.score - a.score)[0];
      return { titre: L(m.titre, fr),
        ligne: tete ? (fr ? `En tête : ${nomEquipe(tete, fr)}, ${tete.score} pts` : `Leading: ${nomEquipe(tete, fr)}, ${tete.score} pts`) : L(m.ligne, fr) };
    }
    default: return { titre: t.vainqueur ? L(clanDe(t.vainqueur.equipe).sacre, fr).split('.')[0] : L(m.titre, fr),
      ligne: L(m.ligne, fr) };
  }
}


/* ============================================================== la banniere */

export function BanderoleNoelEquipes({ feu, fermerFeu }: { feu: OuvertureFeu | null; fermerFeu: () => void }) {
  const fr = useFr();
  const reduit = useAnimationsReduites();
  const [ouvert, setOuvert] = useState(retourTreveAttendu);
  useEffect(() => { retourTreveServi(); }, []);
  const { t } = useTableau();
  const r = t ? resume(t, fr) : null;
  return (
    <motion.div {...MONTEE}>
      <motion.button onClick={() => setOuvert(true)} whileTap={{ scale: 0.98 }}
        className="relative w-full rounded-2xl border-2 overflow-hidden flex items-center gap-3 px-3 py-2.5 text-left"
        style={{ borderColor: GLACE, background: 'linear-gradient(100deg, rgba(255,90,90,0.16), rgba(74,222,128,0.12), rgba(255,212,38,0.14))' }}>
        <span className="relative shrink-0 flex -space-x-3" aria-hidden>
          {CLANS.map((k, i) => (
            <motion.img key={k.cle} src={urlBanniere(k.n, fr)} alt="" className="w-6 h-9 drop-shadow"
              animate={reduit ? {} : { rotate: [0, i % 2 ? 6 : -6, 0] }}
              transition={reduit ? {} : { duration: 2.6, delay: i * 0.3, repeat: Infinity, ease: 'easeInOut' }} />
          ))}
        </span>
        <span className="relative flex-1 min-w-0 flex flex-col">
          <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-white/90 truncate">
            {fr ? 'Noël · la Trêve des 4 clans' : 'Christmas · the Truce of the 4 clans'}
          </span>
          <span className="font-black text-sm md:text-base leading-tight truncate">{r ? r.titre : '…'}</span>
          <span className="text-[10px] md:text-xs text-foreground/70 leading-snug truncate">{r ? r.ligne : ''}</span>
        </span>
        <span className="relative shrink-0 px-2 py-1 rounded-lg text-black text-[10px] font-black tracking-widest" style={{ background: GLACE }}>
          {fr ? 'ENTRER' : 'ENTER'}
        </span>
      </motion.button>
      <AnimatePresence>
        {(ouvert || feu) && <EcranNoelEquipes feu={feu} onClose={() => { setOuvert(false); fermerFeu(); }} />}
      </AnimatePresence>
    </motion.div>
  );
}

/* ============================================================== l'ecran */

export function EcranNoelEquipes({ onClose, feu }: { onClose: () => void; feu: OuvertureFeu | null }) {
  useRetour(onClose);
  const fr = useFr();
  const { t, erreur, relire } = useTableau();
  const [verdict, setVerdict] = useState<VerdictEq | null>(dernierVerdict);
  const [message, setMessage] = useState<string | null>(null);
  const [enRoute, setEnRoute] = useState<string | null>(null);
  // L'ORDRE DES OUVERTURES (l'auteur, 10/12 : « la premiere video du drama doit se lancer pour lancer l'intrigue »).
  // Une seule chose s'impose a la fois : d'abord l'episode 1 s'il est ouvert et jamais vu, puis, a sa fermeture,
  // la legende (premiere visite), puis l'ouverture des quatre champions (une fois par jour).
  const [ordre, setOrdre] = useState<'attente' | 'film' | 'libre'>(() => (feu || episodeVu(1) ? 'libre' : 'attente'));
  useEffect(() => {
    if (ordre !== 'attente') return;
    // l'episode n'existe pas encore (avant la manche 1) ou le tableau ne repond pas : on n'attend pas
    if (erreur || (t && (t.phase === 'avant' || t.phase === 'vote'))) { setOrdre('libre'); return; }
    const id = setTimeout(() => setOrdre(o => (o === 'attente' ? 'libre' : o)), 6000);
    return () => clearTimeout(id);
  }, [ordre, t, erreur]);
  const libre = ordre === 'libre';
  // la legende s'ouvre d'elle-meme a la premiere visite, une fois la voie libre
  // ...sauf si l'episode 1 vient de passer : la legende attend la visite suivante, pour ne pas enchainer deux recits
  const [legende, setLegende] = useState(() => { try { return !feu && !localStorage.getItem('sprinter_legende_treve'); } catch { return false; } });
  useEffect(() => { if (ordre === 'film') setLegende(false); }, [ordre]);
  useEffect(() => { if (legende && libre) { try { localStorage.setItem('sprinter_legende_treve', '1'); } catch { /* */ } } }, [legende, libre]);
  useEffect(() => { oublierVerdict(); }, []);
  const nom = getSavedName();

  const partir = (f: () => void) => { demanderRetourTreve(); onClose(); f(); };
  const attaquer = async (cible: string, epreuve: string) => {
    if (enRoute) return;
    setEnRoute(cible);
    const ok = await defier(cible, epreuve);
    setEnRoute(null);
    if (ok) { demanderRetourTreve(); onClose(); } else setMessage(fr ? 'Ce fantôme ne répond pas.' : 'This ghost is not answering.');
  };
  const agir = async (p: Promise<{ ok: boolean; error?: string }>) => {
    const r = await p;
    if (!r.ok) setMessage(r.error || 'erreur');
  };
  // le 200 m pour la place du chef (contre son fantome 200 m, ou seul s'il n'en a pas)
  const pourLaPlace = async (chef: string, aUnFantome: boolean) => {
    if (enRoute) return;
    setEnRoute('place-du-chef');
    const ok = await courirPourLaPlace(chef, aUnFantome);
    setEnRoute(null);
    if (ok) { demanderRetourTreve(); onClose(); } else setMessage(fr ? 'Le fantôme du chef ne répond pas.' : 'The captain’s ghost is not answering.');
  };

  return (
    <motion.div {...MONTEE} className="fixed inset-0 z-50 overflow-y-auto" style={{ background: '#0c1530' }}>
      {/* le decor vivant : bleu nuit, une lueur par clan, neige et braises (FondTreve.tsx) */}
      <FondTreve />
      {/* (sur le canal de test, le badge « VERSION DE TEST » est fixe en haut : le titre passe dessous) */}
      <div className={`relative z-[1] max-w-xl mx-auto px-4 ${EST_TEST ? 'pt-20' : 'pt-10'} pb-20 flex flex-col items-center gap-4`}>
        <ImageTreve />
        <div className="w-full flex items-start justify-between gap-3">
          <TitreTreve fr={fr} sousTitre={fr ? 'Épreuves en salle · un clan éteint sa torche à chaque manche' : 'Indoor events · one clan puts out its torch each round'} />
          <button onClick={onClose} className="p-2 rounded-xl bg-black/40 border border-white/20 hover:bg-white/10 transition-colors shrink-0 backdrop-blur-sm">
            <img src={`${BASE}/icons/cross.png`} alt="" className="w-4 h-4 opacity-80" />
          </button>
        </div>
        <BandeauTreve fr={fr} pause={!libre || legende} auto={!feu} />

        <LesBannieres t={t} fr={fr} />
        {t && (
          <div className="w-full text-center flex flex-col gap-1">
            <div className="font-display font-black text-lg" style={{ color: OR }}>{L(MOMENTS[momentDe(t)].titre, fr)}</div>
            <p className="text-xs text-foreground/80 leading-snug">{L(MOMENTS[momentDe(t)].ligne, fr)}</p>
          </div>
        )}
        {/* l'epilogue : Zuka et Kyro atterrissent dans le jeu (noel-clans.ts, ATTERRISSAGE) */}
        {t && t.phase === 'fini' && <Atterrissage fr={fr} />}
        {t && <MotDesHeros moment={!t.moi && (t.phase === 'manche' || t.serment) ? 'tirage' : momentDe(t)} fr={fr} />}
        <button onClick={() => setLegende(true)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl border text-[11px] font-black tracking-widest"
          style={{ borderColor: OR + '88', color: OR }}>
          <BookOpen className="w-4 h-4" aria-hidden /> {fr ? 'LA LÉGENDE DE LA TRÊVE' : 'THE LEGEND OF THE TRUCE'}
        </button>
        <AnimatePresence>{legende && libre && <Legende fr={fr} onClose={() => setLegende(false)} />}</AnimatePresence>
        {t && t.phase !== 'avant' && t.phase !== 'vote' && (
          <Episodes fr={fr} cle={`${t.phase}-${t.manche ?? ''}-${t.moi ? 1 : 0}`} auto={ordre === 'attente'}
            onAuto={lance => setOrdre(lance ? 'film' : 'libre')} onFin={() => setOrdre('libre')} />
        )}

        {!t && !erreur && <Loader2 className="w-5 h-5 animate-spin text-muted-foreground my-8" aria-hidden />}
        {erreur && !t && (
          <button onClick={relire} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-card/80 border border-white/10 text-sm">
            <RotateCcw className="w-4 h-4" aria-hidden /> {fr ? 'Le tableau ne répond pas. Réessayer' : 'The board is not answering. Try again'}
          </button>
        )}
        <AnimatePresence>{verdict && <Verdict v={verdict} fr={fr} onDone={() => setVerdict(null)} />}</AnimatePresence>
        {message && <button onClick={() => setMessage(null)} className="w-full text-xs text-center rounded-xl border border-white/15 px-3 py-2">{message}</button>}

        {t && t.phase === 'avant' && (
          <Presentation t={t} fr={fr} nom={nom} courir60={() => partir(() => (SprinterApp as any).startOneShot(['60'], { levelIdx: 4 }))} />
        )}
        {t && t.phase === 'avant' && <Calendrier t={t} fr={fr} />}
        {t && t.phase === 'vote' && <VueVote t={t} fr={fr} voter={k => agir(voter(k))} />}
        {t && t.phase === 'departage' && !t.serment && (
          <VueDepartage t={t} fr={fr} moiKey={(nom || '').trim().toLowerCase()} courir={() => partir(courirDepartage)} />
        )}
        {t && (t.phase === 'manche' || t.phase === 'fini' || t.serment) && (
          <VueManche t={t} fr={fr} nom={nom} enRoute={enRoute} feu={feu}
            courir={ep => partir(() => courir(ep))} attaquer={attaquer} entrer={n => agir(entrer(n))}
            direct={ep => { onClose(); demanderDuelDirect(ep); }}
            demander={() => agir(pretendre())} pourLaPlace={pourLaPlace} />
        )}
        {t && t.phase !== 'avant' && t.phase !== 'vote' && <Calendrier t={t} fr={fr} />}
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------- la presentation */
/* L'ECRAN D'AVANT L'OUVERTURE (l'auteur, 28/11 : « c'est ca la presentation de
   l'evenement ? » — il n'y avait que le calendrier). Ce que c'est, comment ca
   marche en quatre temps, et ce qu'on peut faire DES MAINTENANT : les 8 premiers
   du 60 m au 7/12 sont les candidats chefs (worker/src/noel-equipes.js). */

/** Le temps qui reste avant `cible`, a partir de l'heure du tableau (simulee sur le test). */
function useRebours(maintenant: number, cible: number) {
  const [depuis] = useState(() => Date.now());
  const [ici, setIci] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setIci(Date.now()), 1000); return () => clearInterval(id); }, []);
  return Math.max(0, cible - (maintenant + (ici - depuis)));
}

/** Le rang du joueur au classement du 60 m (celui qui fait les candidats), ou null. */
function useRang60(nom: string) {
  const [rang, setRang] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    let vivant = true;
    const cle = (nom || '').trim().toLowerCase();
    if (!cle) { setRang(null); return; }
    fetchLeaderboard('60').then(l => {
      if (!vivant) return;
      const i = l.findIndex(e => (e.name || '').trim().toLowerCase() === cle);
      setRang(i >= 0 ? i + 1 : null);
    }).catch(() => { if (vivant) setRang(null); });
    return () => { vivant = false; };
  }, [nom]);
  return rang;
}

function Presentation({ t, fr, nom, courir60 }: { t: TableauEq; fr: boolean; nom: string; courir60: () => void }) {
  const reste = useRebours(t.maintenant, t.calendrier.vote);
  const rang = useRang60(nom);
  const R = { direct: 10, ...(t.regles || { candidats: 8, chefs: 4, duel: 5, defense: 3 }) };
  const j = Math.floor(reste / 86_400_000), h = Math.floor(reste / 3_600_000) % 24,
        m = Math.floor(reste / 60_000) % 60, sec = Math.floor(reste / 1000) % 60;
  const cases: [number, string][] = [[j, fr ? 'jours' : 'days'], [h, fr ? 'heures' : 'hours'], [m, 'min'], [sec, 's']];
  const etapes = [
    { Icone: Vote, titre: fr ? 'On élit 4 chefs' : '4 captains are elected',
      texte: fr ? `Le 7/12, les ${R.candidats} meilleurs du 60 m sont candidats. Tout le monde vote : les ${R.chefs} plus votés deviennent chefs d’équipe.`
                : `On 7/12, the top ${R.candidats} of the 60 m are candidates. Everyone votes: the ${R.chefs} most voted become team captains.` },
    { Icone: Users, titre: fr ? 'Tu rejoins une équipe' : 'You join a team',
      texte: fr ? 'Rouge, Vert, Or ou Glace : chaque arrivant va dans l’équipe la moins nombreuse. Les forces restent équilibrées.'
                : 'Red, Green, Gold or Ice: each newcomer joins the smallest team, so the forces stay even.' },
    { Icone: Swords, titre: fr ? 'Tu marques pour elle' : 'You score for it',
      texte: fr ? `Ton meilleur chrono du jour en salle (60, 200, 400, 60 haies) rapporte ses points FFA. Bats le fantôme d’un rival : +${R.duel}. Ton fantôme résiste : +${R.defense}, même quand tu n’es pas là. Gagne un duel en direct : +${R.direct}, deux fois plus.`
                : `Your best indoor time of the day (60, 200, 400, 60 hurdles) earns its FFA points. Beat a rival’s ghost: +${R.duel}. Your ghost holds: +${R.defense}, even when you are away. Win a live duel: +${R.direct}, twice as much.` },
    { Icone: Trophy, titre: fr ? 'Une équipe tombe à chaque manche' : 'One team falls each round',
      texte: fr ? 'Les 15 et 22/12, la dernière équipe est éliminée et ses joueurs rejoignent les survivantes. Finale le 25 : une seule équipe gagne Noël.'
                : 'On 15 and 22/12 the last team is out and its players join the survivors. Final on the 25th: one team wins Christmas.' },
  ];
  return (
    <div className="w-full flex flex-col gap-4">
      {/* L'accroche et le compte a rebours */}
      <div className="w-full rounded-2xl border-2 px-4 py-4 flex flex-col items-center gap-3 text-center"
        style={{ borderColor: GLACE, background: 'linear-gradient(135deg, rgba(255,90,90,0.18), rgba(74,222,128,0.12) 45%, rgba(255,212,38,0.16) 75%, rgba(191,230,255,0.14))' }}>
        <div className="flex gap-1.5" aria-hidden>
          {COULEURS.map(c => <span key={c} className="w-3 h-3 rounded-full" style={{ background: c, boxShadow: `0 0 10px ${c}` }} />)}
        </div>
        <div className="font-display font-black text-xl md:text-2xl leading-tight">
          {fr ? '4 équipes. 3 manches. Une seule gagne Noël.' : '4 teams. 3 rounds. Only one wins Christmas.'}
        </div>
        <div className="text-xs text-foreground/75 max-w-sm">
          {fr ? 'La battle royale de Noël : du 7 au 25 décembre, cours pour ton équipe, défends-la même absent, et survis aux éliminations.'
              : 'The Christmas battle royale: from 7 to 25 December, run for your team, defend it even when away, and survive the eliminations.'}
        </div>
        <div className="flex flex-col items-center gap-1">
          <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/70">
            {fr ? 'Ouverture du vote dans' : 'Vote opens in'}
          </span>
          <div className="flex gap-2">
            {cases.map(([v, l]) => (
              <div key={l} className="flex flex-col items-center rounded-xl bg-black/40 border border-white/10 px-2.5 py-1.5 min-w-[3.25rem]">
                <span className="font-display font-black text-xl tabular-nums" style={{ color: GLACE }}>{String(v).padStart(2, '0')}</span>
                <span className="text-[9px] uppercase tracking-wider text-white/60">{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ce qu'on peut faire des maintenant */}
      <div className="w-full rounded-2xl border px-3 py-3 flex items-center gap-3" style={{ borderColor: OR, background: 'rgba(255,212,38,0.08)' }}>
        <Crown className="w-7 h-7 shrink-0" style={{ color: OR }} aria-hidden />
        <div className="flex-1 min-w-0 flex flex-col">
          <span className="font-black text-sm leading-tight">{fr ? 'Deviens candidat chef' : 'Become a captain candidate'}</span>
          <span className="text-[11px] text-foreground/75 leading-snug">
            {rang === undefined ? '…'
              : rang && rang <= R.candidats ? (fr ? `Tu es ${rang}ᵉ au 60 m : tu serais candidat. Tiens ta place jusqu’au 7/12 !` : `You are #${rang} on the 60 m: you would be a candidate. Hold on until 7/12!`)
              : rang ? (fr ? `Tu es ${rang}ᵉ au 60 m. Entre dans le top ${R.candidats} avant le 7/12.` : `You are #${rang} on the 60 m. Make the top ${R.candidats} before 7/12.`)
              : (fr ? `Les ${R.candidats} premiers du 60 m le 7/12 seront candidats. Pose ton chrono !` : `The top ${R.candidats} of the 60 m on 7/12 will be candidates. Set your time!`)}
          </span>
        </div>
        <button onClick={courir60} className="shrink-0 flex items-center gap-1 px-3 py-2 rounded-xl text-black text-xs font-black tracking-wider" style={{ background: OR }}>
          <Play className="w-3.5 h-3.5" aria-hidden /> {fr ? '60 M' : '60 M'}
        </button>
      </div>

      {/* Comment ca marche */}
      <div className="w-full flex flex-col gap-2">
        <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? 'Comment ça marche' : 'How it works'}</h3>
        {etapes.map(({ Icone, titre, texte }, i) => (
          <div key={titre} className="flex gap-3 rounded-2xl border border-white/10 bg-card/40 px-3 py-2.5">
            <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center font-black"
              style={{ background: `${COULEURS[i]}26`, color: COULEURS[i] }}>
              <Icone className="w-5 h-5" aria-hidden />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-black text-sm leading-tight">{i + 1}. {titre}</span>
              <span className="text-[11px] text-foreground/75 leading-snug">{texte}</span>
            </div>
          </div>
        ))}
        <div className="flex items-center gap-2 text-[10px] text-muted-foreground px-1">
          <Timer className="w-3.5 h-3.5 shrink-0" aria-hidden />
          {fr ? 'Pause pendant le championnat de France (19-20/12) : rien ne compte.' : 'Break during the French championship (19-20/12): nothing counts.'}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- vote */

/* LE VOTE DES CHEFS (l'auteur, 07/12 : « trop plat et monotone, montre de
   l'enjeu »). Avant : six paragraphes de regles puis la liste au chrono du
   60 m. Maintenant : le rebours de la cloture, les 4 couronnes, l'egalite a
   la frontiere (une voix peut faire un chef), le classement AUX VOIX coupe
   par la ligne des chefs, et les regles repliees. Le decompte recopie
   compterChefs (worker/src/noel-equipes.js) : voix puis rang au 60 m ; les
   couleurs suivent le rang au 60 m des 4 chefs, pas leurs voix. */

type LigneVote = TableauEq['candidats'][number];

/** Qui serait chef si le vote fermait maintenant (miroir de compterChefs). */
function decompte(candidats: LigneVote[], chefs: number) {
  const l = [...candidats].sort((a, b) => b.voix - a.voix || a.rang - b.rang);
  if (l.length <= chefs) return { l, surs: l, egalite: [] as LigneVote[], places: 0, seuil: 0 };
  const seuil = l[chefs - 1].voix;
  const surs = l.filter(c => c.voix > seuil);
  const egalite = l.filter(c => c.voix === seuil);
  const places = chefs - surs.length;
  if (egalite.length === places) return { l, surs: [...surs, ...egalite], egalite: [], places: 0, seuil };
  return { l, surs, egalite, places, seuil };
}

function VueVote({ t, fr, voter }: { t: TableauEq; fr: boolean; voter: (k: string) => void }) {
  const reduit = useAnimationsReduites();
  const reste = useRebours(t.maintenant, t.calendrier.voteFin);
  const [copie, setCopie] = useState(false);
  const R = t.regles;
  const d = decompte(t.candidats, R.chefs);
  const complet = d.surs.length === R.chefs;
  // Les couronnes : couleurs d'equipe seulement quand les 4 chefs sont fixes
  // (le worker les range alors par rang au 60 m : Rouge, Vert, Or, Glace).
  const sieges: (LigneVote | null)[] = complet
    ? [...d.surs].sort((a, b) => a.rang - b.rang)
    : [...d.surs, ...Array(R.chefs - d.surs.length).fill(null)];
  const couleurDe = (c: LigneVote) => complet ? COULEURS[sieges.indexOf(c)] : OR;
  const h = Math.floor(reste / 3_600_000), m = Math.floor(reste / 60_000) % 60, s = Math.floor(reste / 1000) % 60;
  const mien = t.candidats.find(c => c.key === t.mon_vote);
  const C = t.calendrier;
  const jour = (ms: number) => new Date(ms).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'numeric', timeZone: 'Europe/Paris' });
  const partager = async () => {
    const url = `${location.origin}${BASE}/`;
    const texte = mien
      ? (fr ? `Vote ${mien.name} chef d’équipe pour Noël sur Sprinter !` : `Vote ${mien.name} as a Christmas team captain on Sprinter!`)
      : (fr ? 'Viens voter pour les chefs d’équipe de Noël sur Sprinter !' : 'Come vote for the Christmas team captains on Sprinter!');
    try { if (navigator.share) { await navigator.share({ text: texte, url }); return; } } catch { return; }
    try { await navigator.clipboard.writeText(`${texte} ${url}`); setCopie(true); setTimeout(() => setCopie(false), 2000); } catch { /* rien de plus */ }
  };
  const etapes: [string, string, string | null][] = [
    [fr ? 'Vote' : 'Vote', fr ? 'maintenant' : 'now', OR],
    [fr ? 'Équipes' : 'Teams', jour(C.manches[0]?.debut ?? C.departageFin), null],
    [fr ? '1 tombe' : '1 out', jour(C.manches[0]?.fin ?? 0), '#ff5a5a'],
    [fr ? '1 tombe' : '1 out', jour(C.manches[1]?.fin ?? 0), '#ff5a5a'],
    [fr ? 'Finale' : 'Final', jour(C.manches[2]?.fin ?? 0), null],
  ];
  const coupe = d.surs.length;

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Le rebours et les couronnes */}
      <div className="w-full rounded-2xl border-2 px-3 py-4 flex flex-col items-center gap-3 text-center"
        style={{ borderColor: GLACE, background: 'linear-gradient(135deg, rgba(255,90,90,0.15), rgba(74,222,128,0.1) 45%, rgba(255,212,38,0.13) 75%, rgba(191,230,255,0.12))' }}>
        <span className="text-[10px] font-bold tracking-[0.2em] uppercase text-white/70">{fr ? 'Le vote ferme dans' : 'Voting closes in'}</span>
        <div className="flex gap-2">
          {([[h, fr ? 'heures' : 'hours'], [m, 'min'], [s, 's']] as [number, string][]).map(([v, l]) => (
            <div key={l} className="flex flex-col items-center rounded-xl bg-black/45 border border-white/10 px-3 py-1.5 min-w-[3.6rem]">
              <span className="font-display font-black text-2xl tabular-nums" style={{ color: GLACE }}>{String(v).padStart(2, '0')}</span>
              <span className="text-[9px] uppercase tracking-wider text-white/60">{l}</span>
            </div>
          ))}
        </div>
        <div className="font-display font-black text-lg leading-tight">
          {fr ? `${R.chefs} couronnes. ${t.candidats.length} candidats.` : `${R.chefs} crowns. ${t.candidats.length} candidates.`}
        </div>
        <div className="w-full grid grid-cols-4 gap-1.5">
          {sieges.map((c, i) => {
            const coul = complet ? COULEURS[i] : (c ? OR : 'rgba(255,255,255,0.35)');
            return (
              <motion.div key={c ? c.key : `vide${i}`} layout={!reduit}
                className="rounded-xl px-1 py-2 flex flex-col items-center min-w-0"
                style={{ border: `2px ${c ? 'solid' : 'dashed'} ${coul}`, background: c ? `${coul}1f` : 'transparent' }}>
                {c ? <Crown className="w-5 h-5" style={{ color: coul }} aria-hidden />
                   : <span className="font-black text-lg leading-5" style={{ color: coul }}>?</span>}
                <span className="text-[11px] font-black truncate max-w-full mt-1">{c ? c.name : (fr ? 'À prendre' : 'Open')}</span>
                <span className="text-[10px] truncate max-w-full" style={{ color: coul }}>
                  {complet ? L(clanDe(i).nom, fr) : (c ? (fr ? 'chef' : 'captain') : '')}
                </span>
              </motion.div>
            );
          })}
        </div>
        {d.egalite.length > 0 && (
          <div className="w-full rounded-xl px-3 py-2 flex items-center gap-2.5 text-left text-xs" style={{ background: 'rgba(255,212,38,0.1)', border: '1px solid rgba(255,212,38,0.55)' }}>
            <Swords className="w-5 h-5 shrink-0" style={{ color: OR }} aria-hidden />
            <span>
              <b className="font-black">{fr ? `${d.egalite.length} candidats à égalité pour ${d.places} couronne${d.places > 1 ? 's' : ''}.` : `${d.egalite.length} candidates tied for ${d.places} crown${d.places > 1 ? 's' : ''}.`}</b>{' '}
              {fr ? 'Une seule voix peut faire un chef. Sinon : départage au 200 m en salle.' : 'A single vote can make a captain. Otherwise: a 200 m indoor decider.'}
            </span>
          </div>
        )}
      </div>

      {/* Le classement aux voix, coupe par la ligne des chefs */}
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80 mt-1">
        {fr ? 'Si le vote fermait maintenant' : 'If voting closed now'}
      </h3>
      <div className="w-full flex flex-col gap-1.5">
        {d.l.map((c, i) => {
          const chef = d.surs.includes(c);
          const mienC = t.mon_vote === c.key;
          const devant = d.l[1];
          const sous = chef
            ? (i === 0 && devant && devant.voix < c.voix
                ? (fr ? `en tête de ${c.voix - devant.voix} voix` : `ahead by ${c.voix - devant.voix} vote${c.voix - devant.voix > 1 ? 's' : ''}`)
                : (fr ? 'chef si ça ferme' : 'captain if it closes'))
            : null;
          const manque = d.seuil - c.voix + 1;
          return (
            <React.Fragment key={c.key}>
              {i === coupe && coupe < d.l.length && (
                <div className="flex items-center gap-2 my-1.5" aria-hidden>
                  <span className="flex-1 border-t-2 border-dashed" style={{ borderColor: GLACE }} />
                  <span className="text-[10px] font-black tracking-[0.15em]" style={{ color: GLACE }}>{fr ? 'LIGNE DES CHEFS' : 'CAPTAINS LINE'}</span>
                  <span className="flex-1 border-t-2 border-dashed" style={{ borderColor: GLACE }} />
                </div>
              )}
              <motion.button layout={!reduit} onClick={() => voter(c.key)}
                className="relative w-full rounded-xl border-2 px-3 py-2 flex items-center gap-3 text-left"
                style={{ borderColor: mienC ? OR : 'rgba(255,255,255,0.1)', background: mienC ? 'rgba(255,212,38,0.09)' : 'rgba(255,255,255,0.03)', opacity: chef ? 1 : 0.9 }}>
                <span className="w-6 flex justify-center shrink-0">
                  {chef ? <Crown className="w-5 h-5" style={{ color: couleurDe(c) }} aria-hidden />
                        : <span className="text-sm font-black text-muted-foreground">{c.voix === d.seuil ? '=' : '·'}</span>}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="font-black truncate block">{c.name}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {secondes(c.ms, fr)} s · {sous ?? <span style={{ color: OR }}>{fr ? `à ${manque} voix d’une couronne` : `${manque} vote${manque > 1 ? 's' : ''} from a crown`}</span>}
                  </span>
                </span>
                <span className="font-display font-black text-xl tabular-nums">{c.voix}</span>
                <span className="text-[10px] font-black px-2 py-1 rounded-lg shrink-0" style={{ background: mienC ? OR : 'rgba(255,255,255,0.1)', color: mienC ? 'black' : undefined }}>
                  {mienC ? (fr ? 'TA VOIX' : 'YOUR VOTE') : (<span className="flex items-center gap-1"><Vote className="w-3 h-3" aria-hidden />{fr ? 'VOTER' : 'VOTE'}</span>)}
                </span>
              </motion.button>
            </React.Fragment>
          );
        })}
        {!t.candidats.length && <p className="text-xs text-muted-foreground text-center">{fr ? 'Pas encore de candidats.' : 'No candidates yet.'}</p>}
      </div>
      <p className="text-[10px] text-muted-foreground text-center -mt-1">
        {fr ? `Une voix par appareil, tu peux changer d’avis jusqu’au ${date(C.voteFin, fr)}.` : `One vote per device, you can change it until ${date(C.voteFin, fr)}.`}
      </p>

      {/* Faire voter ses amis */}
      <button onClick={partager} className="w-full rounded-xl border px-3 py-2.5 flex items-center gap-3 text-left" style={{ borderColor: 'rgba(191,230,255,0.45)' }}>
        <Users className="w-5 h-5 shrink-0" style={{ color: GLACE }} aria-hidden />
        <span className="flex-1 text-xs">
          {copie ? (fr ? 'Lien copié : envoie-le à tes amis' : 'Link copied: send it to your friends')
            : mien ? (fr ? `Fais voter tes amis pour ${mien.name}` : `Get your friends to vote for ${mien.name}`)
            : (fr ? 'Vote, puis fais voter tes amis' : 'Vote, then get your friends to vote')}
        </span>
        <span className="text-[10px] font-black px-2.5 py-1.5 rounded-lg text-black" style={{ background: GLACE }}>{fr ? 'PARTAGER' : 'SHARE'}</span>
      </button>

      {/* Le parcours, puis les regles repliees */}
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80 mt-2">{fr ? 'Le parcours' : 'The road'}</h3>
      <div className="relative flex justify-between px-0.5">
        <span className="absolute top-[9px] left-4 right-4 border-t-2 border-white/15" aria-hidden />
        {etapes.map(([nom, quand, coul], i) => (
          <div key={i} className="relative z-10 flex flex-col items-center text-center text-[10px] leading-tight" style={{ color: i === 0 ? OR : 'rgba(255,255,255,0.6)' }}>
            {i === etapes.length - 1
              ? <Trophy className="w-[18px] h-[18px] mb-1" style={{ color: OR }} aria-hidden />
              : <span className="w-[18px] h-[18px] rounded-full mb-1 border-2" style={{ background: i === 0 ? OR : '#0b1020', borderColor: coul ?? 'rgba(255,255,255,0.5)' }} />}
            <span>{nom}</span><span>{quand}</span>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5 text-center">
        {([['FFA', fr ? 'ton chrono du jour' : 'your best time', GLACE], [`+${R.duel}`, fr ? 'fantôme battu' : 'ghost beaten', GLACE], [`+${R.direct ?? 2 * R.duel}`, fr ? 'duel en direct' : 'live duel', OR]] as [string, string, string][]).map(([v, l, c]) => (
          <div key={l} className="rounded-xl bg-white/5 px-1 py-2">
            <div className="font-display font-black text-base" style={{ color: c }}>{v}</div>
            <div className="text-[10px] text-muted-foreground">{l}</div>
          </div>
        ))}
      </div>
      <details className="w-full group">
        <summary className="text-xs font-bold text-center cursor-pointer list-none" style={{ color: GLACE }}>
          {fr ? 'Toutes les règles' : 'All the rules'} <span className="inline-block group-open:rotate-180 transition-transform">▾</span>
        </summary>
        <div className="mt-2"><CommentCaMarche t={t} fr={fr} /></div>
      </details>
    </div>
  );
}

/** Les regles du jeu, en clair, pendant le vote (worker/src/noel-equipes.js fait foi). */
function CommentCaMarche({ t, fr }: { t: TableauEq; fr: boolean }) {
  const R = { direct: 2 * t.regles.duel, ...t.regles };
  const epreuves = R.epreuves.map(ep => NOM_EPREUVE[ep]?.[fr ? 'fr' : 'en'] ?? ep).join(' · ');
  const points = fr
    ? [
        `${R.chefs} chefs, ${R.chefs} équipes. Après le vote, tu rejoins une équipe : la moins nombreuse, pour que les forces restent égales.`,
        `Épreuves en salle : ${epreuves}. Ton meilleur chrono du jour dans chaque épreuve rapporte ses points FFA à ton équipe.`,
        `Bats le fantôme d’un joueur adverse : +${R.duel} pour ton équipe. S’il te bat, la sienne prend +${R.defense}. Même absent, tu défends ton équipe.`,
        `Une victoire dans un duel en direct contre un joueur adverse rapporte deux fois plus : +${R.direct} pour ton équipe. Une fois par adversaire, par jour et par épreuve.`,
        'Trois manches, points remis à zéro à chaque manche. À la fin des manches 1 et 2, la dernière équipe est éliminée et ses joueurs sont répartis dans les autres.',
        'La manche 3 est la finale : la meilleure équipe gagne Noël. Pendant le championnat de France, rien ne compte.',
      ]
    : [
        `${R.chefs} captains, ${R.chefs} teams. After the vote, you join a team: the smallest one, so the sides stay even.`,
        `Indoor events: ${epreuves}. Your best time of the day in each event gives its FFA points to your team.`,
        `Beat a rival player's ghost: +${R.duel} for your team. If it beats you, theirs takes +${R.defense}. Even when you're away, you defend your team.`,
        `A win in a live duel against a rival player is worth twice as much: +${R.direct} for your team. Once per opponent, per day and per event.`,
        'Three rounds, points reset each round. At the end of rounds 1 and 2, the last team is out and its players are shared among the others.',
        'Round 3 is the final: the best team wins Christmas. During the French championship, nothing counts.',
      ];
  return (
    <div className="w-full rounded-2xl border border-white/12 bg-card/60 px-3 py-3">
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase mb-2" style={{ color: GLACE }}>
        {fr ? 'Comment ça marche' : 'How it works'}
      </h3>
      <ol className="flex flex-col gap-1.5">
        {points.map((l, i) => (
          <li key={i} className="flex gap-2 text-xs text-foreground/85 leading-snug">
            <span className="shrink-0 w-4 text-center font-black tabular-nums" style={{ color: GLACE }}>{i + 1}</span>
            <span>{l}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------------------------------------------------------------- departage */

function VueDepartage({ t, fr, moiKey, courir }: { t: TableauEq; fr: boolean; moiKey: string; courir: () => void }) {
  const d = t.departage;
  if (!d) return null;
  const jeSuis = d.egalite.some(x => x.key === moiKey);
  return (
    <div className="w-full flex flex-col gap-2">
      <p className="text-xs text-foreground/80 text-center">
        {fr ? `Égalité de voix : ${d.places} place${d.places > 1 ? 's' : ''} de chef pour ${d.egalite.length}. Le meilleur 200 m en salle avant le ${date(t.calendrier.departageFin, fr)} l’emporte.`
            : `Tied votes: ${d.places} captain seat${d.places > 1 ? 's' : ''} for ${d.egalite.length}. The best indoor 200 m before ${date(t.calendrier.departageFin, fr)} wins.`}
      </p>
      {[...d.egalite].sort((a, b) => (a.ms ?? Infinity) - (b.ms ?? Infinity)).map(x => (
        <div key={x.key} className="w-full rounded-xl border border-white/12 px-3 py-2 flex items-center justify-between">
          <span className="font-black">{x.name}</span>
          <span className="tabular-nums text-sm">{x.ms != null ? `${secondes(x.ms, fr)} s` : (fr ? 'pas encore couru' : 'not run yet')}</span>
        </div>
      ))}
      {jeSuis && (
        <button onClick={courir} className="w-full rounded-xl py-3 font-black text-black" style={{ background: OR }}>
          {fr ? 'COURIR LE 200 M' : 'RUN THE 200 M'}
        </button>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- manches */

function VueManche({ t, fr, nom, enRoute, courir, attaquer, entrer, direct, demander, pourLaPlace, feu }: {
  feu: OuvertureFeu | null;
  t: TableauEq; fr: boolean; nom: string | null; enRoute: string | null;
  courir: (epreuve: string) => void; attaquer: (k: string, epreuve: string) => void; entrer: (n: number) => void;
  direct: (epreuve: string) => void;
  demander: () => void; pourLaPlace: (chef: string, aUnFantome: boolean) => void;
}) {
  const [epreuve, setEpreuve] = useState<string>(EPREUVES_NOEL[0]);
  const moi = t.moi;
  const mienne = moi ? t.equipes.find(e => e.n === moi.equipe) : null;
  const actives = t.equipes.filter(e => e.eliminee == null);
  const tri = [...t.equipes].sort((a, b) => (a.eliminee == null ? 0 : 1) - (b.eliminee == null ? 0 : 1) || b.score - a.score);
  // Les fantomes a defier : les joueurs des autres equipes actives qui ont couru l'epreuve choisie.
  const proies = t.phase === 'manche' && moi
    ? actives.filter(e => e.n !== moi.equipe).flatMap(e => e.membres.filter(m => m.fantomes[epreuve] != null)
        .map(m => ({ ...m, ms: m.fantomes[epreuve], equipe: e.n, fait: !!moi.affrontes?.[epreuve]?.includes(m.key) })))
        // deja affrontes aujourd'hui en bas : ils ne rapportent plus rien avant demain
        .sort((a, b) => Number(a.fait) - Number(b.fait) || a.ms - b.ms)
    : [];
  const fin = t.manche ? t.calendrier.manches.find(m => m.n === t.manche)?.fin : null;

  return (
    <div className="w-full flex flex-col gap-3">
      {t.vainqueur && (
        <div className="w-full rounded-2xl border-2 px-3 py-3 text-center flex flex-col items-center gap-1" style={{ borderColor: COULEURS[t.vainqueur.equipe] }}>
          <img src={urlBanniere(t.vainqueur.equipe, fr)} alt="" className="w-16 h-24" />
          <Trophy className="w-6 h-6" style={{ color: OR }} aria-hidden />
          <div className="font-black text-lg" style={{ color: COULEURS[t.vainqueur.equipe] }}>
            {fr ? `${L(clanDe(t.vainqueur.equipe).nom, fr)} gagnent Noël` : `${L(clanDe(t.vainqueur.equipe).nom, fr)} win Christmas`}
          </div>
          <div className="text-xs text-foreground/80">{L(clanDe(t.vainqueur.equipe).sacre, fr)}</div>
          <div className="text-xs text-muted-foreground">{fr ? `${t.vainqueur.points} points en finale` : `${t.vainqueur.points} points in the final`}</div>
        </div>
      )}
      {t.phase === 'manche' && (
        <div className="text-center">
          <div className="font-black" style={{ color: t.pause ? GLACE : OR }}>
            {t.pause ? (fr ? 'TRÊVE DU SOLSTICE : championnat de France, rien ne compte' : 'SOLSTICE TRUCE: French championship, nothing counts')
                     : t.manche === 3 ? (fr ? 'FINALE' : 'FINAL') : (fr ? `MANCHE ${t.manche} SUR 3` : `ROUND ${t.manche} OF 3`)}
          </div>
          {fin && <div className="text-[10px] text-muted-foreground">
            {t.manche === 3 ? (fr ? `Vainqueur le ${date(fin, fr)}` : `Winner on ${date(fin, fr)}`)
                            : (fr ? `Le dernier clan éteindra sa torche le ${date(fin, fr)}` : `The last clan puts out its torch on ${date(fin, fr)}`)}
          </div>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {tri.map(e => <CarteEquipe key={e.n} e={e} fr={fr} mienne={mienne?.n === e.n} />)}
      </div>

      {t.serment && (
        !nom ? <p className="text-xs text-center text-muted-foreground">{fr ? 'Choisis ton nom pour entrer dans la Trêve.' : 'Pick your name to join the Truce.'}</p>
        : !moi ? <ChoixDuClan t={t} fr={fr} entrer={entrer} />
        : (
          <>
            <MonClan n={moi.equipe} fr={fr} />
            <p className="text-xs text-center text-foreground/80">
              {fr ? `Ton serment est prêté. Les courses comptent à partir de la manche 1, le ${date(t.calendrier.departageFin, fr)}.`
                  : `Your oath is sworn. Races count from round 1, on ${date(t.calendrier.departageFin, fr)}.`}
            </p>
          </>
        )
      )}
      {t.phase === 'manche' && (
        !nom ? <p className="text-xs text-center text-muted-foreground">{fr ? 'Choisis ton nom pour entrer dans la Trêve.' : 'Pick your name to join the Truce.'}</p>
        : !moi ? (
          <ChoixDuClan t={t} fr={fr} entrer={entrer} />
        ) : (
          <>
            <MonClan n={moi.equipe} fr={fr} />
            <p className="text-xs text-center text-foreground/80">
              {fr ? `Dans chaque épreuve, ton meilleur chrono du jour est ton offrande : ses points FFA vont à ton clan. Bats le fantôme d’un champion adverse : +${t.regles.duel}. S’il te bat, son clan prend +${t.regles.defense}. Gagne un duel en direct : +${t.regles.direct ?? 2 * t.regles.duel}, deux fois plus.`
                  : `In each event, your best time of the day is your offering: its FFA points go to your clan. Beat a rival champion's ghost: +${t.regles.duel}. If it beats you, their clan takes +${t.regles.defense}. Win a live duel: +${t.regles.direct ?? 2 * t.regles.duel}, twice as much.`}
            </p>
            <div className="grid grid-cols-4 gap-1" role="tablist">
              {EPREUVES_NOEL.map(ep => (
                <button key={ep} role="tab" aria-selected={ep === epreuve} onClick={() => setEpreuve(ep)}
                  className="rounded-lg py-2 text-[11px] font-black border"
                  style={ep === epreuve ? { background: COULEURS[moi.equipe], color: 'black', borderColor: COULEURS[moi.equipe] } : { borderColor: 'rgba(255,255,255,0.15)' }}>
                  {NOM_EPREUVE[ep][fr ? 'fr' : 'en']}
                </button>
              ))}
            </div>
            <button onClick={() => courir(epreuve)} disabled={t.pause} className="w-full rounded-xl py-3 font-black text-black disabled:opacity-40"
                    style={{ background: COULEURS[moi.equipe] }}>
              {fr ? `COURIR LE ${NOM_EPREUVE[epreuve].fr.toUpperCase()} POUR ${L(clanDe(moi.equipe).nom, fr).toUpperCase()}` : `RUN THE ${NOM_EPREUVE[epreuve].en.toUpperCase()} FOR ${L(clanDe(moi.equipe).nom, fr).toUpperCase()}`}
            </button>
            {/* Le duel en direct : la piste du salon de l'accueil, a deux, sur cette
                epreuve. Le 60 m haies fait passer dans Hurdlers (demanderDuelDirect). */}
            {DUELS_OUVERTS && !t.pause && t.phase === 'manche' && (
              <button onClick={() => direct(epreuve)}
                className="w-full rounded-xl py-3 font-black border-2 flex items-center justify-center gap-2"
                style={{ borderColor: COULEURS[moi.equipe], color: COULEURS[moi.equipe] }}>
                <Radio className="w-4 h-4" aria-hidden />
                {fr ? `DUEL EN DIRECT · ${NOM_EPREUVE[epreuve].fr.toUpperCase()} · +${t.regles.direct ?? 2 * t.regles.duel}`
                    : `LIVE DUEL · ${NOM_EPREUVE[epreuve].en.toUpperCase()} · +${t.regles.direct ?? 2 * t.regles.duel}`}
              </button>
            )}
            {/* LA PLACE DU CHEF : un duel au 200 m, interne au clan, 6 pretendants a la fois (worker, « la place du chef ») */}
            {mienne && mienne.eliminee == null && moi.place_chef && (
              <PlaceDuChef t={t} e={mienne} fr={fr} enRoute={enRoute} demander={demander} pourLaPlace={pourLaPlace} />
            )}
            {proies.length > 0 && !t.pause && (
              <div className="w-full flex flex-col gap-1">
                <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? `Duels de champions · ${NOM_EPREUVE[epreuve].fr}` : `Champions’ duels · ${NOM_EPREUVE[epreuve].en}`}</h3>
                <p className="text-[10px] text-muted-foreground -mt-0.5">{fr ? 'Même absent, ton ombre défend ton clan.' : 'Even when you’re away, your shadow defends your clan.'}</p>
                {proies.slice(0, 20).map(p => (
                  <button key={p.key} onClick={() => attaquer(p.key, epreuve)} disabled={!!enRoute}
                    className={`w-full rounded-xl border px-3 py-2 flex items-center gap-2 text-left ${p.fait ? 'opacity-45' : ''}`}
                    style={{ borderColor: COULEURS[p.equipe] + '88' }}>
                    <Ghost className="w-4 h-4 shrink-0" style={{ color: COULEURS[p.equipe] }} aria-hidden />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold truncate">{p.name}{p.chef ? ' 👑' : ''}</span>
                      {p.fait && <span className="block text-[10px] text-muted-foreground">{fr ? 'Déjà affronté aujourd’hui · 0 pt jusqu’à demain' : 'Already faced today · 0 pts until tomorrow'}</span>}
                    </span>
                    <span className="tabular-nums text-sm">{secondes(p.ms, fr)} s</span>
                    {enRoute === p.key ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Swords className="w-4 h-4" aria-hidden />}
                  </button>
                ))}
              </div>
            )}
          </>
        )
      )}
      <Fil fil={t.fil} couronnes={t.couronnes || []} equipes={t.equipes} fr={fr} />
      <FeuDeCamp t={t} fr={fr} couleurs={COULEURS} phraseFil={f => phraseDuFil(f, fr)} ouverture={feu} />
    </div>
  );
}

/**
 * LA PLACE DU CHEF (l'auteur, 11/12/2026) : un membre du clan demande un duel au 200 m contre son chef, au plus
 * 6 pretendants a la fois ; il court UN 200 m contre le fantome 200 m du chef, et le bat pour prendre sa place.
 * Sans fantome du chef, le chrono attend 24 h que le chef reponde ; sinon, forfait. Regles : worker/src/noel-equipes.js.
 */
function PlaceDuChef({ t, e, fr, enRoute, demander, pourLaPlace }: {
  t: TableauEq; e: EquipeNoel; fr: boolean; enRoute: string | null;
  demander: () => void; pourLaPlace: (chef: string, aUnFantome: boolean) => void;
}) {
  const pc = t.moi!.place_chef!;
  const k = clanDe(e.n);
  const c = COULEURS[e.n];
  const max = t.regles.pretendants ?? 6;
  const pret = e.pretendants || [];
  const chefMs = e.membres.find(m => m.key === e.chef_key)?.fantomes['200s'] ?? null;
  const titre = L(k.champion, fr);
  const heure = (q: number) => new Date(q).toLocaleString(fr ? 'fr-FR' : 'en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  const m = pc.mienne;
  let action: React.ReactNode = null;
  if (pc.peut === 'ok') {
    action = (
      <button onClick={demander} className="w-full rounded-xl py-2.5 font-black text-black flex items-center justify-center gap-2" style={{ background: c }}>
        <Crown className="w-4 h-4" aria-hidden />{fr ? `DEMANDER LE DUEL · 200 M` : `CHALLENGE FOR THE SEAT · 200 M`}
      </button>
    );
  } else if (pc.peut === 'deja' && m && m.ms == null) {
    action = (
      <button onClick={() => pourLaPlace(e.chef_key, chefMs != null)} disabled={!!enRoute}
        className="w-full rounded-xl py-2.5 font-black text-black flex items-center justify-center gap-2 disabled:opacity-50" style={{ background: c }}>
        {enRoute === 'place-du-chef' ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Swords className="w-4 h-4" aria-hidden />}
        {chefMs != null
          ? (fr ? `COURIR CONTRE ${e.chef.toUpperCase()} · ${secondes(chefMs, fr)} S` : `RACE ${e.chef.toUpperCase()} · ${secondes(chefMs, false)} S`)
          : (fr ? 'COURIR TON 200 M' : 'RUN YOUR 200 M')}
      </button>
    );
  }
  const note = pc.peut === 'chef' ? (fr ? `C’est toi, le ${titre}. Pour garder ta place, ton fantôme 200 m doit tenir.` : `You are the ${titre}. To keep your seat, your 200 m ghost must hold.`)
    : pc.peut === 'deja' && m ? (m.ms == null
        ? (fr ? `Ta demande court jusqu’à ${heure(m.echeance)}. Un seul essai : le premier 200 m lancé d’ici.` : `Your challenge runs until ${heure(m.echeance)}. One try: the first 200 m started here.`)
        : (fr ? `Ton 200 m (${secondes(m.ms, fr)} s) attend que ${e.chef} pose le sien, jusqu’à ${heure(m.echeance)}. Sans réponse, la place est à toi.`
              : `Your 200 m (${secondes(m.ms, false)} s) waits for ${e.chef} to set one, until ${heure(m.echeance)}. No answer, the seat is yours.`))
    : pc.peut === 'demain' ? (fr ? 'Une demande par jour : reviens demain.' : 'One challenge a day: come back tomorrow.')
    : pc.peut === 'complet' ? (fr ? `${max} prétendants déjà : attends qu’une place se libère.` : `${max} challengers already: wait for a slot.`)
    : pc.peut === 'ferme' ? (fr ? 'Pas de duel pour la place pendant la trêve du solstice.' : 'No seat duels during the solstice truce.')
    : null;
  return (
    <div className="w-full rounded-2xl border-2 px-3 py-2.5 flex flex-col gap-2" style={{ borderColor: OR + '99', background: OR + '0d' }}>
      <div className="flex items-center gap-2">
        <Crown className="w-5 h-5 shrink-0" style={{ color: OR }} aria-hidden />
        <div className="flex-1 min-w-0">
          <div className="text-[11px] font-black tracking-[0.2em] uppercase" style={{ color: OR }}>{fr ? `La place du ${titre}` : `The ${titre}’s seat`}</div>
          <div className="text-xs text-foreground/80 truncate">
            {e.chef} · {chefMs != null ? (fr ? `200 m : ${secondes(chefMs, fr)} s` : `200 m: ${secondes(chefMs, false)} s`) : (fr ? 'pas encore de 200 m' : 'no 200 m yet')}
          </div>
        </div>
        <span className="text-[11px] font-black tabular-nums shrink-0" style={{ color: pret.length >= max ? COULEURS[0] : 'white' }}>{pret.length}/{max}</span>
      </div>
      <p className="text-[11px] text-foreground/75 leading-snug">
        {fr ? `Un duel au 200 m, entre membres du clan. Bats le fantôme 200 m de ton chef et prends sa place. ${max} prétendants au plus à la fois, une demande par jour.`
            : `A 200 m duel, within the clan. Beat your captain’s 200 m ghost and take the seat. ${max} challengers at most at once, one challenge a day.`}
      </p>
      {pret.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {pret.map(p => (
            <span key={p.key} className="text-[10px] font-bold rounded-full border px-2 py-0.5" style={{ borderColor: c + '88' }}>
              {p.name}{p.couru ? ' ⏱' : ''}
            </span>
          ))}
        </div>
      )}
      {action}
      {note && <p className="text-[10px] text-center text-muted-foreground">{note}</p>}
    </div>
  );
}

function CarteEquipe({ e, fr, mienne }: { e: EquipeNoel; fr: boolean; mienne: boolean }) {
  const c = COULEURS[e.n];
  const k = clanDe(e.n);
  const out = e.eliminee != null;
  return (
    <div className="rounded-2xl border-2 px-2 py-2 flex gap-2" style={{ borderColor: c, opacity: out ? 0.45 : 1, background: mienne ? c + '22' : undefined }}>
      <img src={urlBanniere(e.n, fr)} alt="" className="w-10 h-[3.75rem] shrink-0" style={{ filter: out ? 'grayscale(1)' : undefined }} />
      <div className="flex-1 min-w-0 flex flex-col gap-0.5">
        {/* « ton clan » sur sa propre ligne : a cote du nom, il etait coupe (10/12) */}
        <div className="text-[9px] font-black tracking-widest uppercase truncate" style={{ color: c }}>{L(k.nom, fr)}</div>
        {mienne && <div className="-mt-0.5 text-[9px] font-black tracking-widest uppercase text-white/80">{fr ? 'ton clan' : 'your clan'}</div>}
        <div className="font-black truncate flex items-center gap-1 text-sm"><Crown className="w-3.5 h-3.5 shrink-0" style={{ color: OR }} aria-hidden />{e.chef}</div>
        {/* le score a 3 chiffres poussait « 2 coureurs » a la ligne, colle au score (10/12) */}
        <div className="flex items-baseline justify-between flex-wrap gap-x-1">
          <span className="font-display font-black text-2xl tabular-nums leading-none">{out ? '—' : e.score}</span>
          <span className="text-[10px] text-muted-foreground whitespace-nowrap">{e.effectif} {fr ? (e.effectif > 1 ? 'coureurs' : 'coureur') : (e.effectif === 1 ? 'runner' : 'runners')}</span>
        </div>
        {out && <div className="text-[10px] font-black leading-tight" style={{ color: c }}>{fr ? `TORCHE ÉTEINTE (manche ${e.eliminee})` : `TORCH OUT (round ${e.eliminee})`}</div>}
      </div>
    </div>
  );
}

/** Les quatre bannieres cote a cote, chacune avec sa devise ; celles des clans eteints, en gris. */
function LesBannieres({ t, fr }: { t: TableauEq | null; fr: boolean }) {
  const reduit = useAnimationsReduites();
  return (
    <div className="w-full grid grid-cols-4 gap-2">
      {CLANS.map((k, i) => {
        const e = t?.equipes.find(x => x.n === k.n);
        const out = e?.eliminee != null;
        return (
          <div key={k.cle} className="flex flex-col items-center text-center gap-0.5">
            <motion.img src={urlBanniere(k.n, fr)} alt={L(k.clan, fr)} className="w-full max-w-[5.5rem] drop-shadow-lg"
              style={{ filter: out ? 'grayscale(1) brightness(0.6)' : undefined }}
              animate={reduit || out ? {} : { rotate: [0, i % 2 ? 2.5 : -2.5, 0] }}
              transition={reduit || out ? {} : { duration: 3.2, delay: i * 0.4, repeat: Infinity, ease: 'easeInOut' }} />
            <span className="text-[8px] font-black tracking-[0.15em] uppercase leading-none" style={{ color: k.couleur + 'cc' }}>{fr ? 'dit' : 'aka'} {k.serie}</span>
            <span className="text-[9px] italic leading-tight text-white/70">« {L(k.devise, fr)} »</span>
            {e && <span className="text-[9px] font-black truncate max-w-full" style={{ color: k.couleur }}>{L(k.champion, fr)} : {e.chef}</span>}
          </div>
        );
      })}
    </div>
  );
}

/**
 * LE SERMENT DE LA BANNIERE : le joueur choisit son clan parmi les actifs, et ce choix est
 * DEFINITIF (l'auteur, 28/11 ; worker/src/noel-equipes.js, entrer). Une confirmation
 * avant l'envoi : on ne change plus de banniere jusqu'a Noel.
 */
function ChoixDuClan({ t, fr, entrer }: { t: TableauEq; fr: boolean; entrer: (n: number) => void }) {
  const [vise, setVise] = useState<number | null>(null);
  const actives = t.equipes.filter(e => e.eliminee == null);
  const k = vise !== null ? clanDe(vise) : null;
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="text-center">
        <div className="font-display font-black text-base" style={{ color: OR }}>{L(MOMENTS.tirage.titre, fr)}</div>
        <p className="text-xs text-foreground/80 leading-snug">{L(MOMENTS.tirage.ligne, fr)}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {actives.map(e => {
          const c = clanDe(e.n);
          return (
            <motion.button key={e.n} onClick={() => setVise(e.n)} whileTap={{ scale: 0.97 }}
              className="rounded-2xl border-2 p-2 flex flex-col items-center text-center gap-1"
              style={{ borderColor: vise === e.n ? c.couleur : c.couleur + '55', background: vise === e.n ? c.couleur + '26' : c.couleur + '0d' }}>
              <img src={urlBanniere(e.n, fr)} alt="" className="w-16 h-24" />
              <span className="font-black text-sm leading-tight" style={{ color: c.couleur }}>{L(c.nom, fr)} <span className="text-[10px] opacity-70">· {c.serie}</span></span>
              <span className="text-[10px] italic text-white/75 leading-tight">« {L(c.devise, fr)} »</span>
              <span className="text-[10px] text-white/60 leading-tight">{L(c.vertu, fr)}</span>
              <span className="text-[10px] font-bold text-white/70">{L(c.champion, fr)} : {e.chef} · {e.effectif} {fr ? (e.effectif > 1 ? 'coureurs' : 'coureur') : (e.effectif === 1 ? 'runner' : 'runners')}</span>
            </motion.button>
          );
        })}
      </div>
      {/* dans un portail : l'ecran est un conteneur anime qui defile, et un « fixed » pose dedans
          suivait son defilement — la confirmation sortait coupee en haut */}
      {createPortal(<AnimatePresence>
        {k && vise !== null && (
          <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setVise(null)}>
            <motion.div onClick={ev => ev.stopPropagation()} initial={{ y: 16 }} animate={{ y: 0 }}
              className="w-full max-w-sm rounded-2xl border-2 p-5 flex flex-col items-center text-center gap-2"
              style={{ borderColor: k.couleur, background: 'linear-gradient(170deg, #1a2550, #0c1229)' }}>
              <img src={urlBanniere(vise, fr)} alt="" className="w-20 h-[7.5rem]" />
              <div className="font-display font-black text-xl" style={{ color: k.couleur }}>{L(k.clan, fr)}</div>
              <p className="text-sm text-white/85 leading-snug">
                {fr ? `Tu jures fidélité à la bannière des ${L(k.nom, fr).replace(/^Les /, '')}. Ce choix est définitif : tu ne pourras plus changer de clan jusqu’à Noël.`
                    : `You swear loyalty to the banner of ${L(k.nom, fr)}. This choice is final: you cannot change clans until Christmas.`}
              </p>
              <p className="text-[11px] text-white/55 leading-snug">
                {fr ? 'Seule exception : si ton clan éteint sa torche, son feu passe dans les autres, et toi avec.'
                    : 'One exception: if your clan puts out its torch, its fire passes to the others, and you with it.'}
              </p>
              <button onClick={() => { const n = vise; setVise(null); entrer(n); }}
                className="w-full rounded-xl py-3 font-black text-black mt-1" style={{ background: k.couleur }}>
                {fr ? `JE JURE : ${L(k.cri, fr).toUpperCase()}` : `I SWEAR: ${L(k.cri, fr).toUpperCase()}`}
              </button>
              <button onClick={() => setVise(null)} className="text-xs text-white/60 underline">
                {fr ? 'Je réfléchis encore' : 'Let me think again'}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
}

/** Ton clan : sa banniere, sa vertu, son cri. */
function MonClan({ n, fr }: { n: number; fr: boolean }) {
  const k = clanDe(n);
  return (
    <div className="w-full rounded-2xl border-2 px-3 py-2 flex items-center gap-3" style={{ borderColor: k.couleur, background: k.couleur + '18' }}>
      <img src={urlBanniere(n, fr)} alt="" className="w-12 h-[4.5rem] shrink-0" />
      <div className="flex-1 min-w-0 flex flex-col">
        <span className="text-[9px] font-black tracking-[0.2em] uppercase text-white/70">{fr ? 'Ta bannière, jusqu’à Noël' : 'Your banner, until Christmas'}</span>
        <span className="font-black text-base leading-tight" style={{ color: k.couleur }}>{L(k.clan, fr)}</span>
        <span className="text-[11px] text-foreground/80 leading-snug">{L(k.vertu, fr)}</span>
        <span className="text-[11px] font-black mt-0.5" style={{ color: k.couleur }}>{L(k.cri, fr)}</span>
      </div>
    </div>
  );
}

/** L'epilogue de la Treve : Zuka et Kyro quittent le Grand Nord et atterrissent au bord de la piste. */
function Atterrissage({ fr }: { fr: boolean }) {
  const [zuka, kyro] = HEROS.filter(h => h.cle === 'zuka' || h.cle === 'kyro');
  return (
    <div className="w-full rounded-2xl border px-4 py-3 flex flex-col gap-2" style={{ borderColor: OR + '66', background: OR + '0f' }}>
      <div className="flex items-center justify-center gap-3">
        {[zuka, kyro].map(h => (
          <img key={h.cle} src={`${BASE}/${h.portrait}`} alt={L(h.nom, fr)} className="w-12 h-12 rounded-full object-cover border-2"
               style={{ borderColor: h.couleur, background: '#0c1229' }} />
        ))}
      </div>
      <div className="font-display font-black text-center tracking-widest uppercase text-sm" style={{ color: OR }}>{L(ATTERRISSAGE.titre, fr)}</div>
      {ATTERRISSAGE.lignes.map((l, i) => (
        <motion.p key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 * i }}
          className="text-[12px] leading-snug text-white/90 text-center">{L(l, fr)}</motion.p>
      ))}
    </div>
  );
}

/** Le mot des quatre heros sur le moment de la Treve : le Pere Noel, Zuka, Kyro, Lyra. */
function MotDesHeros({ moment, fr }: { moment: keyof typeof PAROLES; fr: boolean }) {
  const paroles = PAROLES[moment];
  return (
    <div className="w-full flex flex-col gap-1.5">
      {HEROS.map((h, i) => (
        <motion.div key={h.cle} initial={{ opacity: 0, x: i % 2 ? 12 : -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 * i }}
          className={`flex items-end gap-2 ${i % 2 ? 'flex-row-reverse text-right' : ''}`}>
          <img src={`${BASE}/${h.portrait}`} alt={L(h.nom, fr)} className="w-11 h-11 rounded-full object-cover shrink-0 border-2"
               style={{ borderColor: h.couleur, background: '#0c1229' }} />
          <div className="flex-1 min-w-0 rounded-2xl px-3 py-1.5 border" style={{ borderColor: h.couleur + '66', background: h.couleur + '14' }}>
            <span className="block text-[9px] font-black tracking-[0.15em] uppercase" style={{ color: h.couleur }}>
              {L(h.nom, fr)} · {L(h.role, fr)}
            </span>
            <span className="block text-[12px] leading-snug text-white/90">{L(paroles[i], fr)}</span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

/** La legende de la Treve, page a page ; puis les heros, et comment Zuka et Kyro sont devenus amis. */
function Legende({ fr, onClose }: { fr: boolean; onClose: () => void }) {
  const [p, setP] = useState(0);
  const pages = LEGENDE.pages;
  const total = pages.length + 2;
  const derniere = p >= total - 1;
  const pageHeros = p === pages.length, pageRencontre = p === pages.length + 1;
  return (
    <motion.div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div key={p} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-2xl border p-5 flex flex-col gap-3 my-auto"
        style={{ borderColor: OR, background: 'linear-gradient(170deg, #1a2550, #0c1229)' }}>
        <span className="text-[10px] font-bold tracking-[0.3em]" style={{ color: GLACE }}>
          {pageHeros || pageRencontre ? (fr ? 'LES HÉROS DE LA TRÊVE' : 'HEROES OF THE TRUCE') : (fr ? 'LA LÉGENDE' : 'THE LEGEND')}
        </span>
        <h3 className="font-display font-black text-xl leading-tight" style={{ color: OR }}>
          {pageHeros ? (fr ? 'TOUJOURS AUX CÔTÉS DU PÈRE NOËL' : 'ALWAYS BY SANTA’S SIDE')
            : pageRencontre ? (fr ? 'ZUKA ET KYRO' : 'ZUKA AND KYRO') : L(LEGENDE.titre, fr)}
        </h3>
        {p === 0 && (
          <div className="grid grid-cols-4 gap-2">
            {CLANS.map(k => <img key={k.cle} src={urlBanniere(k.n, fr)} alt={L(k.clan, fr)} className="w-full" />)}
          </div>
        )}
        {pageHeros ? (
          <div className="flex flex-col gap-3">
            {HEROS.map((h, i) => (
              <motion.div key={h.cle} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.3 }} className="flex gap-3">
                <img src={`${BASE}/${h.portrait}`} alt="" className="w-16 h-16 rounded-full object-cover shrink-0 border-2" style={{ borderColor: h.couleur, background: '#0c1229' }} />
                <div className="flex-1 min-w-0">
                  <div className="font-black leading-tight" style={{ color: h.couleur }}>{L(h.nom, fr)}</div>
                  <div className="text-[10px] font-bold tracking-widest uppercase text-white/60">{L(h.role, fr)}</div>
                  <p className="text-[13px] leading-snug text-white/90 mt-0.5">{L(h.portraitTexte, fr)}</p>
                  <p className="text-[12px] leading-snug italic text-white/65 mt-0.5">{L(h.travers, fr)}</p>
                </div>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {pageRencontre && (
              <div className="flex justify-center gap-3 mb-1">
                {HEROS.filter(h => h.cle === 'zuka' || h.cle === 'kyro').map(h => (
                  <img key={h.cle} src={`${BASE}/${h.portrait}`} alt={L(h.nom, fr)} className="w-20 h-20 rounded-full object-cover border-2" style={{ borderColor: h.couleur, background: '#0c1229' }} />
                ))}
              </div>
            )}
            {(pageRencontre ? RENCONTRE : pages[p]).map((l, i) => (
              <motion.p key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 + i * 0.3 }}
                className="text-[15px] leading-snug text-white/90">{L(l, fr)}</motion.p>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between pt-1">
          <span className="text-[10px] text-white/45 tabular-nums">{p + 1}/{total}</span>
          <button onClick={() => (derniere ? onClose() : setP(p + 1))}
            className="flex items-center gap-1 px-4 py-2 rounded-xl font-black text-xs tracking-widest text-black" style={{ background: OR }}>
            {derniere ? (fr ? 'ENTRER DANS LA TRÊVE' : 'JOIN THE TRUCE') : (fr ? 'SUITE' : 'NEXT')} <ChevronRight className="w-4 h-4" aria-hidden />
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/* ---------------------------------------------------------------- verdict, fil, calendrier */

function Verdict({ v, fr, onDone }: { v: VerdictEq; fr: boolean; onDone: () => void }) {
  // LA REACTION A CHAUD (10/12) : sous le verdict, quatre phrases d'un appui qui partent au feu de camp. Le verdict
  // reste un peu plus longtemps pour laisser le temps de reagir.
  const [envoye, setEnvoye] = useState<string | null>(null);
  useEffect(() => { const id = setTimeout(onDone, envoye ? 1800 : 12000); return () => clearTimeout(id); }, [onDone, envoye]);
  const gagne = !!(v.chef && (v.chef.etat === 'gagne' || v.chef.etat === 'perdu') ? v.chef.etat === 'gagne' : v.duel ? v.duel.compte && v.duel.gagne : v.gain);
  const reactions = v.error || v.departage ? [] : REACTIONS[gagne ? 'victoire' : 'defaite'][fr ? 'fr' : 'en'];
  const reagir = async (r: string) => {
    const res = await posterFeu('tous', r);
    setEnvoye(res.ok ? (fr ? 'Envoyé au feu de camp 🔥' : 'Sent to the campfire 🔥') : (fr ? 'Pas envoyé' : 'Not sent'));
  };
  let titre: string, sous = '', couleur = 'white';
  if (v.error) { titre = fr ? `Course non comptée : ${v.error}` : `Run not counted: ${v.error}`; couleur = COULEURS[0]; }
  else if (v.departage) { titre = fr ? `200 m : ${secondes(v.ms)} s` : `200 m: ${secondes(v.ms, false)} s`; sous = fr ? `Ton meilleur : ${secondes(v.meilleur || v.ms)} s` : `Your best: ${secondes(v.meilleur || v.ms, false)} s`; couleur = OR; }
  else {
    const ep = v.epreuve && NOM_EPREUVE[v.epreuve] ? `${NOM_EPREUVE[v.epreuve][fr ? 'fr' : 'en']} · ` : '';
    titre = ep + (v.niveau ? `${secondes(v.ms, fr)} s · ${v.niveau} (${v.ffa} pts)` : `${secondes(v.ms, fr)} s · ${fr ? 'hors barème' : 'off the table'}`);
    sous = v.gain ? (fr ? `+${v.gain} pour ton clan` : `+${v.gain} for your clan`) : (fr ? 'Pas mieux que ton meilleur du jour' : 'Not better than your best today');
    const d = v.duel;
    if (d && d.compte) sous += d.gagne ? (fr ? ` · fantôme de ${d.cible} battu, +${d.points}` : ` · ${d.cible}'s ghost beaten, +${d.points}`)
                                       : (fr ? ` · le fantôme de ${d.cible} gagne, son clan prend +${-d.points}` : ` · ${d.cible}'s ghost wins, their clan takes +${-d.points}`);
    else if (d) sous += fr ? ` · duel contre ${d.cible} déjà joué aujourd’hui` : ` · already raced ${d.cible} today`;
    couleur = OR;
    // le duel pour la place du chef passe en titre : c'est lui que le joueur attendait
    const ch = v.chef;
    if (ch && ch.etat === 'gagne') { sous = titre + (sous ? ` · ${sous}` : ''); titre = fr ? `👑 Tu prends la place de ${ch.chef} !` : `👑 You take ${ch.chef}’s seat!`; }
    else if (ch && ch.etat === 'perdu') { sous = (fr ? `Son fantôme : ${secondes(ch.chef_ms || 0, fr)} s · ` : `Their ghost: ${secondes(ch.chef_ms || 0, false)} s · `) + titre; titre = fr ? `${ch.chef} garde sa place` : `${ch.chef} keeps the seat`; }
    else if (ch && ch.etat === 'attente') sous += fr ? ` · ton 200 m attend que ${ch.chef} réponde` : ` · your 200 m waits for ${ch.chef} to answer`;
    else if (ch && ch.etat === 'deja') sous += fr ? ' · ton essai pour la place était déjà couru' : ' · your try for the seat was already run';
  }
  return (
    <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} data-verdict
      className="w-full rounded-2xl border-2 px-3 py-2.5 text-center flex flex-col gap-2" style={{ borderColor: couleur }}>
      <button onClick={onDone} className="w-full">
        <div className="font-black text-sm" style={{ color: couleur }}>{titre}</div>
        {sous && <div className="text-[11px] text-foreground/75">{sous}</div>}
      </button>
      {reactions.length > 0 && (envoye
        ? <div className="text-[11px] font-bold" style={{ color: couleur }}>{envoye}</div>
        : (
          <div className="flex flex-col gap-1">
            <div className="text-[10px] font-black tracking-[0.2em] uppercase text-white/60">{fr ? 'Réagis à chaud' : 'React live'}</div>
            <div className="flex flex-wrap justify-center gap-1.5">
              {reactions.map(r => (
                <button key={r} onClick={() => reagir(r)} className="rounded-full border px-2.5 py-1 text-[11px] font-bold" style={{ borderColor: couleur + '99', color: couleur }}>{r}</button>
              ))}
            </div>
          </div>
        ))}
    </motion.div>
  );
}

/* LE FIL, BORNE (l'auteur, 10/12 : « on va avoir un probleme de scrolling important avec le fil ») : les 5
   derniers faits, le reste (jusqu'a 15, ce que le serveur envoie) derriere un bouton, dans une boite qui defile. */
const FIL_COURT = 5;
/** Un fait du fil en une phrase (le fil, et le feu de camp qui les intercale entre les messages). */
export function phraseDuFil(f: FilEq, fr: boolean): string {
  const ep = f.epreuve && NOM_EPREUVE[f.epreuve] ? ` · ${NOM_EPREUVE[f.epreuve][fr ? 'fr' : 'en']}` : '';
  const base = (f: FilEq): string => {
    switch (f.genre) {
      case 'ffa': return fr ? `${f.a} : ${f.b} (+${f.points})` : `${f.a}: ${f.b} (+${f.points})`;
      case 'duel': return fr ? `${f.a} bat le fantôme de ${f.b} (+${f.points})` : `${f.a} beats ${f.b}'s ghost (+${f.points})`;
      case 'direct': return fr ? `⚡ ${f.a} bat ${f.b} en direct (+${f.points})` : `⚡ ${f.a} beats ${f.b} live (+${f.points})`;
      case 'defense': return fr ? `Le fantôme de ${f.a} résiste à ${f.b} (+${f.points})` : `${f.a}'s ghost holds off ${f.b} (+${f.points})`;
      case 'eliminee': return `✖ ${L(clanDe(f.equipe).extinction, fr)}`;
      case 'vainqueur': return `🏆 ${L(clanDe(f.equipe).sacre, fr)}`;
      default: return '';
    }
  };
  return base(f) + (f.genre === 'ffa' || f.genre === 'duel' || f.genre === 'direct' || f.genre === 'defense' ? ep : '');
}

/** Un changement de chef en une phrase (a part du fil serveur : voir worker, « la place du chef »). */
function phraseCouronne(c: Couronne, fr: boolean): string {
  const titre = L(clanDe(c.equipe).champion, fr);
  if (c.forfait) return fr ? `👑 ${c.a} devient ${titre} : ${c.b} n’a pas répondu au duel` : `👑 ${c.a} becomes ${titre}: ${c.b} did not answer the duel`;
  return fr ? `👑 ${c.a} prend la place de ${c.b} au 200 m (${secondes(c.ms || 0, fr)} contre ${secondes(c.chef_ms || 0, fr)})`
            : `👑 ${c.a} takes ${c.b}’s seat over 200 m (${secondes(c.ms || 0, false)} vs ${secondes(c.chef_ms || 0, false)})`;
}

function Fil({ fil: filServeur, couronnes, equipes, fr }: { fil: FilEq[]; couronnes: Couronne[]; equipes: EquipeNoel[]; fr: boolean }) {
  const [tout, setTout] = useState(false);
  // les changements de chef s'intercalent dans le fil, a leur heure
  type LigneFil = { quand: number; equipe: number; texte: string };
  const fil: LigneFil[] = [
    ...filServeur.map(f => ({ quand: f.quand, equipe: f.equipe, texte: phraseDuFil(f, fr) })),
    ...couronnes.map(c => ({ quand: c.quand, equipe: c.equipe, texte: phraseCouronne(c, fr) })),
  ].sort((a, b) => b.quand - a.quand);
  if (!fil.length) return null;
  const eq = (n: number) => equipes.find(e => e.n === n);
  const phrase = (f: LigneFil) => f.texte;
  const quand = (q: number) => new Date(q).toLocaleTimeString(fr ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  return (
    <div className="w-full flex flex-col gap-1">
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? 'Le fil' : 'Feed'}</h3>
      <div className={tout ? 'flex flex-col gap-1 max-h-56 overflow-y-auto overscroll-contain pr-1' : 'flex flex-col gap-1'}>
        {fil.slice(0, tout ? 15 : FIL_COURT).map((f, i) => (
          <div key={i} className="text-xs flex gap-2">
            <span className="text-muted-foreground tabular-nums shrink-0">{quand(f.quand)}</span>
            <span style={{ color: eq(f.equipe) ? COULEURS[f.equipe] : undefined }}>{phrase(f)}</span>
          </div>
        ))}
      </div>
      {fil.length > FIL_COURT && (
        <button onClick={() => setTout(v => !v)} className="self-start flex items-center gap-1 text-[10px] font-black tracking-widest uppercase text-white/60 hover:text-white/90 py-1">
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${tout ? '-rotate-90' : 'rotate-90'}`} aria-hidden />
          {tout ? (fr ? 'Replier le fil' : 'Fold the feed') : (fr ? `Tout le fil (${Math.min(fil.length, 15)})` : `Whole feed (${Math.min(fil.length, 15)})`)}
        </button>
      )}
    </div>
  );
}

function Calendrier({ t, fr }: { t: TableauEq; fr: boolean }) {
  const C = t.calendrier;
  const lignes: [number, string][] = [
    [C.vote, fr ? 'L’Appel des Champions : vote parmi les 8 premiers du 60 m' : 'Call of Champions: vote among the top 8 of the 60 m'],
    // Vote clos sans egalite : pas de duel, le Serment s'ouvre a la cloture (worker, sermentOuvert).
    ...(t.departage && t.departage.egalite.length === 0 ? [
      [C.voteFin, fr ? 'Le Serment de la Bannière : les champions sont élus, choisis ton clan' : 'Oath of the Banner: the champions are elected, choose your clan'],
      [C.departageFin, fr ? 'Le Feu des Premières Neiges (manche 1)' : 'Fire of the First Snow (round 1)'],
    ] as [number, string][] : [
      [C.voteFin, fr ? 'Le Duel des Prétendants : 200 m en salle si égalité' : 'Contenders’ Duel: indoor 200 m if tied'],
      [C.departageFin, fr ? 'Le Serment de la Bannière · le Feu des Premières Neiges (manche 1)' : 'Oath of the Banner · Fire of the First Snow (round 1)'],
    ] as [number, string][]),
    [C.manches[0].fin, fr ? 'Un clan éteint sa torche · la Longue Nuit (manche 2)' : 'A clan puts out its torch · the Long Night (round 2)'],
    [C.pause.debut, fr ? 'La Trêve du Solstice : championnat de France' : 'Solstice Truce: French championship'],
    [C.manches[1].fin, fr ? 'Un second clan s’éteint · la Course de l’Étoile (finale)' : 'A second clan goes out · the Star Race (final)'],
    [C.manches[2].fin, fr ? 'L’Étoile s’allume : le clan vainqueur partage la flamme' : 'The Star is lit: the winning clan shares the flame'],
  ];
  return (
    <div className="w-full flex flex-col gap-1 rounded-2xl border border-white/10 px-3 py-2">
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? 'Le calendrier' : 'Schedule'}</h3>
      {lignes.map(([q, l]) => (
        <div key={q} className="text-xs flex gap-2" style={{ opacity: q <= t.maintenant ? 0.45 : 1 }}>
          <span className="text-muted-foreground tabular-nums shrink-0 w-28">{date(q, fr)}</span><span>{l}</span>
        </div>
      ))}
    </div>
  );
}

/* --------------------------------------------------- les episodes de la serie */
/* « Le Feu de l'Hiver » : un episode par manche (l'auteur, 9/12 : « une video par semaine, uniquement visible pour
   les membres des clans non elimines »). Le serveur decide ; l'ecran dit seulement pourquoi c'est ferme. */
function episodeVu(n: number) { try { return !!localStorage.getItem(`sprinter_episode_vu_${n}`); } catch { return false; } }
function marquerVu(n: number) { try { localStorage.setItem(`sprinter_episode_vu_${n}`, '1'); } catch { /* */ } }

/* `auto` : l'episode 1 se lance de lui-meme s'il est ouvert et jamais vu — c'est lui qui ouvre l'intrigue.
   `onAuto(lance)` dit a l'ecran s'il passe ; `onFin` quand on le referme (ou qu'il se termine). */
function Episodes({ fr, cle, auto = false, onAuto, onFin }: { fr: boolean; cle: string; auto?: boolean; onAuto?: (lance: boolean) => void; onFin?: () => void }) {
  const [eps, setEps] = useState<Episode[] | null>(null);
  const [joue, setJoue] = useState<number | null>(null);
  useEffect(() => {
    let vivant = true;
    fetchEpisodes().then(e => {
      if (!vivant) return;
      setEps(e);
      if (auto) {
        const e1 = e.find(x => x.n === 1);
        const lance = !!e1 && e1.acces === 'ouvert' && !episodeVu(1);
        if (lance) { marquerVu(1); setJoue(1); }
        onAuto?.(lance);
      }
    }).catch(() => { if (vivant && auto) onAuto?.(false); });
    return () => { vivant = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle]);
  const fermer = useCallback(() => { setJoue(null); onFin?.(); }, [onFin]);
  useRetour(fermer, joue != null);
  // pendant un episode, la musique du jeu se tait (sourdine-musique.ts)
  useSourdineMusique(joue != null);
  if (!eps || !eps.length) return null;
  const date = (ms: number) => new Date(ms).toLocaleString(fr ? 'fr-FR' : 'en-GB', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const pourquoi = (e: Episode) => ({
    bientot: (fr ? 'Le ' : 'On ') + date(e.ouvre),
    elimine: fr ? 'Ton clan est tombé : la suite est pour les clans encore debout' : 'Your clan fell: the rest is for the clans still standing',
    vainqueur: fr ? 'Réservé au clan vainqueur' : 'For the winning clan only',
    hors: fr ? 'Rejoins un clan pour le voir' : 'Join a clan to watch it',
    ouvert: '',
  }[e.acces]);
  return (
    <div className="w-full flex flex-col gap-2">
      <div className="text-[11px] font-black tracking-widest text-center" style={{ color: OR }}>
        {fr ? 'LE FEU DE L\'HIVER · LA SÉRIE' : 'THE WINTER FIRE · THE SERIES'}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {eps.map(e => {
          const ok = e.acces === 'ouvert';
          return (
            <button key={e.n} disabled={!ok} onClick={() => { marquerVu(e.n); setJoue(e.n); }}
              className="rounded-xl border px-3 py-2.5 text-left flex flex-col gap-1 disabled:opacity-55"
              style={{ borderColor: ok ? OR + '99' : 'rgba(255,255,255,0.12)', background: ok ? 'rgba(255,212,38,0.08)' : 'rgba(0,0,0,0.25)' }}>
              <span className="flex items-center gap-1.5 text-xs font-black tracking-wide" style={{ color: ok ? OR : undefined }}>
                {ok ? <Play className="w-3.5 h-3.5" fill={OR} aria-hidden /> : <Snowflake className="w-3.5 h-3.5 opacity-70" aria-hidden />}
                {fr ? `Épisode ${e.n}` : `Episode ${e.n}`}
              </span>
              <span className="text-[10px] leading-tight text-foreground/70">{ok ? (fr ? 'Regarder' : 'Watch') : pourquoi(e)}</span>
            </button>
          );
        })}
      </div>
      {joue != null && createPortal(
        <div className="fixed inset-0 z-[80] bg-black flex items-center justify-center">
          <video src={urlEpisode(joue, fr)} autoPlay controls playsInline onEnded={fermer} className="w-full h-full object-contain" />
          <button onClick={fermer}
            className="absolute top-[max(env(safe-area-inset-top),0.75rem)] right-[max(env(safe-area-inset-right),0.75rem)] rounded-full bg-black/70 border border-white/30 px-3 py-2 text-[11px] font-black tracking-widest uppercase text-white">
            {fr ? 'Fermer' : 'Close'}
          </button>
        </div>, document.body)}
    </div>
  );
}
