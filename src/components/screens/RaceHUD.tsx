import React, { lazy, Suspense } from 'react';
import { departCanon, transitionParfaite } from '@/game/poussee-gestes';
import { ImpactParfait } from './ImpactParfait';
import { impactsOuverts } from '@/game/impact-parfait';
import { SprinterApp, useGameStore } from '@/game/engine';
import { motion, AnimatePresence } from 'motion/react';
import { SURGISSEMENT } from '@/lib/mouvement';
import { ChevronRight } from 'lucide-react';
import { useRecord, s2 } from '@/game/record';
import { DEPART_STARTER } from '@/game/canal';
import { lireRejeu } from '@/game/champ-rejeu';
import { useChampDirect } from '@/game/champ-direct';
import { useSpectacle } from '@/game/spectacle-ouverture';
import { lireLeBandeau, quandDeLaCourse } from '@/game/bandeau-rejeu';
import { HaiesHUD } from './HaiesHUD';
import FeuDeDepart from './FeuDeDepart';
import { HalloweenHUD, reboursDeLaNuit, couleurDuRebours, texteDuRebours } from './HalloweenHUD';
import { HALLOWEEN_OUVERT, NOEL_OUVERT, EST_TEST } from '@/game/canal';
import { DANSES_A_VENDRE, dansesAcquises, acheterDanse, prixDanse } from '@/game/achats';
// Le chrono a battre d'une case du calendrier de l'Avent (Avent.tsx), charge a la demande.
const AventHUD = /* @__PURE__ */ lazy(() => import('./Avent').then(m => ({ default: m.AventHUD })));

// La couleur d'un geste annonce (annoncerGeste, sprinter-app.js) : l'or d'un casse parfait, le vert de ce qui a porte,
// le rouge de ce qui a coute.
const TON_GESTE: Record<string, string> = {
  or: 'text-primary', bon: 'text-emerald-400', alerte: 'text-destructive', neutre: 'text-foreground',
};

// LA ROUE DES DANSES (l'auteur, 3/12 : « lancees apres la course par le joueur comme dans Fortnite »). La ligne passee,
// « Danser » ouvre la liste ; un choix part au moteur par `G.danseDemandee` (course-3d/danse-victoire.ts le lance,
// la camera passe en gros plan, les perdants regardent). Quatre danses pour tous, les trois de la boutique (achats.ts)
// avec leur prix ; ?danse=Nom ajoute un clip sur le serveur de dev et le canal de test.
const DANSES_LIBRES = [
  { clip: 'Victory_Fist_Pump', nom: 'Poing' },
  { clip: 'Cheer_with_Both_Hands_Up', nom: 'Hourra' },
  { clip: 'Show_Both_Arm_Muscles', nom: 'Biceps' },
  { clip: 'Not_Your_Mom', nom: 'Provoc' },
];
function RoueDesDanses({ N }: { N: any }) {
  const [ouverte, setOuverte] = React.useState(false);
  const [achat, setAchat] = React.useState<string | null>(null);
  const G = SprinterApp.G;
  React.useEffect(() => () => { SprinterApp.G.danseChoix = false; }, []);
  const lancer = (clip: string) => { G.danseDemandee = clip; G.danseChoix = false; setOuverte(false); };
  const acquises = dansesAcquises();
  let forcee = '';
  try { if ((import.meta as any).env?.DEV || EST_TEST) forcee = new URLSearchParams(location.search).get('danse') || ''; } catch { /* rien */ }
  // le prix vient du store (monnaie du joueur) ; une danse que le store ne connait pas ne se propose pas
  const [prix, setPrix] = React.useState<Record<string, string | null>>({});
  React.useEffect(() => {
    let vivant = true;
    void Promise.all(DANSES_A_VENDRE.map(d => prixDanse(d.id).then(p => [d.id, p] as const)))
      .then(l => { if (vivant) setPrix(Object.fromEntries(l)); });
    return () => { vivant = false; };
  }, []);
  const payantes = DANSES_A_VENDRE.filter(d => acquises.includes(d.id) || prix[d.id]);
  return (
    <div className="pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-[calc(max(20vh,70px)+1rem)] z-[60] flex flex-col items-center gap-2">
      {ouverte && (
        <div className="rounded-2xl border border-white/20 bg-black/70 backdrop-blur-md p-3 w-[min(88vw,22rem)]">
          <div className="text-[10px] font-bold tracking-[0.25em] text-muted-foreground mb-2 text-center">{N.t('danses_titre')}</div>
          <div className="grid grid-cols-2 gap-2">
            {forcee && (
              <button type="button" onClick={() => lancer(forcee)}
                className="rounded-xl bg-primary/20 border border-primary/50 px-3 py-2 text-sm font-bold active:scale-95">{forcee}</button>
            )}
            {DANSES_LIBRES.map(d => (
              <button key={d.clip} type="button" onClick={() => lancer(d.clip)}
                className="rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-sm font-bold active:scale-95">{d.nom}</button>
            ))}
            {payantes.map(d => {
              const a = acquises.includes(d.id);
              return (
                <button key={d.id} type="button" disabled={achat === d.id}
                  onClick={async () => {
                    if (a) { lancer(d.clip); return; }
                    setAchat(d.id);
                    const ok = await acheterDanse(d.id);
                    setAchat(null);
                    if (ok) lancer(d.clip);
                  }}
                  className={`rounded-xl px-3 py-2 text-sm font-bold active:scale-95 border ${a ? 'bg-primary/20 border-primary/50' : 'bg-white/5 border-white/10 text-foreground/70'}`}>
                  {d.nom}{a ? '' : ` · ${prix[d.id]}`}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <button type="button"
        onClick={() => { const o = !ouverte; setOuverte(o); G.danseChoix = o; }}
        className="rounded-full border border-primary/60 bg-primary/90 text-primary-foreground px-6 py-3
                   text-sm font-black tracking-[0.25em] shadow-lg active:scale-95">
        {N.t('danser')} 💃
      </button>
    </div>
  );
}

/** QUITTER LA DANSE (l'auteur, 24/12 : « on ne peut pas quitter la danse, on est oblige d'attendre jusqu'a la fin ») :
 *  le meme bouton « PASSER » a la course et aux sauts, en bas, la ou etait « Danser ». La course ou l'essai finit aussitot. */
function QuitterLaDanse({ N }: { N: any }) {
  return (
    <button type="button" onClick={() => { const p = SprinterApp.G.player; if (p) p.danseQuittee = true; }}
      className="pointer-events-auto absolute left-1/2 -translate-x-1/2 bottom-[max(env(safe-area-inset-bottom),1.25rem)] z-[60]
                 flex items-center gap-2 min-h-12 whitespace-nowrap rounded-full border border-white/35 bg-black/65 backdrop-blur-md
                 pl-7 pr-5 py-3 text-sm font-black tracking-[0.2em] text-white shadow-lg active:scale-95">
      {N.t('passer_fin')} <ChevronRight size={19} strokeWidth={3} aria-hidden />
    </button>
  );
}

/** LA ROUE AU SAUTOIR (Jumper, 8/12) : la meme roue, tant que le moteur du saut l'ouvre (course-3d/danse-victoire.ts,
 *  danseAuSautoir). L'ecran du concours (Longueur.tsx) ne se redessine pas a chaque image : elle regarde le moteur. */
export function DanseAuSautoir() {
  const [ouverte, setOuverte] = React.useState(false);
  const [danse, setDanse] = React.useState(false);
  React.useEffect(() => {
    let id = 0;
    const regarder = () => {
      const G = SprinterApp.G;
      setOuverte(!!G.danseOuverte && !(G.player && G.player.danseFete));
      setDanse(!!(G.player && G.player.danseFete && !G.player.danseQuittee));
      id = requestAnimationFrame(regarder);
    };
    id = requestAnimationFrame(regarder);
    return () => cancelAnimationFrame(id);
  }, []);
  return danse ? <QuitterLaDanse N={SprinterApp.N} /> : ouverte ? <RoueDesDanses N={SprinterApp.N} /> : null;
}

export function RaceHUD() {
  // LE TABLEAU DE COURSE SE REDESSINE A CHAQUE IMAGE, ET C'EST VOULU : chrono,
  // vitesse, ecarts. `elapsed` (en course) et `countT` (au decompte) changent a
  // chaque image ; ce sont eux qui gardent a jour ce qu'il lit dans `player`,
  // `runners` et le moteur. Champ par champ, pour ne pas se redessiner en plus
  // a chaque publication du reste.
  const state = useGameStore(s => s.state);
  const elapsed = useGameStore(s => s.elapsed);
  const countT = useGameStore(s => s.countT);
  const starter = useGameStore(s => s.starter);
  const champion = useGameStore(s => s.champion);
  const championTime = useGameStore(s => s.championTime);
  const levelIdx = useGameStore(s => s.levelIdx);
  const runners = useGameStore(s => s.runners);
  const player = useGameStore(s => s.player);
  const falseFlash = useGameStore(s => s.falseFlash);
  const reactFlash = useGameStore(s => s.reactFlash);
  const transFlash = useGameStore(s => s.transFlash);
  // le dernier geste : le casse, un coup de coude, le couloir 2 (annoncerGeste, sprinter-app.js)
  const gesteFlash = useGameStore(s => s.gesteFlash);
  const geste = useGameStore(s => s.geste);
  const stumbleFlash = useGameStore(s => s.stumbleFlash);
  const mode = useGameStore(s => s.mode);
  const shotRaces = useGameStore(s => s.shotRaces);
  const shotIdx = useGameStore(s => s.shotIdx);
  const ghostName = useGameStore(s => s.ghostName);
  const ghostOn = useGameStore(s => s.ghostOn);
  const ghostD = useGameStore(s => s.ghostD);
  const ghostDone = useGameStore(s => s.ghostDone);
  const challenge = useGameStore(s => !!s.challenge);
  const raceKey = useGameStore(s => s.raceKey);
  const photo = useGameStore(s => s.photo);

  const { N, C } = SprinterApp;
  const departParfait = player && departCanon(player, C.REACT_BONUS);

  /**
   * LE REPERE DU RECORD, pendant la course.
   *
   * Un 100 m dure huit secondes et demie. Personne n'a le temps de faire une
   * soustraction en courant, et c'est pourtant la seule question qui se pose :
   * « est-ce que je suis dedans ? ». Le chrono repond donc lui-meme — il reste
   * vert tant que le record est encore atteignable, et passe au rouge a la
   * seconde exacte ou il ne l'est plus.
   *
   * C'est le repere que le jeu n'avait pas. Le fantome d'un duel occupe deja
   * la bande sous le HUD, et il n'est la que dans un duel ; le record, lui,
   * existe a chaque course.
   */
  const record = useRecord(raceKey);
  const recordMs = record.ms;
  /**
   * LA LIGNE PASSEE, LE CHRONO CONTINUE (l'auteur, 08/11, a la place du chrono fige du 2/11). Le temps du joueur
   * reste celui de l'ecran de fin et de la couleur du record (`tempsJoueur`).
   */
  const champ = useChampDirect();
  const spectacle = useSpectacle();
  // LE CHRONO CONTINUE DE TOURNER apres la ligne (l'auteur, 08/11 : « je veux qu'il continue de tourner ») ; la couleur
  // du record, elle, reste jugee sur le temps du joueur — un record battu ne passe pas au rouge pendant qu'il trottine.
  const tempsJoueur: number = player?.finished && player.finishTime != null ? player.finishTime : elapsed;
  const chronoS: number = elapsed;
  const directFini = !!SprinterApp.G.champDirect && !!player?.finished && player.finishTime != null;
  const chronoMs = tempsJoueur * 1000;
  // LE CHRONO A L'ENVERS. Une nuit du molosse ne compte pas ce qui a ete
  // couru, elle compte ce qu'il reste : le grand nombre du haut change donc
  // de sens, et rien d'autre ne bouge dans ce tableau. Nul hors du mode, ou
  // le chronometre ordinaire reprend sa place sans rien savoir de tout ceci.
  const rebours = HALLOWEEN_OUVERT ? reboursDeLaNuit() : null;
  const dansLeRecord = recordMs !== null && chronoMs <= recordMs;
  const recordPerdu = recordMs !== null && chronoMs > recordMs;

  // Dans un defi, l'adversaire a battre est le fantome, pas le favori de l'IA.
  const ghostSplit: number | undefined = (SprinterApp.G.ghostSplits || [])[shotIdx];
  const rival = ghostName && ghostSplit != null
    ? { name: ghostName, time: ghostSplit }
    : champion ? { name: champion, time: championTime } : null;

  /**
   * Un defi RECU se court a l'aveugle.
   *
   * Le chrono de l'autre etait annonce avant le depart, et il decidait de la
   * course a la place du joueur : on lit le nombre, on juge que c'est joue
   * d'avance, et on court en touriste — ou on se sait large, et on gere. Dans
   * les deux cas on ne se donne pas a fond, et la surprise de l'arrivee est
   * perdue.
   *
   * Le nom reste : savoir CONTRE QUI l'on court est ce qui donne envie. Le
   * fantome est la, dans le couloir d'a cote, et il dit tout ce qu'il faut au
   * moment ou ca compte. C'est la meme regle que l'ecran d'acceptation, qui ne
   * montre deja que les epreuves.
   */
  const aveugle = !!challenge;

  /**
   * UNE COURSE QU'ON REGARDE N'A PAS DE CONSIGNE.
   *
   * Le tableau de course s'adresse a deux pouces : « attends le signal »,
   * « installe ta cadence », « a battre : X — 9,41 s », une jauge de poussee,
   * l'ecart au coureur de devant. Dans un rejeu de championnat personne ne
   * pilote, et le nom annonce comme rival est celui du coureur que la camera
   * suit — on lui demandait de se battre contre lui-meme.
   *
   * Restent le chrono et la place : les deux seules choses qu'un spectateur
   * lit. Le titre du stade cede la sienne au nom de la course.
   */
  const rejeu = !!SprinterApp.G.rejeu;
  const course = rejeu ? lireRejeu() : null;
  const titreCarriere = SprinterApp.G.etiquette === 'athlete' ? SprinterApp.G.reglagesJoueur?.titreCarriere : null;

  /**
   * L'EN-TETE DE LA RETRANSMISSION.
   *
   * Sous le chrono, et non par-dessus : le coin est occupe par le nombre le
   * plus gros de l'ecran. La place qu'il prend est celle du record personnel,
   * qui ne s'affiche pas sur une course qu'on regarde — on ne bat pas son
   * record en spectateur. Rien ne bouge donc pour le joueur qui court.
   *
   * Il sort surtout avec la VIDEO : `hud-film.ts` le repeint au meme endroit,
   * a partir de la meme source, parce que c'est la que la question se pose
   * vraiment — une course de championnat partagee hors du jeu ne dit sinon ni
   * de quelle competition il s'agit, ni quel jour elle s'est courue.
   */
  const bandeau = rejeu ? lireLeBandeau() : null;
  const bandeauQuand = bandeau ? quandDeLaCourse(bandeau.quand) : null;
  
  /**
   * L'ECRAN DU DEPART — deux departs, deux ecrans.
   *
   * Le jeu publie compte : le cercle tient la seconde qui reste, et rien
   * d'autre. Pas de commande en toutes lettres au-dessus — le chiffre dit
   * deja tout ce qu'il y a a savoir, et l'annoncer par-dessus ne ferait que
   * meubler.
   *
   * Le canal de test ajoute le starter, et ses commandes en toutes lettres
   * au-dessus du meme chiffre : son depart est cale sur le 3, 2, 1 comme
   * l'autre.
   */
  const isCount = state === 'count';
  const left = 3 - countT;
  const n = Math.ceil(left);
  const frac = left - Math.floor(left);
  const pret = starter >= 2;
  
  // Race state
  const isRace = state === 'race';
  const T = SprinterApp.G.track;
  
  // Order logic matches original.
  //
  // Les arrivees se comparent a la milliseconde entiere, comme la salle du
  // direct compare les chronos qu'on lui annonce : sur des secondes a virgule,
  // une egalite au millieme — que la salle declare EX AEQUO — donnait une
  // place a l'un et pas a l'autre selon la derniere decimale.
  const msDe = (r: any) => Math.round(r.finishTime * 1000);
  const order = [...runners].sort((a, b) => {
    const fa = a.finished ? 0 : 1;
    const fb = b.finished ? 0 : 1;
    if (fa !== fb) return fa - fb;
    return a.finished ? msDe(a) - msDe(b) : b.d - a.d;
  });
  
  // Mode fantome : l'ecart avec l'adversaire, en direct. Les metres se lisent
  // sans reflechir, mais c'est en secondes qu'on pense une course — on donne
  // les deux, la seconde etant l'ecart converti a la vitesse du moment.
  const ecartM = ghostOn ? (player?.d || 0) - ghostD : 0;
  // La conversion se fait sur SA vitesse a soi, jamais sur celle du fantome :
  // le fantome avance en rejouant une trace echantillonnee, sa vitesse
  // instantanee saute d'une image a l'autre et donnerait un ecart qui
  // clignote. Sous 2 m/s on ne convertit pas du tout — au depart le rapport
  // partirait a l'infini.
  const vRef = player?.v || 0;
  const ecartS = vRef > 2 ? ecartM / vRef : null;
  const devant = ecartM > 0.15;
  const derriere = ecartM < -0.15;

  // Une egalite partage la place : on compte ceux qui sont arrives strictement
  // avant, pas ceux que le tri a poses devant.
  // Au relais, la place est celle de l'EQUIPE parmi les equipes adverses (CourseRelais, G.relaisPlace),
  // pas le rang du coureur parmi les relayeurs : « 11e » ne voulait rien dire.
  const placeRelais = SprinterApp.G.raceKey === '4x100' ? SprinterApp.G.relaisPlace : null;
  const pos = placeRelais != null ? placeRelais : player?.finished && player.finishTime != null
    ? 1 + runners.filter((r: any) => r !== player && r.finished && msDe(r) < msDe(player)).length
    : order.indexOf(player) + 1;
  /**
   * LE PHOTO-FINISH, voir suivrePhoto dans sprinter-app.js.
   *
   * Tant qu'il est « en attente », personne n'a encore de place : le chrono de
   * l'adversaire le plus proche n'est pas arrive, et l'ordre de l'image n'est
   * qu'une estimation. Annoncer « 1er » a cet instant, c'etait precisement le
   * defaut constate — le joueur se voyait gagner, puis lisait « COURSE
   * PERDUE ». La place revient des que la photo est tranchee, calculee sur
   * les chronos reels.
   */
  const photoAttente = photo?.etat === 'attente';
  const photoTranche = photo?.etat === 'tranche' && photo.lui != null;
  const posTxt = photoAttente || pos < 1 ? '…' : N.ord(pos);
  // Les deux lignes de la photo, dans l'ordre de passage. Les memes
  // millisecondes que la salle compare : le verdict ne peut pas differer.
  const photoLignes = photoTranche
    ? [{ nom: N.t('you'), ms: photo!.moi, moi: true },
       { nom: photo!.nom, ms: photo!.lui as number, moi: false }]
        .sort((a, b) => a.ms - b.ms)
    : [];
  const photoEcart = photoTranche ? (photo!.lui as number) - photo!.moi : 0;
  const photoNul = photoTranche && photoEcart === 0;
  const photoGagne = photoTranche && photoEcart > 0;
  const ph = player?.phase ? player.phase() : 0;
  const total = T?.total || 100;

  // Le tableau d'arrivee occupe l'ecran : un chrono fige sous lui
  // contredirait les chronos qu'il affiche. Celui du rejeu comme celui de la
  // serie en direct (ChampDirect), qui s'ouvre sur le verdict de la salle.
  if (course?.arrivee || (champ.ouvert && champ.etape === 'fin')) return null;
  // Le spectacle d'ouverture d'une serie : rien sur l'image (spectacle-ouverture.ts).
  if (spectacle.ouvert || (champ.ouvert && champ.etape === 'entree')) return null;

  return (
    <div className="w-full h-full pointer-events-none absolute inset-0 font-sans z-10">
      {/* PASSER L'APRES-LIGNE (l'auteur, 18/11) : la ligne franchie, aller tout de suite a l'ecran de fin. Pas en
          direct ni en championnat (c'est la salle qui tranche), ni au rejeu, ni au saut (pas de ligne). */}
      {isRace && player?.finished && !rejeu && !SprinterApp.G.champDirect && !SprinterApp.G.liveOn
        && !SprinterApp.G.sautEnCours && !player.danseFete && (
        <button type="button"
          onClick={() => { SprinterApp.G.passerFin = SprinterApp.G.player; }}
          className="pointer-events-auto absolute right-[max(env(safe-area-inset-right),1rem)] top-[150px] landscape:top-[90px]
                     z-20 rounded-full border border-white/25 bg-black/55 backdrop-blur-md px-4 py-2
                     text-xs font-bold tracking-[0.2em] text-foreground active:scale-95">
          {N.t('passer_fin')} ›
        </button>
      )}

      {/* DANSER (la roue des danses, plus haut) : la ligne passee, tant que le moteur l'ouvre (G.danseOuverte). */}
      {isRace && player?.finished && !rejeu && SprinterApp.G.danseOuverte && !player.danseFete && <RoueDesDanses N={N} />}
      {isRace && player?.finished && !rejeu && player.danseFete && !player.danseQuittee && <QuitterLaDanse N={N} />}

      {/* Le verdict de chaque haie. Rien hors d'une course de haies. */}
      {isRace && <HaiesHUD />}

      {/* La bete, et l'ecart qu'il lui reste. Rien hors d'une nuit du
          molosse — voir game/halloween.ts. Le drapeau en tete permet au
          bundler de sortir tout le mode du build public. */}
      {HALLOWEEN_OUVERT && isRace && <HalloweenHUD />}

      {/* Le chrono a battre d'une case du calendrier de l'Avent (game/avent.ts). */}
      {NOEL_OUVERT && isRace && SprinterApp.G.shotOpts?.avent && <Suspense fallback={null}><AventHUD /></Suspense>}
      
      {/* Top HUD Bar */}
      <div style={EST_TEST ? { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' } : undefined}
           className="absolute top-0 left-0 w-full bg-card/80 landscape:bg-transparent backdrop-blur-md landscape:backdrop-blur-none border-b-2 landscape:border-b-0 border-primary/50 landscape:shadow-none text-foreground flex flex-row flex-wrap landscape:flex-nowrap justify-between items-center px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:pt-[max(env(safe-area-inset-top),0.75rem)] sm:pb-3 shadow-lg gap-y-2">
        <div className="flex justify-between w-1/2 landscape:w-auto landscape:flex-1 items-center gap-2 sm:gap-4 order-1 min-w-0">
          <div className="flex-1 min-w-0 font-bold text-muted-foreground text-[10px] sm:text-xs md:text-sm tracking-widest uppercase landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            <span className={titreCarriere && !course ? 'line-clamp-2 leading-tight tracking-normal' : 'block truncate'}>
              {course ? (course.titre || course.sousTitre) : titreCarriere || N.levelName(levelIdx)}
            </span>
          </div>
          <div className={`shrink-0 font-black landscape:font-semibold font-display text-xl sm:text-2xl md:text-3xl landscape:!text-sm landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${pos === 1 && !photoAttente ? 'text-primary' : 'text-foreground'}`}>
            {posTxt}
          </div>
        </div>

        <div className="w-1/2 landscape:w-auto landscape:flex-1 flex justify-end items-center gap-2 sm:gap-4 order-2 landscape:order-3">
          <div className={`text-[10px] sm:text-xs font-bold uppercase tracking-widest landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] ${ph === 0 ? 'text-primary' : ph === 1 ? 'text-cyan-400' : 'text-muted-foreground'}`}>
            {rejeu ? '' : N.t(['phase_drive', 'phase_trans', 'phase_max'][ph])}
          </div>
          <div className="flex flex-col items-end leading-none gap-0.5">
            <div className={`font-black font-mono text-2xl sm:text-3xl md:text-4xl tabular-nums
                             transition-colors duration-200
                             landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]
              ${rebours !== null ? couleurDuRebours(rebours)
                : !isRace || recordMs === null ? 'text-primary'
                : dansLeRecord ? 'text-emerald-400' : 'text-destructive'}`}>
              {rebours !== null ? texteDuRebours(rebours) : chronoS.toFixed(2)}
            </div>
            {recordMs !== null && !rejeu && (
              <div className={`font-mono font-bold tabular-nums tracking-widest
                               text-[8px] sm:text-[9px]
                               landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]
                ${recordPerdu && isRace ? 'text-destructive/70' : 'text-muted-foreground'}`}>
                {N.t('pb_label')} {s2(recordMs)}
              </div>
            )}
            {bandeau && (
              <div className="flex flex-col items-end leading-tight gap-px
                              landscape:drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
                <div className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.18em]
                                text-primary/80 text-right">
                  {bandeau.competition}
                </div>
                {/* SERIE, DEMI-FINALE OU FINALE — jamais « la course ».
                    Un championnat tient en treize courses et douze d'entre
                    elles ne sont pas la finale : une video qui ne dirait pas
                    laquelle laisserait croire a chaque fois qu'on regarde le
                    titre se jouer. Le nom est a gauche de la barre aussi,
                    mais c'est ce coin-ci qui reste lisible quand la video
                    est recadree. */}
                {bandeau.course && (
                  <div className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.18em]
                                  text-foreground/70 text-right">
                    {bandeau.course}
                  </div>
                )}
                {bandeauQuand && (
                  <div className="font-mono text-[8px] sm:text-[9px] tabular-nums
                                  text-muted-foreground/80 text-right">
                    {bandeauQuand}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* La jauge de poussee est un instrument de pilotage : sur une
            course qu'on regarde, c'est une barre qui avance toute seule. */}
        <div className={`w-full landscape:hidden flex justify-center order-3 px-4 ${rejeu ? 'hidden' : ''}`}>
          {/* Progress Bar : retiree en paysage (place au classement/chrono,
              plus de largeur pour voir la course), gardee en portrait ou
              elle ne gene pas. */}
          <div className="w-full max-w-[280px] bg-black/50 h-2 md:h-2.5 rounded-full overflow-hidden flex relative border border-white/10">
            {/* Drive section */}
            <div className="h-full bg-primary/20" style={{ width: `${(C.DRIVE_END / total) * 100}%` }} />
            {/* Transition section */}
            <div className="h-full bg-cyan-400/20" style={{ width: `${((C.TRANS_END - C.DRIVE_END) / total) * 100}%` }} />
            
            {/* Player marker. (15/12, fluidite : la meme barre, etiree par une transformation plutot que
                par sa largeur — le navigateur ne refait plus la mise en page de la barre a chaque image, et la
                transition de 75 ms se joue sur la carte graphique. Le cadre arrondi la coupe comme avant.) */}
            <div 
              className="absolute top-0 left-0 h-full w-full origin-left bg-primary transition-transform duration-75"
              style={{ transform: `scaleX(${Math.min(player?.d || 0, total) / total || 0})` }}
            />
          </div>
        </div>
      </div>

      {/* Mode fantome : le seul repere qui compte pendant un duel. Il occupe
          la bande libre sous le HUD, la ou l'oeil revient naturellement entre
          deux foulees, et il disparait des que la course est finie. */}
      {/* PAS AU RELAIS : les autres coureurs y sont des COEQUIPIERS, et ce panneau
          les presentait comme un fantome a battre (« MODE FANTOME +46 m » sur un
          relayeur de sa propre equipe). Le relais a son propre bandeau, le couloir
          de l'equipe et la position du temoin (CourseRelais). */}
      {isRace && ghostOn && !player?.finished && !rejeu && SprinterApp.G.raceKey !== '4x100' && (
        <div className="absolute top-[104px] landscape:top-[46px] w-full flex justify-center
                        px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] z-10">
          <div className={`w-full max-w-[300px] rounded-2xl border backdrop-blur-md px-3 py-1.5
                           flex flex-col gap-1 shadow-lg
            ${devant ? 'border-emerald-400/50 bg-emerald-500/[0.12]'
              : derriere ? 'border-destructive/50 bg-destructive/[0.12]'
              : 'border-cyan-400/40 bg-black/50'}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[8px] sm:text-[9px] font-bold tracking-[0.25em] text-cyan-300/90 truncate">
                {ghostName || N.t('ghost_mode')}
              </span>
              <span className={`text-[8px] sm:text-[9px] font-bold tracking-widest
                ${devant ? 'text-emerald-400' : derriere ? 'text-destructive' : 'text-muted-foreground'}`}>
                {devant ? N.t('ghost_ahead') : derriere ? N.t('ghost_behind') : N.t('ghost_level')}
              </span>
            </div>

            <div className="flex items-baseline justify-center gap-2 leading-none">
              <span className={`font-mono font-black tabular-nums text-xl sm:text-2xl
                ${devant ? 'text-emerald-400' : derriere ? 'text-destructive' : 'text-cyan-300'}`}>
                {ecartM > 0 ? '+' : ''}{ecartM.toFixed(1)}
                <span className="text-[9px] font-normal ml-0.5">m</span>
              </span>
              {ecartS !== null && (
                <span className="font-mono tabular-nums text-[10px] sm:text-xs text-foreground/70">
                  {ecartS > 0 ? '+' : ''}{ecartS.toFixed(2)} s
                </span>
              )}
            </div>

            {/* Les deux coureurs sur la meme reglette : la position relative
                se saisit d'un coup d'oeil, meme sans lire les chiffres. */}
            <div className="relative h-1.5 rounded-full bg-black/60 border border-white/10 overflow-hidden">
              <div className="absolute inset-y-0 left-0 bg-cyan-400/40"
                   style={{ width: `${Math.min(100, (ghostD / total) * 100)}%` }} />
              <div className="absolute inset-y-0 w-[3px] bg-cyan-300 rounded-full"
                   style={{ left: `calc(${Math.min(100, (ghostD / total) * 100)}% - 1.5px)` }} />
              <div className="absolute inset-y-0 w-[3px] bg-primary rounded-full shadow-[0_0_6px_rgb(var(--primaire-rgb)/0.9)]"
                   style={{ left: `calc(${Math.min(100, ((player?.d || 0) / total) * 100)}% - 1.5px)` }} />
            </div>

            {ghostDone && (
              <span className="text-[8px] sm:text-[9px] text-center tracking-wide text-cyan-300/70">
                {N.t('ghost_home')}
              </span>
            )}
          </div>
        </div>
      )}

      {/* LE PHOTO-FINISH, a la place du panneau de l'adversaire qui s'efface a
          la ligne. En attente, il dit seulement qu'on regarde : pas de place,
          pas d'ecart. Tranche, il donne les deux chronos au millieme, dans
          l'ordre de passage, et la reglette montre ou etait le second quand
          le premier a touche la ligne. */}
      {isRace && photo && (photoAttente || photoTranche) && (
        <div className="absolute top-[104px] landscape:top-[46px] w-full flex justify-center
                        px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] z-10">
          <div className={`w-full max-w-[300px] rounded-2xl border backdrop-blur-md px-3 py-1.5
                           flex flex-col gap-1 shadow-lg
            ${photoAttente || photoNul ? 'border-cyan-400/40 bg-black/50'
              : photoGagne ? 'border-emerald-400/50 bg-emerald-500/[0.12]'
              : 'border-destructive/50 bg-destructive/[0.12]'}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[8px] sm:text-[9px] font-bold tracking-[0.25em] text-cyan-300/90">
                {N.t('photo_finish')}
              </span>
              {photoTranche && (
                <span className={`font-mono text-[8px] sm:text-[9px] font-bold tracking-widest tabular-nums
                  ${photoNul ? 'text-cyan-300' : photoGagne ? 'text-emerald-400' : 'text-destructive'}`}>
                  {photoNul ? N.t('live_tie')
                    : `${(Math.abs(photoEcart) / 1000).toFixed(3)} s · ${photo.ecartM.toFixed(2)} m`}
                </span>
              )}
            </div>

            {photoAttente ? (
              <div className="text-center text-[10px] sm:text-xs tracking-wide text-foreground/75 animate-pulse py-1">
                {N.t('photo_attente')}
              </div>
            ) : (
              <>
                {photoLignes.map((l, i) => (
                  <div key={l.moi ? 'moi' : 'lui'} className="flex items-baseline justify-between gap-2 leading-none">
                    <span className={`text-xs sm:text-sm font-black tracking-wide truncate
                      ${l.moi ? 'text-primary' : 'text-cyan-300'}`}>
                      {photoNul ? '=' : `${i + 1}.`} {l.nom}
                    </span>
                    <span className={`font-mono font-black tabular-nums text-sm sm:text-base
                      ${l.moi ? 'text-primary' : 'text-cyan-300'}`}>
                      {(l.ms / 1000).toFixed(3)}
                    </span>
                  </div>
                ))}
                {/* La reglette : les deux derniers metres avant la ligne. Le
                    premier est dessus ; le second a la distance qu'il lui
                    restait a courir. */}
                <div className="relative h-1.5 rounded-full bg-black/60 border border-white/10 overflow-hidden">
                  <div className="absolute inset-y-0 w-[2px] bg-white/80" style={{ left: 'calc(88% - 1px)' }} />
                  {photoLignes.map((l, i) => {
                    const derriere = i === 0 || photoNul ? 0 : Math.min(2, photo.ecartM);
                    return (
                      <div key={l.moi ? 'moi' : 'lui'}
                           className={`absolute inset-y-0 w-[3px] rounded-full
                             ${l.moi ? 'bg-primary shadow-[0_0_6px_rgb(var(--primaire-rgb)/0.9)]' : 'bg-cyan-300'}`}
                           style={{ left: `calc(${88 - (derriere / 2) * 80}% - 1.5px)` }} />
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Au starter seul (Championnat de France), le depart se voit autant qu'il s'entend : FeuDeDepart.tsx */}
      {DEPART_STARTER && SprinterApp.G.depart?.seul && (isCount ? starter >= 1 : isRace && elapsed < 0.9) && (
        <FeuDeDepart phase={isRace ? 'coup' : pret ? 'prets' : 'marques'} depuis={isRace ? elapsed : 0} />
      )}

      {/* Le depart : le decompte, et le starter.

          SANS VOILE, ET PLUS AU MILIEU. Tout le stade passait sous un noir a
          40 % et un flou de deux pixels pendant les trois secondes ou il y a le
          plus a voir — les coureurs poses dans leurs blocs, le starter, la
          tribune — et le cercle du chiffre se posait au centre exact de
          l'ecran, c'est-a-dire sur le joueur et ses blocs, que la camera y
          tient. Le chiffre monte donc au-dessus de la ligne de depart, et
          l'adversaire a battre descend au-dessus des touches : entre les
          deux, la piste reste libre. Chaque piece porte son propre fond ; ce
          qui n'en a pas garde une ombre sous les lettres. */}
      {isCount && (
        <div className="absolute inset-0 z-20 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]">
          <div className="absolute inset-x-0 flex flex-col items-center px-4
                          portrait:top-[calc(max(env(safe-area-inset-top),0.5rem)_+_8rem)]
                          landscape:top-[max(env(safe-area-inset-top),7.5vh,2.75rem)]">
          {/* LA COMMANDE DU STARTER, AU-DESSUS DU CHIFFRE.
              Sur la version de test, le starter parle : « a vos marques » au 3,
              « pret » au 1. Sa voix dit la meme chose au meme instant — mais un
              telephone se joue aussi son coupe, et la consigne ne peut pas
              dependre de ce qu'on entend. Le chiffre, lui, reste : le depart
              est toujours cale sur le 3, 2, 1. */}
          {/* (au Championnat de France, l'ordre s'ecrit en grand : FeuDeDepart.tsx) */}
          {DEPART_STARTER && starter >= 1 && !SprinterApp.G.depart?.seul && (
            <AnimatePresence mode="wait">
              <motion.div
                key={pret ? 'pret' : 'marques'}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className={`mb-3 md:mb-5 px-4 py-2 md:px-7 md:py-3 rounded-xl border-2 backdrop-blur-md max-w-[92vw]
                  [@media(max-height:500px)]:mb-2 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:py-1.5
                  ${pret ? 'border-primary bg-primary/15' : 'border-white/25 bg-card/60'}`}
              >
                <span className={`block font-display font-black tracking-widest text-center leading-none
                  text-lg sm:text-2xl md:text-4xl [@media(max-height:500px)]:text-xl ${pret ? 'text-primary' : 'text-white drop-shadow-md'}`}>
                  {pret ? N.t('get_set') : N.t('ready')}
                </span>
              </motion.div>
            </AnimatePresence>
          )}
          {/* LE DECOMPTE. Le cercle enfle a mesure que la seconde s'use : le
              depart se voit venir du coin de l'oeil, sur un ecran ou le regard
              est deja pris par la piste. Absent quand le starter donne seul le
              depart (Championnat de France, depart-starter.ts). Le chiffre tombe a la derniere seconde
              plutot que d'ecrire « partez » — le signal, lui, s'entend, et la
              course a deja commence. */}
          {!SprinterApp.G.depart?.seul && <div
            className="w-24 h-24 sm:w-32 sm:h-32 md:w-40 md:h-40 [@media(max-height:500px)]:w-16 [@media(max-height:500px)]:h-16
                       rounded-full border-4 border-primary bg-card/60 flex items-center justify-center shadow-[0_0_50px_rgb(var(--primaire-rgb)/0.3)]"
            style={{ transform: `scale(${1 + 0.1 * (1 - frac)})` }}
          >
            <span className="text-4xl sm:text-6xl md:text-7xl [@media(max-height:500px)]:text-3xl font-black font-display tracking-tighter text-white drop-shadow-md">
              {n > 0 ? n : ''}
            </span>
          </div>}
          {mode === 'oneshot' && shotRaces.length > 1 && (
            <div className="mt-3 md:mt-5 text-[10px] sm:text-xs md:text-sm font-bold tracking-widest text-primary/80 uppercase">
              {N.t('event_n', { n: shotIdx + 1, t: shotRaces.length })}
            </div>
          )}
          </div>
        </div>
      )}

      {/* En bas, au-dessus des touches (20 % de la hauteur en portrait, 17 % en
          paysage, bornes comprises — voir TouchControls) : le faux depart s'il
          vient d'etre commis, et pendant le decompte l'adversaire. Le faux
          depart s'affichait en haut, la ou le chiffre se tient maintenant ; il
          reste ici apres le coup de pistolet, le temps de son eclair, plutot
          que de sauter d'un bout de l'ecran a l'autre. */}
      {(isCount || falseFlash > 0) && (
        <div className="absolute inset-x-0 z-20 flex flex-col items-center gap-2 md:gap-3 px-4 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]
                        portrait:bottom-[calc(min(max(20vh,70px),250px)_+_3rem)]
                        landscape:bottom-[calc(min(max(17vh,70px),250px)_+_3rem)]">
          <AnimatePresence>
            {falseFlash > 0 && (
              <motion.div {...SURGISSEMENT} className="text-xl sm:text-2xl md:text-3xl font-black text-destructive tracking-widest drop-shadow-md">
                {N.t('false_start')}
              </motion.div>
            )}
          </AnimatePresence>
          {/* Pas de « record à battre » en championnat, en direct comme en rejeu.
              Ni au relais : un chrono individuel ne s'y bat pas, et la pastille
              se posait sur le bouton du temoin, qui tient la meme hauteur. */}
          {isCount && rival && !rejeu && !SprinterApp.G.champDirect && SprinterApp.G.raceKey !== '4x100' && (
            <div className={`bg-black/60 px-4 py-1.5 md:px-6 md:py-2 [@media(max-height:500px)]:px-4 [@media(max-height:500px)]:py-1 rounded-full border max-w-[90vw] text-center
              ${ghostName ? 'border-cyan-400/40' : 'border-fuchsia-500/30'}`}>
              <span className={`font-bold tracking-widest text-[10px] sm:text-xs md:text-base [@media(max-height:500px)]:text-xs block truncate
                ${ghostName ? 'text-cyan-300' : 'text-fuchsia-400'}`}>
                {aveugle
                  ? `${N.t('to_race')}${rival.name}`
                  : `${N.t('to_beat')}${rival.name} \u2014 ${rival.time.toFixed(2)} s`}
              </span>
            </div>
          )}
          {isCount && ghostName && (
            <div className="flex flex-col items-center gap-0.5">
              <span className="text-[10px] md:text-xs font-black tracking-[0.3em] text-cyan-300">
                {N.t('ghost_mode')}
              </span>
              <span className="text-[9px] md:text-[10px] text-foreground/75 tracking-wide">
                {N.t('ghost_live')}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Feedback Overlays */}
      <div className="absolute top-[130px] landscape:top-[80px] w-full flex flex-col items-center gap-1 sm:gap-2 px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pointer-events-none z-0">
        <AnimatePresence>
          {/* Le faux depart ne s'affiche plus ici : voir la pile du bas, au-dessus des touches. */}
          {stumbleFlash > 0 && (
            <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: Math.min(stumbleFlash, 1), y: 0 }} exit={{ opacity: 0 }} className="text-2xl sm:text-3xl md:text-4xl font-black font-display text-destructive tracking-widest uppercase drop-shadow-lg">
              {N.t('stumble')}
            </motion.div>
          )}
        </AnimatePresence>

        {reactFlash > 0 && player && player.reaction !== null && !player.jumped && (
          <div className="flex flex-col items-center" style={{ opacity: Math.min(reactFlash, 1) }}>
            <div className={`text-base sm:text-lg md:text-xl font-black tracking-widest uppercase ${departParfait ? 'text-primary' : 'text-foreground'}`}>
              {departParfait ? N.t('react_top') : N.t('reaction')}
            </div>
            <div className="text-xs sm:text-sm md:text-base font-bold text-cyan-400 font-mono tracking-wide bg-black/50 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full mt-1">
              {player.reaction.toFixed(3)} s &nbsp;+{player.reactBonus.toFixed(2)} m/s
            </div>
            {departParfait && impactsOuverts() && <ImpactParfait type="depart" reste={reactFlash} />}
          </div>
        )}
        
        {transFlash > 0 && player && player.transGrade !== null && (
          <div className="flex flex-col items-center mt-2 md:mt-4" style={{ opacity: Math.min(transFlash, 1) }}>
            <div className={`text-lg sm:text-xl md:text-2xl font-black tracking-widest uppercase ${player.transGrade === 2 ? 'text-primary' : player.transGrade === 1 ? 'text-emerald-400' : 'text-muted-foreground'}`}>
              {N.t(`trans_${player.transGrade}`)}
            </div>
            {player.transGrade > 0 && (
              <div className="text-xs sm:text-sm md:text-base font-bold text-cyan-400 font-mono tracking-wide bg-black/50 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full mt-1">
                +{C.TRANS_BOOST[player.transGrade].toFixed(2)} m/s &nbsp;&mdash;&nbsp; {Math.round((1 - C.TRANS_DRAG[player.transGrade]) * 100)}% drag
              </div>
            )}
            {transitionParfaite(player) && impactsOuverts() && <ImpactParfait type="transition" reste={transFlash} />}
          </div>
        )}
        
        {gesteFlash > 0 && geste && (
          <div className="flex flex-col items-center mt-2 md:mt-4" style={{ opacity: Math.min(gesteFlash, 1) }}>
            <div className={`text-lg sm:text-xl md:text-2xl font-black tracking-widest uppercase drop-shadow-lg ${TON_GESTE[geste.ton] || 'text-foreground'}`}>
              {N.t(geste.cle)}
            </div>
            {geste.sous && (
              <div className="text-xs sm:text-sm md:text-base font-bold text-cyan-400 font-mono tracking-wide bg-black/50 px-2 py-0.5 sm:px-3 sm:py-1 rounded-full mt-1">
                {geste.sous}
              </div>
            )}
          </div>
        )}

        {ph === 0 && elapsed > 0.1 && transFlash <= 0 && reactFlash <= 0 && !player?.finished && (
          <div className="text-xs md:text-sm font-medium text-muted-foreground tracking-widest uppercase mt-4 md:mt-8 animate-pulse">
            {rejeu ? '' : N.t('drive_hint')}
          </div>
        )}
      </div>

      {/* Leaderboard Overlay (Desktop only) — masque sur un rejeu : le
          classement en metres est un instrument de course, et il dit « TOI »
          a quelqu'un qui ne court pas. */}
      <div className={`${rejeu ? 'hidden' : 'hidden md:block'} absolute left-4 top-[100px] w-64 bg-card/60 backdrop-blur-md border border-white/10 rounded-xl overflow-hidden shadow-2xl`}>
        {order.map((r, i) => {
          const col = r.isPlayer ? 'text-primary' : r.name === champion ? 'text-fuchsia-400' : 'text-foreground/90';
          return (
            <div key={i} className={`flex justify-between items-center px-4 py-2 border-b border-white/5 last:border-0 ${r.isPlayer ? 'bg-primary/10' : ''}`}>
              <span className={`text-xs font-bold tracking-wide ${col}`}>
                {photoAttente ? '–' : i + 1}. {(r.isPlayer ? N.t('you') : r.name).slice(0, 15)}
              </span>
              <span className={`text-xs font-mono font-bold ${col}`}>
                {Math.round(r.d)} m
              </span>
            </div>
          );
        })}
      </div>
      
      {/* gap to next runner (Mobile only) — meme raison : « −1,0 m Louis »
          repond a une question de coureur, pas de spectateur. */}
      <div className={`${rejeu ? 'hidden' : 'block md:hidden'} absolute right-[max(env(safe-area-inset-right),1rem)] top-[110px] landscape:top-[70px] z-10`}>
        {(() => {
          // Pendant le photo-finish, c'est lui qui dit l'ecart : cet
          // indicateur-ci le mesure sur l'image, et c'est justement l'image
          // qu'on ne croit plus a cet instant.
          if (photo) return null;
          // La ligne passee, il n'y a plus d'ecart a courir. Le vainqueur
          // freine et s'arrete pendant que les autres finissent : mesure en
          // metres, l'ecart s'inversait et le montrait « derriere » ceux
          // qu'il venait de battre.
          if (directFini) return null;
          // Au relais, le coureur d'a cote est un COEQUIPIER : « +105 m AMADOU » le presentait
          // comme un rival a rattraper. Le couloir de l'equipe dit ou est le temoin (CourseRelais).
          if (SprinterApp.G.raceKey === '4x100') return null;
          const me = order.indexOf(player);
          const other = me === 0 ? order[1] : order[me - 1];
          if (other) {
            const gap = other.d - player.d;
            return (
              <div className={`bg-card/80 backdrop-blur-md px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-white/10 text-[10px] sm:text-xs font-bold tracking-wide flex gap-1.5 sm:gap-2 ${gap > 0 ? 'text-destructive' : 'text-emerald-400'}`}>
                <span>{gap > 0 ? '+' : ''}{gap.toFixed(1)} m</span>
                <span className="opacity-80 truncate max-w-[60px]">{other.isPlayer ? '' : other.name.split(' ')[0]}</span>
              </div>
            );
          }
          return null;
        })()}
      </div>

    </div>
  );
}
