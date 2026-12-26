import './sprinter-i18n.js';
import { vibrationActive, sonGarde, garderSon } from './reglages';
import './coureur-hd.js';
// Les corps des athletes reels, sculptes a part : ils se posent sur
// SprinterHD, donc APRES coureur-hd.js, qui le cree.
import './coureur-vedettes.js';
import './coureur-premium.js';
import './sprinter-core.js';
import { echauffer, finirLEchauffement } from './echauffement';
import { chargerLaMusiqueDediee } from './musique-dediee';
// LA PISTE COUVERTE DE VAL-DE-REUIL (piste-salle.js) : le 60 m, le 200 et le 400 m en salle
// rejoignent les epreuves du moteur ; seule la carriere d'athlete les court pour l'instant.
import { COURSES_EN_SALLE } from './piste-salle.js';
Object.assign((globalThis as any).SprinterCore.RACES, COURSES_EN_SALLE);
import './chiffres-piste.js';
// Le registre des images de decor : les modules qui suivent y prennent les
// leurs, decodees, et le decompte attend celles qui manquent (chargement.ts).
import './images-pretes.js';
// La couche de finition s'installe sur globalThis AVANT le rendu qui l'appelle.
// L'ordre compte : `sprinter-app.js` la cherche a chaque image plutot qu'au
// chargement (voir PREM()), donc le jeu demarrerait meme sans — mais il
// demarrerait alors sans finition pendant les premieres images.
import './rendu-premium.js';
// Le vide sous la piste intergalactique : etoiles, nebuleuses, planetes.
import './decor-cosmos.js';
// La piste arc-en-ciel : ses couloirs de lumiere, ses reflets, ses guirlandes.
import './piste-arc-en-ciel.js';
import './ruelle-nuit.js';
// Les decors des stades, rendus dans Blender : le manifeste d'abord (ou est le
// pied de chaque piece dans son image), puis le module qui les pose.
import decorsManifeste from './decors-manifeste.json';
(globalThis as any).SprinterDecorsManifeste = decorsManifeste;
// La serie ULTRA des memes pieces (fabriquer.py --ultra), pour une toile a
// trois pixels par point : voir rendu() dans decors-stades.js.
import decorsManifesteUltra from './decors-manifeste-ultra.json';
(globalThis as any).SprinterDecorsManifesteUltra = decorsManifesteUltra;
import './decors-stades.js';
// Le Champ-de-Mars : ses pieces rendues dans Blender (tools/blender/decors/
// champ-de-mars.py), puis le module qui les pose — et qui dessine a la main
// ce qui n'est pas encore charge.
import champDeMarsManifeste from './champ-de-mars-manifeste.json';
(globalThis as any).ChampDeMarsManifeste = champDeMarsManifeste;
import champDeMarsManifesteUltra from './champ-de-mars-manifeste-ultra.json';
(globalThis as any).ChampDeMarsManifesteUltra = champDeMarsManifesteUltra;
import './decor-champ-de-mars.js';
// Le public des gradins, rendu dans Blender : son manifeste, puis ses rangees.
import tribuneManifeste from './tribune-manifeste.json';
(globalThis as any).SprinterTribuneManifeste = tribuneManifeste;
// L'atlas du palier ULTRA (tribune.py --ultra), une fois et demie plus dense :
// tribune.js n'en charge qu'un, selon la densite de la toile.
import tribuneManifesteUltra from './tribune-manifeste-ultra.json';
(globalThis as any).SprinterTribuneManifesteUltra = tribuneManifesteUltra;
// Les memes sous la camera a 15° (tribune.py --angle 15) : Legende, Champ-de-Mars.
import tribuneManifeste15 from './tribune-manifeste-a15.json';
(globalThis as any).SprinterTribuneManifeste15 = tribuneManifeste15;
import tribuneManifesteUltra15 from './tribune-manifeste-ultra-a15.json';
(globalThis as any).SprinterTribuneManifesteUltra15 = tribuneManifesteUltra15;
import './tribune.js';
// La couleur du logo des panneaux, choisie pour se detacher de chaque stade.
import './teintes-pub.js';
// La lumiere de l'heure : les stades a ciel de jour se courent a l'heure ou
// l'on joue. Lue a l'usage par sprinter-app.js (HEURE()), comme la finition.
import './heure-du-jour.js';
import './sprinter-app.js';
import { useSyncExternalStore } from 'react';
import { jugerLaCourse } from './fete';
import type { RaceKey } from './leaderboard';
import { suivreTunnel, etapeTunnel, mesurerFinIntro } from './tunnel';
import { premiereArrivee } from './premiers-pas';
import { contexteDeLaCourse } from './contexte-course';
import { DUEL_MARQUES_OUVERT, NOEL_OUVERT, NOEL_EQUIPES_OUVERT, RENDU_3D } from './canal';
import { compterCarriere, poserLesCarrieresDAvant } from './legende/compte';
import { crediterEtape } from './pieces';
import { jouerLeFauxDepart, rangerLeFauxDepart } from './faux-depart';
import { lancerChargement, chargementFini, partChargee, stadeEnPreparation, avancerLePublic, avancerLesMaillages,
         courseLancee } from './chargement';

export const SprinterI18N = (globalThis as any).SprinterI18N;
export const SprinterCore = (globalThis as any).SprinterCore;
export const SprinterApp = (globalThis as any).SprinterApp;

// RACES and LEVELS live on SprinterCore; mirror them onto SprinterApp so
// consumers can destructure either object.
SprinterApp.RACES = SprinterCore.RACES;
SprinterApp.LEVELS = SprinterCore.LEVELS;
SprinterApp.C = SprinterCore.C;

/**
 * LE STARTER EST MUET.
 *
 * Le decompte sonnait trois bips avant le coup de feu — l'appel aux marques,
 * puis « prets ». On les a coupes : trois impulsions egalement espacees
 * annoncent la quatrieme, et le joueur part alors sur une pulsation qu'il
 * compte, et non au coup de feu. C'est la reaction elle-meme qu'on mesure
 * faux. Le decompte se voit toujours a l'ecran ; seule la detonation
 * s'entend.
 *
 * Le geste est garde dans la boucle plutot que supprime : ce reglage a
 * change deux fois, il changera peut-etre encore, et le remettre ne doit
 * pas demander de rouvrir la boucle de jeu.
 */
const STARTER_MUET = true;

// Le moteur est du JavaScript ancien, sans acces aux modules : il previent
// par ce crochet quand une course est terminee, et la couche moderne se
// charge de l'envoyer.
// le son coupe la derniere fois le reste a l'ouverture
if (!sonGarde()) SprinterApp.Audio_.on = false;

// Jeu passe a l'arriere-plan (autre appli, ecran verrouille) : on suspend le
// son du jeu, sinon la musique continue de jouer hors de l'appli (9/11).
function sonAuFond(cache: boolean) {
  const c = SprinterApp.Audio_.ctx as AudioContext | null;
  if (!c) return;
  if (cache) c.suspend().catch(() => { });
  else if (c.state === 'suspended') c.resume().catch(() => { });
}
document.addEventListener('visibilitychange', () => sonAuFond(document.hidden));
// Dans l'appli, la WebView ne previent pas toujours : l'etat d'Android/iOS fait foi.
if ((window as any).Capacitor?.isNativePlatform?.()) {
  import('@capacitor/app').then(({ App }) =>
    App.addListener('appStateChange', ({ isActive }) => sonAuFond(!isActive))).catch(() => { });
}

SprinterApp.G.onRaceRecorded = (race: string, t: number, mode: string, level: number) => {
  // Le vrai mode se lit ICI, tant que les drapeaux de la course sont encore
  // poses : l'envoi part apres un import differe, et l'ecran de fin ou le
  // retour a l'accueil peuvent les avoir effaces entre-temps.
  pushFinishedRace(race, t, mode, level, contexteDeLaCourse(SprinterApp.G));
  if (!SprinterApp.G.rejeu) etapeTunnel('arrivee');
  // Les premiers pas (game/premiers-pas.ts) : la premiere course est finie, le
  // coach se tait, et l'ecran de fin demandera de signer ce chrono.
  // Sans regarder `premiereCourse`, qui ne vit qu'en memoire : l'appli fermee avant
  // la ligne le perdait, et le nom n'etait plus jamais demande. `premiereArrivee`
  // ne fait rien si les premiers pas sont finis. Pas en direct : la fenetre du nom
  // couvrirait le resultat du duel, elle attend la course suivante.
  if (!SprinterApp.G.rejeu) {
    SprinterApp.G.premiereCourse = false;
    if (!SprinterApp.G.liveOn) premiereArrivee(t);
  }
  // Le chrono se juge ici et nulle part ailleurs : c'est le seul endroit ou
  // l'on voit passer TOUTES les courses terminees, carriere comme one shot,
  // et ou l'historique de la distance est encore sous la main. L'ecran de fin
  // n'aura plus qu'a laisser tomber les confettis.
  jugerLaCourse(race, t, SprinterApp.G.player);
  // LE DUEL DES MARQUES : chaque 100, 200 ou 400 m termine compte pour le
  // camp du joueur, s'il court l'epreuve qu'il a choisie (marques.ts trie).
  // La trace est copiee ICI — le moteur la range puis la remet a zero au
  // depart suivant, et l'envoi part apres un import differe.
  if (DUEL_MARQUES_OUVERT && (race === '100' || race === '200' || race === '400')
      && t != null && !SprinterApp.G.rejeu) {
    const trace = Array.isArray(SprinterApp.G.recTrace) ? SprinterApp.G.recTrace.slice() : [];
    const ctx = contexteDeLaCourse(SprinterApp.G);
    // Un duel contre le fantome d'un coureur du duel (DuelMarques.tsx) porte
    // sa cible dans les options du depart : « retenter » les reprend, et
    // « recommencer » repart sans, donc hors duel.
    const dm = (SprinterApp.G.shotOpts || {}).duelMarques;
    const cible = dm && SprinterApp.G.ghostSet ? String(dm.cible || '') || null : null;
    import('./marques').then(m => m.envoyerCourse(race, t, trace, ctx, cible)).catch(() => { /* hors ligne */ });
  }
  // LE DUEL DES EPREUVES : toute course de vote envoie sa trace (elle devient
  // le fantome du joueur) ; partie de la banderole contre un fantome, elle
  // porte sa cible et juge l'attaque. Copiee ICI pour la meme raison qu'au-dessus.
  if ((race === '60' || race === '200s' || race === '400s') && t != null && !SprinterApp.G.rejeu) {
    const trace = Array.isArray(SprinterApp.G.recTrace) ? SprinterApp.G.recTrace.slice() : [];
    const de = (SprinterApp.G.shotOpts || {}).duelEpreuves;
    const cible = de && SprinterApp.G.ghostSet ? String(de.cible || '') || null : null;
    import('./duel-epreuves').then(m => m.envoyerCourse(race, t, trace, cible)).catch(() => { /* hors ligne */ });
  }
  // NOEL 2026 : une course partie de l'ecran de Noel (game/noel.ts) devient le
  // fantome du joueur, et juge la cible si elle en avait une. Seulement si le
  // depart portait `noel` : un 60 m ordinaire ne touche pas a l'arene.
  const noel = (SprinterApp.G.shotOpts || {}).noel;
  if (NOEL_OUVERT && noel && race === '60' && t != null && !SprinterApp.G.rejeu) {
    const trace = Array.isArray(SprinterApp.G.recTrace) ? SprinterApp.G.recTrace.slice() : [];
    const cible = noel.cible && SprinterApp.G.ghostSet ? String(noel.cible) : null;
    import('./noel').then(m => m.envoyerCourse(t, trace, cible)).catch(() => { /* hors ligne */ });
  }
  // NOEL 2026, les quatre equipes (game/noel-equipes.ts) : une epreuve en salle
  // de manche, ou le 200 m du departage des chefs.
  const noelEq = (SprinterApp.G.shotOpts || {}).noelEquipes;
  if (NOEL_EQUIPES_OUVERT && noelEq && ['60', '200s', '400s', '60h'].includes(race) && t != null && !SprinterApp.G.rejeu) {
    const trace = Array.isArray(SprinterApp.G.recTrace) ? SprinterApp.G.recTrace.slice() : [];
    const cible = noelEq.cible && SprinterApp.G.ghostSet ? String(noelEq.cible) : null;
    // `chef` : le 200 m couru pour la place du chef de son clan (noel-equipes.ts, courirPourLaPlace)
    import('./noel-equipes').then(m => m.envoyerCourse(race, t, trace, cible, noelEq.chef === true)).catch(() => { /* hors ligne */ });
  }
  // LE CALENDRIER DE L'AVENT (game/avent.ts) : une course partie d'une case se juge
  // contre son chrono a battre ; la victoire ouvre le chapitre et la case suivante.
  const avent = (SprinterApp.G.shotOpts || {}).avent;
  if (NOEL_OUVERT && avent && Number.isInteger(avent.n) && t != null && !SprinterApp.G.rejeu) {
    import('./avent').then(m => m.arrivee(avent.n, t)).catch(() => { /* */ });
  }
};

// UNE ETAPE DE LA LEGENDE (finishRace, `horsClassement`) : on y court sur une allure a part, son chrono n'entre donc ni a
// l'historique, ni au TOP 500, ni aux records. L'arrivee se compte, et la fete de la course d'avant ne traine pas.
SprinterApp.G.onArriveeHorsClassement = () => {
  if (!SprinterApp.G.rejeu) etapeTunnel('arrivee');
  jugerLaCourse('', null, null);
};

// Meme crochet, pour une CARRIERE gagnee de bout en bout : le compte qui
// ouvre la Legende (game/legende/compte.ts). Il tourne sur les deux canaux —
// la Legende, elle, ne se voit que sur celui de test (canal.ts).
SprinterApp.G.onCarriereGagnee = (race: string) => { compterCarriere(race); };

// Et pour CHAQUE ETAPE de carriere gagnee : les pieces (game/pieces.ts). Ce
// qu'elles rapportent s'ajoute a G.runPieces, que l'ecran du sacre affiche
// (GainsCarriere.tsx) — seulement si la carriere n'a pas change entre-temps.
SprinterApp.G.onEtapeGagnee = (parcours: string, race: string, etape: number) => {
  void crediterEtape(parcours, race, etape).then(n => {
    const G = SprinterApp.G;
    if (n > 0 && G.runId === parcours) G.runPieces = (G.runPieces || 0) + n;
  });
};

// ...ET CELLES D'AVANT CE COMPTE, retrouvees une fois par appareil dans ce qu'il
// a garde (un minimum : voir estimerLesCarrieresDAvant). Apres le chargement de
// tous les modules — les haies posent leurs epreuves dans RACES en arrivant —,
// et avant toute course : faite pendant un sacre, la recherche compterait deux
// fois la carriere qu'on vient de gagner.
setTimeout(() => {
  try {
    poserLesCarrieresDAvant((epreuve: string) => {
      const R = SprinterCore.RACES && SprinterCore.RACES[epreuve];
      const etape6 = R && Array.isArray(R.ranges) ? R.ranges[5] : null;
      return etape6 && typeof etape6[0] === 'number' ? etape6[0] : null;
    });
  } catch { /* rien de retrouve : le compte part de ce qu'il a */ }
}, 0);

export type GameState = {
  state: 'open' | 'title' | 'cut' | 'count' | 'race' | 'result' | 'over' | 'winall' | 'falseout';
  elapsed: number;
  countT: number;
  openT: number;
  /** La part des images chargee par l'ecran d'ouverture, de 0 a 1. */
  chargement: number;
  /**
   * Ce que le starter a deja dit : 0 rien, 1 « a vos marques », 2 « pret »,
   * 3 le coup est parti. C'est ce que le tableau de course affiche a la place
   * du decompte, sur le canal de test — celui qui essaie le starter. Dans le
   * jeu publie, le depart reste un decompte et ce nombre ne bouge pas de 0 :
   * c'est `countT` qu'on y lit.
   */
  starter: number;
  shake: number;
  flash: number;
  stumbleFlash: number;
  reactFlash: number;
  transFlash: number;
  falseFlash: number;
  /** Le dernier geste du joueur — le casse, un coup de coude, le couloir 2 (annoncerGeste, sprinter-app.js). */
  geste: { cle: string; sous: string | null; ton: string } | null;
  gesteFlash: number;
  cut: any;
  /** Le sacre qui s'efface par-dessus le generique, pendant le croisement. */
  sortie: any;
  levelIdx: number;
  raceKey: RaceKey;
  won: boolean;
  player: any;
  runners: any[];
  champion: string;
  championTime: number;
  runTime: number;
  furthest: Record<RaceKey, number>;
  badge: [string, string] | null;
  runRank: number | null;
  runs: Record<RaceKey, number[]>;
  skipArm: number;
  overChoice: number;
  ranking: any[];
  runSplits: number[];
  mode: 'campaign' | 'oneshot';
  shotRaces: string[];
  shotIdx: number;
  ghostName: string;
  ghostTime: number;
  challenge: any;
  paused: boolean;
  falseOut: boolean;
  /** Mode fantome : ou en est l'adversaire, en direct. */
  ghostOn: boolean;
  ghostD: number;
  ghostDone: boolean;
  /** Course en direct : l'adversaire court en meme temps. */
  liveOn: boolean;
  liveNom: string;
  liveResultat: any;
  /** Les points du duel du direct, tels que la salle les a annonces. */
  liveDuel: any;
  /** Le mot que le vainqueur du duel en direct m'a laisse (MotDuelDirect). */
  liveMot: any;
  /**
   * Le photo-finish d'une arrivee serree en direct, voir suivrePhoto dans
   * sprinter-app.js. `lui` est nul tant que son chrono n'est pas arrive.
   */
  photo: { etat: 'attente' | 'tranche'; nom: string; moi: number;
           lui: number | null; ecartM: number } | null;
  /**
   * La revision de l'interface : elle change quand ce que tous les ecrans
   * lisent hors du magasin change — la langue, le son, le jeu. MainGame la
   * suit, et tout l'arbre se redessine avec lui. Voir rafraichirTout.
   */
  rev: number;
};

// Create a reactive store to expose the game state to React without Zustand
class Store {
  state: GameState;
  listeners: Set<() => void>;

  constructor() {
    this.state = { ...SprinterApp.G, rev: 0 };
    this.listeners = new Set();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot() {
    return this.state;
  }

  setState(newState: Partial<GameState>) {
    this.state = { ...this.state, ...newState };
    this.listeners.forEach((l) => l());
  }
}

export const gameStore = new Store();

/**
 * L'ETAT DU JEU, POUR UN COMPOSANT — ET SEULEMENT CE QU'IL EN LIT.
 *
 * Le moteur publie a chaque image (updateLogic). Le selecteur s'appliquait
 * APRES l'abonnement : chaque composant abonne se redessinait donc a chaque
 * image, quel que soit ce qu'il lisait — MainGame compris, et tout l'arbre
 * avec lui. Mesure en course sur un telephone emule : React y prenait
 * pres de dix pour cent du temps de l'image.
 *
 * Le selecteur passe maintenant DANS useSyncExternalStore : un composant ne
 * se redessine que si la valeur qu'il selectionne change (Object.is). D'ou
 * deux regles :
 *  - selectionner des VALEURS SIMPLES. `player` et `runners` sont les memes
 *    objets d'une image a l'autre, modifies en place : `s => s.player` ne
 *    change jamais. Un composant qui doit suivre la course selectionne ce qui
 *    bouge (`s => s.elapsed`) ; un autre, le champ qu'il lit
 *    (`s => !!s.player?.finished`) ;
 *  - ne jamais fabriquer d'objet dans un selecteur (`s => ({ ... })`) : un
 *    objet neuf a chaque appel, et React boucle.
 * Un selecteur peut lire le moteur lui-meme (`() => !!SprinterApp.G.x`) : il
 * est reevalue a chaque publication.
 * Sans selecteur, le composant se redessine a chaque publication, comme avant.
 */
const abonner = (l: () => void) => gameStore.subscribe(l);
const toutLEtat = () => gameStore.getSnapshot();
export function useGameStore(): GameState;
export function useGameStore<T>(selector: (state: GameState) => T): T;
export function useGameStore<T>(selector?: (state: GameState) => T) {
  return useSyncExternalStore<T | GameState>(abonner, selector ? () => selector(gameStore.getSnapshot()) : toutLEtat);
}

/**
 * LA PUBLICATION COURTE D'AVANT LE DEPART PORTE AUSSI CE QUI DIT QUELLE COURSE
 * PART. Pendant la preparation du stade, les attitudes, la presentation ou le
 * rappel, le moteur ne publie que l'essentiel. Il ne publiait que l'ecran et
 * le decompte : au passage a `count`, l'interface lisait donc le mode et
 * l'epreuve de l'accueil — « carriere », epreuve 0. La camera du one shot
 * (useFilmerLeOneShot, film-course.ts), qui ne decide qu'a ce passage, ne
 * filmait ainsi aucun one shot lance de l'accueil, et repartait de zero a la
 * deuxieme epreuve d'un one shot multiple.
 */
function publierLePassage(extra: Partial<GameState>) {
  gameStore.setState({ state: G.state, mode: G.mode, shotIdx: G.shotIdx, liveOn: G.liveOn, ...extra });
}

/**
 * Redessiner toute l'interface : ce qu'elle lit hors du magasin vient de
 * changer — la langue de ses textes, l'icone du son, le jeu courant. C'est ce
 * que faisait `gameStore.setState({})` quand tout se redessinait a chaque
 * publication ; il faut maintenant le dire (voir `rev`).
 */
let revision = 0;
export function rafraichirTout() {
  gameStore.setState({ rev: ++revision });
}

// We'll write the update loop here
const { G, Audio_, clamp, THEMES, LEVELS, RACES } = SprinterApp;

// Les images des decors et du public, pendant l'ecran d'ouverture.
lancerChargement();
const { C } = SprinterCore;
const { N } = SprinterI18N;

/**
 * UNE SECOUSSE DE `ms` MILLISECONDES, SUR LE SITE COMME DANS L'APPLICATION.
 *
 * Les durees ci-dessous ont ete choisies pour l'API Vibration. L'application
 * passait par `Haptics.impact`, qui n'a que trois crans fixes : sur Android,
 * LIGHT vibre 50 ms et MEDIUM 43 ms plus fort. Tout ce qui tenait sous 12 ms
 * tombait dans LIGHT — la foulee de 6 ms vibrait huit fois plus longtemps
 * que sur le site, et un ciseau ne se distinguait plus d'une foulee.
 * `Haptics.vibrate` garde la duree demandee ; `impact` ne reste qu'en repli.
 *
 * SAUF SUR IPHONE (11/12/2026, « chaque click j'ai un delai, en tapotant
 * l'ecran se fige », un joueur sur iPhone 15, appli 1.0.33). Sur iOS,
 * `Haptics.vibrate` (@capacitor/haptics, Haptics.swift) cree un CHHapticEngine
 * NEUF a chaque appel et le demarre sur le fil principal — celui qui livre
 * les touchers a la page —, puis lui pose un resetHandler qui le retient
 * lui-meme : le moteur n'est jamais libere. Une secousse par foulee, c'etait
 * des centaines de moteurs haptiques vivants par partie, et des touchers en
 * retard. iOS repasse donc par `impact` (UIImpactFeedbackGenerator, sans
 * moteur a creer) ; Android garde `vibrate` et sa duree.
 */
const IOS_NATIF = (() => {
  try { return (window as any).Capacitor?.getPlatform?.() === 'ios'; } catch { return false; }
})();
export function buzz(ms: number) {
  if (!vibrationActive()) return;
  try {
    const h = (window as any).Capacitor?.Plugins?.Haptics;
    if (h) {
      const repli = () => h.impact({ style: ms > 12 ? 'MEDIUM' : 'LIGHT' }).catch?.(() => { });
      if (IOS_NATIF) repli();
      else if (typeof h.vibrate === 'function') h.vibrate({ duration: ms }).catch?.(repli);
      else repli();
      return;
    }
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch (e) { }
}

/**
 * PENDANT LA COURSE, LE TELEPHONE VIBRE BAS ; A LA HAIE, UN PEU PLUS.
 *
 * Une secousse par foulee, a dix foulees par seconde, finit en bourdonnement
 * continu qui couvre tout le reste. Toute la course vibre donc au plus bas
 * (foulee, accroc), sur le plat comme entre deux haies. Les gestes de la haie
 * (appel, ciseau, frappe en l'air) vibrent un peu plus qu'avant : c'est
 * l'ecart qui dit au pouce qu'il passe de la course a l'obstacle.
 */
const COURSE = { foulee: 4, accroc: 18 };
const HAIE = { appel: 22, ciseau: 14, rate: 26, vol: 14 };

/**
 * Safari sur iOS n'implemente pas l'API Vibration, et ne l'a jamais fait :
 * aucun iPhone, aucune version. Android rend donc une petite secousse a
 * chaque foulee reconnue et une plus franche a chaque faux pas, quand
 * l'iPhone ne rend rien du tout.
 *
 * Cette secousse n'est pas un ornement : c'est la boucle de retour qui
 * permet de tenir l'alternance sans regarder ses pouces. Prive de ce canal,
 * on court a l'aveugle en fixant le coureur, le rythme se delite, et les
 * repetitions — seule cause de chute du jeu — se multiplient.
 *
 * Faute de vibreur, on rend le meme signal en vision peripherique.
 */
export const HAS_VIBRATION = typeof navigator !== 'undefined' &&
  (typeof navigator.vibrate === 'function' ||
   !!(window as any).Capacitor?.Plugins?.Haptics);

type Cue = (side: 'left' | 'right', kind: 'step' | 'trip') => void;
let stepCue: Cue | null = null;
export function setStepCue(fn: Cue | null) { stepCue = fn; }
function cue(side: 'left' | 'right', kind: 'step' | 'trip') {
  if (!HAS_VIBRATION && stepCue) stepCue(side, kind);
}

// Deux appuis du meme cote separes de moins de DUP_MS ne sont pas une faute
// de jeu : personne ne tape deux fois le meme pad en 80 ms. C'est un rebond
// du pouce, un double contact, ou la repetition automatique d'une touche
// maintenue. Les compter comme une repetition, c'est offrir une chute pour
// rien. On les ignore purement et simplement.
const DUP_MS = 80;
// Un appui du meme cote qui arrive apres un temps mort n'est pas une faute
// non plus : c'est le signe qu'un appui s'est perdu en route. Le joueur a
// bien alterne, mais le systeme n'a pas transmis un des deux coups — bord de
// l'ecran capte par un geste du systeme, doigt mal pose, image sautee. Une
// vraie faute, elle, tombe dans la cadence. On compare donc l'ecart au rythme
// que le joueur tient : au-dela de MISSED_BEAT fois sa cadence, il manque un
// temps, et on traite l'appui comme une alternance normale.
const MISSED_BEAT = 1.55;
let lastSide: 'left' | 'right' | null = null;
let lastAt = 0;
let cadence = 0;   // moyenne glissante de l'ecart entre deux appuis, en ms

/**
 * Charge en tache de fond les noms du haut du TOP 500, dont les Jeux
 * mondiaux garnissent leur plateau. buildLevel est synchrone : les noms
 * doivent etre la avant la course, pas pendant. Si le reseau ne repond pas,
 * G.topNames reste vide et le plateau maison sert de repli.
 */
export function primeTopNames(races: readonly RaceKey[] = ['100', '200', '400']) {
  import('./leaderboard').then(({ fetchTopNames }) => {
    races.forEach(race => {
      fetchTopNames(race)
        .then(names => { G.topNames[race] = names; })
        .catch(() => { /* repli sur le plateau maison */ });
    });
  });
}

/**
 * Une course vient de se terminer : on la pousse a l'historique distant, pour
 * qu'elle suive le joueur d'un appareil a l'autre. Le moteur l'a deja rangee
 * en local, cet envoi ne bloque donc rien.
 */
export function pushFinishedRace(race: string, seconds: number, mode: string, level: number, contexte?: string) {
  import('./history').then(({ pushRace }) => pushRace(race as any, seconds, mode, level, contexte))
    .catch(() => { /* module ou reseau indisponible : le local suffit */ });
  // Le profil garde sous le nom (profil.ts), une fois l'arrivee rangee par le
  // moteur : la carriere ne s'ecrit qu'apres ce crochet.
  setTimeout(() => { import('./profil').then(m => m.envoyerProfil()).catch(() => { /* reessaye au prochain envoi */ }); }, 1500);
  // Le record de l'appareil vient peut-etre de bouger, et l'ecran d'arrivee
  // s'affiche avant que le serveur en sache quoi que ce soit. Sans cette
  // ligne, il annoncerait « record 8,50 s » sous le 8,43 s qu'il vient
  // lui-meme d'afficher.
  //
  // Import differe, comme au-dessus : `record.ts` importe ce module, et une
  // dependance circulaire au chargement laisserait `SprinterApp` indefini.
  import('./record').then(({ noterCourse }) => noterCourse(race as any))
    .catch(() => { /* l'affichage du record n'est pas vital a la course */ });
}

/** Nouvelle course : le rythme de la precedente n'a rien a y faire. */
export function resetInputRhythm() {
  lastSide = null; lastAt = 0; cadence = 0;
}

const IS_IOS = typeof navigator !== 'undefined' && (
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && (navigator as any).maxTouchPoints > 1));

/**
 * Le jeu se joue-t-il au doigt ? Regle la tolerance aux fautes d'appui.
 * iOS perd nettement plus d'appuis qu'Android a cadence de course, sans que
 * la cause ait pu etre isolee : a geste identique les joueurs iPhone chutent
 * beaucoup plus. En attendant d'en trouver l'origine, on compense.
 */
export function setTouchInput(on: boolean) {
  C.STUMBLE_INPUT_SCALE = on
    ? (IS_IOS ? C.STUMBLE_IOS_SCALE : C.STUMBLE_TOUCH_SCALE)
    : 1;
}

/** La duree ecrite de l'animation d'ouverture, et sa vitesse de lecture. */
const OUVERTURE_FIN = 6.4;
const OUVERTURE_VITESSE = 2;

/**
 * « Tap to start » fait enfin ce qu'il dit : toucher l'ecran d'ouverture saute
 * l'animation. Le passage a l'accueil attend encore les images de la premiere
 * course (chargement.ts) — c'est la barre qui le montre.
 */
export function passerLOuverture() {
  if (G.state === 'open') G.openT = Math.max(G.openT, OUVERTURE_FIN);
}

/** Le dernier pave touche et quand (performance.now()), pour le coach. */
export function dernierAppui(): { cote: 'left' | 'right' | null; a: number } {
  return { cote: lastSide, a: lastAt };
}

export function padPress(side: 'left' | 'right') {
  if (G.paused) return;               // course suspendue : les pads sont muets
  // Un elimine du tournoi en direct regarde depuis les tribunes : ses appuis
  // ne font courir personne, et un appui pendant le decompte le sortirait
  // pour un faux depart dans une manche qu'il ne court pas.
  if (G.spectateur && G.liveOn && !G.champDirect) return;
  const now = performance.now();
  const gap = lastAt ? now - lastAt : 0;
  const repeat = side === lastSide;

  if (repeat && lastAt && gap < DUP_MS) return;          // rebond, on ignore
  const missedBeat = repeat && cadence > 0 && gap > cadence * MISSED_BEAT;

  lastSide = side; lastAt = now;
  // Un temps mort fausserait la cadence : on ne l'y verse pas.
  if (gap > 0 && gap < 1000 && !missedBeat) {
    cadence = cadence ? cadence * 0.7 + gap * 0.3 : gap;
  }

  if (G.state === 'count') {
    // PENDANT LE CRI D'AVANT LES BLOCS, rien n'est annonce : on ne peut pas
    // partir avant un depart qui n'a pas commence (voir G.avantDepart). Ni
    // pendant que le stade se prepare, qui vient avant.
    if (G.enPreparation) return;
    if (G.avantDepart && G.avantDepart.reste > 0) return;
    // EN CHAMPIONNAT, LE TELEPHONE NE SE JUGE PAS. Il dit a la salle qu'on
    // est parti avant le coup, et a quel instant ; c'est elle qui decide du
    // rappel et du carton (voir worker/src/faux-depart.js). Rien ici ne
    // gele le coureur ni ne l'elimine : si la salle ne retient rien, il part
    // simplement sans bonus de reaction.
    //
    // Pas pendant la presentation ni pendant la scene du rappel (`countT`
    // suspendu a -99) : aucun depart n'est annonce, on ne peut pas partir
    // avant lui.
    if (G.champDirect) {
      if (!G.player.jumped && !G.spectateur && !G.rappel && G.countT > -90) {
        G.player.jumped = true;
        salleLive?.fauxDepart?.((G.countT - 3) * 1000);
        buzz(40);
      }
      return;
    }
    // EN RELAIS AUSSI, C'EST LA SALLE QUI JUGE. Le faux depart du premier
    // relayeur elimine toute l'equipe — et lui seul le sait, sur son ecran.
    // Il passait par l'elimination du one-shot : ecran « LE DUEL EST
    // PERDU » ici, et rien la-bas — la salle gardait l'equipe en course, le
    // classement ne se refermait qu'a la deconnexion. On le lui dit donc, et
    // c'est elle qui elimine, ce que l'ecran du relais montre ensuite.
    // Les trois autres attendent debout dans leur zone : il n'y a pas de
    // blocs, pas de depart a voler, leurs appuis du decompte ne comptent pas.
    const rang = G.liveOn && G.raceKey === '4x100' ? G.player.relaisRang : null;
    if (rang) {
      if (rang === 1 && !G.player.jumped) {
        G.player.jumped = true;
        salleLive?.fauxDepart?.((G.countT - 3) * 1000);
        buzz(120);
      }
      return;
    }
    // LE DEPART DEBOUT (la nuit du molosse) N'ELIMINE PAS. On y fuit, on ne
    // s'aligne pas : partir avant le signal fige le coureur un instant et lui
    // retire le gain de la reaction, comme en carriere, sans finir la nuit.
    if (G.departDebout) {
      if (!G.player.jumped) {
        G.player.jumped = true;
        G.player.freeze = C.FALSE_START_FREEZE;
        G.falseFlash = 1.6; G.shake = 0.5; Audio_.sfx('trip'); buzz(30);
      }
      return;
    }
    if (!G.player.jumped) {
      // Le faux depart elimine (one-shot, defi, carriere) ; ou falseStartOut
      // le refuse (premiere course du joueur), il coute un blocage au pistolet.
      if (SprinterApp.falseStartOut()) { buzz(120); return; }
      G.player.jumped = true;
      G.player.freeze = C.FALSE_START_FREEZE;
      G.falseFlash = 1.6; G.shake = 0.7; Audio_.sfx('trip'); buzz(30);
    }
    return;
  }
  if (G.state !== 'race') return;
  // Parti des blocs : la marche du tunnel ou l'on sait qu'il a joue, et pas
  // seulement regarde le decompte. Voir game/tunnel.ts.
  if (!G.rejeu && !G.spectateur) etapeTunnel('premier_appui');

  // LE SAUT EN LONGUEUR, avant tout le reste. Sur la piste d'elan, un appui
  // est une foulee ; dans le dernier metre, c'est l'appel ; en l'air, un
  // ciseau ou le ramene. C'est le jeu du saut qui le dit (longueur-course.js),
  // et il rend `null` quand l'appui est une foulee ordinaire, que le moteur
  // traite comme au 100 m.
  if (G.appuiSaut) {
    const geste = G.appuiSaut(side);
    if (geste) {
      buzz(geste === 'appel' ? 22 : geste === 'ramene' ? 16 : 6);
      cue(side, 'step');
      return;
    }
  }

  // LE PAVE FAIT LA HAIE.
  //
  // Dans la fenetre d'approche, cet appui n'est pas une foulee de plus : c'est
  // l'APPEL, et le moteur ne doit pas le voir passer une seconde fois —
  // appeler() fait deja tout ce que fait press(), et davantage (le rythme, la
  // jambe, la poussee mesuree sur Jackson). On sort donc ici.
  //
  // C'est aussi ce qui rend le geste gratuit : le pouce ne quitte pas son pave,
  // il y reste appuye. Le maintien porte le vol — ou l'on ne doit de toute
  // facon plus marteler — et le relache fait le ciseau (padRelease).
  if (G.appelHaies) {
    const juge = G.appelHaies(side);
    if (juge) { buzz(HAIE.appel); cue(side, 'step'); return; }
  }

  // EN L'AIR, LES PAVES NE POUSSENT PLUS — ILS COUTENT.
  //
  // Runner.press() sort a sa premiere ligne quand le coureur est gele, AVANT
  // de noter la touche : une frappe donnee au-dessus d'une haie ne coutait donc
  // rien, et l'on pouvait tenir sa cadence a travers les dix sans jamais lever
  // les pouces. C'est la moitie de la raison pour laquelle Hurdlers se joue
  // comme Sprinter. Le detour se fait ici, avant le moteur, et le crochet vient
  // des haies (haies-course.js) — le moteur ne les connait toujours pas.
  //
  // Le retour rouge est volontaire : une frappe qui coute doit se voir a
  // l'instant ou elle part, sans quoi le joueur n'apprend jamais a lever le
  // pouce. Plus bref et plus pale qu'un vrai accroc — ce n'est pas une chute.
  if (G.volHaies && G.volHaies()) {
    G.stumbleFlash = 0.35;
    cue(side, 'trip');
    buzz(HAIE.vol);
    return;
  }

  // Appui manifestement perdu : le joueur a bien alterne, le moteur ne doit
  // pas y voir une repetition. On efface le dernier cote pour qu'il compte
  // comme une foulee normale, avec sa poussee pleine.
  if (missedBeat) G.player.lastKey = null;
  if (G.player.press(side, G.elapsed)) {
    G.stumbleFlash = 0.9; G.shake = 1; Audio_.sfx('trip'); buzz(COURSE.accroc);
    cue(side, 'trip');
  } else if (G.player.tookStep()) {
    buzz(COURSE.foulee);
    cue(side, 'step');
  }
}

/**
 * LE POUCE SE LEVE — le ciseau.
 *
 * Appuyer lance la jambe d'attaque, relacher ramene la jambe arriere : un seul
 * geste continu, comme un hurdleur qui ne fait pas deux choses mais une. Hors
 * d'un vol, lever le pouce n'a jamais rien fait et ne fait toujours rien.
 *
 * Le retour est deliberement different des deux cotes du jugement : un ciseau
 * net doit se sentir autrement qu'un ciseau rate, sans quoi le joueur
 * n'apprendrait qu'au bandeau, une demi-seconde trop tard.
 */
export function padRelease(side: 'left' | 'right') {
  if (G.paused) return;
  // Le pouce qui quitte la planche : c'est lui qui fixe l'angle d'envol.
  if (G.relacheSaut) {
    if (G.relacheSaut(side)) buzz(14);
    return;
  }
  if (!G.relacherHaies) return;
  const jc = G.relacherHaies(side);
  if (!jc) return;
  if (jc.note === 'ciseau') { buzz(HAIE.ciseau); cue(side, 'step'); }
  else { buzz(HAIE.rate); cue(side, 'trip'); }
}

/**
 * LE CASSE — les deux pouces glissent vers l'exterieur (TouchControls.tsx), ou la fleche du bas.
 *
 * Une fois par course, dans les derniers metres (sprinter-core.js, CASSE) : la poitrine part vers la ligne, et
 * c'est elle que le chrono attend. Trop tot, le buste se redresse avant la ligne et la vitesse est perdue ; une fois
 * la ligne passee, il ne change plus rien — on le dit quand meme.
 */
export function casser() {
  if (G.paused || G.state !== 'race' || G.rejeu || G.spectateur) return;
  // (au saut, les deux pouces font le ramene : longueur-course.js)
  if (G.sautEnCours || G.appuiSaut || G.pasSauteur) return;
  const p = G.player;
  if (!p || typeof p.casser !== 'function') return;
  const avant = p.casseT;
  const note = p.casser(G.elapsed);
  if (note === 'tard') {
    p.casseDite = true;
    SprinterApp.annoncerGeste('casse_tard', null, 'alerte');
    buzz(10);
  } else if (avant == null && p.casseT != null) {
    buzz(24);
    cue('left', 'step'); cue('right', 'step');
  }
}

/** Le coup de coude — un pouce glisse vers le haut, ou la fleche du haut (le peloton du 400 m en salle). */
export function coupDeCoude() {
  if (G.paused || G.rejeu || G.spectateur) return;
  const r = SprinterApp.coupDeCoude();
  if (r === 'touche') buzz(34);
  else if (r === 'vide') buzz(8);
}

/** Le couloir 2 (2) ou le retour a la corde (1) — un pouce glisse vers l'exterieur, ou la touche C. */
export function changerCouloir(vers: 1 | 2) {
  if (G.paused || G.rejeu || G.spectateur) return;
  if (SprinterApp.changerCouloir(vers)) buzz(12);
}

/**
 * CE QUE LA CONSIGNE SOUS LES PAVES DOIT DIRE, A CET INSTANT (TouchControls.tsx) : la cle de traduction, ou null
 * pour la consigne ordinaire. Enferme, le couloir 2 ; au coude a coude, le coup de coude ; dans les derniers
 * metres, le casse — tant qu'il n'est pas donne.
 */
export function consigneDuGeste(clavier: boolean): string | null {
  const p = G.player, T = G.track;
  if (G.state !== 'race' || !p || p.finished || G.rejeu || G.spectateur || G.sautEnCours) return null;
  // a la manette (manette.ts), la consigne nomme ses boutons, pas les touches du clavier
  const kb = G.aLaManette ? '_pad' : clavier ? '_kb' : '';
  if (T && T.salle && T.salle.rabat) {
    if (p.enferme && !p.couloir2) return 'enferme_consigne' + kb;
    const Z = T.salle.coude;
    const voisin = (G.runners || []).some((o: any) => o !== p && !o.isLive && !o.isGhost && !o.fictif && !o.finished
                                                    && T.auContact(p, o, Z));
    if (voisin) return 'coude_consigne' + kb;
  }
  if (p.casseT == null && !p.casseNote && p.total - p.d > 0 && p.total - p.d <= SprinterCore.CASSE.consigne) return 'casse_consigne' + kb;
  return null;
}

// Garde l'attribut lang du document aligne sur la langue du jeu. Sans ca
// la page annonce une langue qui n'est pas celle affichee, et les
// navigateurs proposent de la traduire — une traduction navigateur
// reecrit les noeuds de texte sous les pieds de React et le fait planter.
export function syncHtmlLang() {
  try { document.documentElement.lang = SprinterApp.N.getLang(); } catch (e) { }
}

export function toggleLang() {
  SprinterApp.N.toggle();
  SprinterApp.save();
  syncHtmlLang();
  // Force a re-render so text updates
  rafraichirTout();
}

export function toggleAudio() {
  garderSon(SprinterApp.Audio_.toggle());
  rafraichirTout();
}

/** Etats ou une course est reellement en cours et peut etre suspendue. */
const PAUSABLE = new Set(['count', 'race']);

export function pauseRace() {
  if (!PAUSABLE.has(G.state)) return;
  // EN CHAMPIONNAT, LA COURSE NE S'ARRETE PAS (05/12) : la salle et les autres
  // coureurs continuent. Figer le moteur gelait l'ecran du joueur ; le panneau
  // s'ouvre, la course continue derriere.
  if (G.champDirect) G.menuChamp = true;   // le panneau, sans figer le moteur
  else G.paused = true;
  gameStore.setState({ paused: true });
}
export function resumeRace() {
  G.paused = false; G.menuChamp = false; gameStore.setState({ paused: false });
}

/**
 * Salle de course en direct. Le moteur ignore tout du reseau : il expose sa
 * position, et cette couche la transmet. Dix envois par seconde suffisent —
 * l'adversaire est interpole a l'affichage, et un flux plus dense n'ajoute
 * que du trafic.
 *
 * Chaque position part avec l'instant de NOTRE course ou on y etait, en
 * millisecondes depuis notre coup de pistolet : c'est ce qui permet a l'autre
 * de nous montrer la ou nous en sommes a SON instant de course, et non la ou
 * nous etions quand le paquet est parti. Voir recevoirPosition dans
 * sprinter-app.js. Le relais branche ici des fonctions qui ne prennent que la
 * distance ; le second argument leur est simplement inutile.
 */
let salleLive: {
  /** `e` : la distance courue, de 0, quand la piste en enchaine plusieurs. */
  position(d: number, c?: number, e?: number): void;
  fini(ms: number): void;
  /**
   * Direct a plusieurs distances : la ligne d'une distance qui n'est pas la
   * derniere. `fini` ne part qu'a la derniere, avec le cumul.
   */
  etape?(i: number, ms: number): void;
  /** Championnat et relais : signaler un appui avant le coup. */
  fauxDepart?(ms: number): void;
  /** Direct : on ne finira pas cette course — faux depart eliminatoire. */
  abandon?(): void;
} | null = null;
let prochainEnvoi = 0;
let finEnvoyee = false;
let abandonEnvoye = false;

export function brancherSalle(s: typeof salleLive) {
  salleLive = s;
  prochainEnvoi = 0;
  finEnvoyee = false;
  abandonEnvoye = false;
}

/**
 * LE FAUX DEPART EN DIRECT SE DIT A LA SALLE.
 *
 * En direct comme en defi, partir avant le coup elimine : le moteur arrete la
 * course du joueur, et l'ecran de fin le dit. Mais la salle n'en savait rien.
 * Elle attend l'arrivee de chacun pour trancher, et celle-la ne viendrait
 * jamais : les autres finissaient leur course devant un verdict qui n'arrivait
 * pas, sans points, sans fin de film — leur victoire ne comptait nulle part.
 *
 * On le lui dit donc, une fois par course : un abandon, que la salle range
 * dernier. C'est une defaite contre chacun des autres, exactement comme le
 * faux depart d'un defi releve. Lu a chaque image plutot qu'a l'endroit ou il
 * se produit, parce que deux chemins y menent — le doigt et le clavier.
 */
function signalerFauxDepartDirect() {
  if (!G.falseOut) { abandonEnvoye = false; return; }
  if (!G.liveOn || abandonEnvoye || !salleLive?.abandon) return;
  abandonEnvoye = true;
  salleLive.abandon();
}

/**
 * Remet l'emission a zero pour la course qui commence.
 *
 * Les deux compteurs sont cales sur `G.elapsed`, qui repart de zero a chaque
 * coup de pistolet — mais ils vivaient, eux, aussi longtemps que la salle.
 * Une seconde course dans la meme salle heritait donc d'un `prochainEnvoi`
 * pose a la fin de la premiere : dix secondes dans le futur, c'est-a-dire
 * apres l'arrivee. Le joueur ne transmettait plus une seule position, et
 * l'adversaire le voyait immobile sur la ligne de depart du debut a la fin,
 * sans faux depart et sans erreur. `finEnvoyee`, reste vrai, retenait en plus
 * le chrono d'arrivee : la salle n'avait alors plus de quoi trancher.
 *
 * Le relais rebranchait sa salle a chaque depart et echappait donc au piege ;
 * le direct, qui branche la sienne a la connexion, tombait dedans des la
 * revanche. La remise a zero appartient au depart, pas au branchement.
 */
/**
 * Direct a plusieurs distances : quitter la serie entre deux distances. La
 * salle l'apprend comme un abandon — sans quoi elle attendrait notre ligne
 * pour donner le depart suivant aux autres — puis on rentre a l'accueil, ou
 * la piste reste ouverte.
 */
export function abandonnerLeDirect() {
  if (G.liveOn) salleLive?.abandon?.();
  SprinterApp.goHome();
}

export function reinitialiserEnvoi() {
  prochainEnvoi = 0;
  finEnvoyee = false;
}

function pousserPosition() {
  // Un spectateur ne court plus : la salle ignorerait ce qu'il enverrait.
  if (!salleLive || G.spectateur) return;
  // La ligne d'abord, et a son instant exact : le chrono, pas l'image ou on
  // s'en apercoit, qui arrive jusqu'a un soixantieme plus tard et un peu plus
  // loin. Envoyee apres la position ordinaire de la meme image, elle serait
  // moins loin qu'elle — et la salle, qui ne garde que la plus lointaine,
  // l'aurait jetee.
  // PLUSIEURS DISTANCES (direct) : chaque position dit laquelle elle concerne,
  // pour qu'un paquet en retard de la distance d'avant ne fige pas le coureur
  // dans la suivante. Une seule distance : rien de plus ne part.
  const plusieurs = !!salleLive.etape && G.mode === 'oneshot' && (G.shotRaces || []).length > 1;
  const e = plusieurs ? G.shotIdx : undefined;
  if (!finEnvoyee && G.player.finished && G.player.finishTime != null) {
    finEnvoyee = true;
    salleLive.position(G.track.total, G.player.finishTime * 1000, e);
    // La salle peut se debrancher ENTRE ces deux appels : le relais solo
    // (salle-relais-solo.ts) est local, il boucle le relais des la ligne
    // franchie et son onFini rappelle brancherSalle(null) sur-le-champ. Une
    // salle en ligne, elle, ne repond qu'apres un aller-retour reseau.
    if (plusieurs && G.shotIdx < G.shotRaces.length - 1) {
      salleLive?.etape?.(G.shotIdx, G.player.finishTime * 1000);
    } else if (plusieurs) {
      // La derniere : le cumul, distances d'avant comprises (G.runSplits ne
      // recoit celle-ci qu'a l'ecran de fin, apres cet envoi).
      const avant = (G.runSplits || []).slice(0, G.shotIdx)
        .reduce((s: number, x: number | null) => s + (x || 0), 0);
      salleLive?.fini((avant + G.player.finishTime) * 1000);
    } else {
      salleLive?.fini(G.player.finishTime * 1000);
    }
  }
  if (salleLive && G.elapsed >= prochainEnvoi) {
    prochainEnvoi = G.elapsed + 0.1;
    salleLive.position(G.player.d, G.elapsed * 1000, e);
  }
}

/** Le temps debout avant « a vos marques », en solo : celui du cri de Meba-Mickael. */
const ATTITUDES_S = 2.6;
// L'attente du stade (voir stadeEnPreparation) : un quart de seconde au moins,
// le temps que les premieres images de la course aient tout demande ; douze
// au plus. Et les attitudes qui suivent ne descendent pas sous ATTITUDES_MIN_S.
const ATTENTE_STADE_MIN_S = 0.25, ATTENTE_STADE_MAX_S = 12, ATTITUDES_MIN_S = 0.8;
// L'ENTREE D'UN BOSS DE LA LEGENDE L'ATTEND EN 3D (24/12, l'auteur : « pas de transformation pendant la presentation ou
// pendant l'intro »), deux fois plus longtemps que le stade (course-3d/entree-boss.ts, etatDeLEntree). S'il n'est pas la
// au plafond, pas de presentation : le decompte part. L'attente se compte a la montre, une demi-seconde par image au
// plus : la fabrication du stade, qui peut figer un telephone plusieurs secondes, n'en est pas.
const ATTENTE_BOSS_MAX_S = 24;
function bossEnRoute(): boolean {
  const E = G.avantDepart && G.avantDepart.entree, g = globalThis as any;
  // (`__course3DEnVol` n'existe que si la course doit se dessiner en 3D : GameCanvas.tsx. En 2D, l'entree se joue en 2D)
  // (et on peut passer en 2D en cours de route — Parametres, ou le secours sans 3D : canal.ts, RENDU_3D)
  if (!E || !E.cle || E.tantPis || !RENDU_3D || g.__course3DEnVol === undefined) return false;
  const la = performance.now();
  E.attendu = (E.attendu || 0) + Math.min(0.5, (la - (E.vuA ?? la)) / 1000);
  E.vuA = la;
  const etat = g.__course3DEnVol ? 'attend' : g.__etatDeLEntree ? g.__etatDeLEntree(G) : 'sans';
  if (etat === 'prete') return false;
  if (etat === 'attend' && E.attendu < ATTENTE_BOSS_MAX_S) return true;
  E.tantPis = true;
  const lui = (G.runners || []).find((r: any) => r.name === E.coureur);
  if (lui) { lui.d = 0; lui.v = 0; }                 // (il attendait hors du cadre : legende.ts, lancerLEtape)
  G.avantDepart.reste = 0;
  return false;
}
// Le public compose d'avance, par image : a l'ouverture, et a l'accueil.
const OUVERTURE_PUBLIC_MS = 2, ACCUEIL_PUBLIC_MS = 1;
// Le son, fabrique de meme : voir plus bas, et Audio_.avancer (sprinter-app.js).
const OUVERTURE_SON_MS = 2, ACCUEIL_SON_MS = 1;

/**
 * SES MAINS AVANT LES BLOCS (G.avantDepart.claps, pose par game/vedettes.ts).
 *
 * Debout derriere ses blocs, il crie « LET'S GOO ! » et frappe dans ses mains
 * devant son visage : le clap de son look (L.clap, pose() dans
 * sprinter-core.js), qui monte avec `celebrate` comme quand on le presente. Sa
 * cadence vient de la phase de foulee (`stride`, 1,1 par seconde : celle de la
 * presentation, voir presenterCoureur) ; on la cale pour que chaque frappe
 * tombe a l'instant demande, et le claquement part avec (`meba_clap`, fabrique
 * au chargement du cri). Les bras redescendent ensuite d'eux-memes : le
 * decompte appelle finirLesSaluts.
 */
function applaudir(avD: any, dt: number) {
  const claps: number[] = avD.claps;
  const r = (G.runners || []).find((x: any) => x.look && x.look.clap && !x.isPlayer);
  if (!r) return;
  const t = avD.t, debut = claps[0] - 0.25, fin = claps[claps.length - 1] + 0.25;
  const doux = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  r.celebrate = doux((t - debut) / 0.2) * (1 - doux((t - fin) / 0.3));
  // debout, droit, face a la ligne, des l'ouverture (pose : `debout`)
  r.debout = doux(t / 0.25);
  // pose() frappe quand stride / 1,1 vaut (k + 1/2) / 2,5. DES FRAPPES
  // IRREGULIERES (02/10, « pas assez humain » ; vedettes.ts, humaniser) : entre
  // deux frappes, la phase avance d'une frappe exactement, a la vitesse qu'il
  // faut pour tomber sur la suivante ; avant la premiere et apres la derniere,
  // au rythme de la presentation.
  const P = 1 / 2.5, n = claps.length;
  // SON CRI (03/10, a la demande de l'auteur : « donne plus d'attitude a
  // Mickael lorsqu'il crie let's go »). Il s'arme, accroupi, les poings
  // serres (`cri`) ; sur « LET'S » (0,2 s apres le debut de son
  // enregistrement), il jaillit — un bond, les deux poings au ciel, la tete
  // renversee (`criHaut`, `criBond`) — et ses bras passent aux claps du
  // « GOOO ». Apres le dernier clap, un dernier coup de poings vers le bas
  // (`cri` et `criCoup`), fini avant les blocs. Les angles : CRI et CRI_HAUT
  // (pose, sprinter-core.js).
  // (une premiere version plongeait vers le bas sur « LET'S » : douze
  // centimetres, soit deux points sur un telephone a l'echelle de la course —
  // « pas de modification visible ». Les poings au ciel se voient.)
  const lets = (avD.a ?? 0.25) + 0.20, dernier = claps[n - 1];
  const coup = (x: number) => x <= 0 ? 0 : Math.min(1, 2.2 * (1 - Math.exp(-x / 0.03)) * Math.exp(-x / 0.18));
  r.cri = Math.max(
    doux((t - (lets - 0.32)) / 0.2) * (1 - doux((t - (lets - 0.06)) / 0.1)),
    0.85 * doux((t - (dernier + 0.12)) / 0.15) * (1 - doux((t - (dernier + 0.62)) / 0.2)));
  r.criCoup = 0.8 * coup(t - (dernier + 0.27));
  r.criHaut = doux((t - (lets - 0.06)) / 0.1) * (1 - doux((t - debut) / 0.22));
  const xb = t - (lets - 0.04);
  r.criBond = xb > 0 && xb < 0.3 ? Math.sin(Math.PI * xb / 0.3) : 0;
  // LE PLAN SUR LUI (03/10, « pas de modification visible dans le mode
  // test »). A l'echelle de la course il mesure une cinquantaine de points sur
  // un telephone : son cri ne s'y lisait pas. La camera va le chercher et se
  // resserre pendant qu'il crie — le plan serre de la presentation du direct
  // (zoomPres, que le decompte desserre dans finirLesSaluts, ou la camera est
  // aussi rendue au joueur). Rien de tout cela sous « reduire les animations ».
  if (!animationsReduites()) {
    if (!G.viseCamera) {
      const lui = () => G.track.pos(r.d, r.lane);
      (lui as any).cri = true;
      G.viseCamera = lui;
    }
    const z = G.zoomPres || 1;
    G.zoomPres = z + (PLAN_DU_CRI - z) * (1 - Math.exp(-5 * dt));
  }
  let tc: number;
  if (t <= claps[0]) tc = 0.5 * P - (claps[0] - t);
  else if (t >= claps[n - 1]) tc = (n - 0.5) * P + (t - claps[n - 1]);
  else {
    let k = 0;
    while (t > claps[k + 1]) k++;
    tc = (k + 0.5 + (t - claps[k]) / (claps[k + 1] - claps[k])) * P;
  }
  r.stride = 1.1 * Math.max(0, tc) - (r.decalePas || 0);
  while (avD.frappes < claps.length && t >= claps[avD.frappes] - 0.02) {
    avD.frappes++;
    // les claps de la batterie de son morceau, jamais tout a fait le meme :
    // l'une des quatre variantes (musique-defi-meba.ts). FORT, ET PAS TIMIDE (02/10) :
    // jamais moins fort que son cri (0,95), un peu plus a l'occasion
    const v = Math.floor(Math.random() * 4);
    Audio_.sfx(`meba_clap_${v}`, { gain: 1.0 + 0.15 * Math.random(), rate: 0.96 + 0.08 * Math.random() });
  }
}

/**
 * L'ENTREE D'AUREL MANGA (G.avantDepart.entree, pose par game/vedettes.ts).
 *
 * Avant ses blocs, il ARRIVE : la camera va chercher son couloir derriere la
 * ligne et se resserre d'un coup, et il entre par le bord droit de l'ecran —
 * de derriere les blocs —, en marchant comme un patron (MARCHE, pose() dans
 * sprinter-core.js). Il longe ses blocs par l'interieur jusqu'a la ligne, ou
 * se tiennent les autres, s'y arrete devant ses blocs et POINTE LA LIGNE
 * D'ARRIVEE (POINTE) ; puis il baisse le bras, et le decompte part : il
 * s'installe dans ses blocs avec les autres. Pendant ce temps les autres font
 * leurs gestes d'avant le depart, et les appuis du joueur ne comptent pas
 * (padPress). C'est cette fonction qui tient la duree de l'attente (`reste`) :
 * elle finit avec son geste.
 *
 * SON CHEMIN NE PASSE PAS SOUS LE COUREUR DU COULOIR 6 (03/10, « les
 * personnages se superposent »). La camera regarde d'en haut et de biais : un
 * coureur un couloir plus a l'exterieur et 1,2 m plus en avant se tient, a
 * l'ecran, juste au-dessus de lui, les pieds a hauteur de sa poitrine. Arrete
 * a 1,35 m de la ligne pour pointer, Aurel avait la tete dans les jambes du
 * couloir 6 pendant tout son geste ; marchant tout droit dans son couloir, il
 * y passait de toute facon. Il pointe donc depuis la ligne, a cote des autres,
 * et il y vient en longeant ses blocs par l'interieur (`ecart`, vers le
 * couloir 4), puis en coupant vers sa place. Le joueur, au couloir 4, se tient
 * plus en avant et plus a gauche : il ne gene pas ce chemin-la.
 *
 * Mesure en pixels sur la vraie entree (son corps et celui de chaque autre
 * coureur dessines a part, image par image) : tout droit, 35 % de son corps
 * dans les jambes du couloir 6 ; ecarte de 0,85 m, encore 1 % ; de 1,0 m mais
 * revenu des 1,85 m de la ligne, plus de contact, mais a un ou deux points
 * pendant un demi-metre ; de 1,15 m et revenu a 1,5 m, sept a neuf points au
 * plus pres, et quinze pendant son geste.
 */
// Mesure sur un ecran de 412 x 915 points (03/10) : parti a 6,2 m de la
// ligne, il entre par le bord droit une fraction de seconde apres le debut ;
// l'entree tient environ cinq secondes avant le decompte (le cri de
// Meba-Mickael en tient 2,6). `arret` : sur la ligne, devant ses blocs (leur
// rail va de -1,12 a -0,18 m). `ecart` : son chemin s'ecarte de l'axe du
// couloir vers l'interieur entre son depart et `longe`, et y revient a partir
// de `rejoint`. Revenir plus tot le ramene sous les pieds du couloir 6 : il
// faut garder `rejoint` + 1,22 (la largeur d'un couloir) + `ecart` au-dessus
// de 0,85 environ.
const ENTREE = { vitesse: 1.85, pasParS: 1.95, freinage: 1.4, arret: 0,
                 ecart: 1.15, longe: -3.2, rejoint: -1.5,
                 geste: 1.3, sortie: 0.3, plan: 2.2, visee: -1.8 };
/** L'ecart lateral de son chemin a la distance `d` (r.demi : negatif vers l'interieur). */
function ecartDuChemin(E: any, d: number): number {
  const doux = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  const ecarte = doux((d - E.depuis) / (ENTREE.longe - E.depuis));
  const revient = doux((d - ENTREE.rejoint) / (ENTREE.arret - ENTREE.rejoint));
  return -ENTREE.ecart * ecarte * (1 - revient);
}
/** Un pas de sa demarche, de `E.d` vers `but`, freine sur le dernier metre.
 *  `pente` : son chemin s'ecarte de `pente` metres par metre d'avancee ; la
 *  vitesse reste celle du pas, et il avance d'autant moins dans le couloir. */
function marcherVers(r: any, E: any, but: number, vitesse: number, dt: number, pente = 0): boolean {
  const reste = but - E.d;
  const v = Math.min(vitesse, 0.25 + Math.sqrt(2 * ENTREE.freinage * Math.max(0, reste)));
  E.d = Math.min(but, E.d + v * dt / Math.sqrt(1 + pente * pente));
  r.marcheT = (r.marcheT || 0) + dt * Math.PI * ENTREE.pasParS * (v / ENTREE.vitesse);
  return E.d >= but - 1e-4;
}
function entrerEnBoss(avD: any, dt: number) {
  const E = avD.entree;
  const r = (G.runners || []).find((x: any) => x.name === E.coureur);
  if (!r) { avD.reste = 0; return; }
  // UNE ENTREE A SOI (06/10, les boss de la carriere Legende : « des entrees
  // et presentations propres a eux et a leurs cultures »). Le module qui l'a
  // posee mene le corps image par image (`jouer`, game/legende/entrees.ts) et
  // dit quand elle finit (`avD.reste = 0`) ; la camera reste celle d'Aurel,
  // a son cadrage pres (`plan`, `visee`).
  if (typeof E.jouer === 'function') {
    E.jouer(r, avD, dt);
    viserLEntree(r, E);
    return;
  }
  const doux = (x: number) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  if (E.d == null) E.d = E.depuis;
  avD.reste = 99;
  if (E.arrive == null) {
    // 1. IL ARRIVE, en longeant ses blocs, jusqu'a la ligne ; le corps tourne
    // avec son chemin (`cap`, positif de +x vers +y, comme r.demi)
    const pente = (d: number) => (ecartDuChemin(E, d + 0.05) - ecartDuChemin(E, d - 0.05)) / 0.1;
    r.marche = 1;
    if (marcherVers(r, E, ENTREE.arret, ENTREE.vitesse, dt, pente(E.d))) E.arrive = avD.t;
    r.demi = ecartDuChemin(E, E.d);
    r.cap = Math.atan(pente(E.d));
  } else if (E.pointe == null) {
    // 2. IL POINTE LA LIGNE D'ARRIVEE : les pieds se rejoignent, le bras
    // droit se leve vers elle, un temps, et redescend
    const u = avD.t - E.arrive;
    r.demi = 0; r.cap = 0;
    r.marche = 1 - doux(u / 0.25);
    r.pointe = doux((u - 0.1) / 0.3) * (1 - doux((u - ENTREE.geste) / ENTREE.sortie));
    r.debout = 1;
    if (u >= ENTREE.geste + ENTREE.sortie) E.pointe = avD.t;
  } else {
    // 3. ET LE DECOMPTE PART : il s'installe dans ses blocs avec les autres
    r.pointe = 0;
    r.marche = 0;
    avD.reste = 0;
  }
  r.d = E.d; r.v = 0;
  viserLEntree(r, E);
}

/** La camera d'une entree : son couloir, derriere la ligne, en plan serre. */
function viserLEntree(r: any, E: any) {
  if (animationsReduites() || G.viseCamera) return;
  const visee = typeof E.visee === 'number' ? E.visee : ENTREE.visee;
  const vise = () => G.track.pos(visee, r.lane);
  (vise as any).cri = true;
  G.viseCamera = vise;
  // un plan, pas un travelling : il doit entrer dans le cadre, pas l'y
  // trouver deja
  G.zoomPres = typeof E.plan === 'number' ? E.plan : ENTREE.plan;
}

/** Le plan serre sur Meba-Mickael pendant son cri (voir applaudir) : a 1,9 il
 *  ne prenait qu'un neuvieme de la hauteur de l'ecran, a 3 un cinquieme — ses
 *  poings au ciel s'y lisent. Le sprint n'a pas d'autre zoom (zoomDuMode = 1). */
const PLAN_DU_CRI = 3.0;

/** Le reglage « reduire les animations » du systeme : ni zoom ni travelling. */
function animationsReduites(): boolean {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export function updateLogic(dt: number) {
  // Le tunnel des premiers pas lit les changements d'etat, rien d'autre.
  suivreTunnel(G);
  signalerFauxDepartDirect();
  // Course suspendue : le monde se fige, mais on continue a rendre l'image
  // et a alimenter React, sinon le panneau de sortie ne s'afficherait pas.
  if (G.paused && PAUSABLE.has(G.state)) {
    gameStore.setState({ paused: true, state: G.state });
    return;
  }

  // la presentation finie (ou passee), chacun revient derriere ses blocs
  if (G.state !== 'cut' && G.runners && G.runners.some((r: any) => r && r.echauffe)) finirLEchauffement(G);
  G.skipArm = Math.max(0, G.skipArm - dt);
  G.reactFlash = Math.max(0, G.reactFlash - dt);
  G.transFlash = Math.max(0, G.transFlash - dt);
  G.falseFlash = Math.max(0, G.falseFlash - dt);
  G.gesteFlash = Math.max(0, (G.gesteFlash || 0) - dt);
  G.shake = Math.max(0, G.shake - dt * 3.2);
  G.flash = Math.max(0, G.flash - dt * 1.4);
  G.stumbleFlash = Math.max(0, G.stumbleFlash - dt);
  // le faux depart se joue (faux-depart.ts) ; hors de lui, le joueur rend sa posture
  if (G.state === 'falseout') jouerLeFauxDepart(dt); else rangerLeFauxDepart();

  // Le championnat en direct joue son propre morceau, cale sur la salle (voir
  // game/musique-championnat.ts) : la musique de course ferait deux morceaux a
  // la fois. Tant qu'il n'est pas charge, ce drapeau reste faux et la course
  // garde la sienne.
  // `G.silenceMenu` : un film plein ecran joue sa propre bande son par-dessus
  // l'accueil (l'intro de la nuit du molosse, Halloween.tsx). La boucle du
  // menu, relancee ici a chaque image, s'y superposait : on se tait.
  // La musique de SprinterGame (Stade Neon, canal de test seulement) se charge
  // des que le son est debloque, quel que soit l'ecran (game/musique-dediee.ts).
  // L'appel ne coute rien une fois le chargement lance, ni hors du canal de test.
  if (Audio_.ok) chargerLaMusiqueDediee(Audio_, G);
  if (G.musiqueChamp || G.silenceMenu) Audio_.stop();
  else if (G.state === 'title' || G.state === 'open') Audio_.music('menu');
  else if (G.state === 'cut') {
    // Le generique porte sa propre musique, et c'est la seule cinematique dans
    // ce cas : la boucle du menu par-dessus un morceau ferait deux musiques a
    // la fois. Voir game/generique.ts.
    if (G.cut && G.cut.kind === 'ending') Audio_.stop();
    else Audio_.music(G.cut && G.cut.kind === 'intro' ? Audio_.raceTrack(G.levelIdx) : 'menu');
  }
  // Son cri avant les blocs se lance dans le silence : la musique de course
  // part avec « a vos marques », a l'heure ou sa fiche FL Studio l'attend
  // (docs/musique-defi-meba.md).
  // (les attitudes d'avant le depart, elles, se font sur la musique : seul le
  // cri demande le silence)
  else if (G.state === 'count' && G.avantDepart && G.avantDepart.reste > 0 && G.avantDepart.cri) Audio_.stop();
  else if (G.state === 'race' || G.state === 'count')
    Audio_.music(Audio_.raceTrack(G.levelIdx));

  // LE PUBLIC DE LA PROCHAINE COURSE SE COMPOSE D'AVANCE (chargement.ts) :
  // largement a l'ouverture, qui est un ecran d'attente, et a petits pas a
  // l'accueil, qui doit rester fluide.
  if (G.state === 'open') avancerLePublic(G, OUVERTURE_PUBLIC_MS);
  else if (G.state === 'title') avancerLePublic(G, ACCUEIL_PUBLIC_MS);
  // Et les athletes en vrai maillage qu'on y verra : jamais en course.
  if (G.state === 'title') avancerLesMaillages();
  // LE SON AUSSI SE FABRIQUE D'AVANCE, quelques millisecondes par image : il
  // l'etait au premier appui de la course, et le depart gelait (voir
  // Audio_.avancer). Des budgets courts gardent de la place pour dessiner et
  // traiter les commandes, y compris pendant l'ouverture.
  if (G.state === 'open' || G.state === 'title') {
    Audio_.avancer(G.state === 'open' ? OUVERTURE_SON_MS : ACCUEIL_SON_MS);
  }

  if (G.state === 'open') {
    // L'animation est ecrite sur 6,4 s, et jouee deux fois plus vite : 3,2 s
    // au plus avant l'accueil (14/10/2026 — la moitie des appareils neufs
    // partaient pendant l'ouverture). Toucher l'ecran la termine
    // (passerLOuverture). Elle attend toujours les images (chargement.ts).
    G.openT += dt * OUVERTURE_VITESSE;
    if (G.openT > OUVERTURE_FIN) {
      const passagePossible = chargementFini();
      mesurerFinIntro(passagePossible);
      if (passagePossible) G.state = 'title';
    }
  } else if (G.state === 'cut') {
    G.cut.t += dt;
    // pendant la carte de l'adversaire, les coureurs s'echauffent (game/echauffement.ts)
    if (G.cut.kind === 'intro') echauffer(G, SprinterCore.C, dt);
    G.cut.man.stride += dt * (G.cut.kind === 'intro' ? 11
      : G.cut.kind === 'ending' ? 7.5 : 3.2);
    // Le sacre qui s'efface par-dessus le generique continue de vivre le temps
    // du croisement : son coureur court encore, ses confettis tombent encore,
    // et son texte s'eteint avec lui. Un sacre fige pendant deux secondes se
    // verrait autant qu'une coupe. Voir nextCut dans sprinter-app.js.
    if (G.sortie) {
      G.sortie.age += dt;
      G.sortie.t += dt;
      G.sortie.man.stride += dt * 3.2;
      G.sortie.a = clamp(1 - G.sortie.age / G.sortie.duree, 0, 1);
      if (G.sortie.a <= 0) G.sortie = null;
    }
    // Le generique dure ce que dure son morceau, pas quinze secondes : c'est
    // l'ecran qui rend la main, a la derniere note ou au geste du joueur.
    //
    // Le sacre, lui, bascule un croisement plus tot quand c'est le generique
    // qui suit : les deux se chevauchent, et le sacre dure au total ce qu'il
    // durait avant.
    const finDuCut = (G.cut.kind === 'champion' && G.cutQueue[0] === 'ending')
      ? SprinterApp.CUT_DUREE - SprinterApp.CUT_CROISEMENT
      : SprinterApp.CUT_DUREE;
    if (G.cut.kind !== 'ending' && G.cut.t > finDuCut) SprinterApp.nextCut();
  } else if (G.state === 'count') {
    // l'horloge des attitudes d'avant le depart (pose, phaseBlocs)
    G.attT = (G.attT || 0) + dt * (G.attCalme || 1);
    // En direct, le decompte reste suspendu tant que la salle n'a pas annonce
    // l'heure du coup de pistolet : partir « dans trois secondes » chez soi
    // ferait partir les deux joueurs a des instants differents.
    if (G.liveOn && G.countT <= -90) {
      // LE RAPPEL se joue sur le meme decompte suspendu que la presentation :
      // c'est lui qui fait vivre l'image, le temps que la salle a annonce.
      if (G.rappel) {
        SprinterApp.stepRappel(dt);
        publierLePassage({ countT: G.countT });
        return;
      }
      // Decompte suspendu : c'est le temps de la presentation. La piste est
      // deja montee, tout le monde est dans son couloir — on fait vivre la
      // scene plutot que de la figer, sans quoi le joueur regarderait une
      // photographie pendant vingt secondes.
      SprinterApp.stepPresentation(dt);
      // `countT` part avec l'etat : c'est a lui qu'on reconnait une
      // presentation d'un vrai decompte, et sans lui l'interface affichait le
      // tableau de course par-dessus — « a battre », « alterne les deux
      // touches » — alors que personne ne court encore.
      publierLePassage({ countT: G.countT });
      return;
    }
    // LE CRI D'AVANT LES BLOCS (G.avantDepart, pose par game/vedettes.ts).
    //
    // Meba-Mickael Zeze crie « LET'S GOO ! » debout derriere ses blocs, avant
    // de s'y installer. Le decompte part sur « a vos marques » des sa
    // premiere image : il faut donc un temps AVANT lui, ou tout le monde
    // attend debout — `countT` reste a zero (personne n'est dans les blocs,
    // voir phaseBlocs), et l'interface le lit comme une presentation (-99) :
    // ni chiffre, ni « alterne les deux touches ». Les appuis n'y comptent pas
    // (padPress). Le cri part un quart de seconde apres l'ouverture.
    // LES ATTITUDES D'AVANT LE DEPART (02/10, a la demande de l'auteur :
    // « ajoute les attitudes de sprinter avant les departs, c'est trop sec »).
    // En solo, le decompte partait des la premiere image et chacun glissait
    // dans ses blocs en 0,6 s. Il y a maintenant le meme temps debout que pour
    // le cri de Meba-Mickael — qui a deja le sien —, ou chacun fait ses
    // gestes (pose, phaseBlocs), sur la musique, les appuis ignores.
    // Pas en direct, en relais ni en rejeu : leur pistolet est a l'heure de la
    // salle ; pas au tutoriel, qui n'a qu'un coureur et mesure sa reaction.
    //
    // LE STADE D'ABORD, LE DECOMPTE ENSUITE (03/10, a la demande de l'auteur :
    // « charge bien tout le jeu pour eviter que le public ou les elements de
    // decor apparaissent pendant le jeu »). Avant les attitudes et le cri, on
    // attend que les images de la course soient decodees et son public
    // compose (stadeEnPreparation, chargement.ts). Les coureurs font deja
    // leurs gestes derriere les blocs — `attT` tourne —, et ce temps-la est
    // retire des attitudes : au total, le depart ne dure pas plus qu'avant,
    // sauf la premiere fois qu'un telephone lent decouvre un stade. Jamais
    // plus d'ATTENTE_STADE_MAX_S : mieux vaut un spectateur en retard qu'un
    // joueur bloque. Pas en direct, en relais ni en rejeu : leur pistolet est
    // a l'heure de la salle — ils composent pendant leur presentation.
    if (!G.attitudesFaites && !G.liveOn && !G.rejeu && !G.spectateur) {
      if (!G.attenteImages) G.debutAttente = performance.now();
      G.attenteStade = (G.attenteStade || 0) + dt;
      G.attenteImages = (G.attenteImages || 0) + 1;
      // trois images au moins : la premiere a tout demande, les suivantes ont
      // dessine ce qu'elle a demande
      // Le plafond se compte a la montre, pas en temps du jeu : sous quinze
      // images par seconde, le pas plafonne (GameCanvas.tsx) ralentit
      // `attenteStade`, et ses douze secondes en duraient trente sur un
      // processeur bride quatre fois (04/10, « l'animation au demarrage est
      // tres longue voire bloquee »).
      const attente = performance.now() - G.debutAttente, boss = bossEnRoute();
      G.enPreparation = (attente < ATTENTE_STADE_MAX_S * 1000
        && (G.attenteStade < ATTENTE_STADE_MIN_S || G.attenteImages < 3
            || stadeEnPreparation(G.debutAttente)))
        || boss;
      if (G.enPreparation) {
        SprinterApp.followCam(dt);
        publierLePassage({ countT: -99 });
        return;
      }
    }
    if (!G.attitudesFaites) {
      G.attitudesFaites = true;
      if (!G.avantDepart && !G.liveOn && !G.rejeu && !G.spectateur && (G.runners || []).length > 1) {
        const deja = G.attenteStade || 0;
        G.avantDepart = { reste: Math.max(ATTITUDES_MIN_S, ATTITUDES_S - deja), t: 0, dit: true, attitudes: true };
      }
    }
    const avD = G.avantDepart;
    if (avD && avD.reste > 0) {
      avD.t = (avD.t || 0) + dt;
      avD.reste -= dt;
      if (!avD.dit && avD.t >= (avD.a ?? 0.25)) {
        avD.dit = true;
        if (avD.cri) Audio_.sfx(avD.cri, { gain: avD.gain ?? 0.95 });
        // ce qu'un mode attache au cri (la nuit du molosse : la secousse, les yeux)
        if (avD.auCri) avD.auCri();
      }
      if (avD.claps && avD.claps.length) applaudir(avD, dt);
      if (avD.entree) entrerEnBoss(avD, dt);
      SprinterApp.followCam(dt);
      publierLePassage({ countT: -99 });
      return;
    }
    // Le pistolet est annonce : la presentation est finie, et les bras leves
    // pendant celle-ci redescendent. Sans cela, le dernier athlete presente
    // courait toute la course en saluant.
    SprinterApp.finirLesSaluts(dt);
    // LE DECOMPTE PARTOUT, LE STARTER EN PLUS SUR LE CANAL DE TEST.
    //
    // Les deux canaux comptent trois secondes. Le jeu publie marque chacune
    // d'un bip ; sur le canal de test, la voix du starter prend la place du
    // bip au 3 (« a vos marques ») et au 1 (« pret »). `annoncerLeDepart` sait
    // qui parle ; il lui faut la seconde d'AVANT l'increment pour reconnaitre
    // celle qui vient de passer. Voir « deux departs, un par canal » dans
    // sprinter-app.js.
    const avant = Math.floor(G.countT);
    SprinterApp.avancerDecompte(dt);
    const ordre = SprinterApp.annoncerLeDepart(avant);
    // (sans le son : les deux ordres du starter se sentent aussi dans la main — un coup bref, puis un plus long)
    if (ordre && G.depart && G.depart.seul && !G.rejeu) buzz(ordre === 2 ? 90 : 60);
    SprinterApp.followCam(dt);
    if (G.countT >= 3) {
      SprinterApp.coupDePistolet();
      // le coup de pistolet se sent dans la main, en championnat (l'auteur, 9/11)
      if (G.depart && G.depart.seul && !G.rejeu) buzz(120);
      else if (G.champDirect || G.champNoir) buzz(60);
      courseLancee(G.levelIdx);
      G.state = 'race'; G.elapsed = 0;
      G.immobileDepuis = null;
      // Le chronometre de la course repart de zero : ce qui se compte sur lui
      // doit repartir avec, sans quoi la deuxieme course d'une salle emet dans
      // le vide. Voir reinitialiserEnvoi.
      reinitialiserEnvoi();
      resetInputRhythm();
    }
  } else if (G.state === 'race') {
    G.acc += dt;
    const step = 1 / 240;
    while (G.acc >= step) {
      G.acc -= step; G.elapsed += step;
      // EN REJEU, PERSONNE N'APPUIE.
      //
      // Une course de championnat qu'on revoit n'a pas de joueur : les huit
      // couloirs sont pilotes par leur chrono. Le coureur que la camera suit
      // occupe la place du joueur — c'est ce qui fait que le cadrage, le HUD
      // et l'ecart affiche continuent de fonctionner — mais il avance comme
      // les sept autres, par `stepAI`. Sans cette ligne il resterait plante
      // dans ses blocs pendant que la course se deroule autour de lui.
      if (G.rejeu) G.player.stepAI(step, G.elapsed);
      // Sorti au faux depart : il n'est plus sur la piste, et rien ne le fait
      // avancer. Ceux qu'il regarde avancent par le reseau, plus bas.
      else if (G.spectateur) { /* il regarde */ }
      // Le sauteur : son elan est une course ordinaire, mais l'appel, le vol
      // et la reception ne le sont pas. Le jeu du saut prend donc le pas en
      // entier, et rend la main au moteur pour les foulees de l'elan.
      else if (G.pasSauteur) G.pasSauteur(G.player, step, G.elapsed);
      else G.player.stepPlayer(step, G.elapsed);
      // Les haies, quand il y en a. Le moteur ne les connait pas : c'est le
      // jeu des haies qui se pose ici a l'armement, et qui se retire en
      // partant. Sans course de haies, cette ligne est un test qui echoue.
      if (G.pasHaies) G.pasHaies(G.player);
      // Le molosse, quand il y en a un. Meme arrangement que les haies, et
      // pour la meme raison : le moteur ne connait pas la nuit d'Halloween,
      // c'est elle qui se pose ici a l'armement et se retire en partant.
      // Sans nuit en cours, cette ligne est un test qui echoue.
      if (G.pasMolosse) G.pasMolosse(G.player);
      // Un adversaire en direct n'est pas pilote ici : sa position vient du
      // reseau, et `stepGhost` l'interpole plus bas. Le lui appliquer en plus
      // le detruisait — le modele de l'ordinateur se cale sur un chrono vise,
      // qu'un joueur reel n'a pas : sans chrono, la vitesse et la constante de
      // temps ne sont jamais calculees, la position devient NaN, et
      // l'adversaire disparait de la piste sans une erreur.
      // (`attend` : un adversaire du saut, debout au bord du sautoir — sauts-attente.js ; `trace` : le fantome d'un saut,
      // pose par longueur-course.js)
      for (const r of G.runners) if (!r.isPlayer && !r.isLive && !r.attend && !r.trace) r.stepAI(step, G.elapsed);
      // le peloton du 400 m en salle : la place de chacun en travers, les gestes du coude (sprinter-app.js)
      SprinterApp.placerPeloton(step);
      // la place a l'arrivee, des la ligne : les trois premiers celebrent (Runner.apresLigne)
      for (const r of G.runners) if (r.finished && r.place == null && r.finishTime != null)
        r.place = 1 + G.runners.filter((o: any) => o !== r && o.finished && o.finishTime != null && o.finishTime < r.finishTime).length;

      // Enregistre la course pour qu'un adversaire puisse la reaffronter en
      // fantome — et c'est aussi la preuve du chrono, que le serveur juge.
      //
      // DANS LE PAS FIXE, PAS A L'IMAGE. Le point se posait apres la boucle,
      // donc au moment de l'image, avec la position de l'image : a 20 images
      // par seconde, deux points pouvaient etre separes de 130 ms reelles
      // quand le serveur en compte 80 (REC_STEP). Il voyait une pointe a plus
      // de 18 m/s et refusait la course (« depasse 18 m/s a N endroits ») —
      // celle d'un telephone qui rame, pas d'un tricheur. Pose ici, le point
      // tombe a 1/240 s pres de son instant, quelle que soit la cadence.
      if (G.recTrace && G.elapsed >= G.recNext) {
        G.recTrace.push(Math.round(G.player.d * 10));
        G.recNext += SprinterApp.REC_STEP;
      }
    }
    
    // Fait avancer le fantome que l'on affronte.
    SprinterApp.stepGhost(dt);
    // Un depart donne pendant qu'un salut descendait encore : on finit de le
    // rendre en course plutot que de le figer a mi-hauteur.
    SprinterApp.finirLesSaluts(dt);
    if (G.liveOn) pousserPosition();

    if (G.player.reaction !== null && !G.reactShown) {
      G.reactShown = true; G.reactFlash = 2.2;
      if (!G.player.jumped) Audio_.sfx('beep');
    }
    if (G.player.transGrade !== null && !G.transShown) {
      G.transShown = true; G.transFlash = 2.4;
      if (G.player.transGrade) { Audio_.sfx('win'); G.flash = 0.6; }
    }
    // LE CASSE, JUGE SUR LA LIGNE (sprinter-core.js, jugerCasse) : sa note, et ce qu'il a fait au chrono
    if (G.player.casseNote && !G.player.casseDite) {
      const p = G.player, g = p.casseGain || 0, N = SprinterApp.N;
      p.casseDite = true;
      const sous = g >= 0.005 ? N.t('casse_gagne').replace('{s}', g.toFixed(2))
        : g <= -0.005 ? N.t('casse_perdu').replace('{s}', (-g).toFixed(2)) : null;
      SprinterApp.annoncerGeste('casse_' + p.casseNote, sous,
        p.casseNote === 'parfait' ? 'or' : p.casseNote === 'bon' ? 'bon' : 'alerte');
      if (p.casseNote === 'parfait') { Audio_.sfx('win'); G.flash = Math.max(G.flash, 0.5); }
    }
    SprinterApp.followCam(dt);
    
    // (au 60 m en salle, la course se termine contre le tapis, voir Runner.apresLigne)
    const auTapis = !!G.race.salleDroite && G.player.tapis != null;
    const out = G.player.finished && (auTapis ? G.player.auTapisT >= 3.4 : G.player.d >= G.track.total + C.RUNOUT);
    // (six secondes apres la ligne : le temps de voir le podium celebrer et les autres trottiner, Runner.apresLigne)
    const slow = G.player.finished && G.elapsed >= G.player.finishTime + (auTapis ? 9 : 6);
    // LA MORSURE TERMINE LA COURSE, et il faut le dire ici parce que rien
    // d'autre ne le dirait : un coureur rattrape est gele sur place, il
    // n'atteindra jamais la ligne, et les deux conditions ci-dessus attendent
    // toutes deux qu'il l'ait franchie. Sans cette troisieme, le jeu
    // regarderait un athlete immobile pendant les quatre-vingt-dix secondes
    // du garde-fou. Le drapeau est pose par game/halloween.ts et retire avec
    // la nuit ; hors de ce mode il n'existe pas.
    const mordu = !!G.molosseMord;
    // PLANTE SUR LA PISTE QUAND TOUT LE MONDE EST ARRIVE (20/10/2026, demande
    // de l'auteur) : tous les adversaires ont passe la ligne et le joueur n'a
    // pas avance depuis dix secondes — c'est une defaite, la partie s'arrete.
    // Avant, on le regardait immobile jusqu'au garde-fou des quatre-vingt-dix
    // secondes. Il faut au moins un adversaire (le tutoriel court seul), et un
    // relayeur retenu a la fin de sa portion n'est pas un coureur arrete.
    const p = G.player;
    if (G.immobileDepuis == null || G.elapsed < G.immobileDepuis || p.d - G.immobileD > 0.05) {
      G.immobileD = p.d; G.immobileDepuis = G.elapsed;
    }
    const adversaires = G.runners.filter((r: any) => !r.isPlayer)
      .concat(G.ghost && G.runners.indexOf(G.ghost.runner) < 0 ? [G.ghost.runner] : []);
    const plante = !p.finished && p.relaisFin == null && adversaires.length > 0
      && adversaires.every((r: any) => r.finished)
      && G.elapsed - G.immobileDepuis >= 10;
    // UN REJEU SE TERMINE SUR LE DERNIER, PAS SUR LE PREMIER.
    //
    // Une course jouee s'arrete peu apres le joueur : ce qui se passe derriere
    // lui ne l'interesse plus. Une course qu'on REGARDE est l'inverse — on la
    // coupe au moment ou le huitieme franchit la ligne, sans quoi la moitie
    // du peloton disparait en pleine piste, et c'est precisement la fin qu'on
    // voulait revoir.
    const dernier = G.rejeu
      ? G.runners.reduce((m: number, r: any) => Math.max(m, r.target || 0), 0)
      : 0;
    // Un rejeu n'a aucun resultat a annoncer : la course a deja eu lieu, et
    // l'ecran de fin du one shot proposerait de defier un ami avec le chrono
    // de quelqu'un d'autre. Il rend la main a `champ-rejeu`, qui ferme la
    // prise video et affiche le tableau d'arrivee.
    //
    // LE DRAPEAU NE S'ETEINT PAS ICI, et c'est tout le piege : `slow` est vrai
    // depuis longtemps quand le huitieme franchit la ligne — le coureur suivi,
    // lui, a fini deux ou trois secondes plus tot. Eteindre `rejeu` a cet
    // instant ferait retomber l'image suivante dans la branche ordinaire, et
    // `finishRace` ouvrirait l'ecran du one shot par-dessus le tableau. Le
    // rejeu reste donc arme jusqu'a ce que le spectateur referme le tableau.
    if (G.rejeu) {
      if (!G.rejeuFini && G.elapsed >= dernier + 2.5) {
        G.rejeuFini = true;
        for (const r of G.runners)
          if (!r.finished && !r.isPlayer) r.finishTime = r.target + (r.retard || 0);
        const fin = G.rejeuFin; G.rejeuFin = null;
        if (fin) fin(); else SprinterApp.goHome();
      }
    } else if (G.sautEnCours) {
      // UN CONCOURS DE SAUT N'A PAS DE LIGNE D'ARRIVEE. L'essai finit quand
      // la marque est lue, et c'est le jeu du saut qui le sait : il passe a
      // l'essai suivant sans jamais ouvrir l'ecran de fin d'une course.
    } else if (G.champDirect) {
      // EN CHAMPIONNAT, C'EST LA SALLE QUI TRANCHE. Le joueur qui a franchi la
      // ligne continue de voir les autres finir, et le tableau d'arrivee
      // arrive avec le verdict de la salle (voir game/champ-direct.ts) —
      // jamais l'ecran de fin du one shot, qui proposerait de recommencer une
      // serie qui ne se recourt pas.
    } else if (G.spectateur && G.liveOn) {
      // UN ELIMINE DU TOURNOI REGARDE UNE MANCHE QU'IL NE COURT PAS. Il n'a
      // ni chrono ni ligne a franchir : l'ecran de fin du one shot lui
      // annoncerait une course qu'il n'a pas faite. Le verdict de la salle le
      // ramene au salon (voir onResultat, LivePanel) ; le garde-fou ne sert
      // que si la salle se tait — cinq minutes, plus que la manche la plus
      // longue et sa limite de retardataires.
      if (G.elapsed >= 300) SprinterApp.goHome();
    } else if (G.liveOn && G.raceKey === '4x100' && G.player.relaisRang != null) {
      // AU RELAIS, C'EST LA SALLE QUI TRANCHE (22/11/2026). Le garde-fou des
      // quatre-vingt-dix secondes et l'arrivee du dernier relayeur ouvraient
      // ici l'ecran de fin du one shot en pleine course d'equipe — un
      // quatrieme qui attend un temoin retenu par un coequipier y passe — et
      // son bouton ACCUEIL laissait la course du relais ouverte par-dessus
      // l'accueil. L'arrivee, l'elimination et le retour sont ceux de
      // CourseRelais / CourseConfrontation.
    } else if (out || slow || mordu || plante || G.elapsed >= 90
               // PASSER L'APRES-LIGNE (l'auteur, 18/11) : le bouton du HUD pose le coureur de CETTE course, rien a remettre a zero
               || (G.player.finished && G.passerFin === G.player)) {
      // Plante seulement : la serie s'arrete la (finishRace, one shot).
      G.finPlante = plante && !(out || slow || mordu);
      for (const r of G.runners)
        if (!r.finished && !r.isPlayer) r.finishTime = r.target + (r.retard || 0);
      // EN DIRECT, UNE COURSE QU'ON NE FINIT PAS SE DIT A LA SALLE. Elle
      // attend la ligne de chacun pour trancher — ou, a plusieurs distances,
      // pour donner le depart de la suivante a tout le monde : sans ce mot,
      // les autres attendraient un chrono qui ne viendra pas.
      // (La meute a son propre mot, `mordu`, et le faux depart le sien.)
      if (G.liveOn && G.player.finishTime == null && !G.falseOut && !mordu) {
        salleLive?.abandon?.();
      }
      SprinterApp.finishRace();
    }
  }

  // Le public : ce qu'il sait de la course, pour que ses gradins la suivent.
  SprinterApp.majFerveur(dt);

  // Update React store
  gameStore.setState({
    state: G.state,
    elapsed: G.elapsed,
    countT: G.countT,
    starter: G.depart ? G.depart.dit : 0,
    openT: G.openT,
    chargement: partChargee(),
    shake: G.shake,
    flash: G.flash,
    stumbleFlash: G.stumbleFlash,
    reactFlash: G.reactFlash,
    transFlash: G.transFlash,
    falseFlash: G.falseFlash,
    geste: G.geste,
    gesteFlash: G.gesteFlash,
    cut: G.cut,
    sortie: G.sortie,
    levelIdx: G.levelIdx,
    raceKey: G.raceKey,
    won: G.won,
    player: G.player,
    runners: G.runners,
    champion: G.champion,
    championTime: G.championTime,
    runTime: G.runTime,
    furthest: G.furthest,
    badge: G.badge,
    runRank: G.runRank,
    runs: G.runs,
    skipArm: G.skipArm,
    overChoice: G.overChoice,
    ranking: G.ranking,
    runSplits: G.runSplits,
    mode: G.mode,
    shotRaces: G.shotRaces,
    shotIdx: G.shotIdx,
    ghostName: G.ghostName,
    ghostTime: G.ghostTime,
    challenge: G.challenge,
    paused: G.paused || !!G.menuChamp,
    falseOut: G.falseOut,
    ghostOn: !!G.ghost,
    ghostD: G.ghost ? G.ghost.runner.d : 0,
    ghostDone: G.ghost ? !!G.ghost.runner.finished : false,
    liveOn: G.liveOn,
    liveNom: G.liveNom,
    liveResultat: G.liveResultat,
    liveDuel: G.liveDuel,
    liveMot: G.liveMot,
    photo: SprinterApp.photoPourHud(),
  });
}
