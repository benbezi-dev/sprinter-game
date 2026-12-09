import React, { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Crown, Ghost, RotateCcw, Swords, Vote, Trophy, Snowflake, Users, Timer, Play, Radio } from 'lucide-react';
import { MONTEE, useAnimationsReduites } from '@/lib/mouvement';
import { SprinterApp } from '@/game/engine';
import { getSavedName, fetchLeaderboard } from '@/game/leaderboard';
import { EST_TEST } from '@/game/canal';
import { DUELS_OUVERTS } from '@/game/duels';
import { useRetour } from '@/hooks/use-retour';
import {
  fetchTableau, ecouterEq, voter, entrer, courir, courirDepartage, defier, secondes, EPREUVES_NOEL, NOM_EPREUVE,
  dernierVerdict, oublierVerdict, demanderDuelDirect,
  type TableauEq, type EquipeNoel, type VerdictEq, type FilEq,
} from '@/game/noel-equipes';

/* ---------------------------------------------------------------------------
   NOEL 2026 — LES QUATRE EQUIPES. Une vue par phase du calendrier :
   avant → vote des chefs → departage au 200 m → manches (et leurs
   eliminations) → vainqueur. Les regles : worker/src/noel-equipes.js.
--------------------------------------------------------------------------- */

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');
const GLACE = '#bfe6ff';
const OR = '#ffd426';
export const COULEURS = ['#ff5a5a', '#4ade80', OR, GLACE];
const NOMS_COULEUR = { fr: ['Rouge', 'Vert', 'Or', 'Glace'], en: ['Red', 'Green', 'Gold', 'Ice'] };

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
const nomEquipe = (e: EquipeNoel, fr: boolean) => `${fr ? 'Équipe' : 'Team'} ${e.chef}`;

/** Ce que dit la banniere selon la phase. */
function resume(t: TableauEq, fr: boolean): { titre: string; ligne: string } {
  const C = t.calendrier;
  switch (t.phase) {
    case 'avant': return { titre: fr ? 'Noël : 4 équipes, une seule gagne' : 'Christmas: 4 teams, one winner',
      ligne: fr ? `Vote des chefs le ${date(C.vote, fr)}` : `Captain vote on ${date(C.vote, fr)}` };
    case 'vote': return { titre: fr ? 'Vote pour les 4 chefs d’équipe' : 'Vote for the 4 team captains',
      ligne: fr ? `Les 8 premiers du 60 m · clôture ${date(C.voteFin, fr)}` : `Top 8 of the 60 m · closes ${date(C.voteFin, fr)}` };
    case 'departage': return { titre: fr ? 'Égalité : départage au 200 m en salle' : 'Tie: 200 m indoor decider',
      ligne: (t.departage?.egalite || []).map(x => x.name).join(' · ') };
    case 'manche': {
      const tete = [...t.equipes].filter(e => e.eliminee == null).sort((a, b) => b.score - a.score)[0];
      return { titre: t.pause ? (fr ? 'Pause : championnat de France' : 'Break: French championship')
                              : (t.manche === 3 ? (fr ? 'FINALE de Noël' : 'Christmas FINAL') : (fr ? `Manche ${t.manche} sur 3` : `Round ${t.manche} of 3`)),
        ligne: tete ? (fr ? `En tête : ${nomEquipe(tete, fr)}, ${tete.score} pts` : `Leading: ${nomEquipe(tete, fr)}, ${tete.score} pts`) : '' };
    }
    default: return { titre: t.vainqueur ? (fr ? `${nomEquipe({ chef: t.vainqueur.chef } as EquipeNoel, fr)} gagne Noël !` : `${t.vainqueur.chef}'s team wins Christmas!`) : (fr ? 'Noël est fini' : 'Christmas is over'),
      ligne: fr ? 'Le palmarès des quatre équipes' : 'The four teams’ record' };
  }
}

let rouvrirAuRetour = false;

/* ============================================================== la banniere */

export function BanderoleNoelEquipes() {
  const fr = useFr();
  const reduit = useAnimationsReduites();
  const [ouvert, setOuvert] = useState(rouvrirAuRetour);
  useEffect(() => { rouvrirAuRetour = false; }, []);
  const { t } = useTableau();
  const r = t ? resume(t, fr) : null;
  return (
    <motion.div {...MONTEE}>
      <motion.button onClick={() => setOuvert(true)} whileTap={{ scale: 0.98 }}
        className="relative w-full rounded-2xl border-2 overflow-hidden flex items-center gap-3 px-3 py-2.5 text-left"
        style={{ borderColor: GLACE, background: 'linear-gradient(100deg, rgba(255,90,90,0.16), rgba(74,222,128,0.12), rgba(255,212,38,0.14))' }}>
        <motion.span className="relative shrink-0"
          animate={reduit ? {} : { rotate: [0, 10, -10, 0] }}
          transition={reduit ? {} : { duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}>
          <Snowflake className="w-7 h-7" style={{ color: GLACE }} aria-hidden />
        </motion.span>
        <span className="relative flex-1 min-w-0 flex flex-col">
          <span className="text-[9px] font-bold tracking-[0.2em] uppercase text-white/90 truncate">
            {fr ? 'Noël · 4 équipes · battle royale' : 'Christmas · 4 teams · battle royale'}
          </span>
          <span className="font-black text-sm md:text-base leading-tight truncate">{r ? r.titre : '…'}</span>
          <span className="text-[10px] md:text-xs text-foreground/70 leading-snug truncate">{r ? r.ligne : ''}</span>
        </span>
        <span className="relative shrink-0 px-2 py-1 rounded-lg text-black text-[10px] font-black tracking-widest" style={{ background: GLACE }}>
          {fr ? 'ENTRER' : 'ENTER'}
        </span>
      </motion.button>
      <AnimatePresence>
        {ouvert && <EcranNoelEquipes onClose={() => setOuvert(false)} />}
      </AnimatePresence>
    </motion.div>
  );
}

/* ============================================================== l'ecran */

export function EcranNoelEquipes({ onClose }: { onClose: () => void }) {
  useRetour(onClose);
  const fr = useFr();
  const { t, erreur, relire } = useTableau();
  const [verdict, setVerdict] = useState<VerdictEq | null>(dernierVerdict);
  const [message, setMessage] = useState<string | null>(null);
  const [enRoute, setEnRoute] = useState<string | null>(null);
  useEffect(() => { oublierVerdict(); }, []);
  const nom = getSavedName();

  const partir = (f: () => void) => { rouvrirAuRetour = true; onClose(); f(); };
  const attaquer = async (cible: string, epreuve: string) => {
    if (enRoute) return;
    setEnRoute(cible);
    const ok = await defier(cible, epreuve);
    setEnRoute(null);
    if (ok) { rouvrirAuRetour = true; onClose(); } else setMessage(fr ? 'Ce fantôme ne répond pas.' : 'This ghost is not answering.');
  };
  const agir = async (p: Promise<{ ok: boolean; error?: string }>) => {
    const r = await p;
    if (!r.ok) setMessage(r.error || 'erreur');
  };

  return (
    <motion.div {...MONTEE} className="fixed inset-0 z-50 bg-background/95 backdrop-blur-xl overflow-y-auto">
      {/* (sur le canal de test, le badge « VERSION DE TEST » est fixe en haut : le titre passe dessous) */}
      <div className={`max-w-xl mx-auto px-4 ${EST_TEST ? 'pt-20' : 'pt-10'} pb-20 flex flex-col items-center gap-4`}>
        <div className="w-full flex items-start justify-between gap-3">
          <div className="flex flex-col min-w-0">
            <h2 className="font-display font-black text-2xl md:text-3xl leading-none" style={{ color: GLACE }}>
              {fr ? 'LES ÉQUIPES DE NOËL' : 'THE CHRISTMAS TEAMS'}
            </h2>
            <span className="text-[9px] md:text-[10px] text-muted-foreground tracking-wide mt-1">
              {fr ? 'Épreuves en salle · points FFA · une équipe éliminée par manche' : 'Indoor events · FFA points · one team out per round'}
            </span>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-card/80 border border-white/10 hover:bg-white/10 transition-colors shrink-0">
            <img src={`${BASE}/icons/cross.png`} alt="" className="w-4 h-4 opacity-80" />
          </button>
        </div>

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
        {t && t.phase === 'departage' && (
          <VueDepartage t={t} fr={fr} moiKey={(nom || '').trim().toLowerCase()} courir={() => partir(courirDepartage)} />
        )}
        {t && (t.phase === 'manche' || t.phase === 'fini') && (
          <VueManche t={t} fr={fr} nom={nom} enRoute={enRoute}
            courir={ep => partir(() => courir(ep))} attaquer={attaquer} entrer={() => agir(entrer())}
            direct={ep => { onClose(); demanderDuelDirect(ep); }} />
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

type Ligne = TableauEq['candidats'][number];

/** Qui serait chef si le vote fermait maintenant (miroir de compterChefs). */
function decompte(candidats: Ligne[], chefs: number) {
  const l = [...candidats].sort((a, b) => b.voix - a.voix || a.rang - b.rang);
  if (l.length <= chefs) return { l, surs: l, egalite: [] as Ligne[], places: 0, seuil: 0 };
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
  const sieges: (Ligne | null)[] = complet
    ? [...d.surs].sort((a, b) => a.rang - b.rang)
    : [...d.surs, ...Array(R.chefs - d.surs.length).fill(null)];
  const couleurDe = (c: Ligne) => complet ? COULEURS[sieges.indexOf(c)] : OR;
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
                  {complet ? NOMS_COULEUR[fr ? 'fr' : 'en'][i] : (c ? (fr ? 'chef' : 'captain') : '')}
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

function VueManche({ t, fr, nom, enRoute, courir, attaquer, entrer, direct }: {
  t: TableauEq; fr: boolean; nom: string | null; enRoute: string | null;
  courir: (epreuve: string) => void; attaquer: (k: string, epreuve: string) => void; entrer: () => void;
  direct: (epreuve: string) => void;
}) {
  const [epreuve, setEpreuve] = useState<string>(EPREUVES_NOEL[0]);
  const moi = t.moi;
  const mienne = moi ? t.equipes.find(e => e.n === moi.equipe) : null;
  const actives = t.equipes.filter(e => e.eliminee == null);
  const tri = [...t.equipes].sort((a, b) => (a.eliminee == null ? 0 : 1) - (b.eliminee == null ? 0 : 1) || b.score - a.score);
  // Les fantomes a defier : les joueurs des autres equipes actives qui ont couru l'epreuve choisie.
  const proies = t.phase === 'manche' && moi
    ? actives.filter(e => e.n !== moi.equipe).flatMap(e => e.membres.filter(m => m.fantomes[epreuve] != null)
        .map(m => ({ ...m, ms: m.fantomes[epreuve], equipe: e.n })))
        .sort((a, b) => a.ms - b.ms)
    : [];
  const fin = t.manche ? t.calendrier.manches.find(m => m.n === t.manche)?.fin : null;

  return (
    <div className="w-full flex flex-col gap-3">
      {t.vainqueur && (
        <div className="w-full rounded-2xl border-2 px-3 py-3 text-center" style={{ borderColor: COULEURS[t.vainqueur.equipe] }}>
          <Trophy className="w-8 h-8 mx-auto" style={{ color: OR }} aria-hidden />
          <div className="font-black text-lg" style={{ color: COULEURS[t.vainqueur.equipe] }}>
            {fr ? `L’équipe ${t.vainqueur.chef} gagne Noël` : `${t.vainqueur.chef}'s team wins Christmas`}
          </div>
          <div className="text-xs text-muted-foreground">{fr ? `${t.vainqueur.points} points en finale` : `${t.vainqueur.points} points in the final`}</div>
        </div>
      )}
      {t.phase === 'manche' && (
        <div className="text-center">
          <div className="font-black" style={{ color: t.pause ? GLACE : OR }}>
            {t.pause ? (fr ? 'PAUSE : CHAMPIONNAT DE FRANCE, rien ne compte' : 'BREAK: FRENCH CHAMPIONSHIP, nothing counts')
                     : t.manche === 3 ? (fr ? 'FINALE' : 'FINAL') : (fr ? `MANCHE ${t.manche} SUR 3` : `ROUND ${t.manche} OF 3`)}
          </div>
          {fin && <div className="text-[10px] text-muted-foreground">
            {t.manche === 3 ? (fr ? `Vainqueur le ${date(fin, fr)}` : `Winner on ${date(fin, fr)}`)
                            : (fr ? `La dernière équipe sera éliminée le ${date(fin, fr)}` : `Last team out on ${date(fin, fr)}`)}
          </div>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        {tri.map(e => <CarteEquipe key={e.n} e={e} fr={fr} mienne={mienne?.n === e.n} />)}
      </div>

      {t.phase === 'manche' && (
        !nom ? <p className="text-xs text-center text-muted-foreground">{fr ? 'Choisis ton nom pour rejoindre une équipe.' : 'Pick your name to join a team.'}</p>
        : !moi ? (
          <button onClick={entrer} className="w-full rounded-xl py-3 font-black text-black" style={{ background: GLACE }}>
            {fr ? 'REJOINDRE UNE ÉQUIPE' : 'JOIN A TEAM'}
          </button>
        ) : (
          <>
            <p className="text-xs text-center text-foreground/80">
              {fr ? `Dans chaque épreuve, ton meilleur chrono du jour rapporte ses points FFA à ton équipe. Bats le fantôme d’un adversaire : +${t.regles.duel}. S’il te bat, son équipe prend +${t.regles.defense}. Gagne un duel en direct : +${t.regles.direct ?? 2 * t.regles.duel}, deux fois plus.`
                  : `In each event, your best time of the day gives its FFA points to your team. Beat a rival's ghost: +${t.regles.duel}. If it beats you, its team takes +${t.regles.defense}. Win a live duel: +${t.regles.direct ?? 2 * t.regles.duel}, twice as much.`}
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
              {fr ? `COURIR LE ${NOM_EPREUVE[epreuve].fr.toUpperCase()} POUR MON ÉQUIPE` : `RUN THE ${NOM_EPREUVE[epreuve].en.toUpperCase()} FOR MY TEAM`}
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
            {proies.length > 0 && !t.pause && (
              <div className="w-full flex flex-col gap-1">
                <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? `Fantômes à défier · ${NOM_EPREUVE[epreuve].fr}` : `Ghosts to challenge · ${NOM_EPREUVE[epreuve].en}`}</h3>
                {proies.slice(0, 20).map(p => (
                  <button key={p.key} onClick={() => attaquer(p.key, epreuve)} disabled={!!enRoute}
                    className="w-full rounded-xl border px-3 py-2 flex items-center gap-2 text-left"
                    style={{ borderColor: COULEURS[p.equipe] + '88' }}>
                    <Ghost className="w-4 h-4 shrink-0" style={{ color: COULEURS[p.equipe] }} aria-hidden />
                    <span className="flex-1 font-bold truncate">{p.name}{p.chef ? ' 👑' : ''}</span>
                    <span className="tabular-nums text-sm">{secondes(p.ms, fr)} s</span>
                    {enRoute === p.key ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Swords className="w-4 h-4" aria-hidden />}
                  </button>
                ))}
              </div>
            )}
          </>
        )
      )}
      <Fil fil={t.fil} equipes={t.equipes} fr={fr} />
    </div>
  );
}

function CarteEquipe({ e, fr, mienne }: { e: EquipeNoel; fr: boolean; mienne: boolean }) {
  const c = COULEURS[e.n];
  const out = e.eliminee != null;
  return (
    <div className="rounded-2xl border-2 px-3 py-2 flex flex-col gap-0.5" style={{ borderColor: c, opacity: out ? 0.45 : 1, background: mienne ? c + '22' : undefined }}>
      <div className="flex items-center gap-1 text-[9px] font-black tracking-widest uppercase" style={{ color: c }}>
        {NOMS_COULEUR[fr ? 'fr' : 'en'][e.n]}{mienne && <span className="text-white/80">· {fr ? 'ton équipe' : 'your team'}</span>}
      </div>
      <div className="font-black truncate flex items-center gap-1"><Crown className="w-3.5 h-3.5 shrink-0" style={{ color: OR }} aria-hidden />{e.chef}</div>
      <div className="flex items-baseline justify-between">
        <span className="font-display font-black text-2xl tabular-nums">{out ? '—' : e.score}</span>
        <span className="text-[10px] text-muted-foreground">{e.effectif} {fr ? 'joueurs' : 'players'}</span>
      </div>
      {out && <div className="text-[10px] font-black" style={{ color: c }}>{fr ? `ÉLIMINÉE (manche ${e.eliminee})` : `OUT (round ${e.eliminee})`}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------- verdict, fil, calendrier */

function Verdict({ v, fr, onDone }: { v: VerdictEq; fr: boolean; onDone: () => void }) {
  useEffect(() => { const id = setTimeout(onDone, 7000); return () => clearTimeout(id); }, [onDone]);
  let titre: string, sous = '', couleur = 'white';
  if (v.error) { titre = fr ? `Course non comptée : ${v.error}` : `Run not counted: ${v.error}`; couleur = COULEURS[0]; }
  else if (v.departage) { titre = fr ? `200 m : ${secondes(v.ms)} s` : `200 m: ${secondes(v.ms, false)} s`; sous = fr ? `Ton meilleur : ${secondes(v.meilleur || v.ms)} s` : `Your best: ${secondes(v.meilleur || v.ms, false)} s`; couleur = OR; }
  else {
    const ep = v.epreuve && NOM_EPREUVE[v.epreuve] ? `${NOM_EPREUVE[v.epreuve][fr ? 'fr' : 'en']} · ` : '';
    titre = ep + (v.niveau ? `${secondes(v.ms, fr)} s · ${v.niveau} (${v.ffa} pts)` : `${secondes(v.ms, fr)} s · ${fr ? 'hors barème' : 'off the table'}`);
    sous = v.gain ? (fr ? `+${v.gain} pour ton équipe` : `+${v.gain} for your team`) : (fr ? 'Pas mieux que ton meilleur du jour' : 'Not better than your best today');
    const d = v.duel;
    if (d && d.compte) sous += d.gagne ? (fr ? ` · fantôme de ${d.cible} battu, +${d.points}` : ` · ${d.cible}'s ghost beaten, +${d.points}`)
                                       : (fr ? ` · le fantôme de ${d.cible} gagne, son équipe prend +${-d.points}` : ` · ${d.cible}'s ghost wins, their team takes +${-d.points}`);
    else if (d) sous += fr ? ` · duel contre ${d.cible} déjà joué aujourd’hui` : ` · already raced ${d.cible} today`;
    couleur = OR;
  }
  return (
    <motion.button onClick={onDone} initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
      className="w-full rounded-2xl border-2 px-3 py-2.5 text-center" style={{ borderColor: couleur }}>
      <div className="font-black text-sm" style={{ color: couleur }}>{titre}</div>
      {sous && <div className="text-[11px] text-foreground/75">{sous}</div>}
    </motion.button>
  );
}

function Fil({ fil, equipes, fr }: { fil: FilEq[]; equipes: EquipeNoel[]; fr: boolean }) {
  if (!fil.length) return null;
  const eq = (n: number) => equipes.find(e => e.n === n);
  const phrase = (f: FilEq) => {
    const ep = f.epreuve && NOM_EPREUVE[f.epreuve] ? ` · ${NOM_EPREUVE[f.epreuve][fr ? 'fr' : 'en']}` : '';
    return base(f) + (f.genre === 'ffa' || f.genre === 'duel' || f.genre === 'direct' || f.genre === 'defense' ? ep : '');
  };
  const base = (f: FilEq) => {
    switch (f.genre) {
      case 'ffa': return fr ? `${f.a} : ${f.b} (+${f.points})` : `${f.a}: ${f.b} (+${f.points})`;
      case 'duel': return fr ? `${f.a} bat le fantôme de ${f.b} (+${f.points})` : `${f.a} beats ${f.b}'s ghost (+${f.points})`;
      case 'direct': return fr ? `⚡ ${f.a} bat ${f.b} en direct (+${f.points})` : `⚡ ${f.a} beats ${f.b} live (+${f.points})`;
      case 'defense': return fr ? `Le fantôme de ${f.a} résiste à ${f.b} (+${f.points})` : `${f.a}'s ghost holds off ${f.b} (+${f.points})`;
      case 'eliminee': return fr ? `✖ L’équipe ${f.a} est éliminée` : `✖ ${f.a}'s team is out`;
      case 'vainqueur': return fr ? `🏆 L’équipe ${f.a} gagne Noël` : `🏆 ${f.a}'s team wins Christmas`;
      default: return '';
    }
  };
  const quand = (q: number) => new Date(q).toLocaleTimeString(fr ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  return (
    <div className="w-full flex flex-col gap-1">
      <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/80">{fr ? 'Le fil' : 'Feed'}</h3>
      {fil.slice(0, 15).map((f, i) => (
        <div key={i} className="text-xs flex gap-2">
          <span className="text-muted-foreground tabular-nums shrink-0">{quand(f.quand)}</span>
          <span style={{ color: eq(f.equipe) ? COULEURS[f.equipe] : undefined }}>{phrase(f)}</span>
        </div>
      ))}
    </div>
  );
}

function Calendrier({ t, fr }: { t: TableauEq; fr: boolean }) {
  const C = t.calendrier;
  const lignes: [number, string][] = [
    [C.vote, fr ? 'Vote des chefs (8 premiers du 60 m)' : 'Captain vote (top 8 of the 60 m)'],
    [C.voteFin, fr ? 'Départage au 200 m en salle si égalité' : 'Indoor 200 m decider if tied'],
    [C.departageFin, fr ? 'Les équipes s’ouvrent · manche 1' : 'Teams open · round 1'],
    [C.manches[0].fin, fr ? '1ʳᵉ élimination · manche 2' : '1st elimination · round 2'],
    [C.pause.debut, fr ? 'Pause : championnat de France' : 'Break: French championship'],
    [C.manches[1].fin, fr ? '2ᵉ élimination · finale' : '2nd elimination · final'],
    [C.manches[2].fin, fr ? 'Vainqueur de Noël' : 'Christmas winner'],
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
