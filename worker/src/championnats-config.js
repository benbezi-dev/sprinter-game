/* ---------------------------------------------------------------------------
   CHAMPIONNATS — tous les nombres au meme endroit
   ---------------------------------------------------------------------------
   Ces valeurs sont des leviers d'equilibrage, pas des constantes de nature.
   Elles bougeront apres les premiers cycles : duree du titre, delais entre
   echelons, seuil d'ouverture d'un pays. Les avoir ici plutot que disperses
   dans le code est ce qui rendra ces reglages possibles sans relire le moteur.
--------------------------------------------------------------------------- */
import { estMeeting, formatMeeting } from './meetings-config.js';

/**
 * L'epreuve sur laquelle un championnat se court.
 *
 * Elle manquait, et son absence ne se voyait pas : une edition portait un
 * echelon, une zone et un weekend, mais aucune distance — si bien qu'on ne
 * pouvait pas dire de quoi son champion etait champion. Les chronos etaient
 * ranges dans `champ_resultats` sans qu'on sache sur quelle distance les lire.
 *
 * Le 100 m par defaut, et une seule epreuve par edition.
 *
 * Attention a ce que cette colonne ne dit PAS : elle n'ouvre pas trois
 * championnats en parallele. La regle « une zone ne tient qu'un championnat a
 * la fois » (voir `ouvrirEchelon`) est inchangee, et elle est volontaire. La
 * lever demanderait de decider si « champion de France » sans autre precision
 * veut encore dire quelque chose quand il y en a trois — et, plus
 * prosaiquement, trois grilles de trente-deux partants tirees du meme pays.
 * Cette colonne dit seulement sur quelle distance se court l'edition en cours,
 * ce que personne ne savait jusqu'ici.
 */
export const EPREUVES = ['100', '200', '400', '60', '200s', '400s'];
// Les epreuves de la salle se courent au stade couvert Jesse Owens : la piste suit l'epreuve.
const EPREUVES_EN_SALLE = ['60', '200s', '400s'];
export const EPREUVE_DEFAUT = '100';

/**
 * Le Championnat de France (auteur, 08/11) ne se qualifie QUE sur les courses en salle
 * (60 m, 200 m, 400 m en salle) : ni le 100 m, ni aucune course en exterieur.
 */
export function epreuveParDefaut(echelon, zone) {
  return echelon === 'national' && String(zone).toUpperCase() === 'FR' ? EPREUVES_EN_SALLE[0] : EPREUVE_DEFAUT;
}
export function epreuveAutorisee(echelon, zone, epreuve) {
  return !(echelon === 'national' && String(zone).toUpperCase() === 'FR') || EPREUVES_EN_SALLE.includes(String(epreuve));
}

/** Le format d'une competition : combien on part, comment on se qualifie. */
export const FORMAT = {
  // 32 partants, quatre series de huit, deux demies de huit, une finale.
  partants: 32,
  phases: [
    {
      cle: 'series', nom: 'Séries',
      courses: 4, parCourse: 8,
      // Les deux premiers de chaque course passent, puis on repeche au chrono.
      directsParCourse: 2,
      repechages: 8,
    },
    {
      cle: 'demies', nom: 'Demi-finales',
      courses: 2, parCourse: 8,
      directsParCourse: 2,
      repechages: 4,
    },
    {
      cle: 'finale', nom: 'Finale',
      courses: 1, parCourse: 8,
      directsParCourse: 0,     // la finale ne qualifie pour rien
      repechages: 0,
      podium: 3,
    },
  ],
};

/**
 * L'ANNEAU COUVERT N'A QUE SIX COULOIRS (piste-salle.js) : le 200 m et le 400 m en salle se courent
 * a six par course. Vingt-quatre partants, quatre series, deux demies, une finale ; le 60 m, sur la
 * ligne droite a huit couloirs, garde le format ordinaire.
 */
const FORMAT_ANNEAU = {
  partants: 24,
  phases: FORMAT.phases.map(p => ({
    ...p, parCourse: 6,
    repechages: { series: 4, demies: 2, finale: 0 }[p.cle],
  })),
};
export function formatDe(epreuve, echelon = null) {
  // Le meeting de fin de mois : seize partants, series puis finale (meetings-config.js).
  if (estMeeting(echelon)) return formatMeeting(epreuve);
  return epreuve === '200s' || epreuve === '400s' ? FORMAT_ANNEAU : FORMAT;
}

/** Les trois echelons, et ce qui remplit leur grille de depart. */
export const ECHELONS = {
  national: {
    // « Championnat de France », et non « Championnat national de France ».
    //
    // Le nom se compose avec la zone accordee (`nomZone().avec`), si bien que
    // le mot « national » venait s'intercaler dans une phrase qui le disait
    // deja : nommer le pays suffit a dire de quel echelon il s'agit. On le
    // retire ici plutot qu'aux quatre endroits qui composent le titre, pour
    // que les quatre continuent de dire la meme chose.
    cle: 'national', nom: 'Championnat',
    // Un pays doit avoir au moins ce nombre de joueurs classes et actifs pour
    // tenir son propre championnat. En dessous, voir `replis`.
    minJoueurs: 32,
    // « Actif » veut dire : au moins un duel classe dans cette fenetre.
    fenetreActiviteJours: 60,
    titre: 'Champion de {zone}',
  },
  continental: {
    cle: 'continental', nom: 'Championnat continental',
    // Chaque champion national du continent est qualifie d'office ; on complete
    // jusqu'a 32 par les mieux classes du continent au classement des duels.
    qualifiesDOffice: 'champions_nationaux',
    complementPar: 'classement_continental',
    semainesApresPrecedent: 3,
    titre: 'Champion d’{zone}',
  },
  mondial: {
    cle: 'mondial', nom: 'Championnat du monde',
    qualifiesDOffice: 'champions_continentaux',
    complementPar: 'classement_mondial',
    semainesApresPrecedent: 4,
    titre: 'Champion du monde',
  },
};

/**
 * Ce qu'on exige d'un pool de qualification avant d'ouvrir une edition.
 *
 * Un continental a besoin de champions nationaux pour exister : ouvrir un
 * continental sans aucun champion sacre produirait une competition qui porte
 * le nom d'un continent et n'en represente rien. On demande donc un minimum de
 * qualifies d'office, faute de quoi l'edition attend le cycle suivant.
 */
export const MIN_DOFFICE = { continental: 2, mondial: 2 };

/**
 * LE CHAMPION EN TITRE — ce que porter un titre donne dans l'edition suivante.
 *
 * Un titre ne servait a rien. Il se gagnait, il s'affichait trois mois, et le
 * championnat suivant repartait comme si personne ne l'avait remporte : le
 * champion de France reprenait sa place au classement des duels, exactement
 * comme le trente-deuxieme. Ces quatre leviers font du titre un statut avec
 * des consequences — et, ce qui compte autant, avec un statut a defendre.
 *
 * L'ETANCHEITE EST LA REGLE QUI PORTE TOUTES LES AUTRES. Les privileges ci-
 * dessous ne valent que pour le titre EXACTEMENT remporte, c'est-a-dire pour le
 * couple (echelon, zone). Le champion de France arrive au continental sans
 * aucun d'eux, et le champion de France arrive au championnat d'Espagne sans
 * aucun d'eux non plus — le second cas est celui qu'un test qui ne regarde que
 * l'echelon laisserait passer, puisque les deux editions y sont 'national'.
 *
 * Ce que ces leviers ne touchent PAS : la qualification d'office des champions
 * NATIONAUX vers le continental, et des champions CONTINENTAUX vers le mondial
 * (`ECHELONS[…].qualifiesDOffice`, lue par `pool`). Celle-la est une regle
 * d'entree qui existait avant, et sans elle aucun continental ne peut s'ouvrir
 * — `MIN_DOFFICE` refuse d'en ouvrir un sans deux champions nationaux sacres.
 * Elle donne une place sur la grille de depart ; elle ne donne ni la finale ni
 * la cinematique, qui restent etanches.
 */
/**
 * LE LIEU D'UNE EDITION.
 *
 * Une edition se rejoue sur la piste du jeu, et le jeu a plusieurs lieux.
 * Par defaut, le client choisit (le stade olympique, voir champ-rejeu.ts) ;
 * une regle ci-dessous peut en imposer un autre a UNE edition precise.
 *
 * Le rang se compte a la date de creation, parmi les editions du meme echelon
 * et de la meme zone : la premiere est 1. Il ne s'ecrit pas en base — il se
 * deduit, si bien que l'edition deja ouverte au moment ou la regle arrive en
 * profite sans migration, et qu'aucune autre ne peut la lui prendre.
 *
 * Le Champ-de-Mars est reserve au PREMIER Championnat de France : la course
 * hors stade, piste tricolore et tour Eiffel au bout de l'allee. Apres lui,
 * le lieu ne sert plus qu'au canal de test.
 */
export const LIEUX = [
  { echelon: 'national', zone: 'FR', rang: 1, lieu: 'champdemars' },
];

/** Le lieu impose a la `rang`-ieme edition de cet echelon et de cette zone, ou `null`. */
export function lieuDeLEdition(echelon, zone, rang, epreuve) {
  // Au meeting, le 60 m haies se court dans la salle comme le 60 m.
  if (estMeeting(echelon) && ['60h', '60hf'].includes(String(epreuve))) return 'salle';
  if (EPREUVES_EN_SALLE.includes(String(epreuve))) return 'salle';
  const r = LIEUX.find(l => l.echelon === echelon && l.zone === zone && l.rang === rang);
  return r ? r.lieu : null;
}

export const TENANT = {
  /**
   * Le tenant est en finale, quoi qu'il fasse de son weekend.
   *
   * Il court quand meme ses series et ses demies — c'est le choix qui garde la
   * grille a trente-deux et le tenant a l'ecran les deux jours. Un bye complet
   * l'aurait fait disparaitre jusqu'au dimanche soir, ce qui est exactement le
   * contraire de ce qu'on cherche : on veut qu'il soit la, visible, et qu'on
   * compte les centiemes qui separent chacun de lui.
   *
   * Ce qui change, c'est qu'aucun resultat ne l'elimine. Ses chronos comptent
   * pour le classement de sa course et pour le spectacle, jamais pour sa
   * survie.
   */
  finaleDOffice: true,

  /**
   * Ce que le passe-droit coute, et a qui.
   *
   * La finale a huit couloirs, et quatre qualifies directs plus quatre
   * repeches la remplissent exactement. Verser un tenant dedans prend donc une
   * place a quelqu'un ; la seule question est laquelle.
   *
   * On la prend au repechage, jamais a une qualification directe. Un premier
   * de demi-finale a gagne sa course devant tout le monde : lui retirer sa
   * place parce qu'un absent de sa course porte un titre serait la seule chose
   * qu'un spectateur ne pardonnerait pas. Le repechage, lui, est la porte
   * douce — celle qu'on franchit sans avoir battu personne.
   *
   * UN, et pas autre chose : c'est la conservation des couloirs. Un tenant
   * verse d'office occupe un couloir, donc un couloir de moins s'ouvre au
   * chrono. Changer ce nombre ne change pas une regle, cela casse le compte —
   * la valeur est ici pour etre lue, pas pour etre reglee.
   */
  repechagesCedes: 1,

  /**
   * Le titre ouvre aussi la grille de depart de son propre echelon.
   *
   * Sans cela, `finaleDOffice` se fait annuler par le calendrier : un champion
   * qui joue peu sort du classement des duels, n'est pas selectionne, et son
   * privilege de finale ne s'applique a rien. Le titre donne donc la 32e place
   * — les trente-et-une autres restant au classement.
   */
  entreeDOffice: true,

  /**
   * L'exception, et c'est elle qui empeche un titre de devenir une rente.
   *
   * Le tenant doit avoir joue au moins un duel classe DEPUIS SON SACRE. S'il
   * n'a plus rien joue depuis qu'il a gagne, il n'a ni entree d'office, ni
   * finale d'office, ni cinematique : il redevient un joueur comme les autres
   * et repasse par le classement.
   *
   * La mesure se prend a la CLOTURE, c'est-a-dire a J-3 du premier depart
   * (`CLOTURE_JOURS_AVANT`). Ce n'est pas un choix d'implementation : c'est le
   * seul instant ou la question a une reponse stable. Apres la cloture la
   * grille ne bouge plus, et un tenant qui rejouerait le samedi matin ne peut
   * pas entrer dans une competition dont les couloirs sont attribues.
   */
  actifDepuisLeSacre: true,

  /**
   * La cinematique d'entree en lice du tenant.
   *
   * Le nom est publie tel quel au client, qui decide de la mise en scene : le
   * serveur dit QUI est le boss et QUAND, jamais comment on le montre. C'est la
   * meme frontiere que partout ailleurs ici — le format est une regle de
   * competition, la mise en scene n'en est pas une.
   */
  cinematique: 'boss',
};

/**
 * Combien de temps un titre se porte.
 *
 * Trois mois : assez long pour que le titre vaille quelque chose et que son
 * porteur soit identifiable une vraie saison, assez court pour que les
 * pretendants aient une echeance reguliere et que le classement des duels
 * reste vivant entre deux sacres. Quatre championnats nationaux par an.
 */
export const TITRE_MOIS = 3;

/**
 * Ce qu'on fait d'un pays qui n'a pas assez de joueurs.
 *
 * 'attendre' est le repli par defaut : le pays ne tient pas de championnat ce
 * cycle-ci, et ses joueurs restent eligibles au repechage continental. C'est
 * moins brutal qu'une exclusion definitive et plus simple qu'un regroupement
 * regional, qui demanderait de decider quels pays vont ensemble.
 */
export const REPLI_PAYS_TROP_PETIT = 'attendre';

/**
 * Combien de jours separent la cloture de la selection du premier depart.
 *
 * Trois jours : la selection ferme le mercredi soir, les series partent le
 * samedi matin. MERCREDI A 23 H 59, HEURE DE PARIS (`CLOTURE_HEURE_PARIS`) —
 * l'auteur, le 09/12/2026. Jusque-la elle tombait a minuit UTC, soit 1 h du
 * matin a Paris dans la nuit de mardi a mercredi : « mercredi » se lisait
 * « mercredi soir », et un joueur perdait une journee sans le savoir. Ce delai n'est pas du confort d'exploitation, c'est ce qui
 * rend la selection juste.
 *
 * Une selection arretee le jour meme semble plus juste — « les trente-deux
 * meilleurs le jour de la course » — et l'est moins : un joueur ne peut alors
 * savoir s'il est pris qu'au moment ou il est trop tard pour y changer quoi
 * que ce soit. Un decompte vers une echeance sur laquelle on peut encore agir
 * est une pression ; un decompte vers un resultat deja ecrit est une attente.
 *
 * Ces trois jours achetent aussi la seule chose qu'une grille gelee permet :
 * l'annoncer. « Tu y es, serie 3, couloir 5 » ne peut se dire que si la grille
 * existe avant le coup de pistolet.
 */
export const CLOTURE_JOURS_AVANT = 3;

/** L'heure de Paris a laquelle la selection ferme, le jour de la cloture. */
export const CLOTURE_HEURE_PARIS = { h: 23, m: 59 };

/**
 * Deux championnats le meme weekend (duel des epreuves a egalite, 08/11) : la
 * seconde edition court chaque rendez-vous 45 minutes apres la premiere.
 */
export const DECALAGE_PAR_EDITION_MIN = 45;

/**
 * LA COURSE POUR LA 3e PLACE, APRES COUP (l'auteur, 21/12/2026).
 *
 * La finale du Championnat de France 60 m en salle (8FSNUVQP) n'a eu que deux
 * chronos : le bronze est alle a un faux depart. Une course de plus, le lundi
 * 21/12 a 21:00 heure de Paris (20:00 UTC), trente minutes avant la ceremonie
 * de cloture : les finalistes sans chrono, sans Barnabe, avec Andiii. Le
 * meilleur chrono prend la medaille de bronze (la ligne place 3 de
 * champ_medailles change de titulaire) ; sans aucun chrono, rien ne change.
 *
 * L'edition reste 'terminee' en phase 'finale' : ni le cron (courirSansPersonne,
 * cloturerAuxHeures, qui ne lisent que les editions 'ouvertes'), ni le sacre,
 * ni la finale et son rejeu ne bougent. La course a sa propre phase ('bronze'),
 * ses chronos vont dans champ_resultats sous cette phase, et etatEdition les
 * sort de `resultats` pour les rendre a part (`petiteFinale`). Ses partants ne
 * sont PAS dans champ_partants (cle edition + name_key : la ligne de finale de
 * chacun doit rester telle quelle) ; ils sont listes ici.
 */
export const PETITES_FINALES = {
  '8FSNUVQP': {
    phase: 'bronze', course: 1, place: 3,
    at: Date.UTC(2026, 11, 21, 20, 0),
    titre: 'Course pour la 3e place', titreEn: 'Race for 3rd place',
    partants: ["971'gee", 'lab1', 'lise', 'mickael zeze', 'nazarii', 'andiii'],
  },
};

/**
 * DES COURSES HORS CALENDRIER, POUR UNE EDITION PRECISE.
 *
 * Le 26/09/2026, l'organisateur a ajoute au Championnat de France (HMW36AHQ)
 * trois courses de repechage avant la revelation de 21:00 — 19:50, 20:10 et
 * 20:30 (heure de Paris) — pour tous ceux qui n'ont pas fini leur serie :
 * faux departs et absents, invites compris. Ceux qui ont fini leur serie sont
 * qualifies ; les places restantes vont aux meilleurs chronos des repechages
 * (voir cloturerPhase). Huit couloirs par course, d'ou trois courses.
 * Exceptionnel — les championnats suivants n'en auront pas. `minute` est en
 * UTC ; `jour` : 1 = samedi, 2 = dimanche.
 */
export const COURSES_EXTRA = {
  // Championnat de France 60 m en salle, 19/12 (l'auteur, 21:20) : tous ceux qui
  // ne sont pas qualifies d'office (les deux premiers de chaque serie) peuvent
  // recourir. Trois courses, 22:30, 22:35, 22:40 heure de Paris (minutes
  // en UTC : Paris moins une heure en decembre) ; la
  // revelation passe a 22:50 (calendrierDe). Chacun garde le meilleur de ses
  // deux chronos (cloturerPhase, regle 4).
  '8FSNUVQP': [
    { cle: 'repechage-2230', phase: 'series', course: 5, jour: 1, minute: 21 * 60 + 30 },
    { cle: 'repechage-2235', phase: 'series', course: 6, jour: 1, minute: 21 * 60 + 35 },
    { cle: 'repechage-2240', phase: 'series', course: 7, jour: 1, minute: 21 * 60 + 40 },
  ],
  HMW36AHQ: [
    { cle: 'repechage-1950', phase: 'series', course: 6, jour: 1, minute: 17 * 60 + 50 },
    { cle: 'repechage-2010', phase: 'series', course: 7, jour: 1, minute: 18 * 60 + 10 },
    { cle: 'repechage',      phase: 'series', course: 5, jour: 1, minute: 18 * 60 + 30 },
  ],
};

/**
 * L'ENGAGEMENT : on ne selectionne que ceux qui ont dit qu'ils viendraient.
 *
 * Une grille gelee au classement seul designait des joueurs qui ne savaient
 * meme pas qu'ils couraient : ils ne venaient pas, leur couloir restait vide
 * et le suivant de la liste, lui, serait venu. Desormais un joueur confirme sa
 * participation pendant la selection, et a la cloture la grille prend les
 * trente-deux premiers ENGAGES du classement. Qui ne s'engage pas laisse sa
 * place au suivant.
 *
 * Vaut pour les editions annoncees apres la mise en ligne de cette regle : une
 * edition deja annoncee a promis « les 32 meilleurs », et on ne change pas la
 * regle d'une selection en cours. Les partants fictifs, qui completent une
 * grille, sont engages d'office.
 */
export const ENGAGEMENT_REQUIS = true;

/**
 * Combien de suivants on garde en memoire au moment de la cloture.
 *
 * Les trente-deux retenus sont dans `champ_partants`. Ceux-la sont ceux
 * d'apres, et ils ne courront pas : on les garde pour pouvoir repondre. « Je
 * n'etais pas 33e » est une phrase qui sera prononcee, et une selection qu'on
 * ne peut pas relire sera contestee — avoir eu raison ne suffit pas si l'on ne
 * peut pas le montrer.
 */
export const SUIVANTS_GARDES = 8;

/**
 * LA CONFIRMATION — entre le gel du classement et la liste officielle.
 *
 * Au gel (la cloture annoncee), les places sont figees sur le classement : les
 * qualifies passent « a confirmer », les suivants en liste d'attente. Ils ont
 * CONFIRMATION_HEURES pour repondre ; a l'echeance, une seule attribution :
 * les non-reponses deviennent forfait, et les places libres vont aux
 * disponibles de la liste d'attente dans l'ordre du classement, puis aux
 * fictifs. Aucune place ne se prend au clic : il n'y a donc aucune course
 * entre deux joueurs a arbitrer.
 *
 * Vingt-quatre heures : du mercredi au jeudi, la grille tombe encore deux jours
 * avant le premier depart.
 */
export const CONFIRMATION_HEURES = 24;

/** La liste d'attente gardee au gel : les suivants, au-dela des places. */
export const LISTE_ATTENTE = 16;

/**
 * Departage des joueurs a egalite pour la derniere place qualificative.
 *
 * `DEPARTAGE`, plus bas, tranche deux chronos identiques a l'arrivee. Celui-ci
 * tranche deux joueurs identiques au depart, ce qui n'est pas la meme question
 * et arrivera bien plus souvent : deux joueurs de la meme division au meme
 * nombre de points de ligue, c'est un cas ordinaire, pas une coincidence.
 *
 * Le MMR y figure comme departage et non comme critere : il tranche une
 * egalite sans jamais decider d'un rang. C'est ce qui permet de continuer a ne
 * pas le montrer — on n'a pas a publier un nombre qui ne fait que separer deux
 * joueurs que le classement visible declare a egalite.
 */
export const DEPARTAGE_SELECTION = ['palier', 'lp', 'mmr', 'victoires', 'nom'];

/**
 * Le calendrier d'un weekend, en minutes depuis minuit UTC.
 *
 * Tout est en UTC parce que « le meme weekend, partout » n'a de sens que sur
 * une horloge commune : c'est l'heure d'affichage qui se traduit chez le
 * joueur, pas l'heure de la course. Le samedi porte les series, le dimanche
 * les demies et la finale.
 *
 * Les espacements ne sont pas decoratifs : une heure et demie entre deux
 * series laisse le temps aux resumes, et surtout empeche de tout consommer
 * d'un coup. Les huit repeches ne sont reveles qu'apres la derniere serie —
 * c'est le seul moment de la competition ou le suspense est fabrique plutot
 * que couru.
 */
export const CALENDRIER = {
  jour1: [
    { cle: 'serie-1',      phase: 'series', course: 1, minute: 9 * 60 },
    { cle: 'serie-2',      phase: 'series', course: 2, minute: 10 * 60 + 30 },
    { cle: 'serie-3',      phase: 'series', course: 3, minute: 14 * 60 },
    { cle: 'serie-4',      phase: 'series', course: 4, minute: 15 * 60 + 30 },
    { cle: 'reveal-demies', phase: 'series', reveal: true, minute: 19 * 60 },
  ],
  jour2: [
    { cle: 'demie-1',      phase: 'demies', course: 1, minute: 10 * 60 + 30 },
    { cle: 'demie-2',      phase: 'demies', course: 2, minute: 13 * 60 + 30 },
    { cle: 'reveal-finale', phase: 'demies', reveal: true, minute: 14 * 60 + 30 },
    { cle: 'finale',       phase: 'finale', course: 1, minute: 19 * 60 },
    { cle: 'sacre',        phase: 'finale', ceremonie: true, minute: 19 * 60 + 20 },
  ],
};

/**
 * LE CHAMPIONNAT ACCELERE (l'auteur, 5/12) : tout le weekend en un peu plus d'une
 * heure, pour repeter un championnat de A a Z sur le canal de test. Reserve a la
 * base de test : la route `/champ/ouvrir` refuse `express` hors du canal de test.
 *
 * Les minutes partent de l'instant `debut` de l'edition (la premiere serie), et
 * non de minuit : tout tient dans `jour1`. Les espacements suivent la tache
 * planifiee, qui passe toutes les cinq minutes : cinq minutes entre deux courses
 * d'une meme phase (une course tient en moins de quatre), dix entre la derniere
 * course et une revelation (la course sans joueur se range a +5, voir
 * RANGEMENT_EXPRESS_MIN, puis le passage suivant revele), et dix entre une
 * revelation et la course suivante, pour laisser au passage du cron le temps de
 * clore la phase avant que la salle ouvre.
 */
export const CALENDRIER_EXPRESS = {
  jour1: [
    { cle: 'serie-1',       phase: 'series', course: 1, minute: 0 },
    { cle: 'serie-2',       phase: 'series', course: 2, minute: 5 },
    { cle: 'serie-3',       phase: 'series', course: 3, minute: 10 },
    { cle: 'serie-4',       phase: 'series', course: 4, minute: 15 },
    { cle: 'reveal-demies', phase: 'series', reveal: true, minute: 25 },
    { cle: 'demie-1',       phase: 'demies', course: 1, minute: 35 },
    { cle: 'demie-2',       phase: 'demies', course: 2, minute: 40 },
    { cle: 'reveal-finale', phase: 'demies', reveal: true, minute: 50 },
    { cle: 'finale',        phase: 'finale', course: 1, minute: 60 },
    { cle: 'sacre',         phase: 'finale', ceremonie: true, minute: 65 },
  ],
  jour2: [],
};

/** Championnat accelere : une course sans joueur se range cinq minutes apres son heure (au lieu de quinze). */
export const RANGEMENT_EXPRESS_MIN = 5;

/**
 * LA BULLE DE PRESENTATION (26/09) : a partir des demi-finales, chaque partant
 * peut poser une phrase courte, affichee au-dessus de sa tete pendant ses
 * trois secondes de presentation — en direct et au rejeu.
 *
 * Pas dans les series : trente-deux bulles d'inconnus le samedi matin, c'est
 * trente-deux textes a moderer pour une course que personne ne regarde encore.
 * Des demies on connait les noms, et la bulle a quelqu'un pour la lire.
 */
export const PHASES_A_BULLE = ['demies', 'finale'];

/**
 * Les phrases pretes, dans l'esprit des piques (src/game/piques.ts) : on se
 * pose, on ne vise personne. Le jeu propose la meme liste (src/game/mot.ts).
 * Le serveur n'en fait pas une liste blanche : une phrase prete passe par le
 * meme filtre qu'un texte libre (`texteRecevable`), et toutes y passent.
 * Quarante caracteres au plus, comme la bulle.
 */
export const BULLES_PRETES = [
  'Je suis venu gagner.',
  'Rendez-vous sur la ligne.',
  'Pour ma ville.',
  'Personne ne me rattrape.',
  'Premier départ, dernier mot.',
  'Regardez bien mon couloir.',
  'Ce soir, c\u2019est ma course.',
  'Que le meilleur gagne.',
  'Le chrono va parler.',
  'Je viens chercher la finale.',
];

/**
 * Les moments qui meritent de sortir une notification.
 *
 * `annonce` ouvre la liste parce qu'elle ouvre la competition : c'est le seul
 * moment ou l'on parle a tout un pays, dont les joueurs qui ne seront pas
 * selectionnes — et ce sont eux qu'on cherche a faire jouer. Les autres
 * s'adressent a trente-deux personnes.
 *
 * `annulation` n'y est pas, volontairement. Faire vibrer tout un pays pour lui
 * dire qu'il n'aura pas de championnat coute une desinstallation et ne rapporte
 * rien ; l'information reste lisible dans le fil, ou ceux qui suivaient
 * l'edition la trouveront.
 */
export const ANNONCES = new Set([
  'annonce', 'ouverture', 'boss', 'serie-depart', 'qualification-directe',
  'reveal-demies', 'demie-depart', 'reveal-finale', 'finale-depart', 'sacre',
]);

/**
 * Departage de deux chronos rigoureusement egaux.
 *
 * Sur des millisemes l'egalite est rare mais pas impossible, et un classement
 * qui depend de l'ordre d'insertion en base serait arbitraire sans le dire.
 * On tranche donc explicitement, dans cet ordre :
 *   1. le meilleur chrono de la phase precedente (celui qui arrive de plus loin) ;
 *   2. le meilleur rang au classement des duels a la cloture ;
 *   3. la cle du joueur, pour que le resultat soit au moins reproductible.
 */
export const DEPARTAGE = ['chrono_precedent', 'rang_duel', 'cle'];
