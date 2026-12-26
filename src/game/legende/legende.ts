// LA CARRIERE LEGENDE — le deroule : sept etapes, une a la fois.
//
// LE MODE SE POSE SUR LE ONE SHOT, il ne s'en fabrique pas un autre — la
// regle de la nuit du molosse et des defis de vedettes (Halloween.tsx,
// vedettes.ts). Une etape EST une course (100, 200 ou 400 m, epreuve.ts) lancee par `startOneShot` dans le stade
// de son lieu ; ce qui la distingue tient dans ce qu'on pose par-dessus : son
// plateau, son boss au chrono fixe, et l'ecran de fin qui decide de la suite.
// Un mode qui aurait pose sa propre boucle de course aurait perdu au passage
// le faux depart, la pause, l'enregistrement de la trace et les records.
//
// LA REGLE EST CELLE DE LA CARRIERE CLASSIQUE. On gagne une etape en passant
// la ligne en tete (G.won, finishRace) ; une etape perdue, et la Legende
// recommence a la plage (OverScreen : « on recourt ? » relance la carriere
// entiere). Recommencer, c'est une nouvelle carriere : le de des lieux roule
// de nouveau.
//
// CE FICHIER NE DESSINE RIEN. Les ecrans vivent dans Legende.tsx, la carte
// entre deux etapes dans carte.ts.

import { SprinterApp, SprinterCore } from '../engine';
import { LEGENDE_OUVERTE, RENDU_3D, EST_TEST } from '../canal';
import { ETAPES, BOSS_HUMAINS, RANG_REUNIS, lieuReuni, type Lieu } from './etapes';
import { epreuveChoisie, type Epreuve } from './epreuve';
import { tirer, tirerLesSept, lieuDe, type Tirage } from './tirage';
import { inscrireLesStades, indexDuLieu, poserLesPartants, DIFFICULTE } from './stades';
import { poserEtape } from './etat';
import { entreeDe, entreeReunie } from './entrees';
import { lointainDe, premierPlanDe, preparerLeLointain } from './decors';
import { legendeAccessible } from './compte';

type Parcours = {
  /** La distance de toute la Legende : on n'en change pas en route. */
  epreuve: Epreuve;
  tirage: Tirage;
  /** Les sept boss qui courent a Dion, du plus rapide au moins rapide ; retires avant chaque depart. */
  sept: Lieu[] | null;
  /** Dion et ces sept-la : le MEME objet tant que le tirage tient (le globe de l'affiche repart quand son lieu change). */
  reuni: Lieu | null;
  /** Le pierre-feuille-ciseaux de Dion (LegendeChifoumi.tsx) : l'etape dont la scene a deja ete vue, -1 sinon. */
  presentee: number;
  /** L'etape en cours, de 0 a 6. */
  rang: number;
  /** L'etape d'ou ce parcours est parti : 0 pour une vraie Legende, plus pour un ESSAI. */
  depuis: number;
  /** Le chrono gagnant de chaque etape deja passee. */
  chronos: number[];
  /** Nom du parcours aupres du serveur des pieces (8 a 64 caracteres). */
  id: string;
  /** Continue achetes en pieces, et pubs regardees, sur ce parcours. */
  continues: number;
  pubs: number;
};

let parcours: Parcours | null = null;

/* --------------------------------------------------- ce qui se garde */

// Une memoire par distance ; le 100 m garde la clef d'avant, et ce que les joueurs y ont deja gagne.
const CLE = 'sprinter_legende_v1';
const cleDe = (e: Epreuve) => (e === '100' ? CLE : `${CLE}_${e}`);

type Memoire = {
  /** La plus loin qu'une Legende soit allee : 0 a 7 (7 = accomplie). */
  plusLoin: number;
  /** Combien de Legendes accomplies. */
  accomplies: number;
  /** Le meilleur chrono gagnant, lieu par lieu. */
  meilleurs: Record<string, number>;
};

/** Ce qui est garde pour une distance ; sans rien dire, celle de la Legende en cours. */
export function memoire(e: Epreuve = epreuveEnCours()): Memoire {
  try {
    const d = JSON.parse(localStorage.getItem(cleDe(e)) || '{}') || {};
    const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
    const meilleurs: Record<string, number> = {};
    if (d.meilleurs && typeof d.meilleurs === 'object') {
      for (const k of Object.keys(d.meilleurs)) { const t = n(d.meilleurs[k]); if (t) meilleurs[k] = t; }
    }
    return { plusLoin: Math.min(ETAPES.length, Math.floor(n(d.plusLoin))), accomplies: Math.floor(n(d.accomplies)), meilleurs };
  } catch {
    return { plusLoin: 0, accomplies: 0, meilleurs: {} };
  }
}

function retenir(m: Memoire, e: Epreuve) {
  try { localStorage.setItem(cleDe(e), JSON.stringify(m)); } catch { /* stockage ferme : la course reste */ }
}

/* ------------------------------------------- l'ouverture, et son forcage */

/** La Legende est-elle ouverte a ce joueur : meritee, ou forcee pour l'essai. */
export function legendeDebloquee(): boolean {
  return LEGENDE_OUVERTE && legendeAccessible();
}

/* --------------------------------------------------- le parcours */

/** Le lieu de l'etape `rang` dans la Legende en cours (ou le premier tirage venu). */
export function lieuDeLEtape(rang: number): Lieu {
  if (parcours && parcours.reuni && rang === RANG_REUNIS) return parcours.reuni;
  return lieuDe(parcours ? parcours.tirage : tirer(() => 0), rang);
}

/**
 * LES SEPT DE DION, tires en arrivant a l'etape et de nouveau a chaque reprise. Ailleurs le boss est celui du tirage de la
 * carriere : une etape reprise garde le sien.
 */
function preparerLesSept(alea: () => number = Math.random) {
  if (!parcours || parcours.rang !== RANG_REUNIS) return;
  parcours.sept = tirerLesSept(alea);
  parcours.reuni = lieuReuni(parcours.sept);
  parcours.presentee = -1;
}

/** Les dix boss humains, et les sept qui courent a Dion (le meneur en dernier). Personne aux autres etapes. */
export function tirageDesBoss(): { candidats: Lieu[]; partants: Lieu[] } {
  if (!parcours || !parcours.sept || parcours.rang !== RANG_REUNIS) return { candidats: [], partants: [] };
  return { candidats: BOSS_HUMAINS, partants: [...parcours.sept].reverse() };
}
/**
 * UNE SEULE SELECTION DANS TOUTE LA LEGENDE (l'auteur, 26/12/2026) : « le seul niveau ou il y a un pierre-feuille-ciseaux,
 * c'est celui ou tu cours contre tous les boss humains en meme temps ». Avant les six autres etapes, rien : l'affiche.
 */
export function tirageAMontrer(): boolean {
  return !!parcours && !!parcours.sept && parcours.rang === RANG_REUNIS && parcours.presentee !== parcours.rang;
}
export function tirageMontre() { if (parcours) parcours.presentee = parcours.rang; }

/** La distance de la Legende en cours, ou celle du panneau quand on n'en court aucune. */
export function epreuveEnCours(): Epreuve { return parcours ? parcours.epreuve : epreuveChoisie(); }

export function rangEnCours(): number { return parcours ? parcours.rang : 0; }
export function parcoursEnCours(): Readonly<Parcours> | null { return parcours; }

/**
 * Une Legende neuve : le de roule pour le national et le mondial, et l'on
 * part de la plage. `depuis` : commencer plus loin — reserve au canal de test,
 * pour essayer une etape sans courir celles d'avant. `epreuve` : la distance de toute la Legende.
 */
export function commencerLaLegende(depuis = 0, alea: () => number = Math.random, epreuve: Epreuve = epreuveChoisie()) {
  if (!LEGENDE_OUVERTE) return;
  // partir plus loin que la plage : canal de test seulement (ouverte a tous le 17/12/2026)
  const d = EST_TEST ? Math.max(0, Math.min(ETAPES.length - 1, Math.floor(depuis) || 0)) : 0;
  parcours = { epreuve, tirage: tirer(alea), sept: null, reuni: null, presentee: -1, rang: d, depuis: d, chronos: [],
               id: nouveauParcours(), continues: 0, pubs: 0 };
  preparerLesSept(alea);
}

/**
 * RECOMMENCER apres une etape perdue. La regle est celle de la carriere
 * classique : une vraie Legende repart de la plage. Un ESSAI (canal de test)
 * repart de l'etape qu'on essayait — sinon il faudrait revenir a l'accueil
 * pour la retenter.
 */
export function recommencerLaLegende(alea: () => number = Math.random) {
  commencerLaLegende(parcours ? parcours.depuis : 0, alea, epreuveEnCours());
}

/** Ce parcours est-il un ESSAI (parti plus loin que la plage) ? Il ne compte pas. */
export function parcoursDEssai(): boolean { return !!parcours && parcours.depuis > 0; }

function nouveauParcours(): string {
  try { if (crypto && crypto.randomUUID) return crypto.randomUUID(); } catch { /* pas de crypto */ }
  return 'l-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

/**
 * LES REPRISES DE LA LEGENDE (3 novembre 2026) : comme la carriere classique,
 * une etape perdue — faux depart compris — se reprend contre des pieces ou une
 * pub (Reprises.tsx), au lieu de repartir de la plage. Le rang ne bouge pas a
 * la defaite : relancer l'etape suffit (lancerLEtape).
 */
export function reprisesDeLaLegende(): { id: string; continues: number; pubs: number } | null {
  return parcours ? { id: parcours.id, continues: parcours.continues, pubs: parcours.pubs } : null;
}
export function recalerLesContinues(n: number) { if (parcours) parcours.continues = n; }
export function reprendreLEtape(parPub: boolean) {
  if (!parcours) return;
  if (parPub) parcours.pubs += 1; else parcours.continues += 1;
  preparerLesSept();
}

/** La duree du plan d'ouverture sur le monument, en secondes. */
export const PLAN_DU_MONUMENT_S = 3.4;

/**
 * Lancer l'etape en cours : la distance choisie, dans le stade de son lieu.
 * Rend false si le stade est introuvable (le moteur n'est pas la).
 */
export function lancerLEtape(): boolean {
  if (!LEGENDE_OUVERTE || !parcours) return false;
  inscrireLesStades();
  const lieu = lieuDeLEtape(parcours.rang);
  const idx = indexDuLieu(lieu);
  if (idx < 0) return false;
  const reunis = !!ETAPES[parcours.rang].reunis;
  if (reunis) poserLesPartants(lieu, parcours.rang);
  const G = SprinterApp.G;
  // Le retour a l'accueil remballe la Legende, par quelque chemin qu'il
  // arrive — le bouton de fin, l'abandon, le retour arriere du telephone.
  // La place n'est prise que si elle est libre (la nuit du molosse et les
  // defis de vedettes s'y posent aussi).
  if (!G.surRetourAccueil) G.surRetourAccueil = rangerLaLegende;
  if (!G.sonDArrivee) G.sonDArrivee = sonDeLArrivee;
  // Le monument du lieu, au loin (decors.ts) : demande avant le pistolet,
  // le decompte attend les images en vol.
  preparerLeLointain(lieu.cle);
  monument = lointainDe(lieu.cle);
  G.lointainEvenement = monument;
  premierPlan = premierPlanDe(lieu.cle);
  G.premierPlanEvenement = premierPlan;
  (SprinterApp as any).startOneShot([parcours.epreuve], { levelIdx: idx, etiquette: 'legende' });
  // LE BOSS ARRIVE AVANT SES BLOCS, A SA MANIERE (game/legende/entrees.ts) :
  // la camera va le chercher (entrerEnBoss, engine.ts), il fait son entree et
  // dit sa replique, puis le decompte part. APRES `startOneShot`, qui vient de
  // construire la course et de remettre `avantDepart` a zero.
  // LE PLAN D'OUVERTURE (06/12/2026, « rends les monuments visibles, l'angle de vue doit etre
  // meilleur ») : la camera tiree au sort cadre souvent la piste de haut, sans un coin de ciel,
  // et le monument du lieu ne se voyait jamais. Comme a la television, l'etape s'ouvre donc
  // sur lui (course-3d/camera.ts), avant que le boss n'entre. La plage de Menole n'en a pas.
  const entree = reunis ? entreeReunie(lieu) : entreeDe(lieu);
  if (RENDU_3D && lieu.cle !== 'menole') entree.attente = PLAN_DU_MONUMENT_S;   // (le dessin 2D n'a pas ce plan)
  G.avantDepart = { reste: 99, t: 0, dit: true, entree };
  // Hors du cadre des la mise en place : on ne doit pas le voir deja a son bloc.
  // (a Dion les sept attendent deja derriere la ligne : la camera passe de l'un a l'autre)
  const lui = reunis ? null : (G.runners || []).find((r: any) => r.name === lieu.boss);
  if (lui) lui.d = -40;
  poserEtape(idx);
  return true;
}

/** La course qui vient de finir est-elle une etape de la Legende ? */
export function etapeEnCours(): boolean {
  const G = SprinterApp.G;
  if (!parcours || !G || G.mode !== 'oneshot') return false;
  return G.levelIdx === indexDuLieu(lieuDeLEtape(parcours.rang));
}

export type Verdict = {
  gagne: boolean;
  /** Le chrono du joueur, null sur faux depart ou abandon. */
  moi: number | null;
  /** Sa place a l'arrivee (1 = premier). */
  place: number;
  boss: string;
  tBoss: number | null;
  rang: number;
  lieu: Lieu;
  /** La Legende vient-elle d'etre accomplie (derniere etape gagnee) ? */
  accomplie: boolean;
};

function lireLArrivee(): Omit<Verdict, 'accomplie'> {
  const G = SprinterApp.G;
  const rang = parcours ? parcours.rang : 0;
  const lieu = lieuDeLEtape(rang);
  const moi = G.player && G.player.finishTime != null ? G.player.finishTime : null;
  const lui = (G.runners || []).find((r: any) => r.name === lieu.boss);
  const ordre: any[] = G.ranking || [];
  const place = Math.max(1, ordre.indexOf(G.player) + 1);
  return { gagne: !!G.won && moi !== null, moi, place, boss: lieu.boss,
           tBoss: lui && lui.finishTime != null ? lui.finishTime : null, rang, lieu };
}

// UNE SEULE FOIS PAR COURSE. L'ecran de fin conclut au montage, et React
// peut monter deux fois (mode strict, retour a l'ecran) : la seconde lecture
// rend le meme verdict sans rien compter de plus. La course se reconnait a
// son plateau — `G.runners` est un tableau neuf a chaque construction.
let concluPour: unknown = null;
let dernierVerdict: Verdict | null = null;

/**
 * Le verdict de l'etape qui vient de finir, range UNE fois (l'ecran de fin
 * l'appelle au montage) : la plus loin, les meilleurs chronos.
 */
export function conclureLEtape(): Verdict {
  const G = SprinterApp.G;
  if (dernierVerdict && G && concluPour === G.runners) return dernierVerdict;
  const v = lireLArrivee();
  const m = memoire();
  const epreuve = epreuveEnCours();
  let accomplie = false;
  // UN ESSAI NE COMPTE PAS (14/11/2026) : parti d'une etape choisie, il n'a
  // pas couru celles d'avant. Il montre le sacre, pour qu'on puisse le voir,
  // mais n'ecrit ni la plus loin, ni les meilleurs chronos, ni « accomplie ».
  if (v.gagne && v.moi !== null && parcours && parcours.depuis > 0) {
    parcours.chronos[v.rang] = v.moi;
    accomplie = v.rang === ETAPES.length - 1;
    concluPour = G ? G.runners : null;
    dernierVerdict = { ...v, accomplie };
    return dernierVerdict;
  }
  if (v.gagne && v.moi !== null && parcours) {
    parcours.chronos[v.rang] = v.moi;
    const prec = m.meilleurs[v.lieu.cle];
    if (!prec || v.moi < prec) m.meilleurs[v.lieu.cle] = v.moi;
    m.plusLoin = Math.max(m.plusLoin, v.rang + 1);
    if (v.rang === ETAPES.length - 1) { accomplie = true; m.accomplies += 1; }
  }
  retenir(m, epreuve);
  concluPour = G ? G.runners : null;
  dernierVerdict = { ...v, accomplie };
  return dernierVerdict;
}

/** Passer a l'etape suivante apres une victoire. Rend false s'il n'y en a plus. */
export function etapeSuivante(): boolean {
  if (!parcours || parcours.rang >= ETAPES.length - 1) return false;
  parcours.rang += 1;
  preparerLesSept();
  return true;
}

/** Le son de l'arrivee : la fanfare en tete, la phrase de defaite sinon. */
function sonDeLArrivee(): string | null {
  if (!etapeEnCours()) return null;
  return lireLArrivee().gagne ? 'fanfare' : 'dirge';
}

/** Ranger la Legende : rien ne doit suivre le joueur dans une course ordinaire. */
/** Le dessin du monument pose dans le moteur pour l'etape en cours. */
let monument: ReturnType<typeof lointainDe> = null;
let premierPlan: ReturnType<typeof premierPlanDe> = null;

export function rangerLaLegende() {
  parcours = null;
  poserEtape(null);
  const G = SprinterApp.G;
  if (!G) return;
  if (G.surRetourAccueil === rangerLaLegende) G.surRetourAccueil = null;
  if (G.sonDArrivee === sonDeLArrivee) G.sonDArrivee = null;
  if (monument && G.lointainEvenement === monument) G.lointainEvenement = null;
  if (premierPlan && G.premierPlanEvenement === premierPlan) G.premierPlanEvenement = null;
  monument = null;
  premierPlan = null;
}

/**
 * Le chrono que le boss de l'etape court, pour l'annoncer avant la course.
 * EN 3D LE MOTEUR CONVERTIT LES ADVERSAIRES (buildLevel, sprinter-app.js :
 * cible x CONVERSION_ADVERSAIRES) : l'affiche annoncait 8,99 s a un boss qui
 * en courait 10,79. On applique ici la meme conversion, lue a la meme table.
 */
export function chronoDuBoss(rang: number, epreuve: Epreuve = epreuveEnCours()): number {
  const echelle = DIFFICULTE[epreuve];
  const base = echelle[Math.max(0, Math.min(echelle.length - 1, rang))].boss;
  const table = RENDU_3D && SprinterCore ? SprinterCore.CONVERSION_ADVERSAIRES : null;
  return base * ((table && table[epreuve]) || 1);
}
