import { DefiRue } from './DefiRue';
import { useBandeSon } from '@/game/athlete/bande-son';
import { adversaire, dejaCouru, nomsEpreuves } from '@/game/athlete/defis-rue';
import { calendrier, lumiere, nomsSaisons, moments } from '@/game/athlete/calendrier-visuel';
import { commencerActivite, finirActivite, secondesActivite, DUREE_BOULOT } from '@/game/athlete/activites';
import { RencontreVoisin } from './Voisinage';
import { PastilleEnLigne, ListeEnLigne } from './EnLigneCarriere';
import { estVoisin, QUARTIER, VOISINS, type VoisinId } from '@/game/athlete/quartier';
import { CoachSemaine, Portefeuille, RencontreCoach, Rythme } from './RythmeCarriere';
import { TrajetCompetition } from './TrajetCompetition';
import { balade } from '@/game/athlete/balades';
import { sortie, type Sortie } from '@/game/athlete/sorties';
import { cheminDe, peauxDesCorps, memeCorps } from '@/game/athlete/corps-gens';
import { POSTURES } from '@/game/athlete/postures';
import { charger as chargerMaillage, pret, dessiner } from '@/game/vedette-3d';
import React, { useEffect, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence, MotionConfig } from 'motion/react';
import {
  ArrowLeft, Cake, LogOut, Settings, Shirt, Sun, Moon, SlidersHorizontal, ArrowUp, BusFront, Car, TrainFront, ChevronRight, X, Trophy, Wallet, HeartPulse, BatteryMedium,
  Briefcase, ShoppingBag, Users, BookOpen, Flag, Star, Smartphone, MapPin, RotateCcw, RotateCw,
  Zap, Utensils, ShowerHead, MessageCircle, Smile, Pause, Check, Navigation, Flame, Snowflake, ListOrdered,
} from 'lucide-react';
import { PANNEAU, RESSORT } from '@/lib/mouvement';
import { conseil, journee, seanceDuJourDe, heureSeance } from '@/game/athlete/guide';
import { suspendreLeDessin } from '@/game/dessin-suspendu';
import { type Moment, type Tenue, TENUES, tenue, tenuesDu, GARDE_ROBE_DE_DEPART, momentDe } from '@/game/athlete/garde-robe';
import { SprinterApp, useGameStore } from '@/game/engine';
import { getDeviceId, getSavedName } from '@/game/leaderboard';
import {
  type Athlete, type Jour, type Stat, type Epreuve, type Origine, type Voie,
  MONDE, JEUX, SELECTION_JEUX, SEMAINE_DES_JEUX, semaineDesProchainsJeux, anneeDesJeux, semaineDeSaison, changerDeDiscipline, garderSaDiscipline,
  moyenneDes, exigePourMonter, EPREUVES_SALLE, saisonEnSalle, niveauMaxDe, ageQuiOuvre, semainesAvantLaSalle, libelleEpreuve, type Course, STATS, JOURS, EPREUVES, BOULOTS, MATERIEL, COMPETITIONS, SEANCES, NIVEAU_OBJECTIF, ecart,
  nouvelAthlete, secondeActive, seancePossible, faireLaSeance, achatPossible, acheter,
  bonusMateriel, coutDuDeplacement, picDeForme, usureDuMateriel,
  type Resultat, type Apparence, APPARENCE, CORPS, PEAUX, COULEURS,
  exerciceDuJour, lieuDeLExercice, prixDuKine,
  type Besoin, BESOINS, ACTIONS, actionPossible, soldeCarriere, intervenant, plafondEffectif, besoinsDe, jourDe, heureDe, avancer, DIMANCHE,
  soulager, REVEIL, boulotFait, BOULOTS_PAR_SEMAINE, paieDu, etape, categorie, LOYER, METIERS, metierDe, salaireDe, payer, BLESSURES, usureDe, SEUIL_BLESSURE, NOMS_ZONES, ZONES, SEUIL_GENE, type Zone, chargeDe,
  transportsCompetition, billetCourse, meetingPossible, meetingDe, coutDuMeeting, prixDuMateriel, statutDe, STATUTS, PART_DE_TA_POCHE, revenuDuSport, sponsor, sponsorisable, KINE, type Statut, humeurDe, HUMEURS, causeHumeur,
} from '@/game/athlete/regles';
import { evenement, repondre } from '@/game/athlete/recit';
import { ASPIRATIONS, aspiration, suivreAspiration, peutRaccrocher, raccrocher, bilan, ranger, vitrine, AGE_FIN, type AspirationId, type Trophee,
  pointerLeJour, prochainCadeau, GELS_MAX, xpDe, xpDeLaSemaine, niveauXpDe, NIVEAUX_XP, deblocage, suivreNiveau,
  ECHELONS_CLUB, conditionsClub, echelonClub, suivreFilieres } from '@/game/athlete/vie';
import {
  charger, sauver, siLaSemaineATourne, partirALaCompetition, conclureLaCourse,
  chargerCalendrier, jourDeLAthlete, forfait, passerAuDimanche,
  rangerLaCourse, aRouvrir, demanderReouverture, partirAuMeeting,
} from '@/game/athlete/carriere';
import { mot, dans, seanceDuJour, lang, EXOS } from '@/game/athlete/mots';
import { lookDe, apparenceDe, lookDePersonne } from '@/game/athlete/apparence';
import { type Personne, GENS, PERSONNES, ouEst, lienDe, etiquette, interactionsAvec, interagir, roleDe } from '@/game/athlete/gens';
import { Ville, LIEUX, type Lieu, type VueVille } from '@/game/athlete/ville';
import { GraphismesCarriere } from './GraphismesCarriere';
import { choisirGraphismes, lireGraphismes } from '@/game/athlete/graphismes';
import { VilleLegere, vueLegere, cameraSuit, choisirCameraSuit, choisirVueLegere } from '@/game/athlete/ville-legere';
import { Interieur, AMENAGEMENT, actionsDuMeuble, type Meuble } from '@/game/athlete/interieur';
import { phraseDuJour, athletesPresents, COINS } from '@/game/athlete/lieux';
import { Telephone, CarteApp, type App } from './TelephoneAthlete';
import { AthleteEnScene, DecorStade, POSES, Retour, useEcran } from './CarriereClair';
import { Couloirs, Grains, Reflet } from './CartesCarriere';
import { SemaineAthlete } from './SemaineAthlete';
import { EcranAthlete, type Sujet } from './EcranAthlete';
import { EcranResultat, type Bilan } from './EcranResultat';
import icCarte from '@/game/athlete/decors/ic-carte.webp';
import icSemaine from '@/game/athlete/decors/ic-semaine.webp';
import icAthlete from '@/game/athlete/decors/ic-athlete.webp';
import icTelephone from '@/game/athlete/decors/ic-telephone.webp';
import icArgent from '@/game/athlete/decors/ic-argent.webp';
import { type Mode, voyager, nonLus, messagesDuReveil, messagesDeBienvenue, tonRang } from '@/game/athlete/telephone';
import { chargerJoueurs, joueursEnCache } from '@/game/athlete/joueurs';
import { SeanceJeu } from './SeancesAthlete';
import { nomDuClub, logoDuClub, CLUB_PARTENAIRE } from '@/game/athlete/partenaires';
import { DEPARTEMENTS, REGIONS, DEPARTEMENT_DEFAUT, regionDe } from '@/game/athlete/departements';
import { type Soin, etatDeSante, soinPossible, resteACharge, certificatRequis, EXAMEN } from '@/game/athlete/sante';
import { TenirDansLEcran } from '@/components/TenirDansLEcran';
import { ATHLETE_RELU } from '@/game/profil';

/* ---------------------------------------------------------------------------
   LA CARRIERE D'ATHLETE — les ecrans du mode
   ---------------------------------------------------------------------------
   L'AVENTURE ET L'ARCADE. Le tableau de bord est l'aventure : la semaine, le
   club, l'argent, ce qu'on te demande. Les seances et les competitions sont
   l'arcade : une seance est un mini-jeu d'appuis alternes, une competition
   une vraie course du moteur, avec le corps de l'athlete pose sur le coureur
   (game/athlete/regles.ts, `reglages`).

   CANAL DE TEST SEULEMENT. Ce fichier n'est atteint que par des `lazy`
   (TitleScreen.tsx, App.tsx) derriere `CARRIERE_ATHLETE_OUVERTE && ...`.
--------------------------------------------------------------------------- */

const VERT = '#3DDC84';
/** Le vert et l'or en lettres : fonces sur les ecrans clairs (carriere-clair.css), inchanges ailleurs. */
const VERT_T = 'var(--vert-texte,#3DDC84)', OR_T = 'var(--or-texte,#F5A623)';
/** Une couleur vive en petites lettres, tiree vers l'encre de l'ecran. */
const lisible = (c: string) => `color-mix(in srgb, ${c} 45%, var(--color-white))`;

/** Une date reelle, courte : « sam. 14 nov., 18:00 ». */
const quand = (t: number) => new Date(t).toLocaleString(lang() === 'en' ? 'en-GB' : 'fr-FR',
  { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const ord = (n: number) => {
  const N = (globalThis as any).SprinterI18N;
  return N && N.ord ? N.ord(n) : String(n);
};
/** « place » est feminin : la 1re place, pas « 1er place ». */
const ordPlace = (n: number) => (n === 1 ? dans(['1re', ord(1)]) : ord(n));

/** L'athlete en memoire pour la visite : le meme objet pour tous les ecrans. */
let courant: Athlete | null | undefined;
function athlete(): Athlete | null {
  if (courant === undefined) courant = charger();
  return courant;
}
// panneau ferme : la prochaine ouverture relit la version reprise du serveur
if (typeof window !== 'undefined') window.addEventListener(ATHLETE_RELU, () => { courant = undefined; });

/* ===========================================================================
   DANS L'ONGLET CARRIERE
   =========================================================================== */

const NOM_DU_MODE: [string, string] = ['Carrière d’athlète', 'Athlete career'];
/** Le ciel et les tribunes du stade peint derriere un bandeau de l'onglet, un peu assombris du cote du texte. */
const FondDuStade = () => <span aria-hidden className="absolute inset-0 [&>img]:!object-[50%_30%]"><DecorStade /><span className="absolute inset-0 bg-gradient-to-r from-[#0B2250]/55 via-[#0B2250]/25 to-transparent" /></span>;

/** La troisieme carte du choix de l'onglet CARRIERE : une fenetre sur le stade, au milieu du menu sombre. */
export function CarteAthlete({ onChoisir }: { onChoisir: () => void }) {
  return (
    <button onClick={onChoisir}
            style={{ ['--i' as any]: 2 }}
            className="mc carriere-clair w-full rounded-[22px] px-3 py-3 md:py-4 flex items-center gap-3 text-left shadow-2xl">
      <span aria-hidden className="mc-fond">
        <span className="mc-ciel [&>img]:!object-[50%_30%]"><DecorStade /></span>
        <span className="mc-projecteur" />
        <span className="absolute inset-0 bg-gradient-to-r from-[#0B2250]/55 via-[#0B2250]/25 to-transparent" />
        <Couloirs couleur="#ffffff" force=".5" /><Grains couleur="#FFE08A" />
      </span>
      <Reflet couleur="#ffffff59" />
      <span aria-hidden className="size-16 shrink-0 drop-shadow-[0_4px_6px_#0b225080]">
        <span className="mc-vol relative size-full"><img src={icAthlete} alt="" className="corps" /><img src={icAthlete} alt="" className="aile" /></span>
      </span>
      <span className="relative flex-1 min-w-0 flex flex-col gap-1">
        <span className="cc-titre whitespace-nowrap text-[min(23px,5.6vw)] md:text-[27px]">{dans(NOM_DU_MODE)}</span>
        <span className="cc-sous text-[13px] md:text-[15px] leading-snug">{mot('sous')}</span>
      </span>
      <span className="cc-rond"><span aria-hidden className="mc-onde" /><ChevronRight size={22} strokeWidth={3} className="mc-fleche" /></span>
    </button>
  );
}

/** En tete du mode : revenir aux cartes. */
export function RetourAthlete({ onRetour }: { onRetour: () => void }) {
  return (
    <button onClick={onRetour} aria-label={`${dans(['Changer de carrière', 'Change career'])} · ${dans(NOM_DU_MODE)}`}
            className="carriere-clair cc-pilule !flex w-full !min-h-11">
      <ArrowLeft size={19} strokeWidth={3} className="shrink-0" />
      <span className="truncate">{dans(NOM_DU_MODE)}</span>
    </button>
  );
}

/** Le panneau de l'onglet : creer l'athlete, ou ouvrir sa carriere. */
export function PanneauAthlete() {
  const [a, setA] = useState<Athlete | null>(() => athlete());
  const [ouvert, setOuvert] = useState(() => !!athlete() && aRouvrir());
  const [creation, setCreation] = useState(false);

  // le premier matin, le telephone a deja ses messages (telephone.ts)
  const cree = (n: Athlete) => { messagesDeBienvenue(n); messagesDuReveil(n); courant = n; sauver(n); setA(n); setCreation(false); setOuvert(true); };
  const efface = (nouvelle = false) => { courant = null; sauver(null); setA(null); setOuvert(false); if (nouvelle === true) setCreation(true); };
  // la carriere reprise du serveur (profil.ts) remplace celle de la visite
  useEffect(() => {
    const relire = () => { courant = charger(); setA(courant); if (!courant) setOuvert(false); };
    window.addEventListener(ATHLETE_RELU, relire);
    return () => window.removeEventListener(ATHLETE_RELU, relire);
  }, []);

  // les animations suivent le reglage « reduire les animations » du telephone (portails compris : le contexte React les suit)
  return (
    <MotionConfig reducedMotion="user">
      <div className="carriere-clair relative isolate overflow-hidden rounded-[26px] shadow-2xl bg-[#EAF4FF]">
        <div className="relative isolate overflow-hidden px-4 pt-3 pb-9 flex items-center gap-3">
          <FondDuStade />
          <div className="relative flex-1 min-w-0">
            <p className={`cc-titre truncate pr-1 pb-0.5 ${a ? 'text-[30px]' : 'text-[24px]'}`}>{a ? a.nom : dans(NOM_DU_MODE)}</p>
            <p className="cc-sous text-[13px] md:text-[15px] leading-snug">{a
              ? <>{dans([`Semaine ${a.semaine}`, `Week ${a.semaine}`])} · {mot(COMPETITIONS[a.niveau].cle)}{a.club ? <><br />{nomDuClub(a.club, mot(a.club))}</> : ''}</>
              : mot('sous')}</p>
          </div>
          <img src={icAthlete} alt="" className="relative size-[72px] shrink-0 drop-shadow-[0_4px_6px_#0b225080]" />
        </div>
        <div className="relative -mt-6 rounded-t-[24px] bg-gradient-to-b from-[#EAF4FF] to-[#CFE6FF] p-3 flex flex-col gap-3">
          {a && <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-1">
            {STATS.map(s => (
              <div key={s} className="min-w-0">
                <span className="flex justify-between items-baseline text-[13px] font-bold leading-tight"><span>{mot(s)}</span><b className="font-black text-[15px] tabular-nums">{Math.floor(a.stats[s])}</b></span>
                <div className="cc-barre" style={{ ['--c' as any]: COULEUR_CLAIRE[s] }}><u style={{ width: `${Math.min(100, a.stats[s])}%` }} /></div>
              </div>
            ))}
          </div>}
          <button onClick={() => (a ? setOuvert(true) : setCreation(true))} className="cc-go">
            <span className="texte"><span>{a ? dans(['Ouvrir ma carrière', 'Open my career']) : dans(['Créer mon athlète', 'Create my athlete'])}</span></span>
            <span className="rond"><ChevronRight size={24} strokeWidth={3} /></span>
          </button>
        </div>
      </div>
      {creation && <Creation onFini={cree} onFermer={() => setCreation(false)} />}
      {ouvert && a && <TableauDeBord a={a} onFermer={() => setOuvert(false)} onEffacer={efface} />}
    </MotionConfig>
  );
}

/* ===========================================================================
   LES MORCEAUX COMMUNS
   =========================================================================== */

function Voile({ children }: { children: React.ReactNode }) {
  return createPortal(
    <div className="carriere-clair fixed inset-0 z-[70] overflow-y-auto bg-gradient-to-b from-[#EAF4FF] to-[#BBDCFF]
                    px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]
                    pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1.5rem)]">
      <motion.div {...PANNEAU} className="w-full max-w-lg mx-auto flex flex-col gap-3">{children}</motion.div>
    </div>,
    document.body,
  );
}

/**
 * TON STATUT : la categorie de l'athlete (regles.ts, statutDe), d'apres la video de l'auteur du 15/11 :
 * qui paie son sport, ce qui sort de sa poche, et comment monter d'une categorie.
 */
function CarteStatut({ a }: { a: Athlete }) {
  const st = statutDe(a), S = STATUTS[st], poche = Math.round(PART_DE_TA_POCHE[st] * 100), gagne = revenuDuSport(a);
  const COULEUR: Record<Statut, string> = { 1: VERT, 2: '#7FD1FF', 3: '#F5A623', 4: '#FF7A7A' };
  const suite: [string, string] | null = st === 4 ? ['Un club ou un sponsor te fait passer en catégorie 3.', 'A club or a sponsor moves you to category 3.']
    : st === 3 ? ['Un sponsor et les France te font passer en catégorie 2.', 'A sponsor and the nationals move you to category 2.']
    : st === 2 ? ['Deux contrats et l’Europe : la catégorie 1, vivre de ton sport.', 'Two deals and the Europeans: category 1, living off your sport.'] : null;
  return (
    <Carte titre={dans(['TON STATUT D’ATHLÈTE', 'YOUR ATHLETE STATUS'])} icone={Briefcase}>
      <div className="flex items-center gap-3">
        <span className="shrink-0 w-11 h-11 rounded-xl flex items-center justify-center font-black text-xl text-black" style={{ background: COULEUR[st] }}>{st}</span>
        <span className="flex flex-col min-w-0">
          <span className="font-black uppercase" style={{ color: lisible(COULEUR[st]) }}>{dans(['Catégorie', 'Category'])} {st} · {dans(S.nom)}</span>
          <span className="text-xs text-white/70 leading-snug">{dans(S.phrase)}</span>
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl bg-white/5 py-2"><div className="text-[11px] text-white/55">{dans(['De ta poche', 'Out of pocket'])}</div><div className="font-black tabular-nums">{poche} %</div></div>
        <div className="rounded-xl bg-white/5 py-2"><div className="text-[11px] text-white/55">{dans(['Le sport te rapporte', 'Sport pays you'])}</div><div className="font-black tabular-nums">{gagne} BC/{dans(['sem.', 'wk'])}</div></div>
      </div>
      {a.sponsors.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {a.sponsors.map(id => { const sp = sponsor(id); return (
            <li key={id} className="flex justify-between text-xs"><span>{sp ? dans(sp.nom) : id}</span><span className="font-black tabular-nums">{sp?.paie ?? 60} BC/{dans(['sem.', 'wk'])}</span></li>
          ); })}
        </ul>
      ) : (
        <p className="text-[11px] text-white/55 leading-snug">{dans(sponsorisable(a)
          ? ['Les sponsors te regardent : continue à monter.', 'Sponsors are watching: keep climbing.']
          : ['Aucun sponsor sans un vrai chrono (10"80 au 100 m, 11"90 pour une femme), sauf avec 20 000 abonnés ou très jeune.', 'No sponsor without a real time (10.80 in the 100 m, 11.90 for women), unless you have 20,000 followers or are very young.'])}</p>
      )}
      <p className="text-[11px] text-white/55 leading-snug">{dans(['Matériel, déplacements, soins, kiné : ta part suit ta catégorie. Les quatre catégories courent les mêmes compétitions.', 'Kit, travel, care, physio: your share follows your category. All four categories race the same meets.'])}{suite ? ` ${dans(suite)}` : ''}</p>
    </Carte>
  );
}

/** TON REVE (vie.ts) : l'aspiration et ses trois paliers ; une sauvegarde d'avant le choisit ici. */
function CarteAspiration({ a, changer }: { a: Athlete; changer: (f: () => void) => void }) {
  const asp = aspiration(a.aspiration);
  if (!asp) return (
    <Carte titre={dans(['CHOISIS TON RÊVE', 'PICK YOUR DREAM'])} icone={Star}>
      {ASPIRATIONS.map(x => (
        <Bouton key={x.id} className="text-left" onClick={() => changer(() => { a.aspiration = x.id; a.paliers = 0; suivreAspiration(a); })}>
          <span className="block font-black">{dans(x.nom)}</span>
          <span className="block text-[11px] text-white/60 font-normal">{x.paliers.map(p => dans(p.nom)).join(' › ')}</span>
        </Bouton>
      ))}
    </Carte>
  );
  const n = a.paliers ?? 0;
  return (
    <Carte titre={`${dans(['TON RÊVE', 'YOUR DREAM'])} · ${dans(asp.nom).toUpperCase()}`} icone={Star}>
      {asp.paliers.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-6 h-6 shrink-0 rounded-full flex items-center justify-center border" style={i < n ? { background: VERT, borderColor: VERT, color: '#000' } : { borderColor: '#ffffff40' }}>
            {i < n ? <Check size={14} /> : i + 1}
          </span>
          <span className={i < n ? 'font-black' : i === n ? 'text-white' : 'text-white/50'}>{dans(p.nom)}</span>
        </div>
      ))}
      <p className="text-[11px] text-white/55">{n >= asp.paliers.length ? dans(['Rêve accompli.', 'Dream achieved.']) : dans(['Chaque palier : moral +15.', 'Each step: morale +15.'])}</p>
    </Carte>
  );
}

/** L'HUMEUR (regles.ts, humeurDe) : un mot et ce qu'elle fait a la seance. */
export function PuceHumeur({ a, court = false }: { a: Athlete; court?: boolean }) {
  const h = HUMEURS[humeurDe(a)];
  return (
    <div className={`flex items-center gap-2 ${court ? 'mt-1 text-[10px]' : 'text-xs'}`}>
      <span className="shrink-0 rounded-full px-2 py-0.5 font-black" style={{ background: `${h.couleur}26`, color: lisible(h.couleur) }}>
        <Smile size={court ? 10 : 12} className="inline -mt-0.5 mr-1" />{dans(h.nom)}{causeHumeur(a) && <span className="font-bold opacity-80"> · {dans(causeHumeur(a)!)}</span>}
      </span>
      {!court && <span className="text-white/60 leading-snug">{dans(h.dit)}</span>}
    </div>
  );
}

/** LE NIVEAU (vie.ts) : l'XP lue dans les seances, courses, jours et paliers ; ce que le prochain niveau ouvre. */
function CarteNiveau({ a }: { a: Athlete }) {
  const xp = xpDe(a), i = niveauXpDe(xp), v = NIVEAUX_XP[i], suivant = NIVEAUX_XP[i + 1];
  const d = suivant ? deblocage(i + 1) : null;
  return (
    <Carte titre={`${dans(['NIVEAU', 'LEVEL'])} · ${dans(v.nom).toUpperCase()}`} icone={Trophy}>
      <div className="flex items-baseline justify-between text-xs">
        <span className="font-black tabular-nums text-base">{xp} XP</span>
        <span className="text-white/60 tabular-nums">{dans(['Cette semaine', 'This week'])} : +{xpDeLaSemaine(a)} XP</span>
      </div>
      {suivant ? (
        <>
          <Jauge v={((xp - v.xp) / (suivant.xp - v.xp)) * 100} couleur={VERT} />
          <p className="text-[11px] text-white/55">
            {dans([`${dans(suivant.nom)} à ${suivant.xp} XP (encore ${suivant.xp - xp})`, `${dans(suivant.nom)} at ${suivant.xp} XP (${suivant.xp - xp} to go)`])}{d && ` · ${dans(d)}`}
          </p>
        </>
      ) : <p className="text-[11px] text-white/55">{dans(['Le plus haut niveau.', 'The highest level.'])}</p>}
      <p className="text-[10px] text-white/40">{dans(['Séance +10 · course +20 (podium +15, victoire +30) · jour de série +5 · palier du rêve +50', 'Session +10 · race +20 (podium +15, win +30) · streak day +5 · dream step +50'])}</p>
    </Carte>
  );
}

/** LA FILIERE DU CLUB (vie.ts) : l'echelon, et ce qu'il manque pour le suivant. */
function CarteFiliereClub({ a }: { a: Athlete }) {
  const i = echelonClub(a), suivant = ECHELONS_CLUB[i + 1];
  return (
    <Carte titre={`${dans(['TA PLACE AU CLUB', 'YOUR CLUB ROLE'])} · ${i + 1}/${ECHELONS_CLUB.length}`} icone={Flag}>
      <p className="text-sm font-black">{dans(ECHELONS_CLUB[i].nom)}</p>
      {suivant ? (
        <>
          <p className="text-[11px] text-white/60">{dans(['Prochain échelon', 'Next step'])} : <b>{dans(suivant.nom)}</b>{suivant.argent ? ` · ${dans([`prime ${suivant.argent} BC`, `${suivant.argent} BC bonus`])}` : ''}</p>
          {conditionsClub(a, i + 1).map(c => (
            <div key={c.t[0]} className="flex flex-col gap-0.5">
              <span className="flex justify-between text-[10px] text-white/60"><span>{dans(c.t)}</span><span className="tabular-nums">{c.v} / {c.max}</span></span>
              <Jauge v={c.v >= c.max ? 1 : Math.max(0, c.v)} max={c.v >= c.max ? 1 : c.max} couleur={c.v >= c.max ? VERT : '#FFD166'} />
            </div>
          ))}
          <p className="text-[10px] text-white/40">{dans(['Chaque séance avec le groupe : +1 de lien. Traîner avec le groupe : +3, une fois par jour.', 'Each session with the squad: +1 bond. Hanging out with the squad: +3, once a day.'])}</p>
        </>
      ) : <p className="text-[11px] text-white/55">{dans(['Tu portes le brassard. Le plus haut échelon du club.', 'You wear the armband. The club’s highest role.'])}</p>}
    </Carte>
  );
}

/** LE METIER D'UN ADULTE (regles.ts, METIERS) : le poste, la paie du jour, la competence. */
function CarteMetier({ a }: { a: Athlete }) {
  const i = metierDe(a), m = METIERS[i], suivant = METIERS[i + 1], jours = a.metier ?? 0;
  return (
    <Carte titre={`${dans(['TON MÉTIER', 'YOUR JOB'])} · ${i + 1}/${METIERS.length}`} icone={Briefcase}>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-sm font-black">{dans(m.nom)}</span>
        <span className="tabular-nums text-white/70">{dans([`${m.salaire} BC / jour`, `${m.salaire} BC / day`])}</span>
      </div>
      <p className="text-[11px] text-white/60">{dans([`Compétence : ${jours} jour${jours > 1 ? 's' : ''} de métier`, `Skill: ${jours} day${jours > 1 ? 's' : ''} on the job`])}</p>
      {suivant ? (
        <>
          <Jauge v={jours - m.jours} max={suivant.jours - m.jours} couleur="#FFD166" />
          <p className="text-[11px] text-white/55">{dans([`${suivant.nom[0]} à ${suivant.jours} jours (encore ${suivant.jours - jours}) · ${suivant.salaire} BC / jour`, `${suivant.nom[1]} at ${suivant.jours} days (${suivant.jours - jours} to go) · ${suivant.salaire} BC / day`])}</p>
        </>
      ) : <p className="text-[11px] text-white/55">{dans(['Le plus haut poste.', 'The top position.'])}</p>}
    </Carte>
  );
}

/** LA SERIE (vie.ts) : les jours d'affilee, les gels, le prochain cadeau. */
function CarteSerie({ a }: { a: Athlete }) {
  const s = a.serie;
  if (!s) return null;
  const k = prochainCadeau(s.n);
  return (
    <Carte titre={dans(['TA SÉRIE', 'YOUR STREAK'])} icone={Flame}>
      <div className="flex items-baseline gap-3">
        <span className="font-black font-display text-3xl tabular-nums" style={{ color: '#FF9F43' }}>{s.n}</span>
        <span className="text-xs text-white/70">{dans([s.n > 1 ? 'jours d’affilée' : 'jour', s.n > 1 ? 'days in a row' : 'day'])}</span>
        <span className="ml-auto flex items-center gap-1 text-xs text-sky-200" title={dans(['Un gel couvre un jour manqué', 'A freeze covers a missed day'])}>
          {Array.from({ length: GELS_MAX }, (_, i) => <Snowflake key={i} size={14} className={i < s.gels ? '' : 'opacity-25'} />)}
        </span>
      </div>
      {s.gain && <p className="text-xs font-black" style={{ color: VERT_T }}>{dans(s.gain)}</p>}
      <p className="text-[11px] text-white/55">
        {k ? dans([`Prochain cadeau à ${k} jours (encore ${k - s.n}).`, `Next gift at ${k} days (${k - s.n} to go).`]) : dans(['Tous les cadeaux sont à toi.', 'Every gift is yours.'])}
        {' '}{dans(['Un gel tous les 7 jours, il couvre un jour manqué.', 'A freeze every 7 days covers a missed day.'])}
        {s.record > s.n && dans([` Record : ${s.record}.`, ` Best: ${s.record}.`])}
      </p>
    </Carte>
  );
}

/** LA FIN DE CARRIERE (vie.ts) : a partir de 30 ans, raccrocher quand on veut ; a 40, le corps decide. */
function CarteFin({ a, changer }: { a: Athlete; changer: (f: () => void) => void }) {
  const [sur, setSur] = useState(false);
  if (!peutRaccrocher(a)) return null;
  return (
    <Carte titre={dans(['FIN DE CARRIÈRE', 'RETIREMENT'])} icone={Flag}>
      <p className="text-[11px] text-white/65 leading-snug">{dans([`Après 30 ans, le corps perd un peu chaque année. Tu peux raccrocher quand tu veux ; à ${AGE_FIN} ans, la carrière s’arrête.`,
        `After 30, the body loses a little every year. You can retire whenever you like; at ${AGE_FIN}, your career ends.`])}</p>
      {!sur ? <Bouton onClick={() => setSur(true)}>{dans(['Prendre ma retraite', 'Retire'])}</Bouton> : (
        <div className="flex gap-2">
          <Bouton plein className="flex-1" onClick={() => changer(() => raccrocher(a))}>{dans(['Oui, je raccroche', 'Yes, I retire'])}</Bouton>
          <Bouton onClick={() => setSur(false)}>{mot('non')}</Bouton>
        </div>
      )}
    </Carte>
  );
}

/** Le bilan d'une carriere en quelques lignes : titres, Jeux, records, reve. */
function LignesDuBilan({ t }: { t: Trophee }) {
  const titres = Object.entries(t.titres).map(([n, k]) => [+n, k] as [number, number]).sort((x, y) => y[0] - x[0]);
  const asp = aspiration(t.aspiration);
  const recs = Object.entries(t.records || {}) as [Course, number][];
  return (
    <>
      <p className="text-xs text-white/70">{dans([`${t.debut} → ${t.fin} ans · ${t.semaines} semaines · plus haut : ${mot(COMPETITIONS[t.sommet].cle)}`, `Age ${t.debut} → ${t.fin} · ${t.semaines} weeks · highest: ${mot(COMPETITIONS[t.sommet].cle)}`])}</p>
      {titres.length > 0 && <p className="text-xs">{titres.map(([n, k]) => `${k}× ${mot(COMPETITIONS[n].cle)}`).join(' · ')}</p>}
      {t.jeux > 0 && <p className="text-xs">{dans([`Grands Jeux : ${t.jeux} (${t.podiumsJeux} podium${t.podiumsJeux > 1 ? 's' : ''})`, `Games: ${t.jeux} (${t.podiumsJeux} podium${t.podiumsJeux === 1 ? '' : 's'})`])}</p>}
      {recs.length > 0 && <p className="text-xs text-white/70 tabular-nums">{recs.map(([e, c]) => `${libelleEpreuve(e)} ${c.toFixed(2)}`).join(' · ')}</p>}
      {asp && <p className="text-xs text-white/70">{dans(asp.nom)} : {t.paliers}/{asp.paliers.length}</p>}
    </>
  );
}

/** La ceremonie de fin : le bilan, puis la vitrine et une nouvelle carriere. */
function Ceremonie({ a, onFermer, onNouvelle }: { a: Athlete; onFermer: () => void; onNouvelle: () => void }) {
  const t = bilan(a);
  return (
    <Voile>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black tracking-[0.22em] text-white/60">{dans(['FIN DE CARRIÈRE', 'CAREER OVER'])}</p>
          <h2 className="font-black font-display text-3xl tracking-wide truncate" style={{ color: VERT_T }}>{a.nom}</h2>
        </div>
        <button onClick={onFermer} aria-label={mot('fermer')} className="p-3 -m-1 text-white/70 hover:text-white"><X size={20} /></button>
      </div>
      <div className="relative h-72 rounded-3xl overflow-hidden isolate">
        <DecorStade />
        <AthleteEnScene look={lookDe(apparenceDe(a), false, tenue(gardeDe(a).porte.competition))} pose={POSES.pret} plan={{ vise: [0, 1.05, 0], dist: 5.6, angle: -0.2, plongee: -0.05, champ: 22 }}
          secours={<div className="relative"><Apercu ap={apparenceDe(a)} haut={270} /></div>} />
      </div>
      <Carte titre={dans(['TA CARRIÈRE', 'YOUR CAREER'])} icone={Trophy}><LignesDuBilan t={t} /></Carte>
      <p className="text-xs text-white/65 text-center">{dans(['Elle rejoint ta vitrine. La suivante repart de zéro.', 'It goes into your trophy cabinet. The next one starts from scratch.'])}</p>
      <Bouton plein className="py-4 text-base" onClick={onNouvelle}>{dans(['UNE NOUVELLE CARRIÈRE', 'A NEW CAREER'])}</Bouton>
    </Voile>
  );
}

/** LA VITRINE : les carrieres finies (vie.ts), les plus recentes d'abord. */
function Vitrine({ v }: { v: Trophee[] }) {
  return (
    <Carte titre={dans(['TA VITRINE', 'YOUR TROPHY CABINET'])} icone={Trophy}>
      {v.slice(0, 5).map(t => (
        <div key={t.nee} className="rounded-xl bg-white/5 p-2 flex flex-col gap-0.5">
          <span className="font-black text-sm">{t.nom}</span>
          <LignesDuBilan t={t} />
        </div>
      ))}
    </Carte>
  );
}

function Carte({ titre, icone: Icone, children }:
  { titre?: string; icone?: typeof Flag; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-[var(--carte,rgba(255,255,255,0.04))] border border-white/10 p-3 flex flex-col gap-2">
      {titre && (
        <h3 className="flex items-center gap-2 text-[10px] font-black tracking-[0.22em] text-white/60">
          {Icone && <Icone size={13} />} {titre}
        </h3>
      )}
      {children}
    </section>
  );
}

function Jauge({ v, couleur, max = 100 }: { v: number; couleur: string; max?: number }) {
  return (
    <span className="block h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
      <span className="block h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (100 * v) / max))}%`, background: couleur }} />
    </span>
  );
}

/** Les couleurs des seances du style clair (STYLE-CARRIERE.md). */
const COULEUR_CLAIRE: Record<Stat, string> = { vitesse: '#FF5147', force: '#FF9416', technique: '#1E90FF', endurance: '#1FBF6B' };
const COULEUR: Record<Stat, string> = { vitesse: '#FF5A5F', force: '#F5A623', technique: '#4AA8FF', endurance: VERT };

function Barres({ a, compact = false }: { a: Athlete; compact?: boolean }) {
  const m = bonusMateriel(a);
  return (
    <div className={`grid ${compact ? 'grid-cols-2 gap-x-3 gap-y-1' : 'grid-cols-1 gap-2'}`}>
      {STATS.map(s => (
        <div key={s} className="flex flex-col gap-0.5">
          <span className="flex justify-between text-[10px] font-bold tracking-wider text-white/70">
            <span>{mot(s).toUpperCase()}</span>
            <span className="tabular-nums">
              {Math.floor(a.stats[s])}{m[s] ? <span className="text-white/45"> +{m[s]}</span> : null}
              {!compact && <span className="text-white/35"> / {Math.max(a.stats[s],plafondEffectif(a))}</span>}
            </span>
          </span>
          <Jauge v={a.stats[s]} couleur={COULEUR[s]} />
        </div>
      ))}
    </div>
  );
}

function Bouton({ onClick, disabled, children, plein = false, className = '' }:
  { onClick?: () => void; disabled?: boolean; children: React.ReactNode; plein?: boolean; className?: string }) {
  return (
    <button onClick={onClick} disabled={disabled}
            className={`rounded-xl px-3 py-2 text-xs font-black tracking-widest transition-[filter,opacity]
                        disabled:opacity-35 disabled:cursor-not-allowed hover:enabled:brightness-125 ${plein ? 'text-black' : 'text-white border border-white/20 bg-[var(--carte,rgba(255,255,255,0.05))]'} ${className}`}
            style={plein ? { background: 'linear-gradient(180deg,#5FF0A0,#25CE73)', color: '#06301A', boxShadow: 'inset 0 1.5px 0 #ffffff90, inset 0 -3px 0 #12995080' } : undefined}>
      {children}
    </button>
  );
}

/* ===========================================================================
   L'APPARENCE : LE CORPS QU'ON SE CHOISIT
   =========================================================================== */

const rgb = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
const PEAUX_RGB: Record<string, number[]> = {
  ebene: [74, 46, 32], cacao: [96, 60, 40], acajou: [108, 66, 42], noisette: [120, 76, 50], bronze: [142, 92, 58],
  ambre: [176, 122, 78], miel: [198, 150, 104], olive: [206, 166, 118], sable: [224, 186, 142], clair: [238, 204, 166], porcelaine: [246, 220, 190],
};

/** Le personnage qui tourne lentement sur lui-meme, en tenue de ville. */
function Apercu({ ap, haut = 260 }: { ap: Apparence; haut?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    cv.width = Math.round(haut * 0.8 * dpr); cv.height = Math.round(haut * dpr);
    const c = cv.getContext('2d')!, A = SprinterApp as any;
    // EN TENUE DE COMPETITION (16/11, l'auteur : « la taille et les couleurs [ne fonctionnent pas] ») : en tenue de
    // ville, le t-shirt blanc et le jean de la garde-robe recouvraient « tes couleurs », qui ne se portent qu'au
    // maillot. Le corps premium (corps-gens.ts) est en debardeur et short : c'est la tenue qu'il montre de toute facon.
    const look = lookDe(ap, false, tenue(GARDE_ROBE_DE_DEPART.porte.competition));
    look.maillage = cheminDe(look); chargerMaillage(look.maillage);
    const corps = { look, stride: 0, v: 0, maxSpeed: 12, fallAnim: 0, celebrate: 0, drivePitch: 0, marche: 0, marcheT: 0, posture: POSTURES.debout() } as any;
    let id = 0;
    const tic = (t: number) => {
      c.clearRect(0, 0, cv.width, cv.height);
      // A SA TAILLE : la toile est faite pour 2,00 m, la plus grande ; un athlete de 1,55 m y tient plus bas.
      const k = cv.height * 0.47 * Math.min(1, (ap.taille || 1.72) / 2), cap = -Math.PI / 2 + Math.sin(t / 1400) * 1.2;
      const caps = A.personCapsules(corps, cap, 0, false, false, A.niveauDetail(k));
      if (!(pret(look.maillage) && dessiner(c, look.maillage, corps.squelette || null, A.repereDuCoureur(corps, cap, 0, false, false), cv.width / 2, cv.height * 0.96, k, look)))
        A.drawFacetFigure(c, caps, cv.width / 2, cv.height * 0.96, k);
      id = requestAnimationFrame(tic);
    };
    id = requestAnimationFrame(tic);
    return () => cancelAnimationFrame(id);
  }, [ap, haut]);
  return <canvas ref={ref} style={{ height: haut, width: haut * 0.8 }} className="mx-auto block" />;
}

function ChoixApparence({ ap, onChange, apercu = true }: { ap: Apparence; onChange: (a: Apparence) => void; apercu?: boolean }) {
  const pastille = (actif: boolean) => `w-8 h-8 rounded-full border-2 ${actif ? 'border-white scale-110' : 'border-white/20'} transition-transform`;
  const ligne = 'flex flex-wrap gap-2 items-center';
  return (
    <div className="flex flex-col gap-3">
      {apercu && <div className="rounded-2xl bg-gradient-to-b from-[#BFE0F5] to-[#8DBF77]"><Apercu ap={ap} /></div>}
      <div className={ligne}>
        {CORPS.map(c => <button key={c} aria-pressed={ap.corps === c} onClick={() => onChange({ ...ap, corps: c })} className={`cc-option !text-center font-black flex-1 ${ap.corps === c ? 'la' : ''}`}>
          {c === 'f' ? dans(['Fille', 'Girl']) : dans(['Garçon', 'Boy'])}</button>)}
      </div>
      <span className="text-[10px] font-black tracking-[0.22em] text-white/60">{dans(['PEAU', 'SKIN'])}</span>
      <div className={ligne}>
        {/* une pastille par corps premium ; origine, coiffure et cheveux ne s'y voient pas (corps-gens.ts, peauxDesCorps) */}
        {peauxDesCorps(PEAUX, p => PEAUX_RGB[p]).map(p => <button key={p} aria-label={p} onClick={() => onChange({ ...ap, peau: p })} className={pastille(memeCorps(PEAUX_RGB[ap.peau] || PEAUX_RGB.miel, PEAUX_RGB[p]))} style={{ background: rgb(PEAUX_RGB[p]) }} />)}
      </div>
      <span className="text-[10px] font-black tracking-[0.22em] text-white/60">{dans(['TAILLE', 'HEIGHT'])} · {ap.taille.toFixed(2)} m</span>
      <input type="range" min={1.55} max={2} step={0.01} value={ap.taille} onChange={e => onChange({ ...ap, taille: +e.target.value })} className="w-full accent-[#1E90FF]" />
      <span className="text-[10px] font-black tracking-[0.22em] text-white/60">{dans(['TES COULEURS', 'YOUR COLOURS'])}</span>
      <div className={ligne}>
        {COULEURS.map((c, i) => <button key={i} aria-label={`couleur ${i + 1}`} onClick={() => onChange({ ...ap, couleur: i })} className={pastille(ap.couleur === i)} style={{ background: rgb(c) }} />)}
      </div>
    </div>
  );
}

/* ===========================================================================
   LA CREATION
   =========================================================================== */

/**
 * UN SEUL ECRAN, DEJA REMPLI (24/12, l'auteur : « Vazy fait ») : l'athlete en scene, six lignes qui disent les choix en
 * cours, et un bouton qui marche tout de suite. Toucher une ligne l'ouvre a la place du panneau, le visage reste visible.
 */
type LigneCreation = 'corps' | 'famille' | 'voie' | 'age' | 'departement' | 'reve' | 'vitrine';
function Creation({ onFini, onFermer }: { onFini: (a: Athlete) => void; onFermer: () => void }) {
  const [ap, setAp] = useState<Apparence>(APPARENCE);
  const [origine, setOrigine] = useState<Origine>('modeste');
  const [voie, setVoie] = useState<Voie>('polyvalent');
  const [spe, setSpe] = useState<Epreuve>('100');
  const [age, setAge] = useState(14);
  const [dep, setDep] = useState(DEPARTEMENT_DEFAUT);
  const [asp, setAsp] = useState<AspirationId>('sommet');
  const [ouvert, setOuvert] = useState<LigneCreation | null>(null);
  const { large, h } = useEcran();
  const anciennes = vitrine();
  const vie = age <= 14 ? dans(['Collège · chez tes parents · compétition scolaire', 'Secondary school · living with parents · school meet'])
    : age <= 17 ? dans(['Lycée · chez tes parents', 'High school · living with parents'])
    : dans(['Vie active · ton appart, un loyer, un travail · départementaux d’entrée', 'Working life · your own flat, rent, a job · straight to county level']);
  const nomDep = DEPARTEMENTS.find(([c]) => c === dep)?.[1] ?? dep;
  const reve = ASPIRATIONS.find(x => x.id === asp)!;
  const lignes: [LigneCreation, typeof Flag, string, string, string][] = [
    ['corps', Shirt, '#1E90FF', dans(['Ton athlète', 'Your athlete']), `${ap.corps === 'f' ? dans(['Fille', 'Girl']) : dans(['Garçon', 'Boy'])} · ${ap.taille.toFixed(2)} m`],
    ['age', Cake, '#FF5147', dans(['Ton âge', 'Your age']), dans([`${age} ans`, `${age}`])],
    ['famille', Users, '#1FBF6B', dans(['Ta famille', 'Your family']), origine === 'aisee' ? dans(['Aisée', 'Well-off']) : dans(['Modeste', 'Low-income'])],
    ['departement', MapPin, '#0EA5C6', dans(['Département', 'County']), nomDep],
    ['voie', Zap, '#FF9416', dans(['Ta voie', 'Your path']), voie === 'specialiste' ? dans([`Le ${spe} m`, `The ${spe} m`]) : mot('polyvalent')],
    ['reve', Star, '#8B5CF6', dans(['Ton rêve', 'Your dream']), dans(reve.nom)],
  ];
  const look = lookDe(ap, false, tenue(GARDE_ROBE_DE_DEPART.porte.competition));
  const titre = ouvert === 'vitrine' ? dans(['Tes carrières', 'Your careers']) : lignes.find(l => l[0] === ouvert)?.[3] ?? '';

  return createPortal(
    <div className="fixed inset-0 z-[70]">
      <div className="cc-ecran">
        <DecorStade />
        <AthleteEnScene look={look} pose={POSES.pret} x={large ? -0.24 : 0} y={large ? 0 : h < 700 ? -0.15 : -0.12}
          plan={{ vise: [0, 1, 0], dist: large ? 5.6 : h < 700 ? 8 : 7, angle: -0.2, plongee: -0.05, champ: 25 }}
          secours={<div className={`absolute ${large ? 'left-0 w-[44%] top-[14vh]' : 'inset-x-0 top-[11vh]'}`}><Apercu ap={ap} haut={Math.round(h * (large ? 0.7 : 0.42))} /></div>} />
        <h2 className="cc-titre cc-tombe absolute z-[2] left-[max(16px,env(safe-area-inset-left))] top-[max(16px,env(safe-area-inset-top))] text-[clamp(24px,7.6vw,34px)] landscape:text-[28px]">
          {dans(['QUI', 'WHO'])}<br />{dans(['SERAS-TU ?', 'WILL YOU BE?'])}
        </h2>
        <div className={`absolute z-[4] top-[max(12px,env(safe-area-inset-top))] flex gap-2 ${large ? 'left-[calc(44vw-7rem)]' : 'right-[max(12px,env(safe-area-inset-right))]'}`}>
          {anciennes.length > 0 && <button onClick={() => setOuvert('vitrine')} aria-label={dans(['Tes carrières', 'Your careers'])} className="cc-rond"><Trophy size={20} color="#C98A00" strokeWidth={2.6} /></button>}
          <button onClick={onFermer} aria-label={mot('fermer')} className="cc-rond"><X size={21} strokeWidth={3} /></button>
        </div>
        {!ouvert && (
          <div className="cc-panneau cc-cote cc-vient z-[2]">
            <div className="cc-grille">
              {lignes.map(([id, I, c, nom, valeur], i) => (
                <button key={id} onClick={() => setOuvert(id)} className="cc-carte cc-choix cc-vient" style={{ ['--c' as any]: c, ['--i' as any]: i }}>
                  <span className="cc-pastille"><I size={20} strokeWidth={2.5} /></span>
                  <span><span className="cc-etiquette">{nom}</span><b>{valeur}</b></span>
                  <ChevronRight size={17} strokeWidth={3} />
                </button>
              ))}
            </div>
            <button className="cc-go centre mt-3" onClick={() => onFini({ ...nouvelAthlete(getSavedName() || 'TOI', origine, voie, voie === 'specialiste' ? spe : null, ap, age), departement: dep, aspiration: asp, paliers: 0 })}>
              {mot('lancer')}
            </button>
          </div>
        )}
        {ouvert && (
          <div className="cc-panneau cc-cote carriere-clair cc-vient z-[3] flex flex-col max-h-[60%] landscape:max-h-none" role="dialog" aria-label={titre}>
            <Retour titre={titre} onClick={() => setOuvert(null)} />
            <div className="overflow-y-auto min-h-0 flex flex-col gap-2 pb-2">
              {ouvert === 'corps' && <ChoixApparence ap={ap} onChange={setAp} apercu={false} />}
              {ouvert === 'age' && <>
                <div className="flex items-baseline justify-between">
                  <span className="font-black text-3xl tabular-nums">{dans([`${age} ans`, `${age} years old`])}</span>
                  <span className="text-sm font-black">{dans(categorie(age))}</span>
                </div>
                <input type="range" min={12} max={35} step={1} value={age} onChange={e => setAge(+e.target.value)} className="w-full h-10 accent-[#1E90FF]" aria-label={dans(['Âge', 'Age'])} />
                <p className="text-sm font-medium">{vie}</p>
              </>}
              {ouvert === 'departement' && <>
                <select value={dep} onChange={e => setDep(e.target.value)} aria-label={dans(['Département', 'County'])}
                        className="w-full rounded-2xl bg-[#FFFDF4] border-2 border-[#1E90FF] px-3 py-3 text-base font-bold">
                  {DEPARTEMENTS.map(([c, n]) => <option key={c} value={c}>{c} · {n}</option>)}
                </select>
                <p className="text-sm font-medium">{dans([`Tes départementaux dans le ${dep}, puis tes régionaux en ${REGIONS[regionDe(dep)!]}.`,
                  `Your county meets in ${dep}, then your regionals in ${REGIONS[regionDe(dep)!]}.`])}</p>
              </>}
              {ouvert === 'famille' && (['modeste', 'aisee'] as Origine[]).map(o => (
                <button key={o} onClick={() => setOrigine(o)} aria-pressed={origine === o} className={`cc-option ${origine === o ? 'la' : ''}`}>
                  <span className="block font-black text-base">{mot(o)}</span><span className="block text-[13px] leading-snug">{mot(`${o}_d`)}</span>
                </button>
              ))}
              {ouvert === 'voie' && <>
                {(['polyvalent', 'specialiste'] as Voie[]).map(v => (
                  <button key={v} onClick={() => setVoie(v)} aria-pressed={voie === v} className={`cc-option ${voie === v ? 'la' : ''}`}>
                    <span className="block font-black text-base">{mot(v)}</span><span className="block text-[13px] leading-snug">{mot(`${v}_d`)}</span>
                  </button>
                ))}
                {voie === 'specialiste' && <div className="flex gap-2">
                  {EPREUVES.map(e => <button key={e} onClick={() => setSpe(e)} aria-pressed={spe === e} className={`cc-option !text-center font-black ${spe === e ? 'la' : ''}`}>{e} m</button>)}
                </div>}
              </>}
              {ouvert === 'reve' && ASPIRATIONS.map(x => (
                <button key={x.id} onClick={() => setAsp(x.id)} aria-pressed={asp === x.id} className={`cc-option ${asp === x.id ? 'la' : ''}`}>
                  <span className="block font-black text-base">{dans(x.nom)}</span>
                  <span className="block text-[13px] leading-snug">{dans(x.phrase)} {x.paliers.map(p => dans(p.nom)).join(' › ')}</span>
                </button>
              ))}
              {ouvert === 'vitrine' && <Vitrine v={anciennes} />}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ===========================================================================
   LA VILLE : LA VIE DE LA SEMAINE, LIEU PAR LIEU
   ===========================================================================
   L'athlete se promene dans Val-de-Reuil (game/athlete/ville.ts). Arriver a
   une porte ouvre le lieu : on y fait ce qu'on y fait dans la vraie vie. Les
   seances se font la ou l'exercice se fait (lieuDeLExercice) ; la competition
   part du stade ou de la gare ; on dort a la maison, ce qui fait tourner la semaine. */

const NOMS_LIEUX: Record<Exclude<Lieu,Sortie>, [string, string]> = {
  maison: ['Maison', 'Home'], college: ['Collège', 'School'], lycee: ['Lycée', 'High school'],
  stade: ['Stade', 'Stadium'], club_quartier: ['Les Foulées du Quartier', 'Les Foulées du Quartier'],
  club_horizon: ['Horizon Athlétisme', 'Horizon Athletics'], kine: ['Espace santé', 'Health centre'],
  boutique: ['Magasin de sport', 'Sports shop'], marche: ['Marché', 'Market'], livraison: ['Pizzeria', 'Pizzeria'],
  babysitting: ['Les voisins', 'Neighbours'], gare: ['Gare de Val-de-Reuil', 'Val-de-Reuil station'], cote: ['Forêt de Bord', 'Bord Forest'],
  parc: ['Parc', 'Park'], piscine: ['Piscine', 'Pool'], mairie: ['Mairie', 'Town hall'],
  travail: ['Ton travail', 'Your job'], parents: ['Chez tes parents', 'Your parents’ home'],
};
/** Le nom d'un lieu ; pour un adulte, la maison est son appartement. */
/** Le nom de chaque meuble de la piece (interieur.ts). */
const NOMS_MEUBLES: Record<Meuble, [string, string]> = {
  lit: ['Le lit', 'Bed'], bureau: ['Le bureau', 'Desk'], canape: ['Le canapé', 'Sofa'], table: ['La table', 'Table'],
  douche: ['La douche', 'Shower'], miroir: ['Le miroir', 'Mirror'], porte: ['La porte', 'Door'], tableau: ['Le tableau', 'Board'],
  pupitres: ['Ta place en classe', 'Your desk'], casiers: ['Les casiers', 'Lockers'], muscu: ['La muscu', 'Weights'],
  massage: ['La table de soins', 'Treatment table'], rayons: ['Les rayons', 'Shelves'], caisse: ['La caisse', 'Till'],
  guichet: ['Le guichet', 'Counter'], comptoir: ['Le comptoir', 'Counter'], bassin: ['Le bassin', 'Pool'],
};
const nomLieu = (l: Lieu, a?: Athlete) => (l === 'maison' && a && etape(a) === 'adulte' ? dans(['Ton appart', 'Your flat'])
  : l === 'club_quartier' && CLUB_PARTENAIRE ? CLUB_PARTENAIRE.court : sortie(l)?.nom ?? dans(NOMS_LIEUX[l as Exclude<Lieu,Sortie>]));
const PRIX_VELO = 120;
const NOMS_JOURS: [string, string][] = [['Lundi', 'Monday'], ['Mardi', 'Tuesday'], ['Mercredi', 'Wednesday'], ['Jeudi', 'Thursday'], ['Vendredi', 'Friday'], ['Samedi', 'Saturday'], ['Dimanche', 'Sunday']];
const nomDuJour = (j: number) => dans(NOMS_JOURS[j]);
const horloge = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const NOMS_BESOINS: Record<Besoin, [string, string]> = {
  energie: ['Énergie', 'Energy'], faim: ['Faim', 'Hunger'], hygiene: ['Hygiène', 'Hygiene'], social: ['Social', 'Social'], plaisir: ['Plaisir', 'Fun'],
};
const ICONES_BESOINS: Record<Besoin, typeof Zap> = { energie: Zap, faim: Utensils, hygiene: ShowerHead, social: MessageCircle, plaisir: Smile };
const NOMS_ACTIONS: Record<string, [string, string]> = {
  kine: ['Kiné','Physio'], medecin: ['Médecin du sport','Sports doctor'], radio:['Radiographie','X-ray'], irm:['IRM','MRI'], osteo:['Ostéopathe','Osteopath'],
  natation: ['Natation','Swimming'], footing:['Footing de récupération','Recovery jog'],
  dormir: ['Dormir jusqu’au matin', 'Sleep till morning'], sieste: ['Faire une sieste', 'Take a nap'], manger: ['Manger en famille', 'Eat with the family'],
  douche: ['Prendre une douche', 'Have a shower'], devoirs: ['Faire ses devoirs', 'Do homework'], console: ['Jouer à la console', 'Play video games'],
  telephone: ['Appeler un ami', 'Call a friend'], cours: ['Aller en cours', 'Go to class'], cours_lycee: ['Aller en cours', 'Go to class'],
  echauffement: ['S’échauffer : gammes, accélérations', 'Warm up: drills, strides'], travail: ['Aller travailler', 'Go to work'], manger_parents: ['Manger avec tes parents', 'Eat with your parents'], pizza: ['Manger une pizza', 'Eat a pizza'],
  fruits: ['Acheter des fruits', 'Buy fruit'], discuter_parc: ['Discuter sur un banc', 'Chat on a bench'], discuter_club: ['Discuter avec le groupe', 'Chat with the squad'],
  couloirs: ['Les couloirs : foulées libres', 'The lanes: easy strides'], sautoir: ['Le sautoir : quelques sauts dans le sable', 'The pit: a few jumps in the sand'],
  tribune: ['La tribune : regarder les autres', 'The stand: watch the others'], muscu: ['La salle de muscu : gainage', 'The weights room: core work'],
};
function titreActivite(id:string, a:Athlete){
  if(id==='manger' && etape(a)==='adulte') return dans(['Prendre un repas','Have a meal']);
  if(id.startsWith('boulot:')) return mot(id.slice(7));
  return dans(NOMS_ACTIONS[id] ?? sortie(id.slice(7))?.action ?? [id,id]);
}
const RAISONS: Record<string, [string, string]> = {
  heure: ['Pas à cette heure', 'Not at this time'], argent: ['Pas assez d’argent', 'Not enough money'], fait: ['Déjà fait', 'Already done'],
  'week-end': ['Pas le week-end', 'Not at weekends'], etape: ['Pas à ton âge', 'Not at your age'], pas_ce_jour: ['Pas aujourd’hui', 'Not today'], pas_l_heure: ['Après les cours : 16 h 30 – 21 h (samedi 9 h – 19 h)', 'After school: 4:30–9 pm (Saturday 9 am–7 pm)'],
};
const effetsTexte = (e: Partial<Record<Besoin, number>>) =>
  Object.entries(e).filter(([, v]) => v).map(([k, v]) => `${dans(NOMS_BESOINS[k as Besoin])} ${v! > 0 ? '+' : ''}${v}`).join(' · ');

function noterEpuise(a: Athlete) {
  a.moral = Math.max(0, a.moral - 6);
  a.journal.unshift({ s: a.semaine, fr: 'Épuisé : tu t’es endormi en rentrant.', en: 'Exhausted: you fell asleep on the way home.' });
}

/** Les actions de la journee qu'on peut faire dans ce lieu. */
function Actions({ a, lieu, ev, changer, ids, titre }: { a: Athlete; lieu: string; ev: boolean; changer: (f: () => void) => void; ids?: string[]; titre?: [string, string] }) {
  // ce qui ne concerne pas l'age (le college a 25 ans) n'apparait pas ; `ids` : celles d'un meuble (interieur.ts)
  // les coins (lieux.ts) ont leur carte a eux : hors d'un meuble, « FAIRE » ne les reprend pas
  const liste = ACTIONS.filter(x => (ids ? ids.includes(x.id) : x.lieu === lieu && !x.coin) && actionPossible(a, x.id) !== 'etape');
  if (!liste.length) return null;
  // l'action que le guide conseille : en tete, cerclee d'or (24/11, « on ne sait pas quoi faire »)
  const vise = conseil(a, false).action;
  liste.sort((x, y) => (y.id === vise ? 1 : 0) - (x.id === vise ? 1 : 0));
  const premiere = liste.find(x => !actionPossible(a, x.id) && x.id === vise && !(a.faitAujourdhui || []).includes(x.id));
  return (
    <Carte titre={dans(titre || ['FAIRE', 'DO'])}>
      {liste.map(x => {
        const r = actionPossible(a, x.id);
        // fait aujourd'hui : la ligne se grise et se coche, on peut encore la refaire si elle se repete
        const deja = r === 'fait' || (!r && (a.faitAujourdhui || []).includes(x.id));
        const duree = x.duree === 'nuit' ? dans(['la nuit', 'overnight']) : x.duree === 'cours' ? (x.id === 'travail' ? dans([`jusqu’à 17 h · +${salaireDe(a)} BC`, `till 5 pm · +${salaireDe(a)} BC`]) : dans(['jusqu’à 16 h 30', 'till 4:30 pm'])) : `${x.duree} min`;
        return (
          <motion.div layout key={x.id} className={`flex items-center gap-2 ${deja ? 'opacity-55' : ''} ${x.id === vise && !deja ? 'rounded-xl -mx-1.5 px-1.5 py-1 ring-2 ring-[#F5C542] bg-[#F5C542]/10' : ''}`} transition={RESSORT.rang}>
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="text-xs font-black flex items-center gap-1">
                <AnimatePresence initial={false}>{deja && (
                  <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={RESSORT.trophee}
                               className="w-4 h-4 rounded-full flex items-center justify-center text-black shrink-0" style={{ background: VERT }}><Check size={11} strokeWidth={3} /></motion.span>
                )}</AnimatePresence>
                {titreActivite(x.id,a)}
              </span>
              <span className="text-[10px] text-white/55">{duree} · {secondesActivite(x.id)} s {dans(['réelles','real time'])}{x.cout ? ` · ${x.cout} BC` : ''}{effetsTexte(x.effets) ? ` · ${effetsTexte(x.effets)}` : ''}</span>
              {r && r !== 'fait' && <span className="text-[10px] text-amber-300/80">{dans(RAISONS[r])}</span>}
              {deja && <span className="text-[10px] font-bold" style={{ color: VERT_T }}>{dans(['Fait aujourd’hui', 'Done today'])}</span>}
            </span>
            {r === 'fait' ? null : <Bouton plein={x === premiere} disabled={!!r || ev} onClick={() => changer(() => { commencerActivite(a, x.id); })}>{deja ? dans(['ENCORE', 'AGAIN']) : dans(['OK', 'GO'])}</Bouton>}
          </motion.div>
        );
      })}
    </Carte>
  );
}
/** La garde-robe de l'athlete (garde-robe.ts), creee au premier besoin. */
const gardeDe = (a: Athlete) => (a.garde ||= { possede: [...GARDE_ROBE_DE_DEPART.possede], porte: { ...GARDE_ROBE_DE_DEPART.porte } });
/** Le moment de la journee pour la tenue, et la tenue portee a ce moment. */
function tenueDuMoment(a: Athlete, competition: boolean): { moment: Moment; t: Tenue | null } {
  const s = seanceDuJourDe(a);
  const sea = s ? { debut: heureSeance(s.j)[0], fin: heureSeance(s.j)[1], faite: s.faite } : null;
  const moment = momentDe(heureDe(a), competition, sea);
  return { moment, t: tenue(gardeDe(a).porte[moment]) };
}
const MOMENTS: [Moment, [string, string]][] = [['ville', ['En ville', 'In town']], ['entrainement', ['Entraînement', 'Training']], ['competition', ['Compétition', 'Racing']], ['nuit', ['La nuit', 'At night']]];
const rgbCss = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
/** Deux pastilles : le haut et le bas d'une tenue. */
const Pastilles = ({ t }: { t: Tenue }) => (
  <span className="flex -space-x-1 shrink-0">
    <span className="w-3.5 h-3.5 rounded-full border border-black/30" style={{ background: rgbCss(t.haut) }} />
    <span className="w-3.5 h-3.5 rounded-full border border-black/30" style={{ background: rgbCss(t.bas) }} />
  </span>
);

/** LA GARDE-ROBE, au miroir : la tenue de chaque moment, parmi celles qu'on possede. */
function GardeRobe({ a, changer }: { a: Athlete; changer: (f: () => void) => void }) {
  const g = gardeDe(a), corps = apparenceDe(a).corps;
  return (
    <Carte titre={dans(['TA GARDE-ROBE', 'YOUR WARDROBE'])}>
      <p className="text-[10px] text-white/55">{dans(['Ton athlète change de tenue tout seul selon le moment.', 'Your athlete changes outfit by themselves depending on the moment.'])}</p>
      {MOMENTS.map(([m, nom]) => (
        <div key={m} className="flex flex-col gap-1">
          <span className="text-[10px] font-black tracking-widest text-white/60">{dans(nom).toUpperCase()}</span>
          <div className="flex flex-wrap gap-1.5">
            {tenuesDu(m, corps).filter(t => g.possede.includes(t.id)).map(t => (
              <motion.button key={t.id} whileTap={{ scale: 0.94 }} layout
                             onClick={() => changer(() => { g.porte[m] = t.id; })}
                             className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${g.porte[m] === t.id ? 'text-black' : 'bg-white/10 text-white/80'}`}
                             style={g.porte[m] === t.id ? { background: VERT } : undefined}>
                <Pastilles t={t} />{dans(t.nom)}
              </motion.button>
            ))}
          </div>
        </div>
      ))}
    </Carte>
  );
}

/**
 * LA MESURE SUR TELEPHONE (?mesure=1 ; l'auteur, 25/10 : « mesure la fluidite sur un vrai
 * telephone, fais le necessaire »). Trente secondes de jeu sans les mains — marcher, courir,
 * passer derriere le joueur — pendant que la ville note le temps de chaque image ; puis une
 * fiche a copier : images par seconde, temps au pire, l'appareil et sa puce graphique.
 */
const MESURE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mesure');
function Mesure({ ville }: { ville: React.MutableRefObject<Ville | null> }) {
  const [etat, setEtat] = useState<'pret' | 'mesure' | 'fini'>('pret');
  const [fiche, setFiche] = useState('');
  const lancer = async () => {
    const v = ville.current; if (!v) return;
    setEtat('mesure');
    const pause = (ms: number) => new Promise(r => setTimeout(r, ms));
    v.ecouter(true);
    v.changerDeVue('dessus');
    for (const [x, y, ms] of [[0.6, 0, 6000], [-0.6, 0.2, 4000], [1, 0, 5000]] as [number, number, number][]) { v.joystick(x, y); await pause(ms); }
    v.changerDeVue('derriere');
    for (const [x, y, ms] of [[0, 0.6, 6000], [0, 1, 6000]] as [number, number, number][]) { v.joystick(x, y); await pause(ms); }
    v.joystick(0, 0); await pause(3000);
    const t = v.temps().filter(x => x > 0 && x < 1000).sort((a, b) => a - b);
    v.ecouter(false); v.changerDeVue('dessus');
    const q = (k: number) => t[Math.min(t.length - 1, Math.floor(t.length * k))] || 0;
    const moy = t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
    const ap = v.appareil();
    const lignes = [
      `SPRINTER · mesure de la ville · ${new Date().toLocaleString('fr-FR')}`,
      `images : ${t.length} en ~30 s · ${(1000 / moy).toFixed(1)} i/s en moyenne`,
      `médiane ${q(0.5).toFixed(1)} ms · 95 % sous ${q(0.95).toFixed(1)} ms · pire ${q(1).toFixed(1)} ms`,
      `images > 33 ms : ${t.filter(x => x > 33.4).length} · > 50 ms : ${t.filter(x => x > 50).length}`,
      `puce : ${ap.gpu}`,
      `écran : ${ap.pixels} px · rapport ${ap.dpr} · ombres ${ap.ombres ? 'oui' : 'coupées'} · corps 3D ${ap.corps3d}`,
      `appareil : ${navigator.userAgent}`,
    ];
    setFiche(lignes.join('\n')); setEtat('fini');
  };
  return (
    <div className="absolute left-1/2 -translate-x-1/2 top-[45%] z-20 w-[min(92vw,22rem)] rounded-2xl bg-[rgba(8,18,14,0.92)] border border-white/15 p-3 flex flex-col gap-2 text-white shadow-2xl">
      <p className="text-[11px] font-black tracking-widest" style={{ color: VERT_T }}>{dans(['MESURE DE FLUIDITÉ', 'SMOOTHNESS TEST'])}</p>
      {etat === 'pret' && <>
        <p className="text-xs text-white/70">{dans(['30 secondes sans toucher l’écran : l’athlète marche, court, puis la caméra passe derrière lui.', '30 seconds hands-off: the athlete walks, runs, then the camera moves behind them.'])}</p>
        <Bouton plein onClick={lancer}>{dans(['MESURER LA FLUIDITÉ', 'RUN THE TEST'])}</Bouton>
      </>}
      {etat === 'mesure' && <p className="text-xs text-white/80">{dans(['Mesure en cours… ne touche pas l’écran.', 'Measuring… don’t touch the screen.'])}</p>}
      {etat === 'fini' && <>
        <pre className="text-[10px] leading-snug whitespace-pre-wrap break-words text-white/85 max-h-56 overflow-auto">{fiche}</pre>
        <div className="flex gap-2">
          <Bouton plein className="flex-1" onClick={() => { navigator.clipboard?.writeText(fiche).catch(() => {}); }}>{dans(['COPIER', 'COPY'])}</Bouton>
          {typeof navigator !== 'undefined' && (navigator as any).share && <Bouton className="flex-1" onClick={() => { (navigator as any).share({ text: fiche }).catch(() => {}); }}>{dans(['ENVOYER', 'SEND'])}</Bouton>}
        </div>
      </>}
    </div>
  );
}

/**
 * LE JOYSTICK (25/10, d'apres Lagos Life ; refait le 24/12/2026). Il se voit au repos, se pose la ou le pouce touche, et
 * suit le pouce qui deborde : on ne le perd jamais. Un peu : on marche ; plus loin : on court. L'autre pouce tourne la camera.
 */
function Joystick({ surDirection }: { surDirection: (x: number, y: number) => void }) {
  const R = 46;
  const [pouce, setPouce] = useState<{ cx: number; cy: number; x: number; y: number } | null>(null);
  const arreter = useRef(surDirection);
  arreter.current = surDirection;
  const doigt = useRef<{ id: number; cx: number; cy: number } | null>(null);
  useEffect(() => () => { if (doigt.current) arreter.current(0, 0); }, []);
  const bouger = (e: React.PointerEvent) => {
    const o = doigt.current;
    if (!o || o.id !== e.pointerId) return;
    let dx = e.clientX - o.cx, dy = e.clientY - o.cy;
    const d = Math.hypot(dx, dy);
    if (d > R) {   // le socle suit le pouce
      o.cx += dx * (1 - R / d); o.cy += dy * (1 - R / d);
      dx *= R / d; dy *= R / d;
    }
    const z = e.currentTarget.getBoundingClientRect();
    setPouce({ cx: o.cx - z.left, cy: o.cy - z.top, x: dx, y: dy });
    surDirection(dx / R, -dy / R);
  };
  const lacher = (e: React.PointerEvent) => {
    if (doigt.current?.id !== e.pointerId) return;
    doigt.current = null; setPouce(null); surDirection(0, 0);
  };
  const fort = !!pouce && Math.hypot(pouce.x, pouce.y) / R > 0.82;
  return (
    <div className="cc-joystick absolute z-[3] touch-none select-none"
         onPointerDown={e => {
           if (doigt.current) return;
           doigt.current = { id: e.pointerId, cx: e.clientX, cy: e.clientY };
           e.currentTarget.setPointerCapture(e.pointerId); bouger(e);
         }}
         onPointerMove={bouger} onPointerUp={lacher} onPointerCancel={lacher} onLostPointerCapture={lacher}
         role="application" aria-label={dans(['Joystick : glisser pour marcher, plus loin pour courir', 'Joystick: drag to walk, further to run'])}>
      <div className={`cc-socle${pouce ? ' cc-tenu' : ''}`} style={pouce ? { left: pouce.cx, top: pouce.cy } : undefined}>
        <div className={`cc-manche${fort ? ' cc-court' : ''}`} style={{ transform: `translate(${pouce?.x ?? 0}px,${pouce?.y ?? 0}px)` }}>
          {fort && dans(['COURS', 'RUN'])}
        </div>
      </div>
    </div>
  );
}

/** TA JOURNEE (guide.ts) : ce qui compte aujourd'hui, coche quand c'est fait. */
function Journee({ a, competition }: { a: Athlete; competition: boolean }) {
  const jour = journee(a, competition);
  return (
    <Carte titre={`${dans(['TA JOURNÉE', 'YOUR DAY'])} · ${jour.filter(x => x.fait).length}/${jour.length}`} icone={Sun}>
      <div className="flex flex-wrap gap-1.5">
        {jour.map(x => (
          <span key={x.texte[0]} className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${x.fait ? 'text-black' : 'bg-white/10'}`} style={x.fait ? { background: '#8FE9B8' } : undefined}>
            {x.fait && <Check size={12} strokeWidth={3.5} />}{dans(x.texte)}
          </span>
        ))}
      </div>
    </Carte>
  );
}

const BOULOT_DU_LIEU: Partial<Record<Lieu, string>> = { marche: 'marche', livraison: 'livraison', babysitting: 'babysitting' };
const lieuDuClub = (a: Athlete): Lieu | null => (a.club === 'horizon' ? 'club_horizon' : a.club === 'quartier' ? 'club_quartier' : null);

// La ville et les sept jours utilisent le même état de carrière.
function TableauDeBord(p: { a: Athlete; onFermer: () => void; onEffacer: (nouvelle?: boolean) => void }) {
  // la serie (vie.ts) : le jour reel compte a l'ouverture du tableau, une fois par jour
  useState(() => { const j = pointerLeJour(p.a); if (suivreNiveau(p.a).length + suivreFilieres(p.a).length || j) sauver(p.a); return 0; });
  // la carriere est finie (vie.ts) : la ceremonie remplace le tableau
  if (p.a.retraite) return <Ceremonie a={p.a} onFermer={p.onFermer} onNouvelle={() => { ranger(p.a); p.onEffacer(true); }} />;
  // UN SEUL JEU (29/11, l'auteur : « la ville et le tableau doivent etre le meme jeu ») : la carriere s'ouvre
  // en ville — en 3D, ou dans la vue legere (ville-legere.ts) ; la semaine est une fiche de la ville (Semaine).
  return <VieEnVille {...p} onFermer={() => { sauver(p.a); p.onFermer(); }} />;
}

/** Un reglage a deux, trois ou quatre positions : toutes visibles, celle en cours en bleu. */
function Reglage<T extends string | number | boolean>({ titre, choix, v, changer }: { titre: string; choix: [T, string][]; v: T; changer: (v: T) => void }) {
  return (
    <div role="group" aria-label={titre}>
      <span className="block text-xs font-bold mb-1">{titre}</span>
      <div className="flex gap-1 rounded-2xl bg-white/10 p-1">
        {choix.map(([c, nom]) => (
          <button key={String(c)} onClick={() => changer(c)} aria-pressed={v === c}
                  className={`flex-1 min-h-10 rounded-xl text-[13px] font-black ${v === c ? 'bg-[#1668C2] text-[#fff] shadow-md' : ''}`}>{nom}</button>
        ))}
      </div>
    </div>
  );
}

/** Repartir de zero, en deux touchers. */
function Recommencer({ onEffacer }: { onEffacer: () => void }) {
  const [efface, setEfface] = useState(false);
  return (
    <div className="flex items-center justify-center gap-4 pt-1 text-xs text-white/70">
      {!efface ? <button onClick={() => setEfface(true)} className="underline min-h-10">{mot('recommencer')}</button> : <>
        <span>{mot('sur')}</span>
        <button onClick={() => onEffacer()} className="min-h-10 px-2 font-black text-red-400">{mot('oui')}</button>
        <button onClick={() => setEfface(false)} className="min-h-10 px-2 font-black">{mot('non')}</button>
      </>}
    </div>
  );
}

const LigneFiche = ({ g, d }: { g: React.ReactNode; d: React.ReactNode }) => (
  <p className="text-xs text-white/75 flex justify-between gap-2"><span className="truncate">{g}</span><span className="tabular-nums shrink-0">{d}</span></p>
);

/** LES NEUF SUJETS DE « MON ATHLETE » : l'ancien tableau de la semaine, range par sujet. Chacun s'ouvre au toucher. */
function sujetsDe({ a, ev, leJour, changer, vers, classement }: {
  a: Athlete; ev: boolean; leJour: boolean; changer: (f: () => void) => void; vers: (l: Lieu) => void; classement: () => void;
}): Sujet[] {
  const h = HUMEURS[humeurDe(a)], etat = etatDeSante(a), asp = aspiration(a.aspiration), b = besoinsDe(a);
  const niveau = NIVEAUX_XP[niveauXpDe(xpDe(a))];
  const jauge = (k: string, nom: string, v: number, couleur: string, I: typeof Zap) => (
    <div key={k} className="flex items-center gap-2 text-xs font-bold">
      <I size={15} className="shrink-0" /><span className="w-20 truncate">{nom}</span><span className="flex-1"><Jauge v={v} couleur={couleur} /></span><span className="w-7 text-right tabular-nums">{Math.round(v)}</span>
    </div>
  );
  return [
    { id: 'forme', icone: BatteryMedium, couleur: '#1FBF6B', nom: dans(['Forme', 'Shape']), valeur: dans(h.nom), alerte: BESOINS.some(k => b[k] < 20), contenu: () => <>
      <PuceHumeur a={a} />
      <Journee a={a} competition={leJour} />
      <Carte>
        {jauge('fatigue', mot('fatigue'), a.fatigue, a.fatigue >= 85 ? '#FF5A5F' : a.fatigue >= 60 ? '#F5A623' : VERT, BatteryMedium)}
        {jauge('moral', mot('moral'), a.moral, '#8B5CF6', Star)}
        {BESOINS.map(k => jauge(k, dans(NOMS_BESOINS[k]), b[k], b[k] < 25 ? '#FF5A5F' : b[k] < 50 ? '#F5A623' : VERT, ICONES_BESOINS[k]))}
      </Carte>
      <Carte titre={dans(['TES QUALITÉS', 'YOUR QUALITIES'])}><Barres a={a} /></Carte>
      <Rythme a={a} />
    </> },
    { id: 'sante', icone: HeartPulse, couleur: '#FF5147', nom: dans(['Santé', 'Health']), valeur: etat ? dans(['À soigner', 'Needs care']) : dans(['Tout va bien', 'All good']), alerte: !!etat, contenu: () => <>
      {etat ? <div className={`rounded-2xl p-3 ${etat.grave ? 'bg-red-500/15' : 'bg-amber-400/20'}`}><p className="text-sm font-black">{dans(etat.titre)}</p>{etat.detail && <p className="text-xs text-white/75">{dans(etat.detail)}</p>}</div>
        : <p className="text-sm text-white/75">{dans(['Tout va bien. Un suivi régulier évite les blessures.', 'All good. Regular check-ups prevent injuries.'])}</p>}
      <Corps a={a} />
      <Bouton plein className="min-h-11" onClick={() => vers('kine')}>{dans(['ALLER À L’ESPACE SANTÉ', 'GO TO THE HEALTH CENTRE'])}</Bouton>
    </> },
    { id: 'niveau', icone: Flame, couleur: '#FF9416', nom: dans(['Niveau', 'Level']), valeur: dans(niveau.nom), contenu: () => <><CarteNiveau a={a} /><CarteSerie a={a} /></> },
    { id: 'reve', icone: Star, couleur: '#8B5CF6', nom: dans(['Ton rêve', 'Dream']), valeur: asp ? `${a.paliers ?? 0} / ${asp.paliers.length}` : dans(['À choisir', 'Pick one']), alerte: !!a.apresJeux || !asp, contenu: () => <>
      {/* apres les 0.Games : changer de discipline (regles.ts, changerDeDiscipline) */}
      {a.apresJeux && (
        <Carte titre={dans(['Après les 0.Games', 'After the 0.Games'])} icone={Trophy}>
          <p className="text-xs text-white/75 leading-relaxed">{dans([
            'Tu peux changer de discipline : tu repars des Championnats de France, tes qualités à 80 %, et tu vises les prochains Jeux dans cette épreuve.',
            'You can switch events: you go back to the national championships, your qualities at 80%, and aim for the next Games in that event.'])}</p>
          <div className="flex gap-2">
            {EPREUVES.filter(e => e !== a.specialite).map(e => (
              <Bouton key={e} disabled={ev} className="flex-1 min-h-11" onClick={() => changer(() => changerDeDiscipline(a, e))}>{e} m</Bouton>
            ))}
            <Bouton plein disabled={ev} className="flex-1 min-h-11" onClick={() => changer(() => garderSaDiscipline(a))}>
              {a.specialite ? dans([`Garder le ${a.specialite} m`, `Keep the ${a.specialite} m`]) : dans(['Rester polyvalent·e', 'Stay all-round'])}
            </Bouton>
          </div>
        </Carte>
      )}
      <CarteAspiration a={a} changer={changer} />
      <CarteFin a={a} changer={changer} />
    </> },
    { id: 'club', icone: Flag, couleur: '#1E90FF', nom: mot('club').charAt(0) + mot('club').slice(1).toLowerCase(), valeur: a.club ? nomDuClub(a.club, mot(a.club)) : dans(['Sans club', 'No club']), contenu: () => <>
      <Carte>
        <p className="text-sm font-bold">{a.club ? `${nomDuClub(a.club, mot(a.club))} · ${mot(a.coach || '')}` : mot('sans_club')}</p>
        {a.club && (['coach', 'club', 'rival'] as const).map(k => (
          <div key={k} className="flex flex-col gap-0.5">
            <span className="text-xs font-bold text-white/70">{mot(`rel_${k}`)} {a.relations[k] > 0 ? '+' : ''}{a.relations[k]}</span>
            <Jauge v={a.relations[k] + 100} max={200} couleur={a.relations[k] >= 0 ? VERT : '#FF5A5F'} />
          </div>
        ))}
        <p className="flex flex-wrap gap-x-3 text-xs text-white/70">
          <span className="flex items-center gap-1"><Star size={12} /> {mot('reputation', { n: a.reputation })}</span>
          <span className="flex items-center gap-1"><Smartphone size={12} /> {mot('abonnes', { n: a.abonnes })}</span>
          {a.sponsors.length > 0 && <span>{mot('sponsors', { n: a.sponsors.length })}</span>}
        </p>
      </Carte>
      {a.club && <CarteFiliereClub a={a} />}
    </> },
    { id: 'argent', icone: Wallet, couleur: '#D99A00', nom: dans(['Argent', 'Money']), valeur: mot('argent', { n: a.argent }), contenu: () => <>
      <Portefeuille a={a} changer={changer} />
      <Carte titre={mot('boulots')} icone={Briefcase}>
        {BOULOTS.map(x => {
          const pris = boulotFait(a, x.id) || (a.boulots?.length || 0) >= BOULOTS_PAR_SEMAINE || (!!x.prend && a.faites.includes(x.prend));
          return (
            <button key={x.id} disabled={ev || pris} onClick={() => vers((Object.keys(BOULOT_DU_LIEU) as Lieu[]).find(l => BOULOT_DU_LIEU[l] === x.id)!)}
                    className="min-h-11 rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2 text-left disabled:opacity-50">
              <span><span className="block text-sm font-black">{mot(x.id)}</span><span className="block text-xs text-white/70">+{paieDu(a, x)} BC · {mot('fatigue').toLowerCase()} +{x.fatigue}{x.prend ? ` · ${mot('prend_samedi')}` : ''}</span></span>
              {boulotFait(a, x.id) ? <span className="text-xs font-bold">{mot('boulot_pris')}</span> : <ChevronRight size={16} />}
            </button>
          );
        })}
      </Carte>
      <Bouton className="min-h-11 flex items-center justify-between" onClick={() => vers('boutique')}><span className="flex items-center gap-2"><ShoppingBag size={16} />{dans(['Aller à la boutique', 'Go to the shop'])}</span><ChevronRight size={16} /></Bouton>
    </> },
    { id: 'statut', icone: Briefcase, couleur: '#0EA5C6', nom: dans(['Statut', 'Status']), valeur: `${dans(['Catégorie', 'Category'])} ${statutDe(a)}`, contenu: () => <><CarteStatut a={a} />{etape(a) === 'adulte' && <CarteMetier a={a} />}</> },
    { id: 'palmares', icone: Trophy, couleur: '#F5B301', nom: dans(['Palmarès', 'Results']), valeur: a.palmares.length ? dans([`${a.palmares.length} course${a.palmares.length > 1 ? 's' : ''}`, `${a.palmares.length} race${a.palmares.length > 1 ? 's' : ''}`]) : dans(['À écrire', 'To be written']), contenu: () => <>
      <Bouton className="min-h-11 flex items-center justify-between" onClick={classement}><span className="flex items-center gap-2"><ListOrdered size={16} />
        {(() => { const r = tonRang(a, e => { chargerJoueurs(a, e, 'dep'); return joueursEnCache(a, e, 'dep'); }); return r
          ? `${dans(['Ton rang', 'Your rank'])} · ${r.e} m · #${r.rang} / ${r.total}` : dans(['Pas encore classé·e : cours une compétition', 'Not ranked yet: race a meet']); })()}</span><ChevronRight size={16} /></Bouton>
      {a.palmares.length > 0 && <Carte titre={mot('palmares')} icone={Trophy}>
        {a.palmares.slice(0, 6).map((p, i) => <LigneFiche key={i} g={`${p.meeting ?? mot(COMPETITIONS[p.niveau].cle)} · ${libelleEpreuve(p.epreuve)}`} d={p.chrono === null ? mot('faux') : `${mot('place', { o: ordPlace(p.place) })} · ${p.chrono.toFixed(2)}`} />)}
      </Carte>}
      {a.journal.length > 0 && <Carte titre={mot('journal')} icone={BookOpen}>
        {a.journal.slice(0, 8).map((l, i) => <p key={i} className="text-xs text-white/75 leading-snug"><b className="tabular-nums">S{l.s}</b> · {dans([l.fr, l.en])}</p>)}
      </Carte>}
    </> },
    { id: 'proches', icone: Users, couleur: '#E0569B', nom: dans(['Proches', 'People']), valeur: dans(['Tes liens', 'Your bonds']), contenu: () => <Proches a={a} /> },
  ];
}

/** LA COMPETITION, ouverte depuis Ma semaine : la prochaine, ce qu'il faut pour monter, et le meeting du dimanche. */
function DetailCompetition({ a, ev, changer, vers }: { a: Athlete; ev: boolean; changer: (f: () => void) => void; vers: (l: Lieu) => void }) {
  const comp = COMPETITIONS[a.niveau], rdv = jourDeLAthlete(a), { cetteSemaine, date } = rdv;
  const reprise = a.tourAttendu?.semaine === a.semaine, leJour = rdv.jour || reprise;
  const cout = reprise ? 0 : coutDuDeplacement(a, a.niveau), solidaire = billetCourse(a, cout).solidaire;
  const refus = meetingPossible(a, false);
  return (
      <Carte titre={mot('competition')} icone={Trophy}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-black text-sm">{mot(comp.cle)}</span>
          <span className="text-[10px] font-bold tracking-widest" style={{ color: leJour ? VERT_T : undefined }}>
            {date ? quand(date) : leJour ? dans(['Aujourd’hui', 'Today']) : cetteSemaine ? mot('ce_dimanche') : mot('dans', { n: Math.max(1, a.prochaine - a.semaine) })}
          </span>
        </div>
        {date && !leJour && !a.blessure && a.meeting !== a.semaine && <div className="bg-white/5 rounded-xl p-3 flex flex-col gap-2">
          <p className="text-xs text-white/80">{dans(['Le championnat garde sa date. En attendant, cours un meeting pour améliorer ton record.', 'The championship keeps its date. Race a meet for a personal best in the meantime.'])}</p>
          <Bouton plein disabled={ev} onClick={() => {
            changer(() => passerAuDimanche(a));
            vers('stade');
          }}>{dans(['Rejoindre le meeting du dimanche','Head to the Sunday meet'])}</Bouton>
        </div>}
        {a.objectif && (
          <p className="text-[11px] text-white/60">
            {mot('objectif', { o: mot(COMPETITIONS[NIVEAU_OBJECTIF[a.objectif]].cle) })} · {mot('assiduite', { f: a.assiduite.faites, p: a.assiduite.proposees })}
            {picDeForme(a, a.niveau) && <span className="ml-1 font-black" style={{ color: VERT_T }}>· {mot('pic')}</span>}
          </p>
        )}
        {/* les stats liberent les niveaux : la moyenne a atteindre, en plus du podium */}
        {/* au plafond de sa categorie d'age (regles.ts, niveauMaxDe) : la suite attend l'anniversaire */}
        {a.niveau < COMPETITIONS.length - 1 && a.niveau >= niveauMaxDe(a.age ?? 14) && (
          <span className="text-[11px] text-white/70">{dans([`Plus haut championnat de ta catégorie. ${mot(COMPETITIONS[a.niveau + 1].cle)} : à ${ageQuiOuvre(a.niveau)} ans.`, `Top championship of your age group. ${mot(COMPETITIONS[a.niveau + 1].cle)}: at ${ageQuiOuvre(a.niveau)}.`])}</span>
        )}
        {a.niveau === MONDE && niveauMaxDe(a.age ?? 14) >= JEUX && (() => {
          const m = moyenneDes(a), pret = m >= SELECTION_JEUX, n = semaineDesProchainsJeux(a.semaine) - a.semaine;
          const cette = anneeDesJeux(a.semaine) && semaineDeSaison(a) < SEMAINE_DES_JEUX;
          return (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-white/70">{dans([
                `0.Games dans ${n} semaines. ${cette ? 'C’est leur saison : un podium aux Mondes et' : 'La sélection se joue aux Mondes de leur saison : un podium et'} ${SELECTION_JEUX} de moyenne`,
                `0.Games in ${n} weeks. ${cette ? 'It’s their season: a podium at the Worlds and' : 'Selection happens at the Worlds of their season: a podium and'} a ${SELECTION_JEUX} average`])} · <span className="font-black tabular-nums" style={{ color: pret ? VERT_T : OR_T }}>{m.toFixed(1)}</span></span>
              <Jauge v={Math.min(m, SELECTION_JEUX)} max={SELECTION_JEUX} couleur={pret ? VERT : '#F5A623'} />
            </div>
          );
        })()}
        {a.niveau < MONDE && a.niveau < niveauMaxDe(a.age ?? 14) && (() => {
          const m = moyenneDes(a), exige = exigePourMonter(a.niveau), pret = m >= exige;
          return (
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-white/70">{dans([`Pour monter : le podium + ${exige} de moyenne`, `To move up: a podium + a ${exige} average`])} · <span className="font-black tabular-nums" style={{ color: pret ? VERT_T : OR_T }}>{m.toFixed(1)}</span></span>
              <Jauge v={Math.min(m, exige)} max={exige} couleur={pret ? VERT : '#F5A623'} />
            </div>
          );
        })()}
        {leJour ? <>
          {reprise && <p className="text-xs font-bold text-emerald-200">{dans(['Tour suivant en attente · Trajet déjà réglé', 'Next round pending · Travel already covered'])}</p>}
          {(!reprise && certificatRequis(a)) && <p className="text-[11px] text-amber-300/90">{dans(['Pas de certificat médical pour cette saison : passe d’abord par l’espace santé.', 'No medical certificate this season: go through the health space first.'])}</p>}
          {!reprise && <p className="text-[11px] text-white/60">
            {solidaire ? dans(['Trajet solidaire gratuit · Stade ou gare', 'Free travel assistance · Stadium or station'])
              : cout === 0 ? mot('paye') : mot('deplacement', { n: cout })}
          </p>}
          {/* on court au depart du stade ou de la gare, le jour J (DansLeLieu, gare) */}
          {!reprise && <Bouton plein className="py-3 text-sm" disabled={ev} onClick={() => vers('stade')}>{dans(['ALLER AU STADE', 'GO TO THE STADIUM'])}</Bouton>}
        </> : a.niveau >= 1 && (() => {
          return (
            <div className="rounded-xl bg-white/[0.05] p-2.5 flex flex-col gap-1.5">
              <span className="text-xs font-black">{dans(meetingDe(a))} · {dans(['meeting de club', 'club meet'])}</span>
              <span className="text-[10px] text-white/55">{dans(['Le dimanche, au départ du stade ou de la gare. Ne qualifie pour rien, compte pour ton record.', 'On Sundays, from the stadium. Qualifies for nothing, counts for your record.'])}</span>
              {refus && <span className="text-[10px] text-amber-300/80">{dans(refus)}</span>}
              <Bouton plein={!date} disabled={!!refus || ev} onClick={() => vers('stade')}>{dans(['ALLER AU STADE', 'GO TO THE STADIUM'])}</Bouton>
              {/* LA PISTE COUVERTE DE VAL-DE-REUIL : le 60 m sur la ligne droite, le 200 et le 400 sur l'anneau releve */}
              <span className="text-xs font-black mt-1">{dans(['En salle · stade couvert Jesse Owens', 'Indoor · Jesse Owens hall'])}</span>
              <span className="text-[10px] text-white/55">{dans(['L’anneau de 200 m aux virages relevés : le 400 m, c’est deux tours.', 'The 200 m banked ring: the 400 m is two laps.'])}</span>
              {!saisonEnSalle(a) && <span className="text-[10px] text-amber-300/80">{dans([`Saison en salle dans ${semainesAvantLaSalle(a)} semaine${semainesAvantLaSalle(a) > 1 ? 's' : ''} (douze semaines d’hiver).`, `Indoor season in ${semainesAvantLaSalle(a)} week${semainesAvantLaSalle(a) > 1 ? 's' : ''} (twelve winter weeks).`])}</span>}
              {saisonEnSalle(a) && <Bouton disabled={!!refus || ev} onClick={() => vers('stade')}>{dans(['ALLER AU STADE COUVERT', 'GO TO THE INDOOR HALL'])}</Bouton>}
            </div>
          );
        })()}
      </Carte>
  );
}

function VieEnVille({ a, onFermer, onEffacer }: { a: Athlete; onFermer: () => void; onEffacer: (nouvelle?: boolean) => void }) {
  const [, maj] = useReducer((x: number) => x + 1, 0);
  const [seance, setSeance] = useState<Jour | null>(null);
  const [panorama,setPanorama] = useState<number|null>(null);
  const [rencontre, setRencontre] = useState<Jour | null>(null);
  const [compte, setCompte] = useState(0);
  // Seul le temps au premier plan avec une interaction récente compte pour le plafond.
  useEffect(() => {
    const appareil = getDeviceId();
    let geste = -Infinity;
    const actif = () => { geste = performance.now(); };
    const types = ['pointerdown', 'keydown', 'touchmove', 'wheel'];
    types.forEach(type => window.addEventListener(type, actif, { passive: true }));
    const id = setInterval(() => {
      if (!document.hidden && !a.activite && performance.now() - geste < 45000) secondeActive(a, appareil);
    }, 1000);
    return () => { clearInterval(id); types.forEach(type => window.removeEventListener(type, actif)); };
  }, [a]);
  const terminer = (payer: boolean) => {
    const avant = a.semaine, action = a.activite?.id;
    if (finirActivite(a, payer)) {
      siLaSemaineATourne(a, avant);
      suivreFilieres(a);
      if (action === 'dormir') messagesDuReveil(a);
    }
    sauver(a); maj();
  };
  useEffect(() => {
    const attente = a.activite;
    if (!attente) return;
    const tick = () => {
      if (a.activite !== attente) return;
      const secondes = Math.ceil((attente.fin - Date.now()) / 1000);
      if (secondes <= 0) terminer(false);
      else setCompte(secondes);
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [a, a.activite]);
  const [lieu, setLieu] = useState<Lieu | null>(null);
  // le batiment ou l'on est entre (interieur.ts) : sa piece en 3D, sous le panneau du lieu
  const [dedans, setDedans] = useState<Lieu | null>(null);
  // le meuble touche dans la piece, et ce qu'on y fait
  const [meuble, setMeuble] = useState<{ m: Meuble; ids: string[] } | null>(null);
  // le telephone : ferme (null), ou l'appli ouverte ; et le lieu a montrer sur la carte
  const [tel, setTel] = useState<App | null>(null);
  const [personne, setPersonne] = useState<Personne | VoisinId | null>(null);
  // la personne a portee de voix (ville.ts, aPortee) : le bouton « Parler »
  const [regard,setRegard]=useState<VoisinId|null>(null);
  const [defi,setDefi]=useState<VoisinId|null>(null);
  const [ignore,setIgnore]=useState<VoisinId|null>(null);
  const [proche, setProche] = useState<Personne | VoisinId | null>(null);
  const [pret, setPret] = useState(false);
  // la vitesse du temps : minutes de jeu par seconde (0 : pause), comme les Sims
  // Un retour entre deux tours ne doit pas faire passer minuit au chargement.
  const [vitesse, setVitesse] = useState(() => a.tourAttendu?.semaine === a.semaine ? 0 : 1);
  // la ville couvre l'ecran : le moteur ne redessine pas son accueil derriere elle
  useEffect(() => { suspendreLeDessin(true); return () => suspendreLeDessin(false); }, []);
  // courir partout (« le personnage peut aussi courir pour aller plus vite », l'auteur, 25/10)
  const [course, setCourse] = useState(false);
  // La vue de rue conserve le joystick et la rotation libre.
  const [vue, setVue] = useState<'dessus' | 'derriere' | 'rue'>('derriere');
  const [suivi, setSuivi] = useState(cameraSuit);
  const hote = useRef<HTMLDivElement>(null);
  const ville = useRef<VueVille | null>(null);
  const instant=calendrier(a);
  const phaseDuJour=lumiere(instant);
  const changer = (f: () => void) => { f(); sauver(a); maj(); };
  // LA VUE LEGERE (ville-legere.ts) : la meme vie sans 3D, sur la carte ; choisie, ou d'office sans WebGL
  const [leger, setLeger] = useState(vueLegere);
  const [reglages, setReglages] = useState(false);
  const [fiche, setFiche] = useState(false);                          // « Mon athlete »
  const [detail, setDetail] = useState<'competition' | 'coach' | null>(null); // ouvert depuis Ma semaine
  const [graphismes, setGraphismes] = useState(false);
  const [mode, setMode] = useState(lireGraphismes);
  const retrouverVue = useRef<ReturnType<Ville['memoriserVue']> | null>(null);
  const ouvrirGraphismes = () => {
    retrouverVue.current = ville.current instanceof Ville ? ville.current.memoriserVue() : null;
    setGraphismes(true);
  };
  const capGuide = useRef<SVGSVGElement>(null);
  const metresGuide = useRef<HTMLSpanElement>(null);
  // le lieu touche sur la carte de la vue legere (ses trajets s'affichent)
  const [vise, setVise] = useState<Lieu | null>(null);
  // MA SEMAINE (SemaineAthlete.tsx) : les sept jours d'un seul regard
  const [semaine, setSemaine] = useState(false);
  const [enLigne, setEnLigne] = useState(false);                      // les vrais joueurs connectes
  const [carte, setCarte] = useState(false);
  const [bloque, setBloque] = useState(false);
  const adulte = etape(a) === 'adulte';

  // la ville : construite une fois, detruite en sortant ; reconstruite si son fichier n'a pas pu etre lu
  const [essai, setEssai] = useState(0);
  const [erreurVille, setErreurVille] = useState(false);
  useEffect(() => {
    if (!hote.current) return;
    setPret(false);
    const o: ConstructorParameters<typeof Ville>[1] = {
      look: lookDe(apparenceDe(a), true),
      depart: a.position || null,
      ancienPlan: !a.versionPlan,
      nom: l => nomLieu(l, a),
      adulte: etape(a) === 'adulte',
      bas: () => (window.innerWidth > window.innerHeight ? 84 : 186),
      // (24/11, l'auteur : « on ne sait pas quoi faire ni comment ») en entrant, ce qu'on fait ici s'ouvre tout de suite,
      // comme sur le tableau de la semaine : plus besoin de trouver le bon meuble
      // la vue legere n'a pas de piece en 3D : le panneau du lieu porte tout ce qu'on y fait
      surLieu: l => { sauver(a); if (AMENAGEMENT[l] && !leger) setDedans(l); setVise(null); setLieu(l); },
      surBlocage: l => { setVise(l); setCarte(true); setBloque(true); },
      surPosition: p => { a.position = p; a.versionPlan = 1; },
      surPret: () => setPret(true),
      // la fleche et les metres vivent dans « A faire » ; la porte garde son nom dans la rue (d'ou `false`)
      surCap: (angle, distance) => {
        if (capGuide.current) capGuide.current.style.transform = `rotate(${angle}rad)`;
        const texte = distance < 1000 ? `${Math.round(distance)} m` : `${(distance/1000).toFixed(1)} km`;
        if (metresGuide.current && metresGuide.current.textContent !== texte) metresGuide.current.textContent = texte;
        return false;
      },
      surErreur: () => setErreurVille(true),
      surPersonne: id => { setLieu(null); setTel(null); setPersonne(id as Personne); },
      surProche: id => { setProche(id as Personne | null); if(!id)setIgnore(null); },
      surRegard: setRegard,
    };
    let v: VueVille;
    try { v = leger ? new VilleLegere(o) : new Ville(hote.current, o); }
    catch { choisirVueLegere(true); setLeger(true); return; }   // la 3D refuse de demarrer : la vue legere
    ville.current = v;
    // Une reprise du profil remplace l'objet. Ne pas réécrire l'ancien au démontage.
    const enregistrer = () => { if (courant === a) sauver(a); };
    const masquer = () => { if (document.hidden) enregistrer(); };
    window.addEventListener('pagehide', enregistrer);
    document.addEventListener('visibilitychange', masquer, true);
    return () => {
      window.removeEventListener('pagehide', enregistrer);
      document.removeEventListener('visibilitychange', masquer, true);
      enregistrer(); v.detruire(); ville.current = null;
    };
  }, [a, essai, leger, adulte]);
  useEffect(() => { if (pret) ville.current?.courir(course); }, [pret, course]);
  useEffect(() => { if (pret) ville.current?.changerDeVue(vue); }, [pret, vue]);
  useEffect(() => { if (pret) ville.current?.suivreCamera(suivi); }, [pret, suivi]);
  useEffect(() => {
    if (!pret || graphismes) return;
    if (retrouverVue.current && ville.current instanceof Ville) retrouverVue.current(ville.current);
    retrouverVue.current = null;
  }, [pret, graphismes]);
  useEffect(() => {
    let ouvert = true;
    const relire = () => {
      if (!document.hidden) void chargerCalendrier().then(() => { if (ouvert) maj(); });
    };
    relire();
    document.addEventListener('visibilitychange', relire);
    return () => { ouvert = false; document.removeEventListener('visibilitychange', relire); };
  }, []);

  const ev = evenement(a.evenement);
  // la ville se fige tant qu'un lieu, une seance, un dialogue ou le menu est ouvert
  const invitation=regard && regard===proche && regard!==ignore && !a.blessure && !a.retraite && !dejaCouru(a,regard) ? adversaire(a,regard) : null;
  const exSon=seance && exerciceDuJour(a,seance);
  useBandeSon(ville,pret,heureDe(a)<390 || heureDe(a)>=1200,dedans,lieu,!!defi,
    !exSon?null:exSon==='cotes'?'foret':exSon==='muscu'||exSon==='gainage'?'salle':a.coach?'stade':'foret');
  const fige = !!(defi || graphismes || rencontre || a.activite || lieu || seance || ev || tel || personne || dedans || semaine || fiche || carte || enLigne || a.retraite);
  useEffect(() => { if (fige) setReglages(false); }, [fige]);
  // une histoire peut attendre des l'ouverture (la toute premiere scene) : la ville se dessine d'abord derriere elle,
  // sinon elle restait un aplat bleu, figee avant sa premiere image
  const [dessinee, setDessinee] = useState(false);
  useEffect(() => {
    setDessinee(false);
    if (!pret) return;
    const id = setTimeout(() => setDessinee(true), 3000);
    return () => clearTimeout(id);
  }, [pret]);
  useEffect(() => { ville.current?.pause(fige && (dessinee || !ev)); }, [fige, dessinee, !!ev, leger, essai, adulte]);

  useEffect(() => {
    if (panorama === null || !(ville.current instanceof Ville)) return;
    const v=ville.current;
    const raf=requestAnimationFrame(()=>v.panoramaParc(panorama));
    const rafraichir=()=>v.panoramaParc(panorama);
    // La ville est en pause mais les modèles peuvent finir de charger et les nuages passent.
    const ciel=setInterval(()=>{if(!document.hidden) rafraichir()},200);
    window.addEventListener('resize',rafraichir);
    return ()=>{clearInterval(ciel);cancelAnimationFrame(raf);window.removeEventListener('resize',rafraichir)};
  },[panorama]);
  // LE TEMPS QUI PASSE : une seconde, `vitesse` minutes ; rien ne bouge
  // pendant qu'un lieu, une seance, un dialogue ou le menu est ouvert.

  useEffect(() => {
    if (ville.current instanceof Ville) ville.current.accompagner(a.accompagnant);
  },[a.accompagnant,pret,leger,adulte]);
  // l'heure, et qui est ou a cette heure-la (gens.ts)
  useEffect(() => {
    ville.current?.heure(heureDe(a),a.semaine,jourDe(a));
    ville.current?.gens(PERSONNES.flatMap(p => {
      const l = ouEst(a, p);
      return l ? [{ id: p, nom: dans(GENS[p].nom(a)), lieu: l as Lieu, look: lookDePersonne(a, p) }] : [];
    }));
    // au quart d'heure (les horaires de gens.ts tombent sur des quarts) et non a chaque rendu, chaque seconde
  }, [pret, a.semaine, a.jour, Math.floor(heureDe(a) / 15), a.club, etape(a)]);
  useEffect(() => {
    if (fige || !pret) return;
    let n = 0;
    const id = setInterval(() => {
      // Les activités utilisent leur propre échéance réelle. Le calendrier du jeu
      // reste en pause quand le joueur verrouille son téléphone ou change d'onglet.
      if (document.hidden) return;
      // Même allure de référence que le trajet affiché sur la carte (75 m/min).
      const metres = ville.current?.metresParcourus() || 0;
      const couru = ville.current?.metresCourus() || 0;
      if(a.accompagnant && metres) a.pasEnsemble = (a.pasEnsemble ?? 0) + metres;
      if (!vitesse) return;
      const marche = Math.max(0, metres - couru);
      const s = a.semaine;
      const quoi = avancer(a, metres ? marche / 75 + couru / 150 : vitesse, {
        energie: -couru / 100 - marche / 600, hygiene: -couru / 100 - marche / 900,
      });
      // minuit passe le dimanche : la semaine a tourne (regles.ts, jourSuivant)
      siLaSemaineATourne(a, s);
      ville.current?.heure(heureDe(a),a.semaine,jourDe(a));
      // plus d'energie : on rentre se coucher, comme un Sim qui s'effondre
      if (quoi.includes('epuise')) {
        noterEpuise(a);
        ville.current?.filerA('maison');
        // la nuit, on dort jusqu'au matin ; le jour, dormir est refuse (20 h – 6 h 30) : une sieste remet
        // sur pied. Sans elle, l'energie restait a 0 et la ville ramenait a la maison chaque seconde (29/11).
        commencerActivite(a, actionPossible(a, 'dormir') === null ? 'dormir' : 'sieste');
        sauver(a);
      }
      if (++n % 10 === 0) sauver(a);
      maj();
    }, 1000);
    return () => clearInterval(id);
  }, [a, fige, vitesse, pret]);

  const { jour: courseDuJour, date: direct } = jourDeLAthlete(a);
  const leJour = courseDuJour || a.tourAttendu?.semaine === a.semaine;
  useEffect(() => {
    if (!direct || leJour) return;
    const id = setInterval(() => { if (Date.now() >= direct) maj(); }, 1000);
    return () => clearInterval(id);
  }, [direct, leJour]);
  // le lieu du guide : son enseigne en or et la fleche au bord de l'ecran (ville.ts, guider)
  const leConseil = conseil(a, leJour);
  const aujourdHui = jourDe(a);
  /** La carte, avec le trajet vers `l` (a pied, a velo, en bus) ; sans lieu, vers ce que dit le guide. */
  const montrer = (l?: Lieu) => {
    setVise(l || (leConseil.lieu as Lieu) || null); setBloque(false);
    setSemaine(false); setFiche(false); setDetail(null); setTel(null); setCarte(true);
  };
  /** « A faire » : on y marche si c'est a cote ; loin, la carte propose aussi le velo et le bus. */
  const faire = () => {
    const l = leConseil.lieu as Lieu | null;
    if (!l) { setSemaine(true); return; }
    if (leger || (ville.current?.distance(l) ?? Infinity) > 400) montrer(l);
    else ville.current?.allerA(l);
  };
  const lookPose = lookDe(apparenceDe(a), false, tenue(gardeDe(a).porte.competition));
  useEffect(() => { ville.current?.guider((leConseil.lieu as Lieu) || null); }, [leConseil.lieu, pret]);
  // LA TENUE DU MOMENT : en ville, a l'entrainement, le jour J, la nuit (garde-robe.ts)
  const { moment, t: tenueVue } = tenueDuMoment(a, leJour);
  useEffect(() => { ville.current?.habiller(lookDe(apparenceDe(a), true, tenueVue)); }, [moment, tenueVue?.id, pret]);
  // partir vers un lieu : a pied on y marche dans la ville ; a velo ou en bus on y est,
  // le temps du trajet passe et le ticket se paie (telephone.ts, trajet)
  const aller = (l: Lieu, mode: Mode = 'pied') => {
    if (a.activite) return;
    const v = ville.current;
    if (!v?.porte(l)) return;
    const distance = v.distance(l), avant = a.semaine;
    const marche = mode === 'pied' && !leger;
    if (!marche && (distance >= 4 || balade(l))) {
      const route = v.itineraire(l);
      if (balade(l) && !route.length) return;
      const metres=v.metresTrajet(l, route);
      if (voyager(a, mode, metres)) return;
      if (mode==='pied' && a.accompagnant) a.pasEnsemble=(a.pasEnsemble??0)+metres;
    }
    setLieu(null); setTel(null); setDedans(null); setVise(null); setCarte(false);
    if (marche) { v.allerA(l); return; }
    siLaSemaineATourne(a, avant);
    v.filerA(l); sauver(a); maj();
  };

  if (a.retraite) return <Ceremonie a={a} onFermer={onFermer} onNouvelle={() => { ranger(a); onEffacer(true); }} />;

  return createPortal(
    <div className="cc-ville fixed inset-0 z-[70] bg-[#A9D3F0] text-foreground select-none">
      <div ref={hote} className={'cc-vue absolute overflow-hidden isolate '+(panorama!==null || defi ? '[&>*:nth-child(n+3)]:!hidden' : '')} />
      {panorama!==null && <div className="absolute inset-0 z-30 flex flex-col items-center justify-between p-5 carriere-clair">
        <h3 className="cc-pilule">Parc des sports · Val-de-Reuil</h3>
        <div className="cc-carte flex items-center gap-3 p-2">
          <button className="cc-rond" aria-label={dans(['Tourner à gauche','Turn left'])} onClick={()=>setPanorama(panorama-.55)}><RotateCcw size={20} strokeWidth={3}/></button>
          <Bouton plein onClick={()=>{setPanorama(null);setLieu(null)}}>{dans(['Retour en ville','Back to town'])}</Bouton>
          <button className="cc-rond" aria-label={dans(['Tourner à droite','Turn right'])} onClick={()=>setPanorama(panorama+.55)}><RotateCw size={20} strokeWidth={3}/></button>
        </div>
      </div>}
      {/* la vue legere : la carte du telephone est la ville */}
      {leger && pret && !carte && (
        <div className={`cc-vue absolute bg-[#DDF0CF] pt-[calc(max(env(safe-area-inset-top),12px)+48px)] ${vise ? '' : 'cc-libre'}`}>
          <CarteApp a={a} ville={ville.current} nom={l => nomLieu(l, a)} vise={vise} setVise={setVise} aller={(l, m) => { aller(l, m); maj(); }} />
        </div>
      )}
      {dedans && (
        <Piece key={dedans} figee={!!seance} lieu={dedans} titre={nomLieu(dedans, a)} look={lookDe(apparenceDe(a), true, tenueVue)} nuit={heureDe(a) < 7 * 60 || heureDe(a) >= 20 * 60}
               gens={PERSONNES.flatMap(p => (ouEst(a, p) === dedans ? [{ id: p, nom: dans(GENS[p].nom(a)), lieu: dedans, look: lookDePersonne(a, p) }] : []))}
               ouvrir={m => {
                 const ids = m ? actionsDuMeuble(dedans, m) : [];
                 if (m && (ids.length || m === 'miroir')) { setLieu(null); setMeuble({ m, ids }); } else { setMeuble(null); setLieu(dedans); }
               }}
               parler={id => { setLieu(null); setMeuble(null); setPersonne(id as Personne); }}
               sortir={() => { sauver(a); setLieu(null); setMeuble(null); setDedans(null); }} />
      )}
      {dedans && meuble && (
        <Feuille titre={dans(NOMS_MEUBLES[meuble.m]).toUpperCase()} sous={nomLieu(dedans, a)} onFermer={() => { sauver(a); setMeuble(null); }}>
          {meuble.m === 'miroir' ? <>
            <ChoixApparence ap={apparenceDe(a)} onChange={ap => changer(() => { a.apparence = ap; ville.current?.habiller(lookDe(ap, true, tenueVue)); })} />
            <GardeRobe a={a} changer={changer} />
          </> : <Actions a={a} lieu={dedans} ids={adulte && meuble.m==='bureau' ? ['telephone'] : meuble.ids} ev={!!ev} changer={changer} />}
          <button onClick={() => { setMeuble(null); setLieu(dedans); }} className="text-[11px] font-black tracking-widest text-white/60 underline self-center">
            {dans(['TOUT CE QU’ON FAIT ICI', 'EVERYTHING HERE'])}</button>
        </Feuille>
      )}
      {!pret && <div className="absolute inset-0 flex flex-col gap-3 items-center justify-center carriere-clair bg-gradient-to-b from-[#EAF4FF] to-[#BBDCFF] text-lg font-black italic text-center px-8">
        {erreurVille ? <>
          {dans(['Impossible de charger la ville. Vérifie ta connexion.', 'Couldn’t load the town. Check your connection.'])}
          <Bouton plein onClick={() => { setErreurVille(false); setEssai(n => n + 1); }}>{dans(['RÉESSAYER', 'TRY AGAIN'])}</Bouton>
        </> : dans(['Val-de-Reuil se dessine…', 'Drawing Val-de-Reuil…'])}
        {/* la 3D est longue ou absente sur ce telephone : la meme vie, sans 3D */}
        {!leger && <button onClick={() => { choisirVueLegere(true); setErreurVille(false); setLeger(true); }} className="text-[11px] font-black tracking-widest text-white/60 underline">
          {dans(['VUE LÉGÈRE (SANS 3D)', 'LIGHT VIEW (NO 3D)'])}</button>}</div>}

      {graphismes && <GraphismesCarriere actuel={mode} fermer={()=>setGraphismes(false)} appliquer={m=>{
        if (m !== mode) {
          choisirGraphismes(m);
          setMode(m);
          if (!leger) { setPret(false); setProche(null); setEssai(n=>n+1); }
        }
        setGraphismes(false);
      }}/>}
      {/* EN VILLE (24/12, STYLE-CARRIERE.md) : l'heure, l'argent, les reglages ; « A faire » en grand ; quatre boutons nommes. */}
      {!fige && !reglages && pret && <>
        <div className="absolute z-[4] top-[max(env(safe-area-inset-top),12px)] left-[max(env(safe-area-inset-left),12px)] right-[max(env(safe-area-inset-right),12px)] flex items-center gap-2 pointer-events-none [&>*]:pointer-events-auto font-[Outfit]">
          <button onClick={() => setReglages(true)} className="cc-pilule" aria-label={`${nomDuJour(aujourdHui)} ${horloge(heureDe(a))} · ${dans(['vitesse du temps', 'time speed'])}`}>
            {vitesse === 0 ? <Pause size={17} fill="currentColor"/> : phaseDuJour.moment === 3 ? <Moon size={18}/> : <Sun size={20} color="#e99400" fill="#ffca27"/>}
            {nomDuJour(aujourdHui).slice(0,3)}. {horloge(heureDe(a))}
            {vitesse > 1 && <span className="text-xs">×{vitesse}</span>}
          </button>
          <button onClick={() => setTel('banque')} className="cc-pilule" aria-label={`${soldeCarriere(a)} Benbedollars`}><img src={icArgent} alt="" className="size-6 -ml-1" />{soldeCarriere(a)} B$</button>
          <button onClick={() => setReglages(true)} aria-label={dans(['Réglages', 'Settings'])} className="cc-rond ml-auto"><Settings size={21} strokeWidth={2.5}/></button>
        </div>
        <PastilleEnLigne ouvrir={() => setEnLigne(true)} />
        {/* vue legere, un lieu choisi : la place est aux trajets (a pied, velo, bus) */}
        {!(leger && vise) && <div className="cc-bas z-[4]">
          <button className="cc-go" onClick={faire}>
            <span className={`rond ${leConseil.urgent ? 'urgent' : ''}`}>
              {!leger && leConseil.lieu ? <ArrowUp ref={capGuide} size={26} strokeWidth={3.2}/> : <Flag size={23} strokeWidth={2.8}/>}
            </span>
            <span className="texte">
              <small>{leConseil.urgent ? 'URGENT' : dans(['À FAIRE', 'TO DO'])}{!leger && leConseil.lieu && <> · <span ref={metresGuide} className="tabular-nums"/></>}</small>
              <span>{leConseil.lieu ? dans(leConseil.titre) : dans(['Temps libre : voir ma semaine', 'Free time: see my week'])}</span>
            </span>
            <ChevronRight size={24} strokeWidth={3} className="shrink-0"/>
          </button>
          <nav className="cc-dock" aria-label={dans(['Menu de carrière', 'Career menu'])}>
            {([
              [icCarte, ['Carte', 'Map'], () => montrer(), 0],
              [icSemaine, ['Ma semaine', 'My week'], () => setSemaine(true), 0],
              [icAthlete, ['Mon athlète', 'My athlete'], () => setFiche(true), (etatDeSante(a) ? 1 : 0) + (a.apresJeux || !aspiration(a.aspiration) ? 1 : 0)],
              [icTelephone, ['Téléphone', 'Phone'], () => setTel('accueil'), nonLus(a)],
            ] as [string, [string, string], () => void, number][]).map(([img, nom, ouvrir, n]) => (
              <button key={nom[0]} onClick={ouvrir}><img src={img} alt="" /><span>{dans(nom)}</span>{n > 0 && <em>{n}</em>}</button>
            ))}
          </nav>
        </div>}
      </>}
      {enLigne && <Feuille titre={dans(['Joueurs en ligne', 'Players online'])} onFermer={() => setEnLigne(false)}><ListeEnLigne a={a} /></Feuille>}
      {/* LES REGLAGES : tout ce qui n'est pas l'histoire (le temps, la camera, l'image, sortir) */}
      {reglages && !fige && pret && (
        <Feuille titre={dans(['Réglages', 'Settings'])} sous={`${mot('semaine', { n: a.semaine })} · ${dans(nomsSaisons[instant.index])} · ${dans(moments[phaseDuJour.moment])}`} onFermer={() => setReglages(false)}>
          <Reglage titre={dans(['Vitesse du temps', 'Time speed'])} choix={[[0, 'Pause'], [1, '×1'], [3, '×3'], [10, '×10']]} v={vitesse} changer={setVitesse} />
          {!leger && <>
            <Reglage titre={dans(['Caméra', 'Camera'])} choix={[['derriere', dans(['Derrière', 'Behind'])], ['rue', dans(['Rue', 'Street'])], ['dessus', dans(['Dessus', 'Above'])]]} v={vue} changer={setVue} />
            {vue !== 'dessus' ? <Reglage titre={dans(['Quand tu avances, la caméra', 'When you move, the camera'])} choix={[[true, dans(['Te suit', 'Follows you'])], [false, dans(['Reste libre', 'Stays free'])]]} v={suivi} changer={v => { choisirCameraSuit(v); setSuivi(v); }} />
            : <div className="flex gap-2">
              <Bouton className="flex-1 min-h-11 flex items-center justify-center gap-2" onClick={() => ville.current?.tourner(-1)}><RotateCcw size={16}/>{dans(['Tourner', 'Rotate'])}</Bouton>
              <Bouton className="flex-1 min-h-11 flex items-center justify-center gap-2" onClick={() => ville.current?.tourner(1)}>{dans(['Tourner', 'Rotate'])}<RotateCw size={16}/></Bouton>
            </div>}
            <Reglage titre={dans(['Déplacement', 'Movement'])} choix={[[false, dans(['Marcher', 'Walk'])], [true, dans(['Courir', 'Run'])]]} v={course} changer={setCourse} />
          </>}
          {/* 3D ou vue legere : le meme jeu, deux facons de le voir */}
          <Reglage titre={dans(['La ville', 'The town'])} choix={[[false, dans(['En 3D', '3D'])], [true, dans(['Légère, sans 3D', 'Light, no 3D'])]]} v={leger} changer={v => {
            if (v === leger) return;
            setReglages(false); choisirVueLegere(v); setLieu(null); setTel(null); setDedans(null); setVise(null); setProche(null); setLeger(v);
          }} />
          {!leger && <Bouton className="min-h-11 flex items-center justify-between" onClick={() => { setReglages(false); ouvrirGraphismes(); }}><span className="flex items-center gap-2"><SlidersHorizontal size={16}/>{dans(['Graphismes', 'Graphics'])}</span><ChevronRight size={16}/></Bouton>}
          <Bouton className="min-h-11 flex items-center gap-2" onClick={onFermer}><LogOut size={16}/>{dans(['Quitter la carrière (tout est gardé)', 'Leave career (everything is saved)'])}</Bouton>
          <Recommencer onEffacer={onEffacer} />
        </Feuille>
      )}
      {MESURE && pret && !leger && !lieu && !tel && <Mesure ville={ville as React.MutableRefObject<Ville | null>} />}
      {/* le joystick : glisser pour marcher, pousser a fond pour courir */}
      {!leger && !fige && !reglages && pret && <Joystick surDirection={(x, y) => ville.current?.joystick(x, y)} />}
      {a.accompagnant && !fige && !reglages && <button className="cc-compagnon cc-pilule absolute z-[4] !text-[13px]" onClick={()=>setPersonne(a.accompagnant!)}>
        {VOISINS[a.accompagnant].nom} · {Math.floor(a.pasEnsemble??0)} m · {dans(['Parler','Talk'])}
      </button>}
      {defi && ville.current instanceof Ville && <DefiRue ville={ville.current} a={a} id={defi} quitter={()=>{setIgnore(defi);setDefi(null)}}
        enregistrer={()=>{suivreNiveau(a);sauver(a);maj()}}/>}
      {invitation && !leger && !reglages && !fige && pret && (
        <button className="cc-defi absolute z-[4] rounded-full text-[#fff] text-[13px] font-black py-3 px-4"
          onClick={()=>setDefi(invitation.id)}>
          <span>{dans(['Défi','Challenge'])} · {dans(nomsEpreuves[invitation.discipline])}</span> · {dans(['Niv.','Lv.'])} {invitation.niveau}
        </button>
      )}
      {/* a portee de voix (moins de 4 m) : parler sans viser la personne du doigt */}
      <AnimatePresence>{proche && !leger && !reglages && !fige && pret && (
        <motion.button key="parler" initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.9 }} transition={RESSORT.trophee}
                       onClick={() => { setLieu(null); setTel(null); setPersonne(proche); }}
                       className="cc-parler cc-pilule absolute z-[4] !text-[13px]">
          <MessageCircle size={15} /> {dans(['PARLER', 'TALK'])} · {estVoisin(proche)?VOISINS[proche].nom:dans(GENS[proche].nom(a))}
        </motion.button>
      )}</AnimatePresence>

      {/* le telephone : messages, agenda, carriere, classement, banque, contacts, carte */}
      {tel && (
        <Telephone a={a} look={lookPose} secours={<Apercu ap={apparenceDe(a)} haut={Math.round(window.innerHeight * 0.36)} />} attente={a.activite ? `${titreActivite(a.activite.id,a)} · ${compte} s` : undefined} ouvrirVoisin={id=>{setTel(null);setPersonne(id)}} ville={ville.current} depart={tel} nom={l => nomLieu(l, a)} changer={changer}
                   onFermer={() => { sauver(a); setTel(null); }} aller={aller} />
      )}

      {/* le lieu ou l'on vient d'entrer */}
      {lieu && panorama===null && (
        <Feuille titre={nomLieu(lieu, a).toUpperCase()} sous={LIEUX[lieu].vrai} onFermer={() => { sauver(a); setLieu(null); }}>
          {leConseil.lieu === lieu && (
            <div className="rounded-xl px-3 py-2 flex items-center gap-2 text-black" style={{ background: '#F5C542' }}>
              <Navigation size={14} className="shrink-0" />
              <span className="flex flex-col min-w-0">
                <span className="text-[9px] font-black tracking-[0.2em]">{dans(['À FAIRE ICI', 'TO DO HERE'])}</span>
                <span className="text-sm font-black leading-tight">{dans(leConseil.titre)}</span>
              </span>
            </div>
          )}
          {!leger && ['stade','football','stabilise','owens','skate','gymparc','gymnique'].includes(lieu) && <Bouton onClick={()=>setPanorama(.19)}>{dans(['Vue d’ensemble du Parc des sports','Sports park panorama'])}</Bouton>}
          {(lieu === 'gare' || lieu === 'stade') &&
            <DepartCompetition key={lieu} lieu={lieu} a={a} ev={!!ev} leJour={leJour} changer={changer}
              distanceStade={ville.current?.distance('stade') ?? Infinity} />}
          {leger && (()=>{const id=QUARTIER[(Object.keys(LIEUX).indexOf(lieu)+jourDe(a))%QUARTIER.length];return <Bouton onClick={()=>{setLieu(null);setPersonne(id)}}>{dans(['Parler','Talk'])} · {VOISINS[id].nom}</Bouton>})()}
          <Ici a={a} lieu={lieu} parler={p => { setLieu(null); setPersonne(p); }} />
          <LieuVivant a={a} lieu={lieu} ev={!!ev} changer={changer} />
          <DansLeLieu lieu={lieu} a={a} ev={!!ev} leJour={leJour} changer={changer} aller={aller}
                      surSeance={j => intervenant(a).bonus === 20 && a.presentationCoach !== a.semaine ? setRencontre(j) : setSeance(j)} onEffacer={onEffacer}
                      surApparence={ap => changer(() => { a.apparence = ap; ville.current?.habiller(lookDe(ap, true, tenueDuMoment(a, leJour).t)); })} />
        </Feuille>
      )}

      {/* LA CARTE : ou aller et comment, rien d'autre ; les jours sont dans Ma semaine */}
      {carte && (
        <div className="carriere-clair absolute inset-0 z-20 flex flex-col bg-[#EAF4FF]">
          <div className="flex items-center gap-3 pb-2 pt-[max(10px,env(safe-area-inset-top))] pl-[max(12px,env(safe-area-inset-left))] pr-[max(12px,env(safe-area-inset-right))]">
            <button onClick={() => { setVise(null); setCarte(false); }} aria-label={dans(['Retour en ville', 'Back to town'])} className="cc-rond"><ArrowLeft size={21} strokeWidth={3}/></button>
            <h2 className="font-black italic text-2xl flex-1">{dans(['Carte', 'Map'])}</h2>
            <span className="text-sm font-bold tabular-nums">{nomDuJour(aujourdHui)} {horloge(heureDe(a))}</span>
          </div>
          {bloque && <p role="alert" className="px-4 pb-2 text-sm font-bold text-red-400">{dans(['Passage bloqué. Choisis un autre trajet.', 'Path blocked. Choose another route.'])}</p>}
          <div className="flex-1 min-h-0 relative">
            <CarteApp a={a} ville={ville.current} nom={l => nomLieu(l,a)} vise={vise} setVise={v => { setVise(v); setBloque(false); }} aller={aller}/>
          </div>
        </div>
      )}
      {semaine && <SemaineAthlete a={a} look={lookPose} changer={changer} nomLieu={l => nomLieu(l, a)} vers={(_, l) => montrer(l)}
        secours={<Apercu ap={apparenceDe(a)} haut={120} />}
        reprendre={() => { const t = a.tourAttendu; if (t && partirALaCompetition(a, t.epreuve, t.tour)) demanderReouverture(); }}
        competition={() => setDetail('competition')} coach={() => setDetail('coach')} fermer={() => { sauver(a); setSemaine(false); setDetail(null); }} />}
      {semaine && detail && (
        <Feuille titre={detail === 'coach' ? 'Coach' : dans(['Compétition', 'Race'])} onFermer={() => setDetail(null)}>
          {detail === 'coach' ? <><CoachSemaine a={a} />{!a.coach && <p className="text-xs text-white/75">{mot('seul')}</p>}<Rythme a={a} /></>
            : <DetailCompetition a={a} ev={!!ev} changer={changer} vers={montrer} />}
        </Feuille>
      )}
      {fiche && <EcranAthlete nom={a.nom} sous={`${dans([`${a.age ?? 14} ans`, `Age ${a.age ?? 14}`])} · ${a.specialite ? `${a.specialite} m` : mot('polyvalent')}`} look={lookPose}
        secours={<div className="absolute inset-x-0 top-[9vh] landscape:right-1/2"><Apercu ap={apparenceDe(a)} haut={Math.round(window.innerHeight * 0.45)} /></div>}
        qualites={STATS.map(s => ({ nom: mot(s), v: a.stats[s], couleur: COULEUR_CLAIRE[s] }))} fermer={() => { sauver(a); setFiche(false); }}
        sujets={sujetsDe({ a, ev: !!ev, leJour, changer, vers: montrer, classement: () => { setFiche(false); setTel('classement'); } })} />}

      {personne && estVoisin(personne) && <Feuille titre={VOISINS[personne].nom} sous={dans(VOISINS[personne].metier)+' · '+VOISINS[personne].age+dans([' ans',' years old'])} onFermer={()=>setPersonne(null)}>
        <RencontreVoisin a={a} id={personne} changer={changer} partir={()=>{setPersonne(null);setDedans(null);setLieu(null)}}/>
      </Feuille>}
      {personne && !estVoisin(personne) && (
        <Feuille titre={dans(GENS[personne].nom(a)).toUpperCase()} sous={dans(roleDe(a, personne))} onFermer={() => { sauver(a); setPersonne(null); }}>
          <FicheDePersonne a={a} p={personne} ev={!!ev} changer={changer} />
        </Feuille>
      )}

      {rencontre && <RencontreCoach suite={() => {
        a.presentationCoach = a.semaine; sauver(a); setSeance(rencontre); setRencontre(null);
      }}/>}
      {a.activite && !tel && <div className="absolute inset-0 z-[90] bg-[#0B2250]/45 flex items-center justify-center p-3">
        <div className="carriere-clair rounded-3xl bg-[#FFFDF4] text-center w-full max-w-sm max-h-full overflow-auto p-4 flex flex-col gap-3 shadow-xl" role="dialog" aria-labelledby="titre-attente">
          <div className="flex items-center justify-between gap-2">
            <h3 id="titre-attente" className="font-bold text-left">{titreActivite(a.activite.id,a)}</h3>
            <strong className="text-2xl tabular-nums text-emerald-200 whitespace-nowrap">{compte} s</strong>
          </div>
          <progress aria-label={dans(['Temps écoulé', 'Elapsed time'])} className="w-full h-1.5 shrink-0 accent-emerald-400" max={secondesActivite(a.activite.id)} value={Math.max(0, secondesActivite(a.activite.id) - compte)}/>
          <p className="text-xs text-white/80">{dans(['Le temps passe aussi sur ton téléphone et quand tu quittes le jeu.', 'Time keeps running on your phone and while away.'])}</p>
          <Bouton plein className="min-h-11" onClick={() => setTel('accueil')}>{dans(['Ouvrir mon téléphone', 'Open my phone'])}</Bouton>
          <Bouton className="min-h-11" disabled={soldeCarriere(a)<1} onClick={() => terminer(true)}>{dans(['Terminer maintenant','Finish now'])} · 1 B$</Bouton>
          <div className="flex items-center justify-between gap-3 text-xs text-white/80">
            <button className="min-h-10" onClick={() => changer(() => { delete a.activite; })}>{dans(['Annuler sans frais','Cancel for free'])}</button>
            <button className="min-h-10" onClick={onFermer}>{dans(['Fermer la carrière','Leave career'])}</button>
          </div>
        </div>
      </div>}
      {ev && <Dialogue a={a} onRepondu={() => { sauver(a); maj(); }} />}
      {seance && <SeanceJeu jour={seance} a={a} onFin={() => { setSeance(null); suivreNiveau(a); suivreFilieres(a); sauver(a); maj(); }} />}
    </div>,
    document.body,
  );
}

/** Ton corps : l'usure de chaque zone (regles.ts, « le corps »), la charge des sept jours. */
function Corps({ a }: { a: Athlete }) {
  const u = usureDe(a);
  return (
    <Carte titre={dans(['TON CORPS', 'YOUR BODY'])}>
      {ZONES.map(z => {
        const v = Math.round(u[z]), c = v >= SEUIL_BLESSURE - 10 ? '#FF5A5F' : v >= SEUIL_GENE ? '#F5A623' : VERT;
        return (
          <div key={z} className="flex flex-col gap-0.5">
            <span className="flex justify-between text-[10px] font-bold text-white/70"><span>{dans(NOMS_ZONES[z])}</span><span className="tabular-nums">{v} / {SEUIL_BLESSURE}</span></span>
            <Jauge v={v} max={SEUIL_BLESSURE} couleur={c} />
          </div>
        );
      })}
      <p className="text-[10px] text-white/50">{dans(['Séances sur 7 jours', 'Sessions in 7 days'])} : {chargeDe(a)} · {dans(['Fatigue', 'Fatigue'])} {Math.round(a.fatigue)}</p>
    </Carte>
  );
}

/** L'Espace sante : le medecin du sport, l'imagerie a Louviers, le kine, l'osteopathe (sante.ts). */
function EspaceSante({ a, ev, changer }: { a: Athlete; ev: boolean; changer: (f: () => void) => void }) {
  const bulle = a.avisSoin;
  const etat = etatDeSante(a);
  const ex = a.diagnostic && a.blessureType ? EXAMEN[a.blessureType] : null;
  const soin = (s: Soin, titre: [string, string], quoi: [string, string], duree: string) => {
    const refus = soinPossible(a, s), prix = resteACharge(a, s);
    return (
      <div className="flex items-center gap-2">
        <span className="flex-1 min-w-0 flex flex-col">
          <span className="text-xs font-black">{dans(titre)}</span>
          <span className="text-[10px] text-white/55">{dans(quoi)} · {duree} · {secondesActivite(s)} s · {prix ? `${prix} BC` : dans(['pris en charge', 'covered'])}</span>
          {refus && <span className="text-[10px] text-amber-300/80">{dans(refus)}</span>}
        </span>
        <Bouton plein={s === conseille} disabled={!!refus || ev} onClick={() => changer(() => { commencerActivite(a,s); })}>{dans(['OK', 'GO'])}</Bouton>
      </div>
    );
  };
  // un seul bouton vert : le soin utile maintenant
  const conseille = (a.blessure > 0 && !a.diagnostic) || certificatRequis(a) ? 'medecin' : ex ? ex : 'kine';
  const kineRefus = a.kine ? 'fait' : a.argent < prixDuKine(a) ? 'argent' : null;
  return (
    <>
      {etat ? (
        <div className={`rounded-2xl p-3 ${etat.grave ? 'bg-red-500/15 border border-red-400/40' : 'bg-amber-400/10 border border-amber-300/30'}`}>
          <p className="text-sm font-black">{dans(etat.titre)}</p>
          {etat.detail && <p className="text-[11px] text-white/70">{dans(etat.detail)}</p>}
        </div>
      ) : <p className="text-xs text-white/70">{dans(['Tout va bien. Un suivi régulier évite les blessures.', 'All good. Regular check-ups prevent injuries.'])}</p>}
      {bulle && <div className="rounded-2xl bg-[#fff] text-[#10251C] px-3 py-2 text-sm font-semibold leading-snug">{dans(bulle)}</div>}
      <Corps a={a} />
      <Carte titre={dans(['SOIGNANTS', 'CARE'])}>
        {soin('medecin', ['Médecin du sport', 'Sports doctor'], ['Diagnostic, examens, certificat médical', 'Diagnosis, scans, medical certificate'], '40 min')}
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-xs font-black">{dans(['Kiné', 'Physio'])}</span>
            <span className="text-[10px] text-white/55">{dans(['Massage, rééducation : fatigue −25, une semaine d’arrêt de moins', 'Massage, rehab: fatigue −25, one week less out'])} · 45 min · {secondesActivite('kine')} s · {prixDuKine(a)} BC {prixDuKine(a) < KINE ? dans([` (catégorie ${statutDe(a)} : le reste est payé)`, ` (category ${statutDe(a)}: the rest is covered)`]) : ''}</span>
            {kineRefus && <span className="text-[10px] text-amber-300/80">{kineRefus === 'fait' ? dans(['Déjà vu cette semaine', 'Already seen this week']) : dans(['Pas assez d’argent', 'Not enough money'])}</span>}
          </span>
          <Bouton plein={conseille === 'kine'} disabled={!!kineRefus || ev} onClick={() => changer(() => { commencerActivite(a,'kine'); })}>{dans(['OK', 'GO'])}</Bouton>
        </div>
        {soin('osteo', ['Ostéopathe', 'Osteopath'], ['Soulage une gêne et la fatigue, non remboursé', 'Eases a niggle and fatigue, not reimbursed'], '50 min')}
      </Carte>
      {ex && (
        <Carte titre={dans(['IMAGERIE · CLINIQUE DE LOUVIERS', 'IMAGING · LOUVIERS CLINIC'])}>
          {ex === 'irm'
            ? soin('irm', ['IRM', 'MRI'], ['Le grade de la lésion, la vraie durée d’arrêt', 'The injury grade, the real time out'], dans(['3 h avec le bus', '3 h by bus']))
            : soin('radio', ['Radiographie', 'X-ray'], ['Écarter une fracture', 'Rule out a fracture'], dans(['3 h avec le bus', '3 h by bus']))}
        </Carte>
      )}
    </>
  );
}

/** Qui est la, dans ce lieu, en ce moment. */
/** LA PIECE DU BATIMENT (interieur.ts) : on y marche, on touche un meuble ou quelqu'un ; la porte ramene en ville. */
function Piece({ figee, lieu, titre, look, nuit, gens, ouvrir, parler, sortir }: {
  figee?: boolean; lieu: Lieu; titre: string; look: any; nuit: boolean; gens: { id: string; nom: string; lieu: Lieu; look: any }[];
  ouvrir: (m?: Meuble) => void; parler: (id: string) => void; sortir: () => void;
}) {
  const hote = useRef<HTMLDivElement>(null);
  const piece = useRef<Interieur | null>(null);
  const rappels = useRef({ ouvrir, parler, sortir }); rappels.current = { ouvrir, parler, sortir };
  useEffect(() => {
    if (!hote.current) return;
    const p = new Interieur(hote.current, look, nuit, {
      amenagement: AMENAGEMENT[lieu], gens,
      surMeuble: m => (m === 'porte' ? rappels.current.sortir() : rappels.current.ouvrir(m)),
      surPersonne: id => rappels.current.parler(id),
    });
    piece.current = p;
    return () => { p.detruire(); piece.current = null; };
  }, []);
  // l'heure tourne : qui arrive, qui s'en va (gens.ts, ouEst)
  const presents = gens.map(g => g.id).join();
  // une seance par-dessus : la piece s'arrete de rendre, la seance a le telephone pour elle
  useEffect(() => { piece.current?.pause(!!figee); }, [figee]);
  useEffect(() => { piece.current?.majGens(gens); }, [presents]);
  // le miroir, la garde-robe : l'athlete se change sans sortir
  const habit = JSON.stringify(look);
  useEffect(() => { piece.current?.habiller(look); }, [habit]);
  return (
    <div className="absolute inset-0 z-[5] bg-[#CFE6FF]">
      <div ref={hote} className="absolute inset-0 overflow-hidden isolate" />
      <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-2 p-3 pt-[max(env(safe-area-inset-top),0.75rem)] pointer-events-none">
        <span className="cc-pilule min-w-0"><span className="truncate">{titre}</span></span>
        <span className="flex gap-1.5 pointer-events-auto">
          <button onClick={() => ouvrir()} className="cc-pilule">{dans(['Que faire ici ?', 'What’s here?'])}</button>
          <button onClick={sortir} className="cc-pilule">{dans(['Sortir', 'Leave'])}</button>
        </span>
      </div>
      <p className="absolute inset-x-0 bottom-3 text-center text-[13px] font-bold text-white [text-shadow:0_1px_6px_#000] px-4 pointer-events-none">{dans(['Touche un meuble ou quelqu’un. La porte verte ramène en ville.', 'Tap furniture or someone. The green door takes you back to town.'])}</p>
    </div>
  );
}

/** LE LIEU VIVANT (lieux.ts) : la phrase du jour, les athletes croises, les coins d'un toucher. */
function LieuVivant({ a, lieu, ev, changer }: { a: Athlete; lieu: Lieu; ev: boolean; changer: (f: () => void) => void }) {
  const phrase = phraseDuJour(a, lieu), la = athletesPresents(a, lieu);
  const coins = (COINS[lieu] || []).filter(() => !lieu.startsWith('club_') || lieuDuClub(a) === lieu);
  if (!phrase && !la.length && !coins.length) return null;
  const total = la.reduce((n, g) => n + g.n, 0);
  return (
    <>
      {phrase && <p className="text-xs italic text-white/75 leading-snug">« {dans(phrase)} »</p>}
      {la.length > 0 && (
        <p className="text-[11px] text-white/60 flex items-start gap-1.5">
          <Users size={12} className="shrink-0 mt-0.5" />
          <span>{dans([`${total} athlète${total > 1 ? 's' : ''} : `, `${total} athlete${total > 1 ? 's' : ''}: `])}{la.map(g => `${g.n} ${dans(g.quoi)}`).join(' · ')}</span>
        </p>
      )}
      {coins.length > 0 && <Actions a={a} lieu={lieu} ids={coins} ev={ev} changer={changer} titre={['LES COINS', 'THE SPOTS']} />}
    </>
  );
}

function Ici({ a, lieu, parler }: { a: Athlete; lieu: Lieu; parler: (p: Personne) => void }) {
  const la = PERSONNES.filter(p => ouEst(a, p) === lieu);
  if (!la.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      <span className="text-[10px] font-black tracking-widest text-white/50">{dans(['ICI', 'HERE'])}</span>
      {la.map(p => (
        <button key={p} onClick={() => parler(p)} className="rounded-full bg-[#fff] text-[#0B2250] shadow px-2.5 py-1 text-[11px] font-black">
          {dans(GENS[p].nom(a))} · {dans(['parler', 'talk'])}
        </button>
      ))}
    </div>
  );
}

/** La jauge d'une relation, de -100 a 100, avec son mot. */
function Lien({ v }: { v: number }) {
  const c = v < -15 ? '#FF5A5F' : v < 15 ? '#B9C2C9' : v < 50 ? '#7BD88F' : VERT;
  return (
    <div className="flex flex-col gap-0.5">
      <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
        <div className="absolute inset-y-0 rounded-full" style={{ left: `${Math.min(50, 50 + v / 2)}%`, width: `${Math.abs(v) / 2}%`, background: c }} />
      </div>
      <span className="text-[10px] font-bold" style={{ color: lisible(c) }}>{dans(etiquette(v))} · {v > 0 ? '+' : ''}{v}</span>
    </div>
  );
}

/** La fiche d'une personne : la relation, ce qu'elle dit, ce qu'on peut faire avec elle. */
function FicheDePersonne({ a, p, ev, changer }: { a: Athlete; p: Personne; ev: boolean; changer: (f: () => void) => void }) {
  const [bulle, setBulle] = useState<[string, string] | null>(null);
  return (
    <>
      <Lien v={lienDe(a, p)} />
      {bulle && (
        <div className="relative rounded-2xl bg-[#fff] text-[#10251C] px-3 py-2 text-sm font-semibold leading-snug shadow-lg">
          {dans(bulle)}
          <span className="absolute -top-1.5 left-6 w-3 h-3 rotate-45 bg-[#fff]" />
        </div>
      )}
      <Carte titre={dans(['INTERAGIR', 'INTERACT'])} icone={MessageCircle}>
        {interactionsAvec(p).map(i => {
          const refus = i.possible?.(a, p);
          return (
            <button key={i.id} disabled={!!refus || ev}
                    onClick={() => changer(() => { const r = interagir(a, p, i.id); setBulle(r.replique || r.refus || null); })}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left disabled:opacity-40 hover:enabled:bg-white/10">
              <span className="flex flex-col">
                <span className="text-xs font-black">{dans(i.texte)}</span>
                {refus && <span className="text-[10px] text-amber-300/80">{dans(refus)}</span>}
              </span>
              <span className="text-[10px] text-white/50 shrink-0">{i.duree} min</span>
            </button>
          );
        })}
      </Carte>
    </>
  );
}

/** Tes proches : les relations, et ou chacun se trouve en ce moment. */
function Proches({ a }: { a: Athlete }) {
  return (
    <Carte titre={dans(['TES PROCHES', 'YOUR PEOPLE'])} icone={Users}>
      {PERSONNES.filter(p => (p !== 'coach' && p !== 'partenaire') || a.club).map(p => {
        const l = ouEst(a, p);
        return (
          <div key={p} className="flex flex-col gap-0.5">
            <span className="flex justify-between gap-2 text-xs">
              <b>{dans(GENS[p].nom(a))}</b>
              <span className="text-[10px] text-white/50">{l ? nomLieu(l as Lieu) : dans(['ailleurs', 'elsewhere'])}</span>
            </span>
            <Lien v={lienDe(a, p)} />
          </div>
        );
      })}
    </Carte>
  );
}

/** Une feuille qui monte du bas de l'ecran. */
function Feuille({ titre, sous, onFermer, children }: { titre: string; sous?: string; onFermer: () => void; children: React.ReactNode }) {
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 flex justify-center px-[max(env(safe-area-inset-left),0.5rem)] pr-[max(env(safe-area-inset-right),0.5rem)] pb-[max(env(safe-area-inset-bottom),0.5rem)]">
      <motion.div {...PANNEAU} className="w-full max-w-lg max-h-[68vh] [@media(max-height:520px)]:max-h-[92dvh] overflow-y-auto rounded-[26px] p-3 flex flex-col gap-2 shadow-2xl carriere-clair bg-gradient-to-b from-[#EAF4FF] to-[#CFE6FF]">
        <div className="flex items-start justify-between gap-2 sticky -top-3 -mx-3 px-3 pt-3 pb-1 -mt-3 z-10 rounded-t-[26px] bg-[#EAF4FF]">
          <div className="min-w-0">
            <h3 className="font-black italic text-xl leading-tight">{titre}</h3>
            {sous && <p className="text-xs font-bold text-white/70">{sous}</p>}
          </div>
          <button onClick={onFermer} aria-label={mot('fermer')} className="p-3 -m-1.5 text-white/70 hover:text-white"><X size={18} /></button>
        </div>
        {children}
      </motion.div>
    </div>
  );
}

function DepartCompetition({ a, lieu, distanceStade, leJour, ev, changer }: {
  a: Athlete; lieu: 'stade' | 'gare'; distanceStade: number; leJour: boolean; ev: boolean; changer: (f: () => void) => void;
}) {
  const [epreuve, setEpreuve] = useState<Epreuve>(a.specialite || '100');
  const [voyage, setVoyage] = useState<'bus' | 'voiture' | null>(null);
  const [erreur, setErreur] = useState(false);
  const parti = useRef(false);
  const reprise = a.tourAttendu?.semaine === a.semaine ? a.tourAttendu : null;
  const ep = reprise?.epreuve || a.specialite || epreuve;
  const transports = transportsCompetition(a.club, lieu, distanceStade);
  const titre = leJour || reprise ? mot(COMPETITIONS[a.niveau].cle) : dans(meetingDe(a));
  const cout = leJour ? coutDuDeplacement(a, a.niveau) : coutDuMeeting(a);
  const refus = leJour ? null : meetingPossible(a, false);
  const certificat = leJour && certificatRequis(a);
  const {solidaire} = billetCourse(a, cout);
  const bloque = ev || !!refus || a.blessure > 0 || certificat;

  // Le jeu débite et démarre la course une seule fois, à la fin du trajet ou sur « Passer ».
  function courir() {
    if (parti.current) return;
    parti.current = true;
    if (leJour || reprise ? partirALaCompetition(a, ep) : partirAuMeeting(a, ep)) {
      demanderReouverture();
    } else {
      parti.current = false;
      setVoyage(null);
      setErreur(true);
    }
  }

  if (reprise) return <Bouton plein disabled={ev || a.blessure > 0} onClick={courir}>
    {dans(['Reprendre la compétition', 'Resume competition'])} · {reprise.tour === 'demie' ? dans(['Demi-finale','Semi-final']) : dans(['Finale','Final'])} · {ep} m
  </Bouton>;
  if (!leJour && (jourDe(a) !== DIMANCHE || a.niveau < 1)) return (
    <p className="text-xs text-white/70">{dans([
      'Le jour de la compétition, rejoins le stade pour partir en voiture ou avec le bus de ton club. Le train part de la gare.',
      'On race day, head to the stadium for a car or your team bus. Trains leave from the station.',
    ])}</p>
  );
  return (
    <Carte titre={mot('competition')} icone={Trophy}>
      <span className="font-black text-sm">{titre} · {ep} m</span>
      {!leJour && <span className="text-xs text-white/70">{dans(['Meeting facultatif · Compte pour ton record, sans qualification.', 'Optional meet · Counts for your PB, no qualification.'])}</span>}
      {certificat && <p className="text-xs text-amber-300">{dans(['Passe d’abord à l’Espace santé pour ton certificat médical.', 'Get a medical certificate at the health centre first.'])}</p>}
      {leJour && a.blessure > 0 && <p className="text-xs text-amber-300">{dans(['Blessure en cours', 'Injured'])}</p>}
      {refus && <p className="text-xs text-amber-300">{dans(refus)}</p>}
      {!bloque && <>
        {!a.specialite && <div className="flex gap-2">{EPREUVES.map(e => <Bouton key={e} plein={epreuve === e} onClick={() => setEpreuve(e)} className="flex-1">{e} m</Bouton>)}</div>}
        <Actions a={a} lieu={lieu} ids={['echauffement']} ev={ev} changer={changer} />
        <p className="text-[11px] text-white/65">{a.echauffe ? dans(['Échauffé·e, prêt·e à courir.', 'Warmed up and ready.']) : dans(['Sans échauffement, le risque de claquage monte.', 'Without a warm-up, the risk of a strain goes up.'])}</p>
      </>}
      {solidaire ? <div className="rounded-xl border border-emerald-300/30 bg-emerald-300/10 px-3 py-2 text-xs">
        <strong className="text-emerald-200">{dans(['Trajet solidaire · Gratuit', 'Travel assistance · Free'])}</strong>
        <p className="mt-1 text-white/85">{dans([
          `Le trajet de ${cout} B$ est pris en charge. Choisis ton transport, tu gardes tes ${soldeCarriere(a)} B$.`,
          `Your ${cout} B$ fare is covered. Choose a ride and keep your ${soldeCarriere(a)} B$.`,
        ])}</p>
      </div> : <p className="text-xs text-white/75">{cout === 0 ? mot('paye') : mot('deplacement', { n: cout })}</p>}
      <div className="flex flex-wrap gap-2">
        {transports.map((mode, i) => {
          const Icone = mode === 'bus' ? BusFront : mode === 'train' ? TrainFront : Car;
          return <Bouton key={mode} plein={i === 0} className="flex-1 min-h-11" disabled={bloque}
            onClick={() => mode === 'train' ? courir() : setVoyage(mode)}>
            <span className="inline-flex items-center gap-2"><Icone size={16}/>
              {mode === 'bus' ? dans(['Bus du club', 'Team bus']) : mode === 'train' ? dans(['Prendre le train', 'Take the train']) : dans(['Voiture', 'Car'])}
            </span>
          </Bouton>;
        })}
        {leJour && <Bouton disabled={ev} onClick={() => changer(() => forfait(a))}>{mot('forfait')}</Bouton>}
      </div>
      {erreur && <p role="alert">{dans(['Départ indisponible. Vérifie le calendrier.', 'Departure unavailable. Check your schedule.'])}</p>}
      {voyage && <TrajetCompetition date={a} mode={voyage} club={a.club ? nomDuClub(a.club, mot(a.club)) : ''}
        course={titre + ' · ' + ep + ' m'} onFin={courir} />}
    </Carte>
  );
}

/** Ce qu'on fait dans chaque lieu. */
function DansLeLieu({ lieu, a, ev, leJour, changer, aller, surSeance, onEffacer, surApparence }: {
  lieu: Lieu; a: Athlete; ev: boolean; leJour: boolean;
  changer: (f: () => void) => void; aller: (l: Lieu) => void; surSeance: (j: Jour) => void;
  onEffacer: () => void; surApparence: (ap: Apparence) => void;
}) {
  const [efface, setEfface] = useState(false);

  const [miroir, setMiroir] = useState(false);
  const club = lieuDuClub(a);
  // les seances de la semaine qui se font ICI
  const seancesIci = JOURS.filter(j => {
    const l = lieuDeLExercice(a, exerciceDuJour(a, j));
    return l === lieu || (lieu === club && (l === 'club_quartier' || l === 'club_horizon'));
  });
  const ailleurs = JOURS.filter(j => !seancesIci.includes(j));

  const Seances = () => (
    <Carte titre={dans(['S’ENTRAÎNER ICI', 'TRAIN HERE'])} icone={Flag}>
      <CoachSemaine a={a}/>
      {a.gene && a.blessure === 0 && (
        <p className="text-[11px] text-amber-300/90">⚠ {dans(BLESSURES[a.gene].gene)} {dans(NOMS_ZONES[a.gene as Zone])} : {Math.round(usureDe(a)[a.gene as Zone])} / {SEUIL_BLESSURE}. {dans(['Une séance qui les sollicite peut casser. Le kiné, l’ostéo et le sommeil font redescendre.', 'A session that loads them may break them. Physio, osteo and sleep bring it down.'])}</p>
      )}
      {seancesIci.map(j => {
        const raison = seancePossible(a, j);
        return (
          <div key={j} className="flex items-center gap-2">
            <span className="w-1 self-stretch rounded-full" style={{ background: COULEUR[SEANCES[j].stat] }} />
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="text-[10px] font-black tracking-widest text-white/70">{mot(j)} · {dans(EXOS[exerciceDuJour(a, j)].nom).toUpperCase()}</span>
              <span className="text-xs text-white/80 truncate">{seanceDuJour(a, j)}</span>
            </span>
            {raison
              ? <span className="text-[10px] font-black tracking-widest text-white/40">{raison === 'faite' ? mot('faite') : raison === 'blesse' ? mot('blesse') : mot('pris')}</span>
              : <Bouton plein={j === seancesIci.find(x => !seancePossible(a, x))} disabled={ev} onClick={() => surSeance(j)}>{mot('sentrainer')}</Bouton>}
          </div>
        );
      })}
    </Carte>
  );

  const Programme = () => (
    <Carte titre={dans(['LE PROGRAMME DE LA SEMAINE', 'THIS WEEK’S PLAN'])} icone={Flag}>
      {!a.coach && <p className="text-[11px] text-white/50">{mot('seul')}</p>}
      {JOURS.map(j => {
        const l = lieuDeLExercice(a, exerciceDuJour(a, j)) as Lieu;
        const fait = a.faites.includes(j);
        return (
          <button key={j} disabled={fait} onClick={() => aller(l)} className="flex items-center gap-2 text-left disabled:opacity-40">
            <span className="w-1 self-stretch rounded-full" style={{ background: COULEUR[SEANCES[j].stat] }} />
            <span className="flex-1 min-w-0 text-xs"><b>{mot(j)}</b> · {dans(EXOS[exerciceDuJour(a, j)].nom)}</span>
            <span className="text-[10px] font-black tracking-widest" style={{ color: fait ? undefined : VERT_T }}>{fait ? mot('faite') : `${nomLieu(l)} ›`}</span>
          </button>
        );
      })}
    </Carte>
  );

  const activite = sortie(lieu);
  if (activite && balade(lieu)) return <>
    <p className="text-sm text-white/80">{dans(['Fin de la balade. Tu es de retour au point de départ.', 'Walk complete. You’re back at the starting point.'])}</p>
    <Bouton disabled={ev} onClick={() => aller(lieu)}>{dans(['Refaire la balade', 'Walk again'])}</Bouton>
    {lieu === 'deuxRives' && <Bouton onClick={() => aller('gare')}>{nomLieu('gare')}</Bouton>}
  </>;
  if (activite) {
    const culture = activite.famille === 'culture';
    const repos = a.blessure > 0 && ['city','stabilise','tennis','gymnique','gymparc','jardin','allais','lagrange','plaine','fitness','paintball'].includes(lieu);
    return <>
      <p className="text-xs text-white/75">{culture ? dans(['Sortie culturelle','Culture']) : dans(['Sortie sportive','Sport'])} · {activite.minutes} min · {secondesActivite('sortie:'+lieu)} s</p>
      {a.accompagnant && <p className="text-xs font-bold text-emerald-300">{dans(['Avec','With'])} {VOISINS[a.accompagnant].nom}</p>}
      <Bouton plein disabled={ev} onClick={() => changer(() => {
        commencerActivite(a,'sortie:'+lieu);
       })}>{repos ? dans(['Regarder les autres pendant ta convalescence','Watch while recovering']) : dans(activite.action)}</Bouton>
    </>;
  }
  switch (lieu) {
    case 'maison': return (
      <>
        <p className="text-xs text-white/70">{etape(a) === 'adulte'
          ? dans([`Ton appartement. Le loyer (${LOYER} BC) tombe le dimanche soir, quand la semaine tourne.`, `Your flat. Rent (${LOYER} BC) is due on Sunday night, when the week turns.`])
          : dans(['Ta chambre, ton lit, le frigo des parents. Dormir le dimanche soir fait tourner la semaine.', 'Your room, your bed, your parents’ fridge. Sleeping on Sunday night turns the week.'])}</p>
        {leJour && <p className="text-[11px] text-amber-300/80">{dans(['Aujourd’hui, c’est la compétition : passe au stade ou à la gare avant de te coucher.', 'Today is race day: go to the stadium or station before bed.'])}</p>}
        <Actions a={a} lieu="maison" ev={ev} changer={changer} />
        <Programme />
        <Proches a={a} />
        <Carte><Barres a={a} /></Carte>
        <Bouton onClick={() => setMiroir(m => !m)}>{dans(['LE MIROIR · CHANGER DE STYLE', 'THE MIRROR · CHANGE STYLE'])}</Bouton>
        {miroir && <ChoixApparence ap={apparenceDe(a)} onChange={surApparence} />}
        {miroir && <GardeRobe a={a} changer={changer} />}
        {a.palmares.length > 0 && (
          <Carte titre={mot('palmares')} icone={Trophy}>
            {a.palmares.slice(0, 6).map((p, i) => (
              <p key={i} className="text-xs text-white/75 flex justify-between gap-2">
                <span className="truncate">{p.meeting ?? mot(COMPETITIONS[p.niveau].cle)} · {libelleEpreuve(p.epreuve)}</span>
                <span className="tabular-nums shrink-0">{p.chrono === null ? mot('faux') : `${mot('place', { o: ordPlace(p.place) })} · ${p.chrono.toFixed(2)}`}</span>
              </p>
            ))}
          </Carte>
        )}
        {a.journal.length > 0 && (
          <Carte titre={mot('journal')} icone={BookOpen}>
            {a.journal.slice(0, 8).map((l, i) => (
              <p key={i} className="text-[11px] text-white/60 leading-snug"><span className="text-white/35 tabular-nums">S{l.s} · </span>{dans([l.fr, l.en])}</p>
            ))}
          </Carte>
        )}
        <div className="flex items-center justify-center gap-2 pt-1 text-[11px] text-white/45">
          {!efface ? <button onClick={() => setEfface(true)} className="underline">{mot('recommencer')}</button> : <>
            <span>{mot('sur')}</span>
            <button onClick={onEffacer} className="font-black text-red-400">{mot('oui')}</button>
            <button onClick={() => setEfface(false)} className="font-black text-white/70">{mot('non')}</button>
          </>}
        </div>
      </>
    );

    case 'gare': return leJour ? null : (
      <Bouton disabled={ev} onClick={() => aller('deuxRives')}>{dans(['Balade à pied · Les deux rives de l’Eure', 'Walk · Both banks of the Eure'])}</Bouton>
    );

    case 'kine': return <EspaceSante a={a} ev={ev} changer={changer} />;

    case 'parc': case 'piscine': return (
      <>
        {lieu === 'parc' && seancesIci.length > 0 && <Seances />}
        {lieu === 'parc' && <Actions a={a} lieu="parc" ev={ev} changer={changer} />}
        <p className="text-xs text-white/70">{lieu === 'parc'
          ? dans(['Un footing léger autour du lac : le corps récupère, la tête aussi.', 'An easy jog round the lake: the body recovers, and the mind.'])
          : dans(['Quelques longueurs souples à la piscine Alice Milliat : la récupération active des sprinteurs.', 'A few easy lengths at the Alice Milliat pool: the sprinter’s active recovery.'])}</p>
        <Bouton plein={lieu !== 'parc' || !seancesIci.some(j => !seancePossible(a, j))} className="py-3" disabled={!!a.footing || a.blessure > 0 || ev} onClick={() => changer(() => { commencerActivite(a, lieu==='parc'?'footing':'natation'); })}>
          {a.footing ? dans(['DÉJÀ FAIT CETTE SEMAINE', 'ALREADY DONE THIS WEEK']) : lieu === 'parc' ? dans(['FOOTING DE RÉCUPÉRATION', 'RECOVERY JOG']) : dans(['NAGER POUR RÉCUPÉRER', 'SWIM TO RECOVER'])}{!a.footing && ' · '+secondesActivite('footing')+' s'}
        </Bouton>
      </>
    );

    case 'boutique': return (
      <Carte titre={mot('boutique')} icone={ShoppingBag}>
        {/* LES VETEMENTS : ce qu'on n'a pas encore, pour son corps (garde-robe.ts) */}
        {TENUES.filter(t => t.prix > 0 && (!t.pour || t.pour === apparenceDe(a).corps) && !gardeDe(a).possede.includes(t.id)).map(t => (
          <div key={t.id} className="flex items-center gap-2">
            <Pastilles t={t} />
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="text-xs font-black">{dans(t.nom)}</span>
              <span className="text-[10px] text-white/55">{dans(MOMENTS.find(x => x[0] === t.moment)![1])}</span>
            </span>
            <Bouton disabled={a.argent < t.prix} onClick={() => changer(() => { payer(a, -t.prix, t.nom[0], t.nom[1]); gardeDe(a).possede.push(t.id); })}>{t.prix} BC</Bouton>
          </div>
        ))}
        {/* le velo : traverser Val-de-Reuil en quelques minutes, sans ticket (telephone.ts, trajet) */}
        <div className="flex items-center gap-2">
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-xs font-black">{dans(['Vélo de ville', 'City bike'])}</span>
            <span className="text-[10px] text-white/55">{dans(['Les trajets 3 fois plus vite qu’à pied, gratuits', 'Trips 3× faster than walking, free'])}</span>
          </span>
          {a.velo
            ? <span className="text-[10px] font-black tracking-widest" style={{ color: VERT_T }}>{mot('possede')}</span>
            : <Bouton disabled={a.argent < PRIX_VELO} onClick={() => changer(() => { payer(a, -PRIX_VELO, 'Vélo', 'Bike'); a.velo = true; })}>{PRIX_VELO} BC</Bouton>}
        </div>
        <ListeMateriel a={a} changer={changer} />
      </Carte>
    );

    case 'marche': case 'livraison': case 'babysitting': {
      const b = BOULOTS.find(x => x.id === BOULOT_DU_LIEU[lieu])!;
      const pris = boulotFait(a, b.id) || (a.boulots?.length || 0) >= BOULOTS_PAR_SEMAINE;
      return (
        <>
        <Actions a={a} lieu={lieu} ev={ev} changer={changer} />
        <Carte titre={mot('boulots')} icone={Briefcase}>
          <span className="text-sm font-black">{mot(b.id)}</span>
          <span className="text-[11px] text-white/60">{Math.round(DUREE_BOULOT[b.id] / 60)} h · {secondesActivite('boulot:'+b.id)} s · +{paieDu(a, b)} BC · {mot('fatigue').toLowerCase()} +{b.fatigue}{b.prend ? ` · ${mot('prend_samedi')}` : ''}</span>
          <Bouton plein disabled={pris || ev || (!!b.prend && a.faites.includes(b.prend))} onClick={() => changer(() => { commencerActivite(a,'boulot:'+b.id); })}>
            {boulotFait(a, b.id) ? mot('boulot_pris') : pris ? dans(['Deux boulots cette semaine', 'Two jobs this week']) : dans(['TRAVAILLER', 'WORK'])}
          </Bouton>
        </Carte>
        </>
      );
    }

    case 'club_quartier': case 'club_horizon': {
      const membre = club === lieu;
      return (
        <>
          {membre && seancesIci.length > 0 && <Seances />}
          {membre && <Actions a={a} lieu="club" ev={ev} changer={changer} />}
          <Carte titre={mot('club')} icone={Users}>
            {membre ? (
              <>
                <p className="text-xs flex items-center gap-2">
                  {a.club === 'quartier' && logoDuClub() && <img src={logoDuClub()!} alt="" className="h-8 w-auto" />}
                  {nomDuClub(a.club!, mot(a.club!))} · {mot(a.coach || '')}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['coach', 'club', 'rival'] as const).map(k => (
                    <div key={k} className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-bold text-white/60">{mot(`rel_${k}`)} {a.relations[k] > 0 ? '+' : ''}{a.relations[k]}</span>
                      <Jauge v={a.relations[k] + 100} max={200} couleur={a.relations[k] >= 0 ? VERT : '#FF5A5F'} />
                    </div>
                  ))}
                </div>
              </>
            ) : <p className="text-xs text-white/60">{a.club ? dans(['Ce n’est pas ton club. On te regarde passer.', 'Not your club. They watch you go by.']) : dans(['Pas encore de licence ici. Les entraîneurs viendront peut-être te voir après une course.', 'No licence here yet. The coaches may come and find you after a race.'])}</p>}
            <p className="flex flex-wrap gap-x-3 text-[11px] text-white/60">
              <span className="flex items-center gap-1"><Star size={11} /> {mot('reputation', { n: a.reputation })}</span>
              <span className="flex items-center gap-1"><Smartphone size={11} /> {mot('abonnes', { n: a.abonnes })}</span>
              {a.sponsors.length > 0 && <span>{mot('sponsors', { n: a.sponsors.length })}</span>}
            </p>
          </Carte>
          {membre && <CarteFiliereClub a={a} />}
        </>
      );
    }

    case 'stade': case 'cote': return (
      <>
        <p className="text-xs text-white/70">{lieu === 'stade'
          ? dans(['La piste rouge de huit couloirs, la halle couverte pour l’hiver. C’est ici qu’on devient sprinteur.', 'The red eight-lane track, the indoor hall for winter. This is where you become a sprinter.'])
          : dans(['Depuis la route de la Lisière, rejoins la grande montée de la forêt de Bord, aux Damps.', 'Head from Route de la Lisière to the long climb in Bord Forest, Les Damps.'])}</p>
        {seancesIci.length ? <Seances /> : <p className="text-[11px] text-white/50">{dans(['Aucun entraînement ici cette semaine.', 'No training here this week.'])}</p>}
        {ailleurs.length > 0 && <Programme />}
      </>
    );

    case 'college': return (
      <>
        <p className="text-xs text-white/70">{etape(a) === 'college' ? dans(['Les cours, les copains, le prof d’EPS qui t’a repéré. Il te suit de loin.', 'Classes, friends, the PE teacher who spotted you. He keeps an eye on you.']) : dans(['Ton ancien collège. Les souvenirs du cross de sixième.', 'Your old secondary school. Memories of the year-7 cross-country.'])}</p>
        <Actions a={a} lieu="college" ev={ev} changer={changer} />
        {etape(a) === 'college' && <p className="text-[11px] text-white/60">{dans(['Bulletin', 'Report card'])} · {Math.round(a.ecole ?? 60)} / 100</p>}
        {a.objectif && <p className="text-[11px] text-white/60">{mot('objectif', { o: mot(COMPETITIONS[NIVEAU_OBJECTIF[a.objectif]].cle) })} · {mot('assiduite', { f: a.assiduite.faites, p: a.assiduite.proposees })}</p>}
        <Carte><Barres a={a} /></Carte>
      </>
    );

    case 'lycee': return (
      <>
        <p className="text-xs text-white/70">{etape(a) === 'lycee'
          ? dans(['Ton lycée. Les horaires aménagés pour les sportifs, ça se demande à Mme Sarr.', 'Your high school. Adjusted timetables for athletes can be asked of Ms Sarr.'])
          : etape(a) === 'college' ? dans(['Le lycée Marc Bloch t’attend en seconde.', 'Marc Bloch high school awaits you in year 10.']) : dans(['Ton ancien lycée.', 'Your old high school.'])}</p>
        <Actions a={a} lieu="lycee" ev={ev} changer={changer} />
        {etape(a) === 'lycee' && <p className="text-[11px] text-white/60">{dans(['Bulletin', 'Report card'])} · {Math.round(a.ecole ?? 60)} / 100</p>}
      </>
    );

    case 'travail': return (
      <>
        <p className="text-xs text-white/70">{etape(a) === 'adulte'
          ? dans(['La zone d’activité des Lacs : ton boulot de la semaine, de 9 h à 17 h. Il paie le loyer ; il te laisse les soirs pour t’entraîner.', 'The Les Lacs business park: your weekday job, 9 am to 5 pm. It pays the rent and leaves your evenings for training.'])
          : dans(['Des entrepôts, des bureaux. Pas encore pour toi.', 'Warehouses, offices. Not for you yet.'])}</p>
        <Actions a={a} lieu="travail" ev={ev} changer={changer} />
        {etape(a) === 'adulte' && <CarteMetier a={a} />}
      </>
    );

    case 'parents': return (
      <>
        <p className="text-xs text-white/70">{dans(['La maison de ton enfance. Il y a toujours une assiette pour toi.', 'Your childhood home. There’s always a plate for you.'])}</p>
        <Actions a={a} lieu="parents" ev={ev} changer={changer} />
      </>
    );

    case 'mairie': return (
      <>
        <p className="text-xs text-white/70">{dans(['La ville suit ses sportifs. Un bon palmarès et on parle de toi aux trophées des sports.', 'The town follows its athletes. A good record and you’ll be named at the sports awards.'])}</p>
        <p className="flex flex-wrap gap-x-3 text-[11px] text-white/60"><span className="flex items-center gap-1"><Star size={11} /> {mot('reputation', { n: a.reputation })}</span></p>
      </>
    );
  }
  return null;
}

/* ===========================================================================
   L'HISTOIRE : CE QU'ON TE DIT, CE QUE TU REPONDS
   =========================================================================== */

function Dialogue({ a, onRepondu }: { a: Athlete; onRepondu: () => void }) {
  const ev = evenement(a.evenement);
  if (!ev) return null;
  return createPortal(
    <div className="fixed inset-0 z-[80] flex carriere-clair items-end sm:items-center justify-center bg-[#0B2250]/45
                    px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
      <motion.div {...PANNEAU} key={ev.id}
                  className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-[26px] p-4 flex flex-col gap-3 shadow-2xl bg-gradient-to-b from-[#EAF4FF] to-[#CFE6FF]">
        <span className="text-[10px] font-black tracking-[0.22em]" style={{ color: VERT_T }}>{dans(ev.qui).toUpperCase()}</span>
        <p className="text-[15px] font-medium leading-relaxed">{dans(ev.texte(a))}</p>
        <div className="flex flex-col gap-2">
          {ev.choix.map((c, i) => {
            const ok = !c.possible || c.possible(a);
            return (
              <button key={i} disabled={!ok} onClick={() => { if (repondre(a, i)) onRepondu(); }}
                      className="cc-option disabled:opacity-45">
                <span className="block text-sm font-bold">{dans(c.t)}</span>
                {c.d && <span className="block text-[11px] text-white/55">{dans(c.d)}</span>}
              </button>
            );
          })}
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

/* ===========================================================================
   LA FIN D'UNE COMPETITION (App.tsx, a l'etiquette `athlete`)
   =========================================================================== */

export function FinDeCourseAthlete() {
  const state = useGameStore(s => s.state);
  const [r] = useState<Resultat | null>(() => { const a = athlete(); return a ? conclureLaCourse(a) : null; });
  if (state !== 'winall') return null;

  const retour = () => {
    rangerLaCourse();
    demanderReouverture();
    (SprinterApp as any).goHome();
  };
  // qualifie : le tour suivant, l'apres-midi ou le soir, sans repayer le deplacement
  const tourSuivant = () => { const a = athlete(); if (a && r?.suivant && r.suivant !== 'serie') partirALaCompetition(a, r.epreuve as Epreuve, r.suivant); };
  const a = athlete();
  const lancer = r?.suivant === 'demie' ? dans(['Courir la demi-finale', 'Run the semi-final']) : dans(['Courir la finale', 'Run the final']);
  return (
    <EcranResultat b={r ? bilanDe(r) : { sur: '', titre: dans(['Course terminée', 'Race over']), bras: false }}
      look={a && lookDe(apparenceDe(a), false, tenue(gardeDe(a).porte.competition))}
      secours={a && <div className="absolute inset-x-0 top-[24vh] landscape:right-[56%]"><Apercu ap={apparenceDe(a)} haut={Math.round(window.innerHeight * 0.4)} /></div>}
      suite={r?.suivant ? { petit: dans(['TOUR SUIVANT', 'NEXT ROUND']), texte: lancer, faire: tourSuivant } : { texte: dans(['Retour à la carrière', 'Back to career']), faire: retour }}
      plusTard={r?.suivant ? { texte: dans(['Reprendre plus tard cette semaine', 'Resume later this week']), faire: retour } : undefined} />
  );
}

/** Le resultat d'une course en phrases pretes pour l'ecran de fin (EcranResultat.tsx). */
function bilanDe(r: Resultat): Bilan {
  const NOM_DU_TOUR: Record<string, [string, string]> = { serie: ['Série', 'Heat'], demie: ['Demi-finale', 'Semi-final'], finale: ['Finale', 'Final'] };
  const passe = !!r.suivant || !!r.forfait, podium = r.chrono !== null && r.place <= 3 && !passe;
  const au = (n: number) => mot(COMPETITIONS[n].cle);
  const message = (): string | undefined => {
    if (r.forfait) {
      // forfait aux Jeux : declarerForfait ramene aux Mondes
      const n = ecart(Math.min(r.niveau, MONDE)), ou = r.niveau > MONDE ? ` (${au(MONDE)})` : '';
      return dans([`Qualifié·e, mais blessé·e : c’est fini pour cette fois. Prochaine chance dans ${n} semaines${ou}.`,
        `You qualified, but you are injured: it ends here. Next chance in ${n} weeks${ou}.`]);
    }
    if (r.suivant || r.meeting) return undefined;
    if (r.selection) return dans([`Qualifié·e pour les 0.Games, dans ${r.avantLesJeux} semaines !`, `Qualified for the 0.Games, in ${r.avantLesJeux} weeks!`]);
    if (r.jeux) return dans(['Les 0.Games sont passés. Tu peux changer de discipline, au tableau de bord.', 'The 0.Games are over. You can switch events, on your dashboard.']);
    if (r.niveau === MONDE && podium && r.avantLesJeux !== undefined) return dans([
      `Prochains 0.Games dans ${r.avantLesJeux} semaines. La sélection se joue aux Mondes de leur saison : un podium et ${SELECTION_JEUX} de moyenne.`,
      `Next 0.Games in ${r.avantLesJeux} weeks. Selection happens at the Worlds of their season: a podium and a ${SELECTION_JEUX} average.`]);
    if (r.qualifie) return dans([`Qualifié·e pour la suite : ${au(r.niveau + 1)} !`, `You move up: ${au(r.niveau + 1)}!`]);
    if (r.tropJeune) return dans([
      `En ${categorie(r.tropJeune - 1)[0]}, c’est le plus haut championnat. ${au(r.niveau + 1)} : à ${r.tropJeune} ans. D’ici là, cours, gagne, prépare-toi.`,
      `In ${categorie(r.tropJeune - 1)[1]}, this is the top championship. ${au(r.niveau + 1)}: at ${r.tropJeune}. Until then, race, win, get ready.`]);
    if (r.pasPret) return dans([
      `Pas encore prêt·e pour la suite : il faut ${exigePourMonter(r.niveau)} de moyenne dans tes stats. Continue l’entraînement, et retente dans ${ecart(r.niveau)} semaines.`,
      `Not ready for the next level yet: you need a ${exigePourMonter(r.niveau)} stat average. Train, and try again in ${ecart(r.niveau)} weeks.`]);
    return r.sommet ? undefined : mot('pas_qualifie', { n: ecart(r.niveau) });
  };
  return {
    sur: `${r.meeting ? dans(r.meeting) : au(r.niveau)} · ${libelleEpreuve(r.epreuve)}${r.tour ? ` · ${dans(NOM_DU_TOUR[r.tour])}` : ''}`,
    titre: r.chrono === null ? dans(['Faux départ', 'False start'])
      : passe ? (r.auTemps ? dans(['Qualifié·e au temps !', 'Through on time!']) : dans(['Qualifié·e !', 'You’re through!']))
      : r.sommet ? dans(['Champion·ne des 0.Games !', '0.Games champion!']) : r.mondial ? dans(['Champion·ne du monde !', 'World champion!'])
      : r.tour === 'serie' ? dans(['Éliminé·e en série', 'Out in the heats']) : r.tour === 'demie' ? dans(['Éliminé·e en demi-finale', 'Out in the semi-finals'])
      : mot('place', { o: ordPlace(r.place) }),
    bras: (passe || podium) && !r.blessure,
    chrono: r.chrono ?? undefined, record: r.record, podium,
    place: passe ? ordPlace(r.place) : undefined,
    vent: r.vent != null && r.chrono !== null ? `${r.vent > 0 ? '+' : ''}${r.vent.toFixed(1)} m/s` : undefined,
    ventTropFort: r.chrono !== null && r.homologue === false,
    blessure: r.blessure && `${dans(BLESSURES[r.blessure].nom)}${dans([' : va voir le médecin du sport', ': see the sports doctor'])}`,
    message: message(),
    prime: r.prime > 0 ? mot('prime', { n: r.prime }) : undefined,
    reputation: r.reputation > 0 ? mot('rep_plus', { n: r.reputation }) : undefined,
    repechage: r.barrage && r.chrono !== null ? {
      resume: dans([`Repêchage au temps : ${ord(r.barrage.rang)} pour ${r.barrage.places} places`, `Time qualifiers: ${ord(r.barrage.rang)} for ${r.barrage.places} spots`]),
      lignes: [[dans(['Ton temps', 'Your time']), `${r.chrono.toFixed(3)} s`], [dans(['Dernier temps qualifié', 'Last qualifying time']), `${r.barrage.limite.toFixed(3)} s`]],
      note: dans(['Les deux premiers de chaque course passent directement ; les meilleurs temps suivants sont repêchés. Les autres courses sont simulées.', 'The top two of each race go through directly; the next best times follow. The other races are simulated.']),
    } : undefined,
  };
}

/** Le materiel a vendre et l'etat de chaque piece (24/11 : usure, objets du club, chaussures, outils). */
function ListeMateriel({ a, changer }: { a: Athlete; changer: (f: () => void) => void }) {
  return <>{MATERIEL.map(p => {
    const r = achatPossible(a, p.id);
    if (r === 'avant' || r === 'club') return null;
    const effets = [
      p.course && Object.entries(p.course).map(([k, v]) => `${mot(k)} +${v}`).join(', ') + ` ${mot('en_course')}`,
      p.seance && mot('seance_plus', { j: mot(p.seance).split(' ')[0].toLowerCase() }),
      p.toutes && mot('toutes_plus', { n: Math.round(p.toutes * 100) }),
      p.recup && mot('recup_d', { n: p.recup }),
    ].filter(Boolean).join(' · ');
    const u = a.materiel.includes(p.id) ? usureDuMateriel(a, p.id) : null;
    return (
      <div key={p.id} className="flex items-center gap-2">
        <span className="flex-1 min-w-0 flex flex-col">
          <span className="text-xs font-black">{mot(p.id)}</span>
          <span className="text-[10px] text-white/55">{effets}</span>
          {u !== null && (u >= 100
            ? <span className="text-[10px] font-black text-red-400">{mot('use')}</span>
            : <span className="flex items-center gap-1.5 text-[10px] text-white/55">
                <span className="h-1 w-16 rounded-full bg-white/15 overflow-hidden"><span className="block h-full" style={{ width: `${100 - u}%`, background: u > 75 ? '#F59E0B' : VERT }} /></span>
                {mot('usure', { n: Math.round(u) })}
              </span>)}
        </span>
        {r === 'possede'
          ? <span className="text-[10px] font-black tracking-widest" style={{ color: VERT_T }}>{mot('possede')}</span>
          : <Bouton disabled={!!r} onClick={() => changer(() => { acheter(a, p.id); })}>{u !== null ? `${mot('racheter')} ` : ''}{prixDuMateriel(a, p.prix)} BC</Bouton>}
      </div>
    );
  })}</>;
}
