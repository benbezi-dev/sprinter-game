/* ---------------------------------------------------------------------------
   JUMPER — les sauts horizontaux poses sur le moteur de Sprinter
   ---------------------------------------------------------------------------
   Ce fichier est la charniere, comme haies-course.js l'est pour les haies :
   d'un cote le moteur, qui sait faire courir un athlete dans un stade ; de
   l'autre le jeu du saut (longueur-jeu.js, triple-jeu.js), qui sait ce que
   vaut un appel, un angle, une pose et un ramene. Il n'y a rien d'autre ici
   que ce qui les relie.

   LE MOTEUR NE CONNAIT PAS LE SAUT. Il offre des portes, et ce fichier les
   ouvre a l'armement et les referme en partant :

     G.pasSauteur     le pas de simulation du joueur, a la place de stepPlayer
     G.appuiSaut      un appui sur un pave : foulee, appel, pose, ciseau, ramene
     G.relacheSaut    le pouce qui quitte le sol : l'angle est fixe
     G.viseCamera     ou regarder : la piste d'elan, puis la fosse
     G.obstacles      le calque au sol et ce qui se tient debout
     G.zoneReservee   la pelouse ou le decor ne se pose pas
     G.sautEnCours    pas de ligne d'arrivee : le concours tranche

   L'ATHLETE COURT DANS LA PELOUSE. La piste d'elan longe la ligne droite,
   a quatre metres de la corde, comme dans tous les stades : on garde donc la
   piste du 100 m, et l'on pose le coureur a cote d'elle — `demi` est l'ecart
   lateral que le moteur sait deja lire, celui du relais.

   DEUX EPREUVES, UNE PISTE, UNE FOSSE. Le saut en longueur et le triple saut
   se sautent sur la meme piste d'elan, vers le meme sable : seule change la
   planche, a deux metres du sable pour l'une, de sept a treize pour l'autre.
   On voit les deux planches, comme dans tous les stades. Le triple saut ajoute
   deux poses entre l'appel et le saut, et chacune est un appel de plus : le
   pied se pose, on tient pour l'angle, on relache.
--------------------------------------------------------------------------- */

import { SprinterApp, SprinterCore, resetInputRhythm } from './engine';
import { suivreSaut, dessinerFantome, dessinerFantomeSeul, traceSaut, planDuSaut, imageDuRejeu, imageFantome } from './fantome-saut.js';
import './sauts-mots.js'; // les mots des sauts, hors de la table commune
import { poserLeTempo as tempoBrut, rendreLeTempo as rendreBrut, tempoDuMonde } from './tempo';
import {
  SENSATIONS, lancerGrains, avancerGrains, lancerOnde, avancerOnde, pousserTrainee, avancerTrainee,
} from './longueur-sensations.js';
import { stadeDuSaut } from './sauts-stades.js';
import { verdictDe, toucher, regleA, DEROULE, DEBUT_2D } from './sauts-verdict.js';
import { RENDU_3D, SCENE_3D, suivreRendu, GESTES_SAUT_OUVERTS, SAUTS_RECORDS_DU_MONDE } from './canal';
import { journaliserJoueur } from './sauts-telemetrie.js';
import { ELAN, FOSSE, TEMPS_ESSAI } from './longueur.js';
import {
  AVANCE_PIED, APPEL_MAXI, angleDe, TENUE_MAXI, ANGLE_MIN, ANGLE_PAR_S, RALENTI,
  vol as volDe, hauteurA, sauter, DISTANCE_ENVOL, RAMENE_VISE, RAMENE_TOLERANCE,
  CISEAU_TOLERANCE, CISEAU_APPUIS, jugerRamene, ANGLE_VISE, VITESSE_ELAN_RECORDS, RECORD_LONGUEUR,
} from './longueur-jeu.js';
import {
  RAMENE, estDecale, empreinteDe, rameneOuvert, sousPhaseVol, sousPhaseReception,
} from './sauts-ramene.js';
import { plancheDe, BONDS } from './triple.js';
import {
  bond as bondDe, hauteurBond, jugerPose, POSE, sauterTriple, ANGLES_VISES, BONDS_JEU, vitesseTriple,
  RECORD_TRIPLE,
} from './triple-jeu.js';
import {
  postureDe, dessinerSol, piecesDebout, dessinerPiece, prechargerSable,
} from './longueur-rendu.js';
import { accorderFoulee, jambeAuSol } from './sauts-attitudes.js';
import { creerVue, PROFIL } from './sauts-vue.js';
import { athletesEnAttente, prendreSaPlace } from './sauts-attente.js';
import {
  creerPresentation, avancerPresentation, presentationFinie, cameraPresentation,
  piecesPresentation, dessinerEchauffement,
} from './sauts-presentation.js';
import {
  FRAPPES, CELEBRATION, celebrationDe, plusGrande, gestesCelebration,
  fabriquerApplaudissement, tailleDuPublic,
} from './sauts-gestes.js';

/** La ligne d'appel du saut en longueur, en metres le long de la ligne droite. */
export const LIGNE = 50;
/** Le debut du sable, que les deux epreuves partagent. */
export const FOSSE_X = LIGNE + FOSSE.debut;
/** L'axe de la piste d'elan : dans la pelouse, a 4,40 m de la corde. */
export const PISTE_Y = -4.4;

/**
 * LE SAUTOIR DE PROFIL (sauts-vue.js). Les coordonnees ci-dessus sont celles du
 * sautoir : la piste le long de x, la fosse au bout. Dans le monde, il est
 * tourne sur la diagonale que l'isometrie met a l'horizontale de l'ecran, la
 * ligne d'appel posee dans la pelouse, a quatorze metres de la corde : on
 * court de gauche a droite, les tribunes derriere.
 */
const PIVOT_MONDE = [55, -14];

/**
 * LE SAUTOIR LE LONG DE LA LIGNE DROITE, comme a la television et dans les
 * jeux de saut : la piste d'elan longe la piste, entre elle et la grande
 * tribune, et la camera de Sprinter la voit en trois-quarts, en diagonale a
 * l'ecran, avec les panneaux et le public juste derriere. La tribune recule
 * de ECART_TRIBUNE pour lui laisser la place (sprinter-app.js, drawWorld).
 */
const LE_LONG = true;
const ECART_TRIBUNE = 7;
/** L'axe de la piste d'elan, en metres au-dela du dernier couloir. */
const AU_DELA = 3.4;
let vue = null;

/**
 * LA VITESSE D'ELAN LA PLUS HAUTE, en m/s.
 *
 * Un sauteur ne court pas a la vitesse d'un sprinteur : il arrive sur la
 * planche a la sienne, CONTROLEE, onze metres par seconde chez les
 * meilleurs, parce qu'il doit encore poser un pied au centimetre et se
 * lever. Le plafond est donc celui-la, un peu au-dessus ; la transition
 * parfaite le releve comme au 100 m (TRANS_VMAX), et c'est ce qu'il faut pour
 * sauter avec les ZEZE. Voir tools/longueur-test.mjs et triple-test.mjs.
 */
export const VITESSE_ELAN_MAX = 11.6;

/**
 * Le plafond d'elan en jeu. Sous la regle des records (canal.ts,
 * SAUTS_RECORDS_DU_MONDE), il est ramene la ou le saut parfait tombe sur le
 * record du monde (longueur-jeu.js, VITESSE_ELAN_RECORDS).
 */
const VITESSE_MAX = SAUTS_RECORDS_DU_MONDE ? VITESSE_ELAN_RECORDS : VITESSE_ELAN_MAX;
/** Le record que personne ne passe, sous la regle des records ; null sinon. */
const plafondDuSaut = () => (SAUTS_RECORDS_DU_MONDE ? (triple() ? RECORD_TRIPLE : RECORD_LONGUEUR) : null);

/**
 * L'epreuve telle que le moteur la lit : une ligne droite de cent metres —
 * celle du stade —, et le plafond d'elan. Les `ranges` ne servent qu'a
 * buildLevel, qui tire un plateau de coureurs que l'on renvoie aussitot aux
 * vestiaires : au saut, on s'elance seul sur la piste.
 */
const EPREUVE = {
  key: 'longueur', label: 'SAUT EN LONGUEUR', sub: 'la planche et le sable',
  arc: 0, straight: 100, maxSpeed: VITESSE_MAX, best: 9.1,
  ranges: [[20, 21], [20, 21], [20, 21], [20, 21], [20, 21], [20, 21]],
};

/**
 * Le ralenti du vol : un peu moins que celui de l'appel. Le ramene se juge a
 * trois centiemes pres en temps de jeu ; au ralenti de trois quarts, cela
 * fait quatre centiemes sous le doigt, et le saut se regarde.
 */
const VOL_RALENTI = 0.75;
/** Le ralenti de l'impact dans le sable : un tiers, pendant que le bassin se pose. */
const RALENTI_IMPACT = 0.35;

/*
 * Ce que chaque ramene laisse dans le sable, ou sont les talons par rapport a
 * la trace mesuree, de combien le bassin glisse ensuite : sauts-ramene.js
 * (empreinteDe, receptionRamene, RAMENE.reception), commun aux deux epreuves.
 */

/** Le signe du cote d'un pouce dans le repere du sautoir : la gauche vers -y. */
const signeDe = (cote) => (cote === 'left' ? -1 : 1);

const lisse = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/*
 * LE TEMPO DU MONDE, et l'arret sur image. Tout changement de tempo du saut
 * passe par ces deux fonctions : elles annulent un arret en cours, sans quoi
 * sa fin rendrait un tempo perime (celui de l'appel au milieu du vol).
 */
function poserLeTempo(t) { if (e) e.arret = null; tempoBrut(t); }
function rendreLeTempo() { if (e) e.arret = null; rendreBrut(); }

/**
 * L'ARRET SUR IMAGE (hit-stop) : le monde presque fige `ms` millisecondes
 * REELLES, puis rendu au tempo d'avant. Compte sur l'horloge du joueur, pas
 * sur celle du monde — qui, justement, ne passe presque plus.
 */
function arreterLeMonde(ms) {
  if (!e || !(ms > 0)) return;
  const apres = e.arret ? e.arret.apres : tempoDuMonde();
  tempoBrut(SENSATIONS.arret.tempo);
  e.arret = { fin: performance.now() + ms, apres };
}

/** La secousse de l'ecran (G.shake, que le moteur amortit seul). */
function secouer(a) {
  const G = SprinterApp.G;
  G.shake = Math.max(G.shake || 0, a);
}

/** Une gerbe de sable (image Blender) de plus : elles ne s'effacent plus l'une l'autre. */
function gerbe(x, y, force) {
  (e.gerbes || (e.gerbes = [])).push({ x, y, t: 0, force });
}

/** Des grains, et l'endroit d'ou ils partent (pour les ranger parmi les athletes). */
function grains(sorte, x, y, force, sable = true) {
  lancerGrains(e, sorte, x, y, force, sable);
  e.grainsOrigine = { x, y };
}

/* -------------------------------------------------------------- l'etat */

let e = null;          // l'etat du saut ; nul hors d'un concours
let sauvegarde = null; // ce que l'armement a pris au moteur
const ecouteurs = new Set();

function annoncer(evt) {
  // le saut d'un adversaire (faireSauterAdversaire) : l'ecran ne le prend pas pour celui du joueur
  const P = e && e.pilote;
  if (P) evt.adversaire = true;
  // le saut enregistre d'un rival, montre en 3D (jouerFantome) : sa marque et sa fin, comme en 2D
  if (P && P.rival) {
    if (evt.type === 'marque') evt = { type: 'fantomeMarque', cm: P.rival.cm };
    else if (evt.type === 'fin') evt = { type: 'fantomeFin' };
  }
  for (const f of ecouteurs) { try { f(evt); } catch (err) { /* un ecran ne fait pas tomber le saut */ } }
}

/** Ecouter ce qui se passe sur la piste : appel, pose, envol, contact, marque, fin. */
export function ecouterSaut(f) {
  ecouteurs.add(f);
  return () => { ecouteurs.delete(f); };
}

/** L'etat du saut en cours, pour l'ecran. Nul hors d'un concours. */
export function etatSaut() { return e; }

/**
 * Le joueur a de quoi celebrer — l'ecran le sait, lui qui tient le
 * classement et la memoire : 'tete' (il prend la tete du concours),
 * 'record' (son record personnel) ou 'monde' (le record du monde). La plus
 * grande raison l'emporte ; l'athlete celebre en sortant du sable, et la
 * camera vient le chercher de pres.
 */
export function celebrer(raison = 'record') {
  if (!e) return;
  // Hors du canal de test, comme avant les gestes : seul le record personnel
  // fait lever les bras (j.celebrate) et venir la camera.
  if (!GESTES_SAUT_OUVERTS) { if (raison === 'record') e.celebre = 'record'; return; }
  e.celebre = plusGrande(e.celebre || null, raison);
}

/** Le triple saut est-il l'epreuve en cours ? */
const triple = () => !!e && e.epreuve === 'triple';

/** L'angle que vise l'impulsion en cours : celui du bond qu'elle lance. */
function angleVise() {
  if (!triple()) return ANGLE_VISE;
  return ANGLES_VISES[Math.min(2, e.bond)];
}

/* ------------------------------------------------------------ l'armement */

/**
 * EN 3D OU EN 2D (23/12/2026). Le joueur choisit son rendu, et la 3D peut manquer : pas encore chargee, ou refusee par
 * l'appareil. Le sautoir ne se pose pas au meme endroit dans les deux (poserLaVue) : le concours retient donc le sien
 * (`en3D`, recopie dans l'etat pour l'ecran), le reprend a chaque essai (nouveauSauteur), et repasse en 2D
 * tout de suite si la 3D s'en va au milieu d'un saut. L'image suit (GameCanvas, saut3D.actif).
 */
let en3D = false;
suivreRendu(() => {
  if (!e || !vue || !en3D || RENDU_3D) return;
  const G = SprinterApp.G, j = G.player;
  if (j) vue.rendre(j);
  poserLaVue();
  if (j) { j.montre3D = null; G.runners = [j]; vue.poser(j); }
  if (grosPlan()) e.verdict.t = Math.max(e.verdict.t, DEBUT_2D);
  placerCamera(true);
});

/** Ou le sautoir se pose dans le stade, et ce qui s'ecarte pour lui : la tribune, le decor, les adversaires. */
function poserLaVue() {
  const G = SprinterApp.G, C = SprinterCore.C;
  en3D = e.en3D = RENDU_3D && SCENE_3D;
  // EN 3D, LE SAUTOIR EST DANS LA PELOUSE, a PISTE_Y de la corde, le long de la ligne droite : au-dela du
  // dernier couloir, la tribune du stade 3D ne recule pas et le cachait derriere les panneaux (27/11)
  vue = en3D
    ? creerVue({ rot: 0, pivotLocal: [LIGNE, PISTE_Y], pivotMonde: [LIGNE, PISTE_Y], laneW: C.LANE_W })
    : LE_LONG
    ? creerVue({ rot: 0, pivotLocal: [LIGNE, PISTE_Y], pivotMonde: [LIGNE, C.LANE_W * C.LANE_COUNT + AU_DELA], laneW: C.LANE_W })
    : creerVue({ rot: PROFIL, pivotLocal: [LIGNE, PISTE_Y], pivotMonde: PIVOT_MONDE, laneW: C.LANE_W });
  // LES ADVERSAIRES, debout entre la piste d'elan et la corde, pres de la marque (en 3D seulement :
  // la 2D tourne le sautoir, et ses tribunes les cacheraient)
  e.attente = en3D ? athletesEnAttente(SprinterCore.Runner, e.adversaires, {
    total: G.track.total, laneW: C.LANE_W, x0: e.depart - 1, y: PISTE_Y + 2.2, cap: -Math.PI / 2,
  }) : [];
  e.moi = null;
  G.ecartTribune = LE_LONG && !en3D ? ECART_TRIBUNE : 0;
  // Le decor ne se pose pas sur la piste d'elan ni dans la fosse.
  const debut = Math.min(e.planches[0].x, e.planches[1].x) - ELAN - 8;
  const fond = FOSSE_X + (FOSSE.fond - FOSSE.debut) + 3;
  G.zoneReservee = vue.zone([[debut, PISTE_Y - 4.6], [fond, PISTE_Y - 4.6], [debut, PISTE_Y + 3], [fond, PISTE_Y + 3]]);
}

/**
 * Monter le stade du concours, et ouvrir les portes du moteur.
 *
 * `etape` choisit le stade — les six etapes de Sprinter — et donc le public,
 * la piste et le sable ; au triple saut, elle choisit aussi la planche.
 * `epreuve` : 'longueur' ou 'triple'. `adversaires` : les noms de ceux qui attendent au bord de la piste.
 */
export function armerConcoursSaut(etape, epreuve = 'longueur', adversaires = []) {
  const A = SprinterApp, G = A.G;
  if (e) nettoyer();
  sauvegarde = { race: G.race, raceKey: G.raceKey, surRetour: G.surRetourAccueil };
  G.race = EPREUVE;
  // Chaque etape a son stade (sauts-stades.js) ; le 100 m garde les siens.
  A.buildLevel(stadeDuSaut(etape));
  const lignetriple = FOSSE_X - plancheDe(etape);
  const ligne = epreuve === 'triple' ? lignetriple : LIGNE;
  e = {
    epreuve, etape, ligne, fosseX: FOSSE_X, pisteY: PISTE_Y, depart: ligne - ELAN,
    // les deux planches, chacune a sa place : on ne se sert que d'une
    planches: [{ x: LIGNE, actif: epreuve !== 'triple' }, { x: lignetriple, actif: epreuve === 'triple' }],
    phase: 'repos', t: 0, horlogeT: 0, horloge: TEMPS_ESSAI,
    jambeAppel: 0, vHist: [], appel: null, vol: null, pose: null, reception: null,
    bond: 0, angles: [], poses: [], pieds: [], planche: null,
    angleEnvol: null, angleVise: [19, 24], resultat: null,
    empreinte: null, gerbes: [], mesure: null, drapeau: null, traceMordue: null,
    grains: [], grainsOrigine: null, onde: null, trainee: [], arret: null,
    cam: { coup: 0 },
    lignes: [], vent: 0, posture: null, juge: null, pieces: [],
    theme: A.theme(),  // a l'heure du joueur (heure-du-jour.js)
  };
  prechargerSable(e.theme);

  const C = SprinterCore.C;
  e.adversaires = adversaires;
  poserLaVue();
  // Tout ce que le moteur demande au saut passe par le repere du sautoir : le
  // coureur y revient le temps de la reponse, et retourne au monde apres.
  const local = (fn) => vue.avec(G.player, fn);
  G.sautEnCours = true;
  G.pasSauteur = (j, dt, el) => local(() => {
    pas(j, dt, el);
    if (e?.fantome) { suivreSaut(e.fantome, e, j, dt, C.MODEL_H); if (en3D) poserLeFantome(); }
  });
  // (pendant le saut d'un adversaire, les paves du joueur sont muets : 'rien', le moteur n'en fait pas une foulee)
  G.appuiSaut = (cote) => (e && e.pilote ? 'rien' : local(() => appui(cote)));
  G.relacheSaut = (cote) => (e && e.pilote ? false : local(() => relache(cote)));
  G.viseCamera = () => { const p = local(viseCamera); return vue.monde(p[0], p[1]); };
  G.jaugeSaut = () => local(jauge);
  G.consigneSaut = () => local(consigne);
  G.pavesSaut = pavesDuSaut;
  G.obstacles = {
    saut: true,
    // LE SAUTOIR EN 3D (course-3d/sautoir.ts) : l'etat du saut, et le passage du repere du
    // sautoir au monde du moteur, en (d, demi) comme un coureur (sauts-vue.js, poser)
    saut3D: {
      etat: () => e,
      /** Ce saut se montre-t-il en 3D ? (GameCanvas ; voir en3D) */
      actif: () => en3D,
      // la celebration de l'essai (sauts-gestes.js), connue avant son debut : les clips 3D s'effacent devant elle
      celebration: () => celebrationPrevue(),
      // LE CADRE DE LA 2D, pour la camera 3D (course-3d/camera.ts) : le point vise dans le repere du sautoir
      // (viseLeLong : l'avance qui grandit avec la vitesse, le glissement vers le point de chute) et le zoom
      // pilote par les phases (cadreLeLong, amorti par zoomer, coup de l'appel et de l'impact compris).
      cadre: () => (e && G.player ? local(() => ({ vise: viseLeLong(G.player), x: G.player.d, zoom: G.zoomMode || 1 })) : null),
      fosse: FOSSE,
      // la longueur du ruban d'appel (course-3d/sautoir.ts, rubanDAppel de longueur-rendu.js)
      appelMaxi: APPEL_MAXI,
      monde: (x, y) => { const p = vue.monde(x, y); return [p[0], p[1] - C.LANE_W * 0.5]; },
    },
    preparer(r, G2, C) {
      if (!e || r !== G2.player) { r.posture = null; return; }
      if (e.phase === 'fantome') return;   // sa posture est dans la trace (pasDuFantome)
      // (`dLocal` : la place du coureur sur la piste du sautoir, pour les attitudes 3D — course-3d/attitude-saut.ts)
      r.posture = local(() => {
        e.dLocal = r.d;
        // (en travers : la ou il a touche le sable ; ses ecarts a lui, dans le sable, sont dans l'attitude)
        e.yLocal = C.LANE_W * 0.5 + (e.phase === 'reception' && e.reception ? e.reception.demi0 : r.demi || 0);
        // en 3D, les dernieres foulees amenent un pied sur la planche (accorderFoulee, sauts-attitudes.js), et c'est ce
        // pied-la qui saute : `miroir` si le pouce avait designe l'autre. Ni le jeu ni la mesure ne le lisent.
        if (e.phase === 'attente' || e.phase === 'repos') { e.accord = null; e.miroir = null; r.decalePas = 0; }
        else if (r.squelette3D) {
          if (e.phase === 'elan') r.decalePas = accorderFoulee(e.accord || (e.accord = {}), r.stride, Math.PI / r.strideLength(), e.ligne - (r.d + AVANCE_PIED) - 0.10, null, 11);
          // (l'arret sur image de la planche fige le monde, pas le pouce : le corps continue, au lieu de tout rattraper apres)
          if (e.phase === 'appel') avancerAppel(e.appel);
          if (e.phase === 'appel' && e.miroir == null) e.miroir = jambeAuSol(r.stride + (r.decalePas || 0)) !== e.jambeAppel;
        }
        return postureDe(e, r, C.MODEL_H / r.look.h);
      });
    },
    oublier(r) { r.posture = null; },
    sol(ctx, api) {
      if (e) local(() => {
        const repere = vue.api(api);
        dessinerSol(ctx, repere, e, e.theme);
        if (e.fantome?.lecture) dessinerFantome(ctx, repere, e, A, SprinterCore);
      });
    },
    pieces(api) {
      return e ? local(() => {
        const out = piecesDebout(e, vue.api(api), e.pieces);
        // les adversaires qui s'echauffent, pendant la presentation du stade
        if (e.tour) piecesPresentation(e.tour, vue.api(api), out);
        if (e.phase === 'fantome' && e.rejeu.image) {
          out.push({ sorte: 'fantome', profondeur: vue.api(api).depthOf(G.player.d, PISTE_Y) });
        }
        return out;
      }) : [];
    },
    dessiner(ctx, api, pc) {
      if (!e) return;
      local(() => pc.sorte === 'fantome' ? dessinerFantomeSeul(ctx, vue.api(api), G.player, PISTE_Y, A, SprinterCore)
        : pc.sorte === 'echauffement'
        ? dessinerEchauffement(ctx, vue.api(api), pc, SprinterApp)
        : dessinerPiece(ctx, vue.api(api), e, pc, e.theme, SprinterApp));
    },
  };
  // Tous les chemins de sortie passent par l'accueil — le bouton de l'ecran,
  // la pause, le retour du telephone. C'est la qu'on range, et la seulement.
  G.surRetourAccueil = () => {
    const avant = sauvegarde && sauvegarde.surRetour;
    nettoyer();
    if (avant) avant();
  };
  nouveauSauteur();
  G.state = 'race';
  G.elapsed = 0; G.acc = 0;
  G.depart = null;            // pas de starter : on part quand on veut
  G.recTrace = null;          // rien a rejouer en fantome
  e.phase = 'repos';
  placerCamera(true);
}

/**
 * LA PRESENTATION DU STADE (sauts-presentation.js) : pendant la carte de
 * l'etape, la camera part du bout de la ligne droite, remonte jusqu'au sable,
 * longe la piste d'elan ou les adversaires s'echauffent, et se pose sur la
 * marque du joueur. `duree` est celle de la carte.
 */
export function presenterStade({ noms = [], duree = 10 } = {}) {
  if (!e || !vue) return;
  const L = SprinterApp.LEVELS[e.etape];
  e.tour = creerPresentation({
    noms, duree, depart: e.depart, ligne: e.ligne, fosseX: e.fosseX, pisteY: e.pisteY, pool: L && L.pool,
  });
  // la premiere image est deja le plan large : pas de glissade depuis la marque
  const G = SprinterApp.G;
  const j = G.player;
  const { vise, zoom } = vue.avec(j, () => cameraPresentation(e.tour, viseRepos(j), SENSATIONS.camera.repos.zoom));
  const p = vue.monde(vise[0], vise[1]);
  G.camX = p[0]; G.camY = p[1];
  G.zoomMode = zoom; e.cam.base = zoom; e.cam.coup = 0;
}

/** La carte se ferme (ou on la passe) : les adversaires s'effacent, la camera rejoint la marque. */
export function finirPresentation() {
  if (e && e.tour && e.tour.fin == null) e.tour.fin = 0;
}

/** Le cadre du concours sur la marque, celui ou la presentation arrive. */
function viseRepos(j) { return [j.d + SENSATIONS.camera.repos.devant, PISTE_Y + 1.0]; }

/** La celebration de cet essai, avant meme qu'elle commence (e.celebration n'est fixee qu'a son debut). */
function celebrationPrevue() {
  if (!e) return null;
  if (e.celebration != null) return e.celebration || null;
  return GESTES_SAUT_OUVERTS ? celebrationDe(e.resultat, e.celebre) : null;
}

/** Un athlete neuf sur sa marque : la vitesse, la transition, tout repart. */
function nouveauSauteur() {
  const A = SprinterApp, G = A.G, C = SprinterCore.C;
  if (en3D !== (RENDU_3D && SCENE_3D)) poserLaVue();   // (la 3D est arrivee, ou le joueur l'a choisie, entre deux essais)
  // Le triple-sauteur court moins vite : ses deux premiers bonds doivent
  // retomber sur la piste, avant le sable (triple-jeu.js, VITESSE_TRIPLE).
  const plafond = triple() ? vitesseTriple(e.etape, SAUTS_RECORDS_DU_MONDE) : VITESSE_MAX;
  const j = new SprinterCore.Runner('TOI', 0, {
    isPlayer: true, maxSpeed: plafond, best: EPREUVE.best, total: G.track.total,
  });
  j.lane = 0;
  j.demi = PISTE_Y - C.LANE_W * 0.5;
  j.d = e.depart;
  j.legStart = e.depart;
  j.stride = 0;
  // Debout sur sa marque, pas dans des blocs : le buste est droit.
  j.drivePitch = 0;
  // Aucun coup de pistolet : pas de temps de reaction a noter, ni a payer.
  j.reaction = 0; j.reactBonus = 0;
  // Un sauteur neuf a chaque essai : le guetteur des gestes de Sprinter
  // (poussee-gestes.ts) le reconnait a ce drapeau, et le juge de nouveau —
  // l'image remanente se merite a chaque elan, par une transition parfaite.
  j.sauteur = true;
  rangerLesGestes(j);
  // L'ELAN DU SAUTEUR (SENSATIONS.elan) : plus de poussee par appui, moins de
  // freinage. Le plafond reste VITESSE_ELAN_MAX : le meilleur saut ne change pas.
  j.coefBoost = SENSATIONS.elan.poussee;
  j.coefDrag = SENSATIONS.elan.freinage;
  G.player = j;
  G.runners = [j, ...e.attente];
  G.fantomeSaut = null;
  G.reactShown = true;
  G.transShown = false;
  resetInputRhythm();
  // Un coureur neuf, pose au monde : l'ancien n'a plus rien a garder.
  if (vue) { vue.oublier(); vue.poser(j); }
}

/** Tout ce qu'un essai laisse derriere lui, remis a zero. */
function essaiNeuf() {
  return {
    t: 0, vHist: [], appel: null, vol: null, pose: null, reception: null,
    bond: 0, angles: [], poses: [], pieds: [], planche: null,
    angleEnvol: null, resultat: null, empreinte: null, gerbes: [],
    grains: [], grainsOrigine: null, onde: null, trainee: [], arret: null,
    mesure: null, drapeau: null, traceMordue: null, finAnnoncee: false,
    pilote: null, demande: { t: 0, frappes: 0 }, celebration: null, celebre: false, verdict: null, rejeu: null,
  };
}

/** Les gestes de celebration poses sur le coureur, remis a zero. */
function rangerLesGestes(j) {
  j.fete = 0; j.criHaut = 0; j.criBond = 0; j.gesteT = 0; j.celebrate = 0;
}

/**
 * LE PUBLIC REPOND A LA DEMANDE : un claquement de foule par frappe de
 * l'athlete, de plus en plus fort a mesure que la tribune s'y met. Le son
 * est fabrique une fois par taille de foule (sauts-gestes.js).
 */
const applaudissements = new Map();
function lePublicFrappe(k) {
  const Au = SprinterApp.Audio_;
  if (!Au || !Au.ok || !Au.ctx || !Au.sfx) return;
  const n = tailleDuPublic(e.etape);
  const nom = 'saut_public_' + n;
  if (!Au.buf[nom]) {
    if (!applaudissements.has(n)) applaudissements.set(n, fabriquerApplaudissement(Au.ctx, n));
    Au.buf[nom] = applaudissements.get(n);
  }
  const monte = Math.min(1, (k + 1) / 5);
  Au.sfx(nom, { gain: 0.18 + 0.42 * monte, rate: 0.97 + 0.06 * Math.random() });
}

/**
 * Appeler le joueur sur la piste : c'est a lui. La minute part, le vent de
 * cet essai est tire, les lignes de la television sont tracees.
 * @param {{ vent?: number, lignes?: object[], fantome?: ReturnType<typeof import('./fantome-saut.js').traceSaut> | null }} [options]
 */
export function appelerSauteur({ vent = 0, lignes = [], fantome = null } = {}) {
  if (!e) return;
  const G = SprinterApp.G;
  nouveauSauteur();
  rendreLeTempo();
  Object.assign(e, essaiNeuf(), { phase: 'attente', horloge: TEMPS_ESSAI, vent, lignes, fantome });
  G.state = 'race';
  placerCamera(true);
}

/**
 * LE SAUT DE L'ADVERSAIRE, SEUL SUR LA PISTE (21/12/2026). Son fantome refait
 * son essai enregistre : il court, saute, retombe ; le juge leve son drapeau et
 * sa marque s'affiche. La camera le suit comme elle suit le joueur. L'ecran
 * apprend sa marque ('fantomeMarque') puis la fin ('fantomeFin') et appelle
 * alors le joueur.
 *
 * EN 3D, c'est un athlete en entier qui saute (sauterPilote) : sa marque est celle de l'essai, son elan prend la
 * vitesse de sa trace ; ses gestes sont ceux du saut reussi — la trace, elle, n'a garde que des postures de la 2D.
 * @param {{ trace: number[][], cm: number, lignes?: object[], nom?: string }} saut
 */
export function jouerFantome({ trace, cm, lignes = [], nom = '' }) {
  if (!e) return;
  const G = SprinterApp.G;
  nouveauSauteur();
  if (en3D) {
    const m = cm / 100, envol = trace.find(i => i[1] >= ELAN * 1000 - 1500);
    sauterPilote({ nom, essai: { mordu: !cm, metres: m, marque: cm ? m : null, vent: 0 } }, {
      v: envol && envol[2] > 5000 ? Math.min(VITESSE_MAX, envol[2] / 1000) : undefined, lignes, rival: { cm } });
    return;
  }
  const j = G.player;
  j.look = Object.values(SprinterCore.ZEZE)[2];
  j.opacite = 0;   // le moteur ne le dessine pas : dessinerFantomeSeul s'en charge, d'un seul bloc
  rendreLeTempo();
  Object.assign(e, essaiNeuf(), { phase: 'fantome', vent: 0, lignes, fantome: null,
    rejeu: { ...traceSaut(trace), cm, plan: planDuSaut(trace, ELAN), image: null, temps: 'elan', chocFait: false, marque: null } });
  G.state = 'race';
  placerCamera(true);
}

/**
 * LE FANTOME QUI SAUTE EN MEME TEMPS QUE LE JOUEUR, EN 3D : un athlete de plus, a sa droite sur la piste d'elan, dans la
 * posture de sa trace. Le nom s'ecrit au-dessus de lui en cyan, comme le fantome d'une course (GameCanvas, G.fantomeSaut).
 */
function poserLeFantome() {
  const G = SprinterApp.G, f = e.fantome, im = f.lecture ? imageFantome(f) : null;
  let r = f.corps;
  if (!im) {
    if (r) { G.runners = G.runners.filter(x => x !== r); G.fantomeSaut = f.corps = null; }
    return;
  }
  if (!r) {
    r = f.corps = new SprinterCore.Runner(f.nom || '', 0, { total: G.track.total });
    r.repere = { nom: f.nom || '' };
    r.look = Object.values(SprinterCore.ZEZE)[2];
    r.trace = true;   // (le moteur ne le fait pas courir : engine.ts)
    r.lane = 0; r.sauteur = true;
    G.runners = [...G.runners, r];
    G.fantomeSaut = r;
  }
  r.d = e.depart + im.d;
  r.demi = PISTE_Y + 1.15 - SprinterCore.C.LANE_W * 0.5;
  r.v = im.v; r.stride = im.stride; r.drivePitch = im.drivePitch; r.tete = im.tete; r.roulis = im.roulis;
  // (avant le premier appui, il attend a sa marque comme le joueur, au lieu d'une foulee figee)
  r.posture = e.phase === 'attente' ? postureDe(e, r, SprinterCore.C.MODEL_H / r.look.h) : im.posture;
}

/** Un pas du fantome qui saute seul : la trace, le sable, puis le juge. */
function pasDuFantome(j, dt) {
  const f = e.rejeu, P = f.plan;
  f.t += dt;
  const im = f.image = imageDuRejeu(f);
  j.d = e.depart + im.d;
  j.posture = im.posture;
  j.v = im.v; j.stride = im.stride; j.drivePitch = im.drivePitch; j.tete = im.tete; j.roulis = im.roulis;
  const touche = P.contact != null && f.t >= P.contact;
  const temps = touche ? 'reception' : P.envol != null && P.contact != null && f.t >= P.envol ? 'vol' : 'elan';
  if (temps === 'vol' && f.temps === 'elan') poserLeTempo(VOL_RALENTI);
  f.temps = temps;
  if (touche && !f.chocFait) {
    f.chocFait = true;
    // la marque de l'essai donne la trace dans le sable ; un mordu n'en a pas
    const x = f.cm ? e.ligne + f.cm / 100 : e.depart + P.chute + 0.4;
    if (x > e.fosseX) {
      e.empreinte = { x, y: PISTE_Y, variante: 'avant', age: 0 };
      gerbe(x, PISTE_Y, 1);
      grains('impact', x, PISTE_Y, RAMENE.sable.impact);
      lancerOnde(e, x, PISTE_Y, 1);
    }
    secouer(SENSATIONS.secousse.impactMin);
    e.cam.coup = Math.max(e.cam.coup, SENSATIONS.camera.coupImpact);
    arreterLeMonde(SENSATIONS.arret.impact);
    SprinterApp.Audio_.sfx && (x > e.fosseX ? SprinterApp.Audio_.sfx('sable', { gain: 0.7 }) : SprinterApp.Audio_.sfx('trip'));
  }
  if (touche && f.t > P.contact + 0.3) rendreLeTempo();
  const verdict = touche ? P.contact + (f.cm ? 1.05 : 0.55) : P.contact == null ? Math.max(0, P.fin - 1.7) : Infinity;
  if (f.marque == null && f.t >= verdict) {
    f.marque = f.t;
    e.drapeau = { blanc: f.cm > 0, age: 0 };
    if (f.cm && e.empreinte) e.mesure = { x: e.empreinte.x, y: e.empreinte.y, a: 1 };
    annoncer({ type: 'fantomeMarque', cm: f.cm });
  }
  if (f.marque != null && f.t >= f.marque + 2 && !e.finAnnoncee) { e.finAnnoncee = true; annoncer({ type: 'fantomeFin' }); }
}

/** Le joueur attend son tour : sur sa marque, sans chrono, sans paves. */
export function mettreAuRepos() {
  if (!e) return;
  nouveauSauteur();
  rendreLeTempo();
  Object.assign(e, essaiNeuf(), { phase: 'repos', fantome: null });
  placerCamera(true);
}

/** Tout rendre au moteur. Sans effet si rien n'est arme. */
function nettoyer() {
  const G = SprinterApp.G;
  rendreLeTempo();
  if (!sauvegarde && !e) return;
  G.sautEnCours = false;
  G.pasSauteur = null;
  G.appuiSaut = null;
  G.relacheSaut = null;
  G.viseCamera = null;
  G.jaugeSaut = null;
  G.consigneSaut = null;
  G.pavesSaut = null;
  G.zoneReservee = null;
  G.fantomeSaut = null;
  G.ecartTribune = 0;
  if (G.obstacles && G.obstacles.saut) G.obstacles = null;
  G.zoomMode = 1;
  if (G.player) {
    const j = G.player;
    rangerLesGestes(j);
    j.posture = null; j.celebrate = 0; j.fallAnim = 0; j.tete = 0; j.cap = 0; j.demi = 0; j.roulis = 0;
  }
  if (vue) vue.oublier();
  vue = null;
  if (sauvegarde) {
    G.race = sauvegarde.race;
    G.raceKey = sauvegarde.raceKey;
    G.surRetourAccueil = sauvegarde.surRetour;
  }
  sauvegarde = null;
  e = null;
  annoncer({ type: 'range' });
}

/** Quitter le concours : on range, et l'on rend l'accueil. */
export function rangerConcoursSaut() {
  if (!e && !sauvegarde) return;
  // goHome passe par G.surRetourAccueil, qui range.
  SprinterApp.goHome();
  nettoyer();
}

/* ------------------------------------------------ le saut d'un adversaire */

/**
 * UN ADVERSAIRE SAUTE, A L'ECRAN (27/11, « fais aussi sauter les adversaires »).
 *
 * Son essai est deja tire (longueur-jeu.js, essaiAdversaire) : on le rejoue
 * avec la mecanique du joueur — la course, l'appel, le vol, les poses du
 * triple, le ramene —, pilotee ici (piloter), et il retombe a SA marque
 * (decoller, contact). Un essai mordu prend son appel par-dessus la ligne.
 * Il porte sa tenue et son dossard ; le joueur prend sa place au bord de la
 * piste. Les evenements portent `adversaire` : l'ecran ne les compte pas.
 *
 * `fait` : { nom, essai } (avancerJusquAuJoueur). Rend faux si rien n'est arme.
 */
export function faireSauterAdversaire(fait) {
  if (!e) return false;
  nouveauSauteur();
  sauterPilote(fait);
  return true;
}

/** Le saut pilote de `fait.nom`. `v` : sa vitesse d'elan si on la connait ; `rival` : un saut enregistre (jouerFantome). */
function sauterPilote(fait, { v: vitesse = undefined, lignes = [], rival = null } = {}) {
  const G = SprinterApp.G;
  rendreLeTempo();
  G.runners = prendreSaPlace({
    Runner: SprinterCore.Runner, PLAYER_LOOK: SprinterCore.PLAYER_LOOK, attente: e.attente, moi: e.moi || (e.moi = {}),
    j: G.player, nom: fait.nom, total: G.track.total, laneW: SprinterCore.C.LANE_W,
  });
  const essai = fait.essai;
  const m = essai.metres || 0;
  // sa vitesse d'elan : celle qui va avec sa marque (8 m vers 10,2 m/s ; 17 m au triple vers 10,3)
  const v = vitesse || (triple() ? Math.min(11, Math.max(7.5, 3.5 + 0.4 * (m || 15)))
    : Math.min(11.4, Math.max(7.5, 3.2 + 0.88 * (m || 7.5))));
  Object.assign(e, essaiNeuf(), {
    phase: 'attente', horloge: TEMPS_ESSAI, vent: essai.vent || 0, lignes, fantome: null,
    pilote: {
      essai, v, rival,
      // ou se pose son pied d'appel : un peu derriere la ligne, ou par-dessus si l'essai est mordu
      ecart: essai.mordu ? -0.04 - 0.06 * Math.random() : 0.03 + 0.12 * Math.random(),
      // ce qu'il tient sur chaque impulsion : l'angle vise, a un degre pres
      bruits: [0, 1, 2].map(() => (Math.random() - 0.5) * 2 / ANGLE_PAR_S),
    },
  });
  G.state = 'race';
  placerCamera(true);
}

/** Il court : il part arrete, a vingt-deux metres de la planche, et prend sa vitesse. */
function courirPilote(j, dt) {
  const P = e.pilote;
  j.v = P.v * (1 - Math.exp(-e.t / 1.1));
  j.d += j.v * dt;
  j.stride += j.v * dt * (Math.PI / j.strideLength());
}

/** Les gestes de l'adversaire, aux instants justes : ce que ferait un bon joueur. */
function piloter(j) {
  const P = e.pilote;
  switch (e.phase) {
    case 'attente':
      j.d = Math.max(e.depart, e.ligne - 22);
      e.phase = 'elan'; e.t = 0;
      return;
    case 'elan':
      if (j.d + AVANCE_PIED >= e.ligne - P.ecart) appui('left');
      return;
    case 'appel':
      if (tenu() >= (angleVise() - ANGLE_MIN) / ANGLE_PAR_S + P.bruits[Math.min(2, e.bond)]) decoller();
      return;
    case 'vol': {
      const v = e.vol;
      if (v.pose) {
        // le pied qui touche : le bon, un rien avant le contact
        if (v.tPose == null && v.duree - v.t <= POSE.avance * 0.5) {
          v.tPose = v.t; v.tPoseReel = performance.now(); v.cotePose = v.coteAttendu;
          v.relachePose = null;
        }
        return;
      }
      // le ciseau, deux foulees en l'air, puis les deux jambes devant
      if (v.tRamene == null && v.t >= (v.ciseaux + 1) * 0.2 && v.ciseaux < CISEAU_APPUIS) {
        v.ciseaux++; v.phaseVise += Math.PI; v.dernierCote = v.dernierCote === 'left' ? 'right' : 'left';
      }
      if (v.tRamene == null && v.duree - v.t <= RAMENE_VISE) v.tRamene = v.t;
      return;
    }
    default:
  }
}

/* ---------------------------------------------------------- les gestes */

/**
 * Un appui sur un pave. Rend ce qu'il a ete — 'appel', 'pose', 'ciseau',
 * 'ramene' —, ou 'rien' s'il n'a rien fait, ou null pour une foulee
 * ordinaire, que le moteur traite alors comme au 100 m.
 */
function appui(cote) {
  if (!e) return null;
  if (grosPlan()) { passerLeGrosPlan(); return 'rien'; }
  const G = SprinterApp.G, j = G.player;
  switch (e.phase) {
    case 'attente':
      // Le premier appui lance l'elan. C'est une foulee : le moteur la prend.
      e.phase = 'elan'; e.t = 0;
      annoncer({ type: 'elan' });
      return null;
    case 'elan': {
      const orteil = j.d + AVANCE_PIED;
      const ecart = e.ligne - orteil;
      if (ecart > APPEL_MAXI) return null;
      // L'APPEL. Le pied se pose ICI, a l'instant de l'appui : c'est lui
      // que le juge regarde, et c'est lui que la mesure retranche.
      const vElan = vitesseDElan();
      e.planche = { orteil, ecart, vElan, cote };
      e.appel = {
        cote, orteil, d0: j.d, t0: performance.now(), u: 0, charge: 0,
        angle: ANGLE_MIN, vEntree: vElan,
      };
      e.jambeAppel = cote === 'left' ? 0 : 1;
      e.bond = 0;
      e.phase = 'appel'; e.t = 0;
      if (ecart < 0) e.traceMordue = orteil;
      poserLeTempo(RALENTI);
      // LE PIED QUI CLAQUE SUR LA PLANCHE : un arret bref, une secousse, un
      // coup de zoom, et la poussiere de la piste.
      arreterLeMonde(SENSATIONS.arret.appel);
      secouer(SENSATIONS.secousse.appel);
      e.cam.coup = Math.max(e.cam.coup, SENSATIONS.camera.coupAppel);
      grains('appel', orteil, PISTE_Y + (cote === 'left' ? -0.08 : 0.08), 1, false);
      annoncer({ type: 'appel', ecart, vElan });
      return 'appel';
    }
    case 'appel':
      // L'autre pouce pendant l'impulsion ne fait rien : on tient, on relache.
      return 'rien';
    case 'vol': {
      const v = e.vol;
      // LES DEUX PREMIERS BONDS DU TRIPLE SAUT : un appui dans les derniers
      // centiemes du vol est la pose. Plus tot, le pied n'est pas la — rien.
      // Le ramene ne s'y ouvre jamais : ces bonds-la finissent sur un pied.
      if (!rameneOuvert(v)) {
        if (v.tPose == null && v.duree - v.t <= POSE.bonAvance) {
          v.tPose = v.t;
          v.tPoseReel = performance.now();
          v.cotePose = cote;
          return 'pose';
        }
        return 'rien';
      }
      const autre = cote === 'left' ? 'right' : 'left';
      // Quand chaque pouce s'est abaisse en l'air : l'ecart entre les deux
      // dit si le ramene est sur deux pieds ou decale (sauts-ramene.js).
      const appuis = v.appuis || (v.appuis = { left: null, right: null });
      const tAutre = appuis[autre];
      appuis[cote] = v.t;
      // LES DEUX POUCES : les deux jambes devant. On le reconnait a ce que
      // l'autre pave est encore tenu quand celui-ci s'abaisse. Ensemble, les
      // deux pieds arrivent ensemble ; DECALES — le second un peu apres le
      // premier —, le pied du premier part plus loin devant : le ramene a la
      // francaise. Un premier pouce tenu d'avant le vol fait deux pieds.
      if (v.tRamene == null && G.touches && G.touches[autre]) {
        v.tRamene = v.t;
        v.decalage = tAutre == null ? null : v.t - tAutre;
        v.coteDevant = estDecale(v.decalage) ? autre : null;
        annoncer({ type: 'ramene', avance: v.duree - v.t, decale: v.coteDevant != null });
        return 'ramene';
      }
      // Sinon, un pas en l'air : le ciseau.
      if (v.tRamene == null && cote !== v.dernierCote) {
        v.ciseaux++;
        v.phaseVise += Math.PI;
        v.dernierCote = cote;
        return 'ciseau';
      }
      return 'rien';
    }
    case 'pose':
      // Le pied est deja au sol, et l'appui arrive en retard : il compte, et
      // son retard se paie (triple-jeu.js, jugerPose).
      poser(cote, e.pose.t, performance.now());
      return 'pose';
    default:
      return 'rien';
  }
}

/**
 * Le pouce se leve. Au sol, c'est le decollage.
 *
 * Au triple saut, il peut se lever AVANT que le pied touche : un joueur qui
 * tape sa pose un rien en avance a deja fini son geste quand le pied arrive.
 * On retient alors l'instant, et l'impulsion partira au contact avec l'angle
 * qu'il a tenu — sans quoi il resterait plante sur la piste jusqu'a
 * quarante degres, pour un geste parfaitement donne.
 */
function relache(cote) {
  if (!e) return false;
  if (e.phase === 'vol' && e.vol.pose && e.vol.tPose != null && cote === e.vol.cotePose
      && e.vol.relachePose == null) {
    e.vol.relachePose = performance.now();
    return true;
  }
  if (e.phase !== 'appel' || cote !== e.appel.cote) return false;
  decoller();
  return true;
}

/** La vitesse d'elan : la moyenne des trois derniers dixiemes avant l'appel. */
function vitesseDElan() {
  const h = e.vHist;
  if (!h.length) return SprinterApp.G.player.v;
  const fin = h[h.length - 1][0];
  let s = 0, n = 0;
  for (const [t, v] of h) if (t >= fin - 0.3) { s += v; n++; }
  return n ? s / n : h[h.length - 1][1];
}

/** Le pied quitte le sol a l'angle tenu (`h` secondes, horloge du joueur). */
function decoller(h = tenu()) {
  const G = SprinterApp.G, j = G.player;
  const a = e.appel;
  a.angle = angleDe(h);
  e.angleEnvol = a.angle;
  e.angles[e.bond] = a.angle;
  if (triple() && e.bond < 2) {
    // UN DES DEUX PREMIERS BONDS : il finit sur un pied, pas dans le sable.
    const B = bondDe(e.bond, a.vEntree, a.angle);
    const p = BONDS_JEU[e.bond];
    const pose = a.orteil + p.envol + B.vol;          // le centre de masse a la pose
    e.vol = {
      bond: e.bond, pose: true, t: 0, duree: B.duree, x0: j.d, vx: (pose - j.d) / B.duree, B,
      hauteur: (t) => hauteurBond(B, t),
      orteilSuivant: pose + p.pose,
      // Le cloche-pied et la foulee se posent sur la piste. Un bond qui
      // retomberait dans le sable ne se reprend pas : l'essai est nul.
      sable: pose + p.pose >= e.fosseX - 0.05,
      // le pied qui doit toucher : le meme au cloche-pied, l'autre a la foulee
      coteAttendu: BONDS[e.bond].pied === 'meme' ? a.cote : (a.cote === 'left' ? 'right' : 'left'),
      tPose: null, cotePose: null, relachePose: null, ciseaux: 0, phase: 0, phaseVise: 0, dernierCote: a.cote, tRamene: null,
    };
  } else {
    const V = volDe(a.vEntree, a.angle);
    let contact = a.orteil + DISTANCE_ENVOL + V.longueur;
    // L'ADVERSAIRE RETOMBE A SA MARQUE, celle que le concours a tiree : les talons a la marque, moins ce
    // que le ramene ajoute (contact(), la trace)
    const P = e.pilote;
    if (P && !P.essai.mordu) contact = e.ligne + P.essai.metres - jugerRamene(RAMENE_VISE, true).gain;
    e.vol = {
      bond: e.bond, pose: false, t: 0, duree: V.duree, x0: j.d, vx: (contact - j.d) / V.duree, V,
      hauteur: (t) => hauteurA(V, t),
      ciseaux: 0, phase: 0, phaseVise: 0, dernierCote: a.cote, tRamene: null,
    };
  }
  e.phase = 'vol'; e.t = 0;
  poserLeTempo(VOL_RALENTI);
  // LA POUSSEE PARFAITE : le pied dans les vingt derniers centimetres de la planche, et un angle vert ou jaune (les
  // memes seuils que le ruban et l'eventail). L'ecran la signe MONSTER KICK, la 3D l'allume (course-3d/effets.ts).
  const [bas, haut] = e.angleVise || [19, 24];
  const parfaite = e.bond === 0 && !!e.planche && e.planche.ecart >= 0 && e.planche.ecart <= 0.2 && a.angle >= bas - 5 && a.angle <= haut + 5;
  e.poussee = parfaite;
  annoncer({ type: 'envol', angle: a.angle, vElan: a.vEntree, bond: e.bond, parfaite });
}

/**
 * Une pose du triple saut : le pied touche, la pose est jugee, et un nouvel
 * appel commence — on tient pour l'angle du bond suivant.
 *
 * `retard` est en secondes de jeu apres le contact, `t0` l'instant de
 * l'appui sur l'horloge du joueur : le maintien se compte depuis lui.
 */
function poser(cote, retard, t0) {
  const j = SprinterApp.G.player;
  const v = e.vol;
  const p = jugerPose(retard);
  const bon = cote === v.coteAttendu;
  e.poses[v.bond] = retard;
  e.pieds[v.bond] = bon;
  const vEntree = v.B.vApres * (p.garde || 0.9);
  e.appel = {
    cote, orteil: v.orteilSuivant, d0: j.d, t0, u: 0, charge: 0,
    angle: ANGLE_MIN, vEntree,
  };
  e.jambeAppel = cote === 'left' ? 0 : 1;
  e.bond = v.bond + 1;
  e.pose = null;
  e.phase = 'appel'; e.t = 0;
  poserLeTempo(RALENTI);
  annoncer({ type: 'pose', note: p.note, bonPied: bon, bond: v.bond });
  // Le pouce etait deja leve au contact : on decolle tout de suite.
  if (v.relachePose != null) decoller(Math.max(0, (v.relachePose - t0) / 1000));
}

/** Depuis combien de temps le pouce tient, sur l'horloge du joueur. */
function tenu() {
  return e && e.appel ? (performance.now() - e.appel.t0) / 1000 : 0;
}

/** Ou en est l'impulsion, a l'horloge du pouce : l'angle, le passage au-dessus du pied, l'ecrasement. Rend le temps tenu. */
function avancerAppel(a) {
  const h = tenu();
  a.angle = angleDe(h);
  // Le bassin passe au-dessus du pied le temps d'atteindre le bon angle ;
  // tenu plus longtemps, il s'ecrase.
  const bon = (angleVise() - ANGLE_MIN) / ANGLE_PAR_S;
  a.u = Math.min(1, h / bon);
  a.charge = Math.max(0, Math.min(1, (h - bon) / 0.4));
  return h;
}

/* ------------------------------------------------------------- le pas */

/** Le pas de simulation du joueur, a la place de stepPlayer. */
function pas(j, dt, elapsed) {
  if (!e) { j.stepPlayer(dt, elapsed); return; }
  // LE GROS PLAN SUR LA PLANCHE arrete tout le reste : on revient au sauteur la ou on l'avait laisse
  if (grosPlan()) { avancerLeGrosPlan(dt); return; }
  e.t += dt;
  e.horlogeT += dt;
  if (e.tour) {
    avancerPresentation(e.tour, dt);
    if (presentationFinie(e.tour)) e.tour = null;
  }
  if (e.empreinte) e.empreinte.age += dt;
  if (e.gerbes && e.gerbes.length) {
    for (const g of e.gerbes) g.t += dt;
    e.gerbes = e.gerbes.filter(g => g.t <= 0.7);
  }
  avancerGrains(e, dt);
  avancerOnde(e, dt);
  avancerTrainee(e, dt);
  e.cam.coup *= Math.exp(-SENSATIONS.camera.retombeeCoup * dt);
  // la fin d'un arret sur image, sur l'horloge du joueur
  if (e.arret && performance.now() >= e.arret.fin) { const t = e.arret.apres; e.arret = null; tempoBrut(t); }
  if (e.drapeau) e.drapeau.age += dt;
  if (j.fallAnim > 0) j.fallAnim = Math.max(0, j.fallAnim - dt / SprinterCore.C.FALL_TIME);
  zoomer(dt);
  if (e.pilote) piloter(j);

  switch (e.phase) {
    case 'repos':
      j.v = 0; j.drivePitch = 0;
      return;
    case 'fantome':
      pasDuFantome(j, dt);
      return;
    case 'attente':
      j.v = 0; j.drivePitch = 0;
      // LA DEMANDE DU CLAP (sauts-gestes.js) : la posture d'attente leve les
      // bras sur ce temps-la ; le public frappe avec lui.
      if (GESTES_SAUT_OUVERTS) e.demande.t += dt;
      while (GESTES_SAUT_OUVERTS && e.demande.frappes < FRAPPES.length && e.demande.t >= FRAPPES[e.demande.frappes]) {
        lePublicFrappe(e.demande.frappes);
        e.demande.frappes++;
      }
      e.horloge -= dt;
      if (e.horloge <= 0) {
        // Une minute sans s'elancer : l'essai est perdu.
        nul('temps');
        e.phase = 'temps'; e.t = 0;
        e.drapeau = { blanc: false, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      return;
    case 'elan': {
      if (e.pilote) courirPilote(j, dt);
      else j.stepPlayer(dt, elapsed);
      // Un sauteur ne sort pas de blocs : il part debout, le buste a peine
      // penche. L'inclinaison du moteur est celle d'un sprinteur.
      j.drivePitch *= 0.4;
      e.vHist.push([elapsed, j.v]);
      if (e.vHist.length > 200) e.vHist.splice(0, e.vHist.length - 200);
      // COURU A TRAVERS LA PLANCHE : le pied a franchi la ligne sans appel.
      // C'est un essai, et il est nul.
      if (j.d + AVANCE_PIED > e.ligne + 0.25) {
        e.phase = 'traverse'; e.t = 0;
        e.traceMordue = e.ligne + 0.06;
        nul('traverse');
      }
      return;
    }
    case 'appel': {
      const a = e.appel;
      const h = avancerAppel(a);
      const vise = a.orteil + (triple() && e.bond < 2 ? BONDS_JEU[e.bond].envol : DISTANCE_ENVOL);
      j.d = a.d0 + (vise - a.d0) * lisse(a.u);
      j.v = a.vEntree * (1 - 0.5 * a.u);
      if (h >= TENUE_MAXI) decoller();
      return;
    }
    case 'vol': {
      const v = e.vol;
      v.t = Math.min(v.duree, v.t + dt);
      j.d = v.x0 + v.vx * v.t;
      j.v = v.vx;
      // LE CYCLE DU CISEAU SUIT LES APPUIS PAR UN RESSORT : il accelere puis
      // ralentit, comme une jambe. Rattrape en un saut exponentiel, chaque
      // demi-tour partait d'un coup et freinait net — un battement d'aile.
      const w = 18, ecart = v.phase - v.phaseVise;
      v.phaseV = (v.phaseV || 0) + (-w * w * ecart - 2 * w * (v.phaseV || 0)) * dt;
      v.phase += v.phaseV * dt;
      // Le temps du ramene en cours — tuck_prepare puis leg_extension —, au
      // dernier bond seulement : l'ecran et le rendu le lisent ici.
      const sp = rameneOuvert(v) ? sousPhaseVol(v.t, v.duree, v.tRamene) : null;
      v.sousPhase = sp ? sp.nom : null;
      pousserTrainee(e, j.d, PISTE_Y, v.hauteur(v.t));
      if (v.t >= v.duree) {
        if (v.pose && v.sable) dansLeSable();
        else if (!v.pose) contact();
        else if (v.tPose != null) poser(v.cotePose, v.tPose - v.duree, v.tPoseReel);
        else {
          // Le pied touche et personne n'a appuye : on attend l'appui, un
          // temps. Le corps passe au-dessus du pied, lentement.
          e.pose = { t: 0, orteil: v.orteilSuivant, x0: j.d };
          e.jambeAppel = v.coteAttendu === 'left' ? 0 : 1;
          e.phase = 'pose'; e.t = 0;
          poserLeTempo(RALENTI);
        }
      }
      return;
    }
    case 'pose': {
      const p = e.pose, v = e.vol;
      p.t += dt;
      j.d = p.x0 + v.vx * 0.35 * p.t;
      j.v = v.vx * 0.5;
      if (p.t > POSE.casse) casser();
      return;
    }
    case 'casse': {
      // Le bond casse : il trebuche, court encore trois pas, s'arrete.
      j.v *= Math.exp(-2.6 * dt);
      if (j.v < 0.25) j.v = 0;
      j.d += j.v * dt;
      j.stride += j.v * dt * (Math.PI / j.strideLength());
      if (e.t >= 0.9 && !e.drapeau) {
        e.drapeau = { blanc: false, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      if (e.t >= 2.6 && !e.finAnnoncee) { e.finAnnoncee = true; annoncer({ type: 'fin', resultat: e.resultat }); }
      return;
    }
    case 'reception': {
      const c = e.reception;
      const Rc = RAMENE.reception, S = RAMENE.sequence;
      c.t += dt;
      // heel_impact_absorb, puis forward_exit (sauts-ramene.js)
      c.sousPhase = sousPhaseReception(c.t);
      // LA CELEBRATION (sauts-gestes.js), une fois debout : le poing serre
      // s'il prend la tete, les poings au ciel et des bonds pour un record
      // personnel, plus haut et plus longtemps pour le record du monde.
      if (!GESTES_SAUT_OUVERTS) {
        // l'ancien geste : les bras montent quand il se releve
        if (e.celebre) j.celebrate = lisse((c.t - 1.5) / 0.45);
      } else if (c.t >= CELEBRATION.debut) {
        if (e.celebration == null) e.celebration = celebrationDe(e.resultat, e.celebre) || false;
        if (e.celebration) Object.assign(j, gestesCelebration(e.celebration, c.t - CELEBRATION.debut));
      }
      if (c.t > 0.3) rendreLeTempo();
      if (c.t < S.sortie) {
        // LES FESSES AU NIVEAU DES PIEDS. A une bonne reception, le bassin ne
        // glisse pas de quarante centimetres puis s'arrete a mi-chemin : les
        // genoux plient en amortisseur et il vient se poser au niveau de
        // l'impact des talons, pas derriere (RAMENE.reception). Voir postureDe
        // (longueur-rendu.js).
        const reussi = c.variante === 'avant' || c.variante === 'decale';
        const glisse = reussi
          ? Math.max(Rc.glisse[c.variante], c.talonX - c.x - Rc.bassinDerriereTalons)
          : Rc.glisse[c.variante];
        j.d = c.x + glisse * lisse(c.t / S.absorbe) + (reussi ? avanceDuPivot(c.t) : 0);
        j.v = 0;
      } else {
        // Il sort de la fosse en marchant, droit devant — revenir en arriere
        // dans le sable serait, au reglement, un essai nul. Pour un record,
        // il s'arrete le temps de bondir.
        const B = CELEBRATION[e.celebration];
        j.v = (e.celebration === 'record' || e.celebration === 'monde') && c.t < CELEBRATION.debut + B.duree - 0.3 ? 0 : 1.25;
        j.d += j.v * dt;
        j.stride += j.v * dt * (Math.PI / j.strideLength());
      }
      // LA SORTIE CONTROLEE DU DECALE : l'elan passe devant et un peu du cote
      // du pied de devant — jamais en arriere.
      if (c.variante === 'decale' && c.coteDevant) {
        j.demi = c.demi0 + signeDe(c.coteDevant) * Rc.sortieCote * lisse((c.t - S.absorbe) / 0.6);
      }
      // LE SECOND TALON DU DECALE, un rien apres le premier : celui qu'on mesure.
      if (c.secondTalon && !c.secondTalon.fait && c.t >= RAMENE.sable.retard) {
        c.secondTalon.fait = true;
        grains('impact', c.secondTalon.x, c.secondTalon.y, c.secondTalon.force);
      }
      // LA MAIN DANS LE SABLE (decale rate, de cote) : un petit nuage, et la
      // marque qu'on mesurera.
      if (c.main && !c.main.fait && c.t >= RAMENE.posture.desequilibre.appui) {
        c.main.fait = true;
        grains('main', c.main.x, c.main.y, RAMENE.sable.main);
        secouer(SENSATIONS.secousse.fesses);
      }
      // PUIS LES JAMBES CHASSENT LE SABLE DEVANT ELLES — c'est ce qui fait
      // passer le corps par-dessus les pieds au lieu de le laisser retomber
      // en arriere : une seconde gerbe, partie de devant les talons.
      // (en 3D, chaque reception a ses instants a elle — sauts-receptions.js, sableDe : le sable suit ce corps-la)
      if (c.sable3D && e.empreinte) for (const q of c.sable3D) {
        if (q.fait || c.t < q.t) continue;
        q.fait = true;
        const y = e.empreinte.y + q.dy;
        if (q.sorte === 'chasse') gerbe(q.x, y, 0.95 * q.force);
        grains(q.sorte === 'pas' ? 'appel' : q.sorte, q.x, y, q.force * (q.sorte === 'pas' ? 2 : 1));
        if (q.sorte === 'fesses') secouer(SENSATIONS.secousse.fesses);
        if (q.sorte !== 'chasse') (e.empreinte.suite || (e.empreinte.suite = [])).push({ sorte: q.sorte, x: q.x, y, cap: q.cap, ne: e.empreinte.age });
      }
      if (!c.sable3D && !c.chasse && c.t >= 0.42 && e.empreinte) {
        c.chasse = true;
        gerbe(c.talonX + 0.25, e.empreinte.y, 0.85);
        grains('chasse', c.talonX + 0.25, e.empreinte.y, 1);
      }
      // LES FESSES SE POSENT : un petit nuage, et le sol qui repond.
      if (!c.sable3D && !c.fesses && c.t >= 0.34 && e.empreinte) {
        c.fesses = true;
        grains('fesses', j.d, e.empreinte.y, 1);
        secouer(SENSATIONS.secousse.fesses);
      }
      if (!c.mordu && c.t >= 1.05 && !e.mesure) mesurer();
      if (c.mordu && c.t >= 0.55 && !e.drapeau) {
        e.drapeau = { blanc: false, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      if (e.mesure) e.mesure.a = 1 - lisse((c.t - 2.6) / 0.4);
      if (grosPlanDu(c)) { ouvrirLeGrosPlan(); return; }
      // (un essai mordu finit sur son gros plan : rien ne le ramene a l'athlete)
      if ((c.t >= finReception() || (c.mordu && e.verdict)) && !c.fini) { c.fini = true; annoncer({ type: 'fin', resultat: e.resultat }); }
      return;
    }
    case 'traverse': {
      // Il freine, entre dans le sable, s'arrete.
      const dansLeSable = j.d > e.fosseX;
      j.v *= Math.exp(-(dansLeSable ? 3.2 : 1.6) * dt);
      if (j.v < 0.25) j.v = 0;
      j.d += j.v * dt;
      j.stride += j.v * dt * (Math.PI / j.strideLength());
      if (dansLeSable && !e.empreinte) {
        e.empreinte = { x: e.fosseX + 0.05, y: PISTE_Y, variante: 'course', age: 0 };
      }
      if (e.t >= 0.9 && !e.drapeau) {
        e.drapeau = { blanc: false, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      if (e.t >= 2.8 && !e.finAnnoncee) { e.finAnnoncee = true; annoncer({ type: 'fin', resultat: e.resultat }); }
      return;
    }
    case 'temps':
      j.v = 0;
      if (e.t >= 1.8 && !e.finAnnoncee) { e.finAnnoncee = true; annoncer({ type: 'fin', resultat: e.resultat }); }
      return;
    default:
      j.v = 0;
  }
}

/** Un essai nul sans marque, pour la raison donnee. */
function nul(raison) {
  e.resultat = {
    mordu: true, raison, metres: 0, marque: null, vent: e.vent,
    bonds: [], angles: e.angles.slice(), ecart: e.planche ? e.planche.ecart : null,
  };
}

/**
 * LE BOND CASSE : le pied a touche, et l'appui n'est jamais venu. L'athlete
 * ne repart pas — il trebuche et court jusqu'a s'arreter. Pas de marque.
 */
function casser() {
  const j = SprinterApp.G.player;
  const v = e.vol;
  e.poses[v.bond] = null;
  nul('rompu');
  e.pose = null;
  e.phase = 'casse'; e.t = 0;
  j.v = v.vx * 0.6;
  j.fallAnim = 1;
  rendreLeTempo();
  annoncer({ type: 'pose', note: 'rompu', bonPied: true, bond: v.bond });
}

/**
 * UN BOND DANS LE SABLE. Le cloche-pied ou la foulee devaient se poser sur la
 * piste ; ils retombent dans la fosse, ou l'on ne rebondit pas. L'athlete s'y
 * enfonce et s'arrete. Nul.
 */
function dansLeSable() {
  const j = SprinterApp.G.player;
  const v = e.vol;
  e.poses[v.bond] = null;
  nul('sable');
  e.empreinte = { x: v.orteilSuivant - 0.25, y: PISTE_Y, variante: 'course', age: 0 };
  gerbe(v.orteilSuivant, PISTE_Y, 0.8);
  grains('impact', v.orteilSuivant, PISTE_Y, 0.8);
  secouer(SENSATIONS.secousse.impactMin);
  e.phase = 'casse'; e.t = 0;
  j.v = v.vx * 0.5;
  j.fallAnim = 1;
  rendreLeTempo();
  annoncer({ type: 'pose', note: 'sable', bonPied: true, bond: v.bond });
}

/** Les talons touchent le sable : le saut est fait, il reste a le mesurer. */
function contact() {
  const j = SprinterApp.G.player;
  const a = e.appel, v = e.vol, pl = e.planche;
  const avance = v.tRamene == null ? null : v.duree - v.tRamene;
  const ciseau = v.ciseaux >= CISEAU_APPUIS;
  const decalage = v.tRamene == null ? null : (v.decalage ?? null);
  let r;
  if (triple()) {
    r = sauterTriple({
      vElan: pl.vElan, ecart: pl.ecart, angles: e.angles, poses: e.poses, pieds: e.pieds,
      avance, ciseau, vent: e.vent, decalage, plafond: plafondDuSaut(),
    });
  } else {
    r = sauter({ vElan: pl.vElan, ecart: pl.ecart, angle: a.angle, avance, ciseau, vent: e.vent, decalage, plafond: plafondDuSaut() });
    r.raison = r.mordu ? 'planche' : null;
    r.bonds = [];
  }
  // L'ADVERSAIRE : le verdict est celui du concours, pas celui de ce saut rejoue
  const P = e.pilote;
  if (P) Object.assign(r, {
    mordu: !!P.essai.mordu, raison: P.essai.mordu ? 'planche' : null, metres: P.essai.metres || 0,
    marque: P.essai.mordu ? null : P.essai.marque, vent: P.essai.vent,
    depuisPointe: P.essai.mordu ? r.depuisPointe : e.ligne + P.essai.metres - pl.orteil,
  });
  // LA TRACE que le juge mesure : depuis la pointe du pied d'appel sur la
  // planche, tout ce que le saut a valu. Mordu ou non, le sable la garde.
  const trace = pl.orteil + r.depuisPointe;
  const dansLeSable = trace >= e.fosseX + 0.02;
  // Retombe avant le sable : au reglement, un essai qui touche le sol hors
  // de la fosse est nul — et sur le tartan, il n'y a rien a mesurer.
  if (!dansLeSable && !r.mordu) {
    r.mordu = true; r.raison = 'hors'; r.metres = 0; r.marque = null;
  }
  e.resultat = r;
  if (!P) journaliserJoueur(r);
  // LA RECEPTION ET SES MARQUES (sauts-ramene.js) : l'empreinte, et les talons
  // — celui de derriere en decale — devant la trace que le juge mesure, qui
  // est la plus proche de la planche : les talons, les fesses ou une main.
  const variante = empreinteDe(r);
  // (en 3D, la marque est sous le corps qui l'a faite)
  const y = en3D ? SprinterCore.C.LANE_W * 0.5 + (j.demi || 0) : PISTE_Y + (Math.sin(trace * 7.3) * 0.08);
  const talonX = trace + (r.talons || 0);
  const decale = r.variante === 'decale';
  // le pied de devant du decale, et le cote ou part une chute de cote (celui
  // du pied de derriere)
  const coteDevant = decale ? (v.coteDevant || 'left') : null;
  const sDevant = coteDevant ? signeDe(coteDevant) : 0;
  const devantX = talonX + (r.avancePied || 0);
  // LE CHOC : proportionne a la vitesse horizontale qui arrive dans le sable.
  const choc = Math.max(0.6, Math.min(1.25, v.vx / 9));
  const force = choc * RAMENE.sable.impact;
  let secondTalon = null, main = null;
  if (dansLeSable) {
    e.empreinte = { x: trace, y, variante, age: 0 };
    if (variante === 'decale') {
      // le talon de devant, que l'image des deux pieds n'a pas
      e.empreinte.talonDevant = { x: devantX, y: y + sDevant * 0.09 };
    } else if (variante === 'main') {
      // l'image se pose sur les talons ; la main, derriere eux, est la trace
      e.empreinte.xImage = talonX;
      main = { x: trace, y: y - sDevant * 0.30, fait: false };
      e.empreinte.main = { x: main.x, y: main.y };
    }
    // LES TALONS D'ABORD : le sable gicle devant eux et sur les cotes, en
    // eventail. En decale, le pied de devant touche le premier, l'autre suit.
    const premierX = r.avancePied ? devantX : talonX;
    gerbe(premierX, y, choc);
    grains('impact', premierX, y + sDevant * 0.09, force);
    lancerOnde(e, premierX, y, choc);
    if (r.avancePied) {
      secondTalon = { x: talonX, y: y - sDevant * 0.09, force: force * RAMENE.sable.secondTalon, fait: false };
    }
  }
  const S = SENSATIONS;
  secouer(S.secousse.impactMin + (S.secousse.impactMax - S.secousse.impactMin) * Math.max(0, Math.min(1, (choc - 0.6) / 0.65)));
  e.cam.coup = Math.max(e.cam.coup, S.camera.coupImpact * choc);
  // La posture du dernier instant en l'air : la reception s'y fond (postureDe).
  const Pv = e.posture;
  const depart = Pv ? {
    jambes: Pv.jambes.map(a => a.slice()), bras: Pv.bras.map(a => a.slice()), buste: Pv.buste, leve: Pv.leve,
  } : null;
  e.reception = {
    t: 0, x: j.d, variante, talonX, mordu: r.mordu, depart,
    hz0: (v.hauteur(v.duree) - 0.08) * (SprinterCore.C.MODEL_H / j.look.h),
    sousPhase: sousPhaseReception(0),
    // le decale : le pied de devant (son cote, son talon), le second talon,
    // et ou etait l'athlete en travers, pour la sortie de cote
    coteDevant, devantX, secondTalon, main, demi0: j.demi,
  };
  // LE GROS PLAN SUR LA PLANCHE (sauts-verdict.js), pour le joueur seulement : c'est lui qui se corrige
  e.reception.verdict = P ? null : verdictDe({
    epreuve: e.epreuve, r, plafond: triple() ? vitesseTriple(e.etape, SAUTS_RECORDS_DU_MONDE) : VITESSE_MAX, transition: j.transGrade,
  });
  e.phase = 'reception'; e.t = 0;
  e.trainee = [];
  arreterLeMonde(S.arret.impact);
  SprinterApp.Audio_.sfx && (dansLeSable ? SprinterApp.Audio_.sfx('sable', { gain: 0.7 }) : SprinterApp.Audio_.sfx('trip'));
  annoncer({ type: 'contact', resultat: r });
}

/* --------------------------------------------- le gros plan sur la planche */

/** Est-on en train de regarder la planche ? */
function grosPlan() { return !!e && !!e.verdict && !e.verdict.fini; }

/**
 * QUAND IL S'OUVRE. Mordu : le drapeau rouge d'abord, le temps de le comprendre. Appel loin : la marque d'abord, puis
 * sa celebration s'il en a une.
 */
function grosPlanDu(c) {
  if (e.verdict || !c.verdict) return false;
  if (c.mordu) return c.t >= 1.7;
  const cel = celebrationPrevue();
  return c.t >= (cel ? finReception(cel) - 0.05 : 2.7);
}

function ouvrirLeGrosPlan() {
  const v = e.verdict = e.reception.verdict;
  v.t = en3D ? 0 : DEBUT_2D;
  v.tics = 0;
  rendreLeTempo();
  placerCamera(true);
  annoncer({ type: 'verdict', verdict: v });
}

/** Son horloge, et ses sons : deux battements de coeur pendant que le pied arrive, un tic par pas de la regle. */
function avancerLeGrosPlan(dt) {
  const v = e.verdict, t0 = v.t, Au = SprinterApp.Audio_;
  v.t += dt;
  const passe = (a) => t0 < a && v.t >= a;
  if (Au && Au.sfx) {
    if (passe(0.30) || passe(0.95) || passe(DEROULE.regle - 0.05)) Au.sfx('coeur', { gain: 0.65 });
    if (en3D && passe(DEROULE.pied)) Au.sfx('trip', { gain: 0.4, rate: 0.7 });
    // douze tics au plus, de plus en plus espaces et de plus en plus aigus : la regle ralentit
    const pas = Math.min(12, Math.max(3, v.cm)), k = Math.floor(regleA(v.t) * pas);
    if (k > v.tics && v.t < DEROULE.chiffre) Au.sfx('tic', { gain: 0.3, rate: 0.85 + 0.5 * k / pas });
    v.tics = Math.max(v.tics, k);
    if (passe(DEROULE.chiffre)) Au.sfx('trip', { gain: 0.55, rate: v.sorte === 'mordu' ? 0.62 : 1.1 });
  }
  if (passe(DEROULE.chiffre)) secouer(0.35);
  zoomer(dt);
  if (v.t >= DEROULE.fin) fermerLeGrosPlan();
}

function fermerLeGrosPlan() {
  e.verdict.fini = true;
  annoncer({ type: 'verdict_fin' });
  // mordu, l'essai est fini : l'ecran passe au suivant. Sinon on revient au sauteur, en coupe franche.
  if (!e.reception || !e.reception.mordu) placerCamera(true);
}

/** Un toucher : le premier mene droit au chiffre, le second ferme (l'ecran, ou un pave). */
export function passerLeGrosPlan() {
  if (!grosPlan() || e.verdict.t < (en3D ? 0.25 : DEBUT_2D + 0.2)) return;
  if (toucher(e.verdict)) fermerLeGrosPlan();
}

/** L'instant ou la reception rend la main : plus tard, le temps de celebrer. */
function finReception(cel = e.celebration) {
  const C = CELEBRATION;
  if (cel === 'record' || cel === 'monde') return C.debut + C[cel].duree + 0.2;
  if (cel === 'poing') return C.debut + C.poing.duree + 0.1;
  return 3.2;
}

/** Le decametre du juge, puis le drapeau blanc. */
/**
 * LA SORTIE DE COTE D'UNE BONNE RECEPTION (RAMENE.posture.pivot) : en pivotant
 * sur la hanche, le corps passe DEVANT ses talons avant de se mettre a genoux
 * — a genoux sur place, les tibias couches derriere lui laisseraient une
 * marque plus pres de la planche que celle des talons.
 */
export function avanceDuPivot(t) {
  const V = RAMENE.posture.assisV, Pv = RAMENE.posture.pivot;
  return RAMENE.reception.avancePivot * lisse((t - V.tenue) / (Pv.genoux - V.tenue));
}

function mesurer() {
  e.mesure = { x: e.empreinte.x, y: e.empreinte.y, a: 1 };
  e.drapeau = { blanc: true, age: 0 };
  annoncer({ type: 'marque', resultat: e.resultat });
}

/* ----------------------------------------------------------- la camera */

/**
 * OU REGARDE LA CAMERA : DEVANT L'ATHLETE, PAS SUR LUI.
 *
 * Au 100 m, le coureur est au milieu de l'image, et c'est juste : ce qui
 * compte est a cote de lui, dans les autres couloirs. Au saut, ce qui compte
 * est DEVANT — la planche, puis le sable —, et cette projection envoie le
 * devant vers le haut a gauche. Sur un telephone tenu droit, l'image est
 * etroite : centre, l'athlete ne voyait pas la planche avant d'avoir le pied
 * dessus. On le pose donc en bas a droite du cadre, d'autant plus que l'ecran
 * est etroit, et la piste qu'il a devant lui remplit le reste.
 */
function viseCamera() {
  const G = SprinterApp.G, j = G.player;
  if (!e || !j) return [LIGNE, PISTE_Y];
  if (LE_LONG) return viseLeLong(j);
  // DE PROFIL (sauts-vue.js), un metre de piste occupe 1,26 metre d'ecran en
  // largeur, et un metre de travers 0,63 en hauteur. On pose donc l'athlete a
  // une part de la largeur de l'ecran, et le sol a une part de sa hauteur —
  // en metres de piste, pas en metres d'ecran.
  const m = SprinterApp.scaleM();
  const demi = G.VW / 2 / (m * 1.26);
  const haut = G.VH / m;
  // Le sol un peu sous le milieu : le vol monte, et les paves tiennent le bas.
  const cote = -(0.10 * haut) / 0.632;
  let part = 0.45;
  if (e.phase === 'repos' || e.phase === 'attente') part = 0.40;
  else if (e.phase === 'elan' || e.phase === 'traverse' || e.phase === 'casse') {
    // plus il approche, plus la planche et le sable entrent dans le cadre
    part = 0.40 + 0.15 * lisse((j.d - (e.ligne - 16)) / 12);
  } else if (e.phase === 'appel' || e.phase === 'vol' || e.phase === 'pose') part = 0.50;
  else if (e.phase === 'reception') {
    return [Math.max(j.d, e.reception.x) + 0.15 * demi, PISTE_Y + cote];
  }
  return [j.d + part * demi, PISTE_Y + cote];
}

/**
 * LA CAMERA DU SAUTOIR LE LONG DE LA PISTE. Dans la vue de Sprinter, la piste
 * d'elan descend en diagonale vers la droite de l'ecran : on vise quelques
 * metres devant l'athlete, pour qu'il ait devant lui la planche puis le
 * sable, et un peu vers la tribune, pour que le public reste dans le cadre.
 */
function viseLeLong(j) {
  if (e.tour && e.tour.fin == null) return cameraPresentation(e.tour, viseRepos(j), SENSATIONS.camera.repos.zoom).vise;
  // LE GROS PLAN SUR LA PLANCHE : entre la ligne et la pointe du pied
  if (grosPlan()) return [e.ligne - e.verdict.ecart / 2, PISTE_Y];
  // L'avance reste courte : dans cette vue, devant l'athlete c'est vers le
  // haut de l'ecran, et plus la camera vise loin, plus il descend sous les
  // paves — la ou se trouve justement la planche qu'il doit voir. Elle
  // grandit avec la vitesse (SENSATIONS.camera.elan) : a fond, on voit venir.
  const K = SENSATIONS.camera;
  if (e.phase === 'fantome') {
    const f = e.rejeu;
    if (f.temps === 'reception') return [e.depart + f.plan.chute + K.reception.devant, PISTE_Y + 1.0];
    if (f.temps === 'vol') {
      const reste = Math.max(0, e.depart + f.plan.chute - j.d);
      return [j.d + Math.max(K.appel.devant, Math.min(reste, 8) * K.vol.versChute), PISTE_Y + 1.0];
    }
    return [j.d + mix(K.elan.devant, K.elan.devantPleine, Math.min(1, j.v / VITESSE_MAX)), PISTE_Y + 1.0];
  }
  let devant = K.repos.devant;
  if (e.phase === 'elan' || e.phase === 'traverse' || e.phase === 'casse') {
    const vit = Math.max(0, Math.min(1, j.v / VITESSE_MAX));
    devant = mix(K.elan.devant, K.elan.devantPleine, vit);
  } else if (e.phase === 'appel' || e.phase === 'pose') {
    devant = K.appel.devant;
  } else if (e.phase === 'vol') {
    // LE CADRE GLISSE VERS LE POINT DE CHUTE : on voit le sable arriver.
    const v = e.vol;
    const chute = v.x0 + v.vx * v.duree;
    const cible = j.d + (chute - j.d) * K.vol.versChute;
    return [Math.max(j.d + K.appel.devant, cible), PISTE_Y + 1.0];
  } else if (e.phase === 'reception') {
    // Le gros plan du record : on vient sur lui, et on le pose dans le bas de
    // l'image — le haut est pris par la marque et la banniere du record.
    if (e.celebre && e.reception.t > 1.2) return [j.d + 2.3, PISTE_Y + 2.3];
    return [Math.max(j.d, e.reception.x) + K.reception.devant, PISTE_Y + 1.0];
  }
  return [j.d + devant, PISTE_Y + 1.0];
}

const mix = (a, b, t) => a + (b - a) * t;

/**
 * LE ZOOM DU SAUTOIR, PILOTE PAR LES PHASES (SENSATIONS.camera) : pres sur la
 * marque ; il recule a mesure que l'elan prend de la vitesse, se resserre a
 * l'approche de la planche ; gros plan sec sur l'appel ; il s'ouvre pour le
 * vol ; coup de zoom a l'impact (e.cam.coup), puis plan serre sur le sable.
 * Rend [zoom, amorti].
 */
function cadreLeLong() {
  const K = SENSATIONS.camera, j = SprinterApp.G.player;
  if (e.tour && e.tour.fin == null) return [cameraPresentation(e.tour, viseRepos(j), K.repos.zoom).zoom, 12];
  if (grosPlan()) return [zoomDuGrosPlan(), 2.2];
  switch (e.phase === 'fantome' ? e.rejeu.temps : e.phase) {
    case 'repos': case 'attente': return [K.repos.zoom, K.repos.amorti];
    case 'elan': case 'traverse': case 'casse': {
      const vit = Math.max(0, Math.min(1, j.v / VITESSE_MAX));
      const z = mix(K.elan.zoomArret, K.elan.zoomPleine, lisse(vit));
      // les six derniers metres : on se resserre sur la planche
      const pres = e.phase === 'elan' || e.phase === 'fantome' ? lisse((j.d + AVANCE_PIED - (e.ligne - 6)) / 5) : 0;
      return [mix(z, K.elan.approche, pres), K.elan.amorti];
    }
    case 'appel': case 'pose': return [K.appel.zoom, K.appel.amorti];
    case 'vol': return [K.vol.zoom, K.vol.amorti];
    case 'reception':
      if (e.celebre && e.reception?.t > 1.2) return [K.record.zoom, K.record.amorti];
      return [K.reception.zoom, K.reception.amorti];
    default: return [K.repos.zoom, K.repos.amorti];
  }
}

/** Plus l'ecart est petit, plus on s'approche ; et l'on s'approche encore pendant que la regle avance. */
function zoomDuGrosPlan() {
  const v = e.verdict;
  return (v.sorte === 'mordu' ? 14 : 8.5 - 3 * Math.min(1, v.ecart)) * (0.86 + 0.14 * regleA(v.t));
}

function zoomVise() {
  if (!e) return 1;
  if (grosPlan() && !LE_LONG) return zoomDuGrosPlan();
  if (LE_LONG) return cadreLeLong()[0];
  const j = SprinterApp.G.player;
  // De profil, le cadre est large et bas : on regarde d'un peu plus loin qu'en
  // trois quarts, et le triple saut, qui s'etend sur vingt metres, plus loin
  // encore.
  const loin = triple() ? 0.9 : 1;
  switch (e.phase) {
    case 'repos': case 'attente': return 1.35;
    case 'elan': return 1.15 + 0.25 * loin * lisse((j.d - (e.ligne - 12)) / 10);
    case 'appel': case 'pose': return 1.55 * loin;
    case 'vol': return 1.50 * loin;
    case 'reception': return e.reception.t < 1.6 ? 1.62 : 1.5;
    default: return 1.35;
  }
}

function zoomer(dt) {
  const G = SprinterApp.G;
  // Le zoom de base suit sa cible avec l'amorti de la phase ; le coup de
  // l'impact s'y ajoute par-dessus et retombe seul (e.cam.coup, voir pas).
  const base = e.cam.base != null ? e.cam.base : (G.zoomMode || 1);
  const [cible, amorti] = LE_LONG ? cadreLeLong() : [zoomVise(), 2.4];
  e.cam.base = base + (cible - base) * (1 - Math.exp(-amorti * dt));
  G.zoomMode = e.cam.base * (1 + e.cam.coup);
}

function placerCamera(net) {
  const G = SprinterApp.G;
  if (net) { G.zoomMode = zoomVise(); if (e) { e.cam.base = G.zoomMode; e.cam.coup = 0; } }
  const [x, y] = G.viseCamera ? G.viseCamera() : viseCamera();
  G.camX = x; G.camY = y;
}

/* ------------------------------------------------- la jauge des paves */

/**
 * CE QUE MONTRENT LES PAVES, avec la regle de Hurdlers : on agit quand c'est
 * plein. Pendant l'elan, la jauge monte vers la ligne — on appuie. Pendant
 * l'impulsion, elle monte vers le bon angle — on relache. En l'air, elle
 * monte vers la pose (le bon pave seulement : c'est le pied qui doit toucher)
 * ou vers le ramene — les deux pouces.
 *
 * Les couleurs viennent des memes regles que le jugement : un ecran qui
 * recalculerait les siennes finirait par mentir.
 */
function jauge() {
  if (!e || e.pilote) return null;   // (un adversaire saute : rien a lire pour le joueur)
  const j = SprinterApp.G.player;
  if (e.phase === 'elan') {
    const ecart = e.ligne - (j.d + AVANCE_PIED);
    if (ecart > 7) return null;
    const zone = ecart > APPEL_MAXI ? 'plane' : ecart > 0.20 ? 'bon' : ecart >= 0 ? 'parfait' : 'hache';
    return { cote: null, lesDeux: true, part: Math.max(0, Math.min(1, 1 - ecart / 7)), zone };
  }
  if (e.phase === 'appel') {
    const a = e.appel.angle, o = angleVise();
    const zone = a < o - 4.5 ? 'plane' : a < o - 2 ? 'bon' : a <= o + 2.5 ? 'parfait' : a <= o + 5.5 ? 'bon' : 'hache';
    return { cote: e.appel.cote, lesDeux: false, part: Math.min(1, (a - ANGLE_MIN) / (o - ANGLE_MIN)), zone };
  }
  if (e.phase === 'vol' && e.vol.pose) {
    const v = e.vol;
    if (v.tPose != null) return null;
    const avant = v.duree - v.t;
    const zone = avant > POSE.bonAvance ? 'accroche' : avant > POSE.avance ? 'bon' : 'ciseau';
    return { cote: v.coteAttendu, lesDeux: false, part: Math.max(0, Math.min(1, v.t / v.duree)), zone };
  }
  if (e.phase === 'pose') {
    const t = e.pose.t;
    const zone = t <= POSE.retard ? 'ciseau' : t <= POSE.bonRetard ? 'bon' : 'traine';
    return { cote: e.vol.coteAttendu, lesDeux: false, part: 1, zone };
  }
  if (e.phase === 'vol') {
    const v = e.vol;
    if (v.tRamene != null) return null;
    const vise = v.duree - RAMENE_VISE;
    const tol = RAMENE_TOLERANCE * (v.ciseaux >= CISEAU_APPUIS ? CISEAU_TOLERANCE : 1);
    const ec = v.t - vise;
    const zone = ec < -tol ? 'accroche' : ec < -tol / 2 ? 'bon' : ec <= tol / 2 ? 'ciseau' : ec <= tol ? 'bon' : 'traine';
    return { cote: null, lesDeux: true, part: Math.max(0, Math.min(1, v.t / Math.max(0.05, vise))), zone };
  }
  return null;
}

/** La consigne sous les paves, en clef de traduction. */
function consigne() {
  if (!e || e.pilote) return null;   // (un adversaire saute : rien a lire pour le joueur)
  const j = SprinterApp.G.player;
  switch (e.phase) {
    case 'attente': return 'saut_c_partir';
    case 'elan': return e.ligne - (j.d + AVANCE_PIED) < 7 ? 'saut_c_appel' : 'alternate';
    case 'appel': return 'saut_c_angle';
    case 'pose': return e.vol.bond === 0 ? 'triple_c_cloche' : 'triple_c_foulee';
    case 'vol':
      if (e.vol.pose) return e.vol.bond === 0 ? 'triple_c_cloche' : 'triple_c_foulee';
      return e.vol.tRamene == null ? 'saut_c_ramene' : null;
    default: return null;
  }
}

/** Les paves se montrent-ils ? Seulement quand on a quelque chose a y faire. */
export function pavesDuSaut() {
  if (!e) return true;
  if (e.pilote) return false;
  return e.phase === 'attente' || e.phase === 'elan' || e.phase === 'appel'
    || e.phase === 'vol' || e.phase === 'pose';
}
