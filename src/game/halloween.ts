// LA NUIT DU MOLOSSE — la regle, et rien que la regle.
//
// Treize nuits au cimetiere municipal. Un chien demoniaque part derriere toi,
// le chrono descend au lieu de monter, et il faut passer la ligne avant qu'il
// n'arrive a zero.
//
// UNE SEULE REGLE, DEUX FACONS DE LA VOIR, ET C'EST TOUT L'INTERET.
//
// « Passer la ligne dans le temps imparti » et « ne pas se faire rattraper par
// le chien » ne sont pas deux conditions : c'est la meme, ecrite deux fois. Le
// molosse est cale pour franchir la ligne d'arrivee EXACTEMENT au temps
// imparti — ni avant, ni apres. S'il te double, c'est que tu n'y seras pas
// dans les temps ; si tu passes avant lui, c'est que tu y es. Le chrono dit ce
// que la bete fait, la bete montre ce que le chrono compte.
//
// Deux conditions distinctes auraient donne un mode qu'on perd sans comprendre
// laquelle des deux a lache. Celle-ci se lit sans une ligne d'explication : le
// chien arrive, ou il n'arrive pas.
//
// LE MOLOSSE COURT LA COURSE D'UN ADVERSAIRE DU MOTEUR.
//
// Sa position ne suit pas une vitesse constante — un chien qui partirait a
// plein regime aurait rattrape le joueur avant sa troisieme foulee, puisque
// celui-ci part de l'arret. Il suit la LOI DES COUREURS DE L'ORDINATEUR
// (stepAI dans sprinter-core.js) : une montee en vitesse exponentielle calee
// pour couvrir sa distance dans le temps vise. Il accelere donc comme un etre
// qui court, il prend son retard au depart comme tout le monde, et il revient.
//
// La formule est recopiee ici plutot qu'empruntee au moteur, et c'est
// delibere : `stepAI` vit sur un Runner — un corps, huit couloirs, une piste,
// un chrono d'arrivee, un classement. Le molosse n'est rien de tout cela. Lui
// donner un Runner l'aurait fait entrer dans les resultats, dans les
// classements et dans le photo-finish, ou il n'a rien a faire. Six lignes de
// formule coutent moins cher qu'un coureur fantome a exclure partout.
//
// CE FICHIER NE DESSINE RIEN ET NE FAIT AUCUN BRUIT. Le molosse a l'ecran vit
// dans halloween-molosse.js, ses grognements dans halloween-son.ts, et ce
// qu'on raconte apres la course dans halloween-cinema.ts. La regle reste ici,
// seule, pour qu'un harnais puisse la verifier sans lancer une course.

import { SprinterApp } from './engine';
import { HALLOWEEN_OUVERT, EST_TEST } from './canal';
import { vibrationActive } from './reglages';
import {
  lire as lireLeCarnet, ecrire as ecrireLeCarnet, tenir, mordre,
  CLE_JOUEUR, CLE_TESTEUR, type Carnet as CarnetRange, type Rangement,
} from './halloween-carnet';
import { maintenant } from './halloween-calendrier';
import { molosseDe, FOULEE, proximite } from './halloween-molosse.js';
import { preparerLeGrognement, GROGNEMENT, DUREE_GROGNEMENT } from './halloween-son';
import {
  armerLaTraque, appuiDeLaBete, suivreLaTraque, laBeteMord, laBeteRenonce, rangerLaTraque,
  frayeurReduite,
} from './halloween-traque';
// Les treize nuits et la loi de la bete vivent a part, dans un module sans le
// moindre import : c'est ce qui permet au harnais de les charger seuls, sans
// navigateur ni piste (voir tools/molosse-test.mjs).
import { NUITS as NUITS_LOI, nuitDe as nuitDeLoi,
         constantes, positionDe } from './halloween-loi.js';
import { COURSES } from './halloween-courses.js';
import { cameraDe, isoDe, CAMERA_DU_JEU } from './halloween-cameras.js';

// LES CINQ TRACES ENTRENT DANS LA TABLE DU MOTEUR, comme les haies y entrent
// (voir game/jeux.ts). `RACES[cle]` se lit a une quinzaine d'endroits — le
// libelle, le record, le plateau des adversaires — et y poser les traces une
// fois vaut mieux que d'apprendre a chacun de ces endroits qu'il existe une
// seconde table.
Object.assign((globalThis as any).SprinterCore.RACES, COURSES);

export const NUITS = NUITS_LOI as unknown as readonly Nuit[];

/** La nuit de ce rang, ou la derniere si le rang deborde. */
export function nuitDe(n: number): Nuit { return nuitDeLoi(n) as unknown as Nuit; }

/** Une nuit : ce qu'elle laisse comme temps, et d'ou part la bete. */
export type Nuit = {
  /** Son rang, de 1 a 13. */
  n: number;
  /** Le trace de cette nuit : une clef de COURSES (halloween-courses.js). */
  epreuve: string;
  /** Le temps imparti, en secondes. C'est lui qui fait toute la difficulte. */
  imparti: number;
  /**
   * Le retard du molosse sur la ligne de depart, en metres.
   *
   * IL NE CHANGE RIEN A LA DIFFICULTE, ET BEAUCOUP A CE QU'ON VOIT. Quel que
   * soit ce retard, la bete le comble au temps imparti et pas avant (voir
   * `positionDe` dans halloween-loi.js). Ce qu'il regle, c'est la DISTANCE A
   * LAQUELLE ELLE SE TIENT pendant la course — quatorze metres, on l'entend
   * derriere soi ; cinq metres, on la voit dans le coin de l'ecran pendant
   * huit secondes. C'est le levier de mise en scene des dernieres nuits.
   */
  retard: number;
  /** Le nom de la nuit, en francais et en anglais. */
  nom: [string, string];
  /** Son depart : dans les blocs, debout et surpris, ou debout avec pre-elan. */
  depart: 'blocs' | 'surpris' | 'elan';
};

/** L'index du cimetiere municipal dans la table des etapes du moteur. */
export function etapeDuCimetiere(): number {
  const LEVELS = (globalThis as any).SprinterCore.LEVELS as any[];
  const i = LEVELS.findIndex(x => x && x.cle === 'cimetiere');
  // Un index introuvable ne doit pas faire tomber le jeu : on retombe sur le
  // stade olympique, qui existe sur les deux canaux. Le cas n'est pas
  // theorique — c'est exactement ce qui arriverait si le stade sortait un jour
  // du build sans que ce module le sache.
  return i >= 0 ? i : 4;
}

/* ---------------------------------------------------------------------------
   LA COURSE DU MOLOSSE
   ---------------------------------------------------------------------------
   Une nuit armee, c'est un objet et un crochet pose sur le moteur. Rien de
   plus : c'est la boucle de course qui vient nous chercher, image apres image,
   exactement comme elle va chercher les haies.
--------------------------------------------------------------------------- */

export type Verdict = 'court' | 'passe' | 'mordu';

type Chasse = {
  nuit: Nuit;
  /** Le temps imparti, recopie ici : la loi de position s'en sert a chaque pas. */
  T: number;
  /** Les deux constantes de la loi de vitesse (voir stepAI). */
  tau: number;
  vmax: number;
  /** Ou en est la bete, en metres depuis la ligne de depart (negatif au debut). */
  d: number;
  /** Sa vitesse a cet instant, en m/s — pour le dessin et le son. */
  v: number;
  /** L'ecart entre sa gueule et le dos du joueur, en metres. */
  ecart: number;
  /**
   * L'ecart le plus court de la course, en metres. C'est lui qu'on raconte
   * apres : « elle etait a quarante centimetres de toi ».
   */
  ecartMin: number;
  verdict: Verdict;
  /** Le chrono de l'arrivee, quand la ligne est passee. */
  chrono: number;
  /** L'instant de la morsure, sur le chrono de la course. */
  morsure: number;
  /**
   * La demi-foulee en cours, comptee depuis le depart.
   *
   * Elle ne sert qu'a savoir QUAND un pied vient de toucher le sol, pour en
   * faire trembler la camera : on compare celle de cette image a celle de la
   * precedente, et un changement est un appui. Indefinie a la premiere image,
   * ou il n'y a pas de precedente a comparer.
   */
  demiFoulee?: number;
  /**
   * Les yeux dans le noir, de 0 a 1 : allumes par le grognement du depart
   * surpris, avant que la bete n'entre dans l'image (halloween-molosse.js).
   */
  yeux?: number;
  /** L'ecran peut-il trembler ? Non pour qui a demande moins d'animations. */
  secousses: boolean;
  /**
   * LA MEUTE (18/10) : la nuit se court a plusieurs, dans une salle du direct.
   * Elle ne range rien au carnet — le recit se gagne seul — et sa morsure se
   * dit a la salle, qui classe la meute (voir halloween-meute.ts).
   */
  aPlusieurs: boolean;
  surMorsure: ((d: number) => void) | null;
};

/** Ce que la meute demande en armant une nuit. */
export type OptionsDeNuit = { aPlusieurs?: boolean; surMorsure?: (d: number) => void };

/**
 * L'ECRAN PEUT-IL TREMBLER ?
 *
 * La secousse au galop et celle du depart surpris passaient outre le reglage
 * « reduire les animations » du systeme, que les cartes animees du mode
 * respectaient deja (audit du 16/10). Elles le respectent maintenant, ainsi
 * que le reglage « frayeur reduite » du tableau des nuits. La vibration suit.
 */
function secoussesPermises(): boolean {
  if (frayeurReduite()) return false;
  try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return true; }
}

/** La nuit en cours. Nulle en dehors d'une nuit. */
let chasse: Chasse | null = null;

/** Court-on une nuit du molosse en ce moment ? */
export function nuitEnCours(): boolean { return chasse !== null; }

/** La nuit qu'on court, ou null. */
export function nuitCourante(): Nuit | null { return chasse ? chasse.nuit : null; }

/** La nuit en cours se court-elle a plusieurs ? */
export function nuitAPlusieurs(): boolean { return !!chasse && chasse.aPlusieurs; }

/**
 * Ce que le HUD, le rendu et le son ont besoin de savoir.
 *
 * Rend l'objet tel quel plutot qu'une copie : il est lu a chaque image, par
 * trois appelants, et personne n'y ecrit. Une allocation par image et par
 * lecteur pour trois nombres n'aurait servi qu'a se rassurer.
 */
export function etatDeLaChasse(): Chasse | null { return chasse; }

/**
 * Le temps qu'il reste avant que la bete ne franchisse la ligne.
 *
 * C'est le chrono a l'envers, et c'est le seul nombre du mode : on le lit en
 * haut de l'ecran a la place du chronometre ordinaire. Il descend jusqu'a zero
 * et s'y arrete — un compte a rebours qui passerait en negatif dirait au
 * joueur qu'il lui reste quelque chose a jouer, alors que tout est joue.
 */
export function resteAuChrono(): number {
  if (!chasse) return 0;
  const G = SprinterApp.G;
  const t = G && G.state === 'race' ? (G.elapsed || 0) : 0;
  return Math.max(0, chasse.nuit.imparti - t);
}

/**
 * Armer une nuit : poser la bete derriere la ligne, et le crochet sur le
 * moteur.
 *
 * Appele une fois la course construite, comme l'armement des haies : le moteur
 * a deja pose la piste et les huit couloirs, on n'ajoute que ce qui court
 * derriere.
 */
export function armerLaNuit(n: number, opts: OptionsDeNuit = {}) {
  if (!HALLOWEEN_OUVERT) return;
  const nuit = nuitDe(n);
  const G = SprinterApp.G;
  const total = G && G.track ? G.track.total : 100;

  // Les deux constantes de sa course, et la loi qui les utilise, vivent dans
  // halloween-loi.js — avec les quarante lignes qui expliquent pourquoi le
  // retard se comble lineairement. Rien de tout cela n'a besoin du moteur, et
  // rien de tout cela ne doit donc dependre de lui.
  const T = nuit.imparti;
  const { tau, vmax } = constantes(T, total);

  chasse = {
    nuit, T, tau, vmax,
    d: -nuit.retard, v: 0,
    ecart: nuit.retard, ecartMin: nuit.retard,
    verdict: 'court', chrono: 0, morsure: 0,
    secousses: secoussesPermises(),
    aPlusieurs: !!opts.aPlusieurs, surMorsure: opts.surMorsure || null,
  };

  if (G) {
    G.pasMolosse = pasDuMolosse;
    G.molosseMord = false;
    // Le dessin passe par le meme chemin que celui des haies : la bete se
    // pose sur `G.obstacles`, et le rendu la range parmi les coureurs sans
    // rien savoir d'elle. La place est libre — une nuit se court sur le 100 m
    // plat, et le rangement des haies l'a videe a la construction.
    G.obstacles = molosseDe(chasse);
    poserLaCamera(n);
    // A PLUSIEURS, TOUT LE MONDE PART DES BLOCS. Le depart surpris attend un
    // temps tire au hasard sur chaque telephone, et l'elan se cale sur un
    // decompte local : huit coureurs partiraient a huit instants differents.
    // Les blocs, eux, partent au pistolet de la salle, le meme pour tous.
    poserLeDepart(chasse.aPlusieurs ? { ...nuit, depart: 'blocs' } : nuit);
    // Le corps sonore de la bete (halloween-traque.ts) : muet jusqu'au
    // premier pas de la course, puis il suit l'ecart.
    armerLaTraque();
    // Et le retour a l'accueil remballe la bete, par quelque chemin qu'il
    // arrive : le bouton de l'ecran de fin, l'abandon, le retour arriere du
    // telephone (voir goHome dans sprinter-app.js).
    G.surRetourAccueil = rangerLaNuit;
  }
}

/**
 * LE DEPART DE LA NUIT (voir `depart` dans halloween-loi.js).
 *
 * Debout, il n'y a ni blocs ni starter (`G.departDebout`, lu par le moteur).
 * Surpris, le coureur attend dans le silence un temps qu'il ne peut pas
 * prevoir — entre une et trois secondes — puis la bete gronde derriere lui :
 * l'ecran tremble, deux yeux s'allument dans le noir, et le decompte part
 * quand le grognement se tait (G.avantDepart, le crochet d'avant le 3-2-1 du
 * moteur, qui coupe la musique et ignore les appuis). Le son se fabrique ici
 * (halloween-son.ts) ; sans lui — telephone muet, contexte audio absent —
 * la secousse et les yeux disent la meme chose.
 */
function poserLeDepart(nuit: Nuit) {
  const G = SprinterApp.G;
  if (!G) return;
  const style = nuit.depart || 'blocs';
  G.departDebout = style === 'blocs' ? null : style;
  // Le starter du solo (depart-starter.ts) a pu poser son depart a la construction : debout, il n'y en a pas, la
  // nuit repart sur le decompte.
  const A = SprinterApp as any;
  if (G.departDebout && G.depart && G.depart.solo) A.poserLeDepart(A.tirerLeDepart());
  if (style !== 'surpris') return;
  preparerLeGrognement();
  const attente = 1.0 + Math.random() * 2.0;
  G.avantDepart = {
    reste: attente + DUREE_GROGNEMENT, t: 0, dit: false, a: attente,
    cri: GROGNEMENT, gain: 1, attitudes: true,
    auCri() {
      if (chasse) chasse.yeux = 1;
      if (!secoussesPermises()) return;
      G.shake = 0.9;
      if (vibrationActive()) try { navigator.vibrate?.([60, 40, 120]); } catch { /* sans vibreur */ }
    },
  };
}

/**
 * Ranger la nuit. A appeler en quittant la course, sans quoi la bete suit — et
 * le prochain 100 m ordinaire se courrait avec un chien derriere.
 */
/* ===========================================================================
   LA CAMERA DE LA NUIT
   ===========================================================================
   Chaque nuit a son cadrage (game/halloween-cameras.js) : une ruelle se court
   a sept degres au-dessus de l'horizon, une piste abandonnee a vingt-deux.

   ON ECRIT DANS UNE CONSTANTE PARTAGEE, ET CA SE FAIT AVEC SOIN.
   `C.ISO_COS` / `C.ISO_SIN` sont lus treize fois par le rendu, a chaque image,
   et ils appartiennent a TOUT le jeu — pas au mode. Les changer, c'est changer
   la camera du sprint aussi. Deux precautions, donc :

     — on GARDE la valeur d'origine au lieu de la reconstruire. Reposer
       « 2/racine(5) » en dur marcherait aujourd'hui et mentirait le jour ou
       quelqu'un changerait la projection du jeu ;
     — on remet TOUJOURS, par quelque chemin que la nuit se termine. C'est
       pour cela que l'appel est dans `rangerLaNuit`, qui est deja branche sur
       le bouton de fin, l'abandon ET le retour arriere du telephone.

   Une camera laissee en place, c'est le sprint qui se joue a six degres — et
   personne ne comprendrait d'ou ca vient.
=========================================================================== */

/** La camera du jeu, gardee telle qu'elle etait avant qu'on y touche. */
let cameraGardee: { cos: number; sin: number; zoom: number } | null = null;

function poserLaCamera(n: number) {
  const G = SprinterApp.G;
  const C = (SprinterApp as any).C;
  if (!G || !C) return;
  if (!cameraGardee) {
    cameraGardee = { cos: C.ISO_COS, sin: C.ISO_SIN, zoom: G.zoomMode || 1 };
  }
  const cam = cameraDe(n);
  const iso = isoDe(cam.deg);
  C.ISO_COS = iso.cos;
  C.ISO_SIN = iso.sin;
  G.zoomMode = cam.zoom;
  // la camera basse met les arbres du dedans entre elle et le coureur :
  // ils se peignent apres lui (drawAthletes, sprinter-app.js)
  G.arbresDevant = true;
}

function rendreLaCamera() {
  const G = SprinterApp.G;
  const C = (SprinterApp as any).C;
  if (G) G.arbresDevant = false;
  if (!C || !cameraGardee) return;
  C.ISO_COS = cameraGardee.cos;
  C.ISO_SIN = cameraGardee.sin;
  if (G) G.zoomMode = cameraGardee.zoom;
  cameraGardee = null;
}

/** Ou en est la camera, pour les harnais et le bandeau du mode test. */
export function cameraCourante(): { deg: number; zoom: number } {
  const C = (SprinterApp as any).C;
  const G = SprinterApp.G;
  if (!C) return CAMERA_DU_JEU;
  return {
    deg: +(Math.atan2(C.ISO_SIN, C.ISO_COS) * 180 / Math.PI).toFixed(3),
    zoom: (G && G.zoomMode) || 1,
  };
}

export function rangerLaNuit() {
  chasse = null;
  rangerLaTraque();
  const G = SprinterApp.G;
  if (G) {
    G.pasMolosse = null;
    G.molosseMord = false;
    // On ne rend la place que si c'est bien la bete qui l'occupe : une course
    // de haies lancee entre-temps y aurait pose les siennes, et les effacer
    // ici les ferait disparaitre de la piste.
    if (G.obstacles && G.obstacles.molosse) G.obstacles = null;
    if (G.surRetourAccueil === rangerLaNuit) G.surRetourAccueil = null;
    G.departDebout = null;
    // Le mordu de la meute regardait : il ne regarde plus.
    G.spectateur = false; G.suivi = null;
    // LE TRACE DE LA NUIT NE SURVIT PAS A LA NUIT (18/10). Le retour a
    // l'accueil reconstruit l'etape 0 avec `G.race`, et lit ses plages de
    // chronos (`R.ranges`) — qu'un trace `nuit-*` n'a pas : SORTIR jetait une
    // erreur dans buildLevel, l'accueil restait monte sur un niveau a moitie
    // construit. On rend le 100 m, que la prochaine course remplacera.
    if (typeof G.raceKey === 'string' && G.raceKey.startsWith('nuit-')) {
      const RACES = (globalThis as any).SprinterCore.RACES;
      if (RACES && RACES['100']) { G.raceKey = '100'; G.race = RACES['100']; }
    }
    rendreLaCamera();
  }
}

/**
 * Un pas de la bete, apres celui du joueur.
 *
 * LE MOLOSSE N'EST PAS INTEGRE, IL EST EVALUE. Sa position se calcule depuis
 * le chrono de la course, pas depuis sa position precedente : c'est ce que
 * fait deja stepAI, et c'est ce qui garantit qu'il franchit la ligne au temps
 * imparti a la milliseconde pres, quel que soit le nombre d'images par seconde
 * ou le temps passe en pause. Une integration pas a pas aurait derive, et la
 * derive se serait vue la ou elle coute le plus cher : sur la derniere foulee.
 */
export function pasDuMolosse(joueur: any) {
  if (!chasse) return;
  // En meute, le mordu regarde la suite : la bete repart vers les autres.
  if (chasse.verdict === 'mordu' && chasse.aPlusieurs) { poursuivreLaMeute(chasse); return; }
  if (chasse.verdict !== 'court') return;
  const G = SprinterApp.G;
  const t = G.elapsed || 0;
  const c = chasse;

  const avant = c.d;
  c.d = positionDe(c.nuit, t, c.tau, c.vmax);
  // La vitesse se lit sur le deplacement plutot que sur la derivee : elle sert
  // au galop et au grognement, qui n'ont que faire d'une exactitude analytique,
  // et elle vaut zero a la premiere image sans cas particulier.
  c.v = Math.max(0, (c.d - avant) * 240);
  c.ecart = joueur.d - c.d;
  if (c.ecart < c.ecartMin) c.ecartMin = Math.max(0, c.ecart);

  // LE SOL TREMBLE SOUS SES FOULEES, ET SEULEMENT QUAND ELLE EST PRES.
  //
  // C'est le seul sens que ce jeu peut toucher en plus de la vue : le moteur
  // a deja `G.shake`, eprouve sur le faux pas, et Android y ajoute une
  // vibration (voir engine.ts). Une bete qu'on voit arriver dans un coin de
  // l'ecran reste une image ; une bete qu'on SENT arriver a travers le
  // chassis de l'appareil est autre chose.
  //
  // DEUX BATTEMENTS PAR FOULEE, pas quatre : un galop se pose en deux temps —
  // les posterieurs poussent ensemble, les anterieurs rattrapent — et c'est
  // ce rythme a deux temps qu'on reconnait sans le compter. On regarde donc
  // la phase franchir 0 et 0,5, calee sur la DISTANCE comme le galop dessine
  // (halloween-molosse.js) : le pas se resserre quand elle accelere, tout
  // seul.
  //
  // RIEN AU-DELA DE DOUZE METRES. `proximite` vaut alors zero et le sol ne
  // bouge pas : une secousse presente d'un bout a l'autre de la course
  // deviendrait un decor, et on cesserait de la sentir au moment precis ou
  // elle doit dire quelque chose. C'est la meme regle que la jauge du HUD.
  const pres = proximite(c);
  const phase = c.d * FOULEE;
  const demi = Math.floor(phase * 2);
  if (c.demiFoulee === undefined) c.demiFoulee = demi;
  if (demi !== c.demiFoulee) {
    c.demiFoulee = demi;
    // On l'ENTEND avant de la sentir : son souffle porte jusqu'a vingt
    // metres (halloween-traque.ts), la secousse ne commence qu'a douze.
    appuiDeLaBete(demi % 2 === 0, c.ecart);
    if (pres > 0 && c.secousses) {
      // Le posterieur frappe plus fort que l'anterieur : c'est lui qui porte
      // la poussee. Un battement egal aurait fait un moteur, pas un galop.
      const lourd = demi % 2 === 0 ? 1 : 0.62;
      G.shake = Math.max(G.shake || 0, 0.16 * pres * pres * lourd);
    }
  }
  suivreLaTraque(c.ecart, t);

  // LE JOUEUR EST PASSE. On le juge sur `finished` et non sur sa distance :
  // c'est le moteur qui decide qu'une ligne est franchie, et le faire une
  // seconde fois ici les aurait fait diverger d'une image un jour ou l'autre.
  if (joueur.finished) {
    c.verdict = 'passe';
    c.chrono = joueur.finishTime != null ? joueur.finishTime : t;
    laBeteRenonce();
    return;
  }

  // LA MORSURE. La bete a rejoint le dos du joueur avant la ligne.
  //
  // Le seuil est a zero et pas a « une longueur de chien » : `ecart` compte du
  // museau au dos, et c'est deja la bonne distance. Y ajouter une marge aurait
  // decale la morsure par rapport a ce que le chrono annonce, et casse la
  // seule chose que ce mode promet — que les deux disent la meme chose.
  if (c.ecart <= 0) {
    c.verdict = 'mordu';
    c.morsure = t;
    laBeteMord();
    // Le coureur s'arrete net. On ne le fait pas tomber : le moteur reserve sa
    // chute au faux pas, et une chute ici aurait relance sa foulee au
    // relevement — le joueur aurait vu son athlete repartir apres s'etre fait
    // devorer. On le gele, et la cinematique prend la suite.
    joueur.v = 0;
    joueur.freeze = 9;
    // A plusieurs, la salle attend notre arrivee pour trancher : on lui dit
    // ou la bete nous a pris.
    if (c.surMorsure) { try { c.surMorsure(joueur.d); } catch { /* salle fermee */ } }
    if (c.aPlusieurs) {
      // EN MEUTE, LE MORDU RESTE ET REGARDE LA POURSUITE (consigne du 18/10).
      // Il passe spectateur — ses appuis ne font plus rien, il n'envoie plus
      // de position (padPress, pousserPosition) — et la course ne s'arrete
      // pas pour lui : elle s'arretera au verdict de la salle, quand le
      // dernier sera passe ou pris (halloween-meute.ts).
      G.spectateur = true;
      G.suivi = proieDeLaBete(c) || null;
      return;
    }
    // Et l'on previent la boucle de course, qui attend sinon une ligne que ce
    // coureur-la ne franchira plus (voir updateLogic dans engine.ts).
    G.molosseMord = true;
  }
}

/**
 * LA PROIE : le coureur de la meute que la bete chasse maintenant — le plus
 * proche devant elle parmi ceux qui courent encore. Ni ceux qui sont passes,
 * ni ceux qu'elle a deja pris (la salle les a annonces : `fin`, `abandon`).
 */
function proieDeLaBete(c: Chasse): any {
  const G = SprinterApp.G;
  let proie: any = null;
  for (const g of (G.lives || new Map()).values()) {
    const r = g && g.runner;
    if (!r || g.abandon || g.fin != null || r.finished) continue;
    if (!proie || r.d < proie.d) proie = r;
  }
  // Tout le monde est passe ou pris : on garde le dernier regarde.
  return proie || G.suivi || null;
}

/**
 * La bete apres la morsure, en meute : elle court toujours au meme pas (la
 * loi ne depend que du chrono), et la camera suit celui qu'elle chasse.
 */
function poursuivreLaMeute(c: Chasse) {
  const G = SprinterApp.G;
  const t = G.elapsed || 0;
  const avant = c.d;
  c.d = positionDe(c.nuit, t, c.tau, c.vmax);
  c.v = Math.max(0, (c.d - avant) * 240);
  const proie = proieDeLaBete(c);
  if (proie) G.suivi = proie;
  // Le souffle et le galop suivent la proie : c'est elle qu'on regarde.
  c.ecart = proie ? proie.d - c.d : 99;
  suivreLaTraque(Math.max(0, c.ecart), t);
}

/* ---------------------------------------------------------------------------
   CE QUI RESTE D'UNE NUIT A L'AUTRE
   ---------------------------------------------------------------------------
   Sur l'appareil, et nulle part ailleurs. Aucun serveur ne connait ce mode :
   il n'a ni classement ni duel, et une progression de treize cases n'a rien a
   faire dans une base.

   LE CARNET VIT DANS game/halloween-carnet.ts (16/10) : schema versionne,
   sceau, et DEUX ESPACES — celui du joueur et celui du testeur. Il etait
   ecrit, eprouve par son harnais, et inutilise : ce fichier rangeait encore
   tout sous `sprinter_halloween`, une clef que /test et le jeu partagent
   (meme origine, meme stockage). Les testeurs, qui courent les treize nuits
   dans le desordre sur /test, seraient arrives le 19 octobre avec une
   edition finie. Ici, on ne fait plus que brancher ce module sur
   localStorage et choisir l'espace selon le canal.
--------------------------------------------------------------------------- */

export type Carnet = CarnetRange;

/** Le stockage du navigateur, sous la forme que le carnet attend. */
const RANGEMENT: Rangement = {
  lire: (cle) => { try { return localStorage.getItem(cle); } catch { return null; } },
  ecrire: (cle, v) => { try { localStorage.setItem(cle, v); } catch { /* refuse */ } },
};

function lire(): Carnet { return lireLeCarnet(RANGEMENT, EST_TEST).carnet; }

function ecrire(c: Carnet) { ecrireLeCarnet(RANGEMENT, EST_TEST, c); }

/** Le carnet de la nuit, tel qu'il est range sur cet appareil. */
export function carnet(): Carnet { return lire(); }

/** La nuit qu'on peut courir : la premiere non tenue, sans depasser la derniere. */
export function nuitOuverte(): number {
  return Math.min(NUITS.length, lire().tenues + 1);
}

/** Toutes les nuits sont-elles tombees ? */
export function toutesTenues(): boolean { return lire().tenues >= NUITS.length; }

/**
 * Ranger une nuit tenue.
 *
 * Le rang ne recule jamais, et il n'avance que d'un cran : rejouer la nuit 3
 * quand on en est a la 7 n'y change rien, et tenir la 9 sans la 8 non plus
 * (voir `tenir`, game/halloween-carnet.ts). Seuls le chrono et l'ecart de
 * cette nuit-la s'ameliorent.
 *
 * `ecartMin` est l'ecart le plus court de la course — ce qui se raconte apres.
 */
export function tenirLaNuit(n: number, chrono: number, ecartMin = Infinity) {
  // AU CENTIEME, comme le jeu l'affiche. Le moteur rend un chrono issu d'une
  // integration au 1/240 de seconde, donc quinze decimales dont treize ne
  // veulent rien dire : les ranger telles quelles gonfle le carnet et rend
  // deux chronos « egaux » comparables a l'insu du lecteur. L'ecart, lui, au
  // centimetre.
  const pose = Math.round(chrono * 100) / 100;
  const ecart = Number.isFinite(ecartMin) ? Math.max(0, Math.round(ecartMin * 100) / 100) : 99;
  ecrire(tenir(lire(), n, pose, ecart, Math.floor(maintenant())));
}

/** Ranger une morsure. */
export function compterLaMorsure() {
  ecrire(mordre(lire()));
}

/** L'ecart le plus court jamais tenu sur cette nuit, en metres, ou null. */
export function ecartDe(n: number): number | null {
  const v = lire().ecarts[String(n)];
  return typeof v === 'number' && v < 99 ? v : null;
}

/** Le meilleur chrono pose sur cette nuit, ou null. */
export function chronoDe(n: number): number | null {
  const v = lire().chronos[String(n)];
  return typeof v === 'number' ? v : null;
}

/**
 * Tirer une cinematique qu'on n'a pas encore vue.
 *
 * `cles` sont celles du repertoire ; on rend d'abord une inedite, et quand
 * toutes ont ete vues on repart du debut en evitant seulement la derniere. Un
 * tirage purement aleatoire aurait servi deux fois la meme histoire en deux
 * courses, ce qui est la facon la plus sure de tuer une histoire.
 *
 * TIRER NE NOTE RIEN (16/10). Le tirage se fait au premier rendu de l'ecran de
 * fin, et React peut rendre un composant plusieurs fois avant de l'afficher
 * (le chargement differe de l'ecran en est un cas) : chaque rendu notait sa
 * scene comme vue, et l'essai en navigateur en a compte deux, puis quatre,
 * pour une seule montree. La scene se note une fois affichee (noterLaScene).
 */
export function tirerLaScene(cles: readonly string[]): string {
  if (!cles.length) return '';
  const c = lire();
  const vues = new Set(c.vues);
  const inedites = cles.filter(k => !vues.has(k));
  const pool = inedites.length ? inedites
    : cles.filter(k => k !== c.vues[c.vues.length - 1]);
  return (pool.length ? pool : cles.slice())[
    Math.floor(Math.random() * (pool.length ? pool.length : cles.length))];
}

/**
 * Noter une scene comme vue — une fois qu'elle l'est.
 *
 * On ne garde que le fil des dernieres vues : la liste sert a ne pas se
 * repeter, pas a tenir un journal. La scene remonte en queue meme si elle y
 * etait deja, sinon une scene revue resterait en tete de liste et serait
 * reservie la fois suivante comme la plus ancienne.
 */
export function noterLaScene(cle: string) {
  if (!cle) return;
  const c = lire();
  c.vues = [...c.vues.filter(k => k !== cle), cle].slice(-24);
  ecrire(c);
}

/** Tout oublier de ce mode — la progression comme les scenes vues. */
export function oublierLaNuit() {
  try { localStorage.removeItem(EST_TEST ? CLE_TESTEUR : CLE_JOUEUR); } catch { /* refuse */ }
}
