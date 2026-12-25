// UNE SERIE DE CHAMPIONNAT, COURUE EN DIRECT.
//
// Le branchement entre la salle (worker/src/salle-championnat.js) et le
// moteur. C'est le meme travail que LivePanel fait pour le direct — monter la
// piste a la presentation, poser le depart a l'heure annoncee, relayer les
// positions — avec trois differences qui sont tout le championnat :
//
// 1. PERSONNE NE CHOISIT SA PISTE. On entre dans la salle de SA serie, dans
//    son couloir ; la salle sait qui court et qui regarde.
// 2. LE FAUX DEPART EST UN RAPPEL. La salle l'annonce, le moteur joue la scene
//    (rappelChamp), puis tout le monde repart — sauf les fautifs, qui passent
//    spectateurs.
// 3. PAS DE REVANCHE. La course est rangee par la salle ; l'ecran de fin est
//    un tableau d'arrivee, pas le recapitulatif du one shot.
//
// Il vit hors de l'arbre React, comme la presentation : monter la piste fait
// sortir le jeu de l'ecran-titre, et tout ce qui vivait dedans avec lui.

import { useSyncExternalStore } from 'react';
import {
  Salle, type EtatSalle, type Rappel, type Arrivee, type Presentation,
  type MotDirect,
} from './live';
import { poserBulle } from './mot';
import { tousLesBloques } from './moderation';
import { brancherSalle, reinitialiserEnvoi } from './engine';
import { lancerPresentation } from './presentation-directe';
import { niveauDuLieu } from './champ-rejeu';
import { chargerFiches } from './fiches-champ';
import { EPREUVES_EN_SALLE } from './jeux';
import { ouvrirOngletDefi } from './salon-direct';
import {
  entrerDansLeTour, presentationAnnoncee, pistoletAnnonce, rappelSiffle, tempsDuTour,
  verdictRendu, arreterLaMusique,
} from './musique-championnat';
import { auStarter, rythmeDuStarter } from './depart-starter';
import { charger as chargerLeSpectacle, DUREE_SPECTACLE, fermerLeSpectacle, ouvrirLeSpectacle, spectaclePossible } from './spectacle-ouverture';

const SprinterApp: any = (globalThis as any).SprinterApp;

export type EtapeChamp =
  'connexion' | 'attente' | 'echauffement' | 'entree' | 'presentation' | 'course' | 'rappel' | 'fin' | 'erreur';

export type EtatChampDirect = {
  ouvert: boolean;
  etape: EtapeChamp;
  role: 'coureur' | 'spectateur';
  moi: string;
  salle: EtatSalle | null;
  /** Le rappel en cours : sa date de debut chez soi, et si l'on est sorti. */
  rappel: (Rappel & { debut: number; moiSorti: boolean }) | null;
  /** Vrai des qu'on a pris le carton rouge. */
  sorti: boolean;
  resultat: { classement: Arrivee[]; partants: number } | null;
  enregistre: { ok: boolean; erreur: string | null } | null;
  erreur: string | null;
  /**
   * La connexion est tombee et le telephone la reprend tout seul (27/09) :
   * l'ecran le dit au lieu d'afficher « salle fermee ».
   */
  reconnexion: boolean;
  /** Le coureur que la camera suit, en spectateur. */
  suivi: string | null;
  /** La presentation recue, bulles comprises : la salle l'oublie au rappel. */
  presentes: Presentation['ordre'];
  /** Le mot du vainqueur, relaye par la salle. */
  mot: MotDirect | null;
  /** Ma bulle de presentation, telle que le serveur l'a acceptee. */
  bulle: string | null;
  bulleEtat: 'rien' | 'envoi' | 'ok' | 'refus';
  /** Pourquoi la derniere bulle a ete refusee : raison du filtre, ou erreur. */
  bulleRefus: string | null;
  /**
   * Ligne franchie, et le verdict de la salle tarde (ou la connexion est
   * tombee apres l'arrivee) : l'ecran le dit et offre le retour, au lieu de
   * laisser la piste figee (05/12).
   */
  verdictLent: boolean;
  /** Mon chrono, tel qu'envoye a la salle, pour l'ecran d'attente. */
  monChrono: number | null;
  /** Ce qu'annonce l'entree en scene : la competition, la course, mon couloir. */
  annonce: { titre: string; course: string; couloir: number | null } | null;
  /** Une course de meeting (game/meeting.ts) : on y revient, pas au championnat. */
  meeting: boolean;
  /** Le vainqueur d'un meeting pendant qu'il celebre sur la piste ; null ensuite, et le tableau d'arrivee vient. */
  vainqueur: Arrivee | null;
};

const VIDE: EtatChampDirect = {
  ouvert: false, etape: 'connexion', role: 'coureur', moi: '', salle: null,
  rappel: null, sorti: false, resultat: null, enregistre: null, erreur: null, reconnexion: false,
  suivi: null,
  presentes: [],
  mot: null, bulle: null, bulleEtat: 'rien', bulleRefus: null,
  verdictLent: false, monChrono: null, annonce: null, meeting: false, vainqueur: null,
};

let etat: EtatChampDirect = VIDE;
const abonnes = new Set<() => void>();
function publier(p: Partial<EtatChampDirect>) {
  etat = { ...etat, ...p };
  for (const f of abonnes) f();
}

export function lireChampDirect(): EtatChampDirect { return etat; }
export function useChampDirect(): EtatChampDirect {
  return useSyncExternalStore(
    l => { abonnes.add(l); return () => { abonnes.delete(l); }; },
    () => etat, () => etat,
  );
}

let salle: Salle | null = null;
let edition = '';
let epreuve = '100';
let niveau = 4;
/** Le pistolet annonce, dans notre horloge, en attendant la fin de la presentation. */
let cibleDepart: number | null = null;
let dateDepart: number | null = null;
let presEnCours = false;
let minuteurRappel: ReturnType<typeof setTimeout> | null = null;
/** Le lien moteur → salle, gardé pour le rebrancher après un échauffement. */
let lien: Parameters<typeof brancherSalle>[0] = null;
let veilleEchauffement: ReturnType<typeof setInterval> | null = null;
/** La course de la salle ouverte, pour s'y reconnecter. */
let entree: { ed: string; phase: string; course: number } | null = null;
let essaisReconnexion = 0;
let minuteurReconnexion: ReturnType<typeof setTimeout> | null = null;
/** Le verdict attendu apres la ligne : au-dela, l'ecran d'attente s'ouvre. */
const VERDICT_PATIENCE_MS = 12000;
let minuteurVerdict: ReturnType<typeof setTimeout> | null = null;
function guetterLeVerdict(ms: number) {
  publier({ monChrono: ms });
  if (minuteurVerdict) return;
  minuteurVerdict = setTimeout(() => {
    minuteurVerdict = null;
    if (etat.ouvert && !etat.resultat) publier({ verdictLent: true });
  }, VERDICT_PATIENCE_MS);
}
/** Le verrou d'ecran allume : un telephone en veille coupe sa connexion. */
let verrouEcran: any = null;

/** Mon couloir dans la grille de la salle, s'il y en a un. */
function monCouloir(): number | undefined {
  const g = salle?.dernierEtat?.champ?.grille || [];
  return g.find(x => x.cle === salle?.moi)?.couloir;
}

/**
 * Les autres coureurs encore en lice, lus dans la SALLE : ses ecouteurs sont
 * crees une fois, et ce qu'ils captureraient de React daterait de la
 * connexion. Les fautifs n'y sont plus — la salle les a passes en `dq`.
 */
function autres() {
  const s = salle;
  return (s?.dernierEtat?.joueurs || [])
    .filter(j => j.id !== s?.moi && (!j.statut || j.statut === 'engage'))
    .map(j => ({ id: j.id, nom: j.nom, couloir: j.couloir || 0, cible_ms: j.cible_ms }));
}

/**
 * L'ENTREE EN SCENE D'UNE SERIE (13/12, l'auteur : « on ne voit pas la piste qui s'eteint et la mise en scene, c'est
 * directement la piste en noir. J'ai besoin de voir la mise en scene »).
 *
 * L'extinction de la salle dure quatre secondes, et la salle n'en laisse qu'une et demie entre l'appel et le premier
 * nom : sur un telephone, le stade n'avait pas fini de se charger. La piste se monte donc AVANT l'appel, a la fin de
 * la chambre d'appel : la salle allumee vue d'en haut, les plafonniers qui tombent, les neons, puis la plongee vers
 * les blocs — et le premier nom tombe dans le noir. L'heure de l'appel est connue (trente secondes avant le pistolet) :
 * rien ne change ni au serveur ni a l'heure du depart. En retard sur l'appel, la salle attend cinq secondes : la scene
 * part aussitot.
 *
 * Les partants sont poses d'apres la grille (les presents). A l'appel, la piste est remontee avec la liste arretee :
 * c'est elle qui porte les chronos des fictifs.
 */
const SCENE_AVANT_APPEL_MS = 5_500;
/** Sans appel au bout de ce temps, on rend la chambre d'appel plutot que de laisser une piste muette. */
const SCENE_SANS_APPEL_MS = 15_000;
const RETARD_TOLERE_MS = 2 * 60_000;   // (la salle, RETARD_TOLERE_MS : au-dela, la course est manquee)
/**
 * LE SPECTACLE D'OUVERTURE (13/12, l'auteur : « il faut que ce soit un spectacle, que ca reste dans la tete des gens »)
 * prend la place de l'extinction : quarante-trois secondes qui s'achevent sur l'appel (spectacle-ouverture.ts). Six de
 * plus pour charger le stade derriere le rideau.
 */
const RIDEAU_MS = 6_000;
/** La salle appelle cinq secondes apres la connexion quand l'heure de l'appel est deja passee. */
const APPEL_TARDIF_MS = 5_000;
let sceneMontee = false, sceneJouee = false;
let minuteurScene: ReturnType<typeof setTimeout> | null = null;

/** Un partant, tel que le panneau du championnat le connait : la salle, elle, ne dit pas le pays. */
export type PartantDirect = { cle: string; nom: string; couloir: number; pays?: string | null };
let plateau: PartantDirect[] = [];
/** Celui dont on fait le geant : moi si je cours, le premier couloir sinon. */
const vedette = () => plateau.find(p => p.cle === (etat.moi || moiAvantLaSalle)) || [...plateau].sort((a, b) => a.couloir - b.couloir)[0];
let moiAvantLaSalle = '';

function monterLaScene(qui: ReturnType<typeof autres>, finA: number | null) {
  sceneJouee = true;
  const spectacle = spectaclePossible();
  monterLaPiste(qui);
  sceneMontee = true;
  SprinterApp.G.entreeEnScene = {};
  if (spectacle) {
    const v = vedette(), G = SprinterApp.G;
    ouvrirLeSpectacle({
      finA, pays: v?.pays, nom: v?.nom || (G.spectateur ? G.suivi?.name : G.player?.name) || '', serie: etat.annonce?.course || '', passable: finA == null,
      // (championnat accelere : la salle appelle cinq secondes apres mon entree — j'entre donc cinq secondes avant la fin)
      onDepart: finA != null ? undefined : t0 => {
        if (minuteurEntree) clearTimeout(minuteurEntree);
        minuteurEntree = setTimeout(() => { minuteurEntree = null; if (entree && !salle) connecter(); }, Math.max(0, t0 + DUREE_SPECTACLE * 1000 - APPEL_TARDIF_MS - Date.now()));
      },
    });
  }
  publier({ etape: 'entree' });
  const fin = spectacle ? (finA ?? Date.now() + DUREE_SPECTACLE * 1000 + 8_000) : Date.now();
  minuteurScene = setTimeout(() => {
    minuteurScene = null;
    if (etat.etape !== 'entree') return;
    fermerLeSpectacle();
    sceneMontee = false;
    const G = SprinterApp.G;
    G.liveOn = false;
    if (G.state !== 'title' && G.state !== 'open') SprinterApp.goHome();
    publier({ etape: 'attente' });
  }, Math.max(0, fin - Date.now()) + SCENE_SANS_APPEL_MS);
}
let minuteurEntree: ReturnType<typeof setTimeout> | null = null;

function planifierLaScene() {
  const c = etat.salle?.champ;
  if (sceneJouee || !salle || etat.etape !== 'attente' || SprinterApp.G.champNoir !== 'serie' || c?.etat !== 'ouverte' || !c.at) return;
  if (minuteurScene) { clearTimeout(minuteurScene); minuteurScene = null; }
  const pistolet = salle.versLocal(c.at), appel = pistolet - APPEL_AVANT_PISTOLET_MS;
  const avant = spectaclePossible() ? DUREE_SPECTACLE * 1000 + RIDEAU_MS : SCENE_AVANT_APPEL_MS, dans = appel - avant - Date.now();
  if (Date.now() > pistolet + RETARD_TOLERE_MS) return;
  if (dans > 0) { minuteurScene = setTimeout(planifierLaScene, Math.min(dans, 60_000)); return; }
  const presents = (c.grille || []).filter(g => g.present && g.cle !== salle?.moi)
    .map(g => ({ id: g.cle, nom: g.nom, couloir: g.couloir, cible_ms: undefined }));
  const N = SprinterApp.N;
  publier({ annonce: { titre: c.titre, course: N.courseNom(c.phase, c.course, c.courses, c.phaseNom),
                       couloir: salle.role === 'coureur' ? monCouloir() ?? null : null } });
  monterLaScene(presents, Math.max(appel, Date.now() + APPEL_TARDIF_MS));
}
function oublierLaScene() {
  if (minuteurScene) { clearTimeout(minuteurScene); minuteurScene = null; }
  if (minuteurEntree) { clearTimeout(minuteurEntree); minuteurEntree = null; }
  fermerLeSpectacle();
  sceneMontee = sceneJouee = false;
}

/**
 * Monte la piste sans donner le depart : a la presentation, ou au pistolet
 * si la salle n'en annonce pas. Un spectateur n'a pas de coureur : on retire
 * le sien de la piste et la camera suit le premier couloir.
 */
function monterLaPiste(qui = autres()) {
  const G = SprinterApp.G;
  if ((G.state === 'count' || G.state === 'race') && !sceneMontee) return;
  sceneMontee = false;
  const spectateur = salle?.role === 'spectateur';
  SprinterApp.startLive([epreuve], {
    levelIdx: niveau, autres: qui, sansOrdinateur: true, photoFinish: true,
    championnat: true, spectateur, monCouloir: spectateur ? undefined : monCouloir() ?? (salle ? undefined : etat.annonce?.couloir ?? undefined),
  });
  if (spectateur) devenirSpectateur();
}

function devenirSpectateur() {
  const G = SprinterApp.G;
  G.spectateur = true;
  if (G.suivi && !G.runners.includes(G.suivi)) G.suivi = null;   // (la piste remontee a l'appel)
  const i = G.runners.indexOf(G.player);
  if (i >= 0) G.runners.splice(i, 1);
  if (!G.suivi) {
    // Les coureurs en lice : ceux du reseau et les fictifs, par couloir.
    const tous: [string, any][] = [
      ...[...(G.lives || new Map()).entries()].map(([id, g]: any) => [id, g.runner] as [string, any]),
      ...[...(G.fictifs || new Map()).entries()] as [string, any][],
    ].sort((a, b) => a[1].lane - b[1].lane);
    if (tous[0]) { G.suivi = tous[0][1]; publier({ suivi: tous[0][0] }); }
  }
}

/**
 * Les ordres que le starter donnera pour ce coup. La musique se programme des l'annonce, avant que le moteur pose le
 * depart (lancerCourse) : les deux tirent le meme rythme de la meme date.
 */
function ordresDuStarter(departA: number | null | undefined) {
  const G = SprinterApp.G;
  return departA != null && auStarter(G) ? rythmeDuStarter(Infinity, departA, G.tempsMusique) : null;
}

function lancerCourse() {
  const G = SprinterApp.G;
  fermerLeSpectacle();
  if (sceneMontee || (G.state !== 'count' && G.state !== 'race')) monterLaPiste();
  else SprinterApp.majLives(autres());
  const dans = Math.max(0, (cibleDepart ?? Date.now()) - Date.now());
  SprinterApp.liveDepart(dans, dateDepart);
  publier({ etape: 'course' });
}

function ecouteurs() {
  return {
    onEtat: (e: EtatSalle) => {
      essaisReconnexion = 0;
      publier({
        reconnexion: false,
        salle: e, moi: salle?.moi || '', role: salle?.role || 'coureur',
        etape: etat.etape === 'connexion' ? 'attente' : etat.etape,
        // Entre apres le mot, on le lit dans l'etat de la salle.
        ...(e.mot ? { mot: e.mot } : {}),
      });
      // LES FICHES PARTENT DE LA CHAMBRE D'APPEL, pas de la presentation : un
      // athlete y a trois secondes, et sa fiche doit etre la des la premiere.
      // La grille entiere, absents compris — on ne sait pas encore qui sera
      // la a l'appel. Deja demandees, elles ne repartent pas.
      const grille = e.champ?.grille;
      if (edition && grille?.length) void chargerFiches({ edition }, grille.map(g => g.cle));
      const G = SprinterApp.G;
      if (G.liveOn && G.champDirect && (G.state === 'count' || G.state === 'race') && !G.rappel && !sceneMontee) {
        SprinterApp.majLives(autres());
      }
      planifierLaScene();
    },
    onPresentation: (p: Presentation) => {
      // Une reconnexion pendant la presentation la recoit une seconde fois :
      // celle qui tourne continue, on ne la relance pas.
      if (presEnCours) return;
      if (etat.etape === 'echauffement') finirEchauffement();
      presEnCours = true;
      publier({ etape: 'presentation', presentes: p.ordre });
      presentationAnnoncee(p.dansMs, p.ordre.length);
      monterLaPiste();
      lancerPresentation({
        presentation: p,
        recueA: Date.now(),
        moi: salle?.moi || '',
        onTour: () => { /* pas de micro en championnat */ },
        onFini: () => {
          lancerPresentation(null);
          presEnCours = false;
          if (cibleDepart != null) lancerCourse();
        },
        etatVoix: () => ({ micro: false, refuse: false, ouvert: false, connecte: false } as any),
        // Chaque athlete presente avec son palmares, son niveau en duel et
        // son bilan — sur la distance de l'edition.
        fiches: edition ? { edition, epreuve } : undefined,
      });
    },
    onDepart: (dansMs: number, departA: number) => {
      // Meme pistolet recu apres une reconnexion : deja programme.
      if (cibleDepart != null && dateDepart === departA) return;
      if (etat.etape === 'echauffement') finirEchauffement();
      cibleDepart = Date.now() + dansMs;
      dateDepart = departA;
      pistoletAnnonce(dansMs, ordresDuStarter(departA));
      if (!presEnCours) lancerCourse();
    },
    onPos: (id: string, d: number, c?: number) => SprinterApp.liveDistDe(id, d, c),
    onFini: (_n: string, ms: number, abandon: boolean, id?: string) => {
      if (id) SprinterApp.liveFiniDe(id, ms, abandon);
    },
    onRappel: (r: Rappel, dansMs: number | null) => {
      const moiSorti = r.fautifs.some(f => f.id === etat.moi);
      const nouveauPistolet = dansMs == null ? null : Date.now() + dansMs;
      // La musique se tait pendant la scene, et reprend au 3-2-1 du nouveau depart.
      rappelSiffle();
      if (dansMs != null) pistoletAnnonce(dansMs, ordresDuStarter(r.depart_a));
      // L'etat que porte le rappel est deja celui d'apres : les fautifs y sont
      // en `dq`. Sans le republier, l'ecran proposait encore de suivre un
      // coureur qui venait de quitter la piste.
      publier({ etape: 'rappel', rappel: { ...r, debut: Date.now(), moiSorti },
                salle: salle?.dernierEtat || etat.salle,
                sorti: etat.sorti || moiSorti,
                role: moiSorti ? 'spectateur' : etat.role });
      SprinterApp.rappelChamp(r.fautifs.map(f => f.id), moiSorti);
      if (minuteurRappel) clearTimeout(minuteurRappel);
      minuteurRappel = setTimeout(() => {
        minuteurRappel = null;
        const reste = nouveauPistolet == null ? null : Math.max(0, nouveauPistolet - Date.now());
        SprinterApp.finRappelChamp(reste, r.depart_a);
        const G = SprinterApp.G;
        const suivi = G.spectateur && G.suivi
          ? [...(G.lives || new Map()).entries()].find((x: any) => x[1].runner === G.suivi)?.[0]
            || [...(G.fictifs || new Map()).entries()].find((x: any) => x[1] === G.suivi)?.[0]
            || null
          : etat.suivi;
        // La scene est finie : on repart, ou l'on attend le verdict si
        // personne ne repart.
        publier({ etape: etat.resultat ? 'fin' : 'course', rappel: null, suivi });
      }, r.rappel_ms);
    },
    onResultat: (r: any) => {
      verdictRendu();
      if (minuteurVerdict) { clearTimeout(minuteurVerdict); minuteurVerdict = null; }
      publier({ resultat: { classement: r.classement || [], partants: r.partants || 0 },
                vainqueur: celebrer(r.classement || []),
                etape: etat.etape === 'rappel' ? 'rappel' : 'fin' });
    },
    onEnregistre: (ok: boolean, erreur: string | null) => publier({ enregistre: { ok, erreur } }),
    onMot: (mot: MotDirect) => publier({ mot }),
    onFerme: (raison: string) => {
      if (etat.etape === 'fin') return;
      if (reprendre(raison)) return;
      // Tombee apres la ligne : pas « salle fermee » sur une piste figee, mais
      // l'attente du resultat officiel, avec le retour au championnat.
      if (etat.monChrono != null) { publier({ verdictLent: true }); return; }
      publier({ etape: 'erreur', erreur: raison, reconnexion: false });
    },
  };
}

/**
 * Entrer dans la salle d'une serie.
 *
 * @param lieu la cle du stade impose par l'edition, s'il y en a un
 * @param echelon, zone ce que l'edition est : la musique enregistree
 *   (game/musique-championnat.ts) est celle du Championnat de France
 */
export function entrerEnDirect(ed: string, phase: string, course: number,
                               opts: { epreuve: string; lieu?: string | null;
                                       echelon?: string; zone?: string;
                                       /** Les partants de ma course : le pays du geant, et la piste montee avant la salle. */
                                       plateau?: PartantDirect[];
                                       /** Championnat accelere : la course n'attend que moi. */
                                       elleMattend?: { moi: string; titre: string; course: string } | null }) {
  quitterDirect(false);
  // LE SON S'OUVRE DANS LE GESTE, comme sur la page Regarder. Ce clic est le
  // dernier appui avant le pistolet : sans lui, c'etait le PREMIER APPUI DE LA
  // COURSE qui ouvrait l'audio — et `Audio_.init()` fabrique tous les sons du
  // jeu d'un coup (275 ms mesurees sur un Mac, davantage sur un telephone),
  // au coup de pistolet, sous les yeux de tout le monde. Il privait en plus
  // la presentation et le decompte de la voix du starter.
  try { SprinterApp.Audio_.init(); SprinterApp.Audio_.ctx?.resume?.(); } catch { /* sans le son, la course se court */ }
  edition = String(ed || '').toUpperCase();
  epreuve = opts.epreuve || '100';
  niveau = niveauDuLieu(opts.lieu);
  cibleDepart = null; dateDepart = null; presEnCours = false;
  oublierLaScene();
  plateau = opts.plateau || []; moiAvantLaSalle = '';
  // Le morceau du tour se charge des l'entree : la chambre d'appel laisse
  // plusieurs minutes avant la presentation. Il est ecrit pour le Championnat
  // de France ; ailleurs, aucun tour ne s'ouvre, les annonces de la salle ne
  // trouvent rien a programmer, et la course garde sa musique ordinaire.
  if (opts.echelon === 'national' && opts.zone === 'FR') entrerDansLeTour(phase, EPREUVES_EN_SALLE.includes((opts.epreuve || '100') as any));
  else arreterLaMusique();
  // LA COMPETITION DANS LE NOIR (l'auteur, 8/11) : au Championnat de France en salle, la serie s'eteint
  // apres l'entree des athletes, les demies et la finale se courent deja dans le noir (course-3d.ts, tourDuChamp).
  // le starter seul y donne le depart, sans 3, 2, 1 (depart-starter.ts)
  SprinterApp.G.champFrance = opts.echelon === 'national' && opts.zone === 'FR';
  SprinterApp.G.tempsMusique = SprinterApp.G.champFrance ? tempsDuTour(phase, EPREUVES_EN_SALLE.includes(epreuve as any)) : null;
  SprinterApp.G.champNoir = opts.echelon === 'national' && opts.zone === 'FR' && EPREUVES_EN_SALLE.includes(epreuve as any)
    ? (phase === 'series' ? 'serie' : 'noir') : null;
  entree = { ed, phase, course };
  SprinterApp.G.victoirePrevue = opts.echelon === 'meeting' && phase === 'finale';   // (ses gestes se chargent pendant la course)
  essaisReconnexion = 0;
  publier({ ...VIDE, ouvert: true, meeting: opts.echelon === 'meeting' });
  // `publier` : entre apres la course, le mot est a l'ecran avant cette reponse.
  void tousLesBloques().then(() => publier({}));
  void chargerLeSpectacle();
  // LE CHAMPIONNAT ACCELERE : la course part vingt-cinq secondes apres mon entree dans la salle. Le spectacle se joue donc
  // AVANT d'y entrer, et l'on y entre a temps pour que l'appel tombe sur son dernier coup. Une seule fois par course : si
  // je reviens apres avoir quitte, le compte de la salle court deja.
  const a = opts.elleMattend, ici = `${edition}-${phase}-${course}`, place = a && plateau.find(p => p.cle === a.moi);
  if (a && place && SprinterApp.G.champNoir === 'serie' && spectaclePossible() && dejaEntre !== ici) {
    dejaEntre = ici; moiAvantLaSalle = a.moi;
    publier({ annonce: { titre: a.titre, course: a.course, couloir: place.couloir } });
    monterLaScene(plateau.filter(p => p !== place).map(p => ({ id: p.cle, nom: p.nom, couloir: p.couloir, cible_ms: undefined })), null);
  } else connecter();
  garderLEcranAllume();
}
/** La derniere course acceleree dont le spectacle a ete lance. */
let dejaEntre = '';

/** Ouvre (ou rouvre) la connexion a la salle de `entree`. */
function connecter() {
  if (!entree) return;
  const { ed, phase, course } = entree;
  const s = new Salle(`${ed}-${phase}-${course}`, ecouteurs());
  salle = s;
  lien = {
    position: (d: number, c?: number) => s.position(d, c),
    fini: (ms: number) => { s.fini(ms); guetterLeVerdict(ms); },
    fauxDepart: (ms: number) => s.fauxDepart(ms),
  };
  // Pendant l'echauffement, le moteur reste debranche de la salle : il sera
  // rebranche sur la connexion en cours par finirEchauffement.
  if (etat.etape !== 'echauffement') brancherSalle(lien);
  s.connecterChampionnat(ed, phase, course);
}

/**
 * SE RECONNECTER TOUT SEUL (27/09).
 *
 * Le 26/09, une connexion tombee en chambre d'appel — ecran en veille,
 * passage du wifi a la 4G — affichait « salle fermee » et laissait le joueur
 * revenir a la main, parfois trop tard. Avant le pistolet, le telephone
 * reprend donc la connexion de lui-meme, de plus en plus lentement (1, 2, 4,
 * 8 s…), une vingtaine de fois. La salle lui rend son couloir (voir
 * GRACE_APPEL_MS et la reprise de connexion dans salle-championnat.js).
 * Pendant et apres la course, on ne reprend pas : le coureur ne peut plus
 * rentrer dans une course lancee.
 *
 * Rend vrai si une reprise est programmee.
 */
function reprendre(raison: string): boolean {
  if (!entree || raison === 'acces' || raison === 'remplace') return false;
  const avantLaCourse = etat.etape === 'connexion' || etat.etape === 'attente'
    || etat.etape === 'echauffement' || etat.etape === 'entree' || etat.etape === 'presentation';
  if (!avantLaCourse) return false;
  if (minuteurReconnexion) return true;               // deja programmee
  if (essaisReconnexion >= 20) return false;
  const attente = Math.min(8000, 1000 * 2 ** essaisReconnexion);
  essaisReconnexion += 1;
  publier({ reconnexion: true });
  minuteurReconnexion = setTimeout(() => {
    minuteurReconnexion = null;
    if (!entree) return;
    const ancienne = salle;
    if (ancienne) { ancienne.ecouter({}); ancienne.fermer(); }
    connecter();
  }, attente);
  return true;
}

/**
 * LE RETOUR AU PREMIER PLAN. Un telephone qu'on rallume, une appli qu'on
 * rouvre : si la connexion est morte, on la reprend tout de suite plutot que
 * d'attendre le prochain essai, et on rallume le verrou d'ecran.
 */
function auRetour() {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return;
  if (!etat.ouvert || !entree) return;
  garderLEcranAllume();
  if (!salle && minuteurEntree) return;   // (le spectacle se joue : la salle s'ouvrira a son heure)
  if (salle && salle.enVie()) return;
  if (minuteurReconnexion) { clearTimeout(minuteurReconnexion); minuteurReconnexion = null; }
  essaisReconnexion = 0;
  reprendre('fermee');
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', auRetour);

/**
 * L'ECRAN RESTE ALLUME en chambre d'appel : un telephone qui se met en veille
 * coupe sa connexion, et c'etait la premiere cause de joueurs absents a
 * l'appel. Le navigateur relache le verrou quand la page passe en arriere-
 * plan ; il se reprend au retour (auRetour). Sans l'API, rien ne change.
 */
async function garderLEcranAllume() {
  try {
    const wl = (navigator as any).wakeLock;
    if (!wl || (verrouEcran && !verrouEcran.released)) return;
    verrouEcran = await wl.request('screen');
  } catch { /* refuse ou non pris en charge : sans importance */ }
}
function relacherLEcran() {
  try { verrouEcran?.release?.(); } catch { /* deja relache */ }
  verrouEcran = null;
}

/* ----------------------------------------------------------- l'echauffement */

/**
 * S'ECHAUFFER SUR LA PISTE PENDANT L'ATTENTE (demande de l'organisateur, 26/09).
 *
 * Un partant qui attend en chambre d'appel peut courir un 100 m seul, sur la
 * piste du championnat, autant de fois qu'il veut. Rien n'en part : le moteur
 * est DEBRANCHE de la salle le temps de l'echauffement — un faux depart
 * d'echauffement signale a la salle l'y aurait disqualifie, car elle juge les
 * signalements quelle que soit la phase. Il revient en chambre d'appel apres
 * chaque course, et d'office 40 s avant l'appel : la presentation monte la
 * piste du championnat, et ne le ferait pas sur une course en cours.
 */
const FIN_ECHAUFFEMENT_AVANT_APPEL_MS = 40_000;
const APPEL_AVANT_PISTOLET_MS = 29_500;

/** Le temps qui reste avant la fin forcee de l'echauffement, ou null. */
export function resteEchauffement(): number | null {
  const at = etat.salle?.champ?.at;
  if (!salle || !at) return null;
  return salle.versLocal(at) - APPEL_AVANT_PISTOLET_MS - FIN_ECHAUFFEMENT_AVANT_APPEL_MS - Date.now();
}

/** Vrai quand ce joueur peut partir s'echauffer maintenant. */
export function peutSEchauffer(): boolean {
  const r = resteEchauffement();
  return !!salle && etat.role === 'coureur' && etat.salle?.champ?.etat === 'ouverte'
    && etat.etape === 'attente' && r != null && r > 5_000;
}

export function echauffer() {
  if (!peutSEchauffer()) return;
  const G = SprinterApp.G;
  brancherSalle(null);
  G.champDirect = false;
  // L'affichage reste celui du championnat — « TOI » au-dessus de la tete, pas
  // de cerceau au sol — sans que le moteur se croie en course de championnat.
  G.echauffementChamp = true;
  SprinterApp.startLive([epreuve], { levelIdx: niveau, autres: [], sansOrdinateur: true });
  SprinterApp.liveDepart(3000, null);
  publier({ etape: 'echauffement' });
  let finiDepuis: number | null = null;
  if (veilleEchauffement) clearInterval(veilleEchauffement);
  veilleEchauffement = setInterval(() => {
    const r = resteEchauffement();
    if (r == null || r <= 0) { finirEchauffement(); return; }
    // La course d'echauffement est finie (arrivee, faux depart) : on laisse
    // le temps de voir son chrono, puis retour en chambre d'appel.
    const enCourse = G.state === 'count' || G.state === 'race';
    if (enCourse) { finiDepuis = null; return; }
    if (finiDepuis == null) finiDepuis = Date.now();
    else if (Date.now() - finiDepuis > 2_500) finirEchauffement();
  }, 250);
}

export function finirEchauffement() {
  if (veilleEchauffement) { clearInterval(veilleEchauffement); veilleEchauffement = null; }
  if (etat.etape !== 'echauffement') return;
  const G = SprinterApp.G;
  G.liveOn = false;
  G.echauffementChamp = false;
  if (G.state !== 'title' && G.state !== 'open') SprinterApp.goHome();
  if (lien) { brancherSalle(lien); reinitialiserEnvoi(); }
  publier({ etape: 'attente' });
  planifierLaScene();
}

/* ------------------------------------------------------------- la bulle */

/**
 * Poser ma bulle de presentation, pour la phase de cette salle.
 *
 * La reponse peut arriver apres qu'on a quitte la salle, ou qu'on en a
 * rejoint une autre : elle ne s'applique alors a rien.
 */
export async function poserMaBulle(texte: string) {
  const s = salle;
  const c = etat.salle?.champ;
  if (!s || !c) return;
  const t = String(texte || '').trim();
  if (!t) { publier({ bulleEtat: 'refus', bulleRefus: 'vide' }); return; }
  publier({ bulleEtat: 'envoi', bulleRefus: null });
  const r = await poserBulle({ edition: c.edition, phase: c.phase }, t);
  if (salle !== s) return;
  if (r.ok) publier({ bulle: r.texte, bulleEtat: 'ok', bulleRefus: null });
  else publier({ bulleEtat: 'refus', bulleRefus: r.raison || r.erreur || 'refus' });
}

/** Spectateur : suivre ce coureur-la. */
export function suivre(id: string) {
  SprinterApp.suivreCoureurChamp(id);
  publier({ suivi: id });
}

/** Une date de la salle dans notre horloge (pour les comptes a rebours). */
export function versLocal(t: number): number {
  return salle ? salle.versLocal(t) : t;
}

/* --------------------------------------------- le vainqueur d'un meeting */

/**
 * PAS DE PODIUM AU MEETING : LE VAINQUEUR CELEBRE SUR LA PISTE (l'auteur, 25/12/2026).
 *
 * La finale jugee, son vainqueur s'arrete, leve les bras et salue, et la camera passe devant lui
 * (course-3d/danse-victoire.ts lit `G.sceneVictoire`). La salle rend le meme verdict a tous : chacun voit la meme scene
 * au meme moment, le vainqueur, les battus et les spectateurs. Le tableau d'arrivee vient ensuite, tout seul ou au bouton.
 */
const CELEBRATION_MS = 8_000;
/** Tant qu'il freine encore (un telephone lent, le tapis du 60 m en salle), on l'attend ; sans ses gestes, dix secondes. */
const ATTENTE_CELEBRATION_MS = 20_000, SANS_GESTE_MS = 10_000;
let minuteurCelebration: ReturnType<typeof setInterval> | null = null;

function celebrer(classement: Arrivee[]): Arrivee | null {
  if (!etat.meeting || entree?.phase !== 'finale' || etat.etape === 'rappel') return null;
  const v = classement.find(l => l.place === 1 && !l.motif && !l.abandon);
  const G = SprinterApp.G;
  const r = !v ? null : etat.role === 'coureur' && v.id === etat.moi ? G.player
    : G.lives?.get(v.id)?.runner || G.fictifs?.get(v.id);
  if (!v || !r || !G.runners?.includes(r)) return null;   // (il n'est plus sur la piste : le tableau tout de suite)
  G.sceneVictoire = { danseur: r, face: 1 };
  if (minuteurCelebration) clearInterval(minuteurCelebration);
  const debut = Date.now();
  let depuis: number | null = null;
  minuteurCelebration = setInterval(() => {
    const t = Date.now();
    if (depuis == null && r.danseT > 0) depuis = t;
    if (depuis != null ? t - depuis >= CELEBRATION_MS : t - debut >= (r.danseFete ? ATTENTE_CELEBRATION_MS : SANS_GESTE_MS)) finirLaCelebration();
  }, 250);
  return v;
}

/** Le tableau d'arrivee. Le vainqueur continue de saluer derriere. */
export function finirLaCelebration() {
  if (minuteurCelebration) { clearInterval(minuteurCelebration); minuteurCelebration = null; }
  if (etat.vainqueur) publier({ vainqueur: null });
}

/**
 * Quitter la salle. `accueil` ramene le jeu a l'ecran-titre : c'est le cas
 * du bouton ; entrer dans une autre salle ne le demande pas.
 */
export function quitterDirect(accueil = true) {
  if (minuteurRappel) { clearTimeout(minuteurRappel); minuteurRappel = null; }
  if (veilleEchauffement) { clearInterval(veilleEchauffement); veilleEchauffement = null; }
  if (minuteurReconnexion) { clearTimeout(minuteurReconnexion); minuteurReconnexion = null; }
  if (minuteurVerdict) { clearTimeout(minuteurVerdict); minuteurVerdict = null; }
  if (minuteurCelebration) { clearInterval(minuteurCelebration); minuteurCelebration = null; }
  entree = null;
  oublierLaScene();
  relacherLEcran();
  lien = null;
  if (SprinterApp.G) { SprinterApp.G.echauffementChamp = false; SprinterApp.G.champNoir = null; SprinterApp.G.entreeEnScene = null; SprinterApp.G.champFrance = false; SprinterApp.G.tempsMusique = null;
    SprinterApp.G.victoirePrevue = false; SprinterApp.G.sceneVictoire = null; }
  if (salle) {
    const s = salle; salle = null;
    s.ecouter({});
    s.fermer();
  }
  brancherSalle(null);
  lancerPresentation(null);
  arreterLaMusique();
  const etaitOuvert = etat.ouvert;
  publier({ ...VIDE });
  if (accueil && etaitOuvert) {
    const G = SprinterApp.G;
    G.liveOn = false;
    if (G.state !== 'title' && G.state !== 'open') SprinterApp.goHome();
    ouvrirOngletDefi();
  }
}
