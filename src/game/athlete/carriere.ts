import { profilGraphique } from './graphismes';
// LA CARRIERE D'ATHLETE — la sauvegarde, et le passage a la piste.
//
// LE MODE SE POSE SUR LE ONE SHOT, comme la Legende et les defis de vedettes
// (legende/legende.ts) : une competition EST un one shot lance par
// `startOneShot` au plateau de son niveau, avec l'etiquette `athlete`. Ce qui
// la distingue tient dans `G.reglagesJoueur` — le corps de l'athlete, que
// buildLevel pose sur le coureur du joueur — et dans l'ecran de fin
// (App.tsx le reconnait a l'etiquette).
//
// CANAL DE TEST SEULEMENT : ce fichier n'est atteint que par les ecrans du
// mode, eux-memes charges a la demande derriere CARRIERE_ATHLETE_OUVERTE.

import { SprinterApp } from '../engine';
import { CARRIERE_ATHLETE_OUVERTE } from '../canal';
import {
  debiterBenbedollars, type Athlete, type Epreuve, COMPETITIONS, NATIONAL, reglages, coutDuDeplacement,
  conclureLaCompetition, finirLaSemaine, noter, declarerForfait, jourCale, datesDesChampionnats, type Resultat,
  faireUneAction, avancer, heureDe, DIMANCHE, payer, tirerLeCorps, BLESSURES,
  type RendezVousReel, type Tour, apresLeTour, autresSeries, billetCourse, HEURE_DU_TOUR, SEMAINES_AVANT_FRANCE, rendezVousAvantFrance,
  conclureLeMeeting, meetingPossible, meetingDe, coutDuMeeting, type Course, enSalle, libelleEpreuve, saisonEnSalle,
  etape, salaireDe, soulager, jourDe, REVEIL, BESOINS_PLEINS, SAISON,
} from './regles';
import { tirerLaSemaine } from './recit';
import { MOTS, dans } from './mots';
import { recapMondial } from '../championnats';
import { lookDe, apparenceDe } from './apparence';
import { laSemainePasse } from './gens';
import { messagesDuReveil, messagesDeCourse, envoyer } from './telephone';
import { certificatRequis } from './sante';
import { suivreAspiration, vieillir, suivreNiveau, nouvelleSemaineXp, suivreFilieres } from './vie';
import { envoyerRecord } from './joueurs';

// L'aperçu illustré utilise un emplacement distinct pour ses essais.
export const DEMO_ILLUSTREE = import.meta.env?.DEV && typeof location !== 'undefined' && location.pathname.endsWith('/tools/ville/apercu.html')
  && new URLSearchParams(location.search).has('illustre');
const CLE = DEMO_ILLUSTREE ? 'sprinter_demo_illustree' : 'sprinter_athlete_v1';

export function charger(): Athlete | null {
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (!d || !d.stats) return null;
    // v1 n'avait pas les departementaux : tout ce qui depasse le scolaire monte d'un cran.
    if (d.v === 1) {
      const cran = (n: number) => (n >= 1 ? n + 1 : n);
      d.niveau = cran(d.niveau);
      for (const p of d.palmares || []) p.niveau = cran(p.niveau);
      d.v = 2;
    }
    // les sauvegardes d'avant la journee : on se reveille un lundi matin
    if (d.jour === undefined) { d.jour = 0; d.heure = 7 * 60; }
    d.nee ??= Date.now();
    return d.v === 2 ? d as Athlete : null;
  } catch { return null; }
}

export function sauver(a: Athlete | null) {
  try {
    if (a) {
      // Un geste sans avance de l'horloge (achat, annulation, départ) doit aussi être daté.
      const stocke = localStorage.getItem(CLE);
      if (JSON.stringify(a) === stocke) return;
      // Sur pagehide, la carte peut encore détenir la copie d'avant la
      // qualification. Ne jamais écraser une révision plus récente du même athlète.
      if (stocke && a.nee != null) {
        try {
          const dernier = JSON.parse(stocke);
          if (dernier?.nee === a.nee && dernier.revisionJeu > (a.revisionJeu ?? 0)) return;
        } catch { /* une sauvegarde illisible peut être remplacée */ }
      }
      const revisionJeu = (a.revisionJeu ?? 0) + 1;
      localStorage.setItem(CLE, JSON.stringify({ ...a, revisionJeu }));
      a.revisionJeu = revisionJeu;
    }
    else localStorage.removeItem(CLE);
  } catch { /* stockage ferme : la carriere vit le temps de la visite */ }
}

/**
 * Faire une action de la journee (regles.ts, ACTIONS). Si elle a tourne la
 * semaine (dormir le dimanche soir), la vie du club tire son evenement.
 */
export function agir(a: Athlete, id: string): null | string {
  const s = a.semaine;
  const r = faireUneAction(a, id);
  if (!r) { siLaSemaineATourne(a, s); suivreFilieres(a); }
  // au reveil, le telephone vibre : le coach, Ines, la famille (telephone.ts)
  if (!r && id === 'dormir') messagesDuReveil(a);
  sauver(a);
  return r;
}

/**
 * Ce qui suit le passage d'une semaine, d'ou qu'il vienne (le coucher du
 * dimanche, minuit passe en ville, le tableau) : les relations retombent,
 * les parents redonnent, la vie du club tire son evenement. `avant` : la
 * semaine d'avant l'action.
 */
export function siLaSemaineATourne(a: Athlete, avant: number, alea: () => number = Math.random) {
  if (a.semaine === avant) return;
  laSemainePasse(a);
  // un anniversaire vient de passer (regles.ts, finirLaSemaine) : apres 30 ans, le corps vieillit
  if (avant % SAISON === 0) vieillir(a);
  suivreAspiration(a);
  suivreNiveau(a);
  suivreFilieres(a);
  nouvelleSemaineXp(a);
  if (!a.evenement) a.evenement = tirerLaSemaine(a, alea);
}

/** Tourner la semaine, tirer son evenement, et ranger. */
export function semaineSuivante(a: Athlete, alea: () => number = Math.random) {
  const s = a.semaine;
  finirLaSemaine(a);
  siLaSemaineATourne(a, s, alea);
  sauver(a);
}

function payerJoursRestants(a: Athlete) {
  if (etape(a) === 'adulte') {
    // du jour ou l'on est jusqu'au vendredi ; la journee deja travaillee ne se repaie pas
    const j = jourDe(a), restants = j < 5 ? 5 - j - (a.cours ? 1 : 0) : 0;
    if (restants > 0) { payer(a, salaireDe(a) * restants, 'Salaire', 'Wages'); a.metier = (a.metier ?? 0) + restants; }
  }
}

export function passerAuDimanche(a: Athlete) {
  if (jourDe(a) === DIMANCHE) return;
  payerJoursRestants(a);
  a.jour = DIMANCHE; a.heure = 540; a.cours = false;
  a.faitAujourdhui = []; a.echauffe = false;
}

/**
 * « Fin de semaine » au tableau : la semaine se passe sans la ville. Ce que la
 * ville aurait donne est donne ici — les nuits pas dormies (usure, fatigue,
 * besoins), et pour un adulte les journees de travail qui restaient — puis la
 * semaine tourne et l'on se reveille lundi.
 */
export function passerLaSemaine(a: Athlete) {
  const nuits = Math.max(0, 7 - (a.nuits || 0));
  soulager(a, nuits * 6);
  // une nuit de 8 h en ville : -0,6 de fatigue par heure (dormir, regles.ts)
  a.fatigue = Math.max(0, a.fatigue - nuits * 8 * 0.6);
  a.besoins = { ...BESOINS_PLEINS };
  payerJoursRestants(a);
  semaineSuivante(a);
  a.jour = 0; a.heure = REVEIL; a.cours = false;
  sauver(a);
}

/* ------------------------------------------- le calendrier du direct */

// L'echelon et la zone des vrais championnats qui comptent pour la carriere :
// la France, l'Europe, le monde (worker/src/championnats.js).
const DIRECT: Record<number, [string, string]> = { 3: ['national', 'FR'], 4: ['continental', 'EU'], 5: ['mondial', 'MONDE'] };
let calendrier: { id: string; echelon: string; zone: string; debut: number }[] | null = null;

/** Relire les championnats annonces et en cours. Hors ligne : on reste aux semaines de jeu. */
export async function chargerCalendrier(): Promise<void> {
  const m = await recapMondial();
  calendrier = m ? [...m.annoncees, ...m.encours].map(l => ({ id: l.edition, echelon: l.echelon, zone: l.zone, debut: l.debut })) : null;
  datesDesChampionnats(COMPETITIONS.flatMap((_, niveau) => {
    const rdv = rendezVousDe(niveau);
    return rdv ? [[niveau, rdv] as [number, RendezVousReel]] : [];
  }));
}

/** Le prochain vrai championnat du niveau `niveau`, ou null. */
export function rendezVousDe(niveau: number): RendezVousReel | null {
  // departementaux et regionaux : deux mois et un mois avant les France (regles.ts)
  if (SEMAINES_AVANT_FRANCE[niveau]) return rendezVousAvantFrance(niveau, rendezVousDe(NATIONAL));
  const z = DIRECT[niveau];
  if (!z || !calendrier) return null;
  const l = calendrier.filter(x => x.echelon === z[0] && x.zone === z[1]).sort((x, y) => x.debut - y.debut)[0];
  return l ? { id: l.id, debut: l.debut } : null;
}

/** Le jour de competition de cet athlete, cale sur le direct quand il y a lieu. */
export function jourDeLAthlete(a: Athlete, maintenant = Date.now()) {
  if (a.tourAttendu?.semaine === a.semaine) return {jour: true, cetteSemaine: true, date: null};
  const c = jourCale(a, rendezVousDe(a.niveau), maintenant);
  // la journee existe : on ne court que le dimanche (sauf un vrai championnat, a sa date)
  if (c.date === null && a.jour !== undefined) return { jour: c.jour && a.jour === DIMANCHE, date: null, cetteSemaine: c.jour };
  return { ...c, cetteSemaine: c.jour };
}

/** Le jour à afficher dans les deux agendas, y compris en championnat en direct. */
export function jourAuProgramme(a: Athlete): number | null {
  const rdv = jourDeLAthlete(a);
  return rdv.jour ? jourDe(a) : rdv.cetteSemaine && !rdv.date ? DIMANCHE : null;
}

/** Un vrai championnat ne se court qu'une fois : on le marque des qu'on part, ou qu'on renonce. */
function marquerLeRendezVous(a: Athlete) {
  const rdv = rendezVousDe(a.niveau);
  if (rdv && jourCale(a, rdv, Date.now()).date !== null) a.rendezVous = rdv.id;
}

/** Declarer forfait au jour de competition, et tourner la semaine. */
export function forfait(a: Athlete) {
  marquerLeRendezVous(a);
  declarerForfait(a);
  // sans journee (anciennes sauvegardes), la semaine tourne ici ; sinon au coucher du dimanche
  if (a.jour === undefined) semaineSuivante(a); else sauver(a);
}

/* --------------------------------------------------- la competition */

/** Ce qu'on garde pendant que la course tourne : `a` est l'objet des ecrans. */
/** `tour` : une course unique, ou serie, demie, finale a partir des France ; `vent` en m/s (null au 400 m). */
let enCourse: { a: Athlete; epreuve: Course; niveau: number; vent: number | null; tour: 'unique' | Tour; meeting?: boolean } | null = null;
/** Rouvrir le tableau de bord de la carriere en revenant a l'accueil. */
let rouvrir = false;

export function aRouvrir(): boolean { const r = rouvrir; rouvrir = false; return r; }
export function demanderReouverture() { rouvrir = true; }

/**
 * Partir a la competition du niveau en cours : payer le deplacement, poser
 * le corps de l'athlete sur le coureur, lancer le one shot. Rend false si le
 * deplacement n'est pas payable (le tableau de bord grise deja le bouton).
 */
export function partirALaCompetition(a: Athlete, epreuve: Epreuve, tour?: 'demie' | 'finale'): boolean {
  if (!CARRIERE_ATHLETE_OUVERTE) return false;
  if (enCourse || a.blessure > 0 || a.activite) return false;
  // qualifie ce dimanche puis sorti avant le tour suivant : on le reprend, sans repayer ni recourir la serie
  const reprise = a.tourAttendu?.semaine === a.semaine ? a.tourAttendu : null;
  if (tour && (tour !== reprise?.tour || epreuve !== reprise.epreuve)) return false;
  if (reprise) { tour = reprise.tour; epreuve = reprise.epreuve; }
  // le tour part : quitte en route, c'est un forfait (rangerLaCourse), pas une reprise
  delete a.tourAttendu;
  if (!tour) {
    const cout = coutDuDeplacement(a, a.niveau);
    if (!jourDeLAthlete(a).jour || certificatRequis(a) || !debiterBenbedollars(a, billetCourse(a, cout).prix)) return false;
    marquerLeRendezVous(a);
  }
  sauver(a);
  const G = SprinterApp.G;
  // le vent du jour (100 et 200 m) : il ne change pas la course — le plafond d'un dixieme
  // vaut aussi pour lui —, il decide seulement si un record est homologue (+2,0 m/s au plus)
  const vent = epreuve === '400' ? null : Math.round((-1.5 + Math.random() * 4.5) * 10) / 10;
  enCourse = { a, epreuve, niveau: a.niveau, vent, tour: tour || (a.niveau >= NATIONAL ? 'serie' : 'unique') };
  G.reglagesJoueur = { ...reglages(a, a.niveau), plateau: COMPETITIONS[a.niveau].chronos || null,
                       renduCarriere: profilGraphique(), titreCarriere: dans(MOTS[COMPETITIONS[a.niveau].cle]),
                       look: lookDe(apparenceDe(a), false) };
  if (!G.surRetourAccueil) G.surRetourAccueil = rangerLaCourse;
  (SprinterApp as any).startOneShot([epreuve], { levelIdx: COMPETITIONS[a.niveau].plateau, etiquette: 'athlete' });
  return true;
}

/** Partir au meeting du dimanche (meetingPossible, regles.ts) : une course unique au plateau du niveau. */
export function partirAuMeeting(a: Athlete, epreuve: Course): boolean {
  if (enCourse || a.activite || !CARRIERE_ATHLETE_OUVERTE || meetingPossible(a, jourDeLAthlete(a).jour)) return false;
  // la salle n'ouvre que l'hiver (regles.ts, saisonEnSalle)
  if (enSalle(epreuve) && !saisonEnSalle(a)) return false;
  if (!debiterBenbedollars(a, billetCourse(a, coutDuMeeting(a)).prix)) return false;
  a.meeting = a.semaine;
  sauver(a);
  const G = SprinterApp.G;
  // en salle, pas de vent
  const vent = epreuve === '400' || enSalle(epreuve) ? null : Math.round((-1.5 + Math.random() * 4.5) * 10) / 10;
  enCourse = { a, epreuve, niveau: a.niveau, vent, tour: 'unique', meeting: true };
  G.reglagesJoueur = { ...reglages(a, a.niveau), plateau: COMPETITIONS[a.niveau].chronos || null,
                       renduCarriere: profilGraphique(), titreCarriere: dans(meetingDe(a, epreuve)), look: lookDe(apparenceDe(a), false) };
  if (!G.surRetourAccueil) G.surRetourAccueil = rangerLaCourse;
  (SprinterApp as any).startOneShot([epreuve], { levelIdx: COMPETITIONS[a.niveau].plateau, etiquette: 'athlete' });
  return true;
}

/**
 * Retirer le corps de l'athlete : rien ne doit suivre le joueur ailleurs.
 * Une course quittee avant l'ecran de fin est un forfait : le deplacement est
 * perdu et la semaine tourne — sinon on la recourait en payant deux fois.
 */
export function rangerLaCourse() {
  const G = SprinterApp.G;
  if (enCourse && !enCourse.meeting) { declarerForfait(enCourse.a); if (enCourse.a.jour === undefined) semaineSuivante(enCourse.a); else sauver(enCourse.a); }
  enCourse = null;
  if (!G) return;
  G.reglagesJoueur = null;
  if (G.surRetourAccueil === rangerLaCourse) G.surRetourAccueil = null;
}

// UNE SEULE FOIS PAR COURSE : l'ecran de fin conclut au montage, et React
// peut monter deux fois. La course se reconnait a son plateau (`G.runners`
// est neuf a chaque construction) — la regle de legende.ts.
let concluPour: unknown = null;
let dernier: Resultat | null = null;

/**
 * Le resultat de la competition qui vient de finir, range UNE fois : place,
 * chrono, prime, qualification, puis la semaine tourne (la competition est
 * le dimanche).
 */
export function conclureLaCourse(a: Athlete): Resultat | null {
  // LE CLASSEMENT DES VRAIS JOUEURS (joueurs.ts) : un record homologue tout neuf part au serveur, avec la
  // trace de la course qui l'a fait. Lus AVANT de conclure : conclure efface la course en cours.
  const G = SprinterApp.G;
  const neuve = !(dernier && G && concluPour === G.runners);
  const ep = enCourse?.epreuve, avant = ep ? a.records?.[ep] : undefined;
  const trace: number[] | null = G ? (G.shotTraces?.[G.shotTraces.length - 1] || G.recTrace || null) : null;
  const r = conclure(a);
  const apres = ep ? a.records?.[ep] : undefined;
  if (r && neuve && (ep === '100' || ep === '200' || ep === '400') && apres !== undefined && apres !== avant) {
    void envoyerRecord(a, ep, apres, trace ? [...trace] : null);
  }
  return r;
}

function conclure(a: Athlete): Resultat | null {
  const G = SprinterApp.G;
  if (dernier && G && concluPour === G.runners) return dernier;
  if (!enCourse || !G) return null;
  const moi = G.player && G.player.finishTime != null ? G.player.finishTime : null;
  const ordre: any[] = G.ranking || [];
  const t = enCourse.tour;
  const dernierRang = t === 'serie' ? 32 : t === 'demie' ? 16 : G.runners.length;
  const place = moi === null ? dernierRang : Math.max(1, ordre.indexOf(G.player) + 1);
  const suite = (() => {
    if (t === 'unique' || moi === null) return null;
    const temps = ordre.map(r => r.finishTime ?? Infinity);
    const graine = (a.nee ?? 0) ^ Math.imul(a.semaine, 7919) ^ (a.niveau << 18)
      ^ Number(enCourse.epreuve) ^ (t === 'demie' ? 0x13579 : 0);
    const bornes = G.reglagesJoueur?.bornesSeries ?? SprinterApp.RACES[enCourse.epreuve].ranges[COMPETITIONS[a.niveau].plateau];
    return apresLeTour(t, place, temps, autresSeries(t, graine, bornes));
  })();
  if (t !== 'unique' && suite && suite.suivant) {
    const vent = enCourse.vent, homologue = vent === null || vent <= 2.0, rec = a.records ||= {};
    const record = homologue && (rec[enCourse.epreuve] === undefined || moi! < rec[enCourse.epreuve]!);
    if (record) rec[enCourse.epreuve] = Math.round(moi! * 100) / 100;
    const corps = tirerLeCorps(a, 'course');
    const blesse = !!corps.blessure;
    const r: Resultat = { niveau: a.niveau, epreuve: enCourse.epreuve, place, chrono: moi, qualifie: false, prime: 0, reputation: 0, sommet: false,
      record, vent, homologue, tour: t, suivant: blesse ? undefined : suite.suivant, auTemps: suite.auTemps, barrage: suite.barrage, blessure: corps.blessure, forfait: blesse || undefined };
    const [nfr, nen] = t === 'serie' ? ['Série', 'Heat'] : ['Demi-finale', 'Semi-final'];
    const [vfr, ven] = suite.suivant === 'demie' ? ['la demi-finale', 'the semi-final'] : ['la finale', 'the final'];
    noter(a, `${nfr} : ${place === 1 ? '1er' : `${place}e`} en ${moi!.toFixed(2)} s — qualifié${suite.auTemps ? ' au temps' : ''} pour ${vfr}.`,
             `${nen}: P${place} in ${moi!.toFixed(2)} s — through to ${ven}${suite.auTemps ? ' on time' : ''}.`);
    // le tour suivant a son heure, celle du dimanche du direct
    avancer(a, Math.max(0, HEURE_DU_TOUR[suite.suivant] - heureDe(a)), { energie: -10 });
    if (blesse) declarerForfait(a);
    else a.tourAttendu = { epreuve: enCourse.epreuve as Epreuve, tour: suite.suivant as 'demie' | 'finale', semaine: a.semaine };
    sauver(a);
    enCourse = null; concluPour = G.runners; dernier = r;
    return r;
  }
  if (enCourse.meeting) {
    const r = conclureLeMeeting(a, enCourse.epreuve, place, moi, enCourse.vent);
    const corps = tirerLeCorps(a, 'course');
    if (corps.blessure) r.blessure = corps.blessure;
    noter(a, `${r.meeting![0]} — ${libelleEpreuve(r.epreuve)} : ${moi === null ? 'faux départ' : `${place === 1 ? '1er' : `${place}e`} en ${moi.toFixed(2)} s`}`,
             `${r.meeting![1]} — ${libelleEpreuve(r.epreuve)}: ${moi === null ? 'false start' : `P${place} in ${moi.toFixed(2)} s`}`);
    avancer(a, Math.max(0, 18 * 60 - heureDe(a)), { energie: -20, hygiene: -30 });
    sauver(a);
    enCourse = null; concluPour = G.runners; dernier = r;
    return r;
  }
  const tour = enCourse.tour;
  const r = conclureLaCompetition(a, enCourse.epreuve as Epreuve, suite ? suite.placeFinale : place, moi, enCourse.vent);
  if (tour !== 'unique') { r.tour = tour; r.barrage = suite?.barrage; }
  messagesDeCourse(a, r);
  suivreAspiration(a);
  suivreNiveau(a);
  suivreFilieres(a);
  // le corps a couru lui aussi : sans echauffement, les ischios en premier
  const corps = tirerLeCorps(a, 'course');
  if (corps.blessure) {
    r.blessure = corps.blessure;
    envoyer(a, 'maman', [`On a vu que tu boitais en sortant… Va voir le médecin du sport.`, `We saw you limping afterwards… Go and see the sports doctor.`]);
  } else if (corps.gene) envoyer(a, a.club ? 'coach' : 'maman', [`${BLESSURES[corps.gene].gene[0]} Fais attention cette semaine.`, `${BLESSURES[corps.gene].gene[1]} Be careful this week.`]);
  const [fr, en] = MOTS[COMPETITIONS[r.niveau].cle];
  noter(a, `${fr} — ${r.epreuve} m : ${moi === null ? 'faux départ' : `${place === 1 ? '1er' : `${place}e`} en ${moi.toFixed(2)} s`}`,
           `${en} — ${r.epreuve} m: ${moi === null ? 'false start' : `P${place} in ${moi.toFixed(2)} s`}`);
  // la competition prend la journee ; la semaine tourne au coucher
  if (a.jour === undefined) semaineSuivante(a);
  else { avancer(a, Math.max(0, 18 * 60 - heureDe(a)), { energie: -25, hygiene: -40 }); sauver(a); }
  enCourse = null;
  concluPour = G.runners;
  dernier = r;
  return r;
}
