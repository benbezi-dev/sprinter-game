/* ---------------------------------------------------------------------------
   JUMPER — le saut en hauteur pose sur le moteur de Sprinter
   ---------------------------------------------------------------------------
   La charniere, comme longueur-course.js l'est pour les sauts horizontaux :
   d'un cote le moteur, qui sait faire courir un athlete dans un stade ; de
   l'autre le jeu du saut (hauteur-jeu.js), qui sait ce que vaut un appel, un
   angle, une cambrure et un lancer de jambes. Rien d'autre ici que ce qui les
   relie.

   LES MEMES PORTES QUE LA LONGUEUR. Le moteur ne connait pas plus la hauteur
   qu'il ne connaissait le sable ; il offre ses portes — G.pasSauteur,
   G.appuiSaut, G.relacheSaut, G.viseCamera, G.obstacles, G.zoneReservee,
   G.sautEnCours —, et ce fichier les ouvre a l'armement, les referme en
   partant. Une seule chose est neuve : un athlete qui ne suit pas le couloir.

   L'ELAN EN J. Le coureur ne court plus le long de la piste : il suit un
   chemin dans la pelouse — quelques foulees droites, une courbe de onze metres
   de rayon, puis une ligne droite de biais contre la barre. Le moteur continue
   de le faire courir (sa vitesse, sa foulee, sa cadence) sur une distance ;
   c'est ici qu'on la lit comme une abscisse le long du J, et qu'on pose
   l'athlete a sa place et dans sa direction (`cap`), penche dans la courbe
   (`roulis`). Le moteur les lit au dessin, et nulle part ailleurs.

   LE SAUTOIR EST DANS LA PELOUSE, a quinze metres de la corde : la barre est
   perpendiculaire a la ligne droite, le tapis derriere elle, et l'athlete
   arrive de la piste, par la gauche de la barre, pour prendre son appel du
   pied gauche — le pied exterieur a sa courbe.
--------------------------------------------------------------------------- */

import { SprinterApp, SprinterCore, resetInputRhythm } from './engine';
import './sauts-mots.js'; // les mots des sauts, hors de la table commune
import { poserLeTempo, rendreLeTempo } from './tempo';
import { placeAppel, accorderFoulee } from './sauts-attitudes.js';
import { stadeDuSaut } from './sauts-stades.js';
import { TAPIS, MONTANTS, BARRE } from './hauteur.js';
import {
  AVANCE_PIED, APPROCHE, APPEL_MAXI, APPEL_MINI, BIAIS, angleDe, TENUE_MAXI, ANGLE_MIN, ANGLE_PAR_S, RALENTI,
  vol as volDe, instantsJustes, meilleurAngle, repere, CORPS, sortDeLaBarre, EFFLEURE,
  VITESSE_ELAN_MAX, VITESSE_JUSTE, jugerElan, sauter, ecartJuste, DISTANCE_ENVOL, pesanteurDe,
} from './hauteur-jeu.js';
import { postureDe, dessinerSol, piecesDebout, dessinerPiece } from './hauteur-rendu.js';
import { creerVue, PROFIL } from './sauts-vue.js';
import { athletesEnAttente, prendreSaPlace } from './sauts-attente.js';
import { RENDU_3D } from './canal';

const D2R = Math.PI / 180;
const lisse = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/* ------------------------------------------------------------ le sautoir */

/** Le plan de la barre, en metres le long de la ligne droite. */
export const BARRE_X = 60;
/** Le milieu de la barre, dans la pelouse. */
export const BARRE_Y = -15;
/**
 * LE SAUTOIR DE PROFIL (sauts-vue.js), a vingt-cinq degres pres. Parfaitement
 * de profil, la barre serait vue par le bout — un trait vertical a l'ecran, qui
 * se confond avec les montants. Un quart de tour d'horloge de biais la couche
 * en diagonale, et le rouleau reste vu presque de cote : l'athlete court de
 * gauche a droite, passe la barre, retombe sur le tapis.
 */
const ROT_VUE = PROFIL + 25 * D2R;
const PIVOT_MONDE = [60, -10];
let vue = null;

/** Le pied d'appel : le gauche, exterieur a une courbe prise vers la droite. */
export const PIED_APPEL = 'left';

/** La direction de la course a l'appel : trente et un degres de biais. */
export const CAP_FINAL = -(90 - BIAIS) * D2R;
const DIR = [Math.cos(CAP_FINAL), Math.sin(CAP_FINAL)];
/**
 * LE J TOURNE JUSQU'AU PIED D'APPEL, sans ligne droite finale, et se RESSERRE
 * (Londres 2017 : la course fait 65°, puis 53°, puis 31° avec la barre sur les
 * trois derniers appuis ; Tan & Yeadon 2005 : le rayon diminue vers la fin).
 * Une ligne droite, un arc de 11 m jusqu'a 53° de la barre, puis un arc de 6 m
 * sur le dernier pas, jusqu'a 31°. Le rayon en metres n'est pas publie : 11 est
 * celui du jeu, 6 celui qui fait tourner le dernier pas (2,3 m) de 22°.
 */
const RAYON_J = 11;
const RAYON_FIN = 6;
const CAP_SERRE = (90 - 53) * D2R;
const DROIT_DEBUT = 12.6;
/** L'appel de reference : 1,35 m du plan, 1,5 m du milieu de la barre. */
const APPEL_REF = [BARRE_X - 1.35, BARRE_Y + 1.5];

// Le J se construit a rebours, depuis l'appel de reference. Sur un arc de centre C,
// le point d'angle a est C + R (sin a, cos a), et le cap -a.
const CM_REF = [APPEL_REF[0] - AVANCE_PIED * DIR[0], APPEL_REF[1] - AVANCE_PIED * DIR[1]];
const ALPHA = -CAP_FINAL;
const CENTRE_FIN = [CM_REF[0] - RAYON_FIN * Math.sin(ALPHA), CM_REF[1] - RAYON_FIN * Math.cos(ALPHA)];
const FIN_COURBE = [CENTRE_FIN[0] + RAYON_FIN * Math.sin(CAP_SERRE), CENTRE_FIN[1] + RAYON_FIN * Math.cos(CAP_SERRE)];
const CENTRE = [FIN_COURBE[0] - RAYON_J * Math.sin(CAP_SERRE), FIN_COURBE[1] - RAYON_J * Math.cos(CAP_SERRE)];
const DEBUT_COURBE = [CENTRE[0], CENTRE[1] + RAYON_J];
/** La marque de depart de l'athlete. */
export const MARQUE = [DEBUT_COURBE[0] - DROIT_DEBUT, DEBUT_COURBE[1]];
const L1 = DROIT_DEBUT, L2 = RAYON_J * CAP_SERRE, L3 = RAYON_FIN * (ALPHA - CAP_SERRE);
/** De la marque au centre de masse de l'appel de reference, le long du J. */
export const LONGUEUR_J = L1 + L2 + L3;

/** Le J : ou est l'athlete, et vers ou il court, a `s` metres de sa marque. */
export function chemin(s) {
  if (s <= L1) return { x: MARQUE[0] + s, y: MARQUE[1], cap: 0, courbe: 0 };
  if (s <= L1 + L2) {
    const a = (s - L1) / RAYON_J;
    return { x: CENTRE[0] + RAYON_J * Math.sin(a), y: CENTRE[1] + RAYON_J * Math.cos(a), cap: -a, courbe: 1 / RAYON_J };
  }
  if (s <= LONGUEUR_J) {
    const a = CAP_SERRE + (s - L1 - L2) / RAYON_FIN;
    return { x: CENTRE_FIN[0] + RAYON_FIN * Math.sin(a), y: CENTRE_FIN[1] + RAYON_FIN * Math.cos(a), cap: -a, courbe: 1 / RAYON_FIN };
  }
  // au-dela de l'appel de reference (appel tardif ou elan avorte), il file droit
  const u = s - LONGUEUR_J;
  return { x: CM_REF[0] + u * DIR[0], y: CM_REF[1] + u * DIR[1], cap: CAP_FINAL, courbe: 0 };
}
/** Le J en pointilles, pour le dessin 2D. */
const TRACE_J = Array.from({ length: Math.ceil((L2 + L3) / 0.9) }, (_, i) => chemin(L1 + 0.45 + 0.9 * i)).map((p) => [p.x, p.y]);
/** Les reperes de l'athlete sur le tartan : la marque et le debut de la courbe. */
export const REPERES = { marque: MARQUE, courbe: DEBUT_COURBE, centre: CENTRE, rayon: RAYON_J, L1, L2, L3 };

/**
 * LES DEUX DERNIERS APPUIS (Londres 2017) : le centre de masse descend de 2 a
 * 8 % de la taille, et la vitesse baisse de 0 a 0,5 m/s. Sur les 4,5 derniers
 * metres avant l'appel de reference, le jeu retire jusqu'a 4 % de la vitesse
 * (0,3 m/s a 7,6) ; le rendu abaisse le bassin de 8 cm (hauteur-rendu.js).
 */
const FREIN = 0.04;

/**
 * L'epreuve telle que le moteur la lit : la ligne droite du stade, et le
 * plafond d'elan. Comme a la longueur, les `ranges` ne servent qu'a
 * buildLevel, qui tire un plateau de coureurs aussitot renvoyes.
 */
const EPREUVE = {
  key: 'hauteur', label: 'SAUT EN HAUTEUR', sub: 'la barre et le tapis',
  arc: 0, straight: 100, maxSpeed: VITESSE_ELAN_MAX, best: 9.5,
  ranges: [[20, 21], [20, 21], [20, 21], [20, 21], [20, 21], [20, 21]],
};

/**
 * Le ralenti du vol. Les deux gestes en l'air se jugent a quelques centiemes
 * en temps de jeu : a quarante-cinq pour cent, cela fait un dixieme sous le
 * doigt, et le rouleau se regarde.
 */
const VOL_RALENTI = 0.45;

/** Apres un elan avorte, le temps pour repartir avant que l'essai ne soit perdu (l'auteur, 27/11). */
export const RETENTE = 10;

const RAYON_BARRE = BARRE.diametre / 2;
const BORD_TAPIS = BARRE_X + MONTANTS.jeuTapis;

/* -------------------------------------------------------------- l'etat */

let e = null;
let sauvegarde = null;
const ecouteurs = new Set();

function annoncer(evt) {
  // le saut d'un adversaire (faireSauterAdversaire) : l'ecran ne le prend pas pour celui du joueur
  if (e && e.pilote) evt.adversaire = true;
  for (const f of ecouteurs) { try { f(evt); } catch (err) { /* un ecran ne fait pas tomber le saut */ } }
}

/** Ecouter ce qui se passe au sautoir. */
export function ecouterHauteur(f) {
  ecouteurs.add(f);
  return () => { ecouteurs.delete(f); };
}

/** L'etat du saut en cours, pour l'ecran. Nul hors d'un concours. */
export function etatHauteur() { return e; }

/* ------------------------------------------------------------ l'armement */

/** Monter le stade du concours, et ouvrir les portes du moteur. */
export function armerConcoursHauteur(etape, adversaires = []) {
  const A = SprinterApp, G = A.G;
  if (e) nettoyer();
  sauvegarde = { race: G.race, raceKey: G.raceKey, surRetour: G.surRetourAccueil };
  G.race = EPREUVE;
  // Chaque etape a son stade (sauts-stades.js) ; le 100 m garde les siens.
  A.buildLevel(stadeDuSaut(etape));
  e = {
    epreuve: 'hauteur', etape, g: pesanteurDe(etape),
    phase: 'repos', t: 0, horlogeT: 0, horloge: 60,
    s: 0, vHist: [], appel: null, vol: null, reception: null,
    hauteur: 1.5, barre: { chute: null, tremble: null }, impact: null,
    resultat: null, drapeau: null, posture: null, juge: null, pieces: [],
    roulis: 0, theme: A.theme(),  // a l'heure du joueur (heure-du-jour.js)
    // Ce que le rendu doit savoir du sautoir, sans revenir chercher ce module.
    sautoir: {
      x: BARRE_X, y: BARRE_Y, dir: DIR, cap: CAP_FINAL, marque: MARQUE, courbe: DEBUT_COURBE,
      finCourbe: FIN_COURBE, trace: TRACE_J,
      laneW: SprinterCore.C.LANE_W,
    },
  };
  // EN 3D, le sautoir garde ses coordonnees : il est deja dans la pelouse, la camera 3D le voit de biais
  vue = RENDU_3D
    ? creerVue({ rot: 0, pivotLocal: [BARRE_X, BARRE_Y], pivotMonde: [BARRE_X, BARRE_Y], laneW: SprinterCore.C.LANE_W })
    : creerVue({ rot: ROT_VUE, pivotLocal: [BARRE_X, BARRE_Y], pivotMonde: PIVOT_MONDE, laneW: SprinterCore.C.LANE_W });
  // LES ADVERSAIRES, debout le long de la ligne droite du J, du cote de la piste, pres de la marque (3D seulement)
  e.attente = RENDU_3D ? athletesEnAttente(SprinterCore.Runner, adversaires, {
    total: G.track.total, laneW: SprinterCore.C.LANE_W, x0: MARQUE[0] - 1, y: MARQUE[1] + 2.2, cap: -Math.PI / 2,
  }) : [];
  const local = (fn) => vue.avec(G.player, fn);
  G.sautEnCours = true;
  G.pasSauteur = (j, dt, el) => local(() => pas(j, dt, el));
  // (pendant le saut d'un adversaire, les paves du joueur sont muets : 'rien', le moteur n'en fait pas une foulee)
  G.appuiSaut = (cote) => (e && e.pilote ? 'rien' : local(() => appui(cote)));
  G.relacheSaut = (cote) => (e && e.pilote ? false : local(() => relache(cote)));
  G.viseCamera = () => { const p = local(viseCamera); return vue.monde(p[0], p[1]); };
  G.jaugeSaut = () => local(jauge);
  G.consigneSaut = () => local(consigne);
  G.pavesSaut = pavesHauteur;
  // Le decor ne se pose ni sur l'aire d'elan ni sur le tapis.
  G.zoneReservee = vue.zone([
    [MARQUE[0] - 6, BARRE_Y - TAPIS.largeur / 2 - 4], [BARRE_X + TAPIS.profondeur + 3, BARRE_Y - TAPIS.largeur / 2 - 4],
    [MARQUE[0] - 6, MARQUE[1] + 3], [BARRE_X + TAPIS.profondeur + 3, MARQUE[1] + 3],
  ]);
  G.obstacles = {
    saut: true,
    // LE SAUTOIR EN 3D (course-3d/sautoir.ts) : l'etat, le passage au monde du moteur (comme la longueur)
    saut3D: {
      etat: () => e,
      hauteur: true,
      // LA DANSE SUR LE TAPIS (course-3d/danse-victoire.ts, danseAuSautoir) : ouverte une fois assis, la barre franchie
      danse: () => danseOuverteAuTapis(),
      monde: (x, y) => { const p = vue.monde(x, y); return [p[0], p[1] - SprinterCore.C.LANE_W * 0.5]; },
      // LE DESSUS DU TAPIS, sous le joueur (null ailleurs) : la 3D n'y laisse passer aucune partie du corps
      plancher: () => local(() => {
        const j = G.player;
        if (!e || !j || (e.phase !== 'reception' && e.phase !== 'vol')) return null;
        const x = j.d, y = yDe(j);
        return x > BORD_TAPIS - 0.3 && Math.abs(y - BARRE_Y) < TAPIS.largeur / 2 + 0.3 ? TAPIS.hauteur - 0.02 : null;
      }),
    },
    preparer(r, G2, C) {
      if (!e || r !== G2.player) { r.posture = null; return; }
      // (`place` : ou il est dans le sautoir, pour les attitudes 3D — course-3d/attitude-saut.ts)
      r.posture = local(() => {
        // en 3D, les dernieres foulees amenent le pied gauche a l'appel (accorderFoulee, sauts-attitudes.js)
        if (e.phase === 'attente' || e.phase === 'repos') { e.accord = null; r.decalePas = 0; }
        else if (e.phase === 'elan' && r.squelette3D) {
          const p = pointe();
          r.decalePas = accorderFoulee(e.accord || (e.accord = {}), r.stride, Math.PI / r.strideLength(), p.ecart - ecartJuste(Math.max(5, r.v), e.g), 0, 8);
        }
        // (a l'appel, la 3D a son propre chemin sur le pied : placeAppel, sauts-attitudes.js)
        const q = e.phase === 'appel' ? placeAppel(e.appel, DIR) : [r.d, yDe(r)];
        e.place = { d: q[0], y: q[1], cap: r.cap || 0, roulis: r.roulis || 0 };
        return postureDe(e, r, C.MODEL_H / r.look.h);
      });
    },
    oublier(r) { r.posture = null; },
    sol(ctx, api) { if (e) local(() => dessinerSol(ctx, vue.api(api), e, e.theme)); },
    pieces(api) { return e ? local(() => piecesDebout(e, vue.api(api), e.pieces)) : []; },
    dessiner(ctx, api, pc) { if (e) local(() => dessinerPiece(ctx, vue.api(api), e, pc, e.theme, SprinterApp)); },
  };
  G.surRetourAccueil = () => {
    const avant = sauvegarde && sauvegarde.surRetour;
    nettoyer();
    if (avant) avant();
  };
  nouveauSauteur();
  G.state = 'race';
  G.elapsed = 0; G.acc = 0;
  G.depart = null;
  G.recTrace = null;
  placerCamera(true);
}

// LA DANSE SUR LE TAPIS (8/12, l'auteur : « corrige tout » — elle manquait a la hauteur, l'athlete finissait assis) :
// apres un essai franchi du joueur, une fois assis sur le tapis, les bras au ciel, le bouton « Danser » s'ouvre (la roue
// de la piste, RaceHUD). Lancee, il se releve sur le tapis en LEVER s (hauteur-rendu.js) et y danse ; l'essai ne
// s'acheve qu'a la fin de la danse. Sinon l'essai attend un peu plus qu'avant (FIN_SI_DANSE), et tant que la roue est
// ouverte. Pas apres une barre tombee, ni pendant le saut d'un adversaire.
const ASSIS = 1.8, LEVER = 0.7, FIN_SI_DANSE = 6;
function danseOuverteAuTapis() {
  const c = e && e.reception;
  return !!c && e.phase === 'reception' && !e.pilote && !!e.resultat && !!e.resultat.franchi && !e.finAnnoncee && c.t >= ASSIS;
}

/** Un athlete neuf sur sa marque. */
function nouveauSauteur() {
  const G = SprinterApp.G;
  const j = new SprinterCore.Runner('TOI', 0, {
    isPlayer: true, maxSpeed: VITESSE_ELAN_MAX, best: EPREUVE.best, total: G.track.total,
  });
  j.lane = 0;
  j.stride = 0;
  j.drivePitch = 0;
  j.reaction = 0; j.reactBonus = 0;
  j.legStart = 0;
  G.player = j;
  G.runners = [j, ...e.attente];
  G.reactShown = true;
  G.transShown = false;
  resetInputRhythm();
  e.s = 0;
  e.roulis = 0;
  placer(j);
  // Un coureur neuf, pose au monde : l'ancien n'a plus rien a garder.
  if (vue) { vue.oublier(); vue.poser(j); }
}

/** Tout ce qu'un essai laisse derriere lui, remis a zero. */
function essaiNeuf() {
  return {
    t: 0, s: 0, vHist: [], appel: null, vol: null, reception: null,
    barre: { chute: null, tremble: null }, impact: null,
    resultat: null, drapeau: null, finAnnoncee: false, arret: null, vMoteur: null, avantAppel: LONGUEUR_J,
    pilote: null,
  };
}

/** Montrer la barre a sa hauteur, entre deux essais. */
export function montrerBarre(h) {
  if (e) e.hauteur = h;
}

/**
 * Appeler le joueur : c'est a lui. La barre est a `hauteur`, il a `temps`
 * secondes pour s'elancer.
 *
 * @param {{ hauteur?: number, temps?: number }} [o]
 */
export function appelerSauteur({ hauteur, temps = 60 } = {}) {
  if (!e) return;
  Object.assign(e, essaiNeuf(), { phase: 'attente', horloge: temps, hauteur: hauteur || e.hauteur });
  nouveauSauteur();
  rendreLeTempo();
  SprinterApp.G.state = 'race';
  placerCamera(true);
}

/** Le joueur attend son tour, sur sa marque. */
export function mettreAuRepos(hauteur) {
  if (!e) return;
  Object.assign(e, essaiNeuf(), { phase: 'repos' });
  if (hauteur) e.hauteur = hauteur;
  nouveauSauteur();
  rendreLeTempo();
  placerCamera(true);
}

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
  if (G.obstacles && G.obstacles.saut) G.obstacles = null;
  G.zoomMode = 1;
  if (G.player) {
    const j = G.player;
    j.posture = null; j.fallAnim = 0; j.tete = 0; j.cap = 0; j.roulis = 0; j.sansOmbre = false; j.demi = 0;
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

/** Quitter le concours. */
export function rangerConcoursHauteur() {
  if (!e && !sauvegarde) return;
  SprinterApp.goHome();
  nettoyer();
}

/* ------------------------------------------------------- les positions */

/** Poser l'athlete a un point du monde, tourne vers `cap`. */
function poserA(j, x, y, cap) {
  j.d = x;
  j.demi = y - SprinterCore.C.LANE_W * 0.5;
  j.cap = cap;
}

/** Poser l'athlete a sa place sur le J. */
function placer(j) {
  const p = chemin(e.s);
  poserA(j, p.x, p.y, p.cap);
  return p;
}

/** Ou est la pointe du pied qui se poserait maintenant, et a quelle distance du plan. */
function pointe() {
  const p = chemin(e.s);
  const x = p.x + AVANCE_PIED * Math.cos(p.cap), y = p.y + AVANCE_PIED * Math.sin(p.cap);
  return { x, y, ecart: BARRE_X - x, cap: p.cap };
}

/** Le monde, en y : la ou le moteur le dessine. */
function yDe(j) { return SprinterCore.C.LANE_W * 0.5 + (j.demi || 0); }

/* ---------------------------------------------------------- les gestes */

function appui(cote) {
  if (!e) return null;
  const j = SprinterApp.G.player;
  switch (e.phase) {
    case 'attente':
      e.phase = 'elan'; e.t = 0;
      annoncer({ type: 'elan' });
      return null;
    case 'elan': {
      if (cote !== PIED_APPEL) return null;
      const p = pointe();
      if (p.ecart > APPEL_MAXI || p.ecart < APPEL_MINI) return null;
      // L'APPEL : le pied gauche se pose ici, a cette distance du plan.
      const vElan = vitesseDElan();
      const vise = meilleurAngle(vElan, p.ecart, e.g);
      e.appel = {
        cote, pointe: [p.x, p.y], ecart: p.ecart, vElan, t0: performance.now(),
        cm0: [chemin(e.s).x, chemin(e.s).y], u: 0, charge: 0, angle: ANGLE_MIN, vise,
        roulis0: e.roulis, cap0: p.cap,
      };
      e.phase = 'appel'; e.t = 0;
      poserLeTempo(RALENTI);
      annoncer({ type: 'appel', ecart: p.ecart, vElan, elan: jugerElan(vElan), juste: ecartJuste(vElan, e.g) });
      return 'appel';
    }
    case 'vol': {
      const v = e.vol;
      if (v.tCambre == null) {
        // LA CAMBRURE : on appuie, et l'on tient.
        v.tCambre = v.t;
        v.coteCambre = cote;
        annoncer({ type: 'cambre' });
        return 'ramene';
      }
      return 'rien';
    }
    default:
      return 'rien';
  }
}

function relache(cote) {
  if (!e) return false;
  if (e.phase === 'appel' && cote === e.appel.cote) { decoller(); return true; }
  if (e.phase === 'vol') {
    const v = e.vol;
    if (v.tCambre != null && v.tJambes == null && cote === v.coteCambre) {
      // LES JAMBES : le pouce se leve, elles partent vers le ciel.
      v.tJambes = v.t;
      annoncer({ type: 'jambes' });
      return true;
    }
  }
  return false;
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

function tenu() {
  return e && e.appel ? (performance.now() - e.appel.t0) / 1000 : 0;
}

/** Le pied quitte le sol a l'angle tenu. */
function decoller() {
  const j = SprinterApp.G.player;
  const a = e.appel;
  a.angle = angleDe(tenu());
  const V = volDe(a.vElan, a.angle, a.ecart, e.g);
  const cm0 = [a.pointe[0] + DISTANCE_ENVOL * DIR[0], a.pointe[1] + DISTANCE_ENVOL * DIR[1]];
  e.vol = {
    V, t: 0, cm0, justes: instantsJustes(V),
    tCambre: null, tJambes: null, coteCambre: null,
    passes: {}, prec: {}, fini: false,
  };
  j.sansOmbre = true;
  e.phase = 'vol'; e.t = 0;
  poserLeTempo(VOL_RALENTI);
  // LA POUSSEE PARFAITE : la bonne distance a la barre, le bon elan, et l'angle dans le secteur juste (les seuils des
  // paves, jauge()). L'ecran la signe MONSTER KICK, la 3D l'allume (course-3d/effets.ts).
  const d = a.ecart - ecartJuste(a.vElan, e.g);
  const parfaite = d >= -0.2 && d <= 0.35 && jugerElan(a.vElan) === 'juste' && Math.abs(a.angle - a.vise.angle) <= 2.5;
  e.poussee = parfaite;
  annoncer({ type: 'envol', angle: a.angle, vise: a.vise.angle, vElan: a.vElan, parfaite });
}

/* ------------------------------------------------ le saut d'un adversaire */

/**
 * UN ADVERSAIRE SAUTE, A L'ECRAN (27/11). Son essai est deja tire
 * (hauteur-jeu.js, avancerJusquAuJoueur) : 'o' il passe, 'x' il fait tomber
 * la barre. On le rejoue avec la mecanique du joueur, pilotee (piloter) : le
 * J, l'appel a la bonne distance, l'angle, la cambrure puis les jambes aux
 * instants justes. Le verdict est force au contact de la barre (toucher) :
 * ce qu'on voit dit ce que le concours a ecrit. Il porte sa tenue ; le joueur
 * attend a sa place. Les evenements portent `adversaire`.
 *
 * `fait` : { nom, h, essai } (avancerJusquAuJoueur). Rend faux si rien n'est arme.
 */
export function faireSauterAdversaire(fait) {
  if (!e) return false;
  const G = SprinterApp.G;
  Object.assign(e, essaiNeuf(), { phase: 'attente', horloge: 60, hauteur: fait.h || e.hauteur });
  nouveauSauteur();
  rendreLeTempo();
  G.runners = prendreSaPlace({
    Runner: SprinterCore.Runner, PLAYER_LOOK: SprinterCore.PLAYER_LOOK, attente: e.attente, moi: e.moi || (e.moi = {}),
    j: G.player, nom: fait.nom, total: G.track.total, laneW: SprinterCore.C.LANE_W,
  });
  const passe = fait.essai === 'o';
  e.pilote = {
    passe, v: VITESSE_JUSTE * (0.97 + 0.06 * Math.random()),
    // l'appel a sa distance juste, a vingt centimetres pres
    ecart: 1.2 + 0.3 * Math.random(),
    // un echec tient un peu trop : l'envol est trop raide
    retard: passe ? (Math.random() - 0.5) * 0.04 : 0.08 + 0.06 * Math.random(),
  };
  G.state = 'race';
  placerCamera(true);
  return true;
}

/** Les gestes de l'adversaire, aux instants justes. */
function piloter() {
  const P = e.pilote;
  switch (e.phase) {
    case 'attente':
      e.phase = 'elan'; e.t = 0;
      return;
    case 'elan':
      if (pointe().ecart <= P.ecart) appui(PIED_APPEL);
      return;
    case 'appel': {
      const a = e.appel;
      if (tenu() >= Math.max(0.05, (a.vise.angle - ANGLE_MIN) / ANGLE_PAR_S) + P.retard) decoller();
      return;
    }
    case 'vol': {
      const v = e.vol;
      if (v.tCambre == null && v.justes.cambre != null && v.t >= v.justes.cambre) {
        v.tCambre = v.t; v.coteCambre = 'right';
      }
      if (v.tCambre != null && v.tJambes == null && v.justes.jambes != null && v.t >= v.justes.jambes) v.tJambes = v.t;
      return;
    }
    default:
  }
}

/* ------------------------------------------------------------- le pas */

function pas(j, dt, elapsed) {
  if (!e) { j.stepPlayer(dt, elapsed); return; }
  e.t += dt;
  e.horlogeT += dt;
  if (e.drapeau) e.drapeau.age += dt;
  if (e.barre.tremble) e.barre.tremble.t += dt;
  if (e.barre.chute) avancerChute(dt);
  if (e.impact) e.impact.t += dt;
  zoomer(dt);
  if (e.pilote) piloter();

  switch (e.phase) {
    case 'repos':
    case 'attente': {
      j.v = 0; j.drivePitch = 0;
      e.s = 0; placer(j);
      if (e.phase === 'attente') {
        e.horloge -= dt;
        if (e.horloge <= 0) {
          echec('temps');
          e.phase = 'temps'; e.t = 0;
          e.drapeau = { blanc: false, age: 0 };
          annoncer({ type: 'marque', resultat: e.resultat });
        }
      }
      return;
    }
    case 'elan': {
      // Le moteur fait courir l'athlete sur une distance : c'est son abscisse
      // le long du J. On la lui rend, puis on le pose sur le J.
      // Le moteur garde SA vitesse (e.vMoteur) ; le jeu en retire le frein des deux derniers appuis.
      const s0 = e.s;
      j.d = s0;
      // (un appui sur le pave change j.v entre deux images : c'est alors lui qui compte)
      if (e.pilote) {
        // l'adversaire part arrete et prend sa vitesse (faireSauterAdversaire)
        j.v = e.pilote.v * (1 - Math.exp(-e.t / 1.1));
        j.d = s0 + j.v * dt;
        j.stride += j.v * dt * (Math.PI / j.strideLength());
      } else {
        if (e.vMoteur != null && j.v === e.vJeu) j.v = e.vMoteur;
        j.stepPlayer(dt, elapsed);
      }
      j.drivePitch *= 0.4;
      e.vMoteur = j.v;
      const f = 1 - FREIN * lisse(1 - (LONGUEUR_J - s0) / APPROCHE);
      j.v *= f;
      e.vJeu = j.v;
      e.s = s0 + (j.d - s0) * f;
      e.avantAppel = LONGUEUR_J - e.s;
      const p = placer(j);
      // Penche dans la courbe, comme au 200 m : la tangente de l'angle est le
      // rapport de l'acceleration centripete a la pesanteur.
      const vise = p.courbe ? Math.min(0.42, Math.atan(j.v * j.v * p.courbe / 9.81)) : 0;
      e.roulis += (vise - e.roulis) * (1 - Math.exp(-6 * dt));
      j.roulis = e.roulis;
      e.vHist.push([elapsed, j.v]);
      if (e.vHist.length > 200) e.vHist.splice(0, e.vHist.length - 200);
      // L'ELAN AVORTE (l'auteur, 27/11) : il n'a pas pris son appel — il arrive au plan sans s'etre
      // leve, ou il a cesse de courir. Ce n'est pas un essai : il freine avant le tapis, revient a sa
      // marque, et a DIX SECONDES pour repartir, sans quoi l'essai est perdu (le temps, 'temps').
      // Le reglement (TR 27) ne compte que la barre qui tombe et le tapis touche sans avoir franchi.
      if (pointe().ecart < APPEL_MINI || (e.s > 3 && j.v < 0.8)) {
        e.phase = 'refus'; e.t = 0;
        annoncer({ type: 'refus' });
      }
      return;
    }
    case 'appel': {
      const a = e.appel;
      const h = tenu();
      a.angle = angleDe(h);
      const bon = Math.max(0.05, (a.vise.angle - ANGLE_MIN) / ANGLE_PAR_S);
      a.u = Math.min(1, h / bon);
      a.charge = Math.max(0, Math.min(1, (h - bon) / 0.4));
      // Le bassin passe au-dessus du pied, du talon a la pointe.
      const dest = [a.pointe[0] + DISTANCE_ENVOL * DIR[0], a.pointe[1] + DISTANCE_ENVOL * DIR[1]];
      const k = lisse(a.u);
      // appel pris avant la fin du J : le corps finit de tourner pendant l'appel, sans a-coup
      poserA(j, a.cm0[0] + (dest[0] - a.cm0[0]) * k, a.cm0[1] + (dest[1] - a.cm0[1]) * k, a.cap0 + (CAP_FINAL - a.cap0) * k);
      j.v = a.vElan * (1 - 0.6 * a.u);
      // Il se redresse : l'inclinaison de la courbe se defait dans l'appel.
      e.roulis = a.roulis0 * (1 - k);
      j.roulis = e.roulis;
      if (h >= TENUE_MAXI) decoller();
      return;
    }
    case 'vol': {
      const v = e.vol, V = v.V;
      v.t += dt;
      // Le centre de masse file dans la direction de l'appel ; le bassin, que
      // le moteur pose, s'en ecarte avec la rotation et les deux gestes.
      const x = v.cm0[0] + V.vh * v.t * DIR[0], y = v.cm0[1] + V.vh * v.t * DIR[1];
      const b = bassinRelatif(v, v.t);
      // Le dos tourne vers la barre : du cap de la course au cap oppose au tapis.
      const cap = CAP_FINAL + (-Math.PI - CAP_FINAL) * lisse(v.t / 0.32);
      poserA(j, x + b, y, cap);
      j.v = V.vh;
      e.roulis *= Math.exp(-8 * dt);
      j.roulis = e.roulis;
      franchissements(v);
      // Le dos touche le tapis.
      if (v.t > V.sommetT && V.z(v.t) <= TAPIS.hauteur + 0.28) receptionner();
      return;
    }
    case 'reception': {
      const c = e.reception;
      c.t += dt;
      if (c.t > 0.35) rendreLeTempo();
      // Il glisse un peu sur le tapis, puis s'arrete.
      const k = lisse(c.t / 0.45);
      // (il arrive lance : le tapis le freine en quatre dixiemes, il ne s'arrete pas d'une image a l'autre)
      const u = Math.min(1, c.t / 0.4), f = c.t * (1 - u) * (1 - u) * (1 - u);
      // (pour danser, il se tourne en se relevant vers la camera du gros plan, placee devant lui le long de la piste,
      //  course-3d/camera.ts : sur le tapis, il lui tournait le dos)
      const tourne = j.danseFete ? lisse((c.debout || 0) / LEVER) : 0;
      poserA(j, c.x + c.glisse[0] * k + c.elan[0] * f, c.y + c.glisse[1] * k + c.elan[1] * f, -Math.PI * (1 - tourne));
      j.v = 0;
      // il danse (danseOuverteAuTapis) : il se releve d'abord (hauteur-rendu.js), puis `danseT` compte les secondes
      if (j.danseFete) {
        j.danseSol = TAPIS.hauteur;   // (la camera du gros plan monte d'autant, course-3d/camera.ts)
        c.debout = (c.debout || 0) + dt;
        if (c.debout >= LEVER) j.danseT = (j.danseT || 0) + dt;
      }
      // LE JUGE ATTEND QUE LA BARRE SE SOIT TUE : tombee, ou immobile.
      const barreCalme = e.barre.chute ? e.barre.chute.pose : (!e.barre.tremble || e.barre.tremble.t > 0.9);
      if (!e.drapeau && c.t >= 0.7 && barreCalme) {
        e.drapeau = { blanc: e.resultat.franchi, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      // (la danse : l'essai attend sa fin ; le bouton ouvert, il attend un peu plus, et tant que la roue est ouverte ;
      //  une danse choisie part a l'image suivante, au rendu : l'essai l'attend)
      const Gd = SprinterApp.G;
      const danse = j.danseFete ? !!j.danseQuittee || (j.danseT || 0) >= (j.danseFin || j.danseDuree) + 0.6 : null;
      const attend = danse == null && !!Gd.danseOuverte && (!!Gd.danseDemandee || c.t < (Gd.danseChoix ? 20 : FIN_SI_DANSE));
      if (e.drapeau && (danse ?? (!attend && e.drapeau.age >= 2.1)) && !e.finAnnoncee) {
        e.finAnnoncee = true;
        annoncer({ type: 'fin', resultat: e.resultat });
      }
      return;
    }
    case 'dessous': {
      // Il freine, passe sous la barre, s'arrete contre le tapis.
      if (!e.arret) {
        j.v *= Math.exp(-2.2 * dt);
        e.s += j.v * dt;
        j.stride += j.v * dt * (Math.PI / j.strideLength());
        const p = placer(j);
        if (p.x >= BORD_TAPIS - 0.25 || j.v < 0.3) { e.arret = { x: p.x, y: p.y }; j.v = 0; }
      }
      if (e.t >= 1.0 && !e.drapeau) {
        e.drapeau = { blanc: false, age: 0 };
        annoncer({ type: 'marque', resultat: e.resultat });
      }
      if (e.t >= 2.8 && !e.finAnnoncee) { e.finAnnoncee = true; annoncer({ type: 'fin', resultat: e.resultat }); }
      return;
    }
    case 'refus': {
      // il freine fort et s'arrete avant le tapis, sans le toucher
      if (!e.arret) {
        j.v *= Math.exp(-5 * dt);
        const pas_ = Math.min(j.v * dt, Math.max(0, pointe().ecart - 0.05));
        e.s += pas_;
        j.stride += pas_ * (Math.PI / j.strideLength());
        placer(j);
        if (j.v < 0.4 || pas_ <= 0) { e.arret = true; j.v = 0; }
      }
      if (e.t >= 1.2) {
        // retour a la marque : dix secondes pour repartir (au plus ce qu'il restait de sa minute)
        Object.assign(e, essaiNeuf(), { phase: 'attente', horloge: Math.min(e.horloge, RETENTE), refus: (e.refus || 0) + 1 });
        nouveauSauteur();
        rendreLeTempo();
        placerCamera(true);
      }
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

/**
 * De combien le bassin est en avant du centre de masse, vers le tapis. C'est
 * le meme calcul que le repere « bassin » du jeu : le rendu et le verdict
 * parlent du meme corps.
 */
export function bassinRelatif(v, t) {
  const p = CORPS.find((q) => q.cle === 'bassin');
  const r = v.V.rotation(t);
  const { cambre, jambes } = gestes(v, t);
  const lift = p.cambre * cambre + p.jambes * jambes;
  return p.s * Math.sin(r) - lift * Math.cos(r);
}

/** La cambrure et le lancer des jambes a l'instant `t` du vol. */
export function gestes(v, t) {
  const GESTE = 0.08;
  const jambes = v.tJambes == null ? 0 : Math.max(0, Math.min(1, (t - v.tJambes) / GESTE));
  const cambre = v.tCambre == null ? 0 : Math.max(0, Math.min(1, (t - v.tCambre) / GESTE)) * (1 - jambes);
  return { cambre, jambes };
}

/**
 * LE CORPS PASSE LA BARRE, PARTIE PAR PARTIE, EN DIRECT.
 *
 * Chaque image, on regarde quels reperes du corps viennent de passer le plan
 * de la barre, et a quelle hauteur leur dos l'a fait. Ce que le joueur fera
 * plus tard ne change rien a un repere deja passe — c'est donc le verdict
 * exact, et il tombe a l'instant ou on le voit.
 */
function franchissements(v) {
  const H = e.hauteur;
  for (const p of CORPS) {
    if (v.passes[p.cle]) continue;
    const [x, z] = repere(v.V, p, v.t, v.tCambre, v.tJambes);
    const prev = v.prec[p.cle];
    if (x >= 0) {
      const zc = prev ? prev[1] + (z - prev[1]) * (-prev[0]) / Math.max(1e-6, x - prev[0]) : z;
      const marge = zc - RAYON_BARRE - H;
      v.passes[p.cle] = { t: v.t, z: zc, marge };
      toucher(p.cle, marge);
    }
    v.prec[p.cle] = [x, z];
  }
}

/** Un repere du corps passe la barre avec cette marge. */
function toucher(cle, marge) {
  // l'adversaire : le concours a deja dit s'il passe (faireSauterAdversaire) ; s'il echoue, le bassin emporte la barre
  if (e.pilote) { if (e.pilote.passe) return; if (cle === 'bassin') marge = Math.min(marge, -0.05); }
  if (e.barre.chute || marge >= EFFLEURE) return;
  const s = sortDeLaBarre(marge);
  const j = SprinterApp.G.player;
  if (s.tombe) {
    const y = Math.max(BARRE_Y - 1.9, Math.min(BARRE_Y + 1.9, yDe(j)));
    e.barre.chute = {
      par: cle, y, t: 0, pose: false,
      // les deux bouts : celui qui est le plus pres du choc part le premier
      bouts: [0, 1].map((k) => {
        const yb = BARRE_Y + (k ? 1 : -1) * BARRE.longueur / 2;
        const loin = Math.abs(yb - y) / BARRE.longueur;
        return { retard: 0.03 + 0.10 * loin, x: BARRE_X, z: e.hauteur, vx: 1.1 + 0.6 * (1 - loin), vz: 0.4, pose: false };
      }),
    };
    annoncer({ type: 'touche', par: cle, tombe: true });
  } else if (s.tremble) {
    e.barre.tremble = { t: 0, amp: 0.018 + 0.02 * Math.max(0, -marge) / 0.012, y: yDe(j) };
    annoncer({ type: 'touche', par: cle, tombe: false });
  }
}

/** La barre qui tombe : chaque bout quitte son taquet, et retombe sur le tapis. */
function avancerChute(dt) {
  const c = e.barre.chute;
  c.t += dt;
  let poses = 0;
  for (const b of c.bouts) {
    if (c.t < b.retard) continue;
    if (b.pose) { poses++; continue; }
    b.vz -= 9.81 * dt;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    const sol = b.x > BORD_TAPIS ? TAPIS.hauteur + 0.02 : RAYON_BARRE;
    if (b.z <= sol) {
      b.z = sol;
      if (Math.abs(b.vz) > 1.2) { b.vz = -b.vz * 0.25; b.vx *= 0.5; }
      else { b.pose = true; b.vz = 0; b.vx = 0; }
    }
  }
  c.pose = poses === 2;
}

/** Le dos touche le tapis : le saut est fait. */
function receptionner() {
  const j = SprinterApp.G.player;
  const v = e.vol, a = e.appel;
  // Un repere qui n'a jamais passe le plan : le corps retombe sur la barre.
  for (const p of CORPS) if (!v.passes[p.cle]) { v.passes[p.cle] = { t: v.t, z: -1, marge: -1 }; toucher(p.cle, -1); }
  const r = sauter({
    vElan: a.vElan, ecart: a.ecart, angle: a.angle, tCambre: v.tCambre, tJambes: v.tJambes,
    hauteur: e.hauteur, g: e.g, alea: () => 0.5,
  });
  // Le verdict est celui de la piste, pas celui d'un nouveau tirage.
  r.franchi = !e.barre.chute;
  r.tremble = !!e.barre.tremble;
  if (e.barre.chute) r.par = e.barre.chute.par;
  r.raison = r.franchi ? null : 'barre';
  e.resultat = r;
  const x = j.d, y = yDe(j);
  // il glisse d'une vingtaine de centimetres (« il glisse trop », l'auteur, 27/11 : c'etait soixante)
  e.reception = { t: 0, x, y, glisse: [DIR[0] * 0.10 + 0.12, DIR[1] * 0.15], elan: [v.V.vh * DIR[0], v.V.vh * DIR[1]], phi0: v.V.rotation(v.t), bassin0: v.V.z(v.t) };
  e.impact = { x: x + 0.3, y, t: 0 };
  e.phase = 'reception'; e.t = 0;
  SprinterApp.Audio_.sfx && SprinterApp.Audio_.sfx('trip');
  annoncer({ type: 'reception', resultat: r });
}

/** Un essai manque sans saut : le temps, ou passe sous la barre. */
function echec(raison) {
  e.resultat = {
    franchi: false, raison, par: null, hauteur: e.hauteur,
    vElan: e.vHist.length ? vitesseDElan() : 0, ecart: null, angle: null,
  };
}

/* ----------------------------------------------------------- la camera */

/**
 * OU REGARDE LA CAMERA : entre l'athlete et la barre. Au depart, la barre est
 * a vingt metres ; on la montre de loin, l'athlete en bas a droite du cadre,
 * d'autant plus que l'ecran est etroit. A l'appel, on cadre la barre et le
 * tapis ; a la reception, l'athlete sur le tapis, sous la barre.
 */
function viseCamera() {
  const G = SprinterApp.G, j = G.player;
  if (!e || !j) return [BARRE_X, BARRE_Y];
  // LE CADRAGE SE COMPTE A L'ECRAN. Le sautoir est tourne dans le monde
  // (sauts-vue.js) : la droite de l'ecran et son « haut » au sol sont deux
  // directions du sautoir, qu'on retrouve en defaisant la rotation. Un metre
  // pris vers la droite vaut 1,26 metre d'ecran, un metre vers le haut 0,63.
  const m = SprinterApp.scaleM();
  const demi = G.VW / 2 / (m * 1.26), haut = G.VH / m;
  const r = -ROT_VUE;
  const tourne = (a, b) => [a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r)];
  const D = tourne(-Math.SQRT1_2, Math.SQRT1_2), U = tourne(Math.SQRT1_2, Math.SQRT1_2);
  const leve = 0.12 * haut / 0.632;
  const cadre = (x, y, part) => [x + D[0] * part * demi + U[0] * leve, y + D[1] * part * demi + U[1] * leve];
  const x = j.d, y = yDe(j);
  // La barre, et ce qu'il faut voir au-dessus d'elle.
  const barre = cadre(BARRE_X + 0.4, BARRE_Y - 0.3, 0);
  if (e.phase === 'repos' || e.phase === 'attente') return cadre(x, y, 0.42);
  if (e.phase === 'elan') {
    // l'athlete d'abord, la barre a mesure qu'elle approche
    const k = lisse((e.s - L1 * 0.5) / (L1 * 0.5 + L2));
    const a = cadre(x, y, 0.42);
    return [a[0] + (barre[0] - a[0]) * k, a[1] + (barre[1] - a[1]) * k];
  }
  if (e.phase === 'appel' || e.phase === 'vol') return barre;
  if (e.phase === 'reception') return cadre(x, y, 0.05);
  return cadre(x, y, 0.15);
}

function zoomVise() {
  if (!e) return 1;
  switch (e.phase) {
    case 'repos': case 'attente': return 1.25;
    case 'elan': return 1.2 + 0.2 * lisse(e.s / (L1 + L2 + 2));
    case 'appel': return 1.45;
    case 'vol': return 1.42;
    case 'reception': return e.reception.t < 1.2 ? 1.45 : 1.4;
    default: return 1.35;
  }
}

function zoomer(dt) {
  const G = SprinterApp.G;
  const z = G.zoomMode || 1;
  G.zoomMode = z + (zoomVise() - z) * (1 - Math.exp(-2.4 * dt));
}

function placerCamera(net) {
  const G = SprinterApp.G;
  if (net) G.zoomMode = zoomVise();
  const [x, y] = G.viseCamera ? G.viseCamera() : viseCamera();
  G.camX = x; G.camY = y;
}

/* ------------------------------------------------- la jauge des paves */

/**
 * CE QUE MONTRENT LES PAVES, avec la regle de Hurdlers : on agit quand c'est
 * plein. A l'approche de la barre, le pave GAUCHE — le pied d'appel — se
 * remplit vers la bonne distance. Pendant l'impulsion, il monte vers le bon
 * angle : on relache. En l'air, les deux paves montent vers la cambrure ;
 * puis, le pouce tenu, vers le lancer des jambes : on relache.
 */
function jauge() {
  if (!e || e.pilote) return null;   // (un adversaire saute : rien a lire pour le joueur)
  const j = SprinterApp.G.player;
  if (e.phase === 'elan') {
    const p = pointe();
    if (p.ecart > 7) return null;
    const juste = ecartJuste(vitesseDElan(), e.g);
    const d = p.ecart - juste;
    const zone = p.ecart > APPEL_MAXI ? 'plane' : d > 0.35 ? 'bon' : d >= -0.2 ? 'parfait' : d >= -0.45 ? 'bon' : 'hache';
    return { cote: PIED_APPEL, lesDeux: false, part: Math.max(0, Math.min(1, (7 - p.ecart) / (7 - juste))), zone };
  }
  if (e.phase === 'appel') {
    const a = e.appel.angle, o = e.appel.vise.angle;
    const zone = a < o - 6 ? 'plane' : a < o - 2.5 ? 'bon' : a <= o + 2.5 ? 'parfait' : a <= o + 6 ? 'bon' : 'hache';
    return { cote: e.appel.cote, lesDeux: false, part: Math.min(1, (a - ANGLE_MIN) / Math.max(1, o - ANGLE_MIN)), zone };
  }
  if (e.phase === 'vol') {
    const v = e.vol, J = v.justes;
    if (J.cambre == null) return null;
    if (v.tCambre == null) {
      const ec = v.t - J.cambre;
      const zone = ec < -0.07 ? 'accroche' : ec < -0.035 ? 'bon' : ec <= 0.035 ? 'parfait' : ec <= 0.07 ? 'bon' : 'traine';
      return { cote: null, lesDeux: true, part: Math.max(0, Math.min(1, v.t / Math.max(0.05, J.cambre))), zone };
    }
    if (v.tJambes == null) {
      const ec = v.t - J.jambes;
      const zone = ec < -0.07 ? 'accroche' : ec < -0.035 ? 'bon' : ec <= 0.035 ? 'parfait' : ec <= 0.07 ? 'bon' : 'traine';
      const part = (v.t - v.tCambre) / Math.max(0.05, J.jambes - v.tCambre);
      return { cote: v.coteCambre, lesDeux: false, part: Math.max(0, Math.min(1, part)), zone };
    }
    return null;
  }
  void j;
  return null;
}

/** La consigne sous les paves, en clef de traduction. */
function consigne() {
  if (!e || e.pilote) return null;   // (un adversaire saute : rien a lire pour le joueur)
  switch (e.phase) {
    case 'attente': return e.refus ? 'haut_c_repartir' : 'haut_c_partir';
    case 'elan': return pointe().ecart < 7 ? 'haut_c_appel' : 'haut_c_elan';
    case 'appel': return 'haut_c_angle';
    case 'vol':
      if (e.vol.tCambre == null) return 'haut_c_cambre';
      if (e.vol.tJambes == null) return 'haut_c_jambes';
      return null;
    default: return null;
  }
}

/** Les paves se montrent-ils ? Seulement quand on a quelque chose a y faire. */
export function pavesHauteur() {
  if (!e) return true;
  if (e.pilote) return false;
  return e.phase === 'attente' || e.phase === 'elan' || e.phase === 'appel'
    || (e.phase === 'vol' && e.vol.tJambes == null);
}

/** La vitesse juste, pour l'ecran. */
export { VITESSE_JUSTE };
