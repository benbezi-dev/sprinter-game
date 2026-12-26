import React, { Suspense, lazy, useEffect, useState } from 'react';
import { SprinterApp, useGameStore } from '@/game/engine';
import { Globe2 } from 'lucide-react';
import { LeaderboardScreen } from './LeaderboardScreen';
import { RecordChip } from './RecordPerso';
import { CarteObjectif } from './Revanche';
import { lireObjectif, lancerObjectif, useObjectif, accueilMontre } from '@/game/objectif';
import { OneShotPanel, ChallengePanel } from './ModePanels';
import { DEMANDE_DIRECT_NOEL, demandeDirect, retourTreveAttendu } from '@/game/noel-equipes';
import { reprendreAppui, reprendreTouchee, surCourrier } from '@/game/boite';
import { fantomesRecus } from '@/game/sauts-classement';
import { toast } from '@/hooks/use-toast';
import type { OuvertureFeu } from '@/game/feu-de-camp';
import type { TableauSaut } from '@/game/sauts-classement';
import { DuelRanking } from './DuelRanking';
import { DUELS_OUVERTS } from '@/game/duels';
import { PoulsDuels } from './arene/PoulsDuels';
import { Swords } from 'lucide-react';
import { codeFromUrl } from '@/game/challenge';
import { codeDirectUrl } from '@/game/live';
import { salonCourant, demandeRejoindreEnAttente, surDemandePourAccueil, ongletDefiEnAttente, pageChampionnatOuverte } from '@/game/salon-direct';
import { tutoVu, marquerTutoVu } from './Tutorial';
import { tutoHaiesVu, marquerTutoHaiesVu } from './TutorialHaies';
import { NameChip } from './NameChip';
import { BadgesStores } from '@/components/BadgesStores';
import { Parametres } from './Parametres';
import { PieceBB } from '@/components/PieceBB';
import { rafraichirPieces, usePieces } from '@/game/pieces';
import { NOM_CHANGE, getSavedName } from '@/game/leaderboard';
import { bienvenueVue, BIENVENUE_CLOSE } from './Bienvenue';
import { BanderoleSelection } from './Selection';
import { ID_PASTILLES, poserLaRangee } from '@/hooks/use-pastilles';
import { BanderoleEdition } from './BanderoleEdition';
// Charge a la demande, pour la raison expliquee dans App.tsx : un import
// ordinaire fait voyager tout le mode dans le build public, drapeau ferme ou
// non. Et `@__PURE__` pour la seconde moitie de la meme raison — sans elle,
// Rollup garde l'appel a `lazy`, donc l'`import()`, donc le morceau, qui se
// telechargeait alors depuis la production.
const BanderoleEpreuves = /* @__PURE__ */ lazy(() => import('./BanderoleEpreuves')
  .then(m => ({ default: m.BanderoleEpreuves })));
const BanderoleMolosse = /* @__PURE__ */ lazy(() => import('./Halloween')
  .then(m => ({ default: m.BanderoleMolosse })));
// Le defi Aurel Manga : charge a la demande, pour qu'il ne parte pas dans le
// paquet public tant que DEFI_VEDETTE_OUVERT est ferme (canal.ts).
const BanderoleVedette = /* @__PURE__ */ lazy(() => import('./DefiVedette')
  .then(m => ({ default: m.BanderoleVedette })));
// Le duel des marques (Team adidas contre Team Nike) : charge a la demande,
// pour la meme raison — DUEL_MARQUES_OUVERT est ferme au public (canal.ts).
// Noel 2026 : boules de neige et etoile du sapin (Noel.tsx), paresseux comme le duel.
// Noel 2026 : la version par equipes (23/11) remplace la bataille chacun pour soi (Noel.tsx).
const BanderoleNoel = /* @__PURE__ */ lazy(() => import('./NoelEquipes')
  .then(m => ({ default: m.BanderoleNoelEquipes })));
// Le calendrier de l'Avent, « La Course de l'Etoile » (Avent.tsx) : NOEL_OUVERT, le canal de test pour l'instant.
const BanderoleAvent = /* @__PURE__ */ lazy(() => import('./Avent')
  .then(m => ({ default: m.BanderoleAvent })));
const BanderoleMarques = /* @__PURE__ */ lazy(() => import('./DuelMarques')
  .then(m => ({ default: m.BanderoleMarques })));
// Le tchat du duel lui survit (16/10) : apres la fermeture, il vit sur l'accueil.
const TchatDuJeu = /* @__PURE__ */ lazy(() => import('./TchatMarques')
  .then(m => ({ default: m.TchatDuJeu })));
// JUMPER DANS CET ACCUEIL (9/12/2026, « le meme menu mais dedie a Jumpers ») :
// ses panneaux, charges quand on y entre (MenuSauts.tsx).
const PoulsSauts = lazy(() => import('./MenuSauts').then(m => ({ default: m.PoulsSauts })));
const TableauSauts = lazy(() => import('./MenuSauts').then(m => ({ default: m.TableauSauts })));
const CarriereSauts = /* @__PURE__ */ lazy(() => import('./MenuSauts').then(m => ({ default: m.CarriereSauts })));
const OneShotSauts = /* @__PURE__ */ lazy(() => import('./MenuSauts').then(m => ({ default: m.OneShotSauts })));
const DefiSauts = /* @__PURE__ */ lazy(() => import('./MenuSauts').then(m => ({ default: m.DefiSauts })));
const SousTitreSauts = /* @__PURE__ */ lazy(() => import('./MenuSauts').then(m => ({ default: m.SousTitreSauts })));
const AideSauts = /* @__PURE__ */ lazy(() => import('./MenuSauts').then(m => ({ default: m.AideSauts })));
// La carriere Legende : canal de test seulement (LEGENDE_OUVERTE, canal.ts),
// chargee a la demande pour la meme raison que les deux autres.
const PanneauLegende = /* @__PURE__ */ lazy(() => import('./Legende')
  .then(m => ({ default: m.PanneauLegende })));
const ChoixDeCarriere = /* @__PURE__ */ lazy(() => import('./Legende')
  .then(m => ({ default: m.ChoixDeCarriere })));
// Le message qui lance le compte des 10 (25/12/2026).
const MessageLegende = /* @__PURE__ */ lazy(() => import('./Legende')
  .then(m => ({ default: m.MessageLegende })));
const RetourAuChoix = /* @__PURE__ */ lazy(() => import('./Legende')
  .then(m => ({ default: m.RetourAuChoix })));
// La carriere classique qui se fissure jusqu'a la Legende (19/12/2026).
const LegendeFissures = /* @__PURE__ */ lazy(() => import('./LegendeFissures'));
const ApparitionLegende = /* @__PURE__ */ lazy(() => import('./LegendeFissures')
  .then(m => ({ default: m.ApparitionLegende })));
// La carriere d'athlete : canal de test seulement (CARRIERE_ATHLETE_OUVERTE).
const CarteAthlete = /* @__PURE__ */ lazy(() => import('./CarriereAthlete')
  .then(m => ({ default: m.CarteAthlete })));
const RetourAthlete = /* @__PURE__ */ lazy(() => import('./CarriereAthlete')
  .then(m => ({ default: m.RetourAthlete })));
const PanneauAthlete = /* @__PURE__ */ lazy(() => import('./CarriereAthlete')
  .then(m => ({ default: m.PanneauAthlete })));
import { GameTour, tourVu, marquerTourVu } from './GameTour';
import { premierLancement, phasePremiersPas, premiereCourseLancee, apresLaPremiereArrivee, premiersPasFaits, nomDejaDemande } from '@/game/premiers-pas';
import { TutoPropose } from './TutoPropose';
import { ouvrirTutoCourse, ouvrirTutoEchelle } from '@/game/tuto-ouvert';
import { allerAu, mondeVers, MONDES_OUVERTS } from '@/game/mondes';
import { useJeu, epreuvesDuJeu, nomCourt, estUneCourseDeHaies, epreuvesDuLieu } from '@/game/jeux';
import { useMenuSansDefiler } from '@/hooks/use-menu-sans-defiler';
import { InterrupteurLieu, LigneEpreuves, equivalente, estEnSalle, type Lieu } from './ChoixEpreuves';
import { EST_NATIF, APPEL_JOUEUR, HALLOWEEN_OUVERT, DEFI_VEDETTE_OUVERT, LEGENDE_OUVERTE, DUEL_MARQUES_OUVERT, CARRIERE_ATHLETE_OUVERTE, NOEL_OUVERT, NOEL_EQUIPES_OUVERT, TUTOS_ECHELLE } from '@/game/canal';
import { estHalloween } from '@/game/theme-accueil';
import { MascotteAccueil, MASCOTTE_OUVERTE } from '@/components/MascotteFin';
// Sans import lui-meme, et appele seulement derriere `LEGENDE_OUVERTE && ...` :
// en production l'appel se replie et le bundler le retire.
import { legendeAccessible, legendeDecouverte, marquerLegendeDecouverte, messageALire, lireLeMessage, fissures, fissuresVues, type ChoixCarriere } from '@/game/legende/compte';
import { epreuveChoisie } from '@/game/legende/epreuve';

// LA CARRIERE CHOISIE POUR LA VISITE (canal de test). Hors du composant : elle
// survit au retour a l'accueil apres une course — on ne redemande pas le mode
// a chaque etape —, et s'efface quand on rouvre l'onglet CARRIERE.
let carriereDeLaVisite: ChoixCarriere | null = null;
import type { RaceKey } from '@/game/leaderboard';
import { useGesteMondes } from '@/hooks/use-geste-mondes';
import { usePassage } from '@/game/passage';
import { gererConsentement } from '@/game/pub';
import { accueilPose } from '@/game/scene-accueil';
import type { Direction } from '@/game/mondes';
import { ChevronUp, ChevronsLeft, ChevronsDown, ChevronsRight } from 'lucide-react';
import './acces-mondes.css';
import { epreuveSautCourante, usePartieSaut, ouvrirAideSaut, ouvrirFantomeSaut, codeFantomeUrl, effacerCodeFantomeUrl } from '@/game/sauts-partie';
import { venuPourLeDefi } from '@/game/defi-demie';
import { usePresences } from '@/game/presence';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

type Tab = 'career' | 'oneshot' | 'versus';
const TABS: { id: Tab; key: string }[] = [
  { id: 'career', key: 'mode_career' },
  { id: 'oneshot', key: 'mode_oneshot' },
  { id: 'versus', key: 'mode_versus' },
];

/**
 * Le pied de l'accueil : les trois liens de bas de page.
 *
 * Il se tient SOUS le rouleau, hors de lui, et ne bouge donc plus. Avant,
 * chaque onglet portait ses liens au bas de son propre contenu : ils
 * remontaient avec le defi, dont le panneau est court, descendaient avec la
 * carriere, dont le panneau est long, et le contact se retrouvait seul quand
 * les deux autres ne vivaient qu'en carriere. Trois emplacements pour la meme
 * chose, decides par la hauteur du contenu et celle de la fenetre.
 *
 * Trois libelles sur une seule ligne, en entier — « NOUS CONT… » coupe au
 * bord de l'ecran ne dit rien a personne, et un lien qu'on ne lit pas n'est
 * pas un lien. Ce qui les fait tenir : plus d'icones, un espacement de
 * lettres sobre, et une largeur laissee a chacun selon la longueur de son mot
 * plutot que trois colonnes egales — « DÉCOUVRIR LE JEU » a besoin de plus
 * d'un tiers de la barre, « NOUS CONTACTER » de moins.
 *
 * La taille suit la largeur de l'ecran (clamp) au lieu de sauter a des
 * paliers : les trois libelles francais, les plus longs, demandent environ
 * 33 fois la taille du texte pour tenir cote a cote, soit un peu moins de
 * 3 % de la largeur par point de police. Entre les deux bornes, personne ne
 * voit jamais un mot coupe ni un mot passe a la ligne — ni sur l'ecran de
 * couverture d'un pliable, ni sur un moniteur.
 *
 * `haies` change UN mot et UNE destination : sur Hurdlers, « comment on joue »
 * devient « comment on passe une haie », et ouvre le tutoriel des haies. Le
 * geste n'y est pas celui de Sprinter — appuyer, maintenir, relacher — et
 * renvoyer le joueur vers le tutoriel du plat lui apprendrait exactement le
 * contraire de ce qu'il doit faire.
 */
function PiedLiens({ onTour, onTuto, haies, sauts = false }:
                   { onTour: () => void; onTuto: () => void; haies: boolean; sauts?: boolean }) {
  const { N } = SprinterApp;
  const liens = [
    // Jumper : son reglement et « comment on saute », a la place de la visite et du tutoriel du sprint
    sauts ? { cle: 'jumper_reglement', action: () => ouvrirAideSaut('regle') } : { cle: 'tour_open', action: onTour },
    sauts ? { cle: 'jumper_comment', action: () => {
      const e = epreuveSautCourante();
      if (TUTOS_ECHELLE && e !== 'perche') ouvrirTutoEchelle(e); else ouvrirAideSaut('jeu');
    } } : { cle: haies ? 'tutoh_open' : 'tuto_open', action: onTuto },
    // mailto: par window.location — un <a href> ne mene nulle part dans la
    // fenetre sans barre d'adresse d'une application installee.
    { cle: 'contact',
      action: () => { window.location.href = 'mailto:support@sprinter-game.com'; } },
  ];

  return (
    // mt-4 et non mt-3 : le menu au-dessus deborde de 16 px vers le bas
    // (`-mb-4`, pour le halo de COMMENCER). Avec 12 px d'ecart, ses cartes
    // passaient sous les liens — vu en 414 x 736 avec la carte du championnat.
    <div className="relative z-10 shrink-0 w-full max-w-md mx-auto mt-4 serre:mt-2
                    flex items-center justify-between gap-1">
      {liens.map(({ cle, action }) => (
        <button
          key={cle}
          onClick={action}
          className="px-0.5 py-1.5 whitespace-nowrap
                     text-[clamp(7px,2.6vw,11px)] font-bold tracking-wide leading-none
                     text-muted-foreground hover:text-primary transition-colors"
        >
          {N.t(cle)}
        </button>
      ))}
    </div>
  );
}

export function TitleScreen() {
  const raceKey = useGameStore(s => s.raceKey);
  // (les entrees de l'epreuve, pas les tables : `runs` et `furthest` sont les
  // memes objets d'une course a l'autre — voir useGameStore)
  const runsIci = useGameStore(s => s.runs && s.runs[s.raceKey]);
  const furthestIci = useGameStore(s => s.furthest && s.furthest[s.raceKey]);
  const { N, RACES } = SprinterApp;
  // Sprinter ou Hurdlers : le meme accueil, avec les epreuves du jeu courant.
  const jeu = useJeu();
  const haies = jeu === 'hurdlers';
  // Jumper : le meme accueil, ses sauts a la place des courses (MenuSauts.tsx).
  const sauts = jeu === 'jumper';
  // Hurdlers et Jumper ne montrent pas les rendez-vous propres a Sprinter.
  const autre = haies || sauts;
  const partieSaut = usePartieSaut();
  const epreuves = epreuvesDuJeu(jeu);
  // La salle a son interrupteur, comme dans le one shot : trois distances a la fois.
  const salleCarriere = (jeu === 'sprinter' || jeu === 'hurdlers') && epreuves.some(k => estEnSalle(k));
  const lieuCarriere: Lieu = estEnSalle(raceKey) ? 'salle' : 'dehors';
  const epreuvesCarriere = (salleCarriere
    ? epreuvesDuLieu(jeu, lieuCarriere)
    : epreuves) as readonly RaceKey[];
  const [showTop500, setShowTop500] = useState(false);
  const [feu, setFeu] = useState<OuvertureFeu | null>(null);
  useEffect(() => {
    if (!NOEL_EQUIPES_OUVERT) return;
    const ouvrirFeu = () => {
      const q = reprendreTouchee(['treve_clan', 'treve_tous']);
      if (!q) return;
      setFeu({ salon: q === 'treve_clan' ? 'clan' : 'tous' });
      allerAu('sprinter');
    };
    ouvrirFeu();
    return surCourrier(ouvrirFeu);
  }, []);
  // LA LEGENDE EST IMBRIQUEE DANS LA CARRIERE (l'auteur, 07/10/2026) :
  // ouvrir l'onglet montre d'abord le choix entre les deux, la Legende fermee
  // avant les 30. Canal de test seulement, et Sprinter seulement.
  const [carriere, setCarriere] = useState<ChoixCarriere | null>(() => carriereDeLaVisite);
  const choisirCarriere = (c: ChoixCarriere | null) => { carriereDeLaVisite = c; setCarriere(c); setVientDeCasser(false); };
  // Le panneau classique, fissure tant que la Legende n'est pas decouverte.
  // Pendant le chargement du module, le panneau se montre intact.
  const fissurer = (panneau: React.ReactNode) => !legendeOffre || decouverte ? panneau : (
    <Suspense fallback={panneau}>
      <LegendeFissures n={fissures()} vues={fissuresVues()} casser={aCasser}
        onCasse={() => {
          marquerLegendeDecouverte();
          setDecouverte(true);
          choisirCarriere('legende');
          setVientDeCasser(true);
        }}>
        {panneau}
      </LegendeFissures>
    </Suspense>
  );
  const legendeOffre = LEGENDE_OUVERTE && !autre;
  // LA LEGENDE SE DECOUVRE (l'auteur, 19/12/2026) : tant qu'elle n'a pas casse
  // la carriere classique, elle ne se montre pas — ni carte, ni compte. La
  // carriere classique se fissure a chaque victoire (LegendeFissures.tsx) et
  // casse a la 30e ; la Legende prend alors sa place, puis le choix des deux
  // revient comme avant.
  const [distanceLegende, setDistanceLegende] = useState(epreuveChoisie);   // le titre dit la distance du panneau
  const [decouverte, setDecouverte] = useState(() => LEGENDE_OUVERTE && legendeDecouverte());
  const [vientDeCasser, setVientDeCasser] = useState(false);
  // Le message lance le compte des 10 (25/12/2026). Il tient la place des meilleurs parcours tant
  // qu'il n'est pas lu, jamais celle de COMMENCER (26/12/2026).
  const [aLire, setALire] = useState(() => LEGENDE_OUVERTE && messageALire());
  const messageMontre = legendeOffre && aLire;
  const messageLu = () => { setALire(false); setDecouverte(legendeDecouverte()); };
  const legendeMeritee_ = legendeOffre && !aLire && legendeAccessible();
  const legendeOuverte = legendeMeritee_ && decouverte;
  const aCasser = legendeMeritee_ && !decouverte;
  // La carriere d'athlete, troisieme carte du choix (canal de test, Sprinter).
  const athleteOffre = CARRIERE_ATHLETE_OUVERTE && !autre;
  const choixOffert = (legendeOffre && decouverte) || athleteOffre;
  const auChoix = choixOffert && carriere === null && !aCasser && !messageMontre;
  const legendeChoisie = legendeOuverte && carriere === 'legende';
  const athleteChoisie = athleteOffre && carriere === 'athlete';
  const [tableauSauts, setTableauSauts] = useState<TableauSaut | null>(null);
  useEffect(() => { if (!sauts || partieSaut) setTableauSauts(null); }, [sauts, partieSaut]);
  const [showDuels, setShowDuels] = useState(false);
  // Combien sont la, sur le bouton qui mene a eux. Voir game/presence.ts.
  const presences = usePresences();
  // La visite du jeu ne s'impose pas a quelqu'un qui arrive pour un duel.
  //
  // Un lien ?defi= ou ?direct= veut dire qu'on vient courir contre quelqu'un
  // de precis, souvent parce qu'un ami vient d'envoyer son chrono. Le duel se
  // joue entre gens qui savent deja courir : on ne les retient pas sur un
  // ecran d'explication. La visite reste a portee depuis l'accueil.
  //
  // Le relais fera exception le jour venu — le passage de temoin est un geste
  // neuf, qui ne se devine pas et qu'il faudra montrer.
  // Le lien des cartes du championnat (`?championnat`) tombe lui aussi sur
  // l'onglet du defi, ou la carte du defi de la demi attend.
  const venuPourUnDuel = !!(codeFromUrl() || codeDirectUrl() || codeFantomeUrl()) || venuPourLeDefi();
  // LES PREMIERS PAS (game/premiers-pas.ts) : au tout premier lancement, pas
  // de visite ici — l'accueil passe la main a la course, plus bas. La visite
  // revient APRES la premiere arrivee, en version courte, une fois le nom
  // demande sur l'ecran de fin (Bienvenue.tsx).
  const premiersPas = premierLancement() && !venuPourUnDuel
    && !(APPEL_JOUEUR && estUneCourseDeHaies(SprinterApp.G.raceKey));
  const visiteCourte = apresLaPremiereArrivee() && !tourVu();
  // Entre en premiers pas (phase posee), on n'impose plus la visite longue :
  // elle reviendra en court apres la premiere arrivee.
  const [tour, setTour] = useState(() => !premiersPas && phasePremiersPas() === null
    && !tourVu() && !venuPourUnDuel);
  // Ma division et mon rival sur l'accueil : voir screens/arene/PoulsDuels, qui lit lui-meme le classement.
  const [propose, setPropose] = useState(false);
  // Un lien ?defi=CODE ou ?direct=CODE doit tomber sur l'onglet du defi.
  //
  // Et le retour d'une course en direct aussi, tant que la piste est ouverte :
  // c'est la que le salon attend, avec la revanche. L'accueil s'ouvrait sur la
  // carriere, et il fallait savoir que la salle vivait encore un onglet plus
  // loin.
  const [tab, setTab] = useState<Tab>(() =>
    (venuPourUnDuel || (DUELS_OUVERTS && (!!salonCourant() || demandeRejoindreEnAttente() || !!demandeDirect() || ongletDefiEnAttente() || !!pageChampionnatOuverte()))
      ? 'versus' : 'career'));
  useEffect(() => surDemandePourAccueil(() => { if (DUELS_OUVERTS) { ongletDefiEnAttente(); setTab('versus'); } }), []);
  // UN LIEN ?fantome=CODE (le fantome d'un sauteur, envoye depuis le CODE DU DEFI de Jumper) :
  // on passe a Jumper et la page du code s'ouvre sur ce fantome, comme ?defi=CODE pour une course.
  useEffect(() => {
    const code = codeFantomeUrl();
    if (!code || !MONDES_OUVERTS) return;
    effacerCodeFantomeUrl();
    allerAu('jumper');
    ouvrirFantomeSaut(code);
  }, []);
  // UN FANTOME DE JUMPER RECU (fantome-sauts.js, 15/12/2026). La notification
  // TOUCHEE ouvre Jumper sur le dernier fantome a relever, comme un defi de
  // Sprinter s'ouvre depuis la sienne ; recu pendant qu'on est la, un bandeau
  // le dit, sans arracher le joueur a l'ecran ou il est.
  useEffect(() => {
    if (!MONDES_OUVERTS) return;
    let dernier = 0;
    const voir = () => {
      if (!reprendreAppui(['defi_saut'])) return false;
      allerAu('jumper');
      fantomesRecus().then(r => { const a = r.find(x => !x.fait); if (a) ouvrirFantomeSaut(a.code); })
        .catch(() => { /* l'onglet DEFI de Jumper les montre */ });
      return true;
    };
    voir();
    return surCourrier(q => {
      if (q !== 'defi_saut' || voir() || Date.now() - dernier < 8000) return;
      dernier = Date.now();
      // Les mots des sauts (sauts-mots.js) ne sont pas charges a l'accueil : deux phrases ici.
      const fr = N.getLang() === 'fr';
      toast({ title: fr ? 'Un adversaire t\u2019a envoyé son fantôme' : 'A rival sent you their ghost',
        description: fr ? 'Va dans Jumper, onglet DÉFI.' : 'Open Jumper, CHALLENGE tab.' });
    });
  }, []);
  // NOEL 2026 : « DUEL EN DIRECT » de l'evenement ouvre le salon, qui vit sous DEFI.
  useEffect(() => {
    const f = () => { if (DUELS_OUVERTS) setTab('versus'); };
    window.addEventListener(DEMANDE_DIRECT_NOEL, f);
    return () => window.removeEventListener(DEMANDE_DIRECT_NOEL, f);
  }, []);

  // Premiere course : on PROPOSE le tutoriel, on ne l'impose pas. Le joueur
  // vient d'appuyer sur COMMENCER — il voulait courir. Lui ouvrir un tutoriel
  // d'office, avec un lien « passer » en petit dans un coin, c'est lui donner
  // autre chose que ce qu'il a demande.
  // LES HAIES ONT LEUR PROPRE TUTORIEL, et il fallait bien : leur geste n'est
  // pas celui de Sprinter. On appuie sur le pave pour s'appeler, on le GARDE
  // pendant le vol, on le relache pour ciseauter, et la cadence juste n'est
  // plus la cadence maximale. Un joueur qui a appris Sprinter arriverait avec
  // exactement les mauvais reflexes.
  //
  // Il ne se propose que la ou ce geste existe (canal.ts, APPEL_JOUEUR) : le
  // proposer ailleurs enseignerait une commande que le jeu n'a pas.
  const tutoDesHaies = APPEL_JOUEUR && estUneCourseDeHaies(raceKey);

  // Le premier lancement court tout de suite : l'etape 1 de la carriere, au
  // 100 m, sans cinematique d'intro (sprinter-app.js, G.premiereCourse). Le
  // geste s'apprend pendant la course (CoachPremiereCourse.tsx) : le tutoriel
  // n'est donc pas propose, il reste a portee depuis l'accueil.
  useEffect(() => {
    if (!premiersPas || phasePremiersPas() !== null) return;
    premiereCourseLancee();
    marquerTutoVu();
    SprinterApp.G.premiereCourse = true;
    SprinterApp.startRun();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // COMMENCER vaut lecture du message de la Legende : il est affiche juste au-dessus, et le
  // compte part avec cette carriere. Sans cela elle serait gagnee pour rien.
  const lireEnPartant = () => { if (messageMontre) { lireLeMessage(); messageLu(); } };
  const partir = () => { lireEnPartant(); SprinterApp.startRun(); };
  const handleStart = () => {
    if (tutoDesHaies) {
      if (!tutoHaiesVu()) { setPropose(true); return; }
    } else if (!tutoVu()) { setPropose(true); return; }
    partir();
  };

  // Les deux reponses valent acceptation : on ne repose pas la question a la
  // course suivante, et le tutoriel reste a portee depuis l'accueil.
  const repondrePropose = (apprendre: boolean) => {
    setPropose(false);
    if (tutoDesHaies) marquerTutoHaiesVu(); else marquerTutoVu();
    // Au bout du tutoriel la course part toute seule, sans repasser par ici.
    if (apprendre) { lireEnPartant(); ouvrirTutoCourse(tutoDesHaies); }
    else partir();
  };

  const handleRaceToggle = (key: RaceKey) => {
    SprinterApp.G.raceKey = key;
    SprinterApp.G.race = RACES[key];
    SprinterApp.buildLevel(0);
  };

  const currentRuns = runsIci || [];

  // On demande l'objectif du jour a l'ouverture de l'accueil. Sans nom, sans
  // reseau ou hors fenetre, il n'y en a pas et la carte ne s'affiche pas.
  React.useEffect(() => { void lireObjectif(); }, []);

  // LA NOTIFICATION A DESIGNE UN JEU. Plusieurs defis attendaient, et celui
  // dont elle parlait vit peut-etre sur l'autre accueil : on y passe, une fois,
  // des que cet ecran est la (voir ouvrirDepuisNotification).
  const { accueil } = useObjectif();
  useEffect(() => {
    if (!accueil) return;
    accueilMontre();
    if (accueil !== jeu) allerAu(accueil);
  }, [accueil, jeu]);

  // RETOUR D'UNE COURSE DE LA TREVE (Noel) : la banderole, et l'ecran qu'elle
  // rouvre, ne vivent que sur l'accueil de Sprinter. Apres un 60 m haies, on
  // est dans Hurdlers : on repasse a Sprinter pour retrouver l'evenement.
  //
  // SEULEMENT UNE FOIS REVENU A L'ACCUEIL. Le bouton de la Treve annonce ce
  // retour AVANT de lancer la course, et le 60 m haies bascule le jeu dans
  // Hurdlers des sa construction ; cet accueil, encore affiche une image de
  // plus, voyait alors « Hurdlers + retour attendu » et repassait a Sprinter
  // en pleine course — ce qui reconstruit un 100 m au niveau 0 (l'auteur,
  // 10/12 : « le 60 m haies renvoie vers un 100 m classique »).
  useEffect(() => {
    if (NOEL_EQUIPES_OUVERT && autre && SprinterApp.G.state === 'title' && retourTreveAttendu()) allerAu('sprinter');
  }, [autre]);

  // Le geste qui mene aux trois autres jeux. Le doigt se pose n'importe ou sur
  // l'accueil, mais c'est la position du MENU, seul a defiler, qui dit si l'on
  // est au bout — et donc si tirer encore veut dire « montre-moi les haies »
  // plutot que « fais defiler ».
  const zoneGeste = React.useRef<HTMLDivElement>(null);
  const rouleau = React.useRef<HTMLDivElement>(null);
  //
  // Depuis Hurdlers, le meme geste vers le bas ramene a Sprinter — c'est ce
  // que faisait deja l'ancien accueil des haies — et les deux cotes ne menent
  // nulle part : les concours sont autour de Sprinter, pas autour des haies.
  useGesteMondes(zoneGeste, (d: Direction) => {
    // depuis Jumper, Sprinter est a gauche : on y revient par le geste inverse
    if (sauts) { if (d === 'gauche') allerAu('sprinter'); }
    else if (!haies) allerAu(mondeVers(d));
    else if (d === 'bas') allerAu('sprinter');
  }, MONDES_OUVERTS, rouleau);

  // La touche « retour » du telephone ramene de Hurdlers a Sprinter plutot
  // que de sortir du jeu : on y est entre par un geste, on en sort par celui
  // que le systeme propose.
  useEffect(() => {
    if (!haies) return;
    const sortir = () => allerAu('sprinter');
    window.addEventListener('popstate', sortir);
    return () => window.removeEventListener('popstate', sortir);
  }, [haies]);

  // Le canvas a dessine l'image ou l'on arrive ici avant que cet ecran existe :
  // on la lui fait refaire, scene en place, avant qu'elle s'affiche.
  React.useLayoutEffect(() => { accueilPose(); }, []);

  /**
   * L'ACCUEIL S'EFFACE QUAND ON QUITTE VRAIMENT LE STADE, ET PAS AUTREMENT.
   *
   * Vers les concours, le stade sort de l'image pour laisser la place a leur
   * accueil : un menu pose dessus donnerait exactement ce qu'on cherchait a
   * eviter, un calque immobile devant un monde qui bouge. Vers Hurdlers, au
   * contraire, on ne va nulle part — le menu RESTE, et c'est lui qui change de
   * couleur pendant que les haies se dressent derriere.
   *
   * Il part sans fondu et revient avec. Un fondu de sortie le laissait visible
   * deux dixiemes de trop : au retour, il se decouvrait sous l'accueil du
   * concours en train de disparaitre, et les deux menus se lisaient l'un sur
   * l'autre. A l'arrivee, en revanche, le fondu compte : il pose le menu sur
   * un stade deja immobile.
   */
  const passage = usePassage();
  // Tout le menu a l'ecran, sans defiler, quelle que soit sa hauteur (hooks/use-menu-sans-defiler.ts)
  const { cadre: menuCadre, contenu: menuContenu } = useMenuSansDefiler();
  const efface = !!passage && !passage.surPlace;
  // Un concours de Jumper en cours se pose a la place de l'accueil (Jumper.tsx).
  if (sauts && partieSaut) return null;

  return (
    <div style={efface
           ? { opacity: 0, pointerEvents: 'none' }
           : { opacity: 1, transition: 'opacity 240ms ease-out',
               backgroundImage: sauts ? 'linear-gradient(transparent 46%, rgb(6 9 19 / 45%) 70%, #060913ed)' : undefined }}
         data-halloween={estHalloween() && !sauts ? '' : undefined}
         className="w-full h-full flex flex-col pointer-events-auto overflow-hidden bg-black/20 px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)] pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),0.25rem)]">
      {/* Tout ce qui recoit le geste des mondes : l'accueil entier, le pied de
          page et les fenetres posees par-dessus exceptes. */}
      <div ref={zoneGeste} className="flex-1 min-h-0 flex flex-col">
        {/* Header controls */}
        <div className="w-full flex justify-between items-start z-20 shrink-0 mb-2 md:mb-4 serre:mb-1">
          {/* La langue est passee dans les Parametres (roue dentee) ; la case
              garde le nom au centre du bandeau. */}
          <div aria-hidden="true" className="w-10 md:w-12 shrink-0" />

          {/* Le nom du joueur occupe le centre du bandeau, qui etait vide.
              C'est le seul ecran que tout le monde traverse. */}
          <NameChip />

          <div className="flex items-start gap-2">
            <PucePieces />
            <Parametres />
          </div>
        </div>

        {/* La rangee des pastilles « UN DÉFI » et « UN MESSAGE ». Vide, elle
            ne prend aucune place ; remplie, elle pousse le titre au lieu de
            le recouvrir. Voir hooks/use-pastilles.ts. */}
        <div id={ID_PASTILLES} ref={poserLaRangee}
             className="shrink-0 z-20 flex flex-wrap justify-end gap-2 mb-2 empty:hidden" />

        <div className="flex-1 min-h-0 flex flex-col landscape:flex-row items-center landscape:items-stretch gap-2 landscape:gap-8 max-w-5xl mx-auto w-full">

          {/* LE TITRE, ET LA SCENE DES TROIS COUREURS DU STADE.

              Cette moitie-la ne defile jamais. Les coureurs sont dessines
              dans le stade, derriere l'accueil : une carte qui passerait sur
              leur scene les couvrirait, et un stade qui defilerait pour les
              suivre bougerait sous les doigts. La scene est donc une vraie
              place dans la mise en page, que le canvas relit a chaque image
              (data-accueil-scene, voir game/scene-accueil.ts).

              En portrait elle suit le titre et prend la hauteur que le menu
              laisse, sans descendre sous un minimum ; le menu defile en
              dessous s'il le faut. En paysage elle se tient au-dessus du
              titre, la ou la piste traverse deja l'ecran, et le titre reste
              au milieu de sa moitie. */}
          <div className="flex-1 w-full flex flex-col items-center landscape:items-start text-center landscape:text-left">
            <div className="order-1 landscape:order-2 shrink-0 mt-2 md:mt-0 serre:mt-0 bg-card/60 backdrop-blur-sm border border-white/10 px-6 py-5 md:px-8 md:py-6 serre:px-5 serre:py-2 rounded-2xl landscape:w-full max-w-md border-t-white/20">
              {/* le titre d'origine (l'auteur, 20/11/2026 : « le tout premier logo etait meilleur ») ;
                  les deux mascottes apres le R restent au canal de test (MASCOTTE_OUVERTE) */}
              <h1 className={`text-5xl sm:text-6xl lg:text-7xl serre:text-4xl font-black font-display tracking-tight text-primary drop-shadow-md${MASCOTTE_OUVERTE ? ' logo-titre' : ''}`}>
                {haies ? 'HURDLERS' : sauts ? 'JUMPER' : 'SPRINTER'}
                {MASCOTTE_OUVERTE && <img src={`${import.meta.env.BASE_URL}logo/duo-mascottes-buste.webp`} alt=""
                     className="logo-titre__duo" draggable={false} />}
              </h1>
              <p className="mt-1 md:mt-2 serre:mt-0 text-[10px] sm:text-xs md:text-base lg:text-xl serre:text-[10px] font-medium text-foreground/80 tracking-wide uppercase">
                {sauts ? <Suspense fallback={null}><SousTitreSauts tab={tab} /></Suspense>
                  : tab === 'career'
                  ? (auChoix
                      ? <>{N.getLang() === 'en' ? 'CAREER — PICK YOUR MODE' : 'CARRIÈRE — CHOISIS TON MODE'}</>
                      : legendeChoisie
                      ? <>{RACES[distanceLegende].label} &mdash; {N.getLang() === 'en' ? 'LEGEND' : 'LÉGENDE'}</>
                      : athleteChoisie
                      ? <>{N.getLang() === 'en' ? 'ATHLETE CAREER' : 'CARRIÈRE D’ATHLÈTE'}</>
                      : <>{RACES[raceKey].label} &mdash; {N.t('six_stages_bare')}</>)
                  : N.t(tab === 'oneshot' ? 'oneshot_desc' : 'versus_desc')}
              </p>
            </div>
            <div data-accueil-scene="" aria-hidden
                 style={sauts ? { minHeight: 'clamp(64px, 13vh, 108px)' } : undefined}
                 className="relative order-2 landscape:order-1 w-full max-w-md flex-1 min-h-[84px] serre:min-h-0 landscape:min-h-[96px]">
              {/* la mascotte salue, sur le cote de la scene (components/MascotteFin.tsx) */}
              {!autre && <MascotteAccueil />}
            </div>
            <div className="hidden landscape:block order-3 flex-1" />
          </div>

          {/* LE MENU, SEUL A DEFILER. Sa zone deborde de sa colonne, marge
              interieure comprise : le halo de COMMENCER (trente pixels) s'y
              dessine en entier au lieu d'etre coupe net au bord.
              PAS DE `mask-image` ICI, ni de `filter` ou de `transform` : ils
              enferment dans cette zone les ecrans `fixed` de ses descendants.
              Un fondu pose ici le 26/09 a decoupe au format du menu la
              revelation, le boss et les podiums du championnat (Championnat.tsx
              les ouvre depuis sa carte). */}
          <div ref={n => { rouleau.current = n; menuCadre.current = n; }}
               className="flex-initial landscape:flex-1 min-h-0 overflow-y-auto [overflow-anchor:none] flex flex-col
                          w-[calc(100%+4rem)] max-w-[calc(28rem+4rem)] -mx-8 px-8 -mb-4">
          <div ref={menuContenu} className="my-auto flex flex-col gap-3 sm:gap-4 md:gap-6 serre:gap-2 w-full pt-2 pb-6 serre:pt-1 serre:pb-3">

            {/* L'EDITION DU MOMENT, tout en haut de la colonne.
                Au-dessus du defi du jour parce qu'elle ne dure qu'une
                semaine, quand le defi revient tous les jours : c'est la
                seule chose de cet ecran qu'on peut rater. Hors fenetre,
                elle disparait entierement. */}
            {/* L'edition lance un 100 m : c'est un rendez-vous de Sprinter, que
                Hurdlers ne montre pas. Le defi du jour, lui, a les siens dans
                les deux jeux — voir plus bas. */}
            {/* LA NUIT DU MOLOSSE, au-dessus de l'edition de stade : c'est un
                mode entier et date, quand l'autre est un lieu de plus. Il
                s'affiche sous les memes reserves — dans Sprinter, pas dans
                Hurdlers, qui ne court pas apres les chiens. */}
            {/* LES DEFIS DES VEDETTES, tout en haut, chacun dans son jeu :
                Meba-Mickael Zeze sur l'accueil de Sprinter, Aurel Manga sur
                celui de Hurdlers (`jeux`, game/vedettes.ts). */}
            {DEFI_VEDETTE_OUVERT && !sauts && <Suspense fallback={null}><BanderoleVedette haies={haies} /></Suspense>}

            {/* LE DUEL DES EPREUVES : le serveur dit s'il est ouvert. Sprinter seulement. */}
            {!autre && <Suspense fallback={null}><BanderoleEpreuves /></Suspense>}

            {/* NOEL 2026, un 60 m : Sprinter seulement. */}
            {!autre && NOEL_OUVERT && <Suspense fallback={null}><BanderoleAvent /></Suspense>}
            {!autre && NOEL_EQUIPES_OUVERT && <Suspense fallback={null}><BanderoleNoel feu={feu} fermerFeu={() => setFeu(null)} /></Suspense>}

            {/* LE DUEL DES MARQUES, un 100 m : Sprinter seulement. */}
            {!autre && DUEL_MARQUES_OUVERT && <Suspense fallback={null}><BanderoleMarques /></Suspense>}
            {/* ...et quand il ferme, son tchat reste : le tchat du jeu. */}
            {!DUEL_MARQUES_OUVERT && <Suspense fallback={null}><TchatDuJeu /></Suspense>}


            {!autre && HALLOWEEN_OUVERT && <Suspense fallback={null}><BanderoleMolosse /></Suspense>}

            {!autre && <BanderoleEdition />}

            {/* LE DEFI DU JOUR, au-dessus du selecteur de mode.
                Il n'apparait que s'il y en a un d'ouvert : hors fenetre, hors
                classement, ou serveur muet, la carte disparait plutot que
                d'annoncer un defi qui n'existe pas.
                Dans les DEUX jeux, chacun avec ses epreuves : le 100, le 200
                et le 400 m ici, les trois courses de haies sur Hurdlers. */}
            {!sauts && <CarteObjectif
              jeu={jeu}
              onLancer={(o) => lancerObjectif(o)}
              onFin={() => { void lireObjectif(); }}
            />}

            {/* LA SÉLECTION DU CHAMPIONNAT, sur les trois onglets.
                Sous le défi du jour et au-dessus du sélecteur de mode : c'est
                une échéance, pas un mode de jeu, et elle concerne autant qui
                joue en carrière que qui ne fait que des duels.

                Elle n'apparaît que si un championnat est annoncé dans le pays
                du joueur — sinon rien, comme la carte de l'objectif. Et si le
                joueur est qualifié, elle mène au panneau du championnat, qui
                vit dans l'onglet du versus.

                Fermée avec les duels : la sélection lit leur classement, elle
                ne peut pas ouvrir avant lui. */}
            {DUELS_OUVERTS && !autre && <BanderoleSelection onVoir={() => setTab('versus')} />}

            {/* Selecteur de mode */}
            {/* Le selecteur flotte au-dessus de la piste, tres claire : sans
                fond assez opaque les onglets inactifs deviennent illisibles. */}
            <div className="flex gap-1 p-1 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10">
              {TABS.map(t => (
                <button
                  key={t.id}
                  onClick={() => { if (t.id === 'career') { setDecouverte(LEGENDE_OUVERTE && legendeDecouverte()); if (choixOffert) choisirCarriere(null); } setTab(t.id); }}
                  className={`flex-1 py-2 rounded-xl font-bold tracking-widest text-[10px] md:text-xs transition-all
                    ${tab === t.id
                      ? 'bg-primary text-background shadow-[0_0_15px_rgb(var(--primaire-rgb)/0.25)]'
                      : 'text-foreground/70 hover:text-foreground hover:bg-white/10'}`}
                >
                  {N.t(t.key)}
                </button>
              ))}
            </div>

            {/* Classement des duels : accessible depuis les trois onglets,
                c'est une facon de jouer a part entiere. La piste derriere est
                claire et bariolee — sans fond opaque le bouton s'y noie.
                Ferme tant que DUELS_OUVERTS vaut false (voir game/duels). */}
            {/* LE POULS DES DUELS (30/11, « anime-le, il faut qu'il soit le poumon du jeu ») :
                ta place, le rival a passer, ce qui bouge — et l'epee pour y aller. Toucher le
                bloc ouvre l'arene. Voir screens/arene/PoulsDuels. */}
            {DUELS_OUVERTS && (sauts
              ? <Suspense fallback={null}><PoulsSauts ouvrir={() => setTableauSauts('arene')} /></Suspense>
              : <PoulsDuels jeu={jeu} presences={presences} onOuvrir={() => setShowDuels(true)} />)}

            {/* Les chevrons indiquent aussi le sens du geste pour changer de monde. */}
            {MONDES_OUVERTS && haies && (
              <div className="flex items-center justify-center gap-2 px-1 pt-1 pb-0.5">
                <button onClick={() => allerAu('sprinter')}
                        className="flex items-center gap-1 text-[9px] tracking-widest
                                   text-white/40 hover:text-white/80 transition-colors">
                  <ChevronUp className="w-3 h-3" /> SPRINTER
                </button>
              </div>
            )}
            {/* LES MONDES DEPUIS JUMPER (15/12/2026, « il faut que ca ressemble ») : la meme
                rangee que sur Sprinter, avec Sprinter en premier — il est a gauche, comme le geste. */}
            {MONDES_OUVERTS && sauts && (
              <div className="acces-mondes">
                <button type="button" className="acces-monde acces-sprinter" onClick={() => allerAu('sprinter')}>
                  <ChevronsLeft aria-hidden="true" /> SPRINTER
                </button>
                <button type="button" className="acces-monde acces-thrower" onClick={() => allerAu('thrower')}>
                  <ChevronsLeft aria-hidden="true" /> THROWER
                </button>
                <button type="button" className="acces-monde acces-hurdlers" onClick={() => allerAu('hurdlers')}>
                  HURDLERS <ChevronsDown aria-hidden="true" />
                </button>
              </div>
            )}
            {MONDES_OUVERTS && !autre && (
              <div className="acces-mondes">
                <button type="button" className="acces-monde acces-thrower" onClick={() => allerAu('thrower')}>
                  <ChevronsLeft aria-hidden="true" /> THROWER
                </button>
                <button type="button" className="acces-monde acces-hurdlers" onClick={() => allerAu('hurdlers')}>
                  HURDLERS <ChevronsDown aria-hidden="true" />
                </button>
                <button type="button" className="acces-monde acces-jumper" onClick={() => allerAu('jumper')}>
                  JUMPER <ChevronsRight aria-hidden="true" />
                </button>
              </div>
            )}

            {tab === 'oneshot' && (sauts ? <Suspense fallback={null}><OneShotSauts /></Suspense> : <OneShotPanel />)}
            {tab === 'versus' && (sauts ? <Suspense fallback={null}><DefiSauts /></Suspense> : <ChallengePanel />)}
            {tab === 'career' && sauts && <Suspense fallback={null}><CarriereSauts ouvrir={() => setTableauSauts('top')} /></Suspense>}

            {/* LE CHOIX DE LA CARRIERE, a l'ouverture de l'onglet : deux cartes,
                la classique et la Legende — fermee, avec le compte des
                carrieres gagnees, tant qu'il en manque. Toucher une carte
                ouvre ce mode ; CHANGER ramene au choix (l'auteur, 07/10/2026).
                Sprinter seulement : la Legende se court en sprint, Hurdlers garde
                la sienne. Canal de test seulement (LEGENDE_OUVERTE). */}
            {tab === 'career' && auChoix && (
              <Suspense fallback={null}>
                {decouverte && <ChoixDeCarriere ouverte={legendeOuverte} onChoisir={choisirCarriere} />}
                {!decouverte && <ChoixDeCarriere ouverte={false} cachee onChoisir={choisirCarriere} />}
                {athleteOffre && <div className="mt-2 md:mt-3"><CarteAthlete onChoisir={() => choisirCarriere('athlete')} /></div>}
              </Suspense>
            )}

            {tab === 'career' && athleteChoisie && (
              <Suspense fallback={null}>
                <RetourAthlete onRetour={() => choisirCarriere(null)} />
                <PanneauAthlete />
              </Suspense>
            )}

            {tab === 'career' && messageMontre && !athleteChoisie && (
              <Suspense fallback={null}>
                <MessageLegende onLu={messageLu} />
              </Suspense>
            )}

            {tab === 'career' && choixOffert && !auChoix && !messageMontre && !athleteChoisie && (
              <Suspense fallback={null}>
                <RetourAuChoix mode={legendeChoisie ? 'legende' : 'classique'} onRetour={() => choisirCarriere(null)} />
              </Suspense>
            )}

            {tab === 'career' && legendeChoisie && (
              <Suspense fallback={null}>
                {vientDeCasser ? <ApparitionLegende><PanneauLegende onEpreuve={setDistanceLegende} /></ApparitionLegende>
                               : <PanneauLegende onEpreuve={setDistanceLegende} />}
              </Suspense>
            )}

            {tab === 'career' && !sauts && !auChoix && !legendeChoisie && !athleteChoisie && fissurer(<>
            {/* Les meilleurs parcours, resserres.
                Cette carte poussait COMMENCER sous la ligne de flottaison : il
                fallait derouler pour lancer une course, sur l'ecran dont c'est
                la seule raison d'etre. Trois blocs empiles sont devenus deux
                lignes, sans qu'aucune information disparaisse.

                Le titre et le bouton du TOP 500 partageaient le meme sens et
                occupaient deux etages ; ils tiennent sur une ligne. Et les
                lignes vides — celles des parcours qu'on n'a pas encore courus —
                ne sont plus dessinees : montrer cinq rangs dont quatre affichent
                « -- » prend la place de cinq resultats pour n'en donner qu'un. */}
            {!messageMontre && <div className="bg-card/70 backdrop-blur-xl border border-white/10 rounded-2xl p-3 md:p-5 serre:py-2 shadow-2xl flex flex-col gap-2 md:gap-3 serre:gap-1.5">
              <div className="flex items-center gap-2">
                <img src={`${BASE}/icons/trophy.png`} alt="" className="w-4 h-4 shrink-0" />
                {/* Le titre passe a la ligne plutot que de se faire couper :
                    sur un ecran etroit il ne tient pas a cote du bouton, et
                    « MEILLEU… » ne dit rien. Deux lignes de titre restent bien
                    plus courtes que les deux blocs empiles d'avant. */}
                <h2 className="flex-1 min-w-0 font-bold tracking-widest text-primary
                               text-[11px] md:text-sm leading-tight">
                  {N.t('best_runs')}
                </h2>
                <button
                  onClick={() => setShowTop500(true)}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-primary/10 border border-primary/30
                             text-primary font-bold tracking-widest text-[9px] md:text-[11px]
                             flex items-center gap-1.5 hover:bg-primary/20 transition-colors"
                >
                  <Globe2 className="w-3 h-3 md:w-3.5 md:h-3.5 shrink-0" />
                  {N.t('top500_court')}
                </button>
              </div>

              {/* Le record, NOMME. La liste au-dessous le contenait deja — son
                  premier rang — mais rien ne disait que c'en etait un, et le
                  mot « record » n'apparaissait nulle part dans le jeu. Il vient
                  du serveur quand le joueur a un nom : c'est alors son record a
                  LUI, telephone et ordinateur confondus, et pas celui de
                  l'appareil qu'il tient. */}
              <RecordChip race={raceKey as any} />

              {!currentRuns.length ? (
                <p className="text-[11px] md:text-sm text-center leading-snug text-muted-foreground">
                  {N.t('no_run')}
                  {' — '}
                  <span className="text-foreground/90 font-bold uppercase tracking-wide">
                    {N.t('furthest')} {furthestIci || 0} {N.t('of_six')}
                  </span>
                </p>
              ) : (
                <div className="flex flex-col gap-1 serre:[&>*:nth-child(n+4)]:hidden">
                  {currentRuns.slice(0, 5).map((run, i) => (
                    <div key={i} className="flex items-center text-[11px] md:text-sm font-mono
                                            bg-black/20 rounded-md px-2 py-1 md:px-3 md:py-1.5
                                            border border-white/5">
                      <span className="w-4 md:w-6 text-muted-foreground/50">{i + 1}.</span>
                      <span className={`font-bold ml-1 md:ml-2
                        ${i === 0 ? 'text-primary' : i < 3 ? 'text-cyan-400' : 'text-foreground'}`}>
                        {run.toFixed(2)} s
                      </span>
                      <div className="flex-1 ml-2 md:ml-4 h-1 md:h-1.5 bg-black/40 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${i === 0 ? 'bg-primary' : i < 3 ? 'bg-cyan-400' : 'bg-white/40'}`}
                          style={{ width: `${(currentRuns[0] / run) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>}

            {/* L'EPREUVE ET COMMENCER, COLLES AU BAS DU MENU (l'auteur, 21/10) :
                avec les banderoles d'evenement au-dessus, il fallait encore
                derouler pour lancer une course. Ils restent en vue, le reste
                defile dessous. */}
            <div className="sticky bottom-0 z-10 flex flex-col gap-2 pt-2 pb-1 -mx-1 px-1 rounded-2xl bg-neutral-950/90 backdrop-blur-md">
            {/* LES EPREUVES, COMME DANS LE ONE SHOT (l'auteur, 02/11) : « les epreuves en salle
                n'apparaissent pas dans le mode carriere » — le 200 et le 400 en salle n'etaient
                visibles qu'apres avoir touche le 200 ou le 400. L'interrupteur PLEIN AIR / SALLE
                les montre d'emblee, sur une ligne de trois (ChoixEpreuves.tsx). */}
            {salleCarriere && (
              <div className="flex items-center justify-between gap-2 px-1">
                <span className="text-[10px] md:text-xs font-bold tracking-widest text-primary">
                  {N.t('pick_events')}
                </span>
                <InterrupteurLieu lieu={lieuCarriere} id="carriere"
                  onChange={l => handleRaceToggle(equivalente(raceKey, l))} />
              </div>
            )}
            <LigneEpreuves
              epreuves={epreuvesCarriere}
              coche={k => raceKey === k}
              onToggle={k => handleRaceToggle(k)}
              fond="bg-card/80"
              haute
              unique
            />

            {/* Start Button */}
            <button 
              onClick={handleStart}
              className="w-full py-3 md:py-5 rounded-xl font-black font-display text-xl md:text-2xl tracking-widest text-background bg-primary hover:bg-primary/90 transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1 shadow-[0_0_30px_rgb(var(--primaire-rgb)/0.4)]"
            >
              {N.t('start')}
            </button>
            </div>

            </>)}

          </div>
          </div>
        </div>
      </div>

      {sauts && <Suspense fallback={null}><AideSauts /></Suspense>}
      <PiedLiens onTour={() => setTour(true)} haies={tutoDesHaies} sauts={sauts}
                 onTuto={() => ouvrirTutoCourse(tutoDesHaies)} />
      {/* sur PC : les badges App Store et Google Play, dans le coin (components/BadgesStores.tsx) */}
      <BadgesStores />

      {/* Les pages legales. Sur le site l'adresse suffit a les atteindre ;
          dans l'application il n'y a pas de barre d'adresse, et Play demande
          qu'un jeu ou l'on s'ecrit rende ses conditions accessibles. Elles
          s'ouvrent dans le navigateur : une page de texte posee sur une
          partie n'aurait pas de retour. La troisieme, la suppression, Play
          l'exige depuis l'app des qu'un compte existe — et un pseudo reserve
          avec son code de recuperation en est un. */}
      <div className="relative z-10 shrink-0 w-full max-w-md mx-auto
                      flex items-center justify-center gap-2
                      text-[9px] tracking-widest text-white/30">
        <a href="https://sprinter-game.com/conditions.html"
           target="_blank" rel="noopener noreferrer"
           className="py-1 hover:text-white/70 transition-colors">
          {N.t('legal_conditions')}
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://sprinter-game.com/confidentialite.html"
           target="_blank" rel="noopener noreferrer"
           className="py-1 hover:text-white/70 transition-colors">
          {N.t('legal_vie_privee')}
        </a>
        <span aria-hidden="true">·</span>
        <a href="https://sprinter-game.com/suppression.html"
           target="_blank" rel="noopener noreferrer"
           className="py-1 hover:text-white/70 transition-colors">
          {N.t('legal_suppression')}
        </a>
        {EST_NATIF && (<>
          <span aria-hidden="true">·</span>
          <button type="button" onClick={() => { void gererConsentement(); }}
                  className="py-1 tracking-widest hover:text-white/70 transition-colors">
            {N.t('legal_pub')}
          </button>
        </>)}
      </div>

      {/* A la toute premiere visite on montre le jeu avant de le faire jouer :
          un joueur qui n'a vu que l'accueil ignore qu'il existe un classement
          mondial et des defis. Le tutoriel du geste, lui, reste au moment de
          la premiere course — deux tutoriels d'affilee avant de courir, ce
          serait un de trop. */}
      {tour && <GameTour onClose={(jouer) => { marquerTourVu(); setTour(false); if (jouer) handleStart(); }} />}
      {!tour && visiteCourte && <VisiteApresLaCourse onFinie={(jouer) => { marquerTourVu(); premiersPasFaits(); if (jouer) handleStart(); }} />}

      {propose && (
        <TutoPropose
          onChoix={repondrePropose}
          cles={tutoDesHaies
            ? { t: 'tutoh_ask_t', s: 'tutoh_ask_s', oui: 'tutoh_ask_yes' }
            : { t: 'tuto_ask_t', s: 'tuto_ask_s', oui: 'tuto_ask_yes' }}
        />
      )}


      {sauts && tableauSauts && <Suspense fallback={null}>
        <TableauSauts tableau={tableauSauts} ouvrir={setTableauSauts} />
      </Suspense>}
      {!sauts && DUELS_OUVERTS && showDuels && <DuelRanking onClose={() => setShowDuels(false)} />}

      {showTop500 && (
        <LeaderboardScreen initialRace={raceKey} onClose={() => setShowTop500(false)} />
      )}
    </div>
  );
}

/**
 * LE SOLDE DE PIECES, dans le bandeau de l'accueil. Relu a chaque retour a
 * l'accueil (les gains tombent cote serveur, en duel, en objectif ou au sacre)
 * et quand le nom change. Rien tant que le nom n'est pas reserve : un nom
 * libre n'a pas de porte-monnaie (voir game/pieces.ts).
 */
function PucePieces() {
  const pieces = usePieces();
  useEffect(() => {
    rafraichirPieces();
    const relire = () => { rafraichirPieces(); };
    window.addEventListener(NOM_CHANGE, relire);
    return () => window.removeEventListener(NOM_CHANGE, relire);
  }, []);
  if (!pieces || !pieces.reserve) return null;
  return (
    <div title={`${pieces.solde} BenbeDollar`}
         className="bg-card/80 backdrop-blur-md border border-white/10 px-2 py-1.5 md:px-4 md:py-2 rounded-xl flex items-center gap-1 md:gap-1.5 text-amber-300">
      <PieceBB className="h-4 w-4 md:h-5 md:w-5" />
      {/* Affiche comme une vraie monnaie : montant puis symbole, a la francaise
          (« 26 B$ » comme « 26 € »). Le nom complet, BenbeDollar, est dans le title. */}
      <span className="font-bold text-xs md:text-sm tabular-nums whitespace-nowrap">
        {pieces.solde.toLocaleString('fr-FR')}&nbsp;B$
      </span>
    </div>
  );
}

/**
 * LA VISITE COURTE, APRES LA PREMIERE ARRIVEE (game/premiers-pas.ts). Le
 * joueur a couru : on ne lui montre plus le geste ni les etapes, seulement ce
 * qu'il ne pouvait pas deviner — le classement, le fantome, le direct.
 * Elle attend que la question du nom soit close (Bienvenue.tsx), pour ne pas
 * empiler deux fenetres.
 */
function VisiteApresLaCourse({ onFinie }: { onFinie: (jouer: boolean) => void }) {
  const [ouverte, setOuverte] = useState(true);
  const [nomClos, setNomClos] = useState(() => nomDejaDemande() || bienvenueVue() || !!getSavedName().trim());
  useEffect(() => {
    if (nomClos) return;
    const clos = () => setNomClos(true);
    window.addEventListener(BIENVENUE_CLOSE, clos);
    return () => window.removeEventListener(BIENVENUE_CLOSE, clos);
  }, [nomClos]);
  if (!ouverte || !nomClos) return null;
  return <GameTour court onClose={(jouer) => { setOuverte(false); onFinie(jouer); }} />;
}
