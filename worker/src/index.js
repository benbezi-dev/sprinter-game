import { deposerVideo, retirerVideo, purgerVideos, LIMITE_VIDEO } from './tchat-video.js';
import { tribunes, profilPublic } from './tribunes.js';
import { sauts } from './sauts.js';
import { PANNEAUX, panneauxDuMoment, noterVue, bilanPanneau } from './panneaux.js';
import {
  recalculerClassement, maLigne, ETAGES, DIVISIONS, LEGENDE, LP_PAR_PALIER, LP, rangDe,
  ensureDuelTables, duelBoard, appliquerDuel, compterLance,
  mesDisciplines, disciplineValide, DISCIPLINES_SIMPLES,
} from './duels.js';
import {
  poserMot, poserReponse, cleDuPerdant, MAX_TEXTE, idDeDuel, DUEL_DIRECT, purgerVoixDuDirect,
} from './mot.js';
import { nettoyerInsta } from './insta.js';
import { fantomeSauts } from './fantome-sauts.js';
import { reglerDuelSaut, lireDuelSaut, annoncesSauts, accuserSauts, codeDuelSaut, DUEL_SAUT_PUBLIC } from './duel-sauts.js';
export { SalleSauts } from './salle-sauts.js';
export { SalleDirecte } from './salle.js';
export { SalleRelais } from './salle-relais.js';
export { SalleConfrontation } from './salle-confrontation.js';
export { SalleChampionnat } from './salle-championnat.js';
export { Boite } from './boite.js';
export { Presence } from './presence.js';
import { sonner } from './boite.js';
import {
  BAREME as PIECES, COUTS_CONTINUE, PLAFOND_DUELS_PAR_JOUR,
  GAINS_CARRIERE, PLAFOND_CARRIERE_PAR_JOUR, gainDeLEtape, doublerCarriere,
  crediter as crediterPieces, soldeDe, acheterContinue, piecesOuvertes,
} from './pieces.js';
import { identifiantsTurn } from './turn.js';
import { notifierAppareil, notifierAppareils, diagnostiquerAppareil } from './push.js';
import { coupesDe, poserCoupes, CATEGORIES as CATEGORIES_NOTIF } from './notif-reglages.js';
import { notifierRepechages } from './notif-repechages.js';
import { prevenirRecordsBattus, ordreDesDuels, prevenirDepassesAuxDuels } from './depassement.js';
import { cleDiscipline as disciplineDuDuel } from './epreuves.js';
import {
  ensureChampTables, noterPays, choisirPays, imposerPays, demanderPays, demandeDe, demandesEnAttente, traiterDemande, paysEligibles, effectifPays,
  ouvrirNational, ouvrirEchelon, ouvrirCycle, calendrierCycle,
  annoncerEchelon, annoncerCycle, cloturerSelection, cloturerEcheances, courirSansPersonne, engager,
  cloturerAuxHeures, tenirLesExpress,
  prochaineEdition, rangSelection, listeSelection, gelerSelection, attribuerSelection, repondreSelection,
  titresDe, continentDe,
  etatEdition, editionDe, editionsDe, enregistrerCourse, cloturerPhase,
  medaillesDe, palmaresDe, paysDe, listeNations, fichesDe,
  fluxDirect, recapMondial, tableauNations,
  poserMotDeCourse, voixDuMot, poserBulle, moderer, moderation, salleNoireOuverte,
} from './championnats.js';
import { annoncerMeeting, essaiMeeting, repondreMeeting, etatMeeting } from './meetings.js';
import { MEETING_AUTOMATIQUE } from './meetings-config.js';
import { tableauDesNations, figerLaSemaine, EPREUVE_NATIONS } from './nations.js';
import {
  stadeValide, recordsDeLEpreuve, recordsDuJoueur, titresDeLaCourse, paysDuJoueur,
  noterRecordStade, recordDuStade, recordsDesStades,
} from './records-monde.js';
import { fenetre as fenetreNoel, tableau as tableauNoel, fantome as fantomeNoel,
         noterCourse as noterCourseNoel, lancer as lancerNoel } from './noel.js';
import * as noelEq from './noel-equipes.js';
import * as feuDeCamp from './tchat-treve.js';
import { fenetre as fenetreMarques, tableau as tableauMarques, choisirCamp,
         noterCourse as noterCourseMarques, changerEpreuve as changerEpreuveMarques,
         fantome as fantomeMarques, EPREUVES as EPREUVES_MARQUES } from './marques.js';
import { poster as posterTchat, lire as lireTchat, participants as participantsTchat,
         invitables as invitablesTchat, inviter as inviterTchat, mesInvitations,
         signalerMessage as signalerTchat, aimer as aimerTchat, marquerLu as marquerLuTchat,
         posterOfficiel, imiteOfficiel, modifier as modifierTchat, modifierOfficiel as modifierOfficielTchat,
         deposerMotEnPrive, imageDuMessage, epingler as epinglerTchat, nommerCoach,
         AUTEURS_OFFICIELS } from './tchat-marques.js';
import { lireImage as lireImageTchat, preparerImage, servirImage } from './tchat-images.js';
import {
  ensureRelayTables, creerEquipe, repondre, ordonner, mesEquipes,
  classementRelais, enregistrerRelais, equipe as equipeRelais,
  fantomesRelais, fantomeRelais, annuaireRelais, lancerDefi, defisDe,
} from './relais.js';
import {
  noterRecord, recordDuJoueur, recalculerRecords, ligneDuNom, appareilDe, SANS_PARCOURS_MS, estAnonyme,
} from './records.js';
import { noterRefus, refusResume } from './refus.js';
import {
  verifierTrace, vraisemblance, signaler, listerSuspectes,
} from './preuve.js';
import {
  peutSonner, noterEnvoi, noterOuverture, poserRythme, rythmeDe,
  tauxOuverture, raisonsDeNonEnvoi, RYTHMES,
} from './journal.js';
import { mesures } from './mesures.js';
import {
  EPREUVE as OBJ_EPREUVE, EPREUVES_DEFI, epreuvesDefiDe, joueursAServir, creerObjectif, seuilsDe,
  enregistrerTentative, classementObjectifs, texteObjectif, texteResultat,
  ensureObjectifTables, heureLocale, midiDuJour,
} from './objectif.js';
import { directionDe, CLES } from './epreuves.js';
import { faceAFace } from './face-a-face.js';
import {
  ensurePseudoTables, creerDemande, alerterDemande, demandeDuJeton, trancherDemande,
  forcerChangement, etatPseudo, nomReserveParDemande, pageRecap, pageMessage, PREFIXE_PROVISOIRE,
} from './pseudo-demandes.js';
import {
  pseudoRecevable, pseudoInterdit, nomAffichable, PSEUDO_INTERDIT, PSEUDO_A_CHANGER,
} from './pseudo.js';

import {
  verifierAcces, creerAcces, revoquerAcces, rendreAcces, listerAcces, estAdmin,
  estTableau, estTchatOfficiel,
  estOfficielPrives,
} from './acces.js';
import {
  ensureReseauxTables, regarderClassement, regarderDuel, regarderSacre,
  regarderCap, fileDAttente, ecarter, marquerPublie, MOMENTS,
} from './reseaux.js';
import {
  deposerImage, lireImage, oublierImage, envoiPret, publierInstagram,
  ouvrirVideo, chargerVideo, etatConteneur, publierConteneur, FORMATS, diagnostiquer,
  publicationsDuCompte,
} from './instagram-envoi.js';
import {
  programmer, listerProgrammes, annuler as annulerProgramme, relancer as relancerProgramme,
  publierLesProgrammes,
} from './instagram-programme.js';
import {
  inviterEnDirect, mesInvitationsDirectes, trancherInvitation,
} from './direct-invitations.js';
import {
  ouvrirTransfert, utiliserTransfert, demanderRecuperation, etatRecuperation,
  listerRecuperations, trancherRecuperation, estUnCode, COMPTE_JEU,
} from './identite.js';
import { alerterRecuperation } from './courriel.js';
import { versionsDesStores } from './app-version.js';
import { lireInterrupteurs, poserInterrupteur } from './interrupteurs.js';
import { empreinteIp, sousLimite, quotaAtteint, noterCodeRate, purgerLimites } from './limites.js';
import {
  MESSAGE_PLANCHER, sousLePlancher, sousLePlancherTotal, traceIncoherente,
} from './plancher.js';
import { noterVoix, tableauEpreuves, fantomeAAffronter, noterCourseEpreuves } from './duel-epreuves.js';
import { etapeConnue, noterEtape, etapeHalloweenPlausible, noterAppareil, lireTunnel, lireHalloween } from './tunnel.js';
import { noterRevenu, lireRevenus } from './revenus.js';
import { grouper } from './lot.js';
import { PROFIL_MAX_OCTETS, donneesValides, appareilRelie, lireProfil, ecrireProfil } from './profil.js';
import { refusDuRecord, noterRecordAthlete, classementAthletes, EPREUVES_ATHLETE, CATEGORIES_ATHLETE, REGIONS_ATHLETE } from './athletes.js';
import {
  ensureComptage, compterCourse, sourceDeLaVisite, compterArrivee,
  lireComptage, lireSessions, lireArrivees,
} from './comptage.js';
import {
  signaler as signalerMot, bloquer, debloquer, listeBloques, estBanni,
  signalerAuChampionnat, estContenuDeChampionnat,
  nombreEnAttente, listeSignalements, trancher, cleDe, MOTIFS,
} from './moderation.js';

/*
 * TROIS PORTES, OUVERTES — ET CE QUE CELA CONCEDE.
 *
 * Ce que l'application Android change ici, et qu'il vaut mieux ecrire que
 * laisser deviner : le serveur ne distingue pas l'application du site, les
 * deux arrivant sans code d'acces. Ces routes sont donc joignables par qui
 * fabrique la requete a la main. Le partage entre ce qui EXISTE et ce qui se
 * VOIT est cote client seul, fixe a la compilation — `EST_ENVELOPPE` et
 * `RELAIS_OUVERT` dans src/game/canal.ts.
 *
 * On ne pourrait pas faire mieux avec un marqueur porte par le client : un APK
 * se decompresse, un en-tete « secret » y serait public des le premier jour.
 * Mieux vaut une concession explicite qu'une serrure qui s'ouvre elle-meme.
 */

/**
 * La porte du relais : ouverte.
 *
 * Elle a vecu longtemps sous la forme `canal => canal.test` — ouverte sur le
 * canal de test, fermee en production, un seul deploiement servant les deux.
 * Le jour de l'ouverture etant venu, elle renvoie true sans condition, comme
 * il etait prevu. On garde la forme d'une fonction plutot que d'effacer les
 * appels : refermer doit rester l'affaire d'une ligne, et le canal de test
 * reste distinct par sa base, pas par ce qu'il autorise.
 *
 * Consequence assumee : les noms d'equipe de relais deviennent reservables par
 * tout le monde, et un nom appartient a sa composition pour toujours.
 */
const relaisOuvert = () => true;
/**
 * Les championnats : ouverts a la lecture, tenus par la cle a l'ecriture.
 *
 * Cette porte protegeait autre chose que ce qu'elle avait l'air de proteger.
 * Quatre routes de la famille ecrivent — `ouvrir` et `cycle` creent des
 * editions, `course` enregistre des chronos, `cloturer` qualifie et sacre — et
 * aucune ne verifiait a qui elle parlait. Entre gens qui se connaissent, sur
 * le canal de test, cela n'avait pas d'importance ; l'ouvrir telle quelle
 * aurait suffi a fabriquer un champion du Maroc dans la vraie base, ou a
 * cloturer une finale que personne n'a courue, avec une requete a la main.
 *
 * Elles demandent maintenant ADMIN_CLE, comme /duels/recalculer. Ce ne sont
 * pas des routes de joueur : seul le tableau de bord des championnats les
 * appelle, et il porte deja la cle. Ce que voit le jeu — le calendrier, le
 * fil, les titres, sa propre edition — reste ouvert a tous.
 */
const championnatsOuverts = () => true;
/** Le meeting de fin de mois (25/12/2026, l'auteur : « pour test ») : canal de test seulement. */
const meetingsOuverts = (canal) => !!canal.test;

/**
 * Une finale sacre. C'est le moment le plus fort du bareme apres la tete d'un
 * classement : une date, un nom, un titre.
 *
 * Deux chemins y menent — la cloture a la main (`/champ/cloturer`) et celle
 * que la tache planifiee tient a l'heure du calendrier — et ils doivent dire la
 * meme chose au dehors. D'ou une seule fonction, que les deux appellent avec
 * ce que `cloturerPhase` a rendu. Elle ne rend rien pour une phase qui ne
 * sacre pas, et `noter()` refuse d'elle-meme le canal de test.
 */
function signalerSacre(canal, edition, r) {
  if (!r || r.erreur || !r.finale || !r.podium || r.meeting) return null;
  const [or, argent] = r.podium;
  return regarderSacre(canal, {
    id: edition,
    echelon: r.echelon || null,
    pays: r.zone || null,
    epreuve: r.epreuve || null,
    champion: or ? or.nom : null,
    chrono_ms: or ? or.ms : null,
    deuxieme: argent ? argent.nom : null,
    deuxieme_ms: argent ? argent.ms : null,
    partants: Array.isArray(r.classement) ? r.classement.length : null,
  });
}
/**
 * Le mot du vainqueur : ouvert avec les duels, comme annonce.
 *
 * C'est la seule ecriture du jeu ou un joueur produit un contenu qu'un autre
 * lira, et personne ne la relit avant qu'il n'arrive. La porte etait tenue
 * fermee tant que les duels de production l'etaient ; ils s'ouvrent, elle
 * s'ouvre. Le tableau de moderation reste le seul filet — c'est un choix, et
 * il se referme ici en remettant `canal => canal.test`.
 *
 * Ce que la porte de canal ne protegeait PAS, et qui tient sans elle :
 * `poserMot` refuse tout ce qui n'est pas le nom du vainqueur d'une rencontre
 * tranchee, et une seule fois par rencontre ; un banni est arrete a l'entree ;
 * la lecture d'un mot est reservee a son destinataire (`motLisible`) ; le
 * contenu est assaini ; et tout POST hors canal de test passe par le limiteur
 * d'IP ci-dessus, six par minute pour `/duel/mot`. La porte etait une barriere
 * de lancement posee par-dessus cette autorisation, pas l'autorisation.
 */
const motOuvert = () => true;

// Les six epreuves individuelles, tirees de la table des epreuves : ajouter
// une epreuve la-bas l'ouvre ici, et nulle part ailleurs il ne faut y penser.
const ALLOWED_RACES = new Set(CLES);
const MAX_NAME_LEN = 20;
const MIN_TIME_MS = 1000;       // en dessous, forcement invalide
const MAX_TIME_MS = 20 * 60000; // 20 minutes, plafond large
// ATTENTION EN Y TOUCHANT. NO_RUN_MS, plus bas, vaut exactement MAX_TIME_MS,
// et ne franchit donc ce plafond que parce que le test est `>` et non `>=`.
// C'est le cumul sentinelle qu'envoie TOUT record du monde couru hors
// carriere : baisser le plafond d'un millieme referait de chacun d'eux un 400
// silencieux. /submit ne depend plus de cette coincidence — il laisse passer
// la sentinelle explicitement. Les autres routes n'attendent que de vrais
// chronos et gardent le plafond tel quel.
// Un defi porte les traces des courses de son auteur, pour que l'adversaire
// puisse l'affronter en fantome. On plafonne pour qu'un client ne puisse pas
// remplir la base : 6 epreuves, ~13 releves/s, largement de quoi tenir un
// 400 m par epreuve.
const MAX_RACES = 6;
const MAX_TRACE_PTS = 1200;
const TOP_N = 500;
// Jusqu'a quel rang un record arrive sans trace merite d'etre signale. Voir
// « la preuve du record » dans la route /submit.
const RANG_SANS_TRACE_SIGNALE = 10;
// Cumul sentinelle : marque une ligne nee d'un one shot ou d'un defi, sans
// parcours complet derriere. Doit rester identique cote jeu (NO_RUN_MS).
// La valeur vit dans records.js, qui en a besoin pour creer une ligne ne
// portant qu'un record : deux exemplaires du meme nombre finissent toujours
// par diverger d'un chiffre.
const NO_RUN_MS = SANS_PARCOURS_MS;

function cors(resp) {
  resp.headers.set('Access-Control-Allow-Origin', '*');
  resp.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  // TOUS nos en-tetes maison doivent figurer ici, sinon le navigateur bloque
  // la requete AVANT de l'envoyer : un en-tete qui n'est pas « simple »
  // declenche un pre-vol, et le pre-vol refuse ce qui n'est pas annonce.
  //
  // Sans cette ligne, tout le canal de test etait muet depuis un navigateur —
  // et le defaut se cachait bien, la porte d'entree et les WebSockets etant
  // les deux seuls chemins qui n'utilisent pas ces en-tetes.
  //
  // La meme chose s'est reproduite avec `X-Sprinter-Tableau` : ajouter un
  // en-tete sans l'annoncer ici donne une panne qui ne ressemble pas a une
  // panne de CORS — le tableau affichait « serveur injoignable », parce que
  // cote client un pre-vol refuse se presente comme un `fetch` qui echoue,
  // sans statut ni message. Qui ajoute un en-tete ajoute une ligne ici.
  resp.headers.set('Access-Control-Allow-Headers',
                   'Content-Type, X-Sprinter-Test, X-Sprinter-Admin, X-Sprinter-Tableau, X-Sprinter-Tchat, X-D1-Bookmark');

  // Annoncer un en-tete en REPONSE est une deuxieme porte, distincte de celle
  // du dessus, et c'est celle qu'on oublie : sans cette ligne le navigateur
  // recoit bien `X-D1-Bookmark` mais le cache au code du jeu, qui lit `null`
  // et repart sans signet a la requete suivante. La replication tournerait, la
  // coherence non — et l'onglet reseau ne montrerait rien d'anormal, puisque
  // l'en-tete est bel et bien sur le fil. Qui ajoute un en-tete de reponse
  // ajoute une ligne ici.
  // `Date` aussi : c'est le repli de l'heure de l'edition Halloween quand
  // /now ne repond pas (src/game/halloween-horloge.ts). Sans cette ligne le
  // navigateur la cachait, et le repli lisait `null` — hors ligne, toujours.
  resp.headers.set('Access-Control-Expose-Headers', 'X-D1-Bookmark, Date');
  return resp;
}

function json(data, status = 200) {
  return cors(new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  }));
}

/**
 * L'appareil d'un releveur d'un defi : sa tentative, par son nom. Un defi a
 * plusieurs releveurs (12/12) — le plus rapide d'entre eux n'est pas forcement
 * celui qu'on cherche. Repli sur l'ancienne lecture si le nom ne se retrouve pas.
 */
async function appareilDuReleveur(db, code, cleReleveur) {
  const k = String(cleReleveur || '').trim().toLowerCase();
  const a = k ? await db.prepare(
    `SELECT device_id FROM challenge_attempts
      WHERE id = ? AND LOWER(TRIM(name)) = ? ORDER BY created_at DESC LIMIT 1`).bind(code, k).first() : null;
  if (a) return a.device_id;
  const b = await db.prepare(
    `SELECT device_id FROM challenge_attempts WHERE id = ? ORDER BY total_ms ASC LIMIT 1`).bind(code).first();
  return b ? b.device_id : null;
}

function cleanName(raw) {
  const s = String(raw || '').trim().slice(0, MAX_NAME_LEN);
  return s.replace(/[<>]/g, '') || 'Anonyme';
}

/* ------------------------------------------------- les pseudos interdits
   Le filtre lui-meme vit dans pseudo.js. Ici, ce que le worker en fait :
   refuser la reservation, fermer la course a qui porte deja un pseudo
   interdit, et le masquer dans les classements publics.

   Le canal de test n'est pas concerne (decision du 24/11/2026) : tout passe
   par `filtrePseudosActif`, une seule ligne a changer pour l'y etendre. */
export function filtrePseudosActif(canal) {
  return !canal.test;
}

/** Le pays d'un joueur pour le filtre : celui qu'il a choisi ou qu'on a vu,
 *  sinon celui d'ou vient la requete. */
async function paysPourPseudo(db, key, paysRequete) {
  try {
    const r = await db.prepare(`SELECT pays FROM player_pays WHERE name_key = ?`)
      .bind(key).first();
    if (r && r.pays) return r.pays;
  } catch { /* table pas encore creee : pas de pays connu */ }
  return paysRequete || null;
}

/** Ce nom, porte par ce joueur, est-il interdit ? Le test sans pays (toutes
 *  les langues) est un tamis : un nom qu'il laisse passer n'a pas besoin de
 *  la base. */
export async function nomPorteInterdit(db, nom, paysRequete) {
  const propre = String(nom || '').trim();
  if (!propre || propre.toLowerCase() === 'anonyme') return false;
  if (!pseudoInterdit(propre, null, { toutes: true })) return false;
  const pays = await paysPourPseudo(db, propre.toLowerCase(), paysRequete);
  return pseudoInterdit(propre, pays);
}

/** Les routes qui lancent, rejoignent ou enregistrent une partie. */
const ROUTES_JEU = new Set([
  '/submit', '/race', '/challenge', '/challenge/lance', '/challenge/attempt',
  '/challenge/camera', '/objectif/tentative', '/duel-epreuves/course',
  '/live/nouveau', '/etape', '/reprise', '/pieces/etape', '/pieces/doubler',
  '/pieces/continue', '/direct/inviter', '/duel/reponse', '/duel/mot',
  '/athlete/record',
]);
const PREFIXES_JEU = ['/sauts/', '/marques/', '/noel', '/relay/', '/champ/'];
const PREFIXES_SALLES = ['/sauts/direct', '/live/', '/relay/', '/champ/salle/'];

/** Les classements publics, ou un pseudo interdit est masque. */
const ROUTES_MASQUEES = new Set([
  '/sauts/top', '/sauts/arene', '/sauts/records',
  '/leaderboard', '/duels', '/presence', '/record', '/rank',
  '/objectif/classement', '/duel-epreuves', '/marques', '/noel',
  '/noel-equipes', '/noel-equipes/tchat', '/ghost', '/athlete/classement',
  // les detenteurs des records du monde, des continents, des pays et des stades (records-monde.js)
  '/records', '/records/tableau',
]);

function estRouteDeJeu(request, url) {
  const p = url.pathname;
  if (request.method === 'POST') {
    return ROUTES_JEU.has(p) || PREFIXES_JEU.some(x => p.startsWith(x));
  }
  return request.method === 'GET'
    && request.headers.get('Upgrade') === 'websocket'
    && PREFIXES_SALLES.some(x => p.startsWith(x));
}

/**
 * La garde : rend la reponse de refus si la requete lance une partie sous un
 * pseudo interdit, `null` sinon. Le nom vient de l'adresse (`name`, `nom`)
 * ou du corps JSON — lu sur une copie, la route relira l'original.
 */
async function gardePseudo(request, url, db) {
  if (!estRouteDeJeu(request, url) || url.pathname === '/marques/tchat/officiel/video') return null;
  let nom = url.searchParams.get('name') || url.searchParams.get('nom') || '';
  if (!nom && request.method === 'POST') {
    try {
      const b = await request.clone().json();
      nom = (b && (typeof b.name === 'string' ? b.name : b.nom)) || '';
    } catch { nom = ''; }
  }
  if (!nom) return null;
  const paysRequete = request.cf && request.cf.country;
  if (!(await nomPorteInterdit(db, cleanName(nom), paysRequete))) return null;
  return json({ error: 'pseudo a changer', code: PSEUDO_A_CHANGER }, 403);
}

/** Remplace, dans une reponse JSON, chaque nom interdit par le nom masque. */
export function masquerNoms(v) {
  if (Array.isArray(v)) return v.map(masquerNoms);
  if (!v || typeof v !== 'object') return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) {
    // `zone` / `zones` : le nom d'un pays ou d'un continent, tire de la table du serveur (nomZone,
    // championnats.js), jamais d'un joueur. Le masquer changeait « Niger » en « Joueur masqué ».
    if (k === 'zone' || k === 'zones') { o[k] = x; continue; }
    o[k] = (k === 'name' || k === 'nom' || k === 'owner_name') && typeof x === 'string'
      ? nomAffichable(x) : masquerNoms(x);
  }
  return o;
}

async function masquerReponse(reponse) {
  if (!reponse || reponse.status !== 200) return reponse;
  if (!(reponse.headers.get('Content-Type') || '').includes('application/json')) return reponse;
  try {
    const corps = await reponse.clone().json();
    return new Response(JSON.stringify(masquerNoms(corps)), reponse);
  } catch {
    return reponse;
  }
}

function isValidDeviceId(id) {
  return typeof id === 'string' && /^[a-zA-Z0-9-]{8,64}$/.test(id);
}

// Identifiant de defi court et lisible a l'oral : pas de 0/O ni 1/I/L, pour
// qu'on puisse le dicter sans ambiguite.
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function makeCode(n = 6) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  let s = '';
  for (let i = 0; i < n; i++) s += CODE_ALPHABET[b[i] % CODE_ALPHABET.length];
  return s;
}

function validRaces(v) {
  return Array.isArray(v) && v.length > 0 && v.length <= MAX_RACES &&
    v.every(r => ALLOWED_RACES.has(r));
}

// Les traces sont des tableaux d'entiers (decimetres). On les valide et on
// les tronque plutot que de faire confiance au client.
function cleanTrace(t) {
  const arr = [];
  if (!Array.isArray(t)) return arr;
  for (let j = 0; j < t.length && j < MAX_TRACE_PTS; j++) {
    const n = Math.round(Number(t[j]));
    arr.push(Number.isFinite(n) ? Math.max(0, Math.min(60000, n)) : 0);
  }
  return arr;
}
function cleanTraces(v, nRaces) {
  if (!Array.isArray(v)) return null;
  const out = [];
  for (let i = 0; i < nRaces; i++) out.push(cleanTrace(v[i]));
  return out;
}

/**
 * CE QU'UNE COURSE DOIT PRESENTER POUR DEVENIR UN DEFI.
 *
 * Deux routes ecrivent un defi — /challenge, que le joueur declenche en
 * appuyant, et /challenge/camera, que la camera declenche a l'arrivee — et
 * elles n'acceptent evidemment pas deux choses differentes. La validation vit
 * donc ici, une fois. Deux copies auraient diverge, et c'est la copie la plus
 * laxiste qui aurait fait foi : celle qu'un client mal intentionne choisirait.
 *
 * Rend `{ erreur }` a refuser tel quel, ou la course nettoyee.
 */
function courseDuDefi(body) {
  const { device_id, name, races, level_idx, total_ms, splits, traces } = body || {};
  if (!isValidDeviceId(device_id)) return { erreur: 'device_id invalide' };
  if (!validRaces(races)) return { erreur: 'epreuves invalides' };
  const t = Math.round(Number(total_ms));
  if (!Number.isFinite(t) || t < MIN_TIME_MS || t > MAX_TIME_MS) {
    return { erreur: 'temps invalide' };
  }
  // Un defi porte plusieurs epreuves d'affilee : son plancher est la somme de
  // celles qui en ont un (voir plancher.js). Les haies n'en ont pas.
  if (sousLePlancherTotal(races, t)) return { erreur: MESSAGE_PLANCHER };
  const cleanedTraces = cleanTraces(traces, races.length);
  if (!cleanedTraces) return { erreur: 'traces invalides' };
  return {
    deviceId: device_id,
    nom: cleanName(name),
    races,
    lvl: Math.max(0, Math.min(5, Math.round(Number(level_idx)) || 0)),
    t,
    splits: (Array.isArray(splits) ? splits : []).slice(0, races.length)
      .map(v => Math.max(0, Math.round(Number(v)) || 0)),
    traces: cleanedTraces,
  };
}

/** Ecrit la ligne, et rend son code. `lance` dit lequel des deux gestes l'a fait. */
async function ecrireLeDefi(db, c, { target = null, lance = 1 } = {}) {
  const id = makeCode();
  await db.prepare(
    `INSERT INTO challenges (id, created_at, owner_device, owner_name, races, level_idx, total_ms, splits, traces, target_device, lance)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(id, Date.now(), c.deviceId, c.nom, JSON.stringify(c.races),
         c.lvl, c.t, JSON.stringify(c.splits), JSON.stringify(c.traces), target, lance).run();
  return id;
}

// Migration paresseuse : la table scores existe depuis longtemps, on lui
// ajoute les colonnes du fantome au premier passage. ALTER TABLE echoue si la
// colonne est deja la — c'est le cas nominal, on ignore.
// Les tables sont creees a la demande, et on memorise qu'elles le sont pour
// ne pas repayer un CREATE IF NOT EXISTS a chaque requete. Cette memoire est
// tenue PAR BASE : le worker en sert deux — production et test — et un simple
// booleen mentait a la seconde, qui restait sans tables parce que la premiere
// avait deja eteint la migration.
const scoresReady = new WeakSet();
async function ensureScoreGhost(db) {
  if (scoresReady.has(db)) return;
  // La table des scores a longtemps ete creee a la main, au demarrage du
  // projet : le code ne savait que lui ajouter des colonnes. Cela tenait tant
  // qu'il n'y avait qu'une base — sur une base neuve, chaque route qui la
  // touche echouait sans rien dire, l'ALTER TABLE etant deja avale par le
  // try/catch. On la cree donc ici, comme toutes les autres.
  try {
    await db.prepare(`CREATE TABLE IF NOT EXISTS scores (
      device_id TEXT NOT NULL,
      race_key TEXT NOT NULL,
      name TEXT NOT NULL,
      time_ms INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      best_split_ms INTEGER NOT NULL DEFAULT 0,
      trace TEXT,
      trace_ms INTEGER,
      PRIMARY KEY (device_id, race_key)
    )`).run();
  } catch (e) { /* deja la */ }
  for (const sql of [
    `ALTER TABLE scores ADD COLUMN trace TEXT`,
    `ALTER TABLE scores ADD COLUMN trace_ms INTEGER`,
  ]) {
    try { await db.prepare(sql).run(); } catch (e) { /* colonne deja presente */ }
  }
  scoresReady.add(db);
}

// Le TOP 500 classe le meilleur chrono realise sur UNE course, pas le cumul
// du parcours : c'est le temps que l'on compare naturellement d'un joueur a
// l'autre. Le cumul reste renvoye, mais a titre indicatif.
// Les lignes a best_split_ms = 0 datent d'avant l'enregistrement du chrono
// par course : sans chrono, pas de classement — sinon elles trusteraient la
// premiere place avec un 0,00 s.
//
// `id` est le rowid : un identifiant opaque qui permet de defier une ligne du
// tableau sans jamais exposer le device_id de son proprietaire. `has_ghost`
// dit si la course est rejouable en fantome.
// Une entree par joueur, pas par appareil. Un meme joueur qui joue sur son
// telephone et son ordinateur creait autant de lignes : le tableau se
// remplissait de ses propres tentatives. On regroupe donc sur le nom et on ne
// garde que son meilleur chrono.
//
// GROUP BY avec MIN() : SQLite garantit que les colonnes nues proviennent de
// la ligne qui porte le minimum. L'identifiant renvoye est donc bien celui de
// la meilleure course — c'est elle qu'on defie, et son fantome qu'on affronte.
//
// `by` decide sur quoi porte le regroupement : le classement par course se
// resume au meilleur chrono d'une course, celui des parcours au meilleur
// cumul. Regrouper une fois pour les deux donnerait un cumul qui n'est pas le
// meilleur du joueur.
async function getLeaderboard(db, race, by = 'race') {
  // La colonne insta vient de la table des joueurs, et cette table peut ne pas
  // avoir encore recu sa migration. Sans cette ligne, le classement entier
  // repond 500 au premier deploiement — c'est deja arrive avec la colonne des
  // traces, on ne le refait pas.
  await ensurePlayerTables(db);
  const col = by === 'run' ? 'time_ms' : 'best_split_ms';
  const garde = by === 'run'
    ? `time_ms > 0 AND time_ms < ${NO_RUN_MS}`
    : `best_split_ms > 0`;
  const { results } = await db.prepare(
    `SELECT s.rowid AS id, s.name, s.time_ms, s.best_split_ms, s.updated_at,
            MIN(s.${col}) AS _min,
            (s.trace IS NOT NULL AND length(s.trace) > 2) AS has_ghost,
            p.insta AS insta
       FROM scores s
       LEFT JOIN players p ON p.name_key = lower(trim(s.name))
      WHERE s.race_key = ? AND ${garde.replace(/\b(time_ms|best_split_ms)\b/g, 's.$1')}
      GROUP BY lower(trim(s.name))
      ORDER BY _min ASC LIMIT ${TOP_N}`
  ).bind(race).all();
  return (results || []).map(({ _min, ...r }) => ({ ...r, has_ghost: !!r.has_ghost }));
}

// Le rang se compte en joueurs devant soi, pas en lignes : sans cela, un
// joueur present sur trois appareils occuperait trois places et repousserait
// tout le monde vers le bas.
async function getRank(db, race, splitMs) {
  const row = await db.prepare(
    `SELECT COUNT(*) AS n FROM (
       SELECT MIN(best_split_ms) AS m FROM scores
        WHERE race_key = ? AND best_split_ms > 0
        GROUP BY lower(trim(name))
     ) WHERE m < ?`
  ).bind(race, splitMs).first();
  return (row?.n || 0) + 1;
}

// Une ligne par appareil et par jour : un meme visiteur qui revient dix fois
// dans la journee compte pour dix passages mais un seul visiteur. Rien de
// nominatif n'est stocke, seulement l'identifiant anonyme deja utilise par le
// classement.
const visitsReady = new WeakSet();
async function ensureVisitTable(db) {
  if (visitsReady.has(db)) return;
  // L'index sert aux premiers pas (tunnel.js) : sans lui, chercher les visites
  // d'un appareil relit toute la table, 13 millions de lignes par requete.
  await db.batch([db.prepare(`CREATE TABLE IF NOT EXISTS visits (
    day TEXT NOT NULL,
    device_id TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 1,
    last_at INTEGER NOT NULL,
    PRIMARY KEY (day, device_id)
  )`),
  db.prepare(`CREATE INDEX IF NOT EXISTS visits_appareil ON visits (device_id, day)`)]);
  visitsReady.add(db);
}

// Le bouton RECOMMENCER, compte comme les visites : une ligne par appareil et
// par jour, rien de nominatif. Le jeu ne l'instrumentait pas — sans ce
// compteur, personne ne pouvait dire combien de fois une course est relancee,
// ni si le raccourci sert. Meme forme que `visits` pour que le tableau les
// lise de la meme facon.
const reprisesReady = new WeakSet();
async function ensureRepriseTable(db) {
  if (reprisesReady.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS reprises (
    day TEXT NOT NULL,
    device_id TEXT NOT NULL,
    hits INTEGER NOT NULL DEFAULT 1,
    last_at INTEGER NOT NULL,
    PRIMARY KEY (day, device_id)
  )`).run();
  reprisesReady.add(db);
}

// Un defi peut viser quelqu'un en particulier. La colonne est ajoutee apres
// coup sur une table qui existe deja, d'ou la migration paresseuse.
const targetReady = new WeakSet();
async function ensureChallengeTarget(db) {
  if (targetReady.has(db)) return;
  try { await db.prepare(`ALTER TABLE challenges ADD COLUMN target_device TEXT`).run(); }
  catch (e) { /* colonne deja presente */ }
  targetReady.add(db);
}

/**
 * UN DEFI, PLUSIEURS DESTINATAIRES (09/11).
 *
 * `target_device` ne garde qu'un appareil ; on le laisse porter le premier —
 * les statistiques et les anciens clients le lisent — et les autres vont ici.
 * La boite de reception lit les deux. Un seul code pour tous : chacun court
 * contre le meme fantome, et le compteur des defis lances ne compte qu'un defi.
 */
const MAX_CIBLES_DEFI = 50;
const ciblesReady = new WeakSet();
async function ensureChallengeCibles(db) {
  if (ciblesReady.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS challenge_cibles (
    id TEXT NOT NULL, device_id TEXT NOT NULL, PRIMARY KEY (id, device_id))`).run();
  await db.prepare(`CREATE INDEX IF NOT EXISTS idx_challenge_cibles_device
    ON challenge_cibles(device_id)`).run();
  ciblesReady.add(db);
}

/**
 * Les appareils vises par `target_score_ids` (lignes du TOP 500) et
 * `target_names` (noms du classement des duels, qui n'ont pas d'identifiant de
 * score). Un nom se retrouve par ses appareils relies, sinon par sa derniere
 * ligne de score. Jamais soi-meme ; un appareil n'apparait qu'une fois.
 */
async function ciblesDuDefi(db, body, deviceId) {
  const ids = (Array.isArray(body?.target_score_ids) ? body.target_score_ids : [])
    .map(v => Math.round(Number(v))).filter(v => Number.isFinite(v) && v > 0);
  const noms = (Array.isArray(body?.target_names) ? body.target_names : [])
    .map(n => String(n || '').trim()).filter(Boolean);
  const vus = new Set([deviceId]), cibles = [];
  const ajouter = (device, nom) => {
    if (!device || vus.has(device) || cibles.length >= MAX_CIBLES_DEFI) return;
    vus.add(device); cibles.push({ device, nom });
  };
  for (const sid of [...new Set(ids)].slice(0, MAX_CIBLES_DEFI)) {
    const row = await db.prepare(`SELECT device_id, name FROM scores WHERE rowid = ?`).bind(sid).first();
    if (row) ajouter(appareilDe(row.device_id), row.name);
  }
  for (const nom of [...new Set(noms)].slice(0, MAX_CIBLES_DEFI)) {
    let appareils = await appareilsDe(db, [nom]);
    if (!appareils.length) {
      const row = await db.prepare(
        `SELECT device_id FROM scores WHERE name = ? COLLATE NOCASE ORDER BY rowid DESC LIMIT 1`
      ).bind(nom).first();
      if (row) appareils = [appareilDe(row.device_id)];
    }
    for (const a of appareils) ajouter(a, nom);
  }
  return cibles;
}

/** Range les cibles en plus de `target_device`, et rend tous les noms joints. */
async function poserLesCibles(db, id, target, targetName, cibles) {
  const noms = targetName ? [targetName] : [];
  for (const c of cibles) {
    if (c.device !== target) {
      await db.prepare(`INSERT OR IGNORE INTO challenge_cibles (id, device_id) VALUES (?, ?)`)
        .bind(id, c.device).run();
    }
    if (c.nom && !noms.some(n => n.toLowerCase() === c.nom.toLowerCase())) noms.push(c.nom);
  }
  return noms;
}

/**
 * LE DEFI DE LA CAMERA, OU LE DEFI LANCE PAR LE JOUEUR.
 *
 * Le carton de fin de la video porte un code de defi, et pour qu'il le porte
 * il faut que le defi existe AU MOMENT OU LA CAMERA S'ARRETE — c'est-a-dire
 * avant que le joueur ait decide quoi que ce soit. Ces deux gestes ne sont
 * pas le meme, et les confondre coute deux choses :
 *
 *   - le compteur « defis lances » du classement des duels, qui compterait
 *     une course courue au lieu d'un defi envoye ;
 *   - la sonnette chez la personne visee, qui sonnerait avant que son
 *     adversaire ait choisi de l'appeler.
 *
 * `lance` vaut donc 0 pour un DEFI DE LA CAMERA — il existe, il se court, il
 * ne compte pour personne et ne derange personne — et 1 des que son auteur
 * l'envoie, par /challenge/lance. Le defaut est 1 : toutes les lignes qui
 * precedent cette colonne ont bien ete lancees a la main.
 *
 * ON NE DIT PAS « DEFI OUVERT », ET C'EST DELIBERE. Ce nom designe deja autre
 * chose ici : un defi qui ne vise personne, publie avec son code sur Instagram
 * ou TikTok pour qu'un passant le releve (voir tools/carte-defi-ouvert.mjs).
 * Celui-la est LANCE — `lance` vaut 1 — et n'a de commun avec le defi de la
 * camera que de n'avoir pas de cible. Deux sens pour un mot dans le meme
 * depot, et la premiere personne a lire vite se trompe de moitie.
 *
 * LA COLONNE, ELLE, GARDE SON NOM. `lance` dit l'etat, pas l'auteur, et c'est
 * ce que lisent les compteurs : « WHERE lance = 1 » se lit « les defis
 * envoyes ». La renommer `camera` retournerait chaque predicat en « ceux qui
 * ne sont pas a la camera », ce qui est la meme chose et se lit moins bien —
 * et fermerait la porte au jour ou autre chose que la camera en ouvrira.
 */
const lanceReady = new WeakSet();
async function ensureChallengeLance(db) {
  if (lanceReady.has(db)) return;
  try { await db.prepare(`ALTER TABLE challenges ADD COLUMN lance INTEGER NOT NULL DEFAULT 1`).run(); }
  catch (e) { /* colonne deja presente */ }
  lanceReady.add(db);
}

/* --------------------------------------------------------------- la revanche

   Un defi qui repart CHEZ CELUI QUI VIENT DE NOUS BATTRE, sans code a
   recopier. On ne passe pas par le TOP 500 comme ailleurs : la personne peut
   ne pas y figurer sur cette epreuve, et surtout on la connait deja — elle est
   l'autre partie d'une rencontre qui vient d'avoir lieu. On repart donc du
   duel lui-meme, ou les deux appareils sont inscrits.

   Deux conditions, et elles ne sont pas decoratives :

   1. SEUL LE PERDANT prend sa revanche. Sans cela, l'identifiant d'un duel —
      qui circule des deux cotes — suffirait a s'adresser a n'importe qui.
   2. IL FAUT AVOIR BATTU SON CHRONO. C'est la regle du jeu : on ne derange pas
      quelqu'un avec un temps moins bon que le sien. Le jeu la tient deja a
      l'ecran ; le serveur la tient aussi, parce qu'une regle qui ne vit que
      dans l'ecran n'est pas une regle.

   DEUX ROUTES L'APPELLENT, et c'est la raison de cette fonction. /challenge
   la joue quand il cree le defi ; /challenge/lance quand il lance le defi que
   la camera avait pose. Deux copies de ces deux conditions auraient diverge,
   et la premiere a diverger aurait ouvert la porte que la premiere condition
   ferme. */
async function cibleDeLaRevanche(db, { duelRef, deviceId, nom, tMs }) {
  const ref = String(duelRef || '').toUpperCase();
  if (!/^[A-Z0-9]{4,10}$/.test(ref)) return null;
  const p = await rencontrePerdue(db, ref, deviceId, cleanName(nom).trim().toLowerCase());
  if (!p || !(tMs < p.ms) || !p.device || p.device === deviceId) return null;
  return { device: p.device, nom: p.nom };
}

/**
 * La rencontre que CE joueur a perdue sur ce defi, et qui l'y a battu. Un defi
 * a plusieurs releveurs : on part de qui demande, jamais de la premiere ligne.
 * Le lanceur battu retrouve le meilleur de ceux qui l'ont battu.
 *
 * Partagee par le fantome et par la revanche : ils doivent designer la meme
 * personne et le meme chrono.
 */
async function rencontrePerdue(db, id, deviceId, nomKey) {
  await ensureChallengeTables(db);
  await ensureDuelTables(db);
  const c = await db.prepare(
    `SELECT owner_device, owner_name, races, level_idx, splits, traces
       FROM challenges WHERE id = ?`).bind(id).first();
  if (!c) return null;
  // « anonyme » ne designe personne : seul l'appareil fait foi.
  const nom = nomKey === 'anonyme' ? '' : nomKey;
  const cle = n => String(n || '').trim().toLowerCase();
  const { races, level_idx } = c;

  if ((!!deviceId && c.owner_device === deviceId) || (!!nom && cle(c.owner_name) === nom)) {
    const d = await db.prepare(
      `SELECT opponent_key, opponent_name, opponent_ms FROM duel_results
        WHERE challenge_id = ? AND outcome = 'opponent'
        ORDER BY opponent_ms ASC LIMIT 1`).bind(id).first();
    if (!d) return null;
    const { results } = await db.prepare(
      `SELECT device_id, name, splits, traces FROM challenge_attempts
        WHERE id = ? ORDER BY total_ms ASC`).bind(id).all();
    const lui = (results || []).find(t => cle(t.name) === d.opponent_key);
    return { races, level_idx, device: lui?.device_id, nom: d.opponent_name || '',
             ms: d.opponent_ms, splits: lui?.splits, traces: lui?.traces };
  }

  const mienne = deviceId ? await db.prepare(
    `SELECT name FROM challenge_attempts WHERE id = ? AND device_id = ?`
  ).bind(id, deviceId).first() : null;
  const d = await db.prepare(
    `SELECT challenger_ms FROM duel_results
      WHERE challenge_id = ? AND outcome = 'challenger' AND opponent_key IN (?, ?)`
  ).bind(id, nom, cle(mienne?.name)).first();
  if (!d) return null;
  return { races, level_idx, device: c.owner_device, nom: c.owner_name || '',
           ms: d.challenger_ms, splits: c.splits, traces: c.traces };
}

// Historique des courses. Indexe sur le nom autant que sur l'appareil : c'est
// ce qui permet a un joueur de retrouver ses courses en changeant de
// telephone. Le nom n'est pas authentifie — deux personnes qui choisissent le
// meme verraient donc un historique commun. Compromis assume : c'est deja
// l'identite publique du classement, et l'alternative serait un compte.
const HIST_PER_DEVICE = 300;
const racesReady = new WeakSet();
async function ensureRaceTable(db) {
  if (racesReady.has(db)) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS races (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device_id TEXT NOT NULL,
      name_key TEXT NOT NULL,
      name TEXT NOT NULL,
      race_key TEXT NOT NULL,
      time_ms INTEGER NOT NULL,
      mode TEXT NOT NULL,
      level_idx INTEGER NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS races_by_name ON races(name_key, race_key, created_at)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS races_by_device ON races(device_id, race_key, created_at)`),
    // Celui de l'Objectif du jour : `joueursAServir` decoupe une fenetre de
    // trente courses par joueur avec ROW_NUMBER, et lit donc la table par
    // (epreuve, date). L'index vit ici, avec la table qu'il indexe.
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_races_epreuve_joueur ON races(race_key, created_at)`),
  ]);
  racesReady.add(db);
}

// Un nom appartient a quelqu'un, et cet appartenance se prouve par un code
// court. C'est ce qui remplace un compte : pas de tiers, pas d'e-mail, pas
// d'ecran de consentement — juste de quoi relier ses appareils et empecher
// qu'on prenne son nom.
const joueursReady = new WeakSet();
async function ensurePlayerTables(db) {
  if (joueursReady.has(db)) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS players (
      name_key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT NOT NULL,
      created_at INTEGER NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS player_devices (
      name_key TEXT NOT NULL,
      device_id TEXT NOT NULL,
      added_at INTEGER NOT NULL,
      PRIMARY KEY (name_key, device_id)
    )`),
  ]);
  // Le pseudo Instagram arrive apres coup : la table existe deja chez ceux qui
  // ont reserve leur nom.
  try { await db.prepare(`ALTER TABLE players ADD COLUMN insta TEXT`).run(); }
  catch (e) { /* colonne deja presente */ }
  // peutUtiliser cherche par code a chaque nom libre : sans index, toute la table y passe.
  try { await db.prepare(`CREATE INDEX IF NOT EXISTS idx_players_code ON players (code)`).run(); }
  catch (e) { /* plus lent, pas faux */ }
  joueursReady.add(db);
}

/** Cet appareil a-t-il le droit d'ecrire sous ce nom ? */
/** Les services de notification des navigateurs, et eux seuls. */
const HOTES_PUSH = /^(fcm\.googleapis\.com|web\.push\.apple\.com|[a-z0-9-]+\.push\.apple\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;
function pointDePushValide(endpoint) {
  try {
    const u = new URL(String(endpoint));
    return u.protocol === 'https:' && HOTES_PUSH.test(u.hostname);
  } catch { return false; }
}

async function peutUtiliser(db, nameKey, deviceId) {
  if (!nameKey) return true;                       // anonyme : rien a proteger
  await ensurePlayerTables(db);
  const p = await db.prepare(`SELECT name_key FROM players WHERE name_key = ?`)
    .bind(nameKey).first();
  // Nom encore libre, sauf si c'est le CODE DE RECUPERATION de quelqu'un (26/12/2026). Colle dans le champ du
  // nom, il devenait le nom de l'appareil le temps d'une reponse, et un record ou un duel en attente partait
  // dessous : le code s'affichait au classement, et il suffit a reprendre le compte. /claim le refusait deja.
  if (!p) return !(await estUnCode(db, nameKey));
  const d = await db.prepare(
    `SELECT 1 AS ok FROM player_devices WHERE name_key = ? AND device_id = ?`
  ).bind(nameKey, deviceId).first();
  return !!d;
}

/** Les noms deja pourvus d'un pays, dans cet isolat : une ecriture sur deux
 *  vient d'un joueur deja note, et une lecture par requete pour le redire
 *  serait du travail pour rien. */
const PAYS_DEJA_NOTES = new Set();

async function noterAuPassage(requete, db, pays) {
  let body;
  try { body = await requete.json(); } catch { return; }
  const { device_id, name } = body || {};
  if (!isValidDeviceId(device_id) || typeof name !== 'string') return;
  const key = cleanName(name).trim().toLowerCase();
  if (!key || key === 'anonyme' || PAYS_DEJA_NOTES.has(key)) return;
  await ensureChampTables(db);
  const deja = await db.prepare(
    `SELECT 1 AS ok FROM player_pays WHERE name_key = ?`).bind(key).first();
  if (!deja) {
    const inscrit = await db.prepare(
      `SELECT 1 AS ok FROM players WHERE name_key = ?`).bind(key).first();
    if (!inscrit) return;                 // nom libre : rien a qui l'attribuer
    if (!(await peutUtiliser(db, key, device_id))) return;
    await noterPays(db, key, pays);
  }
  PAYS_DEJA_NOTES.add(key);
}

async function ensureChallengeTables(db) {
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS challenges (
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      owner_device TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      races TEXT NOT NULL,
      level_idx INTEGER NOT NULL,
      total_ms INTEGER NOT NULL,
      splits TEXT NOT NULL,
      traces TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS challenge_attempts (
      id TEXT NOT NULL,
      device_id TEXT NOT NULL,
      name TEXT NOT NULL,
      total_ms INTEGER NOT NULL,
      splits TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (id, device_id)
    )`),
  ]);
  await ensureAttemptTraces(db);
}

/* --------------------------------------------------- la trace du repondant
   Le defi gardait la course de celui qui LANCE, et lui seul : c'est elle qui
   sert de fantome a celui qui releve. L'inverse manquait, et il manquait
   quelque chose avec lui — le perdant d'un duel n'avait personne a courir dans
   sa revanche. Il repartait sur une piste vide avec un chrono a battre pour
   seule indication, alors que la course qui l'avait battu avait bien eu lieu.

   Colonne ajoutee apres coup, comme ailleurs ici : ALTER TABLE echoue si elle
   est deja la, ce qui est le cas nominal. La memoire est tenue PAR BASE — le
   worker en sert deux, production et test, et un simple booleen laisserait la
   seconde sans colonne. */
const attemptTracesReady = new WeakSet();
async function ensureAttemptTraces(db) {
  if (attemptTracesReady.has(db)) return;
  try { await db.prepare(`ALTER TABLE challenge_attempts ADD COLUMN traces TEXT`).run(); }
  catch { /* deja la */ }
  attemptTracesReady.add(db);
}

// Les annonces ecrites a la main (`/push/diffuser`), que le jeu lit par
// `GET /annonce`. Le detail est le texte long du panneau ; sans lui, le jeu
// montre le texte de la notification.
const annoncesPretes = new WeakSet();
async function ensureAnnonces(db) {
  if (annoncesPretes.has(db)) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS annonces (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fr_titre TEXT NOT NULL, fr_texte TEXT NOT NULL, fr_detail TEXT,
      en_titre TEXT NOT NULL, en_texte TEXT NOT NULL, en_detail TEXT,
      cree_le INTEGER NOT NULL
    )`).run();
  annoncesPretes.add(db);
}

const pushTableReady = new WeakSet();
async function ensurePushTable(db) {
  if (pushTableReady.has(db)) return;
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      device_id   TEXT PRIMARY KEY,
      subscription TEXT NOT NULL,
      created_at  INTEGER DEFAULT (unixepoch())
    )
  `).run();
  // La langue du joueur, ajoutee apres coup : les abonnements d'avant restent
  // et repondent en francais, ce que la valeur par defaut dit deja.
  try { await db.prepare(
    `ALTER TABLE push_subscriptions ADD COLUMN langue TEXT NOT NULL DEFAULT 'fr'`).run(); }
  catch { /* deja la */ }

  // Les jetons de l'application native. Une table separee des abonnements web,
  // et pas une colonne de plus sur la meme : les deux ne se ressemblent que de
  // loin — un abonnement web est un objet qu'on rejoue tel quel, un jeton FCM
  // est une chaine opaque — et surtout un meme appareil peut porter les deux a
  // la fois, le site dans son navigateur et l'application a cote.
  //
  // Le jeton est la cle, pas l'appareil : c'est lui que Firebase renouvelle,
  // c'est lui qui meurt a une desinstallation, et une reinstallation en donne
  // un nouveau sans que l'ancien previenne. Un appareil peut donc en avoir
  // plusieurs le temps que les morts se fassent ramasser a l'envoi.
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS push_jetons (
      jeton      TEXT PRIMARY KEY,
      device_id  TEXT NOT NULL,
      plateforme TEXT,
      langue     TEXT NOT NULL DEFAULT 'fr',
      cree_le    INTEGER NOT NULL
    )
  `).run();
  await db.prepare(
    `CREATE INDEX IF NOT EXISTS push_jetons_appareil ON push_jetons(device_id)`).run();
  pushTableReady.add(db);
}

/**
 * Sonne la boite WebSocket ET fait vibrer le telephone.
 *
 * Les deux, et pas l'un ou l'autre : la socket ne porte que pendant que le jeu
 * est ouvert, la notification ne sert qu'a le rouvrir. Le genre de la nouvelle
 * — `defi`, `direct`, `relais`, `duel`, `mot` — est le meme mot des deux
 * cotes, et c'est `push.js` qui sait quel texte lui correspond.
 *
 * Aucune des deux ne peut faire echouer l'ecriture qui vient de se produire :
 * on a enregistre un defi, une invitation, une equipe — la sonnerie est ce qui
 * vient apres, et elle n'a pas le droit de defaire ce qui est fait.
 */
async function sonnerEtPush(env, deviceId, type, canalTest) {
  await sonner(env, deviceId, type, canalTest);
  const db = canalTest ? env.DB_TEST : env.DB;
  try {
    await ensurePushTable(db);
    await notifierAppareil(db, deviceId, type, env);
  } catch { /* le push est best-effort : une erreur ne casse pas l'écriture */ }
}

/**
 * Les appareils derriere une liste de noms.
 *
 * Un joueur peut en avoir plusieurs — on previent tous, parce qu'on ignore
 * lequel il a en main. Un nom qu'aucun appareil ne reclame n'est pas une
 * erreur : beaucoup jouent sans avoir reserve leur pseudonyme, et ceux-la ne
 * sont joignables par personne.
 */
async function appareilsDe(db, cles) {
  const liste = [...new Set((cles || [])
    .map(c => String(c || '').trim().toLowerCase()).filter(Boolean))];
  if (!liste.length) return [];
  try {
    const { results } = await db.prepare(
      `SELECT device_id FROM player_devices
        WHERE name_key IN (${liste.map(() => '?').join(',')})`
    ).bind(...liste).all();
    return [...new Set((results || []).map(r => r.device_id).filter(Boolean))];
  } catch { return []; }
}

/** Sonne tous les appareils d'un joueur connu par son seul nom (un duel de saut n'en garde pas d'autre). */
async function sonnerParNom(env, cle, type, canalTest) {
  const db = canalTest ? env.DB_TEST : env.DB;
  await Promise.allSettled((await appareilsDe(db, [cle])).map(d => sonnerEtPush(env, d, type, canalTest)));
}

/**
 * Ce nom est-il RESERVE par cet appareil ? Plus strict que `peutUtiliser`,
 * qui laisse passer un nom libre : le tchat du duel des marques ecrit du
 * texte libre et sert des messages prives, et un nom libre peut etre porte
 * par n'importe qui — ses messages prives avec.
 */
async function nomReserveIci(db, nameKey, deviceId) {
  if (!nameKey || !isValidDeviceId(deviceId)) return false;
  await ensurePlayerTables(db);
  const d = await db.prepare(
    `SELECT 1 AS ok FROM player_devices WHERE name_key = ? AND device_id = ?`
  ).bind(nameKey, deviceId).first();
  return !!d;
}

/**
 * Le top 500 des trois epreuves du duel des marques, noms dedoublonnes : qui
 * l'on peut y inviter. Trois classements entiers a regrouper : on les garde
 * cinq minutes dans l'isolat, par base (le canal de test a la sienne).
 */
const TOP_MARQUES = new WeakMap();
async function topMarques(db) {
  const c = TOP_MARQUES.get(db);
  if (c && Date.now() - c.quand < 5 * 60_000) return c.noms;
  const noms = [];
  for (const e of EPREUVES_MARQUES) {
    for (const r of await getLeaderboard(db, e)) noms.push(r.name);
  }
  TOP_MARQUES.set(db, { quand: Date.now(), noms });
  return noms;
}

/**
 * Parmi ces appareils, ceux qui peuvent recevoir une notification.
 *
 * Les deux transports comptent — un abonnement web, un jeton Firebase — et il
 * suffit de l'un. Sans cette question, `notifierAppareil` part quand meme,
 * ne trouve rien et se tait : le bilan du cron annoncerait alors trois cents
 * notifications envoyees a des appareils qui n'en recoivent aucune.
 */
async function appareilsJoignables(db, appareils) {
  const liste = [...new Set((appareils || []).filter(Boolean))];
  if (!liste.length) return [];
  const trous = liste.map(() => '?').join(',');
  const joignables = new Set();
  for (const sql of [
    `SELECT device_id FROM push_subscriptions WHERE device_id IN (${trous})`,
    `SELECT device_id FROM push_jetons WHERE device_id IN (${trous})`,
  ]) {
    try {
      const { results } = await db.prepare(sql).bind(...liste).all();
      for (const r of results || []) joignables.add(r.device_id);
    } catch { /* table absente : ce transport ne repond a personne */ }
  }
  return [...joignables];
}

/** Combien de courses ce joueur a-t-il a son historique ? Sert a savoir si
 *  l'on a de quoi juger un bond de performance — sous cinq courses, non. */
async function nombreDeCourses(db, nameKey) {
  try {
    await ensureRaceTable(db);
    const r = await db.prepare(
      `SELECT COUNT(*) AS n FROM races WHERE name_key = ?`).bind(nameKey).first();
    return r?.n || 0;
  } catch { return 0; }
}

async function attemptsFor(db, id) {
  const { results } = await db.prepare(
    `SELECT name, total_ms, splits, created_at FROM challenge_attempts
      WHERE id = ? ORDER BY total_ms ASC LIMIT 50`
  ).bind(id).all();
  return (results || []).map(r => ({
    name: r.name, total_ms: r.total_ms, created_at: r.created_at,
    splits: JSON.parse(r.splits || '[]'),
  }));
}

/* -------------------------------------------------------------------------
   L'OBJECTIF DU JOUR
   -------------------------------------------------------------------------
   Le cron passe toutes les cinq minutes. La quasi-totalite de ces passages ne
   fait rien : `joueursAServir` ne rend quelqu'un que si SON heure locale vient
   de passer a midi ou a dix-neuf heures. C'est le prix a payer pour que
   l'heure annoncee soit celle du joueur et pas celle du serveur, et il est
   d'une requete a vide toutes les cinq minutes.

   Rien ici ne peut echouer bruyamment. Un objectif est un agrement : s'il ne
   part pas, le joueur joue quand meme. On journalise et on passe au suivant —
   un joueur qui plante ne doit pas priver les quatre cents autres.
------------------------------------------------------------------------- */
/**
 * Dans quel mode tourne l'Objectif du jour.
 *
 *   actif   — il calcule, il range, il sonne. Le mode normal.
 *   essai   — il calcule, il range, il JOURNALISE ce qu'il aurait envoye, et
 *             n'envoie rien. C'est le mode qui permet de changer une heure de
 *             creneau, un calibrage ou un texte et de regarder ce que ca donne
 *             sur les vrais joueurs, sans faire vibrer trois cents telephones
 *             pour s'en apercevoir.
 *   arrete  — il ne fait rien du tout.
 *
 * Le mode se pose dans wrangler.toml et se change par un deploiement. Ce n'est
 * pas un reglage a chaud, et c'est voulu : un interrupteur qu'on peut basculer
 * depuis une route est un interrupteur qu'on peut basculer par accident.
 *
 * Le defaut est « actif » — la valeur qu'avait le code avant d'avoir un mode.
 * Un drapeau absent ne doit pas eteindre ce qui marchait.
 */
function modeObjectif(env) {
  const m = String((env && env.OBJECTIF) || 'actif').trim().toLowerCase();
  return (m === 'essai' || m === 'arrete') ? m : 'actif';
}

async function envoyerObjectifs(env, maintenant) {
  const db = env.DB;
  if (!db) return { servis: 0 };

  const mode = modeObjectif(env);
  if (mode === 'arrete') return { mode, servis: 0 };

  await ensureObjectifTables(db);
  const joueurs = await joueursAServir(db, maintenant);
  if (!joueurs.length) return { mode, servis: 0 };

  const bilan = { mode, dus: joueurs.length, crees: 0, defis: 0, notifies: 0,
                  tus: 0, sans_push: 0, simules: 0, erreurs: 0 };

  for (const j of joueurs) {
    try {
      // UN JOUEUR, JUSQU'A SIX DEFIS — un par epreuve ou il est classe, haies
      // comprises. Le premier de la liste est celui de son epreuve de tete :
      // c'est lui qui parle dans la notification, les autres y tiennent en une
      // phrase. Une notification par creneau, comme avant ; trois sonneries
      // pour un meme midi seraient trois fois la meme interruption.
      const { objectif, objectifs, nouveaux, nouveau, silencieux } =
        await creerObjectif(db, j, maintenant);
      if (!objectif || !nouveau) continue;
      bilan.crees++;
      bilan.defis += nouveaux.length;

      // Le silence ne retient que la sonnerie : l'objectif existe, et celui
      // qui rouvre le jeu de lui-meme le trouve. C'est ce qui lui permet de
      // revenir — une tentative, et il est de nouveau prevenu.
      if (silencieux) { bilan.tus++; continue; }

      // Le soir parle de la journee qu'on a eue : valide, tente sans y
      // arriver, ou pas ouvert du tout. Lu une fois par joueur, pas par
      // appareil — c'est la meme journee sur les deux telephones.
      const midi = objectif.creneau === 'soir'
        ? await midiDuJour(db, j.nameKey, objectif.jour, objectif.race_key) : null;

      // Les autres distances ouvertes dans le meme creneau. Le corps en dit
      // un mot a la fin — sans lui, deux defis sur trois n'existeraient que
      // pour qui rouvre le jeu de lui-meme.
      const autres = (objectifs || [])
        .filter(o => o.race_key !== objectif.race_key)
        .map(o => o.race_key);

      // Le texte est fabrique par appareil, dans la langue de son abonnement :
      // on ne le calcule pas ici, on donne de quoi le calculer.
      const texte = (langue) => {
        const t = texteObjectif(objectif, j.rang, langue, undefined, midi, autres);
        return [t.titre, t.corps];
      };
      // ...et on retient CE QUI a ete choisi, pour pouvoir un jour dire quel
      // texte fait ouvrir. La langue importe peu ici : la variante est la meme
      // des deux cotes, c'est le tirage qui la fixe.
      const choix = texteObjectif(objectif, j.rang, 'fr', undefined, midi, autres);

      // `appareilsDe` est celui de ce fichier : il prend une liste, dedoublonne
      // et avale ses erreurs. Inutile d'en ecrire un second dans objectif.js.
      const appareils = await appareilsDe(db, [j.nameKey]);
      await ensurePushTable(db);

      // Joignable ? La question se pose ICI et pas a la selection.
      //
      // Un joueur sans notification garde son objectif : il le trouvera en
      // ouvrant le jeu, et c'est exactement la population qu'on espere voir
      // revenir. Le filtrer en amont — comme le ferait un instantane du
      // « top 500 joignable » — lui retirerait le defi pour la seule raison
      // qu'on ne peut pas le lui annoncer.
      const joignables = await appareilsJoignables(db, appareils);
      if (!joignables.length) {
        bilan.sans_push++;
        await noterEnvoi(db, { nameKey: j.nameKey, type: 'objectif',
          jour: objectif.jour, creneau: objectif.creneau,
          statut: 'retenu', raison: 'sans_abonnement' });
        continue;
      }

      // Les regles de sonnerie : le rythme du joueur, et les quatre heures
      // entre deux. Le silence des tentatives, lui, a deja parle plus haut.
      const verdict = await peutSonner(db, j.nameKey, objectif.creneau, maintenant?.getTime());
      if (!verdict.ok) {
        bilan.retenus = (bilan.retenus || 0) + 1;
        await noterEnvoi(db, { nameKey: j.nameKey, type: 'objectif',
          jour: objectif.jour, creneau: objectif.creneau,
          statut: 'retenu', raison: verdict.raison });
        continue;
      }

      if (mode === 'essai') {
        // Le mode d'essai s'arrete exactement ici : tout est calcule et range,
        // rien ne part. Le journal porte ce qui serait parti, en francais —
        // pas la langue de l'abonnement, qu'on n'a pas cherchee.
        console.log('objectif[essai]', JSON.stringify({
          joueur: j.nameKey, rang: j.rang, appareils: joignables.length,
          epreuve: objectif.race_key, autres,
          cible_ms: objectif.cible_ms, pb_ms: objectif.pb_ms,
          creneau: objectif.creneau, expire_le: objectif.expire_le,
          contexte: choix.contexte, variante: choix.variante,
          titre: choix.titre, corps: choix.corps,
        }));
        bilan.simules++;
        continue;
      }

      for (const d of joignables) {
        try {
          await notifierAppareil(db, d, 'objectif', env, texte);
          bilan.notifies++;
          await noterEnvoi(db, { nameKey: j.nameKey, deviceId: d, type: 'objectif',
            jour: objectif.jour, creneau: objectif.creneau,
            contexte: choix.contexte, variante: choix.variante, statut: 'envoye' });
        } catch { /* un appareil injoignable n'annule pas les autres */ }
      }
    } catch (e) {
      bilan.erreurs++;
      console.log('objectif', j.nameKey, String(e && e.message || e));
    }
  }
  return bilan;
}

// Les deux premieres tentatives annulees gardent leur ancienne salle en memoire.
// Un nouvel identifiant isole le direct rejoue, y compris pour le mot du vainqueur.
function nomSalleChampionnat(test, edition, phase, course) {
  const nom = (test ? 'CHT-' : 'CH-') + edition + '-' + phase + '-' + course;
  return !test && edition === '8FSNUVQP' && phase === 'series' && (course === 5 || course === 6)
    ? nom + '-report2230' : nom;
}

export default {
  /**
   * Le declencheur horaire. Deux travaux, et ils n'ont pas la meme portee.
   *
   * L'Objectif du jour ne part que sur la base de production : le canal de test
   * n'a pas de public a prevenir.
   *
   * Les clotures de selection, elles, passent sur LES DEUX bases. C'est sur le
   * canal de test qu'on repete un cycle avant de l'annoncer pour de vrai, et
   * une echeance qui ne tomberait pas la ne prouverait rien de celle qui doit
   * tomber en production.
   *
   * Chacun est arme separement : une cloture qui echoue ne doit pas emporter
   * l'Objectif du jour avec elle, et reciproquement.
   */
  async scheduled(event, env, ctx) {
    const quand = event.scheduledTime || Date.now();
    // Les repechages du Championnat de France, 19/12 : une notification, une fois.
    ctx.waitUntil(
      notifierRepechages(env, quand)
        .then(b => { if (b) console.log('notif repechages', JSON.stringify(b)); })
        .catch(e => console.log('notif repechages KO', String(e && e.message || e)))
    );
    ctx.waitUntil(purgerVideos(env).catch(() => console.warn('Purge vidéo différée')));

    ctx.waitUntil(
      envoyerObjectifs(env, new Date(quand))
        .then(b => { if (b.crees || b.mode !== 'actif') console.log('objectifs', JSON.stringify(b)); })
        .catch(e => console.log('objectifs KO', String(e && e.message || e)))
    );

    // Les publications Instagram validees dans l'atelier et dont l'heure est
    // venue : voir instagram-programme.js. Sur la base de production seule —
    // le canal de test ne publie rien sur le compte du jeu.
    ctx.waitUntil(
      publierLesProgrammes(env.DB, outilsInstagram(env), quand)
        .then(b => {
          if (b.publiees.length || b.echecs.length) console.log('instagram programmees', JSON.stringify(b));
        })
        .catch(e => console.log('instagram programmees KO', String(e && e.message || e)))
    );

    // Les compteurs anti-abus dont la fenetre est passee : voir limites.js.
    // Sur la base de production seule — le canal de test n'est pas compte.
    ctx.waitUntil(
      purgerLimites(env.DB, quand)
        .catch(e => console.log('limites KO', String(e && e.message || e)))
    );

    /* LA SEMAINE DES NATIONS, FIGEE UNE FOIS. Le tableau du lundi ne vaut que
       s'il peut se comparer a celui d'avant : « la France passe 7e » est un
       post, « la France est 7e » n'en est pas un. `figerLaSemaine` ecrit a la
       toute premiere execution du lundi et ne fait rien les 2015 suivantes —
       c'est ce qui evite d'avoir a poser, surveiller et rattraper une tache
       hebdomadaire de plus.

       Sur LES DEUX bases, comme les clotures : c'est en test qu'on repete le
       rendez-vous avant de le tenir pour de vrai. */
    for (const [nom, db] of [['prod', env.DB], ['test', env.DB_TEST]]) {
      if (!db) continue;
      // La voix des duels en direct, que personne ne viendra effacer en
      // refermant une fenetre : voir VOIX_DIRECT_MS, mot.js.
      ctx.waitUntil(
        purgerVoixDuDirect(db, quand)
          .catch(e => console.log('voix du direct KO', nom, String(e && e.message || e)))
      );
      ctx.waitUntil(
        figerLaSemaine(db, quand)
          .then(b => { if (b.figees) console.log('nations figees', nom, JSON.stringify(b)); })
          .catch(e => console.log('nations KO', nom, String(e && e.message || e)))
      );
      // Les series que personne n'est venu courir : voir courirSansPersonne.
      //
      // PUIS les phases dont l'heure est venue : voir cloturerAuxHeures. A la
      // suite et non en parallele — une finale que personne n'est venu courir
      // se range a +15 min, et son sacre tombe a +20 : le lire avant le
      // rangement ferait attendre le sacre d'un passage pour rien.
      const canalDuCron = { test: nom === 'test', nom: null, db };
      ctx.waitUntil(
        // (le championnat accelere de la base de test attend d'abord son joueur)
        (canalDuCron.test ? tenirLesExpress(db, quand).catch(e => console.log('express KO', String(e && e.message || e))) : Promise.resolve())
          .then(() => courirSansPersonne(db, quand))
          .then(r => { if (r.length) console.log('champ courses rangees', nom, JSON.stringify(r)); })
          .catch(e => console.log('champ rangement KO', nom, String(e && e.message || e)))
          .then(() => cloturerAuxHeures(db, quand, { test: canalDuCron.test }))
          .then(closes => {
            if (!closes.length) return;
            console.log('champ phases closes', nom, JSON.stringify(closes.map(c => ({
              edition: c.edition, moment: c.moment, erreur: c.erreur || null,
              champion: c.finale ? c.champion : undefined,
            }))));
            return Promise.all(closes.map(c => signalerSacre(canalDuCron, c.edition, c)));
          })
          .catch(e => console.log('champ phases KO', nom, String(e && e.message || e)))
      );
      // Le meeting du mois, sur les bases ou il est ouvert (meetings-config.js).
      if (MEETING_AUTOMATIQUE[nom]) {
        ctx.waitUntil(
          annoncerMeeting(db, quand)
            .then(b => { if (b) console.log('meeting annonce', nom, JSON.stringify(b)); })
            .catch(e => console.log('meeting KO', nom, String(e && e.message || e)))
        );
      }
      ctx.waitUntil(
        cloturerEcheances(db, quand)
          .then(b => {
            // On ne journalise que ce qui s'est passe. Le cron repasse 288 fois
            // par jour et ne trouve rien la quasi-totalite du temps : tracer
            // chaque passage a vide rendrait `wrangler tail` illisible le jour
            // ou l'on cherche precisement ce qui s'est cloture.
            if (b.cloturees.length || b.annulees.length) {
              console.log('champ cloture', nom, JSON.stringify(b));
            }
          })
          .catch(e => console.log('champ cloture KO', nom, String(e && e.message || e)))
      );
    }
  },

  fetch: envelopper,
};

/**
 * L'enveloppe de la session.
 *
 * Elle ne fait qu'une chose : reposer sur la reponse le signet que la session
 * a atteint, pour que la requete suivante puisse le presenter. Tout le reste
 * du travail est dans `servir`.
 *
 * Pourquoi une fonction de module et non une methode appelee par `this` : le
 * runtime invoque `fetch` sans garantir a quoi `this` sera lie. Une methode
 * qui s'appelle elle-meme par `this.servir` marche en developpement et lache
 * ailleurs, ce qui est la pire des deux options.
 */
/** Les appels a Meta et au depot dont la tache planifiee a besoin. Rassembles
    ici pour que instagram-programme.js ne connaisse ni D1 ni le jeton. */
function outilsInstagram(env) {
  return {
    pret: () => envoiPret(env),
    deposer: jpeg => deposerImage(env.DB, jpeg),
    oublier: id => oublierImage(env.DB, id),
    publierImage: o => publierInstagram(env, o),
    etatConteneur: c => etatConteneur(env, c),
    publierConteneur: c => publierConteneur(env, c),
    marquer: id => marquerPublie(env.DB, id, ['instagram']),
  };
}

async function envelopper(request, env, ctx) {
  const porteur = {};
  let reponse;
  try {
    reponse = await servir(request, env, ctx, porteur);
  } catch (e) {
    // Un signet que D1 refuse ne se signale PAS a la creation de la session :
    // `withSession()` est paresseux, il rend un objet sans rien verifier, et
    // l'erreur ne sort qu'a la premiere requete — donc depuis la route, hors
    // de portee du try/catch qui entoure la creation. Sans ce rattrapage, un
    // signet perime dans un onglet laisse ouvert rend 500 a chaque appel et
    // condamne l'onglet jusqu'a ce que le joueur vide son stockage.
    //
    // On ne rejoue qu'une lecture, et seulement si elle portait un signet :
    // un GET est rejouable par nature, et la requete rejouee n'a plus
    // d'en-tete a refuser, ce qui borne la recursion a un tour.
    if (request.method === 'GET' && request.headers.get('X-D1-Bookmark')) {
      const entetes = new Headers(request.headers);
      entetes.delete('X-D1-Bookmark');
      return await envelopper(new Request(request, { headers: entetes }), env, ctx);
    }
    throw e;
  }

  // Les classements publics ne montrent pas un pseudo interdit.
  if (porteur.masquer) reponse = await masquerReponse(reponse);

  // Une reponse 101 porte une WebSocket : ses en-tetes ne se modifient plus,
  // et la salle en direct ne lit aucun signet de toute facon.
  if (!porteur.session || !reponse || reponse.status === 101) return reponse;

  let signet = null;
  try { signet = porteur.session.getBookmark(); } catch (e) { signet = null; }
  if (!signet) return reponse;

  try {
    const copie = new Response(reponse.body, reponse);
    copie.headers.set('X-D1-Bookmark', signet);
    return copie;
  } catch (e) {
    // Une reponse dont les en-tetes sont scellees vaut mieux qu'une requete
    // perdue : le signet se perd, la suivante repart sans contrainte.
    return reponse;
  }
}

async function servir(request, env, ctx, porteur) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return cors(new Response(null, { status: 204 }));
    }

    // Les interrupteurs du jeu : une seule position pour les deux canaux, donc avant l'aiguillage (interrupteurs.js).
    if (url.pathname === '/interrupteurs' && (request.method === 'GET' || request.method === 'POST')) {
      let r;
      try {
        if (request.method === 'POST') {
          if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
          let b; try { b = await request.json(); } catch { b = null; }
          if (!await poserInterrupteur(env.DB, b?.nom, b?.position, Date.now())) return json({ error: 'interrupteur ou position inconnus' }, 400);
        }
        r = json(await lireInterrupteurs(env.DB));
      } catch (e) {
        console.error('interrupteurs', e);
        r = json({ error: 'interrupteurs illisibles' }, 503);
      }
      r.headers.set('Cache-Control', 'no-store');
      return r;
    }

    // ------------------------------------------------------------- le canal
    //
    // Un seul worker sert deux mondes. Le code d'acces presente par l'appelant
    // decide duquel : sans code valide on est en production, avec on est sur le
    // canal de test, ou tout est ouvert.
    //
    // La verification se fait toujours contre la base de production, qui tient
    // la liste des acces — sans quoi on ne pourrait plus rien verifier apres
    // avoir bascule.
    const production = env.DB;
    const codeDonne = request.headers.get('X-Sprinter-Test')
      || url.searchParams.get('acces') || '';
    // Les codes rates se comptent par adresse : au-dela du quota, plus aucun
    // code n'est meme examine — un code juste passerait, et l'essai suivant
    // dirait donc encore lequel est le bon.
    let empreinteCode = null;
    if (codeDonne && production) {
      empreinteCode = await empreinteIp(request.headers.get('CF-Connecting-IP') || 'inconnue', env.ADMIN_CLE);
      if (await quotaAtteint(production, empreinteCode, 'acces-echec')) {
        return cors(new Response(JSON.stringify({ error: 'trop de codes essayes, reessayez plus tard' }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }));
      }
    }
    const acces = codeDonne && production
      ? await verifierAcces(production, codeDonne, ctx) : null;
    if (codeDonne && production && !acces) await noterCodeRate(production, empreinteCode, codeDonne);
    const canal = { test: !!acces, nom: acces ? acces.nom : null };

    // Les quatre-vingt-treize routes qui suivent parlent a `env.DB` sans avoir
    // a savoir sur quel canal elles tournent. On leur passe donc un env dont DB
    // pointe deja sur la bonne base : une seule ligne decide, plutot que
    // quatre-vingt-treize occasions d'en oublier une.
    if (canal.test && env.DB_TEST) env = { ...env, DB: env.DB_TEST };

    // Ce qui part vers les reseaux a besoin de la base ET du canal, ensemble.
    // Les passer lies plutot que separement n'est pas une commodite : c'est ce
    // qui permet a `noter()` de refuser le canal de test elle-meme, au lieu de
    // faire confiance a cinq appelants pour y penser chacun de leur cote.
    // ------------------------------------------------- la session de lecture
    //
    // La base de production est repliquee : des copies en lecture seule vivent
    // aupres des joueurs, la primaire reste a Paris. Un classement demande de
    // Tokyo n'a plus a traverser l'Europe pour repondre.
    //
    // Ce que la replication coute, c'est du retard : une replique peut avoir
    // quelques centaines de millisecondes de decalage, et un joueur qui vient
    // de poser son chrono doit le voir dans le classement qu'il ouvre juste
    // apres — sinon la replication ne ressemble pas a une optimisation, elle
    // ressemble a une perte de donnees.
    //
    // Le signet resout exactement cela. La reponse repart avec la position de
    // lecture atteinte, le jeu la renvoie a la requete suivante, et le serveur
    // choisit alors une replique au moins aussi a jour. Une ECRITURE, elle,
    // part toujours de la primaire : elle commence presque toujours par une
    // verification — ce nom est-il a cet appareil, ce code est-il le bon — et
    // une verification lue sur une replique en retard autoriserait ce qu'elle
    // devrait refuser.
    //
    // SANS signet presente, on lit aussi la primaire, GET compris. C'est ce
    // choix qui rend le deploiement inoffensif : le jeu est une PWA, ses
    // bundles vivent en cache, et un client charge hier ne connait pas encore
    // le signet. Si l'absence de signet valait « lis au plus proche », toute
    // la base installee gagnerait d'un coup le droit de lire une copie en
    // retard, et verrait un classement sans le chrono qu'elle vient d'y
    // poser. Un client a jour, lui, presente son signet des sa deuxieme
    // requete : le gain arrive au rythme des mises a jour, jamais avant que le
    // client sache s'en servir.
    //
    // Le tout s'efface de lui-meme si la plateforme ne connait pas les
    // sessions : `env.DB` reste alors la base, et rien ne change.
    // Un premier filtre sur la forme, volontairement large : il arrete le
    // stockage corrompu et les curieux, sans se river au format exact d'un
    // signet, qui n'est pas documente et peut changer. Ce qui passerait ce
    // filtre sans etre valide est rattrape par le rejeu dans `envelopper`.
    const signetBrut = request.headers.get('X-D1-Bookmark') || '';
    const signetRecu = /^[0-9a-f]+(-[0-9a-f]+){2,5}$/i.test(signetBrut)
      ? signetBrut : '';
    if (env.DB && typeof env.DB.withSession === 'function') {
      const contrainte = (request.method === 'GET' && signetRecu)
        ? signetRecu
        : 'first-primary';
      let session = null;
      try {
        session = env.DB.withSession(contrainte);
      } catch (e) {
        // Signet illisible ou hors de portee — il a pu vieillir dans un onglet
        // laisse ouvert. On repart sans contrainte plutot que de refuser la
        // requete : le joueur perd la garantie de fraicheur, pas le service.
        try { session = env.DB.withSession('first-unconstrained'); }
        catch (e2) { session = null; }
      }
      if (session) {
        env = { ...env, DB: session };
        if (porteur) porteur.session = session;
      }
    }

    canal.db = env.DB;

    // ------------------------------------------ la nationalite automatique
    //
    // Un joueur qui ne choisit pas de nationalite en recoit une : celle du
    // pays d'ou il se connecte. Elle etait notee sur `/submit` seulement, et
    // qui ne jouait qu'en duel n'en avait jamais — donc aucun championnat.
    // On la note desormais sur TOUTE ecriture qui porte un nom et un appareil,
    // une seule fois (`noterPays` ne remplace rien), et seulement si le nom
    // est a cet appareil : sinon n'importe qui, derriere un VPN, poserait le
    // pays d'un nom qu'il ne porte pas.
    if (request.method === 'POST' && request.cf && request.cf.country && url.pathname !== '/marques/tchat/officiel/video') {
      ctx.waitUntil(noterAuPassage(request.clone(), env.DB, request.cf.country)
        .catch(e => console.log('pays auto KO', String(e && e.message || e))));
    }

    // --------------------------------------------------------- anti-abus
    //
    // Toute ecriture passe par une IP, et une IP qui insiste plus que de
    // raison sur la meme route n'a aucune raison legitime de le faire : ni
    // un joueur qui pose son chrono, ni un navigateur qui tente un code
    // d'acces. On la ralentit avant qu'elle n'atteigne la route elle-meme.
    //
    // Un compteur par (route, IP), remis a zero a l'expiration de sa
    // fenetre : pas de nouvelle brique d'infrastructure, la meme base D1 qui
    // tient deja les scores tient ce compteur. Une protection au niveau du
    // reseau (regle de rate-limiting Cloudflare, DDoS) reste la premiere
    // ligne de defense contre un deluge massif ; celle-ci vise l'abus a
    // l'echelle d'un joueur ou d'un script isole, pas d'un botnet.
    //
    // Le canal de test en est exempte : qui s'y trouve a deja presente un
    // code individuel et revocable, ce que l'IP n'ajoute rien a verifier —
    // et c'est aussi le canal que les harnais de simulation martelent
    // volontairement pour rejouer un cycle de championnat ou un relais en
    // quelques secondes.
    if (request.method === 'POST' && !canal.test) {
      const ip = request.headers.get('CF-Connecting-IP') || 'inconnue';
      const empreinte = await empreinteIp(ip, env.ADMIN_CLE);
      if (!(await sousLimite(env.DB, empreinte, url.pathname))) {
        return json({ error: 'trop de tentatives, reessayez dans une minute' }, 429);
      }
    }

    // ---------------------------------------------- les pseudos interdits
    // Apres l'anti-abus, avant toute route : un pseudo interdit ne lance plus
    // de partie, ou qu'il essaie (voir `gardePseudo`).
    if (filtrePseudosActif(canal)) {
      const refus = await gardePseudo(request, url, env.DB);
      if (refus) return refus;
      if (request.method === 'GET' && ROUTES_MASQUEES.has(url.pathname)) porteur.masquer = true;
    }

    // ------------------------------------------------------ acces au test
    if (url.pathname.startsWith('/test/')) {
      const sous = url.pathname.slice('/test/'.length);

      // Le code est-il bon ? Le jeu s'en sert pour savoir s'il ouvre sa porte.
      if (sous === 'entrer' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const ip = await empreinteIp(request.headers.get('CF-Connecting-IP') || 'inconnue', env.ADMIN_CLE);
        if (await quotaAtteint(production, ip, 'acces-echec')) {
          return json({ error: 'trop de codes essayes, reessayez plus tard' }, 429);
        }
        const r = await verifierAcces(production, (body || {}).code, ctx);
        if (!r) await noterCodeRate(production, ip, (body || {}).code);
        return r ? json({ ok: true, nom: r.nom })
                 : json({ error: 'code refuse' }, 403);
      }

      // Administration. Sans le secret ADMIN_CLE pose sur le worker, tout ici
      // repond 403 : ferme par defaut plutot qu'ouvert par oubli.
      if (sous.startsWith('admin/')) {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        const quoi = sous.slice('admin/'.length);

        if (quoi === 'liste' && request.method === 'GET') {
          return json({ acces: await listerAcces(production) });
        }
        if (quoi === 'creer' && request.method === 'POST') {
          let body; try { body = await request.json(); } catch { body = {}; }
          // `code` est facultatif : sans lui le serveur en tire un, avec lui
          // on choisit le sien — plus facile a dicter a celui qui le recoit.
          const r = await creerAcces(production, (body || {}).nom, (body || {}).code);
          return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
        }
        if (quoi === 'revoquer' && request.method === 'POST') {
          let body; try { body = await request.json(); } catch { body = {}; }
          const r = await revoquerAcces(production, (body || {}).code);
          return r.erreur ? json({ error: r.erreur }, 400) : json(r);
        }
        if (quoi === 'rendre' && request.method === 'POST') {
          let body; try { body = await request.json(); } catch { body = {}; }
          const r = await rendreAcces(production, (body || {}).code);
          return r.erreur ? json({ error: r.erreur }, 400) : json(r);
        }
      }

      return json({ error: 'not found' }, 404);
    }

    /* -----------------------------------------------------------------
     L'OBJECTIF DU JOUR
     -----------------------------------------------------------------
     Trois routes, et le joueur s'y designe par son nom — la meme clef que
     le classement (`lower(trim(name))`), et pas le device_id : un joueur qui
     a deux telephones a un seul objectif.

     ELLES VIVENT ICI, ET PAS PLUS HAUT. Elles ont ete ecrites a l'interieur
     du bloc `/test/`, dont l'accolade fermante se trouvait cent lignes plus
     bas : aucune adresse commencant par `/objectif` n'y entrait, les trois
     rendaient 404 en production, et rien ne le disait — le cron, lui, ne
     passe pas par les routes, si bien que les objectifs partaient en
     notification vers un jeu incapable de les lire. Un harnais qui appelle
     les routes existe desormais dans tools/objectif-test.mjs : c'est lui,
     et pas la relecture, qui protege contre la meme erreur.
  ----------------------------------------------------------------- */

    if (url.pathname === '/objectif' && request.method === 'GET') {
      const nom = (url.searchParams.get('nom') || '').trim();
      if (!nom) return json({ error: 'nom requis' }, 400);
      const langue = url.searchParams.get('langue') === 'en' ? 'en' : 'fr';
      const cle = nom.toLowerCase();
      // LES JEUX QUE LE JEU SAIT COURIR. Un jeu d'avant les haies ne le dit
      // pas, et ne recoit que Sprinter : il poserait un 110 m haies sur
      // l'accueil de Sprinter. Voir JEUX_PAR_DEFAUT dans objectif.js.
      const epreuves = epreuvesDefiDe(url.searchParams.get('jeux'));

      await ensureObjectifTables(env.DB);
      // LES DEFIS DU CRENEAU OUVERT, ET ILS SONT JUSQU'A SIX.
      //
      // Un par epreuve ou le joueur est classe. On prend le creneau le plus
      // recent parmi ceux qui sont ouverts, puis TOUTES ses lignes : trois
      // defis d'un meme midi sont un seul midi, et le jeu les pose cote a cote.
      //
      // Les instants d'ouverture et d'expiration sont ranges dans la ligne :
      // la route n'a donc pas a savoir dans quel fuseau vit le joueur, ce
      // qu'elle ne pouvait de toute facon pas deviner — elle se rabattait sur
      // l'heure de Paris et rendait un objectif du midi encore « en cours » a
      // minuit. Les lignes d'avant la fenetre gardent la regle du jour.
      const t = Date.now();
      const jour = heureLocale(new Date(), 'Europe/Paris').jour;
      const { results: lignes } = await env.DB.prepare(
        `SELECT * FROM objectifs
          WHERE name_key = ?
            AND (ouvre_le IS NULL OR ouvre_le <= ?)
            AND ((expire_le IS NULL AND jour >= ?) OR expire_le > ?)
          ORDER BY cree_le DESC`
      ).bind(cle, t, jour, t).all();
      // Le tri des jeux AVANT le choix du creneau : le creneau le plus recent
      // doit etre celui d'un defi que ce jeu sait courir, pas celui d'un
      // 110 m haies qu'on s'apprete a lui cacher.
      const ouverts = (lignes || [])
        .filter(o => epreuves.includes(o.race_key || OBJ_EPREUVE));
      if (!ouverts.length) return json({ objectif: null, objectifs: [], tete: null });

      const recent = ouverts[0];
      const duCreneau = ouverts
        .filter(o => o.jour === recent.jour && o.creneau === recent.creneau)
        // L'ordre du programme : 100, 200, 400, puis les haies. C'est celui
        // des cartes a l'ecran, et il ne doit pas dependre de l'ordre
        // d'insertion.
        .sort((a, b) => EPREUVES_DEFI.indexOf(a.race_key)
                      - EPREUVES_DEFI.indexOf(b.race_key));

      const vus = [];
      // L'EPREUVE DE TETE, par la regle de la notification : le meilleur
      // rang, et l'ordre du programme a rang egal. C'est elle qui a parle sur
      // l'ecran verrouille ; le jeu qu'on ouvre en la touchant doit montrer
      // son accueil, et pas celui de l'autre jeu.
      let tete = null, rangDeTete = Infinity;
      for (const o of duCreneau) {
        // Le rang est celui de SA distance : etre deuxieme au 100 m ne dit
        // rien de ce qu'on vaut sur un tour de piste.
        const rang = await getRank(env.DB, o.race_key || OBJ_EPREUVE, o.pb_ms);
        if (rang < rangDeTete) { tete = o.race_key || OBJ_EPREUVE; rangDeTete = rang; }
        const texte = texteObjectif(o, rang, langue, true);
        vus.push({
          creneau: o.creneau, jour: o.jour, epreuve: o.race_key,
          cible_ms: o.cible_ms, pb_ms: o.pb_ms,
          tentatives: o.tentatives, meilleur_ms: o.meilleur_ms,
          valide: !!o.valide_le, points: o.points,
          // La graine et l'expiration servent au jeu : la premiere pour courir
          // la MEME piste que tout le monde, la seconde pour dire combien de
          // temps il reste. La graine n'est pas un secret — elle se recalcule
          // a partir du jour, du creneau et de l'epreuve — mais la renvoyer
          // evite au jeu de refaire le hachage et de se tromper d'un bit.
          graine: o.graine ?? null,
          ouvre_le: o.ouvre_le ?? null,
          expire_le: o.expire_le ?? null,
          // Les trois seuils, calcules ici plutot que dans le jeu : ils
          // dependent du bareme, et un bareme recopie cote client est un
          // bareme qui derive au premier reglage.
          seuils: seuilsDe(o.pb_ms, o.cible_ms, directionDe(o.race_key)),
          palier: o.palier ?? null,
          titre: texte.titre, texte: texte.corps,
        });
      }

      // `objectif` au singulier reste rendu, et c'est le 100 m quand il existe :
      // un jeu d'avant les trois distances ne lit que ce champ-la, et doit
      // continuer a trouver le defi qu'il sait courir.
      const seul = vus.find(v => v.epreuve === OBJ_EPREUVE) || vus[0] || null;
      return json({ objectif: seul, objectifs: vus, tete });
    }

    /* -----------------------------------------------------------------
       UNE TENTATIVE, ET CE QU'IL FAUT POUR L'ACCEPTER
       -----------------------------------------------------------------
       Cette route acceptait `{nom, ms}`. Rien d'autre : pas d'appareil, pas de
       preuve, pas de bornes. N'importe qui pouvait valider l'objectif de
       n'importe quel joueur du classement, ou s'attribuer un 5,00 s, avec une
       ligne de curl et sans rien savoir de lui.

       Quatre verrous, du moins cher au plus cher :

         L'APPAREIL. Le meme controle que `/race` et `/submit` — un nom
         reserve n'accepte que les appareils de son proprietaire. C'est ce qui
         retire « valider a la place d'un autre » de la table.

         LES BORNES. Les memes que partout ailleurs ici.

         LE DELAI. Deux tentatives a moins de huit secondes n'ont pas ete
         courues. Sans lui, le bonus de perseverance se ramasse en trois
         requetes.

         LA PREUVE. La trace de la course — la distance toutes les 80 ms, celle
         qui sert deja au fantome. Elle dit la FORME de la course : elle avance
         sans reculer, elle atteint la ligne, et elle l'atteint a l'instant
         qu'annonce le chrono.

       Cela ne rend pas la triche impossible : le moteur tourne chez le joueur.
       Cela la fait passer d'une ligne a poster a une course a fabriquer.
    ----------------------------------------------------------------- */

    /* -----------------------------------------------------------------
       LES PIECES : le solde, le bareme, et l'achat d'un Continue.
       Voir pieces.js — tout le bareme vit la-bas.
    ----------------------------------------------------------------- */

    if (url.pathname.startsWith('/pieces') && !piecesOuvertes(canal.test)) {
      return json({ error: 'not found' }, 404);
    }

    if (url.pathname === '/pieces' && request.method === 'GET') {
      const nom = cleanName(url.searchParams.get('nom') || '').trim();
      const cle = nom.toLowerCase();
      await ensurePlayerTables(env.DB);
      const reserve = cle
        ? !!(await env.DB.prepare(`SELECT 1 AS ok FROM players WHERE name_key = ?`).bind(cle).first())
        : false;
      return json({
        reserve,
        solde: reserve ? await soldeDe(env.DB, cle) : 0,
        bareme: PIECES,
        couts_continue: COUTS_CONTINUE,
        plafond_duels_par_jour: PLAFOND_DUELS_PAR_JOUR,
        gains_carriere: GAINS_CARRIERE,
        plafond_carriere_par_jour: PLAFOND_CARRIERE_PAR_JOUR,
      });
    }

    // LA CARRIERE : une etape gagnee (/pieces/etape), puis le doublement par
    // la pub du sacre (/pieces/doubler). Le montant se lit ici, jamais dans la
    // requete. Il faut un nom reserve ET cet appareil lie a lui (`crediter`
    // le verifie quand on lui passe deviceId) ; sinon rien n'est credite.
    if ((url.pathname === '/pieces/etape' || url.pathname === '/pieces/doubler')
        && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const nom = cleanName(body?.nom || '').trim();
      const cle = nom.toLowerCase();
      const deviceId = body?.device_id;
      const parcours = String(body?.parcours || '');
      const course = String(body?.course || '');
      if (!cle) return json({ error: 'nom requis' }, 400);
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      if (!/^[a-zA-Z0-9-]{8,64}$/.test(parcours)) return json({ error: 'parcours invalide' }, 400);
      if (!/^[a-zA-Z0-9_-]{0,24}$/.test(course)) return json({ error: 'course invalide' }, 400);
      await ensurePlayerTables(env.DB);
      const opts = { deviceId, test: canal.test };
      if (url.pathname === '/pieces/doubler') {
        const r = await doublerCarriere(env.DB, cle, parcours, course, opts);
        return json({ ...r, solde: await soldeDe(env.DB, cle) });
      }
      const etape = Number(body?.etape);
      const gain = gainDeLEtape(etape);
      if (gain == null) return json({ error: 'etape invalide' }, 400);
      const credite = await crediterPieces(env.DB, cle, 'carriere',
        `${parcours}:${course}:${etape}`, gain, opts);
      return json({ ok: true, credite, solde: await soldeDe(env.DB, cle) });
    }

    if (url.pathname === '/pieces/continue' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const nom = cleanName(body?.nom || '').trim();
      const cle = nom.toLowerCase();
      const deviceId = body?.device_id;
      const parcours = String(body?.parcours || '');
      const essai = Number(body?.essai);
      if (!cle) return json({ error: 'nom requis' }, 400);
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      if (!/^[a-zA-Z0-9-]{8,64}$/.test(parcours)) return json({ error: 'parcours invalide' }, 400);
      if (!Number.isInteger(essai) || essai < 0) return json({ error: 'essai invalide' }, 400);
      // DEPENSER EXIGE UN NOM RESERVE ET CET APPAREIL LIE A LUI. `peutUtiliser`
      // laisse passer un nom libre ; ici un nom libre n'a pas de solde a
      // depenser, et on le dit plutot que de rendre un 403 muet.
      await ensurePlayerTables(env.DB);
      const lie = await env.DB.prepare(
        `SELECT 1 AS ok FROM player_devices WHERE name_key = ? AND device_id = ?`
      ).bind(cle, deviceId).first();
      if (!lie) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/pieces/continue', nameKey: cle, deviceId }));
        return json({ ok: false, raison: 'nom' }, 403);
      }
      return json(await acheterContinue(env.DB, cle, parcours, essai));
    }

    if (url.pathname === '/objectif/tentative' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const nom = String(body?.nom || '').trim();
      const deviceId = body?.device_id;
      const ms = Math.round(Number(body?.ms));
      const langue = body?.langue === 'en' ? 'en' : 'fr';
      // QUELLE DISTANCE A ETE COURUE. Trois defis sont ouverts en meme temps,
      // et c'est la course qui designe celui qu'elle vise — un 400 m ne valide
      // pas le 100 m. Un jeu d'avant les trois distances n'envoie rien : sa
      // course est un 100 m, la seule qu'il sache courir en defi.
      const epreuve = String(body?.epreuve || OBJ_EPREUVE);

      if (!nom) return json({ error: 'nom requis' }, 400);
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      if (!EPREUVES_DEFI.includes(epreuve)) return json({ error: 'epreuve invalide' }, 400);
      if (!Number.isFinite(ms) || ms < MIN_TIME_MS || ms > MAX_TIME_MS) {
        return json({ error: 'temps invalide' }, 400);
      }

      const cle = nom.toLowerCase();
      if (!await peutUtiliser(env.DB, cle, deviceId)) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/objectif/tentative', nameKey: cle, deviceId: deviceId }));
        return json({ error: 'nom reserve', pris: true }, 403);
      }

      // La preuve, avant tout enregistrement. Une course qui ne tient pas
      // debout ne doit pas compter comme tentative — sinon la refuser
      // reviendrait quand meme a faire avancer le compteur du bonus.
      const griefs = verifierTrace(cleanTrace(body?.trace), ms, epreuve);
      if (griefs.length) {
        await signaler(env.DB, {
          nameKey: cle, deviceId, quoi: 'trace',
          detail: griefs.join(' ; '), tempsMs: ms,
        });
        return json({ error: 'course invalide', griefs }, 422);
      }
      // Apres la preuve, pas avant : une trace qui ne tient pas debout garde sa
      // reponse (422, et ses griefs). Ce qui arrive ici a une trace qui soutient
      // son chrono — et un chrono sous ce que la physique du 100/200/400 m
      // permet (plancher.js) n'est pas une course, trace fabriquee a sa mesure.
      if (sousLePlancher(epreuve, ms)) return json({ error: MESSAGE_PLANCHER }, 400);

      const res = await enregistrerTentative(env.DB, cle, nom, ms, new Date(), epreuve, { test: canal.test });
      if (!res) return json({ objectif: null });
      if (res.refuse) return json({ refuse: res.refuse, attendreMs: res.attendreMs }, 429);

      // La vraisemblance ne refuse rien : elle note. Un joueur progresse, un
      // joueur s'entraine, un joueur prete son telephone a plus rapide que
      // lui. Reprendre son record a quelqu'un qui vient de le battre serait la
      // pire facon d'attraper le mauvais.
      const v = vraisemblance(ms, res.pbMs, await nombreDeCourses(env.DB, cle));
      if (v.suspect) {
        await signaler(env.DB, {
          nameKey: cle, deviceId, quoi: 'bond',
          detail: `${(v.bond * 100).toFixed(1)} % d'un coup`,
          tempsMs: ms, pbMs: res.pbMs,
        });
      }

      return json({ resultat: res, texte: texteResultat(res, langue) });
    }

    /* -----------------------------------------------------------------
       LES NOTIFICATIONS : ce qu'on en sait, et ce que le joueur en decide.
    ----------------------------------------------------------------- */

    // Une notification a ete touchee. Le jeu le dit en s'ouvrant, et c'est la
    // seule facon de connaitre un taux d'ouverture : rien d'autre ne remonte.
    if (url.pathname === '/notifications/ouverte' && request.method === 'POST') {
      let body; try { body = await request.json(); } catch { body = {}; }
      const nom = String(body?.nom || '').trim();
      const type = String(body?.type || 'objectif').slice(0, 20);
      if (!nom) return json({ error: 'nom requis' }, 400);
      await noterOuverture(env.DB, nom.toLowerCase(), type);
      return json({ ok: true });
    }

    // LES REGLAGES DE NOTIFICATIONS (notif-reglages.js, 21/12/2026) : les
    // familles coupees sur cet appareil. GET ?device_id= ; POST { device_id, coupes }.
    if (url.pathname === '/notifications/reglages') {
      if (request.method === 'GET') {
        const d = url.searchParams.get('device_id');
        if (!isValidDeviceId(d)) return json({ error: 'device_id invalide' }, 400);
        return json({ coupes: await coupesDe(env.DB, d), categories: CATEGORIES_NOTIF });
      }
      if (request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        if (!isValidDeviceId(body?.device_id)) return json({ error: 'device_id invalide' }, 400);
        return json({ ok: true, coupes: await poserCoupes(env.DB, body.device_id, body.coupes) });
      }
    }

    // Une ou deux par jour. Le choix du joueur l'emporte sur celui qu'on fait
    // pour lui — et il doit pouvoir revenir en arriere, donc on rend l'etat.
    if (url.pathname === '/notifications/rythme') {
      const nom = String((url.searchParams.get('nom') || '')).trim();
      if (request.method === 'GET') {
        if (!nom) return json({ error: 'nom requis' }, 400);
        return json(await rythmeDe(env.DB, nom.toLowerCase()));
      }
      if (request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        const n = String(body?.nom || '').trim();
        const deviceId = body?.device_id;
        const rythme = String(body?.rythme || '');
        if (!n) return json({ error: 'nom requis' }, 400);
        if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
        if (!RYTHMES.includes(rythme)) return json({ error: 'rythme invalide' }, 400);
        // Le meme controle que partout : un reglage se change depuis un
        // appareil du proprietaire, pas depuis n'importe lequel.
        if (!await peutUtiliser(env.DB, n.toLowerCase(), deviceId)) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/notifications/rythme', nameKey: n.toLowerCase(), deviceId: deviceId }));
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        await poserRythme(env.DB, n.toLowerCase(), rythme);
        return json({ ok: true, rythme });
      }
    }

    // Les chiffres : taux d'ouverture par creneau et par tournure, et les
    // raisons de non-envoi. Sous cle d'administration.
    if (url.pathname === '/notifications/chiffres' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      const jours = Math.min(Number(url.searchParams.get('jours')) || 30, 365);
      const depuis = Date.now() - jours * 86400000;
      return json({
        jours,
        ouverture: await tauxOuverture(env.DB, depuis),
        non_envoyees: await raisonsDeNonEnvoi(env.DB, depuis),
      });
    }

    // Les sept chiffres de l'Objectif du jour. Sous cle d'administration :
    // ils comptent des joueurs, meme s'ils n'en nomment aucun.
    if (url.pathname === '/objectif/mesures' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      const jours = Math.min(Number(url.searchParams.get('jours')) || 30, 365);
      // Les trois tables que `mesures` lit, et dont elle n'est proprietaire
      // d'aucune. Sans ces lignes, la route rend 500 sur une base neuve —
      // troisieme fois que ce module s'y prend les pieds, et la troisieme fois
      // ne s'est vue qu'en montant un worker sur une base vierge.
      await ensureObjectifTables(env.DB);
      await ensureRaceTable(env.DB);
      return json(await mesures(env.DB, jours));
    }

    // Les courses a regarder. Sous cle d'administration : elles nomment des
    // joueurs, et rien ne dit encore qu'ils ont triche.
    //
    // `/objectif/suspectes` et non `/signalements` : ce dernier appartient a la
    // moderation des duels, comme la table du meme nom.
    if (url.pathname === '/objectif/suspectes' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      const n = Math.min(Number(url.searchParams.get('n')) || 100, 500);
      return json({ suspectes: await listerSuspectes(env.DB, n) });
    }

    if (url.pathname === '/objectif/classement' && request.method === 'GET') {
      const n = Math.min(Number(url.searchParams.get('n')) || 100, 500);
      return json({ classement: await classementObjectifs(env.DB, n) });
    }

    /* -----------------------------------------------------------------
       LA CARRIERE D'ATHLETE : les records des vrais joueurs (athletes.js)
       Un nom reserve, un appareil relie, une trace qui tient — sinon rien.
    ----------------------------------------------------------------- */

    if (url.pathname === '/athlete/record' && request.method === 'POST') {
      let b;
      try { b = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      if (!b || !isValidDeviceId(b.device_id)) return json({ error: 'device_id invalide' }, 400);
      const nom = cleanName(b.name), key = nom.trim().toLowerCase();
      if (!(await appareilRelie(env.DB, key, b.device_id))) return json({ ok: false, non_relie: true }, 403);
      const refus = refusDuRecord(b);
      if (refus) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/athlete/record', nameKey: key, deviceId: b.device_id }));
        return json({ error: refus }, 400);
      }
      return json(await noterRecordAthlete(env.DB, {
        nameKey: key, nom, deviceId: b.device_id, epreuve: b.epreuve, categorie: b.categorie, sexe: b.sexe,
        departement: b.departement, region: b.region, chronoMs: Number(b.chrono_ms),
      }));
    }

    if (url.pathname === '/athlete/classement' && request.method === 'GET') {
      const q = url.searchParams, echelle = q.get('echelle') || 'dep';
      const epreuve = q.get('epreuve'), categorie = q.get('categorie'), sexe = q.get('sexe');
      if (!EPREUVES_ATHLETE.includes(epreuve) || !CATEGORIES_ATHLETE.includes(categorie) || (sexe !== 'f' && sexe !== 'm')
          || !['dep', 'region', 'france'].includes(echelle)
          || (echelle === 'region' && !REGIONS_ATHLETE.includes(q.get('region')))
          || (echelle === 'dep' && !/^[0-9AB]{2,3}$/.test(q.get('code') || ''))) {
        return json({ error: 'parametres invalides' }, 400);
      }
      return json({ lignes: await classementAthletes(env.DB, { epreuve, categorie, sexe, echelle, code: q.get('code'), region: q.get('region') }) });
    }

    /* -----------------------------------------------------------------
       LE RECORD PERSONNEL
       -----------------------------------------------------------------
       Par le NOM, tous appareils confondus — c'est la difference avec
       `/rank`, qui repond pour un appareil. Un joueur qui a un telephone et
       un ordinateur a un record, pas deux, et c'est celui-la que le jeu
       affiche et que l'objectif calibre.
    ----------------------------------------------------------------- */

    // LES RECORDS DU MONDE, DU CONTINENT, DU PAYS ET DU STADE (records-monde.js).
    //
    // `/records?race=100&nom=Lab1&stade=day` : ce qui concerne un joueur sur
    // une course — le monde, son continent, son pays (selon son drapeau), et
    // le stade ou il va courir. Le jeu l'affiche au depart et sur le stade.
    // Sans nom, le monde et le stade seulement.
    if (url.pathname === '/records' && request.method === 'GET') {
      const race = url.searchParams.get('race') || '100';
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      const nameKey = (url.searchParams.get('nom') || '').trim().toLowerCase();
      const stade = url.searchParams.get('stade');
      await ensureScoreGhost(env.DB);
      const r = await recordsDuJoueur(env.DB, race, nameKey || null);
      return json({ ...r, stade: stadeValide(stade) ? (await recordDuStade(env.DB, stade, race)) || { stade } : null });
    }
    // `/records/tableau?race=100` : tous les records d'une epreuve — le monde,
    // chaque continent, chaque pays, chaque stade. L'onglet RECORDS du Top 500.
    if (url.pathname === '/records/tableau' && request.method === 'GET') {
      const race = url.searchParams.get('race') || '100';
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      await ensureScoreGhost(env.DB);
      const tout = await recordsDeLEpreuve(env.DB, race);
      return json({ ...tout, stades: await recordsDesStades(env.DB, race) });
    }

    if (url.pathname === '/record' && request.method === 'GET') {
      const nom = (url.searchParams.get('nom') || '').trim();
      const race = url.searchParams.get('race') || '100';
      if (!nom) return json({ error: 'nom requis' }, 400);
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      await ensureScoreGhost(env.DB);
      await ensureRaceTable(env.DB);
      return json(await recordDuJoueur(env.DB, nom.toLowerCase(), race));
    }

    // Repare les records qui ont deja derive, en relisant l'historique.
    //
    // Sous cle d'administration comme /duels/recalculer, et pour la meme
    // raison : la route reecrit une colonne que lit le classement de tout le
    // monde. Elle se rejoue sans dommage — elle ne remplace jamais un record
    // par une valeur moins bonne — mais cela n'en fait pas une route publique.
    if (url.pathname === '/records/recalculer' && request.method === 'POST') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      await ensureScoreGhost(env.DB);
      await ensureRaceTable(env.DB);
      // `creer=1` fait ENTRER au classement les joueurs nommes qui ont des
      // courses sans ligne de score. Ce n'est plus une reparation, c'est un
      // changement de tableau public : il se demande, il ne se decide pas ici.
      let corps; try { corps = await request.json(); } catch { corps = {}; }
      const creer = (corps && corps.creer === true)
        || url.searchParams.get('creer') === '1';
      return json(await recalculerRecords(env.DB, { creer }));
    }

    /* ----------------------------------------------------------- l'heure
       L'HEURE DU SERVEUR, ET RIEN D'AUTRE.

       L'edition limitee d'Halloween ouvre une course par jour du 19 au
       31 octobre. Si la date se lisait sur l'appareil du joueur, avancer sa
       montre de treize jours ouvrirait toute l'edition en trente secondes —
       et une edition limitee dont on peut voir la fin le premier jour n'est
       plus une edition limitee.

       C'est le meme principe que le depart des salles, et depart.js l'ecrit
       deja : la date est ici PARCE QU'ELLE NE PEUT PAS ETRE LA-BAS. L'horloge
       du joueur lui appartient ; celle-ci, non.

       CETTE ROUTE NE SAIT RIEN DU MODE, et c'est voulu. Elle ne dit pas quelle
       nuit est ouverte — elle dit l'heure. Le calendrier se calcule chez le
       client (game/halloween-calendrier.ts), ou il est eprouve par un harnais ;
       le mettre ici obligerait a le tenir a deux endroits, et a redeployer le
       serveur pour corriger une date.

       AUCUNE BASE, AUCUN CANAL, AUCUN SECRET. Elle repond la meme chose a
       tout le monde, ce qui la rend triviale a mettre en cache cote client et
       sans interet a marteler. Pas de limite d'appels pour la meme raison :
       l'en-tete `Date` de n'importe quelle requete donne deja cette
       information, et c'est d'ailleurs le repli du client quand cette route
       ne repond pas. */
    if (url.pathname === '/now' && request.method === 'GET') {
      return json({ ms: Date.now() });
    }

    // Les versions des stores, que l'application compare a la sienne au
    // lancement (voir app-version.js). Meme reponse pour tous, en cache court.
    if (url.pathname === '/app/version' && request.method === 'GET') {
      const r = json(versionsDesStores(env));
      r.headers.set('Cache-Control', 'public, max-age=300');
      return r;
    }

    // La salle noire : fermee tant que la premiere serie du Championnat de France en salle n'est pas partie.
    // Hors du verrou /champ/ (canal de test) : le jour J, elle s'ouvre pour tout le monde.
    if (url.pathname === '/salle-noire' && request.method === 'GET') {
      return json({ ouvert: await salleNoireOuverte(env.DB) });
    }

    // ------------------------------------------------------- classement
    if (url.pathname === '/leaderboard' && request.method === 'GET') {
      const race = url.searchParams.get('race');
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      // getLeaderboard lit la colonne trace : elle doit exister avant.
      await ensureScoreGhost(env.DB);
      const by = url.searchParams.get('by') === 'run' ? 'run' : 'race';
      const entries = await getLeaderboard(env.DB, race, by);
      return json({ race, by, entries });
    }

    if (url.pathname === '/submit' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }

      const { device_id, race_key, name, time_ms, best_split_ms, trace } = body || {};
      if (!ALLOWED_RACES.has(race_key)) return json({ error: 'race invalide' }, 400);
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      // Le cumul sentinelle n'est pas un chrono : il dit « pas de parcours
      // complet derriere », et c'est ce que porte tout record du monde couru
      // hors carriere. Il passe donc quel que soit le plafond des vrais
      // chronos. La garde est ICI et pas dans MAX_TIME_MS : elargir le plafond
      // partage desserrerait du meme geste /race, /objectif/tentative et les
      // deux routes de duel, qui n'attendent que des courses reelles.
      const t = Math.round(Number(time_ms));
      if (t !== NO_RUN_MS && (!Number.isFinite(t) || t < MIN_TIME_MS || t > MAX_TIME_MS)) {
        return json({ error: 'temps invalide' }, 400);
      }
      // le meilleur chrono individuel ne peut pas depasser le temps total
      let split = Math.round(Number(best_split_ms));
      if (!Number.isFinite(split) || split <= 0 || split > t) split = t;
      // Le plancher de l'epreuve (plancher.js), sur le cumul ET sur le meilleur
      // chrono. C'est LUI qui classe — `getRank` se joue sur `bestSplit` — et
      // le controle sur le cumul ne le couvrait pas : `best_split_ms: 1`
      // passait. La sentinelle n'est pas un chrono, et elle est au-dessus du
      // plancher de toute facon.
      if ((t !== NO_RUN_MS && sousLePlancher(race_key, t)) || sousLePlancher(race_key, split)) {
        return json({ error: MESSAGE_PLANCHER }, 400);
      }
      const cleanedName = cleanName(name);
      // Un nom reserve n'accepte que les appareils de son proprietaire :
      // sans cela la reservation ne protegerait rien.
      if (!await peutUtiliser(env.DB, cleanedName.trim().toLowerCase(), device_id)) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/submit', nameKey: cleanedName.trim().toLowerCase(), deviceId: device_id }));
        return json({ error: 'nom reserve', pris: true }, 403);
      }
      const now = Date.now();
      await ensureScoreGhost(env.DB);

      // La ligne de CE nom sur cet appareil (records.js, ligneDuNom) : sans
      // cela, une carriere finie sous un nouveau nom renommait la ligne de
      // l'ancien et lui prenait son record.
      const { cle: cleLigne, ligne: existing } = await ligneDuNom(env.DB, device_id, race_key, cleanedName);

      // Le meilleur chrono individuel doit survivre indefiniment pour cet
      // appareil/course, meme si c'est un run avec un moins bon temps total
      // qui l'a produit : on ne le remplace jamais par une valeur pire.
      const bestSplit = existing ? Math.min(split, existing.best_split_ms || split) : split;

      // Ce chrono ameliore-t-il celui de l'appareil ? C'est le seul cas ou il y
      // a quelque chose a prouver : un chrono moins bon n'entre nulle part.
      const nouveauMeilleur = !existing || !(existing.best_split_ms > 0)
        || split < existing.best_split_ms;
      // Et le record du JOUEUR avant cette course, tous appareils confondus :
      // c'est a lui que se mesure un bond. Lu avant l'ecriture, qui le
      // remplacerait par le chrono qu'on veut juger.
      const nameKey = cleanedName.trim().toLowerCase();
      const recordAvant = nouveauMeilleur ? await env.DB.prepare(
        `SELECT MIN(best_split_ms) AS m FROM scores
          WHERE race_key = ? AND lower(trim(name)) = ? AND best_split_ms > 0`
      ).bind(race_key, nameKey).first() : null;

      if (!existing || t < existing.time_ms) {
        await env.DB.prepare(
          `INSERT INTO scores (device_id, race_key, name, time_ms, best_split_ms, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(device_id, race_key) DO UPDATE SET
             name = excluded.name, time_ms = excluded.time_ms,
             best_split_ms = excluded.best_split_ms, updated_at = excluded.updated_at`
        ).bind(cleLigne, race_key, cleanedName, t, bestSplit, now).run();
      } else {
        await env.DB.prepare(
          `UPDATE scores SET name = ?, best_split_ms = ? WHERE device_id = ? AND race_key = ?`
        ).bind(cleanedName, bestSplit, cleLigne, race_key).run();
      }

      // La trace n'accompagne que le meilleur chrono par course : c'est elle
      // qu'un adversaire affrontera en fantome depuis le tableau.
      const tr = cleanTrace(trace);
      // Une trace qui ne raconte pas le chrono annonce n'a pas ete courue avec
      // lui. On ne la range pas comme fantome, sans refuser le score : voir
      // `traceIncoherente`. `tr` reste jugee plus bas par `verifierTrace`, qui
      // signale ce qui cloche — l'ecarter du fantome ne l'efface pas du constat.
      if (split === bestSplit && tr.length && !traceIncoherente(race_key, split, tr)) {
        await env.DB.prepare(
          `UPDATE scores SET trace = ?, trace_ms = ? WHERE device_id = ? AND race_key = ?`
        ).bind(JSON.stringify(tr), bestSplit, cleLigne, race_key).run();
      }

      const bestTime = existing && existing.time_ms < t ? existing.time_ms : t;
      // le rang se joue sur le meilleur chrono d'une course, pas sur le cumul
      const rank = await getRank(env.DB, race_key, bestSplit);
      const entries = await getLeaderboard(env.DB, race_key);

      // LA PREUVE DU RECORD, et elle ne refuse rien.
      //
      // Jusqu'ici le classement etait la seule porte du jeu qui ne demandait
      // aucune preuve : `/objectif/tentative` verifie la trace, `/submit` la
      // rangeait sans la lire — et le jeu ne l'envoyait meme pas. Le 29
      // septembre 2026, les 456 lignes de `scores` etaient toutes sans trace,
      // record du monde compris : impossible de dire s'il avait ete couru.
      //
      // On juge donc ici chaque chrono qui ameliore celui de l'appareil, avec les
      // regles de preuve.js, et l'on NOTE ce qui cloche sans rien refuser : un
      // record retire sur un soupcon, c'est le pire tort qu'on puisse faire au
      // bon joueur. La table `courses_suspectes` se lit ensuite a tete reposee.
      //
      // Une trace absente ne se signale qu'au sommet du classement. Les
      // applications d'avant cette version n'en envoient pas, et elles
      // rempliraient la table de chronos ordinaires ; en tete, en revanche, un
      // chrono sans preuve est precisement ce qu'on veut savoir.
      if (nouveauMeilleur) {
        ctx.waitUntil((async () => {
          const griefs = tr.length ? verifierTrace(tr, split, race_key)
            : (rank <= RANG_SANS_TRACE_SIGNALE ? ['trace absente'] : []);
          if (griefs.length) {
            await signaler(env.DB, {
              nameKey, deviceId: device_id, quoi: 'trace',
              detail: griefs.join(' ; '), tempsMs: split,
            });
          }
          const pb = recordAvant && recordAvant.m;
          const v = vraisemblance(split, pb, await nombreDeCourses(env.DB, nameKey));
          if (v.suspect) {
            await signaler(env.DB, {
              nameKey, deviceId: device_id, quoi: 'bond',
              detail: `${(v.bond * 100).toFixed(1)} % d'un coup`,
              tempsMs: split, pbMs: pb,
            });
          }
        })());
      }

      // Ce chrono vient-il de produire un moment qui se raconte ? La question
      // se pose ici parce que c'est ici qu'on a tout : le classement relu, le
      // rang, et le nom. La poser ailleurs obligerait a redemander les trois.
      //
      // `waitUntil` et pas `await` : le joueur attend son classement, et il
      // n'a pas a payer l'ecriture d'une ligne qui ne le concerne pas. Si le
      // signalement echoue, il echoue seul et en silence — voir `noter()`.
      ctx.waitUntil(regarderClassement(canal, race_key, cleanedName, bestSplit, entries));
      if (nouveauMeilleur) {
        ctx.waitUntil(prevenirRecordsBattus(env, env.DB, {
          epreuve: race_key, deviceId: cleLigne, ancien: existing?.best_split_ms, ms: split,
        }));
      }

      // Les caps de frequentation. Ils se regardent ici plutot que dans /stats :
      // /stats est une lecture, et une lecture ne doit pas ecrire — un tableau
      // de bord ouvert deux fois signalerait deux fois le meme cap. Une course
      // enregistree, elle, est un evenement, et c'est le bon moment pour
      // demander si le compteur vient de passer un rond.
      //
      // La table `reseaux_caps` est ce qui rend l'appel repetable : elle retient
      // les seuils deja franchis, donc l'appeler a chaque course ne produit un
      // moment qu'une fois.
      ctx.waitUntil((async () => {
        try {
          const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores`).first();
          await regarderCap(canal, 'joueurs', n && n.n);
        } catch { /* un cap manque ne casse rien */ }
      })());

      return json({ race: race_key, rank, best_time_ms: bestTime,
                    best_split_ms: bestSplit, entries });
    }

    if (url.pathname === '/sauts/direct' && request.headers.get('Upgrade') === 'websocket') {
      const q = url.searchParams;
      const name = cleanName(q.get('name'));
      if (name.toLowerCase() === 'anonyme' || !await nomReserveIci(env.DB, name.toLowerCase(), q.get('device'))) {
        return json({ error: 'pseudo non associé' }, 403);
      }
      const creer = !q.has('code');
      const code = creer ? makeCode() : q.get('code').toUpperCase();
      if (!/^[A-Z0-9]{6}$/.test(code)) return json({ error: 'code invalide' }, 400);
      if (!env.SALLES_SAUTS) return json({ error: 'direct indisponible' }, 503);
      const id = env.SALLES_SAUTS.idFromName((canal.test ? 'test-' : 'prod-') + code);
      const cible = new URL(request.url);
      cible.search = new URLSearchParams({ code, nom: name, creer: creer ? '1' : '0',
        epreuve: q.get('epreuve') || '', places: q.get('places') || '', tournoi: q.get('tournoi') || '',
        canal: canal.test ? 'test' : 'prod' });
      return env.SALLES_SAUTS.get(id).fetch(new Request(cible, request));
    }

    if (url.pathname.startsWith('/sauts/')) {
      const action = url.pathname.slice('/sauts/'.length);
      const lecture = action === 'top' || action === 'arene' || action === 'records';
      if (request.method !== (lecture ? 'GET' : 'POST')) return json({ error: 'méthode invalide' }, 405);
      let body;
      try { body = lecture ? Object.fromEntries(url.searchParams) : await request.json(); }
      catch { return json({ error: 'JSON invalide' }, 400); }
      if (!body || typeof body.epreuve !== 'string') return json({ error: 'épreuve invalide' }, 400);
      const name = cleanName(body.name);
      if (!lecture && (typeof body.name !== 'string' || name.toLowerCase() === 'anonyme'
          || !await nomReserveIci(env.DB, name.toLowerCase(), body.device_id))) {
        return json({ error: 'pseudo non associé' }, 403);
      }
      const { corps, status } = action === 'fantome'
        ? await fantomeSauts(env.DB, name, body, makeCode)
        : await sauts(env.DB, action, body.epreuve, name, body, canal.test);
      // Le fantome envoye a des adversaires (15/12/2026) : comme le defi de
      // Sprinter, on dit qui a vraiment ete joint, et on les previent — la
      // boite si le jeu est ouvert, la notification sinon. Un nom qu'aucun
      // appareil ne reclame est garde dans ses defis recus, sans sonnerie.
      if (action === 'fantome' && status === 200 && Array.isArray(corps.cibles) && corps.cibles.length) {
        const cles = corps.cibles.map(n => n.toLowerCase());
        let lignes = [];
        try {
          ({ results: lignes } = await env.DB.prepare(`SELECT name_key, device_id FROM player_devices
            WHERE name_key IN (${cles.map(() => '?').join(',')})`).bind(...cles).all());
        } catch { /* personne de joignable : le defi reste dans leurs defis recus */ }
        const joints = new Set((lignes || []).map(l => l.name_key));
        const appareils = (lignes || []).map(l => l.device_id).filter(Boolean);
        corps.prevenus = corps.cibles.filter(n => joints.has(n.toLowerCase()));
        if (appareils.length) {
          ctx.waitUntil(Promise.allSettled([...new Set(appareils)]
            .map(d => sonnerEtPush(env, d, 'defi_saut', canal.test))));
        }
      }
      // LE DUEL DE SAUT SE REGLE COMME UN DUEL DE COURSE (22/12/2026 ; pour tous
      // le 23/12) : les points, la serie, la piece du vainqueur, et la sonnerie
      // chez celui qui a lance. Voir duel-sauts.js. Un echec ici ne perd pas la
      // reponse : elle est deja ecrite, et la rejouer reglera le duel.
      if (action === 'fantome' && status === 200 && (DUEL_SAUT_PUBLIC || canal.test) && !corps.createur && Array.isArray(corps.resultats)) {
        try {
          if (body.operation === 'lire') corps.duel = corps.resultats.length ? await lireDuelSaut(env.DB, corps.code, name) : null;
          else if (body.operation === 'repondre') {
            const duel = await reglerDuelSaut(env.DB, corps, name);
            corps.duel = duel;
            if (duel && !duel.deja) {
              const lanceur = corps.nom.trim().toLowerCase();
              const ref = `${duel.id}:${name.toLowerCase()}`;
              if (duel.issue === 'opponent') {
                duel.pieces = await crediterPieces(env.DB, name, 'duel', ref, PIECES.duel,
                  { deviceId: body.device_id, test: canal.test });
              } else if (duel.issue === 'challenger') {
                await crediterPieces(env.DB, corps.nom, 'duel', ref, PIECES.duel, { test: canal.test });
              }
              ctx.waitUntil(sonnerParNom(env, lanceur, 'duel', canal.test));
            }
          }
        } catch (e) { console.log('duel de saut KO', String(e && e.message || e)); }
      }
      return json(corps, status);
    }

    if (url.pathname === '/rank' && request.method === 'GET') {
      const race = url.searchParams.get('race');
      const deviceId = url.searchParams.get('device_id');
      if (!ALLOWED_RACES.has(race) || !isValidDeviceId(deviceId)) {
        return json({ error: 'parametres invalides' }, 400);
      }
      const row = await env.DB.prepare(
        `SELECT name, time_ms, best_split_ms FROM scores WHERE device_id = ? AND race_key = ?`
      ).bind(deviceId, race).first();
      // Sans chrono par course enregistre (ligne anterieure a la mesure), le
      // joueur n'a pas encore de place dans ce classement.
      if (!row || !(row.best_split_ms > 0)) return json({ found: false });
      const rank = await getRank(env.DB, race, row.best_split_ms);
      return json({ found: true, rank, name: row.name, time_ms: row.time_ms,
                    best_split_ms: row.best_split_ms });
    }

    // Fantome d'une ligne du classement, pour la defier depuis le TOP 500.
    // On passe par le rowid : le device_id de l'auteur n'est jamais expose.
    if (url.pathname === '/ghost' && request.method === 'GET') {
      const id = Math.round(Number(url.searchParams.get('id')));
      if (!Number.isFinite(id) || id <= 0) return json({ error: 'id invalide' }, 400);
      await ensureScoreGhost(env.DB);
      const row = await env.DB.prepare(
        `SELECT race_key, name, time_ms, best_split_ms, trace FROM scores WHERE rowid = ?`
      ).bind(id).first();
      if (!row || !row.trace) return json({ found: false });
      return json({
        found: true,
        race: row.race_key,
        name: row.name,
        split_ms: row.best_split_ms,
        total_ms: row.time_ms,
        trace: JSON.parse(row.trace),
      });
    }

    // ------------------------------------------------------- championnats
    if (url.pathname.startsWith('/champ/')) {
      if (!championnatsOuverts(canal)) {
        return json({ error: 'championnats reserves au canal de test' }, 403);
      }
      const sous = url.pathname.slice('/champ/'.length);

      if (sous === 'tribunes' && ['GET', 'POST'].includes(request.method)) {
        const edition = url.searchParams.get('edition');
        if (edition !== '8FSNUVQP') return json({ error: 'edition' }, 404);
        let bulletin = null;
        if (request.method === 'POST') {
          if (!request.headers.get('Content-Type')?.startsWith('application/json')) return json({ error: 'format' }, 415);
          try { bulletin = await request.json(); } catch { /* rejet ci-dessous */ }
          if (!bulletin || typeof bulletin !== 'object') return json({ error: 'bulletin' }, 400);
        } else if (url.searchParams.has('athlete')) {
          const cle = url.searchParams.get('athlete');
          if (!cle || cle.length > 128) return json({ error: 'athlete' }, 400);
          await ensureScoreGhost(env.DB);
          const fiche = await profilPublic(env.DB, edition, cle);
          return fiche ? json(fiche) : json({ error: 'athlete' }, 404);
        }
        const r = await tribunes(env.DB, edition, bulletin);
        return json(r, r.code || 200);
      }

      /* LA COURSE EN DIRECT D'UNE SERIE : /champ/salle/<edition>/<phase>/<course>
         suivi de rien (la WebSocket), de /etat ou de /lancer.

         Le worker ne fait qu'aiguiller, comme pour le direct — avec une
         verification de plus, et c'est la seule qui compte : cet appareil
         porte-t-il bien ce nom ? Un partant se reconnait a son nom ; sans
         cette preuve, n'importe qui pourrait prendre son couloir, ou y
         commettre un faux depart a sa place. Sans elle, on entre quand meme
         — en spectateur. `verifie` et `canal` sont poses ICI, jamais repris
         de la requete : la salle les croit sur parole. */
      if (sous.startsWith('salle/')) {
        const [edBrut, phase, courseBrut, tail] = sous.slice('salle/'.length).split('/');
        const edition = String(edBrut || '').toUpperCase();
        const course = parseInt(courseBrut || '', 10);
        if (!/^[A-Z0-9]{4,12}$/.test(edition) || !/^[a-z]{3,20}$/.test(phase || '')
            || !Number.isFinite(course) || course < 1 || course > 16) {
          return json({ error: 'course invalide' }, 400);
        }
        if (!env.SALLES_CHAMP) return json({ error: 'salle indisponible' }, 503);
        if (tail === 'lancer' && !estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        const cible = new URL(request.url);
        cible.pathname = tail === 'etat' ? '/etat' : tail === 'lancer' ? '/lancer' : '/ws';
        cible.searchParams.delete('verifie');
        cible.searchParams.delete('canal');
        cible.searchParams.set('edition', edition);
        cible.searchParams.set('phase', phase);
        cible.searchParams.set('course', String(course));
        if (canal.test) cible.searchParams.set('canal', 'test');
        if (!tail) {
          const cle = cleanName(url.searchParams.get('name') || '').trim().toLowerCase();
          const appareil = url.searchParams.get('device') || '';
          const verifie = !!cle && cle !== 'anonyme' && isValidDeviceId(appareil)
            && await peutUtiliser(env.DB, cle, appareil);
          if (verifie) cible.searchParams.set('verifie', '1');
        }
        const id = env.SALLES_CHAMP.idFromName(
          nomSalleChampionnat(canal.test, edition, phase, course));
        const rep = await env.SALLES_CHAMP.get(id).fetch(new Request(cible, request));
        if (rep.status === 101) return rep;
        return cors(new Response(rep.body, { status: rep.status,
          headers: { 'Content-Type': 'application/json' } }));
      }

      /* LE MOT DU VAINQUEUR D'UNE COURSE.
         Le serveur ne croit rien de ce que le client annonce : il relit
         lui-meme qui a gagne (voir `poserMotDeCourse`).

         `ensureChampTables` EN TETE DES DEUX ROUTES, et ce n'est pas une
         precaution decorative : `champ_mots` est une table neuve, et le bloc
         `/champ/` ne creait ses tables nulle part — elles existaient parce
         que `/profil` les creait en passant. La premiere requete sur le mot
         tombait donc sur « no such table », constate en local. */
      if (sous === 'mot' && request.method === 'POST') {
        await ensureChampTables(env.DB);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { edition, phase, course, name, device_id, texte, voix, voix_type } = body || {};
        // Le nom ne suffit plus (26/09) : le mot est diffuse en direct, et
        // n'importe qui pouvait jusqu'ici parler sous le nom du vainqueur.
        // Comme partout ailleurs, l'appareil doit porter ce nom.
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const nom = cleanName(name);
        const cle = nom.trim().toLowerCase();
        if (!(await peutUtiliser(env.DB, cle, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/mot', nameKey: cle, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = await poserMotDeCourse(env.DB, {
          edition, phase, course: Number(course), nom,
          texte, voix, voix_type,
        });
        if (r.error) {
          return json(r.raison ? { error: r.error, raison: r.raison } : { error: r.error },
                      r.code || 400);
        }
        // LE MOT EN DIRECT : ceux qui sont encore dans la salle de la course
        // le recoivent a l'instant. Par le worker seulement — la salle n'est
        // joignable que par son nom, et l'aiguillage public ci-dessus ne
        // produit jamais le chemin `/mot`. Un echec ici ne defait pas le mot :
        // il est pose, les autres le liront en revenant.
        if (env.SALLES_CHAMP) {
          ctx.waitUntil((async () => {
            try {
              const n = Number(course);
              const id = env.SALLES_CHAMP.idFromName(
                nomSalleChampionnat(canal.test, edition, phase, n));
              await env.SALLES_CHAMP.get(id).fetch(new Request('https://salle/mot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Interne': '1' },
                body: JSON.stringify({
                  edition, phase, course: n, canal: canal.test ? 'test' : '',
                  mot: { nom, texte: r.texte, a_voix: !!r.voix },
                }),
              }));
            } catch (e) {
              console.log('mot en direct KO', String(e && e.message || e));
            }
          })());
        }
        return json(r);
      }

      // La voix d'un mot, a la demande — jamais avec l'edition : elle pese
      // jusqu'a deux cents kilooctets et l'edition se recharge sans cesse.
      if (sous === 'mot' && request.method === 'GET') {
        await ensureChampTables(env.DB);
        const edition = url.searchParams.get('edition') || '';
        const phase = url.searchParams.get('phase') || '';
        const course = Number(url.searchParams.get('course'));
        if (!edition || !phase || !Number.isInteger(course)) {
          return json({ error: 'course manquante' }, 400);
        }
        const v = await voixDuMot(env.DB, edition, phase, course);
        if (!v) return json({ error: 'pas de voix' }, 404);
        return json(v);
      }

      /* CE TELEPHONE EST-IL RELIE A CE NOM ? (27/09). Le 26/09, des partants
         ne l'ont appris qu'en chambre d'appel : la salle les mettait en
         tribune. L'ecran du championnat pose la question des qu'un joueur se
         voit sur la grille, pour qu'il ait le temps de relier son telephone.
         Meme regle que la salle (`peutUtiliser`) ; on ne dit rien de plus que
         ce que cet appareil peut deja savoir de lui-meme. */
      if (sous === 'pret' && request.method === 'GET') {
        const device = url.searchParams.get('device') || '';
        if (!isValidDeviceId(device)) return json({ error: 'device invalide' }, 400);
        const cle = cleanName(url.searchParams.get('name') || '').trim().toLowerCase();
        if (!cle || cle === 'anonyme') return json({ relie: false });
        return json({ relie: await peutUtiliser(env.DB, cle, device) });
      }

      /* LA BULLE DE PRESENTATION (26/09) : la phrase qu'un partant des demies
         ou de la finale fait afficher au-dessus de sa tete pendant ses trois
         secondes de presentation. Le nom doit etre a cet appareil ; le reste
         — partant, phase, heure, texte — se verifie dans `poserBulle`.
         `ensureChampTables` en tete, pour la raison dite au-dessus du mot. */
      if (sous === 'bulle' && request.method === 'POST') {
        await ensureChampTables(env.DB);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { edition, phase, name, device_id, texte } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const nom = cleanName(name);
        const cle = nom.trim().toLowerCase();
        if (!cle || cle === 'anonyme') return json({ error: 'nom invalide' }, 400);
        if (!(await peutUtiliser(env.DB, cle, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/bulle', nameKey: cle, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = await poserBulle(env.DB, { edition, phase, nom, texte });
        if (r.error) {
          return json(r.raison ? { error: r.error, raison: r.raison } : { error: r.error },
                      r.code || 400);
        }
        return json(r);
      }

      /* LA MODERATION : retirer une bulle ou un mot que le filtre a laisse
         passer, et relire tout ce qu'une edition montre d'ecrit par des
         joueurs. Sous cle d'administration. */
      if (sous === 'moderer' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const r = await moderer(env.DB, body || {});
        return r.error ? json({ error: r.error }, r.code || 400) : json(r);
      }
      if (sous === 'moderation' && request.method === 'GET') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        const edition = String(url.searchParams.get('edition') || '').toUpperCase();
        if (!/^[A-Z0-9]{4,12}$/.test(edition)) return json({ error: 'edition invalide' }, 400);
        return json(await moderation(env.DB, edition));
      }

      /* LES FICHES DE LA PRESENTATION : palmares, niveau de duel et bilan de
         chaque partant, pour la presentation sur la piste — en direct comme
         en retransmission. `cles` : les partants a presenter, separes par
         des virgules. `avant` : l'heure de la course, pour qu'un rejeu
         n'annonce pas la medaille que la course va donner (voir fichesDe). */
      if (sous === 'fiches' && request.method === 'GET') {
        const edition = String(url.searchParams.get('edition') || '').toUpperCase();
        if (!/^[A-Z0-9]{4,12}$/.test(edition)) return json({ error: 'edition invalide' }, 400);
        const cles = String(url.searchParams.get('cles') || '').split(',');
        const avant = Number(url.searchParams.get('avant'));
        const r = await fichesDe(env.DB, edition, cles, avant);
        if (!r) return json({ error: 'edition introuvable' }, 404);
        return json(r);
      }

      // Ou en est le monde : quels pays peuvent tenir leur championnat.
      //
      // Sur une epreuve, forcement : un pays de sprinters tient son 100 m sans
      // tenir son 400 m, et une liste sans distance ne repondrait a aucune
      // question. Le 100 m par defaut, comme partout ailleurs.
      if (sous === 'pays' && request.method === 'GET') {
        const ep = url.searchParams.get('epreuve') || '100';
        if (!ALLOWED_RACES.has(ep)) return json({ error: 'epreuve inconnue', epreuve: ep }, 400);
        return json({ epreuve: ep, pays: await paysEligibles(env.DB, ep) });
      }

      // Le joueur corrige son pays.
      if (sous === 'pays' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, name, pays } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const key = cleanName(name).trim().toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/pays', nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = await choisirPays(env.DB, key, pays);
        return r.erreur ? json({ error: r.erreur, pays: r.pays }, r.code || 400) : json(r);
      }

      // Poser ou corriger la nationalite d'un joueur. Le seul geste qui passe
      // le verrou, et il est sous cle : cote joueur, un choix ne se defait pas.
      if (sous === 'nationalite' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const key = cleanName((body || {}).name).trim().toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        await ensurePlayerTables(env.DB);
        const r = await imposerPays(env.DB, key, (body || {}).pays);
        return r.erreur ? json({ error: r.erreur }, r.code || 400) : json(r);
      }

      // Les demandes de changement faites depuis le jeu, et leur traitement.
      if (sous === 'demandes' && request.method === 'GET') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        return json({ demandes: await demandesEnAttente(env.DB) });
      }
      if (sous === 'demande' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const key = String((body || {}).name_key || '').trim().toLowerCase();
        if (!key) return json({ error: 'nom invalide' }, 400);
        await ensurePlayerTables(env.DB);
        const r = await traiterDemande(env.DB, key, (body || {}).accepter === true);
        return r.erreur ? json({ error: r.erreur }, r.code || 400) : json(r);
      }

      // Le palmares d'un joueur : toutes ses medailles, datees, avec leur
      // championnat et leur distance. Public, comme le tableau des nations.
      if (sous === 'palmares' && request.method === 'GET') {
        const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
        return json({ palmares: key ? await palmaresDe(env.DB, key) : [] });
      }

      if (sous === 'titres' && request.method === 'GET') {
        const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
        return json({ titres: key ? await titresDe(env.DB, key) : [] });
      }

      // Annoncer une edition, sans la geler. C'est l'appel de production :
      // il declare la date et l'heure de cloture, et le cron fera le reste.
      //
      // `cloture` peut se forcer pour repeter un cycle sur le canal de test ;
      // absente, elle se deduit de la date de depart, ce qui est le cas normal.
      if (sous === 'annoncer' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { pays, zone, echelon, debut, epreuve, cloture, cycle } = body || {};
        const t = Number(debut);
        if (!Number.isFinite(t)) return json({ error: 'date de debut invalide' }, 400);

        // Un seul appel annonce tout un echelon : c'est ce qu'on veut faire en
        // vrai, et le faire pays par pays serait trente occasions d'oublier
        // le trente-et-unieme.
        if (cycle) {
          return json(await annoncerCycle(env.DB, {
            debutSamedi: t, echelon: echelon || 'national', epreuve,
          }));
        }

        const r = await annoncerEchelon(env.DB, {
          echelon: echelon || 'national',
          zone: zone || pays || 'MONDE',
          debutSamedi: t, epreuve, cloture,
        });
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      // Forcer une cloture avant l'heure. Deux usages, tous deux legitimes :
      // repeter un weekend complet sur le canal de test sans attendre trois
      // jours, et rattraper a la main une echeance que le cron aurait manquee.
      if (sous === 'cloturer-selection' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const id = String((body && body.edition) || '').toUpperCase();
        if (!id) return json({ error: 'edition manquante' }, 400);
        // Une edition a engagement passe par la confirmation, comme au cron.
        const r = await gelerSelection(env.DB, id);
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      // Le balayage du cron, appelable a la main pour le verifier.
      if (sous === 'echeances' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        return json(await cloturerEcheances(env.DB));
      }

      // Le prochain championnat d'un pays, annonce ou en cours.
      //
      // Cette route parle a qui n'est PAS selectionne, et c'est la seule. Tout
      // le reste des championnats ne s'adresse qu'aux trente-deux partants —
      // or ceux qu'il faut convaincre de jouer sont precisement les autres.
      if (sous === 'prochain' && request.method === 'GET') {
        const zone = String(url.searchParams.get('zone') || url.searchParams.get('pays') || '');
        const ech = url.searchParams.get('echelon') || 'national';
        return json({ edition: await prochaineEdition(env.DB, zone, ech) });
      }

      // Ou en est ce joueur par rapport a la barre des trente-deux.
      //
      // Un rang et un ecart, jamais le MMR : c'est le nombre de places qui
      // manquent qui fait rejouer, et c'est une information que le joueur peut
      // recompter lui-meme dans le classement — ce qui est tout l'interet
      // d'avoir qualifie a l'echelle visible.
      // S'engager pour l'edition a venir de son pays, ou se retirer. Sous
      // preuve de nom, comme le choix du pays : sans elle, n'importe qui
      // pourrait retirer un rival de la selection.
      if (sous === 'engager' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, name, engage } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const key = cleanName(name).trim().toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/engager', nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = await engager(env.DB, key, engage !== false);
        return r.erreur ? json({ error: r.erreur }, r.code || 400) : json(r);
      }

      // LA CONFIRMATION : confirmer, decliner, se dire disponible (liste
      // d'attente) ou s'en retirer. Meme garde que l'engagement : le nom doit
      // appartenir a l'appareil qui repond.
      if (sous === 'repondre' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, name, reponse } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const key = cleanName(name).trim().toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/repondre', nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = await repondreSelection(env.DB, key, String(reponse || ''));
        return r.erreur ? json({ error: r.erreur, statut: r.statut }, r.code || 400) : json(r);
      }

      // Forcer la fin de la confirmation : l'attribution unique, avant l'heure.
      // Pour repeter un weekend sur le canal de test sans attendre un jour.
      if (sous === 'attribuer-selection' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const id = String((body && body.edition) || '').toUpperCase();
        if (!id) return json({ error: 'edition manquante' }, 400);
        const r = await attribuerSelection(env.DB, id);
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      if (sous === 'qualifiables' && request.method === 'GET') {
        const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
        if (!key) return json({ error: 'nom manquant' }, 400);
        const ed = url.searchParams.get('edition');
        return json(await listeSelection(env.DB, key, ed ? String(ed).slice(0, 80) : null)
                    || { edition: null, lignes: [], moi: null });
      }

      if (sous === 'selection' && request.method === 'GET') {
        const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
        if (!key) return json({ error: 'nom manquant' }, 400);
        return json(await rangSelection(env.DB, key) || { pays: null });
      }

      // Ouvrir une edition SUR LE CHAMP : annonce et cloture d'un seul geste.
      // Reserve a l'exploitation, comme avant, et desormais reserve de fait aux
      // essais : en production on annonce, et l'echeance cloture. Ouvrir ici
      // gele le classement a l'instant de l'appel, ce qui est exactement ce que
      // la cloture annoncee sert a ne plus faire.
      if (sous === 'ouvrir' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { pays, zone, echelon, debut, epreuve, express, joueur } = body || {};
        // LE CHAMPIONNAT ACCELERE (CALENDRIER_EXPRESS) n'existe que sur la base de test : un weekend
        // entier en une heure n'a rien a faire dans le vrai jeu.
        if (express && !canal.test) return json({ error: 'championnat accelere : canal de test seulement' }, 403);
        // Sur la base de test, le code d'acces suffit pour un championnat accelere (le bouton du jeu de
        // test, l'auteur, 5/12) : il ne touche que cette base. Tout le reste demande la cle.
        const libre = !!express && canal.test && !!(joueur && String(joueur).trim());
        if (!libre && !estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        // Sans heure de depart, l'accelere part dans cinq minutes : le temps d'ouvrir la salle.
        const t = debut == null && express ? Date.now() + 5 * 60 * 1000 : Number(debut);
        if (!Number.isFinite(t)) return json({ error: 'date de debut invalide' }, 400);
        // Le joueur qui repete (son nom dans le jeu) : inscrit d'office, et seul a ne pas courir en fictif.
        const nomJoueur = express && joueur ? cleanName(String(joueur)).trim() : '';
        const r = await ouvrirEchelon(env.DB, {
          express: !!express,
          joueur: nomJoueur ? { cle: nomJoueur.toLowerCase(), nom: nomJoueur } : null,
          echelon: libre ? 'national' : (echelon || 'national'),
          zone: zone || pays || (express ? 'FR' : 'MONDE'),
          debutSamedi: t,
          // Absente, l'epreuve retombe sur le 100 m : les appels ecrits avant
          // qu'elle existe ouvrent donc exactement ce qu'ils ouvraient.
          epreuve,
        });
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      // Le meme weekend pour tout le monde : un seul appel ouvre tout un
      // echelon d'un coup, et dit qui a ete ecarte et pourquoi.
      if (sous === 'cycle' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const t = Number(body && body.debut);
        if (!Number.isFinite(t)) return json({ error: 'date de debut invalide' }, 400);
        return json(await ouvrirCycle(env.DB, {
          debutSamedi: t, echelon: (body && body.echelon) || 'national',
          epreuve: body && body.epreuve,
        }));
      }

      // Les trois weekends d'un cycle, deduits du premier.
      if (sous === 'calendrier' && request.method === 'GET') {
        const t = Number(url.searchParams.get('debut'));
        if (!Number.isFinite(t)) return json({ error: 'date de debut invalide' }, 400);
        return json({ cycle: calendrierCycle(t) });
      }

      // La diffusion en direct. `depuis` est le dernier identifiant deja vu :
      // un ecran ouvert tout le weekend redemande la suite, jamais le passe.
      if (sous === 'direct' && request.method === 'GET') {
        const depuis = parseInt(url.searchParams.get('depuis') || '0', 10) || 0;
        const limite = Math.min(200, parseInt(url.searchParams.get('limite') || '50', 10) || 50);
        return json(await fluxDirect(env.DB, {
          zone: url.searchParams.get('zone'), depuis, limite,
        }));
      }

      // Le tableau des medailles par nation.
      //
      // Sans filtre il additionne tout : les trois echelons, les trois
      // distances, depuis la premiere edition. C'est la vue qui repond a « ou
      // en est mon pays », et c'est celle qu'on montre en premier. Les deux
      // filtres servent a repondre plus precisement — le tableau du mondial,
      // le tableau du 400 m — et non a decouper par defaut.
      if (sous === 'nations' && request.method === 'GET') {
        const ech = url.searchParams.get('echelon');
        if (ech && !['national', 'continental', 'mondial'].includes(ech)) {
          return json({ error: 'echelon inconnu', echelon: ech }, 400);
        }
        const ep = url.searchParams.get('epreuve');
        if (ep && !ALLOWED_RACES.has(ep)) return json({ error: 'epreuve inconnue', epreuve: ep }, 400);
        return json(await tableauNations(env.DB, { echelon: ech || null, epreuve: ep || null }));
      }

      // Le recapitulatif mondial : qui court, qui vient d'etre sacre.
      if (sous === 'monde' && request.method === 'GET') {
        return json(await recapMondial(env.DB, {
          echelon: url.searchParams.get('echelon') || null,
        }));
      }

      // Mon championnat, s'il y en a un. Le jeu n'a que le nom du joueur.
      /* LE MEETING DE FIN DE MOIS (meetings.js) : sa carte, la reponse du joueur
         et l'essai. Ferme hors du canal de test. */
      if (sous === 'meeting' && request.method === 'GET') {
        if (!meetingsOuverts(canal)) return json({ ouvert: false });
        return json(await etatMeeting(env.DB, cleanName(url.searchParams.get('name') || '')));
      }
      if ((sous === 'meeting/repondre' || sous === 'meeting/essai') && request.method === 'POST') {
        if (!meetingsOuverts(canal)) return json({ error: 'meeting : canal de test seulement' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, name, oui, epreuve } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const nom = cleanName(name).trim(), key = nom.toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/champ/' + sous, nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const r = sous === 'meeting/essai'
          ? await essaiMeeting(env.DB, { cle: key, nom }, epreuve)
          : await repondreMeeting(env.DB, key, !!oui, epreuve || null);
        return r.erreur ? json({ error: r.erreur }, r.code || 400) : json(r);
      }

      if (sous === 'mien' && request.method === 'GET') {
        const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
        const ids = key ? await editionsDe(env.DB, key) : [];
        // `edition` reste la principale pour les jeux deja installes ; `editions`
        // les donne toutes (deux championnats le meme weekend, 08/11).
        return json({ edition: ids[0] || null, editions: ids });
      }

      // L'etat d'une edition : ou elle en est, qui court quoi.
      if (sous.startsWith('edition/') && request.method === 'GET') {
        const id = sous.slice('edition/'.length).toUpperCase();
        const e = await etatEdition(env.DB, id);
        if (!e) return json({ error: 'edition introuvable' }, 404);
        // Le drapeau de chacun : un championnat continental ou mondial n'a
        // aucun sens si l'on ne voit pas d'ou viennent les coureurs.
        const pays = await paysDe(env.DB, e.partants.map(p => p.name_key));
        for (const p of e.partants) p.pays = pays.get(p.name_key) || null;
        return json(e);
      }

      // Les chronos d'une course. On range, on ne tranche pas encore.
      if (sous === 'course' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { edition, phase, course, chronos } = body || {};
        const r = await enregistrerCourse(env.DB, {
          edition: String(edition || '').toUpperCase(), phase,
          course: parseInt(course, 10), chronos,
        });
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      // Ranger d'un geste les series que personne n'est venu courir — ce que
      // la tache planifiee fait toute seule un quart d'heure apres l'heure
      // (voir courirSansPersonne). `maintenant` ne s'accepte que sur le canal
      // de test : c'est lui qui permet de rejouer un samedi passe.
      if (sous === 'ranger' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body = {};
        try { body = await request.json(); } catch { /* sans corps : maintenant */ }
        const t = canal.test && Number.isFinite(Number(body.maintenant)) ? Number(body.maintenant) : Date.now();
        if (canal.test) await tenirLesExpress(env.DB, t);
        return json({ rangees: await courirSansPersonne(env.DB, t) });
      }

      // La cloture d'une phase : c'est elle qui qualifie et qui seme la suite.
      if (sous === 'cloturer' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const edition = String(body.edition || '').toUpperCase();
        const r = await cloturerPhase(env.DB, edition, { test: canal.test });
        const signal = signalerSacre(canal, edition, r);
        if (signal) ctx.waitUntil(signal);
        return r.erreur ? json({ error: r.erreur, ...r }, 400) : json(r);
      }

      return json({ error: 'not found' }, 404);
    }

    // ------------------------------------------------------------- relais
    // Les equipes de relais. La porte vit ici AUSSI, pas seulement dans le
    // jeu : tant qu'elle etait fermee, une simple requete a la main aurait
    // permis de reserver des noms d'equipe avant l'ouverture — et un nom
    // appartient a une composition pour toujours. Elle est ouverte.
    if (url.pathname.startsWith('/relay/')) {
      if (!relaisOuvert(canal)) {
        return json({ error: 'relais reserve au canal de test' }, 403);
      }
      const sous = url.pathname.slice('/relay/'.length);

      if (sous === 'team' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { name, creator, members } = body || {};
        if (!await peutUtiliser(env.DB, String(creator || '').trim().toLowerCase(), String(body.device_id || ''))) {
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        const r = await creerEquipe(env.DB, {
          createur: creator,
          coequipiers: Array.isArray(members) ? members.slice(0, 8) : [],
          nom: name,
        });
        // La sonnette chez les trois invites. Sans elle, une invitation de
        // relais n'existe qu'au prochain `/relay/mine` — c'est-a-dire quand
        // l'invite pense a ouvrir l'ecran des equipes, ce qu'il ne fait pas
        // s'il ignore qu'on l'attend. Le tout part apres la reponse : le
        // createur n'a pas a attendre trois boites pour voir son equipe.
        if (!r.erreur && r.equipe && !r.existait) {
          const invites = (r.equipe.membres || [])
            .filter(m => m.etat === 'invited').map(m => m.cle);
          ctx.waitUntil((async () => {
            for (const appareil of await appareilsDe(env.DB, invites)) {
              await sonnerEtPush(env, appareil, 'relais', canal.test);
            }
          })());
        }
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      if (sous === 'answer' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { id, name, accept } = body || {};
        if (!await peutUtiliser(env.DB, String(name || '').trim().toLowerCase(), String(body.device_id || ''))) {
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        const code = String(id || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        const r = await repondre(env.DB, { id: code, joueur: name, accepte: !!accept });
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      if (sous === 'order' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { id, order } = body || {};
        const code = String(id || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        if (!await peutUtiliser(env.DB, String(body.name || '').trim().toLowerCase(), String(body.device_id || ''))) {
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        // seul un relayeur de l'equipe en fixe l'ordre
        const membre = await env.DB.prepare(
          `SELECT 1 AS ok FROM relay_members WHERE team_id = ? AND name_key = ? AND state = 'in'`
        ).bind(code, String(body.name || '').trim().toLowerCase()).first();
        if (!membre) return json({ error: 'reserve a l equipe' }, 403);
        const r = await ordonner(env.DB, { id: code, ordre: order });
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      // Aucune version du jeu n'ecrit ici : les salles de relais enregistrent
      // elles-memes. Ouverte, la route acceptait 4 x 1 s au nom de n'importe
      // quelle equipe (21/10) — elle reste pour l'administrateur.
      if (sous === 'score' && request.method === 'POST') {
        if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { id, race_key, legs, traces } = body || {};
        const code = String(id || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        const r = await enregistrerRelais(env.DB, { team_id: code, race_key, legs, traces });
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      if (sous === 'mine' && request.method === 'GET') {
        return json(await mesEquipes(env.DB, url.searchParams.get('name') || ''));
      }

      // Les courses affrontables en fantome : le haut du classement, et lui
      // seul. Une equipe hors du top garde son chrono mais n'est plus rejouee.
      if (sous === 'ghosts' && request.method === 'GET') {
        const race = url.searchParams.get('race') || '4x100';
        return json({ race, fantomes: await fantomesRelais(env.DB, race) });
      }

      if (sous.startsWith('ghost/') && request.method === 'GET') {
        const n = parseInt(sous.slice('ghost/'.length), 10);
        if (!Number.isInteger(n) || n <= 0) return json({ error: 'identifiant invalide' }, 400);
        const f = await fantomeRelais(env.DB, n);
        return f ? json({ fantome: f }) : json({ error: 'fantome introuvable' }, 404);
      }

      // La salle d'une equipe : quatre joueurs, une piste, un temoin. Comme
      // pour les duels, le Worker n'aiguille que — la course vit dans l'objet.
      if (sous.startsWith('room/')) {
        const reste = sous.slice('room/'.length);
        const [brut, tail] = reste.split('/');
        const code = (brut || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        if (!env.SALLES_RELAIS) return json({ error: 'relais indisponible' }, 503);
        const cible = new URL(request.url);
        cible.pathname = tail === 'etat' ? '/etat' : '/ws';
        cible.searchParams.set('team', code);
        // LES DRAPEAUX DE LA SALLE SONT POSES ICI, JAMAIS PAR LE CLIENT. Recopies
        // tels quels, `salon=1` faisait d'une salle d'equipe un salon (plus de
        // controle d'appartenance, plus d'inscription au classement), et
        // `canal=test` l'envoyait ecrire dans la base de test.
        for (const k of ['salon', 'relais', 'canal']) cible.searchParams.delete(k);
        if (canal.test) cible.searchParams.set('canal', 'test');
        const id = env.SALLES_RELAIS.idFromName((canal.test ? 'RT-' : 'R-') + code);
        const rep = await env.SALLES_RELAIS.get(id).fetch(new Request(cible, request));
        if (rep.status === 101) return rep;
        return cors(new Response(rep.body, { status: rep.status,
          headers: { 'Content-Type': 'application/json' } }));
      }

      // LE SALON DE RELAIS : un code, et chacun choisit sa place. Les places
      // que personne ne prend sont courues par des relayeurs fictifs
      // (relais-fictifs.js) : on court a deux avec deux fictifs, a trois avec
      // un. Ni equipe a monter ni classement : c'est le relais entre amis.
      if (sous === 'salon' && request.method === 'POST') {
        return json({ id: makeCode() });
      }
      if (sous.startsWith('salon/')) {
        const reste = sous.slice('salon/'.length);
        const [brut, tail] = reste.split('/');
        const code = (brut || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        if (!env.SALLES_RELAIS) return json({ error: 'relais indisponible' }, 503);
        const cible = new URL(request.url);
        cible.pathname = tail === 'etat' ? '/etat' : '/ws';
        cible.searchParams.set('team', code);
        cible.searchParams.delete('canal');
        cible.searchParams.set('salon', '1');
        if (canal.test) cible.searchParams.set('canal', 'test');
        const id = env.SALLES_RELAIS.idFromName((canal.test ? 'RST-' : 'RS-') + code);
        const rep = await env.SALLES_RELAIS.get(id).fetch(new Request(cible, request));
        if (rep.status === 101) return rep;
        return cors(new Response(rep.body, { status: rep.status,
          headers: { 'Content-Type': 'application/json' } }));
      }

      // Ouvrir une confrontation : un code, comme une piste de duel.
      if (sous === 'confrontation' && request.method === 'POST') {
        return json({ id: makeCode() });
      }

      // La salle d'une confrontation. Le code de l'equipe voyage avec le
      // joueur : c'est lui qui dit dans quel couloir il court.
      if (sous.startsWith('conf/')) {
        const reste = sous.slice('conf/'.length);
        const [brut, tail] = reste.split('/');
        const code = (brut || '').toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        if (!env.CONFRONTATIONS) return json({ error: 'confrontations indisponibles' }, 503);
        const cible = new URL(request.url);
        cible.pathname = tail === 'etat' ? '/etat' : '/ws';
        cible.searchParams.set('conf', code);
        cible.searchParams.delete('canal');   // le canal vient du worker, jamais du client
        if (canal.test) cible.searchParams.set('canal', 'test');
        const id = env.CONFRONTATIONS.idFromName((canal.test ? 'CT-' : 'C-') + code);
        const rep = await env.CONFRONTATIONS.get(id).fetch(new Request(cible, request));
        if (rep.status === 101) return rep;
        return cors(new Response(rep.body, { status: rep.status,
          headers: { 'Content-Type': 'application/json' } }));
      }

      // L'annuaire des equipes completes, pour en defier jusqu'a sept. Celles
      // dont un coureur est en ligne passent devant : un defi en direct ne
      // vaut que si quelqu'un est la pour le recevoir.
      if (sous === 'teams' && request.method === 'GET') {
        const liste = await annuaireRelais(env.DB, {
          q: url.searchParams.get('q') || '',
          sauf: url.searchParams.get('name') || '',
        });
        let enLigne = new Set();
        if (env.PRESENCES) {
          try {
            const id = env.PRESENCES.idFromName(canal.test ? 'presence-test' : 'presence');
            const r = await env.PRESENCES.get(id).fetch('https://presence/liste');
            const corps = await r.json();
            enLigne = new Set((corps.joueurs || []).map(j => String(j.nom || '').trim().toLowerCase()));
          } catch (e) { /* sans presence, l'annuaire reste lisible */ }
        }
        const equipes = liste.map(e => ({
          ...e, en_ligne: e.membres.filter(m => enLigne.has(m.cle)).length,
        }));
        equipes.sort((a, b) => (b.en_ligne > 0) - (a.en_ligne > 0));
        const reponse = json({ equipes });
        reponse.headers.set('Cache-Control', 'no-store');
        return reponse;
      }

      // Defier : une confrontation ordinaire, dont le code part chez chaque
      // titulaire des equipes engagees. Voir lancerDefi dans relais.js.
      if (sous === 'defi' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { team, name, targets } = body || {};
        const r = await lancerDefi(env.DB, {
          equipe: team, joueur: name, cibles: targets, conf: makeCode(),
        });
        if (r.erreur) return json({ error: r.erreur }, 400);
        ctx.waitUntil((async () => {
          for (const appareil of await appareilsDe(env.DB, r.a_prevenir)) {
            await sonnerEtPush(env, appareil, 'relais_defi', canal.test);
          }
        })());
        return json({ id: r.conf, max: r.max });
      }

      if (sous === 'defis' && request.method === 'GET') {
        const reponse = json({ defis: await defisDe(env.DB, url.searchParams.get('name') || '') });
        reponse.headers.set('Cache-Control', 'no-store');
        return reponse;
      }

      if (sous === 'ranking' && request.method === 'GET') {
        const race = url.searchParams.get('race') || '4x100';
        return json({ race, classement: await classementRelais(env.DB, race) });
      }

      if (sous.startsWith('team/') && request.method === 'GET') {
        const code = sous.slice('team/'.length).toUpperCase();
        if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
        await ensureRelayTables(env.DB);
        const e = await equipeRelais(env.DB, code);
        return e ? json({ equipe: e }) : json({ error: 'equipe introuvable' }, 404);
      }

      return json({ error: 'not found' }, 404);
    }

    // ------------------------------------------------------- la boite
    // La liaison permanente d'un joueur. Elle ne transporte que des coups de
    // sonnette ; le jeu va chercher le courrier par les routes ordinaires —
    // voir boite.js, qui explique pourquoi c'est fait ainsi.
    if (url.pathname.startsWith('/boite/')) {
      const appareil = url.pathname.slice('/boite/'.length);
      if (!isValidDeviceId(appareil)) return json({ error: 'appareil invalide' }, 400);
      if (!env.BOITES) return json({ error: 'boite indisponible' }, 503);
      // Comme pour les salles, la boite d'un joueur de test et celle d'un
      // joueur de production ne sont pas le meme objet.
      const id = env.BOITES.idFromName(canal.test ? 'T-' + appareil : appareil);
      const reponse = await env.BOITES.get(id).fetch(new Request(url, request));
      if (reponse.status === 101) return reponse;
      return cors(new Response(reponse.body, {
        status: reponse.status,
        headers: { 'Content-Type': 'application/json' },
      }));
    }

    // ------------------------------------------------------- qui est la
    // Un seul objet pour tout le canal : la liste des presents est celle des
    // liaisons ouvertes. Voir presence.js.
    if (url.pathname === '/presence' && request.method === 'GET') {
      if (!env.PRESENCES) return json({ n: 0, joueurs: [], le: Date.now() });
      const id = env.PRESENCES.idFromName(canal.test ? 'presence-test' : 'presence');
      try {
        // Celui qui demande ne se compte pas : voir presence.js, `liste`.
        const moi = url.searchParams.get('moi') || '';
        const r = await env.PRESENCES.get(id).fetch('https://presence/liste'
          + (isValidDeviceId(moi) ? `?moi=${encodeURIComponent(moi)}` : ''));
        const corps = await r.json();
        // Une photo de l'instant : la garder en cache montrerait des absents.
        const reponse = json(corps);
        reponse.headers.set('Cache-Control', 'no-store');
        return reponse;
      } catch (e) {
        return json({ n: 0, joueurs: [], le: Date.now() });
      }
    }

    if (url.pathname.startsWith('/presence/')) {
      const appareil = url.pathname.slice('/presence/'.length);
      if (!isValidDeviceId(appareil)) return json({ error: 'appareil invalide' }, 400);
      if (!env.PRESENCES) return json({ error: 'presence indisponible' }, 503);
      if (request.headers.get('Upgrade') !== 'websocket') {
        return json({ error: 'websocket attendu' }, 426);
      }
      // LE NOM SE PROUVE. On ne le montre que s'il est reserve ET relie a cet
      // appareil — sans quoi n'importe qui ferait apparaitre « en ligne » le
      // nom d'un autre. Le nom affiche est celui de la reservation, avec sa
      // casse, pas celui qu'a tape le client.
      const demande = String(url.searchParams.get('nom') || '').trim();
      let nom = '';
      if (demande) {
        try {
          await ensurePlayerTables(env.DB);
          const p = await env.DB.prepare(
            `SELECT p.name AS name FROM players p
               JOIN player_devices d ON d.name_key = p.name_key
              WHERE p.name_key = ? AND d.device_id = ?`
          ).bind(cleanName(demande).trim().toLowerCase(), appareil).first();
          if (p && p.name) nom = String(p.name);
          // Un pseudo interdit est compte, pas nomme : il ne s'affiche pas
          // dans la liste « en ligne ».
          if (nom && filtrePseudosActif(canal)
              && await nomPorteInterdit(env.DB, nom, request.cf && request.cf.country)) nom = '';
        } catch (e) { nom = ''; }
      }
      const entetes = new Headers(request.headers);
      // `set` et pas `append` : ce que le client aurait pu glisser dans ces
      // en-tetes est ecrase ici, avant d'atteindre l'objet.
      entetes.set('X-Presence-Appareil', appareil);
      // Encode : un en-tete n'admet que du Latin-1, et un pseudo peut porter
      // un emoji ou de l'arabe.
      entetes.set('X-Presence-Nom', encodeURIComponent(nom));
      const id = env.PRESENCES.idFromName(canal.test ? 'presence-test' : 'presence');
      const reponse = await env.PRESENCES.get(id).fetch(
        new Request(url, { method: 'GET', headers: entetes }));
      if (reponse.status === 101) return reponse;
      return cors(new Response(reponse.body, {
        status: reponse.status,
        headers: { 'Content-Type': 'application/json' },
      }));
    }

    // -------------------------------- inviter a une course en direct
    //
    // Le mode direct se rejoignait par un code qu'il fallait faire parvenir
    // par un autre canal — ce qui suppose d'avoir deja la personne au
    // telephone. Quelqu'un croise au classement des duels n'est joignable par
    // aucun de ces moyens : on ne connait de lui qu'un pseudonyme.
    //
    // Ces deux routes font la jonction, et elle se fait ICI, sur le serveur :
    // le pseudonyme entre, l'appareil ne sort pas. Etre au classement ne doit
    // pas rendre joignable ailleurs.
    if (url.pathname.startsWith('/direct/')) {
      const sous = url.pathname.slice('/direct/'.length);

      if (sous === 'inviter' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, nom, cibles, code, epreuve } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const salle = String(code || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,8}$/.test(salle)) return json({ error: 'code de salle invalide' }, 400);

        // On n'invite qu'en son propre nom. Sans cette verification, n'importe
        // qui enverrait des invitations signees du nom d'un autre — et c'est
        // le nom affiche qui decide si l'invite accepte.
        const key = cleanName(nom).trim().toLowerCase();
        if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
        await ensurePlayerTables(env.DB);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: '/direct/inviter', nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }

        const r = await inviterEnDirect(env.DB, {
          deNom: cleanName(nom), versNoms: cibles, code: salle, epreuve,
        });
        // La sonnerie part apres la reponse : l'hote n'a pas a attendre que
        // sept boites aient repondu pour voir sa salle s'ouvrir. Un concours
        // de Jumper (« saut-* ») a son propre texte : on n'y court pas.
        const genre = String(epreuve || '').startsWith('saut-') ? 'direct_saut' : 'direct';
        for (const appareil of r.appareils) {
          ctx.waitUntil(sonnerEtPush(env, appareil, genre, canal.test));
        }
        return json({ invites: r.invites, injoignables: r.injoignables });
      }

      // Les identifiants du relais de la voix.
      //
      // En POST, et pas en GET : c'est ce qui le fait passer par la limite de
      // debit posee plus haut, qui ne regarde que les POST. La route ne change
      // rien sur le serveur, mais elle depense — elle a plus besoin d'un
      // compteur que la plupart des ecritures.
      if (sous === 'turn' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        return json(await identifiantsTurn(env, device_id));
      }

      if (sous === 'invitations' && request.method === 'GET') {
        const deviceId = url.searchParams.get('device_id');
        if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
        const toutes = await mesInvitationsDirectes(env.DB, deviceId);
        if (!env.SALLES) return json({ invitations: toutes });
        // On ne propose qu'une salle ou quelqu'un attend. `existe` n'y suffit
        // pas : il reste vrai apres le depart du dernier joueur. Dans le doute
        // (salle injoignable), l'invitation reste.
        const ouvertes = await Promise.all(toutes.map(async inv => {
          try {
            // Un concours en direct de Jumper (epreuve « saut-* ») vit dans
            // SALLES_SAUTS, sous le nom que lui donne /sauts/direct.
            if (String(inv.epreuve || '').startsWith('saut-')) {
              if (!env.SALLES_SAUTS) return true;
              const id = env.SALLES_SAUTS.idFromName((canal.test ? 'test-' : 'prod-') + inv.code);
              const e = await (await env.SALLES_SAUTS.get(id).fetch(new Request('https://salle/etat?etat=1'))).json();
              return !!e.ouverte;
            }
            const id = env.SALLES.idFromName(canal.test ? 'T-' + inv.code : inv.code);
            const cible = `https://salle/etat?code=${encodeURIComponent(inv.code)}`
              + (canal.test ? '&canal=test' : '');
            const e = await (await env.SALLES.get(id).fetch(new Request(cible))).json();
            return e.joueurs.length > 0 && !e.complete && !e.en_cours
              && (!e.depart_a || !!e.termine);
          } catch { return true; }
        }));
        return json({ invitations: toutes.filter((_, i) => ouvertes[i]) });
      }

      if (sous === 'trancher' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, id } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const ok = await trancherInvitation(env.DB, id, device_id);
        return json({ ok });
      }

      return json({ error: 'not found' }, 404);
    }

    // ------------------------------------------------ course en direct
    // Le Worker ne fait qu'aiguiller : toute la vie de la salle se passe dans
    // le Durable Object, seul endroit ou les deux joueurs se rejoignent
    // vraiment. On adresse l'objet par le code, en majuscules, pour que
    // « ab12cd » et « AB12CD » tombent au meme endroit.
    // Ouvrir une salle : on tire un code libre a l'oral, comme pour un defi.
    if (url.pathname === '/live/nouveau' && request.method === 'POST') {
      return json({ id: makeCode() });
    }

    if (url.pathname.startsWith('/live/')) {
      const reste = url.pathname.slice('/live/'.length);
      const [brut, sous] = reste.split('/');
      const code = (brut || '').toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
      if (!env.SALLES) return json({ error: 'direct indisponible' }, 503);

      const cible = new URL(request.url);
      cible.pathname = sous === 'etat' ? '/etat' : '/ws';
      cible.searchParams.set('code', code);
      // Le canal voyage jusqu'a la salle : c'est elle qui ecrit le resultat du
      // duel, et elle doit l'ecrire dans la bonne base. Celui du client est
      // retire d'abord : `?canal=test` envoyait sinon le resultat — celui de
      // l'adversaire compris — dans la base de test, hors du classement reel.
      cible.searchParams.delete('canal');
      if (canal.test) cible.searchParams.set('canal', 'test');

      // Deux salles portant le meme code, une de test et une de production, ne
      // doivent jamais etre le meme objet — sans quoi deux joueurs qui ne se
      // sont rien demande se retrouveraient sur la meme piste.
      const id = env.SALLES.idFromName(canal.test ? 'T-' + code : code);
      const reponse = await env.SALLES.get(id).fetch(new Request(cible, request));
      // Une reponse 101 porte une WebSocket : on la rend telle quelle, sans
      // toucher aux en-tetes, sinon la poignee de main echoue.
      if (reponse.status === 101) return reponse;
      return cors(new Response(reponse.body, {
        status: reponse.status,
        headers: { 'Content-Type': 'application/json' },
      }));
    }

    // -------------------------------------------------- classement des duels
    // Refaire tout le classement depuis l'historique des duels.
    //
    // Rejouable sans risque : chacun repart de son point de depart avant que
    // les rencontres soient rejouees dans l'ordre. C'est ce qui permet de
    // toucher au bareme, au facteur K ou aux seuils de division sans avoir a
    // se demander ce que devient l'existant — on le refait.
    //
    // Sous cle d'administration, et jamais autrement : la route reecrit le
    // classement de tout le monde.
    if (url.pathname === '/duels/recalculer' && request.method === 'POST') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      return json(await recalculerClassement(env.DB));
    }

    /* ------------------------------------------------- LE CLASSEMENT DES RECRUTEURS

       Non pas qui court le plus vite, mais CONTRE QUI ON COURT LE PLUS.

       Le classement des chronos ne recompense qu'une chose, et tout le monde
       n'y arrivera pas. Celui-ci en recompense une autre, que n'importe qui
       peut faire des sa premiere course : donner son code. Un joueur lent a
       enfin un tableau ou il peut gagner — et partager cesse d'etre un service
       rendu au jeu pour devenir un coup joue.

       ON COMPTE DES PERSONNES, PAS DES COURSES. Un ami qui reprend vingt fois
       le meme code est une recrue, pas vingt : c'est la portee qu'on mesure,
       pas l'acharnement d'un seul. `challenge_attempts` a pour cle primaire
       (defi, appareil), donc une ligne par personne et par defi ; le DISTINCT
       ramene celui qui a releve plusieurs defis du meme joueur a un seul nom.

       ET ON NE SE COMPTE PAS SOI-MEME. Rien n'empeche de relever son propre
       defi depuis un second telephone. La ligne qui l'ecarte tient en un
       `<>` et evite un classement ou le premier serait celui qui a deux
       appareils.

       LES DEFIS DE LA CAMERA COMPTENT ICI, et c'est le seul endroit. Ailleurs
       ils ne comptent pas — voir `ensureChallengeLance` — parce qu'ouvrir
       n'est pas lancer. Mais ce tableau ne mesure pas une intention : il
       mesure que quelqu'un a couru. Un code lu sur une video et releve vaut
       exactement ce qu'il dit.

       TOUTES DISTANCES CONFONDUES, contrairement aux duels. On regarde la
       personne, pas son 200 m : « contre qui on court le plus » n'a pas de
       sens par epreuve, et le decouper diviserait par trois des nombres qui
       partent deja de zero. */
    if (url.pathname === '/recruteurs' && request.method === 'GET') {
      await ensureChallengeTables(env.DB);
      const nom = (url.searchParams.get('name') || '').trim().toLowerCase();

      const { results } = await env.DB.prepare(
        `SELECT lower(trim(c.owner_name)) AS cle,
                MAX(c.owner_name) AS name,
                COUNT(DISTINCT a.device_id) AS recrues,
                COUNT(*) AS courses,
                MAX(a.created_at) AS derniere
           FROM challenges c
           JOIN challenge_attempts a ON a.id = c.id
          WHERE a.device_id <> c.owner_device
            AND trim(c.owner_name) <> ''
          GROUP BY cle
          ORDER BY recrues DESC, courses DESC, derniere ASC
          LIMIT ?`
      ).bind(TOP_N).all();

      const classement = (results || []).map((r, i) => ({
        name: r.name, recrues: r.recrues, courses: r.courses, rank: i + 1,
      }));

      // Le drapeau, comme au classement des duels — et pour la meme raison :
      // c'est ce qui fait d'une liste de noms un tableau ou l'on se cherche.
      const pays = await paysDe(env.DB, classement.map(r => r.name.trim().toLowerCase()));
      for (const r of classement) r.pays = pays.get(r.name.trim().toLowerCase()) || null;

      /* MOI, MEME HORS DU TOP. Le tableau s'arrete a cinq cents noms, et celui
         qui n'y est pas encore est precisement celui qu'on veut accrocher :
         lui montrer son chiffre, meme a la 900e place, est tout l'interet du
         classement pour lui. On le recalcule pour lui seul plutot que de le
         chercher dans une liste ou il n'est pas. */
      let moi = nom ? classement.find(r => r.name.trim().toLowerCase() === nom) || null : null;
      if (nom && !moi) {
        const r = await env.DB.prepare(
          `SELECT MAX(c.owner_name) AS name,
                  COUNT(DISTINCT a.device_id) AS recrues,
                  COUNT(*) AS courses
             FROM challenges c
             JOIN challenge_attempts a ON a.id = c.id
            WHERE a.device_id <> c.owner_device
              AND lower(trim(c.owner_name)) = ?`
        ).bind(nom).first();
        if (r && r.recrues > 0) moi = { name: r.name, recrues: r.recrues, courses: r.courses, rank: null };
      }

      return json({ classement, moi });
    }

    /* LE CLASSEMENT DES NATIONS — la mediane des cinquante meilleurs de chaque
       pays, et le mouvement depuis lundi dernier.

       PAS UN NOM N'EN SORT. C'est un tableau de drapeaux et de chronos ; la
       charte interdit de publier le pseudonyme de quelqu'un sans son accord
       (§5.4), et ce tableau est fait pour etre poste. Celui qui veut nommer le
       joueur de la semaine le tape a la main dans `carte-nations.mjs`, ce qui
       est le moment ou il confirme avoir demande.

       `name` ne sert qu'a retrouver SON pays, pour la ligne « moi » — jamais a
       classer quelqu'un.

       LA MEME ROUTE PORTE LA LISTE DES PAYS CHOISISSABLES (`nations`). Le
       selecteur « TON PAYS » (identity.ts) et suivi/championnats.html lisent
       `/nations` sans parametre et n'en prennent que ce champ ; une seconde
       route `/nations` plus bas le servait, mais celle-ci la masquait et le
       selecteur restait vide (constat du 23 septembre 2026). Les applis
       publiees appellent ce chemin-ci : on ne le renomme pas, on y ajoute la
       liste. Elle ne depend pas de la base, et nommer les pays n'engage rien. */
    /* ---------------------------------------------- Noel 2026
       Boules de neige et etoile du sapin : voir noel.js. Quatre routes.
       (`/noel` ou `/noel/…` seulement : `/noel-equipes` a son bloc plus bas.) */
    if (url.pathname === '/noel' || url.pathname.startsWith('/noel/')) {
      const f = fenetreNoel(canal.test);
      if (!f.ouvert) return json({ error: 'noel ferme' }, 404);
      if (url.pathname === '/noel' && request.method === 'GET') {
        const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
        const t = await tableauNoel(env.DB, { nameKey: nom && nom !== 'anonyme' ? nom : null });
        return json({ ...t, debut: f.debut, fin: f.fin });
      }
      if (url.pathname === '/noel/fantome' && request.method === 'GET') {
        const cible = (url.searchParams.get('cible') || '').trim().toLowerCase();
        if (!cible) return json({ error: 'cible manquante' }, 400);
        const r = await fantomeNoel(env.DB, { cibleKey: cible });
        return json(r.corps, r.status);
      }
      if ((url.pathname === '/noel/course' || url.pathname === '/noel/lancer') && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const { device_id } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const name = cleanName(body.name);
        const key = name.trim().toLowerCase();
        if (key === 'anonyme') return json({ error: 'choisis d abord ton nom' }, 409);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: url.pathname, nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        const cible = typeof body.cible === 'string' ? body.cible.trim().toLowerCase().slice(0, 40) || null : null;
        let r;
        if (url.pathname === '/noel/lancer') {
          r = await lancerNoel(env.DB, { nameKey: key, name, cibleKey: cible, n: body.n });
        } else {
          const timeMs = Math.round(Number(body.time_ms));
          if (!Number.isFinite(timeMs) || timeMs < MIN_TIME_MS || timeMs > MAX_TIME_MS) {
            return json({ error: 'chrono invalide' }, 400);
          }
          r = await noterCourseNoel(env.DB, {
            nameKey: key, name, epreuve: String(body.race_key || ''), timeMs, trace: body.trace, cibleKey: cible,
          });
        }
        // La victime d'un vol d'etoile ou d'une volee de boules est prevenue.
        if (r.sonner) {
          const s = r.sonner;
          ctx.waitUntil((async () => {
            for (const appareil of await appareilsDe(env.DB, [s.pour])) await sonnerEtPush(env, appareil, s.genre, canal.test);
          })().catch(() => {}));
        }
        return json(r.corps, r.status);
      }
      return json({ error: 'route inconnue' }, 404);
    }

    /* ---------------------------------------------- Noel 2026, les quatre equipes
       Voir noel-equipes.js. Muet (404) tant que l'evenement n'est pas ouvert
       sur ce canal ; chaque requete regle d'abord les etapes echues. */
    if (url.pathname.startsWith('/noel-equipes')) {
      if (!noelEq.ouvert(canal.test)) return json({ error: 'noel ferme' }, 404);
      const db = env.DB;
      await noelEq.ensureTables(db);
      if (url.pathname === '/noel-equipes/horloge' && request.method === 'POST') {
        if (!canal.test || !estAdmin(request, env)) return json({ error: 'refuse' }, 403);
        let body; try { body = await request.json(); } catch { body = {}; }
        const r = await noelEq.poserHorloge(db, String((body || {}).date || ''));
        return json(r.corps, r.status);
      }
      const t = await noelEq.horloge(db, canal.test);
      await noelEq.regler(db, { test: canal.test, t, top60: async () => { await ensureScoreGhost(db); return getLeaderboard(db, '60'); } });
      if (url.pathname === '/noel-equipes' && request.method === 'GET') {
        const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
        const dev = url.searchParams.get('device_id') || '';
        return json(await noelEq.tableau(db, { test: canal.test, t,
          nameKey: nom && nom !== 'anonyme' ? nom : null, deviceId: isValidDeviceId(dev) ? dev : null }));
      }
      /* LES EPISODES DE LA SERIE (noel-equipes.js, EPISODES) : la liste, puis la video elle-meme, servie depuis R2
         seulement a qui y a droit. Le nom doit appartenir a cet appareil : sans ce verrou, il suffirait de taper le
         nom d'un membre d'un clan en lice. */
      if ((url.pathname === '/noel-equipes/episodes' || url.pathname === '/noel-equipes/episode') && request.method === 'GET') {
        const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
        const dev = url.searchParams.get('device_id') || '';
        const a_moi = !!nom && nom !== 'anonyme' && isValidDeviceId(dev) && await peutUtiliser(env.DB, nom, dev);
        const liste = await noelEq.episodes(db, { test: canal.test, t, nameKey: a_moi ? nom : null });
        if (url.pathname === '/noel-equipes/episodes') return json({ episodes: liste });
        const n = Number(url.searchParams.get('n'));
        const ep = liste.find(e => e.n === n);
        if (!ep) return json({ error: 'episode inconnu' }, 404);
        if (ep.acces !== 'ouvert') return json({ error: ep.acces }, 403);
        if (!env.EPISODES) return json({ error: 'videos absentes' }, 503);
        const langue = url.searchParams.get('lang') === 'en' ? 'en' : 'fr';
        const obj = await env.EPISODES.get(`noel-equipes/E${n}-${langue}.mp4`, { range: request.headers });
        if (!obj) return json({ error: 'video absente' }, 404);
        const h = new Headers({
          'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, max-age=3600',
          'Access-Control-Allow-Origin': '*',
        });
        if (obj.etag) h.set('ETag', obj.httpEtag || obj.etag);
        // une plage demandee (le lecteur video avance par morceaux) : 206 et sa position
        const r = obj.range;
        if (r && request.headers.has('range')) {
          const debut = 'suffix' in r ? obj.size - r.suffix : (r.offset ?? 0);
          const long = 'suffix' in r ? r.suffix : (r.length ?? obj.size - debut);
          h.set('Content-Range', `bytes ${debut}-${debut + long - 1}/${obj.size}`);
          h.set('Content-Length', String(long));
          return new Response(obj.body, { status: 206, headers: h });
        }
        h.set('Content-Length', String(obj.size));
        return new Response(obj.body, { status: 200, headers: h });
      }
      if (url.pathname === '/noel-equipes/fantome' && request.method === 'GET') {
        const cible = (url.searchParams.get('cible') || '').trim().toLowerCase();
        if (!cible) return json({ error: 'cible manquante' }, 400);
        const r = await noelEq.fantome(db, { test: canal.test, cibleKey: cible, epreuve: url.searchParams.get('epreuve') || '60' });
        return json(r.corps, r.status);
      }
      /* LE FEU DE CAMP (tchat-treve.js) : le tchat de la Treve. Lire le salon commun ne demande rien ; ecrire, signaler,
         lire le salon de son clan demandent un nom reserve sur cet appareil. */
      if (url.pathname.startsWith('/noel-equipes/tchat')) {
        const ev = noelEq.evenementDe(canal.test);
        let body = {};
        if (request.method === 'POST') { try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); } }
        const prendre = (k) => (request.method === 'POST' ? body[k] : url.searchParams.get(k));
        const name = cleanName(prendre('name'));
        const key = name.trim().toLowerCase();
        const reserve = key && key !== 'anonyme' && await nomReserveIci(env.DB, key, prendre('device_id'));
        if (url.pathname === '/noel-equipes/tchat' && request.method === 'GET') {
          return json(await feuDeCamp.lire(db, { ev, cleLecteur: reserve ? key : null,
            depuis: url.searchParams.get('depuis'), depuisClan: url.searchParams.get('depuis_clan') ?? url.searchParams.get('depuis') }));
        }
        if (!reserve) return json({ error: 'nom non reserve' }, 403);
        if (url.pathname === '/noel-equipes/tchat' && request.method === 'POST') {
          const r = await feuDeCamp.poster(db, { ev, auteurKey: key, auteurName: name, salon: body.salon, texte: body.texte });
          if (r.corps.ok) {
            const message = r.corps.message;
            ctx.waitUntil((async () => {
              await ensurePushTable(db);
              const appareils = await feuDeCamp.appareilsDuFeu(db, ev, key, message);
              await notifierAppareils(db, appareils, 'treve_' + message.salon, env);
            })().catch(() => console.warn('Notifications du feu de camp indisponibles')));
          }
          return json(r.corps, r.status);
        }
        if (url.pathname === '/noel-equipes/tchat/signaler' && request.method === 'POST') {
          const r = await feuDeCamp.signaler(db, { ev, id: body.id, cleLecteur: key, motif: body.motif });
          return json(r.corps, r.status);
        }
        return json({ error: 'route inconnue' }, 404);
      }
      if (['/noel-equipes/voter', '/noel-equipes/entrer', '/noel-equipes/course', '/noel-equipes/pretendre'].includes(url.pathname) && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const { device_id } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const cible = typeof body.cible === 'string' ? body.cible.trim().toLowerCase().slice(0, 40) || null : null;
        if (url.pathname === '/noel-equipes/voter') {
          const r = await noelEq.voter(db, { test: canal.test, t, deviceId: device_id, cibleKey: cible });
          return json(r.corps, r.status);
        }
        const name = cleanName(body.name);
        const key = name.trim().toLowerCase();
        if (key === 'anonyme') return json({ error: 'choisis d abord ton nom' }, 409);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: url.pathname, nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        if (url.pathname === '/noel-equipes/entrer') {
          // le choix du clan, definitif (noel-equipes.js, entrer) ; absent : la moins nombreuse
          const choix = Number.isInteger(body.equipe) && body.equipe >= 0 && body.equipe < 4 ? body.equipe : null;
          const r = await noelEq.entrer(db, { test: canal.test, t, nameKey: key, name, choix });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/noel-equipes/pretendre') {
          // le duel pour la place du chef de son clan (noel-equipes.js, « la place du chef »)
          const r = await noelEq.pretendre(db, { test: canal.test, t, nameKey: key, name });
          return json(r.corps, r.status);
        }
        const timeMs = Math.round(Number(body.time_ms));
        if (!Number.isFinite(timeMs) || timeMs < MIN_TIME_MS || timeMs > MAX_TIME_MS) return json({ error: 'chrono invalide' }, 400);
        const r = await noelEq.noterCourse(db, { test: canal.test, t, nameKey: key, name,
          epreuve: String(body.race_key || ''), timeMs, trace: body.trace, cibleKey: cible, defiChef: body.chef === true });
        return json(r.corps, r.status);
      }
      return json({ error: 'route inconnue' }, 404);
    }

    /* ---------------------------------------------- le duel des marques
       Team adidas contre Team Nike : voir marques.js. Cinq routes, toutes
       muettes (404) tant que le duel n'est pas ouvert sur ce canal. */
    if (url.pathname.startsWith('/marques')) {
      const f = fenetreMarques(canal.test);

      /* Le tchat du duel : voir tchat-marques.js. Lire comme ecrire demande
         un nom reserve par cet appareil — on sert des messages prives.
         Il survit au duel (16/10) : il devient le tchat du jeu, et ses routes
         passent avant la fermeture. Les invitations se ferment avec le duel. */
      // La voix du jeu (compte SprinterGame) : la cle TCHAT_CLE, ou le nom
      // reserve d'un compte de la liste (AUTEURS_OFFICIELS, l'auteur).
      if (url.pathname === '/marques/tchat/officiel/video' && request.method === 'POST') {
        if (Number(request.headers.get('Content-Length')) > LIMITE_VIDEO + 16384) return json({error:'taille'},413);
        let form;
        try { form = await request.formData(); } catch { return json({error:'fichier'},400); }
        const auteur = cleanName(String(form.get('name') || '')).trim().toLowerCase();
        if (!estTchatOfficiel(request, env) && !(AUTEURS_OFFICIELS.has(auteur)
            && await nomReserveIci(env.DB, auteur, form.get('device_id')))) return json({error:'refuse'},403);
        const r = await deposerVideo(env, form.get('pour'), form.get('video'));
        if (r.sonner) ctx.waitUntil((async () => {
          for (const appareil of await appareilsDe(env.DB, [r.sonner])) await sonnerEtPush(env, appareil, 'marques_tchat', canal.test);
        })());
        return json(r.corps,r.status);
      }
      // LES PRIVES DE SPRINTERGAME (21/12/2026) : le meme texte, en prive, a
      // chaque nom de la liste (vingt au plus), avec sa sonnerie. Cle a part
      // (acces.js, estOfficielPrives). Rend, nom par nom, ce qui est parti.
      if (url.pathname === '/marques/tchat/officiel/prives' && request.method === 'POST') {
        if (!estOfficielPrives(request, env)) return json({ error: 'refuse' }, 403);
        let body = {};
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const noms = Array.isArray(body.pour) ? body.pour.filter(n => typeof n === 'string' && n.trim()) : [];
        if (!noms.length || noms.length > 20) return json({ error: 'pour : 1 a 20 noms' }, 400);
        const envois = [], aSonner = [];
        for (const nom of noms) {
          const r = await posterOfficiel(env.DB, { texte: body.texte, pour: nom, prive: true });
          envois.push({ nom, status: r.status, ...(r.status === 200 ? { id: r.corps.message.id } : { error: r.corps.error }), sonne: !!r.sonner });
          if (r.sonner) aSonner.push(r.sonner);
        }
        if (aSonner.length) ctx.waitUntil((async () => {
          for (const appareil of await appareilsDe(env.DB, aSonner)) await sonnerEtPush(env, appareil, 'marques_tchat', canal.test);
        })());
        return json({ envois });
      }
      if (url.pathname === '/marques/tchat/officiel' && request.method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const cleAuteur = cleanName(body.name).trim().toLowerCase();
        const parSonCompte = AUTEURS_OFFICIELS.has(cleAuteur)
          && await nomReserveIci(env.DB, cleAuteur, body.device_id);
        if (!parSonCompte && !estTchatOfficiel(request, env)) return json({ error: 'refuse' }, 403);
        const r = await posterOfficiel(env.DB, { texte: body.texte, pour: typeof body.pour === 'string' ? body.pour : null });
        if (r.sonner) ctx.waitUntil((async () => {
          for (const appareil of await appareilsDe(env.DB, [r.sonner])) await sonnerEtPush(env, appareil, 'marques_tchat', canal.test);
        })());
        return json(r.corps, r.status);
      }
      // Epingler un message de SprinterGame, nommer ou retirer un coach (12/12) :
      // la meme porte que pour ecrire en SprinterGame.
      if ((url.pathname === '/marques/tchat/officiel/epingler' || url.pathname === '/marques/tchat/officiel/coach')
          && request.method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const cleAuteur = cleanName(body.name).trim().toLowerCase();
        const parSonCompte = AUTEURS_OFFICIELS.has(cleAuteur)
          && await nomReserveIci(env.DB, cleAuteur, body.device_id);
        if (!parSonCompte && !estTchatOfficiel(request, env)) return json({ error: 'refuse' }, 403);
        const r = url.pathname.endsWith('/epingler')
          ? await epinglerTchat(env.DB, { id: body.id ?? null })
          : await nommerCoach(env.DB, { cible: body.cible, coach: body.coach !== false });
        return json(r.corps, r.status);
      }
      // Modifier un message de SprinterGame (09/12) : la meme porte que pour l'ecrire.
      if (url.pathname === '/marques/tchat/officiel/modifier' && request.method === 'POST') {
        let body = {};
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const cleAuteur = cleanName(body.name).trim().toLowerCase();
        const parSonCompte = AUTEURS_OFFICIELS.has(cleAuteur)
          && await nomReserveIci(env.DB, cleAuteur, body.device_id);
        if (!parSonCompte && !estTchatOfficiel(request, env)) return json({ error: 'refuse' }, 403);
        const r = await modifierOfficielTchat(env.DB, { id: body.id, texte: body.texte });
        return json(r.corps, r.status);
      }
      // L'image d'un message (12/12), revue par la moderation : la cle
      // d'administration ouvre aussi un message retire ou prive.
      if (url.pathname === '/marques/tchat/image' && request.method === 'GET' && estAdmin(request, env)) {
        const r = await imageDuMessage(env.DB, { id: url.searchParams.get('id'), admin: true });
        const rep = r.status === 200 ? await servirImage(env, r.cle) : null;
        return rep || json({ error: 'image introuvable' }, r.status === 200 ? 404 : r.status);
      }
      if (url.pathname.startsWith('/marques/tchat')
          || (f.ouvert && url.pathname.startsWith('/marques/invit'))) {
        let body = {};
        if (request.method === 'POST') {
          try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        }
        const prendre = (k) => (request.method === 'POST' ? body[k] : url.searchParams.get(k));
        const name = cleanName(prendre('name'));
        const key = name.trim().toLowerCase();
        const deviceId = prendre('device_id');
        if (!(await nomReserveIci(env.DB, key, deviceId))) {
          return json({ error: 'nom non reserve' }, 403);
        }
        // Le joueur et ses appareils : a qui faire vibrer le telephone.
        const vibrer = (cle, genre) => ctx.waitUntil((async () => {
          for (const appareil of await appareilsDe(env.DB, [cle])) {
            await sonnerEtPush(env, appareil, genre, canal.test);
          }
        })());

        if (url.pathname === '/marques/tchat/video' && request.method === 'POST') {
          const r = await retirerVideo(env, key, body);
          return r.reponse ? cors(r.reponse) : json(r.corps,r.status);
        }
        if (url.pathname === '/marques/tchat' && request.method === 'GET') {
          const r = await lireTchat(env.DB, { cleLecteur: key, depuis: Number(url.searchParams.get('depuis') || 0) });
          if (url.searchParams.get('avec') === 'tout') {
            r.participants = await participantsTchat(env.DB, { duelOuvert: f.ouvert });
            r.invitations = await mesInvitations(env.DB, { cleLecteur: key });
          }
          return json(r);
        }
        // L'image d'un message (12/12) : a qui peut lire ce message.
        if (url.pathname === '/marques/tchat/image' && request.method === 'GET') {
          const r = await imageDuMessage(env.DB, { id: url.searchParams.get('id'), cleLecteur: key });
          const rep = r.status === 200 ? await servirImage(env, r.cle) : null;
          return rep || json({ error: 'image introuvable' }, r.status === 200 ? 404 : r.status);
        }
        if (url.pathname === '/marques/tchat' && request.method === 'POST') {
          // Une image (12/12) : lue ici, filtree et gardee par `poster` en dernier.
          let image = null;
          if (body.image != null) {
            const im = lireImageTchat(body.image);
            if (!im.ok) return json({ error: 'image refusee', raison: im.raison }, 422);
            image = preparerImage(env, im);
          }
          const r = await posterTchat(env.DB, {
            auteurKey: key, auteurName: name, texte: body.texte,
            pour: typeof body.pour === 'string' ? body.pour : null, prive: body.prive === true,
            duelOuvert: f.ouvert, image,
          });
          if (r.sonner) vibrer(r.sonner, 'marques_tchat');
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/tchat/modifier' && request.method === 'POST') {
          const r = await modifierTchat(env.DB, { id: body.id, auteurKey: key, texte: body.texte });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/tchat/signaler' && request.method === 'POST') {
          const r = await signalerTchat(env.DB, { id: body.id, cleLecteur: key, motif: body.motif });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/tchat/aimer' && request.method === 'POST') {
          const r = await aimerTchat(env.DB, { id: body.id, cleLecteur: key, aime: body.aime !== false });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/tchat/lu' && request.method === 'POST') {
          const r = await marquerLuTchat(env.DB, { cleLecteur: key, avec: body.avec, jusqua: body.jusqua });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/invitables' && request.method === 'GET') {
          return json({ joueurs: await invitablesTchat(env.DB, { deKey: key, top: await topMarques(env.DB) }) });
        }
        if (url.pathname === '/marques/inviter' && request.method === 'POST') {
          const topCles = new Set((await topMarques(env.DB)).map(n => String(n).trim().toLowerCase()));
          const r = await inviterTchat(env.DB, { deKey: key, deName: name, cible: body.cible, topCles });
          if (r.sonner) vibrer(r.sonner, 'marques_invit');
          return json(r.corps, r.status);
        }
      }

      if (!f.ouvert) return json({ error: 'duel ferme' }, 404);

      if (url.pathname === '/marques' && request.method === 'GET') {
        const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
        const t = await tableauMarques(env.DB, { nameKey: nom && nom !== 'anonyme' ? nom : null });
        return json({ ...t, debut: f.debut, fin: f.fin });
      }

      // le fantome d'un coureur du duel, pour le defier
      if (url.pathname === '/marques/fantome' && request.method === 'GET') {
        const cible = (url.searchParams.get('cible') || '').trim().toLowerCase();
        if (!cible) return json({ error: 'cible manquante' }, 400);
        const r = await fantomeMarques(env.DB, { cibleKey: cible });
        return json(r.corps, r.status);
      }

      if ((url.pathname === '/marques/camp' || url.pathname === '/marques/course'
           || url.pathname === '/marques/epreuve')
          && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
        const { device_id } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const name = cleanName(body.name);
        const key = name.trim().toLowerCase();
        if (key === 'anonyme') return json({ error: 'choisis d abord ton nom' }, 409);
        if (!(await peutUtiliser(env.DB, key, device_id))) {
          ctx.waitUntil(noterRefus(env.DB, { route: url.pathname, nameKey: key, deviceId: device_id }));
          return json({ error: 'ce nom ne t appartient pas' }, 403);
        }
        if (url.pathname === '/marques/camp') {
          const r = await choisirCamp(env.DB, {
            nameKey: key, name, deviceId: device_id, camp: String(body.camp || ''), epreuve: String(body.epreuve || ''),
          });
          return json(r.corps, r.status);
        }
        if (url.pathname === '/marques/epreuve') {
          const r = await changerEpreuveMarques(env.DB, { nameKey: key, name, epreuve: String(body.epreuve || '') });
          return json(r.corps, r.status);
        }
        const timeMs = Math.round(Number(body.time_ms));
        if (!Number.isFinite(timeMs) || timeMs < MIN_TIME_MS || timeMs > MAX_TIME_MS) {
          return json({ error: 'chrono invalide' }, 400);
        }
        const r = await noterCourseMarques(env.DB, {
          nameKey: key, name, epreuve: String(body.race_key || ''), timeMs, trace: body.trace,
          contexte: typeof body.contexte === 'string' ? body.contexte : null,
          cibleKey: typeof body.cible === 'string' ? body.cible.trim().toLowerCase().slice(0, 40) || null : null,
        });
        return json(r.corps, r.status);
      }

      return json({ error: 'route inconnue' }, 404);
    }

    // Le duel des epreuves : le tableau, ouvert ou non (le jeu decide d'afficher).
    if (url.pathname === '/duel-epreuves' && request.method === 'GET') {
      const deviceId = url.searchParams.get('device_id');
      return json(await tableauEpreuves(env.DB, {
        test: canal.test, deviceId: isValidDeviceId(deviceId) ? deviceId : null,
      }));
    }

    // Les fantomes du duel des epreuves : celui a battre, et la course qui juge.
    if (url.pathname === '/duel-epreuves/fantome' && request.method === 'GET') {
      const key = cleanName(url.searchParams.get('name') || '').trim().toLowerCase();
      const r = await fantomeAAffronter(env.DB, {
        test: canal.test, nameKey: key && key !== 'anonyme' ? key : null,
        epreuve: url.searchParams.get('epreuve') || '',
        cibleKey: (url.searchParams.get('cible') || '').trim().toLowerCase().slice(0, 40) || null,
      });
      return json(r.corps, r.status);
    }
    if (url.pathname === '/duel-epreuves/course' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'json invalide' }, 400); }
      const { device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const name = cleanName(body.name);
      const key = name.trim().toLowerCase();
      if (key === 'anonyme') return json({ error: 'choisis d abord ton nom' }, 409);
      if (!(await peutUtiliser(env.DB, key, device_id))) {
        ctx.waitUntil(noterRefus(env.DB, { route: url.pathname, nameKey: key, deviceId: device_id }));
        return json({ error: 'ce nom ne t appartient pas' }, 403);
      }
      const timeMs = Math.round(Number(body.time_ms));
      if (!Number.isFinite(timeMs) || timeMs < MIN_TIME_MS || timeMs > MAX_TIME_MS) {
        return json({ error: 'chrono invalide' }, 400);
      }
      const cible = typeof body.cible === 'string' ? body.cible.trim().toLowerCase().slice(0, 40) || null : null;
      const r = await noterCourseEpreuves(env.DB, {
        test: canal.test, deviceId: device_id, nameKey: key, name,
        epreuve: String(body.race_key || ''), timeMs, trace: body.trace, cibleKey: cible,
      });
      return json(r.corps, r.status);
    }

    if (url.pathname === '/nations' && request.method === 'GET') {
      const race = url.searchParams.get('race') || EPREUVE_NATIONS;
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      // `best_split_ms` est lu par le calcul : la table doit avoir ses colonnes.
      await ensureScoreGhost(env.DB);

      const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
      let sien = (url.searchParams.get('pays') || '').trim().toUpperCase();
      if (!sien && nom) {
        const m = await paysDe(env.DB, [nom]);
        sien = m.get(nom) || '';
      }

      const tableau = await tableauDesNations(env.DB, { epreuve: race, pays: sien || null });
      return json({ ...tableau, nations: listeNations() });
    }

    // Les face-a-face d'un joueur (face-a-face.js) : bete noire, victime
    // favorite et bilans, par epreuve et toutes epreuves confondues.
    if (url.pathname === '/duels/face-a-face' && request.method === 'GET') {
      await ensureDuelTables(env.DB);
      const r = json(await faceAFace(env.DB, url.searchParams.get('name') || ''));
      r.headers.set('Cache-Control', 'no-store');
      return r;
    }

    if (url.pathname === '/duels' && request.method === 'GET') {
      await ensureDuelTables(env.DB);
      const nom = (url.searchParams.get('name') || '').trim().toLowerCase();
      // UN CLASSEMENT PAR DISCIPLINE. Sans `epreuve`, c'est celui du 100 m —
      // la distance par defaut du jeu — et non un melange des trois : un
      // classement toutes distances confondues annoncerait a un sprinter une
      // division qu'il n'a gagnee nulle part.
      const epreuve = disciplineValide(url.searchParams.get('epreuve'));
      const board = await duelBoard(env.DB, epreuve);

      // Le drapeau et la medaille se posent ici, pas dans duelBoard : le
      // classement des duels ne doit rien savoir des championnats, sans quoi
      // deux systemes qui n'ont aucune raison de se connaitre finiraient
      // enchevetres.
      //
      // Une seule medaille par joueur, la plus prestigieuse — un bronze
      // mondial passe devant un or national. Afficher les trois transformerait
      // le classement en tableau de decorations.
      const cles = board.map(r => r.name.trim().toLowerCase());
      const [pays, medailles] = await Promise.all([
        paysDe(env.DB, cles), medaillesDe(env.DB, cles),
      ]);
      for (const r of board) {
        const k = r.name.trim().toLowerCase();
        r.pays = pays.get(k) || null;
        const m = medailles.get(k);
        if (m) r.medaille = m;
      }

      let moi = nom ? board.find(r => r.name.trim().toLowerCase() === nom) || null : null;
      if (!moi && nom) {
        moi = await maLigne(env.DB, nom, epreuve);
        if (moi) moi.pays = (await paysDe(env.DB, [nom])).get(nom) || null;
      }
      // Mes divisions sur les AUTRES distances. L'accueil n'a la place que
      // d'un ecusson et doit bien dire duquel il parle ; l'ecran du classement
      // s'en sert pour montrer, sous le selecteur, ou en est le joueur sur ce
      // qu'il n'est pas en train de regarder. Une liste vide pour qui n'a
      // encore joue aucun duel.
      const mes = nom ? await mesDisciplines(env.DB, nom) : [];
      return json({
        // L'echelle voyage avec le classement : le jeu doit pouvoir dessiner
        // une progression — « il te reste tant avant la division suivante » —
        // sans avoir a recopier des seuils qui changeront.
        echelle: {
          etages: ETAGES, divisions: DIVISIONS,
          legende: LEGENDE, lp_par_palier: LP_PAR_PALIER,
        },
        bareme: { lanceur: LP.lanceur, releveur: LP.releveur },
        // La discipline lue, et celles qu'un ecran peut proposer. Les combines
        // — un 100 + 200 court d'un bloc — ont leur classement mais ne
        // figurent pas dans cette liste : on y entre en en courant un, pas en
        // le choisissant dans un menu de sept boutons.
        epreuve, epreuves: DISCIPLINES_SIMPLES,
        classement: board, moi, mes_epreuves: mes,
      });
    }

    // Le mot du vainqueur, depose apres coup.
    //
    // C'est la seule ecriture du jeu ou un joueur produit du texte qu'un autre
    // lira. Les regles qui l'encadrent vivent dans mot.js et pas ici : elles
    // sont ce qui separe un chambrage entre amis d'une boite a insultes, et
    // elles doivent pouvoir etre relues d'un bloc.
    if (url.pathname === '/duel/mot' && request.method === 'POST') {
      if (!motOuvert(canal)) return json({ error: 'reserve au canal de test' }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { id, name, device_id, texte, voix, voix_type } = body || {};
      // Un defi differe, ou un duel en direct a deux (voir idDeDuel).
      const code = idDeDuel(id);
      if (!code) return json({ error: 'code invalide' }, 400);
      const cle = String(name || '').trim().toLowerCase();
      if (!cle) return json({ error: 'nom requis' }, 400);
      // Le nom du vainqueur ne suffit plus : sans son appareil, n'importe qui
      // deposait le mot a sa place, une fois pour toutes (21/10).
      if (!await peutUtiliser(env.DB, cle, String(device_id || ''))) {
        return json({ error: 'nom reserve', pris: true }, 403);
      }

      // Un banni ne depose plus. La sanction porte sur la personne et pas sur
      // un message : on l'arrete donc a l'entree, avant meme de regarder si la
      // rencontre lui appartient. Le refus reste vague a dessein — detailler
      // le motif ici n'aiderait qu'a chercher le contournement.
      if (await estBanni(env.DB, cle)) return json({ error: 'depot refuse' }, 403);

      await ensureDuelTables(env.DB);
      const r = await poserMot(env.DB, {
        id: code, cle, texte, voix, voixType: voix_type,
        contre: typeof body.contre === 'string' ? body.contre : null,
      });
      // La ligne ou le mot est pose : un defi peut en avoir plusieurs, une
      // par releveur (mot.js, 12/12). Elle ne part pas dans la reponse.
      const rencontre = r.rencontre || null;
      delete r.rencontre;

      // LE MOT ECRIT OUVRE UNE CONVERSATION PRIVEE (9/12) : il y entre comme
      // premier message du vainqueur au perdant, qui peut y repondre en texte
      // libre. Voir tchat-marques.js, `deposerMotEnPrive`. Un echec ici ne
      // retire rien au mot : il reste pose et lu comme avant.
      if (!r.erreur && r.texte) {
        try {
          const perdantCle = rencontre ? cleDuPerdant(rencontre) : null;
          if (perdantCle) {
            const p = await deposerMotEnPrive(env.DB, {
              vainqueurKey: cle, vainqueurName: cleanName(name),
              perdantKey: String(perdantCle).trim().toLowerCase(), texte: r.texte,
            });
            r.prive = !!p.ok;
          }
        } catch (e) { console.log('mot en prive KO', String(e && e.message || e)); }
      }

      // EN DIRECT, LA SALLE PORTE LE MOT. Le perdant est encore sur son ecran
      // de fin, branche a la meme salle : elle le lui remet dans la seconde,
      // voix comprise, et a lui seul. On relit la rencontre plutot que de
      // renvoyer ce qui est arrive : c'est le contenu assaini qui part, et
      // c'est la base qui dit qui a perdu.
      //
      // Une salle deja fermee — elle vit quatre-vingt-dix secondes apres le
      // verdict — ne le remet a personne. Le mot reste en base pour un
      // signalement, la voix s'en efface au quart d'heure (VOIX_DIRECT_MS).
      const direct = DUEL_DIRECT.exec(code);
      if (!r.erreur && direct) {
        ctx.waitUntil((async () => {
          try {
            if (!env.SALLES) return;
            if (!rencontre) return;
            const d = await env.DB.prepare(
              `SELECT outcome, challenger_key, opponent_key, mot, voix, voix_type
                 FROM duel_results WHERE challenge_id = ? AND opponent_key = ?`).bind(code, rencontre.opponent_key).first();
            if (!d) return;
            const pour = d.outcome === 'opponent' ? d.challenger_key
                       : d.outcome === 'challenger' ? d.opponent_key : null;
            if (!pour) return;
            // Ce que le perdant a bloque ne lui arrive pas, ici comme au
            // guichet des resultats (`motLisible`).
            if ((await listeBloques(env.DB, pour)).includes(cle)) return;
            const salle = direct[1];
            const cible = new URL('https://salle/mot-duel');
            cible.searchParams.set('code', salle);
            if (canal.test) cible.searchParams.set('canal', 'test');
            const objet = env.SALLES.idFromName(canal.test ? 'T-' + salle : salle);
            const remis = await env.SALLES.get(objet).fetch(new Request(cible, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                pour,
                mot: {
                  duel: code, nom: cleanName(name),
                  texte: d.mot || null, voix: d.voix || null, voix_type: d.voix_type || null,
                },
              }),
            }));
            // Combien de sockets du perdant la salle a touchees : zero veut
            // dire qu'il etait deja parti, ou que la salle s'etait refermee.
            // Le perdant va de toute facon chercher le mot lui-meme (GET
            // ci-dessous) ; cette ligne dit seulement par ou il est passe.
            const n = (await remis.json().catch(() => ({}))).n;
            console.log('mot du direct remis', code, 'sockets', n ?? '?');
          } catch (e) { console.log('mot du direct KO', String(e && e.message || e)); }
        })());
      }

      // La sonnette chez le perdant : c'est lui qui recoit le mot, et lui seul.
      //
      // Son appareil n'est pas dans la rencontre — elle ne garde que des noms.
      // On le retrouve du cote ou il se trouve : celui qui a lance le defi est
      // inscrit sur le defi, celui qui l'a releve sur sa tentative.
      if (!r.erreur && !direct && rencontre) ctx.waitUntil((async () => {
        try {
          if (rencontre.outcome === 'draw') return;
          if (codeDuelSaut(code)) return await sonnerParNom(env, cleDuPerdant(rencontre), 'mot', canal.test);
          if (rencontre.outcome === 'opponent') {
            // Le releveur l'emporte : le perdant est celui qui a lance.
            const d = await env.DB.prepare(`SELECT owner_device FROM challenges WHERE id = ?`).bind(code).first();
            if (d && d.owner_device) await sonnerEtPush(env, d.owner_device, 'mot', canal.test);
            return;
          }
          // Le lanceur l'emporte : le perdant est CE releveur-la, pas le plus rapide du defi.
          const appareil = await appareilDuReleveur(env.DB, code, rencontre.opponent_key);
          if (appareil) await sonnerEtPush(env, appareil, 'mot', canal.test);
        } catch (e) { /* le sondage reste derriere */ }
      })());
      return r.erreur ? json({ error: r.erreur, ...r }, r.deja ? 409 : 403) : json(r);
    }

    // LE MOT D'UN DUEL EN DIRECT, LU PAR LE PERDANT LUI-MEME.
    //
    // La salle le lui remet dans la seconde (voir plus haut), mais seulement
    // s'il y est encore branche. Le 14/10, en production, des mots poses par
    // le vainqueur n'ont jamais ete vus de l'autre cote. L'ecran de fin du
    // perdant vient donc aussi le chercher ici, tant qu'il est affiche : ce
    // chemin-la ne depend ni de la salle, ni de la socket.
    //
    // Le duel differe a son guichet (/duel/results) ; celui-ci ne sert que
    // les rencontres en direct, et seulement au perdant, qui n'a pas bloque
    // l'auteur — les memes deux conditions que `motLisible`.
    if (url.pathname === '/duel/mot' && request.method === 'GET') {
      const code = idDeDuel(url.searchParams.get('id'));
      if (!code || !DUEL_DIRECT.test(code)) return json({ error: 'code invalide' }, 400);
      const cle = String(url.searchParams.get('name') || '').trim().toLowerCase();
      if (!cle) return json({ mot: null });
      // le mot (et la voix) adresse a un nom ne se lit que depuis son appareil
      if (!await peutUtiliser(env.DB, cle, url.searchParams.get('device_id') || '')) return json({ mot: null });
      await ensureDuelTables(env.DB);
      const d = await env.DB.prepare(
        `SELECT outcome, challenger_key, opponent_key, opponent_name, mot, voix, voix_type
           FROM duel_results WHERE challenge_id = ? AND (opponent_key = ? OR challenger_key = ?)`).bind(code, cle, cle).first();
      if (!d || (!d.mot && !d.voix)) return json({ mot: null });
      const perdantCle = d.outcome === 'opponent' ? d.challenger_key
                       : d.outcome === 'challenger' ? d.opponent_key : null;
      if (!perdantCle || perdantCle !== cle) return json({ mot: null });
      const auteur = d.outcome === 'opponent' ? d.opponent_key : d.challenger_key;
      if ((await listeBloques(env.DB, cle)).includes(auteur)) return json({ mot: null });
      return json({
        mot: {
          duel: code,
          // Le nom affiche du vainqueur n'est garde que du cote du releveur ;
          // l'ecran retombe sinon sur celui qu'il connait deja.
          nom: d.outcome === 'opponent' ? (d.opponent_name || null) : null,
          texte: d.mot || null, voix: d.voix || null, voix_type: d.voix_type || null,
        },
      });
    }

    // La reponse du perdant au mot du vainqueur.
    //
    // Une phrase prise dans une liste fermee, une fois, et seulement apres un
    // vrai mot. Les regles vivent dans mot.js, a cote de celles du mot.
    if (url.pathname === '/duel/reponse' && request.method === 'POST') {
      if (!motOuvert(canal)) return json({ error: 'reserve au canal de test' }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { id, name, device_id, reponse } = body || {};
      const code = String(id || '').toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
      if (!await peutUtiliser(env.DB, String(name || '').trim().toLowerCase(), String(device_id || ''))) {
        return json({ error: 'nom reserve', pris: true }, 403);
      }
      await ensureDuelTables(env.DB);
      await ensureChallengeTables(env.DB);
      const r = await poserReponse(env.DB, {
        id: code, cle: name,
        deviceId: isValidDeviceId(device_id) ? device_id : '',
        reponse,
      });
      if (r.erreur) return json({ error: r.erreur, deja: !!r.deja }, r.deja ? 409 : 403);

      // La sonnette chez le vainqueur — sauf s'il a bloque le perdant. La
      // reponse reste posee (debloquer doit pouvoir la rendre, comme pour le
      // mot), mais elle ne derange personne.
      ctx.waitUntil((async () => {
        try {
          const g = r.gagnant;
          if ((await listeBloques(env.DB, g.cle)).includes(cleDe(g.perdant))) return;
          if (codeDuelSaut(code)) return await sonnerParNom(env, g.cle, 'reponse', canal.test);
          if (g.role === 'challenger') {
            // Celui qui a lance l'emporte : il est inscrit sur le defi.
            const d = await env.DB.prepare(
              `SELECT owner_device FROM challenges WHERE id = ?`).bind(code).first();
            if (d && d.owner_device) await sonnerEtPush(env, d.owner_device, 'reponse', canal.test);
            return;
          }
          const appareil = await appareilDuReleveur(env.DB, code, g.cle);
          if (appareil) await sonnerEtPush(env, appareil, 'reponse', canal.test);
        } catch (e) { /* le sondage reste derriere */ }
      })());
      return json({ ok: true, reponse: r.reponse });
    }

    // Qui a perdu une rencontre, exprime dans les memes mots que le role.
    // Le mot du vainqueur ne part qu'a lui : c'est la seule verification qui
    // empeche un vainqueur de relire ce qu'il a ecrit, et surtout un tiers de
    // le lire par une requete bien tournee.
    const perdant = r => r.outcome === 'opponent' ? 'challenger'
                       : r.outcome === 'challenger' ? 'opponent' : null;

    // Qui a ecrit le mot d'une rencontre : toujours l'autre cote que celui
    // qui le lit.
    const auteurDuMot = r => cleDe(
      r.role === 'challenger' ? r.opponent_key : r.challenger_key);

    // Ce mot doit-il partir ? Deux conditions, et elles ne se remplacent pas :
    // il faut etre le destinataire, ET ne pas avoir bloque celui qui parle.
    const motLisible = (r, bloques) =>
      perdant(r) === r.role && !bloques.has(auteurDuMot(r));

    // Resultats des defis que J'AI lances. Celui qui releve voit son duel se
    // trancher a l'arrivee ; celui qui a lance, lui, avait deja range son
    // telephone. Sans ce guichet il ne saurait jamais qu'on lui a repondu :
    // il verrait seulement sa ligne bouger au classement, sans savoir qui ni
    // de combien.
    //
    // On filtre sur l'appareil ET sur le nom : l'appareil suffit dans le cas
    // courant, le nom permet de retrouver ses resultats sur un second
    // telephone quand on a reserve son identite.
    if (url.pathname === '/duel/results' && request.method === 'GET') {
      const device_id = url.searchParams.get('device_id') || '';
      let nom = (url.searchParams.get('name') || '').trim().toLowerCase();
      if (!isValidDeviceId(device_id) && !nom) return json({ results: [] });
      // Un nom reserve ne se lit que depuis un appareil qui lui est relie :
      // sans ca, n'importe qui lisait les mots et les voix adresses a un
      // pseudo du TOP 500 (21/10).
      if (nom && !(await peutUtiliser(env.DB, nom, device_id))) nom = '';
      await ensureDuelTables(env.DB);
      await ensureChallengeTables(env.DB);

      // Ce que j'apprends apres coup vient desormais des DEUX cotes.
      //
      // Cote lanceur, c'est le resultat lui-meme : j'ai pose mon chrono et je
      // suis parti, on m'a repondu sans moi.
      //
      // Cote releveur, c'est le mot du vainqueur : j'ai vu mon resultat a
      // l'arrivee, mais celui qui m'a battu n'etait pas la pour me le dire —
      // il l'a fait ensuite. On ne remonte donc ces lignes-la que s'il y a
      // vraiment quelque chose a lire ; un duel deja vu, sans un mot, n'a
      // aucune raison de revenir a l'ecran.
      //
      // Et le mot revient MEME SI le resultat a deja ete vu. C'est la
      // troisieme branche, et elle repare une perte silencieuse : le duel se
      // tranche a l'arrivee de celui qui releve, le mot du vainqueur n'est
      // depose qu'ensuite — le temps qu'il apprenne sa victoire et qu'il
      // parle. Le perdant qui avait referme son annonce entre les deux voyait
      // sa ligne marquee « vue », et la voix restait en base jusqu'a ce que
      // personne ne la reclame. On lit donc `mot_vu` la ou on lisait « vu »
      // tout court : le resultat s'annonce une fois, le mot aussi, et les deux
      // n'ont pas a arriver ensemble.
      //
      // Les deux dernieres branches font le chemin inverse : la reponse du
      // perdant, qui revient au vainqueur apres coup, sur `reponse_vue`.
      const { results } = await env.DB.prepare(
        `SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.outcome,
                r.challenger_ms, r.opponent_ms, r.created_at AS created_at,
                r.lp_challenger, r.lp_opponent, r.mot, r.voix, r.voix_type,
                r.serie_challenger, r.serie_avant_challenger, r.reponse,
                c.races, c.owner_name,
                'challenger' AS role, 'resultat' AS pourquoi
           FROM duel_results r
           JOIN challenges c ON c.id = r.challenge_id
          WHERE r.seen_by_challenger = 0
            AND (c.owner_device = ? OR (? <> '' AND r.challenger_key = ?))
         UNION ALL
        SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.outcome,
                r.challenger_ms, r.opponent_ms, r.created_at AS created_at,
                r.lp_challenger, r.lp_opponent, r.mot, r.voix, r.voix_type,
                r.serie_challenger, r.serie_avant_challenger, r.reponse,
                c.races, c.owner_name,
                'challenger' AS role, 'mot' AS pourquoi
           FROM duel_results r
           JOIN challenges c ON c.id = r.challenge_id
          WHERE r.seen_by_challenger = 1
            AND r.mot_vu = 0
            AND r.outcome = 'opponent'
            AND (r.mot IS NOT NULL OR r.voix IS NOT NULL)
            AND ? = 1
            AND (c.owner_device = ? OR (? <> '' AND r.challenger_key = ?))
         UNION ALL
        SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.outcome,
                r.challenger_ms, r.opponent_ms, r.created_at AS created_at,
                r.lp_challenger, r.lp_opponent, r.mot, r.voix, r.voix_type,
                r.serie_challenger, r.serie_avant_challenger, r.reponse,
                c.races, c.owner_name,
                'opponent' AS role, 'mot' AS pourquoi
           FROM duel_results r
           JOIN challenges c ON c.id = r.challenge_id
          WHERE r.mot_vu = 0
            AND r.outcome = 'challenger'
            AND (r.mot IS NOT NULL OR r.voix IS NOT NULL)
            AND ? = 1
            AND (? <> '' AND r.opponent_key = ?)
         UNION ALL
        SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.outcome,
                r.challenger_ms, r.opponent_ms, r.created_at AS created_at,
                r.lp_challenger, r.lp_opponent, r.mot, r.voix, r.voix_type,
                r.serie_challenger, r.serie_avant_challenger, r.reponse,
                c.races, c.owner_name,
                'challenger' AS role, 'reponse' AS pourquoi
           FROM duel_results r
           JOIN challenges c ON c.id = r.challenge_id
          WHERE r.seen_by_challenger = 1
            AND r.reponse_vue = 0
            AND r.outcome = 'challenger'
            AND r.reponse IS NOT NULL
            AND ? = 1
            AND (c.owner_device = ? OR (? <> '' AND r.challenger_key = ?))
         UNION ALL
        SELECT r.challenge_id, r.opponent_name, r.opponent_key, r.outcome,
                r.challenger_ms, r.opponent_ms, r.created_at AS created_at,
                r.lp_challenger, r.lp_opponent, r.mot, r.voix, r.voix_type,
                r.serie_challenger, r.serie_avant_challenger, r.reponse,
                c.races, c.owner_name,
                'opponent' AS role, 'reponse' AS pourquoi
           FROM duel_results r
           JOIN challenges c ON c.id = r.challenge_id
          WHERE r.reponse_vue = 0
            AND r.outcome = 'opponent'
            AND r.reponse IS NOT NULL
            AND ? = 1
            AND (? <> '' AND r.opponent_key = ?)
          ORDER BY created_at ASC LIMIT 20`
      ).bind(device_id, nom, nom,
             motOuvert(canal) ? 1 : 0, device_id, nom, nom,
             motOuvert(canal) ? 1 : 0, nom, nom,
             motOuvert(canal) ? 1 : 0, device_id, nom, nom,
             motOuvert(canal) ? 1 : 0, nom, nom).all();
      // Les duels de saut, pour le jeu qui sait lire des metres : une version
      // d'avant afficherait « 7.40 s » (duel-sauts.js).
      if (url.searchParams.get('sauts') === '1') {
        results.push(...await annoncesSauts(env.DB, nom, motOuvert(canal)));
        results.sort((a, b) => a.created_at - b.created_at).splice(20);
      }

      // CE QU'ON A BLOQUE N'ARRIVE PAS.
      //
      // Le filtrage se fait ici plutot que dans la requete au-dessus : celle-ci
      // porte trois branches et une regle de reapparition qu'on ne veut pas
      // reecrire pour si peu. Le mot est retire du service, pas de la base —
      // debloquer quelqu'un doit pouvoir rendre ce qu'il avait dit, et un
      // blocage n'est pas un verdict.
      const bloques = new Set(await listeBloques(env.DB, nom));

      // La reponse du perdant ne part qu'au vainqueur, et pas s'il a bloque le
      // perdant. Une ligne qui ne remontait QUE pour elle n'a alors plus rien
      // a dire : on la retire, plutot que de rejouer une victoire muette.
      const reponseLisible = r =>
        r.outcome === r.role && !!r.reponse && !bloques.has(auteurDuMot(r));
      const servies = (results || [])
        .filter(r => r.pourquoi !== 'reponse' || reponseLisible(r));

      return json({
        results: servies.map(r => ({
          id: r.challenge_id,
          // Qui je suis dans cette rencontre. Le meme ecran sert les deux
          // roles, et sans cela il ne saurait pas de quel cote lire l'issue.
          role: r.role,
          adversaire: r.role === 'challenger'
            ? (r.opponent_name || r.opponent_key)
            : (r.owner_name || ''),
          // 'challenger' : c'est celui qui a lance qui l'emporte.
          issue: r.outcome,
          lp: r.role === 'challenger' ? (r.lp_challenger ?? 0) : (r.lp_opponent ?? 0),
          // La serie telle qu'elle etait A CE DUEL-CI, et non celle du moment.
          // Elle ne part qu'a celui qui a lance : ce sont ses deux nombres a
          // lui, figes sur la rencontre. Celui qui releve les a deja recus a
          // l'arrivee, dans la reponse du duel.
          //
          // Absentes sur les rencontres d'avant ces colonnes : `undefined`
          // plutot que zero, pour que l'ecran sache se taire au lieu
          // d'annoncer une serie de zero a quelqu'un qui en avait une.
          serie: r.role === 'challenger' && r.serie_challenger != null
            ? r.serie_challenger : undefined,
          serie_avant: r.role === 'challenger' && r.serie_avant_challenger != null
            ? r.serie_avant_challenger : undefined,
          mon_ms: r.role === 'challenger' ? r.challenger_ms : r.opponent_ms,
          son_ms: r.role === 'challenger' ? r.opponent_ms : r.challenger_ms,
          // Le mot ne part qu'a celui a qui il est destine : le perdant, et
          // seulement s'il n'a pas bloque celui qui l'a ecrit. L'auteur d'un
          // mot est toujours l'autre cote de la rencontre.
          mot: motLisible(r, bloques) ? (r.mot || null) : null,
          voix: motLisible(r, bloques) ? (r.voix || null) : null,
          voix_type: motLisible(r, bloques) ? (r.voix_type || null) : null,
          // Ce que le perdant a repondu a mon mot : un identifiant de la liste
          // fermee, que le jeu ecrit dans sa langue. Nul pour le perdant.
          reponse: reponseLisible(r) ? r.reponse : null,
          races: JSON.parse(r.races || '[]'),
          at: r.created_at,
        })),
      });
    }

    // Accuser reception : un resultat ne s'annonce qu'une fois.
    if (url.pathname === '/duel/results/seen' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, ids } = body || {};
      let nom = String(name || '').trim().toLowerCase();
      if (!Array.isArray(ids) || !ids.length) return json({ ok: true, n: 0 });
      // meme garde qu'a la lecture : sinon on effacait la voix d'un autre
      if (nom && !(await peutUtiliser(env.DB, nom, String(device_id || '')))) nom = '';
      await ensureDuelTables(env.DB);
      await ensureChallengeTables(env.DB);
      const propres = ids
        .map(v => String(v || '').toUpperCase())
        .filter(v => /^[A-Z0-9]{4,10}$/.test(v))
        .slice(0, 20);
      if (!propres.length) return json({ ok: true, n: 0 });
      const trous = propres.map(() => '?').join(',');
      // La condition de propriete est reprise telle quelle : sans elle,
      // n'importe qui pourrait faire taire les resultats d'un autre.
      const r = await env.DB.prepare(
        `UPDATE duel_results SET seen_by_challenger = 1
          WHERE challenge_id IN (${trous})
            AND seen_by_challenger = 0
            AND challenge_id IN (
              SELECT c.id FROM challenges c
               WHERE c.owner_device = ? OR (? <> '' AND lower(trim(c.owner_name)) = ?))`
      ).bind(...propres, String(device_id || ''), nom, nom).run();

      // Le meme geste, cote releveur : lui aussi ferme une fenetre, et c'est
      // la sienne qui portait le mot du vainqueur.
      const r2 = nom ? await env.DB.prepare(
        `UPDATE duel_results SET seen_by_opponent = 1
          WHERE challenge_id IN (${trous})
            AND seen_by_opponent = 0 AND opponent_key = ?`
      ).bind(...propres, nom).run() : null;

      // LE MOT EST LU, et c'est autre chose qu'avoir vu le resultat.
      //
      // Deux conditions, et la seconde a manque a un premier essai :
      //
      // - on ne marque que celui a qui le mot etait destine : le perdant. Le
      //   vainqueur qui referme SA fenetre n'a rien lu, il vient d'ecrire.
      // - et seulement s'il y avait quelque chose a lire. Sans ce garde-fou,
      //   le perdant qui referme son annonce AVANT que le vainqueur ait parle
      //   marquait le mot comme lu par avance : celui-ci arrivait ensuite dans
      //   une ligne deja soldee, et ne repartait plus jamais. C'est exactement
      //   la perte qu'on cherchait a corriger, reintroduite un cran plus loin.
      await env.DB.prepare(
        `UPDATE duel_results SET mot_vu = 1
          WHERE challenge_id IN (${trous}) AND mot_vu = 0
            AND outcome = 'opponent'
            AND (mot IS NOT NULL OR voix IS NOT NULL)
            AND challenge_id IN (
              SELECT c.id FROM challenges c
               WHERE c.owner_device = ? OR (? <> '' AND lower(trim(c.owner_name)) = ?))`
      ).bind(...propres, String(device_id || ''), nom, nom).run();
      if (nom) {
        await env.DB.prepare(
          `UPDATE duel_results SET mot_vu = 1
            WHERE challenge_id IN (${trous}) AND mot_vu = 0
              AND outcome = 'challenger'
              AND (mot IS NOT NULL OR voix IS NOT NULL)
              AND opponent_key = ?`
        ).bind(...propres, nom).run();
      }

      // LA REPONSE EST LUE, cote vainqueur. Memes deux conditions que le mot,
      // retournees : on ne marque que le vainqueur, et seulement s'il y avait
      // une reponse — sinon refermer sa victoire avant que l'autre reponde la
      // solderait par avance.
      await env.DB.prepare(
        `UPDATE duel_results SET reponse_vue = 1
          WHERE challenge_id IN (${trous}) AND reponse_vue = 0
            AND outcome = 'challenger'
            AND reponse IS NOT NULL
            AND challenge_id IN (
              SELECT c.id FROM challenges c
               WHERE c.owner_device = ? OR (? <> '' AND lower(trim(c.owner_name)) = ?))`
      ).bind(...propres, String(device_id || ''), nom, nom).run();
      if (nom) {
        await env.DB.prepare(
          `UPDATE duel_results SET reponse_vue = 1
            WHERE challenge_id IN (${trous}) AND reponse_vue = 0
              AND outcome = 'opponent'
              AND reponse IS NOT NULL
              AND opponent_key = ?`
        ).bind(...propres, nom).run();
      }

      const sauts = await accuserSauts(env.DB, propres, nom);

      // LA VOIX S'EFFACE ICI, et nulle part ailleurs.
      //
      // C'est la promesse faite au joueur : ce qu'il a dit disparait quand
      // l'autre a fini de l'ecouter. On l'efface donc au moment ou la fenetre
      // se ferme, pas par une tache de menage qui passerait plus tard — une
      // promesse tenue « d'ici quelques heures » n'est pas la meme promesse.
      //
      // Sur `mot_vu`, et non plus sur « quelqu'un a vu quelque chose ». La
      // condition d'avant effacait la voix des que L'UN DES DEUX refermait sa
      // fenetre — vainqueur compris. Elle detruisait donc l'enregistrement
      // dans le cas le plus ordinaire qui soit : on gagne, on parle, on
      // referme son annonce, et la voix disparait avant que l'autre l'ait
      // entendue. Le perdant ne recevait plus que le texte.
      //
      // Le texte reste : il tient en cent quarante caracteres, il ne coute
      // rien, et le perdant peut vouloir le relire. C'est la voix qui pese et
      // qu'on s'est engage a ne pas garder.
      await env.DB.prepare(
        `UPDATE duel_results SET voix = NULL, voix_type = NULL
          WHERE challenge_id IN (${trous}) AND voix IS NOT NULL AND mot_vu = 1`
      ).bind(...propres).run();

      // On renvoie ce qui a vraiment bascule, pas ce qui a ete demande : une
      // demande portant sur les defis d'autrui ne change rien, et doit le dire.
      const n = sauts + ((r && r.meta && r.meta.changes) || 0) +
                ((r2 && r2.meta && r2.meta.changes) || 0);
      return json({ ok: true, n });
    }

    // ----------------------------------------------------------- moderation
    //
    // Voir `moderation.js` pour ce que chacun de ces gestes veut dire. Ici on
    // ne fait que les exposer, et les deux dernieres routes sont fermees a
    // tout le monde sauf a l'administrateur.
    if (url.pathname.startsWith('/moderation/')) {
      const sous = url.pathname.slice('/moderation/'.length);

      // Signaler un mot. Celui d'un duel est reserve a celui a qui il etait
      // adresse (voir `signalerMot()`) ; ceux du championnat sont publics.
      if (sous === 'signaler' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { duel, device_id, name, motif } = body || {};
        if (estContenuDeChampionnat(duel)) {
          if (!championnatsOuverts(canal)) return json({ error: 'championnats reserves au canal de test' }, 403);
          if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
          // Un nom libre n'est a personne : il ne signe pas un signalement.
          const cle = cleanName(name).trim().toLowerCase();
          const r = await signalerAuChampionnat(env.DB, {
            contenu: duel, deviceId: device_id, motif,
            cle: (await nomReserveIci(env.DB, cle, device_id)) ? cle : '',
          });
          return r.erreur ? json({ error: r.erreur }, 400) : json(r);
        }
        if (!await peutUtiliser(env.DB, String(name || '').trim().toLowerCase(), String(device_id || ''))) {
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        // La rencontre se lit avec son defi, en jointure : la table doit
        // exister meme sur une base qui n'a encore vu que des duels en direct.
        await ensureChallengeTables(env.DB);
        const r = await signalerMot(env.DB, {
          duel, deviceId: device_id, cle: name, motif,
        });
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      // Bloquer, debloquer, et savoir qui on a bloque. Effet immediat, sans
      // avis de personne : c'est le geste qui protege sans attendre.
      if ((sous === 'bloquer' || sous === 'debloquer') && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { name, device_id, cible } = body || {};
        // bloquer au nom d'un autre le privait en silence de ses mots (21/10)
        if (!await peutUtiliser(env.DB, String(name || '').trim().toLowerCase(), String(device_id || ''))) {
          return json({ error: 'nom reserve', pris: true }, 403);
        }
        const r = sous === 'bloquer'
          ? await bloquer(env.DB, name, cible)
          : await debloquer(env.DB, name, cible);
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      if (sous === 'bloques' && request.method === 'GET') {
        const cles = await listeBloques(env.DB, url.searchParams.get('name'));
        return json({ bloques: cles, motifs: MOTIFS });
      }

      // --- a partir d'ici, l'administrateur et personne d'autre
      if (!estAdmin(request, env)) return json({ error: 'reserve' }, 403);

      if (sous === 'file' && request.method === 'GET') {
        const tout = url.searchParams.get('tout') === '1';
        return json({ signalements: await listeSignalements(env.DB, { tout }) });
      }

      if (sous === 'trancher' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { id, verdict, bannir, raison } = body || {};
        const r = await trancher(env.DB, { id, verdict, bannir, raison });
        return r.erreur ? json({ error: r.erreur }, 400) : json(r);
      }

      return json({ error: 'route inconnue' }, 404);
    }


    // ------------------------------------------- changer de pseudo
    // Les regles vivent dans pseudo-demandes.js ; ici, l'aiguillage.
    if (url.pathname.startsWith('/pseudo/')) {
      const sous = url.pathname.slice('/pseudo/'.length);
      const paysReq = request.cf && request.cf.country;
      await ensurePseudoTables(env.DB);

      // Ce que le jeu lit a l'ouverture : doit-il changer, sa demande en cours.
      if (sous === 'etat' && request.method === 'GET') {
        const nom = cleanName(url.searchParams.get('name') || '');
        const deviceId = url.searchParams.get('device_id') || '';
        if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
        const pays = await paysPourPseudo(env.DB, nom.trim().toLowerCase(), paysReq);
        const e = await etatPseudo(env.DB, { nom: nom === 'Anonyme' ? '' : nom, deviceId, pays });
        // Hors production le filtre ne s'applique pas : un pseudo interdit n'y
        // oblige a rien (le pseudo repris, lui, oblige partout).
        if (e.raison === 'interdit' && !filtrePseudosActif(canal)) { e.a_changer = false; e.raison = null; }
        const r = json(e);
        r.headers.set('Cache-Control', 'no-store');
        return r;
      }

      if ((sous === 'demande' || sous === 'forcer') && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { device_id, name } = body || {};
        if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
        const nom = cleanName(name);
        const voulu = String((sous === 'demande' ? body.demande : body.nouveau) || '').trim().slice(0, 40);
        const pays = await paysPourPseudo(env.DB, nom.trim().toLowerCase(), paysReq);
        await ensurePlayerTables(env.DB);
        if (sous === 'demande') {
          const r = await creerDemande(env.DB, env, { nom, deviceId: device_id, demande: voulu, pays });
          if (r.erreur) return json({ error: r.erreur, code: r.code }, r.statut || 400);
          ctx.waitUntil(alerterDemande(env, r.demande, url.origin, r.jeton)
            .catch(e => console.log('pseudo : courriel KO', String(e && e.message || e))));
          return json({ ok: true, statut: 'PENDING', demande: r.demande.demande,
            expire_le: r.demande.expire_le, reprise: !!r.demande.cible });
        }
        const r = await forcerChangement(env.DB, env, { nom, deviceId: device_id, nouveau: voulu, pays });
        if (r.erreur) return json({ error: r.erreur, code: r.code }, r.statut || 400);
        return json({ ok: true, name: r.name, code: r.code });
      }

      // Les liens du courriel. Le GET montre, seul le POST agit : un antivirus
      // de messagerie qui suit les liens ne tranche rien.
      if (sous === 'admin') {
        const html = (corps, status = 200) => new Response(corps, { status, headers: {
          'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex',
        } });
        if (request.method === 'GET') {
          const jeton = url.searchParams.get('t') || '';
          const d = await demandeDuJeton(env.DB, jeton);
          if (!d) return html(pageMessage('Lien inutilisable',
            'Ce lien est invalide, expiré, ou la demande a déjà été tranchée.'), 410);
          return html(pageRecap(d, jeton, url.searchParams.get('action')));
        }
        if (request.method === 'POST') {
          let f;
          try { f = await request.formData(); } catch { return html(pageMessage('Erreur', 'Formulaire illisible.'), 400); }
          const action = String(f.get('action') || '');
          const r = await trancherDemande(env.DB, env, String(f.get('t') || ''), action);
          if (r.erreur) return html(pageMessage('Rien n\'a été changé', r.erreur), 409);
          const d = r.demande;
          ctx.waitUntil(notifierAppareil(env.DB, d.appareil,
            r.statut === 'APPROVED' ? 'pseudo_accepte' : 'pseudo_refuse', env));
          return html(r.statut === 'APPROVED'
            ? pageMessage('Changement confirmé', `${d.pseudo_actuel} s'appelle désormais « ${d.demande_nom} ».`
                + (r.provisoire ? ` L'ancien porteur est devenu ${r.provisoire} et devra choisir un pseudo.` : ''))
            : pageMessage('Demande refusée', `${d.pseudo_actuel} garde son pseudo. La réservation de « ${d.demande_nom} » est levée.`));
        }
      }
      return json({ error: 'not found' }, 404);
    }

    // ------------------------------------------------------------- identite
    // Reserver un nom. Si personne ne l'a pris, il est a nous et on recoit un
    // code ; s'il est deja a nous, on le recupere ; sinon il faut le code.
    if (url.pathname === '/claim' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const propre = cleanName(name);
      const key = propre.trim().toLowerCase();
      if (!key || propre === 'Anonyme') return json({ error: 'nom invalide' }, 400);
      // Le filtre passe avant tout : un nom interdit ne se reserve pas, et un
      // nom interdit DEJA reserve ne se reconfirme pas non plus — c'est par
      // ici que le jeu valide le nom avant chaque course en direct.
      if (filtrePseudosActif(canal)) {
        await ensureChampTables(env.DB);
        const pays = await paysPourPseudo(env.DB, key, request.cf && request.cf.country);
        if (!pseudoRecevable(propre, pays).ok) {
          return json({ error: 'pseudo interdit', code: PSEUDO_INTERDIT }, 400);
        }
      }
      await ensurePlayerTables(env.DB);

      const existe = await env.DB.prepare(
        `SELECT name, code FROM players WHERE name_key = ?`).bind(key).first();

      // Ce n'est pas un nom, c'est un code de recuperation.
      //
      // Le geste est naturel : on a perdu son nom, on a son code sous la main,
      // et le seul champ visible est celui du nom. Le jeu le reservait alors
      // comme un pseudo, rendait un second code, et le joueur repartait avec
      // une identite qu'il n'avait pas demandee — pendant que la sienne
      // restait fermee. On l'arrete ici, et on renvoie le nom qui va avec pour
      // que l'ecran puisse proposer la liaison au lieu d'un refus sec.
      // Le nom du jeu dans le tchat (tchat-marques.js) : personne ne le prend.
      if (!existe && imiteOfficiel(propre)) return json({ ok: false, pris: true });
      // Un pseudo reserve par une demande de changement en cours, ou la forme
      // des pseudos provisoires (pseudo-demandes.js) : personne ne le prend.
      if (!existe && (propre.toLowerCase().startsWith(PREFIXE_PROVISOIRE.toLowerCase())
                      || await nomReserveParDemande(env.DB, propre))) {
        return json({ ok: false, pris: true });
      }

      if (!existe) {
        const proprietaire = await estUnCode(env.DB, propre);
        if (proprietaire) {
          return json({ ok: false, est_un_code: true, nom: proprietaire });
        }
      }

      const dejaReserve = async (p) => {
        const lie = await env.DB.prepare(
          `SELECT 1 AS ok FROM player_devices WHERE name_key = ? AND device_id = ?`
        ).bind(key, device_id).first();
        if (lie) return json({ ok: true, name: p.name, code: p.code, deja: true });
        return json({ ok: false, pris: true });     // il faudra fournir le code
      };
      if (existe) return dejaReserve(existe);

      const code = makeCode();
      const t = Date.now();
      // Seul l'appareil qui reserve est relie, les autres passent par le code :
      // avoir couru sous un nom libre ne prouve pas qu'il est a soi. Un seul
      // lot : de deux reservations simultanees, la perdante ne relie rien.
      const [cree] = await env.DB.batch([
        env.DB.prepare(
          `INSERT OR IGNORE INTO players (name_key, name, code, created_at) VALUES (?, ?, ?, ?)`
        ).bind(key, propre, code, t),
        env.DB.prepare(
          `INSERT OR IGNORE INTO player_devices (name_key, device_id, added_at)
           SELECT name_key, ?, ? FROM players WHERE name_key = ? AND code = ?`
        ).bind(device_id, t, key, code),
      ]);
      if (cree?.meta?.changes === 0) {
        return dejaReserve(await env.DB.prepare(
          `SELECT name, code FROM players WHERE name_key = ?`).bind(key).first());
      }
      return json({ ok: true, name: propre, code });
    }

    // ------------------------------------------- relier sans retaper le code
    //
    // Un appareil deja relie tire un jeton ; le telephone le presente. Entre
    // les deux, un QR code — parce que viser vaut mieux qu'epeler.
    if (url.pathname === '/transfert/nouveau' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const key = cleanName(name).trim().toLowerCase();
      if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
      await ensurePlayerTables(env.DB);
      const r = await ouvrirTransfert(env.DB, key, device_id);
      if (r.erreur) return json({ error: 'cet appareil n est pas relie a ce nom' }, 403);
      return json({ ok: true, ...r });
    }

    if (url.pathname === '/transfert/utiliser' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, jeton } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensurePlayerTables(env.DB);
      const r = await utiliserTransfert(env.DB, jeton, device_id);
      // Un lien mort n'est pas une erreur de serveur : le jeu a une phrase
      // pour chacun de ces trois cas, et il lui faut donc les trois.
      if (r.erreur) return json({ ok: false, [r.erreur.replace(/-/g, '_')]: true });
      return json(r);
    }

    // ------------------------------------------------ recuperer un code perdu
    //
    // Voir worker/src/identite.js pour ce qui prouve quoi : ici on ne fait que
    // deposer la demande, la relire, et — pour l'administrateur — la trancher.
    if (url.pathname === '/recuperation' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, indice } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const propre = cleanName(name);
      const key = propre.trim().toLowerCase();
      if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
      await ensurePlayerTables(env.DB);
      const r = await demanderRecuperation(env.DB, {
        nameKey: key, nom: propre, deviceId: device_id, indice,
      });
      if (r.erreur === 'inconnu') return json({ ok: false, inconnu: true });

      /* Une demande NEUVE previent la boite du jeu.
       *
       * Ni un appareil encore relie (`direct` : il n'y avait rien a arbitrer),
       * ni un second appui sur le bouton (`deja` : meme demande, meme mot de
       * passage) — ces deux-la n'ont rien a annoncer, et un joueur qui rouvre
       * le jeu ferait sonner la boite jusqu'a ce qu'un filtre s'en charge.
       *
       * Le canal de test n'ecrit pas non plus : ce qu'on y depose est un essai,
       * pas quelqu'un qui attend son nom.
       *
       * `waitUntil` et pas `await` : le joueur n'attend pas apres un courriel,
       * et un refus de Resend n'a pas a devenir un echec de sa demande. */
      /* TOUTE demande neuve previent, y compris celle qui se regle seule.
       *
       * L'alerte ne partait que sur `attente`, c'est-a-dire quand il y avait
       * quelque chose a arbitrer. Mais les demandes se reglent presque
       * toujours toutes seules — sept sur sept depuis l'ouverture — si bien
       * que la boite n'a jamais sonne une fois, et qu'on a pu croire que
       * l'envoi etait casse alors qu'il n'avait simplement rien a dire.
       *
       * Or savoir qu'un joueur a perdu son compte compte AUSSI quand il le
       * retrouve tout seul : c'est la seule trace qu'on ait de ceux qui se
       * perdent, et ceux-la ne reviennent pas toujours. Le sujet du courriel
       * dit lequel des deux cas on tient.
       *
       * Un second appui sur le bouton (`deja`) ne sonne toujours pas : meme
       * demande, meme mot de passage. */
      if (!canal.test && !r.deja) {
        ctx.waitUntil(alerterRecuperation(env, {
          id: r.id, nom: propre, insta: r.insta, phrase: r.phrase,
          compte: r.compte, indice, cree_le: Date.now(), etat: r.etat,
        }));
      }
      return json(r);
    }

    if (url.pathname === '/recuperation' && request.method === 'GET') {
      const deviceId = url.searchParams.get('device_id');
      const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      if (!key) return json({ etat: 'aucune' });
      await ensurePlayerTables(env.DB);
      return json(await etatRecuperation(env.DB, key, deviceId));
    }

    // La file et la decision passent par la cle d'administration, pas par celle
    // du tableau de bord : accepter une demande, c'est donner a quelqu'un les
    // clefs d'un nom. Lire des compteurs et ouvrir une identite ne sont pas la
    // meme responsabilite — meme raisonnement que pour estTableau.
    if (url.pathname === '/recuperations' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'introuvable' }, 404);
      await ensurePlayerTables(env.DB);
      await ensureRaceTable(env.DB);
      const toutes = url.searchParams.get('toutes') === '1';
      return json({
        compte: COMPTE_JEU,
        demandes: await listerRecuperations(env.DB, { toutes }),
      });
    }

    if (url.pathname === '/recuperation/trancher' && request.method === 'POST') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const r = await trancherRecuperation(env.DB, (body || {}).id, !!(body || {}).accepte);
      if (r.erreur) return json({ error: r.erreur }, 404);
      // Le joueur ne guette pas la file : on sonne l'appareil qui a fait la
      // demande. Sans abonnement push, il l'apprendra a la prochaine ouverture
      // du jeu (RecuperationRendue.tsx). Un refus ne sonne pas.
      if (r.etat === 'accepte') {
        ctx.waitUntil(notifierAppareil(env.DB, r.device_id, 'recuperation', env));
      }
      return json({ ok: true, id: r.id, etat: r.etat });
    }

    // Lier son compte Instagram a son nom de joueur.
    //
    // Ce n'est PAS une connexion : Instagram ne nous dit rien, le joueur
    // declare son pseudo. La seule chose que l'on verifie, c'est que celui qui
    // le declare a bien le droit d'ecrire sous ce nom — sinon n'importe qui
    // pourrait accrocher le compte de quelqu'un d'autre a son propre chrono.
    // (La liste des pays choisissables est servie par `/nations`, plus haut,
    // avec le classement : une seconde route du meme chemin ne serait jamais
    // atteinte.)

    // Le joueur demande a changer de nationalite. Sous son nom et son appareil,
    // comme tout ce qui s'ecrit a son nom ; la demande attend l'administration.
    if (url.pathname === '/profil/demande-pays' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, pays, message } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const key = cleanName(name).trim().toLowerCase();
      if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);
      await ensurePlayerTables(env.DB);
      const p = await env.DB.prepare(`SELECT name FROM players WHERE name_key = ?`).bind(key).first();
      if (!p) return json({ error: 'reserve d abord ton nom' }, 409);
      if (!(await peutUtiliser(env.DB, key, device_id))) {
        return json({ error: 'ce nom ne t appartient pas' }, 403);
      }
      const r = await demanderPays(env.DB, key, p.name, pays, message);
      return r.erreur ? json({ error: r.erreur }, r.code || 400) : json(r);
    }

    if (url.pathname === '/profil' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, insta, pays } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const key = cleanName(name).trim().toLowerCase();
      if (!key || key === 'anonyme') return json({ error: 'nom invalide' }, 400);

      // Ce que la requete vient poser. Le jeu n'envoie jamais les deux a la
      // fois : le pseudo Instagram et la nationalite se demandent sur deux
      // pas differents du meme panneau.
      //
      // Le test porte sur la PRESENCE du champ, pas sur sa valeur. Une
      // requete qui ne parle pas d'Instagram ne doit pas y toucher : celle qui
      // posait la nationalite n'en parlait pas, et effacait le pseudo du
      // joueur au passage — `nettoyerInsta(undefined)` vaut la chaine vide,
      // qui s'ecrivait par-dessus. On repondait « ok » a un joueur a qui l'on
      // venait de prendre son compte Instagram sans rien enregistrer d'autre.
      const veutInsta = body && Object.prototype.hasOwnProperty.call(body, 'insta');
      const veutPays = body && Object.prototype.hasOwnProperty.call(body, 'pays');
      if (!veutInsta && !veutPays) return json({ error: 'rien a poser' }, 400);

      const propre = veutInsta ? nettoyerInsta(insta) : null;
      if (veutInsta && propre === null) return json({ error: 'pseudo invalide' }, 400);

      await ensurePlayerTables(env.DB);
      if (!(await peutUtiliser(env.DB, key, device_id))) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/profil', nameKey: key, deviceId: device_id }));
        return json({ error: 'ce nom ne t appartient pas' }, 403);
      }
      const p = await env.DB.prepare(
        `SELECT name_key FROM players WHERE name_key = ?`).bind(key).first();
      if (!p) return json({ error: 'reserve d abord ton nom' }, 409);

      if (veutInsta) {
        await env.DB.prepare(`UPDATE players SET insta = ? WHERE name_key = ?`)
          .bind(propre || null, key).run();
      }

      // La nationalite se choisit UNE FOIS. Le refus porte un message qui
      // commence par « nationalite » : le jeu tranche dessus, parce que 409
      // sert deja a dire « reserve d abord ton nom » — deux refus tres
      // differents sous le meme code.
      let paysPose = null;
      if (veutPays) {
        await ensureChampTables(env.DB);
        const deja = await env.DB.prepare(
          `SELECT pays, source FROM player_pays WHERE name_key = ?`).bind(key).first();
        if (deja && deja.source === 'choix') {
          return json({ error: 'nationalite deja choisie', pays: deja.pays }, 409);
        }
        const r = await choisirPays(env.DB, key, pays);
        if (r.erreur) return json({ error: r.erreur, pays: r.pays }, r.code || 400);
        paysPose = r.pays;
      }

      return json({
        ok: true,
        insta: veutInsta ? (propre || null) : undefined,
        pays: paysPose,
      });
    }

    if (url.pathname === '/profil' && request.method === 'GET') {
      const key = String(url.searchParams.get('name') || '').trim().toLowerCase();
      if (!key) return json({ insta: null, pays: null, source: null });
      await ensurePlayerTables(env.DB);
      await ensureChampTables(env.DB);
      const [p, g, dem] = await Promise.all([
        env.DB.prepare(`SELECT insta FROM players WHERE name_key = ?`).bind(key).first(),
        env.DB.prepare(`SELECT pays, source FROM player_pays WHERE name_key = ?`)
          .bind(key).first(),
        demandeDe(env.DB, key),
      ]);
      // `source` compte autant que le pays : 'choix' veut dire que le joueur
      // l'a dit, 'vu' que Cloudflare a devine d'ou venait la requete. Les
      // confondre reviendrait a cocher une nationalite que personne n'a
      // declaree — et a ne plus jamais reposer la question.
      return json({
        insta: (p && p.insta) || null,
        pays: (g && g.pays) || null,
        source: (g && g.source) || null,
        // Le nom est-il reserve ? L'ecran d'administration en a besoin pour
        // dire « joueur inconnu » AVANT d'ecrire, pas apres.
        inscrit: !!p,
        // La derniere demande de changement, et ce qu'on en a fait.
        demande: dem ? { pays: dem.pays, statut: dem.statut } : null,
      });
    }

    // Relier cet appareil a un nom deja reserve, en prouvant qu'il est a nous.
    if (url.pathname === '/link' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, code } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const key = cleanName(name).trim().toLowerCase();
      const donne = String(code || '').trim().toUpperCase();
      if (!key || !donne) return json({ error: 'parametres invalides' }, 400);
      await ensurePlayerTables(env.DB);
      const p = await env.DB.prepare(
        `SELECT name, code FROM players WHERE name_key = ?`).bind(key).first();
      if (!p) return json({ ok: false, inconnu: true });
      if (p.code !== donne) return json({ ok: false, mauvais_code: true });
      await env.DB.prepare(
        `INSERT OR IGNORE INTO player_devices (name_key, device_id, added_at) VALUES (?, ?, ?)`
      ).bind(key, device_id, Date.now()).run();
      return json({ ok: true, name: p.name });
    }

    // ------------------------------------------------ le profil du joueur
    // La progression gardee sous le nom, pour la rendre a un appareil neuf
    // (profil.js). Lecture et ecriture en POST : l'identifiant d'appareil
    // n'a rien a faire dans une adresse. Seul un appareil relie au nom y a
    // acces — un nom libre n'a pas de profil.
    if ((url.pathname === '/profil/lire' || url.pathname === '/profil/ecrire')
        && request.method === 'POST') {
      const brut = await request.text();
      if (brut.length > PROFIL_MAX_OCTETS + 1024) return json({ error: 'profil trop lourd' }, 413);
      let body;
      try { body = JSON.parse(brut); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const key = cleanName(name).trim().toLowerCase();
      if (!key || key === 'anonyme') return json({ error: 'nom requis' }, 400);
      await ensurePlayerTables(env.DB);
      if (!(await appareilRelie(env.DB, key, device_id))) return json({ ok: false, non_relie: true });
      if (url.pathname === '/profil/lire') return json({ ok: true, ...(await lireProfil(env.DB, key)) });
      const base = Number(body.rev);
      if (!Number.isInteger(base) || base < 0) return json({ error: 'rev invalide' }, 400);
      if (!donneesValides(body.donnees)) return json({ error: 'donnees invalides' }, 400);
      if (JSON.stringify(body.donnees).length > PROFIL_MAX_OCTETS) return json({ error: 'profil trop lourd' }, 413);
      const r = await ecrireProfil(env.DB, { nameKey: key, deviceId: device_id, base, donnees: body.donnees });
      return json(r.ok ? { ok: true, rev: r.rev } : { ok: false, ...r });
    }

    // ------------------------------------------------ historique personnel
    if (url.pathname === '/race' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, name, race_key, time_ms, mode, level_idx, contexte, stade } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      if (!ALLOWED_RACES.has(race_key)) return json({ error: 'race invalide' }, 400);
      const t = Math.round(Number(time_ms));
      if (!Number.isFinite(t) || t < MIN_TIME_MS || t > MAX_TIME_MS) {
        return json({ error: 'temps invalide' }, 400);
      }
      // Sous le plancher du 100/200/400 m (plancher.js) : ce n'est pas une
      // course jouee, et elle n'entrerait ni a l'historique ni aux records.
      if (sousLePlancher(race_key, t)) return json({ error: MESSAGE_PLANCHER }, 400);
      /* UNE COURSE NE SE JETTE PAS.

         Cette route rendait 403 et n'ecrivait rien quand le nom n'appartenait
         pas a l'appareil. La regle du nom etait bonne ; la sanction, non. Un
         joueur qui change de telephone garde son nom dans son navigateur et
         perd le droit de l'employer : chacune de ses courses partait alors a
         la poubelle, sans qu'il le sache et sans que personne le sache. Des
         jours de jeu ont disparu ainsi, record du monde compris.

         Ce qu'il fallait refuser, c'est l'ATTRIBUTION, pas la course. On
         l'enregistre donc sous cet appareil sans le nom conteste — le
         classement reste protege, `noterRecord` ne cree aucune ligne pour un
         anonyme — et le jour ou le joueur relie son appareil, `recalculerRecords`
         retrouve ces courses et les lui rend.

         Et on le DIT au jeu, qui n'avait aucun moyen de l'apprendre : c'est
         `nom_refuse` qui allume l'avertissement sur la puce du nom. */
      const cleaned = cleanName(name);
      const key = cleaned.trim().toLowerCase();
      let nomRefuse = false;
      let nom = cleaned, cle = key;
      if (!await peutUtiliser(env.DB, key, device_id)) {
        ctx.waitUntil(noterRefus(env.DB, { route: '/race', nameKey: key, deviceId: device_id }));
        nomRefuse = true;
        nom = 'Anonyme';
        cle = 'anonyme';
      }
      const lvl = Math.max(0, Math.min(5, Math.round(Number(level_idx)) || 0));
      const md = mode === 'oneshot' ? 'oneshot' : 'campaign';
      const at = Date.now();
      await ensureRaceTable(env.DB);
      // AVANT l'insertion : a sa creation, le compte reprend `races`, et la
      // course en cours n'y doit pas encore etre (voir ensureComptage).
      let comptable = true;
      try { await ensureComptage(env.DB); } catch (e) { comptable = false; }
      await env.DB.prepare(
        `INSERT INTO races (device_id, name_key, name, race_key, time_ms, mode, level_idx, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(device_id, cle, nom, race_key, t, md, lvl, at).run();
      // Le compte qui ne se purge pas, et le vrai mode. Il ne peut pas faire
      // tomber la course : elle est deja ecrite.
      if (comptable) {
        try {
          await compterCourse(env.DB, {
            deviceId: device_id, nameKey: cle, raceKey: race_key, mode: md, contexte, at,
          });
        } catch (e) { /* une course manquera au compte, pas a l'historique */ }
      }
      // Le duel des epreuves (duel-epreuves.js) : une course en salle = une voix.
      let voix = null;
      try {
        voix = await noterVoix(env.DB, { test: canal.test, deviceId: device_id, nameKey: cle, epreuve: race_key, at });
      } catch (e) { /* une voix manquera, pas la course */ }
      // On borne ce qu'un appareil peut accumuler, sinon la table enfle sans
      // limite pour un historique que personne ne fera defiler jusqu'au bout.
      await env.DB.prepare(
        `DELETE FROM races WHERE device_id = ? AND id NOT IN (
           SELECT id FROM races WHERE device_id = ? ORDER BY created_at DESC LIMIT ?)`
      ).bind(device_id, device_id, HIST_PER_DEVICE).run();

      // ...et le record suit, ICI plutot qu'au bon vouloir du jeu.
      //
      // C'est la fuite qui a fait deriver les deux tables : `/submit` n'ecrit
      // le record que quand le jeu decide de l'envoyer, et la carriere ne
      // l'envoie qu'au bout de six etapes. Une course enregistree qui bat le
      // record et ne le met pas a jour, c'est un classement faux et un
      // Objectif du jour calibre sur un chrono que le joueur a deja battu.
      //
      // La sonnerie ne peut pas defaire la course : elle est deja ecrite.
      let record = null;
      try {
        const r = await noterRecord(env.DB, {
          deviceId: device_id, epreuve: race_key, nom, valeur: t,
        });
        if (r.record) record = { ancien_ms: r.ancien, ms: r.valeur, cle: r.cle };
      } catch (e) { /* le record se rattrapera au recalcul */ }

      // Un record qui entre ici n'entrait pas dans la file des reseaux.
      //
      // Le signalement ne vivait que dans `/submit`, et `/submit` ne part
      // qu'au bout d'une carriere : depuis que le record est ecrit ICI (6
      // septembre), un podium couru hors carriere entrait au classement sans
      // que la file le sache. Mesure le 15 octobre 2026 : un 3e au 200 m
      // (13/10), deux 2es au 110 m haies et au 400 m haies (7/10), un 2e au
      // 100 m (4/10) — au classement public, absents de la file.
      //
      // Meme regard que `/submit`, sur le classement relu apres l'ecriture.
      // Un nom refuse court sous « Anonyme » et n'a pas de ligne : rien a dire.
      if (record && !nomRefuse) {
        ctx.waitUntil(prevenirRecordsBattus(env, env.DB, {
          // La ligne ecrite, pas l'appareil : sous un second nom, ce n'est pas la meme.
          epreuve: race_key, deviceId: record.cle || device_id, ancien: record.ancien_ms, ms: record.ms,
        }));
        ctx.waitUntil((async () => {
          const entries = await getLeaderboard(env.DB, race_key);
          await regarderClassement(canal, race_key, nom, record.ms, entries);
        })().catch(() => { /* signaler n'est jamais bloquant */ }));
      }
      // LES RECORDS DU PAYS, DU CONTINENT, DU MONDE — ET DU STADE (records-monde.js).
      //
      // Les trois premiers ne se cherchent que sur un record personnel : on ne
      // bat pas le record de son pays sans battre d'abord le sien. Le record
      // du stade, lui, se tente a chaque course nommee : un joueur peut le
      // prendre sur un stade sans battre son meilleur chrono, couru ailleurs.
      // Rien ici ne peut faire tomber la course, deja ecrite.
      let titres = null, recordStade = null;
      if (!nomRefuse && !estAnonyme(nom)) {
        try {
          if (record) {
            const r = await titresDeLaCourse(env.DB, { epreuve: race_key, nameKey: cle, ms: t });
            if (r.titres.length) titres = r;
          }
        } catch (e) { /* les titres manqueront a l'ecran d'arrivee, pas la course */ }
        try {
          if (stadeValide(stade)) {
            const pays = await paysDuJoueur(env.DB, cle);
            const r = await noterRecordStade(env.DB, {
              stade, epreuve: race_key, nameKey: cle, nom, pays, ms: t,
            });
            if (r.record) recordStade = { stade, ancien: r.ancien };
          }
        } catch (e) { /* idem */ }
      }

      // `cle` porte l'identifiant de l'appareil : il ne sort pas d'ici.
      return json({ ok: true, record: record && { ancien_ms: record.ancien_ms, ms: record.ms }, nom_refuse: nomRefuse, voix,
        titres, record_stade: recordStade });
    }

    // Historique : celui du nom quand il est connu — c'est ce qui suit d'un
    // appareil a l'autre — sinon celui de cet appareil seul.
    if (url.pathname === '/races' && request.method === 'GET') {
      const deviceId = url.searchParams.get('device_id');
      const race = url.searchParams.get('race');
      const nameKey = (url.searchParams.get('name') || '').trim().toLowerCase();
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      if (!ALLOWED_RACES.has(race)) return json({ error: 'race invalide' }, 400);
      await ensureRaceTable(env.DB);
      const q = nameKey
        ? env.DB.prepare(
            `SELECT race_key, time_ms, mode, level_idx, created_at FROM races
              WHERE race_key = ? AND (name_key = ? OR device_id = ?)
              ORDER BY created_at DESC LIMIT 300`
          ).bind(race, nameKey, deviceId)
        : env.DB.prepare(
            `SELECT race_key, time_ms, mode, level_idx, created_at FROM races
              WHERE race_key = ? AND device_id = ?
              ORDER BY created_at DESC LIMIT 300`
          ).bind(race, deviceId);
      const { results } = await q.all();
      return json({ courses: results || [] });
    }

    // -------------------------------------------------- visites et tableau
    if (url.pathname === '/visit' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensureVisitTable(env.DB);
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      await env.DB.prepare(
        `INSERT INTO visits (day, device_id, hits, last_at) VALUES (?, ?, 1, ?)
         ON CONFLICT(day, device_id) DO UPDATE SET hits = hits + 1, last_at = excluded.last_at`
      ).bind(day, device_id, now).run();
      // D'ou arrive ce passage : un total par heure et par source, sans
      // l'appareil (voir comptage.js). Ne fait jamais tomber la visite.
      try {
        await ensureRaceTable(env.DB);
        await ensureComptage(env.DB);
        await compterArrivee(env.DB, sourceDeLaVisite(body), now);
      } catch (e) { /* la visite est comptee, sa source manquera */ }
      return json({ ok: true });
    }

    // Une reprise : le joueur a rappuye sur RECOMMENCER. Meme geste que /visit,
    // meme table de forme identique.
    if (url.pathname === '/reprise' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensureRepriseTable(env.DB);
      const now = Date.now();
      const day = new Date(now).toISOString().slice(0, 10);
      await env.DB.prepare(
        `INSERT INTO reprises (day, device_id, hits, last_at) VALUES (?, ?, 1, ?)
         ON CONFLICT(day, device_id) DO UPDATE SET hits = hits + 1, last_at = excluded.last_at`
      ).bind(day, device_id, now).run();
      return json({ ok: true });
    }

    // Une etape du tunnel des premiers pas, la premiere fois qu'un appareil la
    // franchit. Meme geste que /visit : rien de nominatif, et une etape deja
    // notee est ignoree en silence. Voir tunnel.js. Le jeu peut y joindre, hors
    // du chemin, `navigateur` (une classe de la liste blanche) et `chargement_ms`
    // (entier de 0 a 120000) : valeur absente ou invalide, elle est ignoree et
    // l'etape est notee quand meme.
    // Une video recompensee ou un achat (revenus.js) : de quoi savoir enfin ce
    // que le jeu rapporte. Rien de nominatif, aucun montant venu du client.
    if (url.pathname === '/revenu' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      if (!isValidDeviceId(body?.device_id)) return json({ error: 'device_id invalide' }, 400);
      const r = await noterRevenu(env.DB, body.device_id, body);
      return r.erreur ? json({ error: r.erreur }, 400) : json(r);
    }

    if (url.pathname === '/etape' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, etape } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      if (!etapeConnue(etape)) return json({ error: 'etape inconnue' }, 400);
      // Invraisemblable : ignoree, mais en 200 — le jeu renverrait sinon la
      // meme marche a chaque fois.
      if (!(await etapeHalloweenPlausible(env.DB, device_id, etape))) return json({ ok: true, ignoree: true });
      await noterEtape(env.DB, device_id, etape);
      // La fiche est un plus : si elle echoue, l'etape, elle, est notee.
      await noterAppareil(env.DB, device_id, body).catch(() => {});
      return json({ ok: true });
    }

    // Tout ce que le tableau de bord affiche, en un seul aller-retour.
    //
    // Le contrat est double. Les trois blocs d'origine — `visites`, `scores`,
    // `defis` — gardent EXACTEMENT leur forme : un tableau plus ancien continue
    // de fonctionner. Tout le reste est ajoute a cote, et chaque ajout passe
    // par `bloc()` : sur une base ou une table manque encore (la production n'a
    // pas toutes celles du canal de test), on rend un repli plutot que de
    // faire tomber la reponse entiere.
    // --------------------------------------------------- ce qui va aux reseaux
    //
    // La file des moments que le jeu a signales, et les deux gestes qui la
    // vident : ecarter, ou marquer publie. Ce worker ne publie rien lui-meme —
    // c'est delibere et c'est explique en tete de reseaux.js. Il tient le
    // registre de ce qui est sorti, ce qui evite qu'un record ressorte le mois
    // suivant depuis une file qu'on relit.
    //
    // Sous `estAdmin` et pas `estTableau` : lire la frequentation n'engage
    // rien, decider ce qui parle au nom du jeu engage la marque entiere. Les
    // deux cles existent justement pour ne pas confondre les deux.
    // ---------------------------------------------- le depot des images
    //
    // PUBLIQUE, et il faut l'ecrire en clair parce que c'est la seule route de
    // ce Worker qui rende quelque chose sans cle. Ce n'est pas un oubli :
    // l'API d'Instagram ne recoit pas de fichier, elle recoit une adresse, et
    // ce sont les serveurs de Meta qui viennent lire. Une image derriere une
    // cle serait une image que Meta ne peut pas prendre.
    //
    // Ce qui tient lieu de serrure : un identifiant de 32 caracteres tire au
    // hasard, une duree de vie d'une heure, et rien dans l'image qui ne soit
    // deja destine a etre publie. On ne depose ici que ce qui part sur un
    // compte public dans la minute.
    if (url.pathname.startsWith('/img/')) {
      const id = url.pathname.slice('/img/'.length).replace(/\.jpg$/i, '');
      if (!/^[0-9a-f]{32}$/.test(id)) return new Response('introuvable', { status: 404 });
      const b64 = await lireImage(env.DB, id);
      if (!b64) return new Response('introuvable', { status: 404 });
      const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
      return new Response(bin, {
        headers: {
          'Content-Type': 'image/jpeg',
          // Meta relit parfois l'adresse : on laisse un cache court, mais rien
          // qui survive a la disparition du depot.
          'Cache-Control': 'public, max-age=600',
        },
      });
    }

    if (url.pathname.startsWith('/reseaux/')) {
      if (!estAdmin(request, env)) return json({ error: 'introuvable' }, 404);
      const quoi = url.pathname.slice('/reseaux/'.length);

      // Les noms ne sortent en clair que si on les demande, et la demande est
      // dans l'URL — visible, donc, dans le journal comme dans la barre
      // d'adresse. Un masquage qu'on leve par accident n'en est pas un.
      if (quoi === 'file' && request.method === 'GET') {
        const etat = url.searchParams.get('etat') || 'propose';
        if (!['propose', 'ecarte', 'publie'].includes(etat)) {
          return json({ error: 'etat inconnu' }, 400);
        }
        return json({
          moments: await fileDAttente(env.DB, {
            etat,
            limite: url.searchParams.get('limite'),
            avecNoms: url.searchParams.get('noms') === '1',
          }),
          // Le bareme voyage avec la file : l'ecran de validation affiche le
          // pilier et le titre de chaque moment sans avoir a recopier la table
          // des poids, qui vivrait alors a deux endroits.
          bareme: MOMENTS,
        });
      }

      // Est-ce que l'envoi direct est possible sur ce Worker ? L'atelier le
      // demande au chargement pour savoir s'il propose un bouton ou le simple
      // telechargement. Repondre « non » n'est pas une panne, c'est l'etat par
      // defaut tant que les deux secrets ne sont pas poses.
      //
      // `formats` dit en plus CE QU'IL sait envoyer. Le calendrier se deploie
      // a part du Worker : sans cette liste, il proposerait un reel a un Worker
      // qui ne sait encore publier que des images, et l'echec viendrait apres
      // la confirmation — le pire moment.
      if (quoi === 'envoi' && request.method === 'GET') {
        // `programmer` : ce Worker sait aussi envoyer a une heure choisie.
        // L'atelier le lit avant d'afficher le champ « Quand ».
        return json({ pret: envoiPret(env), formats: FORMATS, programmer: true });
      }

      // Les deux secrets, decrits sans etre montres : leur forme (longueur,
      // famille, blancs parasites) et l'avis de Meta. C'est la seule facon de
      // savoir ce qui est REELLEMENT pose, un secret ne se relisant pas.
      // Ce que le compte Instagram montre vraiment : l'onglet « Publies » de
      // l'atelier le lit ici, plutot que de se fier aux seuls moments marques.
      if (quoi === 'instagram' && request.method === 'GET') {
        const r = await publicationsDuCompte(env, url.searchParams.get('limite'));
        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, r.etape === 'configuration' ? 409 : 502);
        return json({ publications: r.publications });
      }

      if (quoi === 'diagnostic' && request.method === 'GET') {
        return json(await diagnostiquer(env));
      }

      // Envoyer une publication sur Instagram.
      //
      // L'atelier envoie l'image et le texte ; le jeton reste ici. C'est le
      // point de tout ce dispositif : un jeton Instagram pose dans une page
      // ouverte sur un poste de travail est un jeton qui finira par fuir, et
      // celui-la publie au nom du jeu.
      if (quoi === 'envoyer' && request.method === 'POST') {
        if (!envoiPret(env)) {
          return json({ error: 'envoi non configure',
                        detail: 'poser IG_JETON et IG_COMPTE avec wrangler secret put' }, 409);
        }
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        // `format` : 'fil' (par defaut, ce que l'atelier a toujours envoye) ou
        // 'story'. Une story n'emporte pas la legende : l'API ne la prend pas.
        const { id, image, legende, format } = body || {};
        if (!image) return json({ error: 'image manquante' }, 400);

        let depot;
        try {
          depot = await deposerImage(env.DB, String(image));
        } catch (e) {
          return json({ error: String(e && e.message || e) }, 400);
        }

        // L'adresse que Meta ira lire. On la construit sur l'origine de la
        // requete plutot qu'en dur : le Worker repond sur son domaine
        // workers.dev comme derriere un domaine a nous, et une adresse ecrite
        // en dur serait fausse un jour sur deux.
        const adresseImage = `${url.origin}/img/${depot}.jpg`;
        const r = await publierInstagram(env, { adresseImage, legende, format: format || 'fil' });

        // Le depot a fait son office, dans un sens comme dans l'autre : ce qui
        // doit durer est la publication chez Instagram, pas la copie.
        ctx.waitUntil(oublierImage(env.DB, depot));

        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, 502);

        // Le registre, comme pour une publication deposee a la main.
        if (id != null) await marquerPublie(env.DB, id, ['instagram']);
        return json({ ok: true, publication: r.publication, lien: r.lien });
      }

      // Envoyer une VIDEO — reel, ou story filmee. Trois routes pour trois
      // temps, enchaines par la page ; le pourquoi est en tete de la partie
      // video de instagram-envoi.js. Une erreur de notre cote rend 400, une
      // erreur de Meta 502 : les deux ne se reparent pas au meme endroit.
      const statutDe = r => (r.etape === 'verification' ? 400 : 502);

      if (quoi === 'video/ouvrir' && request.method === 'POST') {
        if (!envoiPret(env)) {
          return json({ error: 'envoi non configure',
                        detail: 'poser IG_JETON et IG_COMPTE avec wrangler secret put' }, 409);
        }
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const { format, legende, partagerAuFil, couverture } = body || {};

        // La couverture d'un reel passe par le meme depot que les images :
        // Meta la lit a une adresse. Elle n'est PAS effacee ici — Meta vient
        // la chercher pendant le transcodage, bien apres cette reponse. Le
        // menage d'une heure s'en charge.
        let adresseCouverture = null;
        if (couverture && format === 'reel') {
          try {
            adresseCouverture = `${url.origin}/img/${await deposerImage(env.DB, String(couverture))}.jpg`;
          } catch (e) {
            return json({ error: 'couverture : ' + String(e && e.message || e) }, 400);
          }
        }
        const r = await ouvrirVideo(env, {
          format, legende, partagerAuFil: partagerAuFil !== false, couverture: adresseCouverture,
        });
        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, statutDe(r));
        return json({ ok: true, creation: r.creation, uri: r.uri });
      }

      // Le corps de cette requete EST la video, en octets bruts : elle
      // traverse le Worker en flux jusqu'a Meta, sans s'arreter.
      if (quoi === 'video/charger' && request.method === 'POST') {
        const r = await chargerVideo(env, {
          creation: url.searchParams.get('creation') || '',
          uri: url.searchParams.get('uri') || '',
          corps: request.body,
          taille: Number(request.headers.get('Content-Length') || 0),
        });
        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, statutDe(r));
        return json({ ok: true });
      }

      if (quoi === 'conteneur' && request.method === 'GET') {
        const r = await etatConteneur(env, url.searchParams.get('creation'));
        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, statutDe(r));
        return json({ etat: r.etat, detail: r.detail });
      }

      if (quoi === 'publier' && request.method === 'POST') {
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const r = await publierConteneur(env, (body || {}).creation);
        if (!r.ok) return json({ error: r.erreur, etape: r.etape, http: r.http }, statutDe(r));
        return json({ ok: true, publication: r.publication, lien: r.lien });
      }

      // Programmer une publication validee : voir instagram-programme.js.
      // Image : `image` (JPEG base64). Video : `creation`, le conteneur que
      // l'atelier vient de charger par video/ouvrir puis video/charger.
      if (quoi === 'programmer' && request.method === 'POST') {
        if (!envoiPret(env)) {
          return json({ error: 'envoi non configure',
                        detail: 'poser IG_JETON et IG_COMPTE avec wrangler secret put' }, 409);
        }
        let body;
        try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
        const b = body || {};
        const r = await programmer(env.DB, {
          format: b.format, quand: b.quand, legende: b.legende, image: b.image,
          creation: b.creation, apercu: b.apercu, titre: b.titre, moment: b.id,
          origine: url.origin,
        });
        if (!r.ok) return json({ error: r.erreur }, 400);
        return json({ ok: true, id: r.id });
      }

      if (quoi === 'programmes' && request.method === 'GET') {
        return json({ programmes: await listerProgrammes(env.DB, { limite: url.searchParams.get('limite') }) });
      }

      if (quoi === 'programmes/annuler' && request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        return (await annulerProgramme(env.DB, (body || {}).id))
          ? json({ ok: true }) : json({ error: 'deja partie ou introuvable' }, 409);
      }

      if (quoi === 'programmes/relancer' && request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        const r = await relancerProgramme(env.DB, (body || {}).id, (body || {}).quand ?? null);
        return r.ok ? json({ ok: true }) : json({ error: r.erreur }, 409);
      }

      if (quoi === 'ecarter' && request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        const ok = await ecarter(env.DB, (body || {}).id);
        return ok ? json({ ok: true }) : json({ error: 'deja tranche' }, 409);
      }

      if (quoi === 'publie' && request.method === 'POST') {
        let body; try { body = await request.json(); } catch { body = {}; }
        const ok = await marquerPublie(env.DB, (body || {}).id, (body || {}).reseaux);
        return ok ? json({ ok: true }) : json({ error: 'deja tranche' }, 409);
      }

      return json({ error: 'not found' }, 404);
    }

    /* --------------------------------------------------- les refus de nom
       Combien de joueurs se cognent au mur, et depuis quand.

       Meme cle que le tableau de bord, et pour la meme raison : c'est un
       compteur de frequentation, pas un geste. Les pseudonymes restent
       masques sauf `?noms=1` — la demande est alors dans l'adresse, donc
       visible dans le journal comme dans la barre du navigateur, ce qui est
       la seule facon qu'un masquage tienne.

       `?jours=` borne la fenetre, sept par defaut. */
    if (url.pathname === '/refus' && request.method === 'GET') {
      if (!estTableau(request, env)) return json({ error: 'introuvable' }, 404);
      return json(await refusResume(env.DB, {
        jours: url.searchParams.get('jours'),
        avecNoms: url.searchParams.get('noms') === '1',
      }));
    }

    if (url.pathname === '/stats' && request.method === 'GET') {
      // Le tableau de bord se lit sous cle, et pas autrement.
      //
      // Il s'ouvrait par `?stats` sur la page publique, sans rien demander : le
      // premier parametre que l'on essaie sur un jeu, et le trafic du jeu
      // s'affichait. Masquer la page n'aurait rien valu — un `curl /stats`
      // rendait les memes chiffres. C'est donc la ROUTE qui ferme, et la porte
      // du navigateur n'est que la facon de presenter la cle.
      //
      // Une seule porte, et non deux etages : on a un temps garde les agregats
      // ouverts en ne fermant que le nominatif, mais deux gardes qui repondent
      // a la meme question sont un garde de trop — et le premier a se relacher
      // est toujours celui dont on avait oublie qu'il gardait quelque chose.
      //
      // 404 plutot que 403 : sans cle, cette route n'existe pas. Repondre
      // « interdit » confirmerait qu'il y a un tableau a trouver.
      if (!estTableau(request, env)) return json({ error: 'introuvable' }, 404);

      await ensureVisitTable(env.DB);
      await ensureChallengeTables(env.DB);
      await ensureScoreGhost(env.DB);
      await ensureRepriseTable(env.DB);

      // Tout passe par une base qui groupe ses requetes, et les blocs partent
      // ensemble : un seul aller-retour au lieu de soixante (voir lot.js).
      const DB = grouper(env.DB);
      const bloc = async (fn, repli) => { try { return await fn(); } catch (e) { console.warn('stats : bloc en echec', e?.message || e); return repli; } };

      const JOUR = 86400000;
      const now = Date.now();
      const depuis = n => now - n * JOUR;

      // --- visites (forme d'origine, intacte) ---------------------------
      const v = await DB.prepare(
        `SELECT COALESCE(SUM(hits),0) AS hits,
                COUNT(DISTINCT device_id) AS visiteurs
           FROM visits`
      ).first();
      const { results: parJour } = await DB.prepare(
        `SELECT day, COUNT(*) AS visiteurs, SUM(hits) AS hits
           FROM visits GROUP BY day ORDER BY day DESC LIMIT 30`
      ).all();
      // Mensuel : pas de plafond de 30 jours ici, et `visiteurs` est un vrai
      // distinct sur le mois (pas une somme de distincts quotidiens).
      const parMoisVisites = await bloc(async () => (await DB.prepare(
        `SELECT substr(day,1,7) AS mois,
                COUNT(DISTINCT device_id) AS visiteurs,
                COALESCE(SUM(hits),0) AS hits
           FROM visits GROUP BY mois ORDER BY mois DESC LIMIT 24`
      ).all()).results || [], []);
      const revient = await bloc(async () => (await DB.prepare(
        `SELECT COUNT(*) AS n FROM (
           SELECT device_id, COUNT(DISTINCT day) AS j FROM visits GROUP BY device_id
         ) WHERE j > 1`).first())?.n || 0, 0);

      // --- scores (forme d'origine, intacte) --------------------------
      const s = await DB.prepare(
        `SELECT COUNT(*) AS lignes,
                COUNT(DISTINCT device_id) AS appareils,
                COUNT(DISTINCT lower(trim(name))) AS joueurs
           FROM scores`
      ).first();

      // --- defis (forme d'origine + colonnes en plus) ----------------
      await bloc(() => ensureChallengeTarget(DB), null);
      await bloc(() => ensureChallengeLance(DB), null);
      // « DEFIS » VEUT TOUJOURS DIRE DEFIS ENVOYES. La camera en pose un a
      // chaque course filmee, pour le code du carton de fin ; les compter ici
      // ferait bondir la courbe d'un facteur dix sans que personne n'ait
      // defie personne, et toute comparaison avec l'avant serait perdue. Ceux
      // de la camera se comptent a part, sous `camera`.
      const c = await DB.prepare(
        `SELECT (SELECT COUNT(*) FROM challenges WHERE lance = 1) AS defis,
                (SELECT COUNT(*) FROM challenges WHERE lance = 0) AS camera,
                (SELECT COUNT(*) FROM challenge_attempts) AS tentatives`
      ).first();
      const defisPlusP = bloc(async () => {
        const rep = await DB.prepare(
          `SELECT
             SUM(CASE WHEN target_device IS NOT NULL THEN 1 ELSE 0 END) AS adresses,
             SUM(CASE WHEN target_device IS NULL THEN 1 ELSE 0 END) AS publics,
             (SELECT COUNT(DISTINCT id) FROM challenge_attempts) AS repondus
           FROM challenges WHERE lance = 1`).first();
        const { results: pj } = await DB.prepare(
          `SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS n
             FROM challenges WHERE lance = 1 GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: tpj } = await DB.prepare(
          `SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS n
             FROM challenge_attempts GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: pm } = await DB.prepare(
          `SELECT strftime('%Y-%m', created_at/1000, 'unixepoch') AS mois, COUNT(*) AS n
             FROM challenges WHERE lance = 1 GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        const { results: tpm } = await DB.prepare(
          `SELECT strftime('%Y-%m', created_at/1000, 'unixepoch') AS mois, COUNT(*) AS n
             FROM challenge_attempts GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        // Delai median entre la creation d'un defi et sa premiere reponse.
        const { results: delais } = await DB.prepare(
          `SELECT (a.premier - c.created_at) AS d FROM challenges c
             JOIN (SELECT id, MIN(created_at) AS premier FROM challenge_attempts GROUP BY id) a
               ON a.id = c.id
            ORDER BY d`).all();
        const med = delais.length ? delais[Math.floor(delais.length / 2)].d : null;
        return {
          adresses: rep?.adresses || 0, publics: rep?.publics || 0,
          repondus: rep?.repondus || 0,
          par_jour: pj || [], tentatives_par_jour: tpj || [],
          par_mois: pm || [], tentatives_par_mois: tpm || [],
          delai_reponse_median_ms: med,
        };
      }, { adresses: 0, publics: 0, repondus: 0, par_jour: [], tentatives_par_jour: [], par_mois: [], tentatives_par_mois: [], delai_reponse_median_ms: null });

      // --- parties jouees (table `races`) ----------------------------
      const partiesP = bloc(async () => {
        const tot = await DB.prepare(
          `SELECT COUNT(*) AS n,
                  COUNT(DISTINCT name_key) AS joueurs,
                  SUM(CASE WHEN mode='campaign' THEN 1 ELSE 0 END) AS campagne,
                  SUM(CASE WHEN mode='oneshot'  THEN 1 ELSE 0 END) AS oneshot
             FROM races`).first();
        const { results: pj } = await DB.prepare(
          `SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS n,
                  COUNT(DISTINCT name_key) AS joueurs,
                  SUM(CASE WHEN mode='campaign' THEN 1 ELSE 0 END) AS campagne,
                  SUM(CASE WHEN mode='oneshot'  THEN 1 ELSE 0 END) AS oneshot
             FROM races GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: pm } = await DB.prepare(
          `SELECT strftime('%Y-%m', created_at/1000, 'unixepoch') AS mois, COUNT(*) AS n,
                  COUNT(DISTINCT name_key) AS joueurs,
                  SUM(CASE WHEN mode='campaign' THEN 1 ELSE 0 END) AS campagne,
                  SUM(CASE WHEN mode='oneshot'  THEN 1 ELSE 0 END) AS oneshot
             FROM races GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        const { results: pe } = await DB.prepare(
          `SELECT race_key, COUNT(*) AS n FROM races GROUP BY race_key`).all();
        const { results: prog } = await DB.prepare(
          `SELECT level_idx, COUNT(*) AS n FROM races GROUP BY level_idx ORDER BY level_idx`).all();
        const actif = async ms => (await DB.prepare(
          `SELECT COUNT(DISTINCT name_key) AS n FROM races WHERE created_at >= ?`).bind(ms).first())?.n || 0;
        const { results: hj } = await DB.prepare(
          `SELECT CAST(strftime('%w', created_at/1000, 'unixepoch') AS INTEGER) AS jour,
                  CAST(strftime('%H', created_at/1000, 'unixepoch') AS INTEGER) AS heure,
                  COUNT(*) AS n
             FROM races GROUP BY jour, heure`).all();
        const { results: top } = await DB.prepare(
          `SELECT name, COUNT(*) AS n, MAX(created_at) AS dernier
             FROM races GROUP BY name_key ORDER BY n DESC LIMIT 20`).all();
        return {
          total: tot?.n || 0, joueurs: tot?.joueurs || 0,
          par_mode: { campaign: tot?.campagne || 0, oneshot: tot?.oneshot || 0 },
          par_jour: pj || [], par_mois: pm || [], par_epreuve: pe || [], progression: prog || [],
          actifs: { j1: await actif(depuis(1)), j7: await actif(depuis(7)), j30: await actif(depuis(30)) },
          heure_jour: hj || [], top_joueurs: top || [], borne: HIST_PER_DEVICE,
        };
      }, null);

      // --- reprises (table `reprises`) ------------------------------
      const reprisesP = bloc(async () => {
        const t = await DB.prepare(
          `SELECT COALESCE(SUM(hits),0) AS total,
                  COUNT(DISTINCT device_id) AS appareils FROM reprises`).first();
        const { results: pj } = await DB.prepare(
          `SELECT day, SUM(hits) AS n FROM reprises GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: pm } = await DB.prepare(
          `SELECT substr(day,1,7) AS mois, SUM(hits) AS n
             FROM reprises GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        return { total: t?.total || 0, appareils: t?.appareils || 0, par_jour: pj || [], par_mois: pm || [] };
      }, { total: 0, appareils: 0, par_jour: [], par_mois: [] });

      // --- retention par cohorte (table `visits`) -------------------
      //
      // D1/D7/D30 au sens ou un editeur les entend — et ce n'est PAS le sens
      // des « joueurs actifs sur 7 jours » calcules plus haut. La, on comptait
      // qui a joue recemment. Ici on suit un GROUPE : les appareils vus pour la
      // premiere fois le meme jour, et la part d'entre eux qui rouvre le jeu
      // exactement N jours plus tard. C'est le seul des deux qui se compare aux
      // reperes du marche, et le seul qu'on demande dans un dossier.
      //
      // Deux precautions, sans lesquelles le chiffre ment :
      //
      // 1. Une cohorte trop jeune ne compte pas. Un appareil arrive hier ne
      //    peut pas avoir de J+7 ; le laisser au denominateur ferait chuter le
      //    taux a mesure que le jeu gagne des joueurs — l'inverse de ce qu'on
      //    veut lire. D'ou `date(jour, +N day) < date('now')` : seuls les
      //    jalons entierement ecoules entrent dans le calcul.
      // 2. C'est un retour au JEU, pas une partie jouee. `visits` enregistre
      //    l'ouverture ; quelqu'un qui rouvre sans courir compte comme revenu.
      //    Le taux est donc un plafond, et le tableau le dit.
      //
      // Reporte seul depuis 317005b, qui n'avait jamais rejoint cette branche.
      // Le reste de ce commit — purge du limiteur, plancher des chronos,
      // nationalite — n'est PAS repris : la nationalite a ici sa propre
      // version, et le plancher change ce que le serveur accepte, ce qui
      // merite son propre passage plutot qu'un transport en contrebande.
      const retentionP = bloc(async () => {
        const jalon = async n => {
          // Le meme ecart sert deux fois dans la requete, d'ou les deux liens.
          const ecart = `+${n} day`;
          const r = await DB.prepare(
            `WITH premiere AS (
               SELECT device_id, MIN(day) AS jour FROM visits GROUP BY device_id
             )
             SELECT COUNT(*) AS base,
                    COALESCE(SUM(CASE WHEN EXISTS (
                      SELECT 1 FROM visits v
                       WHERE v.device_id = p.device_id
                         AND v.day = date(p.jour, ?)
                    ) THEN 1 ELSE 0 END), 0) AS revenus
               FROM premiere p
              WHERE date(p.jour, ?) < date('now')`
          ).bind(ecart, ecart).first();
          const base = r?.base || 0;
          // `taux` a null plutot qu'a zero quand la base est vide : zero se lit
          // « personne n'est revenu », null se lit « on ne sait pas encore ».
          return { base, revenus: r?.revenus || 0, taux: base ? (r.revenus / base) : null };
        };
        return { j1: await jalon(1), j7: await jalon(7), j30: await jalon(30) };
      }, null);

      // --- duels (tables `duel_results` / `duel_players`) ----------
      const duelsP = bloc(async () => {
        const r = await DB.prepare(
          `SELECT COUNT(*) AS joues,
                  SUM(CASE WHEN outcome='challenger' THEN 1 ELSE 0 END) AS lanceur_gagne,
                  SUM(CASE WHEN outcome='opponent'   THEN 1 ELSE 0 END) AS releveur_gagne,
                  SUM(CASE WHEN outcome='draw'       THEN 1 ELSE 0 END) AS nul
             FROM duel_results`).first();
        const { results: pj } = await DB.prepare(
          `SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS n
             FROM duel_results GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: pm } = await DB.prepare(
          `SELECT strftime('%Y-%m', created_at/1000, 'unixepoch') AS mois, COUNT(*) AS n
             FROM duel_results GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        // Une ligne par joueur ET par discipline : ce qui se compte en
        // JOUEURS se compte donc en cles distinctes. Un COUNT(*) comptait
        // trois fois celui qui court les trois distances, et le nombre
        // d'inscrits aurait triple sans que personne n'arrive.
        const p = await DB.prepare(
          `SELECT COALESCE(SUM(launched),0) AS lances,
                  COALESCE(SUM(received),0) AS releves,
                  COUNT(DISTINCT name_key) AS inscrits,
                  COUNT(DISTINCT CASE WHEN wins+losses+draws > 0
                                      THEN name_key END) AS classes
             FROM duel_players`).first();
        // La repartition des divisions, discipline par discipline : c'est le
        // seul decoupage qui veuille dire quelque chose maintenant qu'un meme
        // joueur peut etre elite sur 100 m et departemental sur 400 m.
        const { results: paliers } = await DB.prepare(
          `SELECT epreuve, palier, COUNT(*) AS n FROM duel_players
             WHERE wins+losses+draws > 0
             GROUP BY epreuve, palier ORDER BY epreuve, palier`).all();
        return {
          joues: r?.joues || 0,
          issues: { lanceur: r?.lanceur_gagne || 0, releveur: r?.releveur_gagne || 0, nul: r?.nul || 0 },
          par_jour: pj || [], par_mois: pm || [],
          lances: p?.lances || 0, releves: p?.releves || 0,
          inscrits: p?.inscrits || 0, joueurs_classes: p?.classes || 0,
          paliers: paliers || [],
        };
      }, null);

      // --- joueurs nommes (tables `players` / `player_devices`) ----
      const joueursP = bloc(async () => {
        const p = await DB.prepare(
          `SELECT COUNT(*) AS nommes,
                  SUM(CASE WHEN insta IS NOT NULL AND insta <> '' THEN 1 ELSE 0 END) AS avec_insta
             FROM players`).first();
        const { results: pj } = await DB.prepare(
          `SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS n
             FROM players GROUP BY day ORDER BY day DESC LIMIT 30`).all();
        const { results: pm } = await DB.prepare(
          `SELECT strftime('%Y-%m', created_at/1000, 'unixepoch') AS mois, COUNT(*) AS n
             FROM players GROUP BY mois ORDER BY mois DESC LIMIT 24`).all();
        const multi = await bloc(async () => (await DB.prepare(
          `SELECT COUNT(*) AS n FROM (
             SELECT name_key, COUNT(*) AS d FROM player_devices GROUP BY name_key
           ) WHERE d > 1`).first())?.n || 0, 0);
        return {
          nommes: p?.nommes || 0, avec_insta: p?.avec_insta || 0,
          par_jour: pj || [], par_mois: pm || [], multi_appareils: multi,
        };
      }, null);

      // --- geographie (table `player_pays`) -----------------------
      const geoP = bloc(async () => {
        const { results } = await DB.prepare(
          `SELECT pays, COUNT(*) AS n FROM player_pays
             GROUP BY pays ORDER BY n DESC LIMIT 12`).all();
        return results || [];
      }, null);

      // --- relais / championnats : compteurs, tolerants -----------
      const relaisP = bloc(async () => {
        const t = await DB.prepare(
          `SELECT (SELECT COUNT(*) FROM relay_teams) AS equipes,
                  (SELECT COUNT(*) FROM relay_scores) AS courses`).first();
        return { equipes: t?.equipes || 0, courses: t?.courses || 0 };
      }, null);
      const championnatsP = bloc(async () => {
        const t = await DB.prepare(
          `SELECT (SELECT COUNT(*) FROM champ_editions) AS editions,
                  (SELECT COUNT(*) FROM champ_titres)   AS titres`).first();
        return { editions: t?.editions || 0, titres: t?.titres || 0 };
      }, null);

      // --- le tunnel des premiers pas (table `tunnel`) --------------
      const tunnelP = bloc(() => lireTunnel(DB, 30, now), null);
      // --- les treize nuits d'Halloween, tentees et tenues (tunnel.js) ---
      const halloweenP = bloc(() => lireHalloween(DB), null);
      // --- l'argent : videos recompensees et achats (revenus.js) ---
      const revenusP = bloc(() => lireRevenus(DB, 30, now), null);
      // --- ce qui manquait : vrai mode, compte complet, retention sur le
      // jeu, sessions, provenance des visites (voir comptage.js) ---------
      const comptageP = bloc(() => lireComptage(DB, now), null);
      const sessionsP = bloc(() => lireSessions(DB, now), null);
      const arriveesP = bloc(() => lireArrivees(DB, now), null);
      // Combien de signalements attendent d'etre tranches.
      //
      // Un nombre, et rien d'autre. Cette route s'ouvre avec `TABLEAU_CLE`,
      // une cle qui vit dans un navigateur ouvert depuis la page publique du
      // jeu ; le contenu des signalements — ce qu'une personne a ecrit a une
      // autre — demande `ADMIN_CLE` et s'obtient sur /moderation/file.
      const signalementsP = bloc(async () => (
        { en_attente: await nombreEnAttente(env.DB) }), { en_attente: 0 });

      const [
        defisPlus, parties, reprises, retention, duels, joueurs, geo, relais,
        championnats, tunnel, halloween, revenus, comptage, sessions, arrivees, signalements,
      ] = await Promise.all([
        defisPlusP, partiesP, reprisesP, retentionP, duelsP, joueursP, geoP, relaisP,
        championnatsP, tunnelP, halloweenP, revenusP, comptageP, sessionsP, arriveesP, signalementsP,
      ]);

      return json({
        // --- contrat d'origine, inchange ---
        visites: {
          total: v?.hits || 0, visiteurs: v?.visiteurs || 0, par_jour: parJour || [],
          par_mois: parMoisVisites || [], reviennent: revient,
        },
        scores: s || {},
        defis: { ...(c || {}), ...defisPlus },
        // --- ajouts ---
        parties, reprises, retention, duels, joueurs, geo, relais, championnats, tunnel,
        comptage, sessions, arrivees, halloween, revenus,
        signalements,
        releve_a: now,
      });
    }

    // Le tableau de bord complet, reserve a l'administration.
    //
    // /stats reste public et sobre : c'est celui que le jeu affiche a
    // n'importe quel joueur qui tape ?stats dans l'URL. Celui-ci va bien plus
    // loin — parties jouees par epreuve, par mode, par niveau, relances,
    // fidelite des visiteurs, duels, relais, championnats — et n'a donc rien
    // a faire sans la cle d'administration, comme le reste de /test/admin/*.
    //
    // Une requete qui echoue (table pas encore migree sur une base neuve) ne
    // fait jamais tomber tout le tableau : elle rend juste sa case a zero.
    if (url.pathname === '/stats/admin' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      const db = env.DB;
      await Promise.all([
        ensureVisitTable(db), ensureChallengeTables(db), ensureScoreGhost(db),
        ensureRaceTable(db), ensurePlayerTables(db), ensureDuelTables(db),
        ensureRelayTables(db), ensureChampTables(db), ensureChallengeLance(db),
      ]);

      const q1 = async (sql, ...args) => {
        try { return await db.prepare(sql).bind(...args).first(); }
        catch { return null; }
      };
      const qN = async (sql, ...args) => {
        try { const { results } = await db.prepare(sql).bind(...args).all(); return results || []; }
        catch { return []; }
      };

      const [
        visitesTotal, visitesParJour, fidelite,
        partiesTotal, partiesParJour, partiesParEpreuve, partiesParMode, partiesParNiveau, rejoueurs,
        defisTotal, defisParJour, tentatives,
        duelsTotal, duelsIssues, duelsTop,
        relaisEquipes, relaisCourses,
        champEditions, champCourses,
        joueursTotal, joueursInsta,
        scoresTotal,
      ] = await Promise.all([
        q1(`SELECT COALESCE(SUM(hits),0) AS hits, COUNT(DISTINCT device_id) AS visiteurs FROM visits`),
        qN(`SELECT day, COUNT(*) AS visiteurs, SUM(hits) AS hits FROM visits GROUP BY day ORDER BY day DESC LIMIT 30`),
        qN(`SELECT tranche, COUNT(*) AS appareils FROM (
              SELECT CASE WHEN total = 1 THEN '1'
                          WHEN total BETWEEN 2 AND 3 THEN '2-3'
                          WHEN total BETWEEN 4 AND 10 THEN '4-10'
                          ELSE '10+' END AS tranche
                FROM (SELECT device_id, SUM(hits) AS total FROM visits GROUP BY device_id)
            ) GROUP BY tranche`),
        q1(`SELECT COUNT(*) AS n, COUNT(DISTINCT device_id) AS appareils, COUNT(DISTINCT name_key) AS joueurs FROM races`),
        qN(`SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS parties FROM races GROUP BY day ORDER BY day DESC LIMIT 30`),
        qN(`SELECT race_key, COUNT(*) AS parties FROM races GROUP BY race_key`),
        qN(`SELECT mode, COUNT(*) AS parties FROM races GROUP BY mode`),
        qN(`SELECT level_idx, COUNT(*) AS parties FROM races GROUP BY level_idx ORDER BY level_idx`),
        qN(`SELECT name, COUNT(*) AS parties FROM races GROUP BY name_key ORDER BY parties DESC LIMIT 10`),
        // Comme plus haut : « defis » compte ce qui a ete envoye, pas ce que
        // la camera a pose pour le carton de fin d'une video.
        q1(`SELECT COUNT(*) AS n FROM challenges WHERE lance = 1`),
        qN(`SELECT date(created_at/1000,'unixepoch') AS day, COUNT(*) AS crees FROM challenges WHERE lance = 1 GROUP BY day ORDER BY day DESC LIMIT 30`),
        q1(`SELECT COUNT(*) AS n FROM challenge_attempts`),
        q1(`SELECT COUNT(*) AS n FROM duel_results`),
        qN(`SELECT outcome, COUNT(*) AS n FROM duel_results GROUP BY outcome`),
        // Les lanceurs se comptent sur toutes leurs disciplines : c'est la
        // personne qu'on regarde ici, pas son classement au 200 m.
        qN(`SELECT name, SUM(launched) AS launched, SUM(wins) AS wins,
                   SUM(losses) AS losses, SUM(draws) AS draws
              FROM duel_players GROUP BY name_key
             ORDER BY launched DESC LIMIT 10`),
        q1(`SELECT COUNT(*) AS n FROM relay_teams`),
        q1(`SELECT COUNT(*) AS n FROM relay_scores`),
        q1(`SELECT COUNT(*) AS n FROM champ_editions`),
        q1(`SELECT COUNT(*) AS n FROM champ_resultats`),
        q1(`SELECT COUNT(*) AS n FROM players`),
        q1(`SELECT COUNT(*) AS n FROM players WHERE insta IS NOT NULL`),
        q1(`SELECT COUNT(*) AS lignes, COUNT(DISTINCT device_id) AS appareils, COUNT(DISTINCT lower(trim(name))) AS joueurs FROM scores`),
      ]);

      return json({
        genere_le: Date.now(),
        visites: {
          total: visitesTotal?.hits || 0,
          visiteurs: visitesTotal?.visiteurs || 0,
          par_jour: visitesParJour,
          fidelite,
        },
        parties: {
          total: partiesTotal?.n || 0,
          appareils: partiesTotal?.appareils || 0,
          joueurs: partiesTotal?.joueurs || 0,
          moyenne_par_appareil: partiesTotal?.appareils ? (partiesTotal.n / partiesTotal.appareils) : 0,
          par_jour: partiesParJour,
          par_epreuve: partiesParEpreuve,
          par_mode: partiesParMode,
          par_niveau: partiesParNiveau,
          top_rejoueurs: rejoueurs,
        },
        defis: {
          crees: defisTotal?.n || 0,
          tentatives: tentatives?.n || 0,
          taux_relance: defisTotal?.n ? (tentatives.n / defisTotal.n) : 0,
          par_jour: defisParJour,
        },
        duels: {
          total: duelsTotal?.n || 0,
          issues: duelsIssues,
          top_lanceurs: duelsTop,
        },
        relais: { equipes: relaisEquipes?.n || 0, courses: relaisCourses?.n || 0 },
        championnats: { editions: champEditions?.n || 0, courses: champCourses?.n || 0 },
        joueurs: { noms_reserves: joueursTotal?.n || 0, avec_insta: joueursInsta?.n || 0 },
        scores: scoresTotal || {},
      });
    }

    // ------------------------------------------------------------- defis
    // Creation : l'auteur envoie sa course (chronos + traces) et recupere un
    // code court a transmettre. L'adversaire jouera exactement les memes
    // epreuves, contre le fantome de cette course.
    if (url.pathname === '/challenge' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, target_score_id, revanche_de } = body || {};
      const c = courseDuDefi(body);
      if (c.erreur) return json({ error: c.erreur }, 400);
      if (!await peutUtiliser(env.DB, c.nom.trim().toLowerCase(), c.deviceId)) {
        return json({ error: 'nom reserve', pris: true }, 403);
      }
      const t = c.t;

      await ensureChallengeTables(env.DB);
      await ensureChallengeTarget(env.DB);
      await ensureChallengeLance(env.DB);

      // Defi adresse a quelqu'un : on le designe par la ligne de classement
      // qu'il occupe, jamais par son device_id — celui-ci ne sort pas d'ici.
      // On ne s'adresse pas non plus un defi a soi-meme.
      let target = null, targetName = '';
      const sid = Math.round(Number(target_score_id));
      if (Number.isFinite(sid) && sid > 0) {
        const row = await env.DB.prepare(
          `SELECT device_id, name FROM scores WHERE rowid = ?`
        ).bind(sid).first();
        if (row && appareilDe(row.device_id) !== device_id) { target = appareilDe(row.device_id); targetName = row.name; }
      }

      // La revanche : un defi qui repart chez celui qui vient de nous battre.
      // Voir `cibleDeLaRevanche`, que /challenge/lance appelle aussi — la
      // regle du perdant et du chrono a battre ne vit qu'a un seul endroit.
      if (!target) {
        const v = await cibleDeLaRevanche(env.DB, {
          duelRef: revanche_de, deviceId: device_id, nom: c.nom, tMs: t,
        });
        if (v) { target = v.device; targetName = v.nom; }
      }

      await ensureChallengeCibles(env.DB);
      const autres = await ciblesDuDefi(env.DB, body, device_id);
      if (!target && autres.length) { target = autres[0].device; targetName = autres[0].nom; }

      const id = await ecrireLeDefi(env.DB, c, { target, lance: 1 });
      const prevenus = await poserLesCibles(env.DB, id, target, targetName, autres);
      // On enregistre le lanceur des maintenant, pour tenir son compteur de
      // defis envoyes ; il n'entrera au classement qu'une fois un duel joue.
      const lanceurKey = c.nom.trim().toLowerCase();
      // Le compteur est tenu par discipline, comme le reste : « douze defis
      // lances » ne veut plus rien dire quand les trois distances ne sont plus
      // le meme classement.
      if (lanceurKey) await compterLance(env.DB, lanceurKey, c.nom, c.races);
      // La sonnette chez celui qui est vise. Sans elle, il ne l'apprendrait
      // qu'au prochain sondage — vingt secondes plus tard, et seulement s'il
      // se trouve sur un ecran calme.
      for (const d of new Set([target, ...autres.map(x => x.device)].filter(Boolean))) {
        ctx.waitUntil(sonnerEtPush(env, d, 'defi', canal.test));
      }
      return json({ id, target_name: targetName, target_names: prevenus });
    }

    /* ------------------------------------------------------- LE DEFI DE LA CAMERA

       Elle appelle cette route a l'arrivee de chaque course filmee, pour que
       le carton de fin de la video puisse porter un code. Le defi existe, il
       se court, son fantome est complet — mais il ne vise personne, ne fait
       sonner aucun telephone, et ne compte pas au tableau des defis lances.
       Voir `ensureChallengeLance`, qui dit aussi pourquoi ce n'est pas un
       « defi ouvert » : ce nom est pris, et il designe autre chose.

       UNE ROUTE A PART, ET C'EST LA RAISON PRINCIPALE DE CE DECOUPAGE. L'anti-
       abus compte par (route, IP) : 30 ecritures par minute. Poser ce defi-la
       depuis /challenge aurait fait puiser la camera dans le quota du bouton —
       une course filmee toutes les dix secondes derriere la meme adresse, et
       le joueur qui appuie enfin sur « DEFIER UN AMI » se serait vu refuser
       son defi par les images qu'il venait de tourner. Ici les deux compteurs
       sont distincts, et c'est la camera qui cede en premier : un carton sans
       code reste un carton, un bouton qui refuse est une panne. */
    if (url.pathname === '/challenge/camera' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const c = courseDuDefi(body);
      if (c.erreur) return json({ error: c.erreur }, 400);
      if (!await peutUtiliser(env.DB, c.nom.trim().toLowerCase(), c.deviceId)) {
        return json({ error: 'nom reserve', pris: true }, 403);
      }

      await ensureChallengeTables(env.DB);
      await ensureChallengeTarget(env.DB);
      await ensureChallengeLance(env.DB);

      // Ni cible ni revanche : ce n'est pas qu'on les refuse, c'est qu'on ne
      // les lit pas. Adresser un defi est une decision, et elle se prend a
      // l'ecran de fin — par /challenge/lance.
      const id = await ecrireLeDefi(env.DB, c, { target: null, lance: 0 });
      return json({ id });
    }

    /* --------------------------------------- LANCER LE DEFI QUE LA CAMERA A POSE

       La camera l'a pose a l'arrivee, pour que son code puisse figurer sur le
       carton de fin du film. Cette route est le second geste : celui du joueur
       qui decide d'envoyer. Elle fait exactement ce que /challenge faisait en
       plus de l'INSERT — la cible, le compteur, la sonnette — et rien d'autre.

       Pourquoi deux routes plutot qu'un INSERT tardif : parce que le code doit
       exister AVANT, sans quoi le carton ne peut pas le porter. C'est tout
       l'objet de la manoeuvre. */
    if (url.pathname === '/challenge/lance' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { id: brut, device_id, name, target_score_id, revanche_de } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const id = String(brut || '').toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(id)) return json({ error: 'code invalide' }, 400);

      await ensureChallengeTables(env.DB);
      await ensureChallengeTarget(env.DB);
      await ensureChallengeLance(env.DB);

      const d = await env.DB.prepare(
        `SELECT owner_device, owner_name, races, total_ms, lance, target_device
           FROM challenges WHERE id = ?`
      ).bind(id).first();
      if (!d) return json({ error: 'defi introuvable' }, 404);
      // SEUL SON AUTEUR LE LANCE. Le code circule — il est ecrit en clair sur
      // une video que n'importe qui peut recevoir — et sans cette ligne il
      // suffirait de le lire pour faire sonner le telephone d'un inconnu.
      if (d.owner_device !== device_id) return json({ error: 'defi d un autre' }, 403);

      const dejaLance = Number(d.lance) === 1;

      // La cible, designee par sa ligne de classement et jamais par son
      // appareil — celui-ci ne sort pas d'ici. Meme regle que /challenge : on
      // ne s'adresse pas un defi a soi-meme.
      let target = d.target_device || null, targetName = '';
      const sid = Math.round(Number(target_score_id));
      if (!dejaLance && Number.isFinite(sid) && sid > 0) {
        const row = await env.DB.prepare(
          `SELECT device_id, name FROM scores WHERE rowid = ?`
        ).bind(sid).first();
        if (row && appareilDe(row.device_id) !== device_id) { target = appareilDe(row.device_id); targetName = row.name; }
      } else if (target) {
        const row = await env.DB.prepare(
          `SELECT name FROM scores WHERE device_id = ? OR device_id LIKE ? || '~%' ORDER BY rowid DESC LIMIT 1`
        ).bind(target, target).first();
        targetName = row ? row.name : '';
      }

      // La revanche, exactement comme a la creation : le chrono a battre est
      // celui que ce defi porte, puisque c'est la course qu'on vient de courir.
      if (!target && !dejaLance) {
        const v = await cibleDeLaRevanche(env.DB, {
          duelRef: revanche_de, deviceId: device_id, nom: name,
          tMs: Number(d.total_ms) || 0,
        });
        if (v) { target = v.device; targetName = v.nom; }
      }

      // Deja lance : on rend ce qu'on sait sans recompter ni resonner. Un
      // second appui — un reseau qui hesite, un ecran qui se rejoue — ne doit
      // pas valoir deux defis au compteur ni deux sonneries chez l'autre.
      if (dejaLance) return json({ id, target_name: targetName, deja: true });

      /* LE NOM PEUT AVOIR CHANGE ENTRE LES DEUX GESTES. La camera ouvre le
         defi avec le nom enregistre ; l'ecran de fin laisse le corriger juste
         avant d'envoyer, et c'est meme la qu'on le saisit la premiere fois.

         On ne le reecrit pourtant QUE SI PERSONNE N'A ENCORE COURU contre ce
         fantome. Le code part avec la video, parfois avant l'appui : une
         rencontre peut donc exister deja, et elle porte l'ancien nom. Le
         changer ici ferait diverger le defi de la rencontre qu'il a produite,
         et personne ne saurait laquelle des deux dit vrai. */
      const joue = await env.DB.prepare(
        `SELECT 1 FROM challenge_attempts WHERE id = ? LIMIT 1`
      ).bind(id).first();
      const nomFinal = joue ? d.owner_name : (cleanName(name) || d.owner_name);

      await ensureChallengeCibles(env.DB);
      const autres = await ciblesDuDefi(env.DB, body, device_id);
      if (!target && autres.length) { target = autres[0].device; targetName = autres[0].nom; }

      await env.DB.prepare(
        `UPDATE challenges SET lance = 1, target_device = ?, owner_name = ? WHERE id = ?`
      ).bind(target, nomFinal, id).run();
      const prevenus = await poserLesCibles(env.DB, id, target, targetName, autres);

      const lanceurKey = String(nomFinal || '').trim().toLowerCase();
      let races = [];
      try { races = JSON.parse(d.races || '[]'); } catch { races = []; }
      if (lanceurKey) await compterLance(env.DB, lanceurKey, nomFinal, races);
      for (const d of new Set([target, ...autres.map(x => x.device)].filter(Boolean))) {
        ctx.waitUntil(sonnerEtPush(env, d, 'defi', canal.test));
      }
      return json({ id, target_name: targetName, target_names: prevenus });
    }

    if (url.pathname === '/challenge' && request.method === 'GET') {
      const id = (url.searchParams.get('id') || '').toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(id)) return json({ error: 'code invalide' }, 400);
      await ensureChallengeTables(env.DB);
      const row = await env.DB.prepare(
        `SELECT id, owner_name, races, level_idx, total_ms, splits, traces, created_at
           FROM challenges WHERE id = ?`
      ).bind(id).first();
      if (!row) return json({ found: false });
      return json({
        found: true,
        id: row.id,
        owner_name: row.owner_name,
        races: JSON.parse(row.races),
        level_idx: row.level_idx,
        total_ms: row.total_ms,
        splits: JSON.parse(row.splits || '[]'),
        traces: JSON.parse(row.traces || '[]'),
        created_at: row.created_at,
        attempts: await attemptsFor(env.DB, id),
      });
    }

    // Boite de reception : les defis qui me sont adresses et que je n'ai pas
    // encore releves. Sans les traces, qui pesent lourd et ne servent qu'au
    // moment ou l'on accepte.
    if (url.pathname === '/inbox' && request.method === 'GET') {
      const deviceId = url.searchParams.get('device_id');
      if (!isValidDeviceId(deviceId)) return json({ error: 'device_id invalide' }, 400);
      await ensureChallengeTables(env.DB);
      await ensureChallengeTarget(env.DB);
      await ensureChallengeCibles(env.DB);
      const { results } = await env.DB.prepare(
        `SELECT c.id, c.owner_name, c.races, c.level_idx, c.total_ms, c.splits, c.created_at
           FROM challenges c
          WHERE c.id IN (SELECT id FROM challenges WHERE target_device = ?
                         UNION SELECT id FROM challenge_cibles WHERE device_id = ?)
            AND NOT EXISTS (SELECT 1 FROM challenge_attempts a
                             WHERE a.id = c.id AND a.device_id = ?)
          ORDER BY c.created_at DESC LIMIT 20`
      ).bind(deviceId, deviceId, deviceId).all();
      return json({
        defis: (results || []).map(r => ({
          id: r.id, owner_name: r.owner_name, races: JSON.parse(r.races),
          level_idx: r.level_idx, total_ms: r.total_ms,
          splits: JSON.parse(r.splits || '[]'), created_at: r.created_at,
        })),
      });
    }

    /* --------------------------------------------------- le fantome a battre
       Le perdant d'un duel prend sa revanche, et il la court CONTRE CELUI QUI
       L'A BATTU — sa trace, son nom, son chrono. Sans cette route il repartait
       sur une piste vide : la regle « il faut battre son chrono pour que le
       defi reparte » etait tenue par le serveur, mais rien a l'ecran ne
       montrait ce qu'il fallait battre.

       Deux verrous, les memes qu'a la creation d'une revanche : il faut etre
       partie de cette rencontre, et en etre le PERDANT. Sans le second,
       l'identifiant d'un duel — qui circule des deux cotes — suffirait a se
       faire rendre la trace de quelqu'un d'autre.

       Une rencontre d'avant cette version n'a pas de trace du repondant :
       `traces` revient vide, et le jeu court alors comme avant, avec le seul
       chrono pour cible. C'est un fantome en moins, pas une erreur. */
    if (url.pathname === '/duel/fantome' && request.method === 'GET') {
      const id = (url.searchParams.get('id') || '').toUpperCase();
      const deviceId = url.searchParams.get('device_id') || '';
      let nom = (url.searchParams.get('name') || '').trim().toLowerCase();
      if (!/^[A-Z0-9]{4,10}$/.test(id)) return json({ error: 'code invalide' }, 400);
      if (!isValidDeviceId(deviceId) && !nom) return json({ found: false });
      if (nom && !(await peutUtiliser(env.DB, nom, deviceId))) nom = '';
      const p = await rencontrePerdue(env.DB, id, deviceId, nom);
      if (!p) return json({ found: false });
      let epreuves = [];
      try { epreuves = JSON.parse(p.races || '[]') || []; } catch { /* illisible */ }
      let traces = [], splits = [];
      try { traces = cleanTraces(JSON.parse(p.traces || '[]'), epreuves.length) || []; }
      catch { traces = []; }
      try { splits = (JSON.parse(p.splits || '[]') || []).map(v => Math.max(0, Math.round(Number(v)) || 0)); }
      catch { splits = []; }

      return json({
        found: true,
        id,
        name: p.nom,
        total_ms: p.ms,
        races: epreuves,
        level_idx: p.level_idx,
        splits,
        traces,
      });
    }

    // Tentative : on enregistre le chrono de l'adversaire et on renvoie le
    // classement du defi. On ne garde que la meilleure tentative par appareil.
    if (url.pathname === '/challenge/attempt' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { id, device_id, name, total_ms, splits, traces } = body || {};
      const code = String(id || '').toUpperCase();
      if (!/^[A-Z0-9]{4,10}$/.test(code)) return json({ error: 'code invalide' }, 400);
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      // releve au nom d'un autre = LP et pieces au nom d'un autre (21/10)
      if (!await peutUtiliser(env.DB, cleanName(name).trim().toLowerCase(), device_id)) {
        return json({ error: 'nom reserve', pris: true }, 403);
      }
      const t = Math.round(Number(total_ms));
      if (!Number.isFinite(t) || t < MIN_TIME_MS || t > MAX_TIME_MS) {
        return json({ error: 'temps invalide' }, 400);
      }
      await ensureChallengeTables(env.DB);
      await ensureDuelTables(env.DB);
      const ch = await env.DB.prepare(
        `SELECT owner_name, owner_device, total_ms, races FROM challenges WHERE id = ?`
      ).bind(code).first();
      if (!ch) return json({ found: false }, 404);

      const cleanSplits = (Array.isArray(splits) ? splits : [])
        .slice(0, MAX_RACES)  // pas plus que d'epreuves dans un defi ; sinon stocke sans borne
        .map(v => Math.max(0, Math.round(Number(v)) || 0));
      // La trace de cette tentative, pour que le perdant du duel ait un
      // fantome a courir dans sa revanche. Facultative : une version plus
      // ancienne du jeu ne l'envoie pas, et le duel se tranche pareil.
      let epreuvesDuDefi = [];
      try { epreuvesDuDefi = JSON.parse(ch.races || '[]') || []; } catch { /* illisible */ }
      // Une tentative decide d'un duel et fait bouger le classement : elle
      // merite le meme plancher que le defi qu'elle releve. Les epreuves
      // vivent dans la ligne `challenges`, d'ou ce controle apres la lecture.
      // Illisibles, on ne peut rien en deduire et on s'en tient au controle
      // deja passe : refuser sur une ligne abimee punirait le joueur pour une
      // donnee qui n'est pas la sienne.
      if (Array.isArray(epreuvesDuDefi) && sousLePlancherTotal(epreuvesDuDefi, t)) {
        return json({ error: MESSAGE_PLANCHER }, 400);
      }
      const cleanedTraces = cleanTraces(traces, epreuvesDuDefi.length) || [];
      const prev = await env.DB.prepare(
        `SELECT total_ms FROM challenge_attempts WHERE id = ? AND device_id = ?`
      ).bind(code, device_id).first();
      if (!prev || t < prev.total_ms) {
        await env.DB.prepare(
          `INSERT INTO challenge_attempts (id, device_id, name, total_ms, splits, traces, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id, device_id) DO UPDATE SET
             name = excluded.name, total_ms = excluded.total_ms,
             splits = excluded.splits, traces = excluded.traces,
             created_at = excluded.created_at`
        ).bind(code, device_id, cleanName(name), t, JSON.stringify(cleanSplits),
               JSON.stringify(cleanedTraces), Date.now()).run();
      }
      // --- resolution du duel ------------------------------------------
      // Le premier resultat fait foi : un defi ne se rejoue pas, et une
      // seconde tentative ne redistribue donc aucun point. Le bareme vit dans
      // duels.js, partage avec la course en direct.
      const discipline = disciplineDuDuel(epreuvesDuDefi);
      const classementAvant = await ordreDesDuels(env.DB, discipline);
      const duel = await appliquerDuel(env.DB, {
        id: code,
        challengerName: ch.owner_name,
        opponentName: cleanName(name),
        challengerMs: ch.total_ms,
        opponentMs: t,
        // SUR QUOI le duel s'est couru, donc quel classement il deplace. Les
        // epreuves viennent du defi et jamais de la tentative : c'est le
        // lanceur qui a pose le programme, et un client qui annoncerait autre
        // chose se classerait sur une distance qu'il n'a pas courue.
        epreuves: epreuvesDuDefi,
      });
      if (duel && !duel.deja) duel.role = 'opponent';   // point de vue du repondant

      // LA PIECE DU VAINQUEUR, une par duel tranche. Le nom d'un duel fantome
      // vient du corps de la requete sans controle : la piece n'est donc
      // versee que si l'appareil qui a couru est LIE a ce nom — celui du
      // releveur ici, celui du lanceur tel qu'il l'a cree. La reference est
      // le duel (defi + releveur) : une seconde tentative ne paie rien.
      if (duel && !duel.deja && duel.issue !== 'draw') {
        const refDuel = `${code}:${cleanName(name).trim().toLowerCase()}`;
        if (duel.issue === 'opponent') {
          duel.pieces = await crediterPieces(env.DB, cleanName(name), 'duel', refDuel,
            PIECES.duel, { deviceId: device_id, test: canal.test });
        } else if (ch.owner_device) {
          await crediterPieces(env.DB, ch.owner_name, 'duel', refDuel,
            PIECES.duel, { deviceId: ch.owner_device, test: canal.test });
        }
      }

      // Un duel tranche aux centiemes se raconte. On ne regarde que le premier
      // resultat — `deja` marque une seconde tentative, qui ne redistribue rien
      // et ne raconte donc rien non plus.
      if (duel && !duel.deja) {
        let epreuves = null;
        try { epreuves = JSON.parse(ch.races || 'null'); } catch { /* colonne illisible */ }
        ctx.waitUntil(regarderDuel(canal,
          { nom: ch.owner_name, total_ms: ch.total_ms, epreuves },
          { nom: cleanName(name), total_ms: t, epreuves }));
      }

      // Un duel sans-nom a un verdict, mais `lp` manque : personne n'a bouge.
      if (duel && !duel.deja && typeof duel.lp === 'number' && duel.issue !== 'draw') {
        const gagnant = duel.issue === 'opponent' ? cleanName(name) : String(ch.owner_name || '');
        ctx.waitUntil(prevenirDepassesAuxDuels(env, env.DB, {
          discipline, avant: classementAvant, gagnants: [gagnant.trim().toLowerCase()],
          saufAppareil: duel.issue === 'opponent' ? device_id : ch.owner_device,
        }));
      }

      // Celui qui a lance le defi n'est pas la : c'est tout l'objet de sa
      // boite. Il l'apprend maintenant plutot qu'au sondage suivant.
      if (duel && !duel.deja && ch.owner_device) {
        ctx.waitUntil(sonnerEtPush(env, ch.owner_device, 'duel', canal.test));
      }

      return json({
        id: code,
        owner_name: ch.owner_name,
        owner_total_ms: ch.total_ms,
        your_total_ms: prev && prev.total_ms < t ? prev.total_ms : t,
        attempts: await attemptsFor(env.DB, code),
        duel,
      });
    }

    // --- Push notifications : enregistrement et suppression d'abonnement ---

    if (url.pathname === '/push/subscribe' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, subscription, langue } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      if (!subscription || !subscription.endpoint) return json({ error: 'subscription invalide' }, 400);
      // Le worker POSTera vers cette adresse avec un jeton VAPID signe : on ne
      // l'accepte que chez les vrais services de notification (21/10).
      if (!pointDePushValide(subscription.endpoint) || JSON.stringify(subscription).length > 2000) {
        return json({ error: 'subscription invalide' }, 400);
      }
      await ensurePushTable(env.DB);
      await env.DB.prepare(
        `INSERT INTO push_subscriptions (device_id, subscription, langue) VALUES (?, ?, ?)
         ON CONFLICT(device_id) DO UPDATE SET subscription = excluded.subscription,
                                              langue = excluded.langue`
      ).bind(device_id, JSON.stringify(subscription), langue === 'en' ? 'en' : 'fr').run();
      return json({ ok: true });
    }

    if (url.pathname === '/push/unsubscribe' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensurePushTable(env.DB);
      // On note AVANT d'effacer : apres, on ne sait plus qui c'etait, et
      // « combien de joueurs ont coupe les notifications » redevient une
      // question sans reponse. C'est la seule trace qu'on garde d'un depart.
      await noterEnvoi(env.DB, { nameKey: '-', deviceId: device_id,
        type: 'desabonnement', statut: 'coupe', raison: 'web' });
      await env.DB.prepare(
        'DELETE FROM push_subscriptions WHERE device_id = ?'
      ).bind(device_id).run();
      return json({ ok: true });
    }

    // Les memes deux routes, pour l'application des magasins. Ce qu'elle
    // depose n'est pas un abonnement mais un jeton Firebase — voir la table
    // `push_jetons` et le commentaire qui dit pourquoi elle est separee.
    if (url.pathname === '/push/natif/abonner' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, jeton, plateforme, langue } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      const j = String(jeton || '').trim();
      // Un jeton FCM fait dans les cent cinquante caracteres et n'en contient
      // aucun d'exotique. La borne haute existe pour qu'une requete tordue ne
      // remplisse pas la table avec un megaoctet par ligne.
      if (!/^[A-Za-z0-9:._~%+/-]{20,4096}$/.test(j)) return json({ error: 'jeton invalide' }, 400);
      const plat = ['ios', 'android'].includes(String(plateforme)) ? String(plateforme) : null;
      await ensurePushTable(env.DB);
      // Le meme jeton peut changer de main : un appareil rendu, reinitialise,
      // repris par quelqu'un d'autre. On ecrase l'appareil precedent plutot
      // que d'envoyer les defis d'un joueur au telephone d'un autre.
      await env.DB.prepare(
        `INSERT INTO push_jetons (jeton, device_id, plateforme, langue, cree_le)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(jeton) DO UPDATE SET device_id  = excluded.device_id,
                                          plateforme = excluded.plateforme,
                                          langue     = excluded.langue`
      ).bind(j, device_id, plat, langue === 'en' ? 'en' : 'fr', Date.now()).run();
      return json({ ok: true });
    }

    /* -------------------------------------------------------------------
       UN ABONNEMENT QUI A CHANGE DE NUMERO

       Le navigateur renouvelle un abonnement de lui-meme — mise a jour de
       Chrome, cle VAPID changee, menage du service de push. Il previent le
       service worker par `pushsubscriptionchange`, et personne d'autre. Sans
       cette route, l'ancien endpoint restait en base : chaque envoi partait
       vers un abonnement mort, le service repondait 410, et le joueur
       disparaissait pour de bon sans que rien ne le dise.

       On reconnait la ligne a son ANCIEN endpoint, pas au device_id : un
       service worker n'a pas acces au localStorage, et le device_id y vit.
       C'est aussi ce qui rend la route sure — il faut deja detenir l'ancien
       abonnement pour ecrire quoi que ce soit.
    ------------------------------------------------------------------- */
    if (url.pathname === '/push/rotation' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { ancien_endpoint, subscription } = body || {};
      const ancien = String(ancien_endpoint || '');
      if (!ancien.startsWith('https://')) return json({ error: 'ancien endpoint invalide' }, 400);
      if (!subscription || !subscription.endpoint) return json({ error: 'subscription invalide' }, 400);
      // Le remplacant doit venir du meme service de push que le remplace. Un
      // navigateur qui renouvelle un abonnement ne change pas de service ; ce
      // qui en change n'est pas un renouvellement, et n'a rien a ecrire ici.
      try {
        if (new URL(ancien).origin !== new URL(subscription.endpoint).origin) {
          return json({ error: 'service de push different' }, 400);
        }
      } catch { return json({ error: 'endpoint illisible' }, 400); }
      await ensurePushTable(env.DB);
      const r = await env.DB.prepare(
        `UPDATE push_subscriptions SET subscription = ?
          WHERE json_extract(subscription, '$.endpoint') = ?`
      ).bind(JSON.stringify(subscription), ancien).run();
      return json({ ok: true, remplaces: (r.meta && r.meta.changes) || 0 });
    }

    /* -------------------------------------------------------------------
       « EST-CE QUE MON TELEPHONE EST JOIGNABLE ? »

       Tout le chemin des notifications avale ses erreurs par construction :
       une sonnerie ne doit jamais faire echouer l'ecriture qui vient d'avoir
       lieu. Le prix de ce choix, c'est qu'un joueur qui ne recoit rien ne
       laisse aucune trace — ni dans les journaux, ni a l'ecran, nulle part. On
       ne sait meme pas si le message est parti.

       Cette route rend ce qu'on ne pouvait pas voir : ce que le serveur garde
       de cet appareil, et — si on le demande — ce que le service de push
       repond a une vraie notification envoyee maintenant.

       Elle ne demande pas la cle d'administration, et n'en a pas besoin : elle
       ne parle que de l'appareil dont on presente le device_id, et ne renvoie
       jamais de quoi joindre qui que ce soit — ni endpoint entier, ni jeton.
       C'est exactement l'autorite qu'a deja `/push/unsubscribe`, qui coupe les
       notifications de l'appareil qu'on lui nomme.
    ------------------------------------------------------------------- */
    if (url.pathname === '/push/essai' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id, envoyer } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensurePushTable(env.DB);
      return json(await diagnostiquerAppareil(env.DB, device_id, env, envoyer !== false));
    }

    /* -------------------------------------------------------------------
       UNE ANNONCE A TOUS LES JOUEURS

       Le seul message qui ne suit pas une nouvelle de jeu : un texte ecrit a
       la main. Il part par trois portes a la fois :

       - la notification du telephone, pour les appareils abonnes — dans la
         langue de leur abonnement, d'ou les deux langues exigees ;
       - la boite, pour ceux qui ont le jeu ouvert a cet instant : la pastille
         apparait dans la seconde, comme pour un defi recu ;
       - la table `annonces`, que le jeu lit a chaque retour au calme
         (`GET /annonce`) : c'est elle qui touche tous les autres, c'est-a-dire
         presque tout le monde — la plupart des joueurs n'ont pas accepte les
         notifications.

       `{ fr: [titre, texte], en: [titre, texte] }` fait la notification ;
       `detail: { fr, en }`, facultatif, est le texte plus long que montre le
       jeu quand on ouvre l'annonce. Sans lui, le jeu montre le texte court.

       Sous cle d'administration : la route fait vibrer tous les telephones.
       `essai: true` rend le nombre d'appareils vises sans rien envoyer ni
       rien enregistrer.
    ------------------------------------------------------------------- */
    if (url.pathname === '/push/diffuser' && request.method === 'POST') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { fr, en, essai, detail } = body || {};
      const bon = t => Array.isArray(t) && t.length === 2
        && t.every(s => typeof s === 'string' && s.trim() && s.length <= 240);
      if (!bon(fr) || !bon(en)) {
        return json({ error: 'fr et en requis : [titre, texte], 240 caracteres au plus chacun' }, 400);
      }
      const long = s => (s == null || s === '') ? null
        : (typeof s === 'string' && s.length <= 1500 ? s.trim() : undefined);
      const detailFr = long(detail && detail.fr), detailEn = long(detail && detail.en);
      if (detailFr === undefined || detailEn === undefined) {
        return json({ error: 'detail.fr et detail.en : 1500 caracteres au plus' }, 400);
      }

      await ensurePushTable(env.DB);
      let jetons = [];
      try {
        jetons = (await env.DB.prepare('SELECT DISTINCT device_id FROM push_jetons').all()).results || [];
      } catch { /* table pas encore creee : aucun appareil natif */ }
      const web = (await env.DB.prepare('SELECT DISTINCT device_id FROM push_subscriptions').all()).results || [];
      const appareils = [...new Set([...web, ...jetons].map(r => r.device_id))];

      // Ceux qui ont joue hier ou aujourd'hui : les seuls dont la boite peut
      // avoir une liaison ouverte. Sonner les autres reveillerait des boites
      // vides pour rien — ils trouveront l'annonce a leur prochaine visite.
      const hier = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      let recents = [];
      try {
        recents = ((await env.DB.prepare(
          'SELECT DISTINCT device_id FROM visits WHERE day >= ?').bind(hier).all()).results || [])
          .map(r => r.device_id);
      } catch { /* pas de visites sur ce canal : personne a sonner */ }
      if (essai) return json({ essai: true, appareils: appareils.length, en_jeu: recents.length });

      await ensureAnnonces(env.DB);
      const r = await env.DB.prepare(
        `INSERT INTO annonces (fr_titre, fr_texte, fr_detail, en_titre, en_texte, en_detail, cree_le)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(fr[0].trim(), fr[1].trim(), detailFr, en[0].trim(), en[1].trim(), detailEn, Date.now()).run();

      const texte = langue => (langue === 'en' ? en : fr);
      await Promise.allSettled([
        ...appareils.map(d => notifierAppareil(env.DB, d, 'annonce', env, texte)),
        // Genre distinct de celui de la notification : la sonnerie fait
        // apparaitre la pastille, le toucher de la notification ouvre le mot.
        ...recents.map(d => sonner(env, d, 'annonce_dispo', canal.test)),
      ]);
      return json({ ok: true, id: r.meta && r.meta.last_row_id, appareils: appareils.length, en_jeu: recents.length });
    }

    if (url.pathname === '/panneaux' && request.method === 'GET') {
      return json({ panneaux: panneauxDuMoment(PANNEAUX, Date.now(), canal.test) });
    }

    if (url.pathname === '/panneaux/vu' && request.method === 'POST') {
      let body; try { body = await request.json(); } catch { body = {}; }
      const { id, device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      // seule une campagne en cours se compte : pas de ligne pour un nom invente
      if (!panneauxDuMoment(PANNEAUX, Date.now(), canal.test).some(p => p.id === id)) {
        return json({ error: 'panneau inconnu' }, 404);
      }
      await noterVue(env.DB, id, device_id, Date.now());
      return json({ ok: true });
    }

    if (url.pathname === '/panneaux/bilan' && request.method === 'GET') {
      if (!estAdmin(request, env)) return json({ error: 'refuse' }, 403);
      return json(await bilanPanneau(env.DB, url.searchParams.get('id') || ''));
    }

    // La derniere annonce, dans la langue demandee. Un mois apres, elle se
    // tait : un joueur arrive en novembre n'a pas a lire le mot de septembre.
    if (url.pathname === '/annonce' && request.method === 'GET') {
      await ensureAnnonces(env.DB);
      const a = await env.DB.prepare(
        `SELECT * FROM annonces WHERE cree_le > ? ORDER BY id DESC LIMIT 1`
      ).bind(Date.now() - 30 * 86400000).first();
      if (!a) return json({ annonce: null });
      const l = url.searchParams.get('langue') === 'en' ? 'en' : 'fr';
      return json({ annonce: {
        id: a.id, titre: a[l + '_titre'],
        texte: a[l + '_detail'] || a[l + '_texte'], cree_le: a.cree_le,
      } });
    }

    if (url.pathname === '/push/natif/desabonner' && request.method === 'POST') {
      let body;
      try { body = await request.json(); } catch { return json({ error: 'JSON invalide' }, 400); }
      const { device_id } = body || {};
      if (!isValidDeviceId(device_id)) return json({ error: 'device_id invalide' }, 400);
      await ensurePushTable(env.DB);
      // Meme trace que du cote web, et pour la meme raison : une fois la ligne
      // effacee, plus rien ne dit que quelqu'un est parti.
      await noterEnvoi(env.DB, { nameKey: '-', deviceId: device_id,
        type: 'desabonnement', statut: 'coupe', raison: 'natif' });
      await env.DB.prepare(
        'DELETE FROM push_jetons WHERE device_id = ?'
      ).bind(device_id).run();
      return json({ ok: true });
    }

    return json({ error: 'not found' }, 404);
}
