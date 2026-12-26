// LA MUSIQUE DU CHAMPIONNAT EN DIRECT — trois morceaux, un par tour.
//
// Ils sont ceux du Championnat de France (national, zone FR) : les autres
// championnats n'ouvrent pas de tour ici et gardent la musique de course
// ordinaire (voir entrerEnDirect dans champ-direct.ts).
//
// Series « Debout », demi-finales « Galop », finale « Feu » : des morceaux
// enregistres (livraison le-stade-bangers-2-allege : sans clap, et une finale
// a deux « HEY! » seulement), et non la synthese de
// `buildRace`. Chacun est ecrit sur l'horloge de la salle
// (worker/src/salle-championnat.js) : l'appel, trois secondes par athlete, le
// silence et le 3-2-1, le pistolet, la course, la ligne, la fin. Le fichier
// n'est donc pas joue d'un bout a l'autre : ce module le suit, bloc par bloc,
// a la date que la salle annonce.
//
//   l'appel        1,5 s avant le premier athlete ;
//   les athletes   un bloc de 3 s chacun. Avec moins de huit presents, on
//                  joue les DERNIERS blocs : la presentation finit toujours
//                  sur le sommet, et le refrain du chœur s'entend toujours ;
//   3-2-1          les 4 s avant le pistolet. Un « HEY! » de tribune tombe sur
//                  chaque bip du jeu (en finale, sur le « 1 » seulement) —
//                  les bips ne sont pas dans la musique ;
//                  AU STARTER (depart-starter.ts), il n'y a plus de 3-2-1 : ses
//                  coups quittent -3, -2, -1 et tombent sur les ordres ;
//   le pistolet    la boucle de course part, avec la clameur de la foule. En
//                  finale, la boucle fait un tour puis monte d'un demi-ton ;
//   la ligne       la fanfare, par-dessus la boucle, au passage du premier ;
//   la fin         la boucle s'arrete au passage du dernier (ou au verdict de
//                  la salle), et l'accord final sonne.
//
// TOUT SE PROGRAMME SUR L'HORLOGE AUDIO. Un bloc lance depuis la boucle
// d'image tomberait a seize millisecondes pres, et deux blocs voisins ne se
// raccorderaient plus. On convertit chaque date de la salle en temps du
// contexte audio, et chaque bloc part a son echantillon.
//
// SON ABSENCE NE CASSE RIEN. Tant que le morceau n'est pas decode,
// `G.musiqueChamp` reste faux et le moteur joue sa musique de course
// ordinaire (voir updateLogic dans engine.ts) : un reseau lent donne un
// championnat avec une autre musique, pas un championnat muet. Arrive en
// retard, le morceau reprend la ou la salle en est.
//
// Le fichier de chaque tour est une planche : tous les blocs bout a bout, un
// seul MP3 (voir tools/musique/championnat-planche.mjs et la table
// musique-championnat.json).

import table from './musique-championnat.json';
import tableSalle from './musique-championnat-salle.json';
import { CDF_OUVERT } from './canal';
import { ENTREE_DU_STARTER } from './depart-starter';

const app = (): any => (globalThis as any).SprinterApp;

/** Le niveau de la musique : celui de `Audio_.gain`, sur lequel les morceaux ont ete regles. */
const NIVEAU = 0.34;
/** Ce que dure la presentation d'un athlete dans le morceau. */
const BLOC_ATHLETE = 3;
/** L'appel precede le premier athlete de ce temps-la. */
const APPEL = 1.5;
/** Le silence et le 3-2-1 : les 4 s avant le pistolet. */
const AVANT_PISTOLET = 4;
/** La boucle de course : huit mesures a quatre temps, dans tous les morceaux. */
const TEMPS_DE_LA_BOUCLE = 32;

/** Quand le starter donne le depart : ses deux ordres, en secondes avant le coup (depart-starter.ts). */
export type Ordres = { duree: number; tenue: number };

type Tour = 'series' | 'demies' | 'finale';
/*
 * LE CHAMPIONNAT EN SALLE A SA MUSIQUE (05/12, canal de test) : « Le Virage »,
 * choisi par l'auteur le 9/11 pour les trois tours (150/160/172 BPM), range a
 * cote du plein air (salle-<tour>.mp3, musique-championnat-salle.json). En
 * production, vite.config.ts ne resout pas ces fichiers et le plein air reste.
 */
type Cle = Tour | `salle-${Tour}`;
type Segment = { debut: number; duree: number; boucle?: boolean };
type Planche = { marqueur: number; segments: Record<string, Segment> };
type Categorie = 'presentation' | 'course' | 'fin';

const URLS: Record<Cle, () => Promise<{ default: string }>> = {
  series: () => import('@/assets/championnat/series.mp3?url'),
  demies: () => import('@/assets/championnat/demies.mp3?url'),
  finale: () => import('@/assets/championnat/finale.mp3?url'),
  'salle-series': () => import('@/assets/championnat/salle-series.mp3?url'),
  'salle-demies': () => import('@/assets/championnat/salle-demies.mp3?url'),
  'salle-finale': () => import('@/assets/championnat/salle-finale.mp3?url'),
};

/** La planche d'un morceau : celle de la salle pour une cle `salle-`. */
function plancheDe(cle: Cle): Planche {
  return cle.startsWith('salle-')
    ? (tableSalle.tours as Record<Tour, Planche>)[cle.slice(6) as Tour]
    : (table.tours as Record<Tour, Planche>)[cle as Tour];
}

/** Le tour d'une phase de championnat. Une phase inconnue prend le morceau des series. */
export function tourDeLaPhase(phase: string): Tour {
  // La course pour la 3e place (phase 'bronze', 21/12) se court sur le morceau de la finale.
  return phase === 'finale' || phase === 'bronze' ? 'finale' : phase === 'demies' ? 'demies' : 'series';
}

/**
 * La duree d'un temps dans la course de ce tour. Lue dans la table et non dans le son : un telephone muet, ou dont le
 * morceau n'est pas arrive, doit donner les ordres au meme instant que les autres.
 */
export function tempsDuTour(phase: string, salle = false): number {
  const tour = tourDeLaPhase(phase);
  return plancheDe(salle && CDF_OUVERT ? `salle-${tour}` : tour).segments.boucle.duree / TEMPS_DE_LA_BOUCLE;
}

const tampons: Partial<Record<Cle, AudioBuffer>> = {};
/** Le decalage mesure au decodage, en secondes (voir `decaler`). */
const decalages: Partial<Record<Cle, number>> = {};
const chargements: Partial<Record<Cle, Promise<boolean>>> = {};

/** Ce que la salle a annonce, en millisecondes de notre horloge. */
type Plan = {
  tour: Cle;
  presentation: { premier: number; n: number } | null;
  pistolet: number | null;
  /** Les ordres du starter ; null quand c'est le 3-2-1 qui donne le depart. */
  ordres: Ordres | null;
  /** Le debut de la musique, a l'appel : fixe au premier depart, garde apres un rappel. */
  appel: number | null;
  ligne: boolean;
  fin: boolean;
  /** Un faux depart a deja eu lieu : le starter est en haut, il n'y a plus d'installation a couvrir. */
  rappele: boolean;
};
let plan: Plan | null = null;
let sortie: GainNode | null = null;
let sons: { src: AudioBufferSourceNode; gain: GainNode; cat: Categorie }[] = [];
let veille: ReturnType<typeof setInterval> | null = null;
/** Ce qui separe la montre de l'horloge audio, en secondes : il ne bouge que si le son a ete suspendu (`ronde`). */
let ecartHorloge = 0;
let muet = false;

function moteur(): any {
  const A = app()?.Audio_;
  return A && A.ok && A.ctx ? A : null;
}

/**
 * Ou le decodeur a pose le debut. Un decodeur MP3 peut garder ou retirer le
 * silence de tete de l'encodeur ; la planche porte un coup de sinus a une
 * date connue, et l'ecart entre ou il est et ou on l'attendait vaut pour tous
 * les blocs.
 */
function decaler(b: AudioBuffer, attendu: number): number {
  const c = b.getChannelData(0);
  const fin = Math.min(c.length, Math.round(b.sampleRate * 0.6));
  for (let i = 0; i < fin; i++) if (Math.abs(c[i]) > 0.25) return i / b.sampleRate - attendu;
  return 0;
}

/**
 * Charger le morceau d'un tour. Appelable autant qu'on veut ; un refus n'est
 * pas retente pour ce tour (un decodage qui echoue echouera encore), et la
 * musique ordinaire tient la course.
 */
export function chargerLeTour(tour: Cle): Promise<boolean> {
  if (tampons[tour]) return Promise.resolve(true);
  const deja = chargements[tour];
  if (deja) return deja;
  const A = moteur();
  // Pas de contexte avant le premier geste : on n'enregistre pas l'echec,
  // l'appel suivant le trouvera ouvert.
  if (!A) return Promise.resolve(false);
  const p = (async () => {
    try {
      const url = (await URLS[tour]()).default;
      const r = await fetch(url);
      if (!r.ok) throw new Error('reponse ' + r.status);
      const octets = await r.arrayBuffer();
      const b: AudioBuffer = await new Promise((ok, ko) => A.ctx.decodeAudioData(octets, ok, ko));
      decalages[tour] = decaler(b, plancheDe(tour).marqueur);
      tampons[tour] = b;
      return true;
    } catch {
      return false;
    }
  })();
  chargements[tour] = p;
  return p;
}

/** Une date de notre horloge, en temps du contexte audio. */
function versAudio(A: any, ms: number): number {
  return A.ctx.currentTime + (ms - Date.now()) / 1000;
}

function segment(nom: string): Segment | null {
  if (!plan) return null;
  return plancheDe(plan.tour).segments[nom] || null;
}

/**
 * Poser un bloc a une date. `de` et `duree` en decoupent un morceau (en
 * secondes dans le bloc) ; une date deja passee fait entrer le bloc la ou il
 * en serait, et un bloc deja fini ne part pas.
 */
function poser(nom: string, quandMs: number, cat: Categorie,
               o: { de?: number; duree?: number; boucle?: boolean; fondu?: number; force?: number } = {}) {
  const A = moteur();
  const b = plan && tampons[plan.tour];
  const s = segment(nom);
  if (!A || !b || !s || !sortie || muet || !A.on) return;
  const maintenant = A.ctx.currentTime;
  let t = versAudio(A, quandMs);
  const de = o.de || 0;
  let dans = de;
  if (t < maintenant) { dans += maintenant - t; t = maintenant; }
  const base = s.debut + (decalages[plan!.tour] || 0);
  const src = A.ctx.createBufferSource();
  src.buffer = b;
  const g = A.ctx.createGain();
  const force = o.force ?? 1; g.gain.value = force;
  src.connect(g); g.connect(sortie);
  if (o.boucle) {
    src.loop = true;
    src.loopStart = base;
    src.loopEnd = base + s.duree;
    src.start(t, base + ((dans % s.duree) + s.duree) % s.duree);
  } else {
    const jusqua = de + (o.duree ?? s.duree - de);
    if (dans >= jusqua) return;
    src.start(t, base + dans, jusqua - dans);
    // Un morceau coupe avant sa fin s'eteint : sa resonance s'arreterait net.
    const f = Math.min(o.fondu || 0, jusqua - dans);
    if (f > 0) {
      const z = t + jusqua - dans;
      g.gain.setValueAtTime(force, z - f);
      g.gain.linearRampToValueAtTime(0, z);
    }
  }
  const son = { src, gain: g, cat };
  sons.push(son);
  src.onended = () => { sons = sons.filter(x => x !== son); };
}

/** Eteindre une categorie de blocs (toutes sans argument), en `fondu` secondes. */
function eteindre(cat?: Categorie, fondu = 0.05) {
  const A = moteur();
  const t = A ? A.ctx.currentTime : 0;
  for (const s of sons) {
    if (cat && s.cat !== cat) continue;
    try {
      s.gain.gain.setValueAtTime(s.gain.gain.value, t);
      s.gain.gain.linearRampToValueAtTime(0, t + fondu);
      s.src.stop(t + fondu + 0.01);
    } catch { /* deja arrete */ }
  }
  sons = sons.filter(s => cat && s.cat !== cat);
}

/**
 * LA MUSIQUE PART A L'APPEL, 29,5 s avant le pistolet, quel que soit le nombre
 * de presents — pour les coureurs comme pour les spectateurs.
 *
 * Elle partait avec la presentation : avec huit presents c'etait juste apres
 * l'appel, avec deux il y avait dix-huit secondes de silence, et un coureur
 * seul n'entendait rien avant le 3-2-1. Le morceau de presentation dure
 * exactement le temps de l'appel au pistolet (1,5 s d'appel, huit blocs de
 * 3 s, puis les 4 s du 3-2-1) : on le joue donc en entier depuis l'appel. Les
 * athletes presentes tombent toujours sur les DERNIERS blocs, comme avant — la
 * salle les place juste avant le 3-2-1.
 *
 * Qui arrive apres l'appel l'entend a l'endroit ou il en est (voir `poser`).
 */
function debutDeLAppel(): number | null {
  if (!plan) return null;
  if (plan.appel != null) return plan.appel;
  if (plan.presentation) {
    const { premier, n } = plan.presentation;
    return premier - (APPEL + Math.max(0, 8 - n) * BLOC_ATHLETE) * 1000;
  }
  if (plan.pistolet != null) {
    return plan.pistolet - (APPEL + 8 * BLOC_ATHLETE + AVANT_PISTOLET) * 1000;
  }
  return null;
}

function programmerLaPresentation() {
  if (!plan) return;
  const debut = debutDeLAppel();
  if (debut == null) return;
  // Deja lancee par le depart, la presentation qui arrive juste apres ne la
  // coupe pas pour la relancer au meme endroit.
  if (plan.appel != null && sons.some(x => x.cat === 'presentation')) return;
  // Fige au premier depart : apres un faux depart, on ne rejoue pas l'appel.
  plan.appel = debut;
  eteindre('presentation', 0.02);
  poser('presentation', debut, 'presentation', { de: 0, duree: APPEL + 8 * BLOC_ATHLETE });
}

/**
 * LA MUSIQUE SUIT LE STARTER (13/12). Le bloc du 3-2-1 frappe a -3, -2 et -1 s : sous un starter qui ne compte plus, il
 * donnait quand meme le decompte, a cote des ordres, et annoncait le coup. On le decoupe :
 *   - la resonance de la presentation, la ou elle etait ;
 *   - le coup du 3 (mineur, pose) sous « a vos marques » ;
 *   - le coup du 1 (la dominante, le plus fort) sous « prets » ;
 *   - puis plus rien jusqu'au pistolet : c'est le silence qui tient les coureurs. Le coup du 2 ne se joue pas.
 * Ces deux coups passent SOUS la voix (13/12, « le a vos marques n'est pas assez marque ») : ils la portent, ils ne la
 * couvrent plus.
 */
const SOUS_LA_VOIX = 0.5;
function programmerLesOrdres(p: number, de: number, o: Ordres) {
  const coup = (dans: number, avant: number, jusqua: number) =>
    poser('presentation', p - avant * 1000, 'course', { de: de + dans, duree: Math.min(1, avant - jusqua), fondu: 0.08, force: SOUS_LA_VOIX });
  poser('presentation', p - AVANT_PISTOLET * 1000, 'course', { de, duree: 0.5, fondu: 0.08 });
  coup(1, o.duree, o.tenue);
  coup(3, o.tenue, 0);
}

/**
 * LA MUSIQUE TIENT PENDANT QUE LE STARTER S'INSTALLE (14/12, l'auteur : « pendant que le starter s'installe, il faut
 * que la musique continue […] ça fait un blanc, ça casse avec le rythme de la musique qui reprend ensuite »). La salle
 * recule le pistolet de treize secondes pour lui, et le morceau de presentation finit avec le dernier athlete : il
 * restait neuf secondes de silence avant « a vos marques ». Les deux derniers blocs d'athletes (quatre mesures a 160)
 * tournent en boucle, sur leur grille. Aucun coup, rien qui annonce le depart.
 * ELLE SE TAIT QUAND IL EST SUR L'ESTRADE (14/12 au soir, l'auteur : « on coupe le son lorsque le juge monte sur
 * l'estrade », apres « cette musique risque de lui voler la vedette »).
 * PUIS DES SON PREMIER PAS (15/12, l'auteur, a qui l'on demandait « en haut ou des qu'il monte ? » en le prevenant que
 * cela rendait le blanc : « oui pour augmenter le niveau de pression »). Il commence a monter 0,35 a 0,75 s apres le
 * dernier nom, moins que le seuil d'une seconde de `tenirLaMusique` : la presentation finit sur le dernier athlete et
 * rien n'est tenu. Il monte, degaine, fait tourner son pistolet et leve le bras dans le silence (8,85 s), et
 * « a vos marques » tombe dedans. La tenue reste pour une entree qui commencerait plus tard.
 */
const BLOCS_TENUS = 2;
const FONDU_DE_TENUE = 0.6;
function tenirLaMusique(jusquaMs: number) {
  const A = moteur();
  const b = plan && tampons[plan.tour];
  const s = segment('presentation');
  if (!A || !b || !s || !sortie || muet || !A.on || plan!.appel == null || plan!.rappele) return;
  const debutMs = plan!.appel + (APPEL + 8 * BLOC_ATHLETE) * 1000;
  if (jusquaMs - debutMs < 1000) return;                // rien a combler (un seul present : le morceau dure deja)
  const t0 = versAudio(A, debutMs), t1 = versAudio(A, jusquaMs), t = Math.max(t0, A.ctx.currentTime);
  if (t1 - t < 0.1) return;
  const long = BLOCS_TENUS * BLOC_ATHLETE;
  const base = s.debut + (decalages[plan!.tour] || 0) + APPEL + (8 - BLOCS_TENUS) * BLOC_ATHLETE;
  const src = A.ctx.createBufferSource();
  src.buffer = b;
  src.loop = true; src.loopStart = base; src.loopEnd = base + long;
  const g = A.ctx.createGain(); g.gain.value = 1;
  src.connect(g); g.connect(sortie);
  src.start(t, base + ((t - t0) % long));               // arrive en retard : la ou la boucle en serait
  g.gain.setValueAtTime(1, Math.max(t, t1 - FONDU_DE_TENUE));
  g.gain.linearRampToValueAtTime(0, t1);
  src.stop(t1 + 0.02);
  const son: (typeof sons)[number] = { src, gain: g, cat: 'course' };
  sons.push(son);
  src.onended = () => { sons = sons.filter(x => x !== son); };
}

/** Les ordres ou le 3-2-1, puis la course au pistolet. */
function programmerLeDepart() {
  if (!plan || plan.pistolet == null) return;
  eteindre('course', 0.02);
  const p = plan.pistolet;
  // Le silence et le 3-2-1 : la fin du bloc de presentation.
  const de = APPEL + 8 * BLOC_ATHLETE;
  if (plan.ordres) {
    const { montee, ouverture } = ENTREE_DU_STARTER;
    tenirLaMusique(p - (plan.ordres.duree + ouverture + montee) * 1000);   // jusqu'a son premier pas sur l'estrade
    programmerLesOrdres(p, de, plan.ordres);
  } else poser('presentation', p - AVANT_PISTOLET * 1000, 'course', { de, duree: AVANT_PISTOLET });
  poser('depart', p, 'course');
  const montee = segment('boucleMontee');
  if (montee) {
    const tour = segment('boucle')!.duree * 1000;
    poser('boucle', p, 'course', { duree: segment('boucle')!.duree });
    poser('boucleMontee', p + tour, 'course', { boucle: true });
  } else {
    poser('boucle', p, 'course', { boucle: true });
  }
}

/** Le premier passe la ligne : la fanfare, par-dessus la boucle. */
function laLigne() {
  if (!plan || plan.ligne) return;
  plan.ligne = true;
  poser('ligne', Date.now(), 'fin');
}

/** Le dernier est arrive, ou la salle a tranche : la boucle se tait, l'accord final. */
function laFin() {
  if (!plan || plan.fin || plan.pistolet == null) return;
  plan.fin = true;
  // En finale, la fin qui suit la boucle montee est dans son ton.
  const monte = !!segment('boucleMontee') && Date.now() >= plan.pistolet + segment('boucle')!.duree * 1000;
  eteindre('course', 0.05);
  poser(monte ? 'finMontee' : 'fin', Date.now(), 'fin');
}

/** Le moteur joue-t-il ce morceau ? Sinon, sa musique ordinaire. */
function signaler() {
  const G = app()?.G;
  if (G) G.musiqueChamp = !!(plan && tampons[plan.tour] && !muet);
}

/** Tout reprendre d'apres le plan : le morceau vient d'arriver, ou le son revient. */
function toutReprogrammer() {
  eteindre(undefined, 0.02);
  signaler();
  if (!plan || !tampons[plan.tour]) return;
  const pistoletPasse = plan.pistolet != null && Date.now() >= plan.pistolet;
  if (!pistoletPasse) programmerLaPresentation();
  if (!plan.fin) programmerLeDepart();
}

/**
 * La ronde : qui a passe la ligne, et le bouton du son. Dix fois par seconde
 * suffit — la ligne et la fin sont des moments de la course, pas des
 * battements.
 */
function ronde() {
  const A = app()?.Audio_;
  const G = app()?.G;
  if (!plan || !A || !G) return;
  const coupe = !A.on;
  if (coupe !== muet) {
    muet = coupe;
    if (muet) { eteindre(undefined, 0.05); signaler(); } else toutReprogrammer();
  }
  // Le jeu passe derriere une autre appli : l'horloge audio s'arrete, celle de la salle non. Au retour, les blocs deja poses
  // sonneraient en retard d'autant, les ordres du starter apres le pistolet. On les repose donc d'apres le plan.
  if (A.ctx.state === 'running') {
    const e = Date.now() / 1000 - A.ctx.currentTime;
    const saut = Math.abs(e - ecartHorloge) > 0.3;
    ecartHorloge = e;
    if (saut && !muet && !plan.ligne && !plan.fin) toutReprogrammer();
  }
  if (plan.pistolet == null || Date.now() < plan.pistolet + 1000 || G.rappel) return;
  const coureurs: any[] = G.runners || [];
  if (!coureurs.length) return;
  if (!plan.ligne && coureurs.some(r => r.finished)) laLigne();
  if (plan.ligne && !plan.fin && coureurs.every(r => r.finished)) laFin();
}

/* ------------------------------------------------------------ l'exterieur */

/** On entre dans la salle d'une serie : le morceau de son tour se charge. */
export function entrerDansLeTour(phase: string, salle = false) {
  arreterLaMusique();
  const A = moteur();
  if (!A) return;
  const tour: Cle = salle && CDF_OUVERT ? `salle-${tourDeLaPhase(phase)}` : tourDeLaPhase(phase);
  plan = { tour, presentation: null, pistolet: null, ordres: null, appel: null, ligne: false, fin: false, rappele: false };
  // UN SEUL TOUR EN MEMOIRE (14/12/2026, perf mobile). Un morceau decode tient ~30 Mo de PCM (80 s, stereo,
  // 48 kHz, float32) — il faut l'AudioBuffer : les blocs se calent a l'echantillon sur l'horloge de la salle, ce
  // qu'un <audio> lu en flux ne sait pas faire. Mais les tours deja courus restaient decodes : series, demies et
  // finale montaient a 90 Mo, le double en passant du plein air a la salle. On n'entre que dans un tour a la
  // fois et rien ne relit un tour quitte : les autres sont rendus. Y revenir le recharge (cache HTTP), et la
  // musique ordinaire tient la course le temps du decodage, comme a la premiere fois.
  for (const k of Object.keys(tampons) as Cle[]) if (k !== tour) { delete tampons[k]; delete decalages[k]; delete chargements[k]; }
  muet = !A.on;
  if (!sortie || sortie.context !== A.ctx) {
    const g: GainNode = A.ctx.createGain();
    g.gain.value = NIVEAU;
    // Sur la sortie commune : le replay l'enregistre avec le reste du jeu.
    g.connect(A.sortie);
    sortie = g;
  }
  ecartHorloge = Date.now() / 1000 - A.ctx.currentTime;
  veille = setInterval(ronde, 100);
  void chargerLeTour(tour).then(ok => { if (ok && plan?.tour === tour) toutReprogrammer(); });
}

/** La salle ouvre la presentation : `dansMs` avant le premier athlete. */
export function presentationAnnoncee(dansMs: number, n: number) {
  if (!plan) return;
  plan.presentation = { premier: Date.now() + dansMs, n };
  programmerLaPresentation();
}

/** La salle annonce le pistolet (au premier depart, ou apres un rappel) ; `ordres` si c'est le starter qui le donne. */
export function pistoletAnnonce(dansMs: number, ordres: Ordres | null = null) {
  if (!plan) return;
  plan.ordres = ordres;
  plan.pistolet = Date.now() + Math.max(0, dansMs);
  plan.ligne = false; plan.fin = false;
  eteindre('fin', 0.05);
  // Le premier depart arrive a l'appel : c'est lui qui lance la musique quand
  // il n'y a pas de presentation (un seul present). Apres un rappel, `appel`
  // est deja fige et deja passe : rien ne se rejoue.
  if (plan.appel == null) programmerLaPresentation();
  programmerLeDepart();
}

/** Faux depart : la musique se tait pendant la scene du rappel. */
export function rappelSiffle() {
  if (!plan) return;
  plan.rappele = true;
  plan.pistolet = null;
  plan.presentation = null;
  eteindre(undefined, 0.12);
}

/** Le verdict de la salle : si l'accord final n'a pas encore sonne, il sonne. */
export function verdictRendu() {
  laFin();
}

/** On quitte la salle. */
export function arreterLaMusique() {
  if (veille) { clearInterval(veille); veille = null; }
  eteindre(undefined, 0.15);
  plan = null;
  signaler();
}
