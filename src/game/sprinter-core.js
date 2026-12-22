/* -----------------------------------------------------------------------
   SPRINTER — noyau commun (aucune dependance au navigateur)

   Constantes, cycle de foulee, geometrie de piste, physique et donnees des
   athletes. Ce fichier ne touche ni au DOM ni au canvas : il peut donc etre
   charge tel quel dans une page ou dans Node pour etre teste.
   ----------------------------------------------------------------------- */
(function (root) {
  'use strict';

  const TAU = Math.PI * 2;

  /* -----------------------------------------------------------------------
     LE TIRAGE, ET QUAND IL CESSE D'ETRE UN HASARD

     Trois choses etaient tirees au sort a chaque course : le temps vise par
     chaque adversaire, la phase de sa foulee, et le risque de chute quand le
     joueur repete la meme touche. Trois `Math.random()`, et c'est tres bien
     pour une course ordinaire — le plateau change, la course respire.

     Pour un DEFI, c'est exactement ce qu'il ne faut pas. Deux joueurs qui
     courent « le defi du midi » n'ont alors couru ni la meme piste ni contre
     les memes adversaires : comparer leurs chronos ne compare rien, et le
     classement du defi devient une loterie ou l'on peut tomber sur un plateau
     lent. On seme donc le tirage avec la graine du defi, la meme pour tout le
     monde ce jour-la, et le terrain devient identique.

     `semer()` prend la main, `desemer()` la rend. Hors defi, `alea()` EST
     `Math.random` — pas une reimplementation qui lui ressemble : le jeu
     ordinaire ne doit rien changer du tout.

     L'algorithme est mulberry32 : trente-deux bits d'etat, une multiplication
     et trois decalages. Il ne vaut rien en cryptographie et ce n'est pas ce
     qu'on lui demande — il faut qu'il rende la meme suite partout, ce que
     `Math.random` ne garantit precisement pas d'un navigateur a l'autre.
     ----------------------------------------------------------------------- */

  let etatAlea = null;

  /** Le tirage courant : seme si un defi est en cours, sinon celui du systeme. */
  function alea() {
    if (etatAlea === null) return Math.random();
    // mulberry32
    etatAlea = (etatAlea + 0x6D2B79F5) >>> 0;
    let t = etatAlea;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Fixe le tirage. Deux courses semees pareil se ressemblent trait pour trait. */
  function semer(graine) {
    etatAlea = (Number(graine) >>> 0);
  }

  /** Rend la main au hasard du systeme. A appeler EN SORTANT du defi : une
   *  graine oubliee ferait rejouer la meme course a l'infini. */
  function desemer() {
    etatAlea = null;
  }

  /** Le tirage est-il seme en ce moment ? Sert au jeu pour le dire a l'ecran. */
  function estSeme() {
    return etatAlea !== null;
  }

  const C = {
    // --- projection isometrique 2:1 -----------------------------------
    ISO_COS: 2 / Math.sqrt(5),
    ISO_SIN: 1 / Math.sqrt(5),

    // --- physique ------------------------------------------------------
    // vitesse moyenne tenue = BOOST * cadence / DRAG, plafonnee
    BOOST: 1.05,
    DRAG: 0.80,
    STUMBLE_BASE: 0.48,
    STUMBLE_SPEED: 0.42,
    STUMBLE_KEEP: 0.20,
    STUMBLE_TIME: 0.62,
    // Au doigt on n'a ni le relief des touches ni leur precision : le pouce
    // part legerement a cote, se pose deux fois, ou arrive en retard. La
    // meme rigueur qu'au clavier se paie donc bien plus cher sur telephone.
    // On attenue le risque de chute quand on joue au toucher. 1 = clavier.
    STUMBLE_INPUT_SCALE: 1,
    STUMBLE_TOUCH_SCALE: 0.55,
    // iOS perd nettement plus d'appuis qu'Android a cadence de course. La
    // cause n'a pas pu etre isolee — un appui physique y produit pourtant
    // bien un evenement et un seul — mais l'ecart de chutes entre les deux
    // plateformes est net. Compensation assumee, a retirer le jour ou la
    // cause reelle sera trouvee.
    STUMBLE_IOS_SCALE: 0.35,
    // Duree de l'ANIMATION de chute, volontairement plus longue que la
    // penalite de vitesse (STUMBLE_TIME) : le coureur a le temps de
    // partir de travers, mouliner des bras et se retablir en titubant,
    // sans pour autant etre penalise plus longtemps qu'avant.
    FALL_TIME: 1.15,

    // --- depart : mise en action, transition, vitesse maximale ----------
    // Un sprinteur sort des blocs corps tres incline, pousse en foulees
    // courtes et frequentes, puis se redresse progressivement. Le
    // redressement s'acheve vers quarante metres, quand la vitesse maximale
    // est atteinte.
    DRIVE_END: 15.0,          // fin de la phase de poussee, en metres
    TRANS_END: 40.0,          // corps entierement redresse
    // LA CADENCE LANCEE DU JOUEUR (« augmente la cadence gestuelle du joueur apres la phase de
    // transition », l'auteur, 27/10) : passe TRANS_END, ses appuis s'accelerent de 15 % (5,2 a 6 pas
    // par seconde a pleine vitesse) en dix metres ; la vitesse ne change pas, seule la foulee raccourcit.
    // Le joueur des courses de sprint seulement (Runner.cadenceLancee) : aux haies, le compte des
    // appuis entre deux haies est le jeu (haies-pas.js l'ote).
    CADENCE_LANCEE: 1.15,
    DRIVE_PITCH: 0.62,        // inclinaison du corps a la sortie des blocs
    // LA MECANIQUE DE DEPART, et pourquoi elle ne peut pas venir de la vitesse.
    //
    // L'amplitude des membres suit `A`, qui suit la vitesse : 0,34 a l'arret,
    // 1 a pleine vitesse. C'est juste en course — un coureur qui ralentit leve
    // moins haut — et c'est FAUX a la sortie des blocs, ou la vitesse est
    // presque nulle et la mecanique a son maximum. Le jeu jouait donc
    // exactement l'inverse de ce qu'on voit sur une piste : trois petits pas
    // timides, la ou un sprinteur projette son genou le plus loin devant de
    // toute sa course.
    //
    // Ces trois nombres RENDENT l'amplitude pendant la sortie, et un peu plus
    // que la pleine course : cuisse a 1,14 au premier appui contre 1,00 lance,
    // genou a 1,07, bras a 1,05. Ils s'eteignent sur la meme courbe que
    // l'inclinaison du buste (pitchAt, jusqu'a TRANS_END) — c'est la meme
    // phase, et elle doit se lire dans la jambe comme elle se lit dans le dos.
    DRIVE_THIGH: 0.80,        // amplitude de cuisse rendue a la sortie
    DRIVE_KNEE: 0.45,         // flexion de genou, idem
    DRIVE_ARM: 0.35,          // amplitude des bras, idem
    // LE GENOU DEVANT, ET LUI SEUL.
    //
    // Les trois nombres ci-dessus rendent l'amplitude dans LES DEUX SENS :
    // l'extension arriere autant que le genou avant. Un depart de sprint, lui,
    // se reconnait a ce que le genou sort DEVANT, tres haut, tres tot.
    //
    // Ce gain-ci ne s'applique donc qu'a la moitie avant du cycle, la ou la
    // cuisse est deja devant. Ajoute partout, il aurait leve la cuisse d'appui
    // en meme temps que l'autre, et un coureur dont les deux cuisses montent
    // n'est pas un sprinteur qui pousse : c'est quelqu'un d'assis.
    //
    // DRIVE_SHANK vient avec, et n'est pas un ornement : une cuisse projetee
    // plus haut sans flexion de plus donne une jambe TENDUE devant — un coup
    // de pied, pas un genou. Le tibia doit rester pendant sous le genou, comme
    // il l'est sur toutes les photos de sortie de blocs.
    //
    // REGLES A L'OEIL, sur le monde fige a trois metres du depart et a la
    // phase « genou haut » du cycle : a 0,30 la cuisse gagnait douze degres —
    // reel mais discret — a 0,55 elle en gagne vingt-deux, et c'est la que la
    // posture devient celle d'une sortie de blocs. Ce sont deux nombres, et
    // ils se remontent ou se baissent sans rien toucher d'autre.
    DRIVE_FRONT: 0.55,        // gain de cuisse sur la seule part avant
    DRIVE_SHANK: 0.50,        // et le repli de tibia qui l'accompagne
    // LA LIGNE DE POUSSEE : cheville, genou, bassin, epaules sur UNE DROITE.
    //
    // C'est la photo de toute sortie de blocs, et le jeu la cassait a la
    // hanche. Le rig tient le buste vertical et incline TOUT le corps de
    // `drivePitch` au dessin : une jambe posee dans l'axe du buste y devient
    // donc, apres rotation, une jambe qui part vers l'arriere-bas dans le
    // prolongement exact du tronc — la droite cherchee. Or a la phase de
    // poussee la table met le tibia a 0,66 rad de cet axe (cuisse -0,50,
    // genou -0,16) : ajoutes aux 0,62 rad du buste, cela faisait une jambe
    // couchee a 73 degres sous un tronc a 35, c'est-a-dire un angle marque a
    // la hanche la ou il ne doit y en avoir aucun.
    //
    // On ramene donc la jambe ARRIERE vers l'axe du corps, d'autant plus
    // qu'elle est loin derriere et qu'on sort des blocs. A 1 la ligne serait
    // parfaitement droite ; on en garde un dixieme de cassure, parce qu'une
    // articulation qui atteint exactement sa butee ne ressemble a rien de
    // vivant.
    DRIVE_LIGNE: 0.90,
    // L'AGRESSIVITE DE LA TRANSITION, entre la poussee et la pleine vitesse.
    //
    // Entre DRIVE_END et TRANS_END le coureur se redresse. Le jeu n'y jouait
    // rien de particulier : l'amplitude de sortie s'eteignait, celle de la
    // vitesse montait, et la somme des deux passait sans accident. C'est
    // pourtant la que se joue le moment le plus violent d'un cent metres —
    // celui ou l'on arrache la vitesse en attaquant le sol, talon claque sous
    // la fesse, bras qui tirent.
    //
    // Une cloche, donc : nulle a quinze metres, pleine a vingt-sept, nulle a
    // quarante. Elle ne se superpose pas a la sortie de blocs, elle la releve
    // — sans quoi les deux additionnees donneraient une foulee de dessin
    // anime sur les vingt premiers metres.
    TRANSIT_AMPL: 0.22,       // amplitude de cuisse en plus, au sommet
    TRANSIT_TALON: 0.55,      // et le talon qui remonte sous la fesse
    TRANSIT_ARM: 0.30,        // les bras qui tirent avec
    // La reference qui fait le « loin derriere » : l'extension arriere la plus
    // marquee des tables de foulee (profil `power`, cuisse a -0,64).
    DRIVE_ARRIERE: 0.64,
    // LE REPLI DU GENOU AU TALON-FESSE, POUR TOUS (« cycle arriere trop importante », puis « reduit »,
    // l'auteur, 20/11/2026) : mesure en 3D, le genou s'y fermait a 1-10 degres (repli de ~4,1 rad : le
    // tibia traversait la cuisse). Le repli est donc BORNE, en douceur : intact jusqu'a REPLI_LIBRE,
    // jamais au-dela de REPLI_MAX (2,6 rad : un genou ferme a ~31 degres, celui d'un sprinteur). Une
    // borne et pas un facteur : un facteur abaissait aussi le pied qui revient, et a la pose du pied
    // (canon, powell) la jambe en l'air descendait sous celle d'appui (tools/haies-rendu-test.mjs).
    REPLI_LIBRE: 2.2,
    REPLI_MAX: 2.6,
    // temps de reaction : 0,100 s est le plancher legal, l'elite tourne
    // autour de 0,13 s, au-dela de 0,30 s il n'y a plus rien a gagner
    REACT_BEST: 0.12,
    REACT_WINDOW: 0.32,
    REACT_BONUS: 1.35,        // m/s offerts sur une reaction parfaite
    FALSE_START_FREEZE: 0.28, // blocage si on part avant le signal
    // Transition : la cadence doit monter pendant la poussee. On compare les
    // MEDIANES des deux moities de la phase, pas trois appuis contre trois.
    //
    // Mesure a l'appui : avec trois contre trois, vingt millisecondes d'ecart
    // sur le depart faisaient passer la reussite de 227/300 a 39/300 — le
    // bruit du doigt decidait a la place du joueur. Sur les medianes de
    // moities, taper a fond plafonne a 1,082 et la moindre montee demarre a
    // 1,094 : la separation est franche, la note cesse d'etre un pile ou face.
    TRANS_GOOD: 1.09,
    TRANS_PERFECT: 1.20,
    // Plancher de cadence sur la seconde moitie. Sans lui, le chemin le plus
    // facile vers la note parfaite etait de trainer expres sur les premiers
    // appuis — ratio 3,76, le double d'une vraie montee en puissance.
    // --- relais : la zone de lancement et le passage de temoin ----------
    // Le receveur ne part pas arrete : il dispose de 30 metres pour se lancer,
    // et le temoin change de main quelque part dans cette zone. C'est ce qui
    // rend un relais plus rapide que quatre 100 m mis bout a bout — un depart
    // arrete coute 1,11 s, mesure sur cette physique.
    RELAY_LAUNCH: 30.0,
    // Le passage se joue a deux : le donneur et le receveur touchent au meme
    // instant. L'ecart entre les deux touches, mesure sur l'horloge commune de
    // la salle, donne la note. Les fenetres tiennent compte de ce que la
    // synchronisation d'horloge laisse d'incertitude — moins de 15 ms mesures
    // sur l'infrastructure reelle — et de la variabilite humaine, qui est
    // l'ordre de grandeur dominant.
    RELAY_SYNC_PERFECT: 0.070,
    RELAY_SYNC_GOOD: 0.180,
    // Effets, dans l'ordre rate / bon / parfait.
    //
    // Ils portent A LA FOIS sur le plafond de vitesse et sur le freinage, et
    // pour toute la duree du relais. C'est la mesure qui l'impose : la vitesse
    // tenue vaut BOOST / (1 - exp(-DRAG x cadence)), plafonnee par maxSpeed.
    // Un joueur a cadence lente est limite par le freinage et ne sent pas le
    // plafond ; un joueur rapide tape dans le plafond et ne sent pas le
    // freinage. N'agir que sur l'un des deux ne toucherait que la moitie des
    // joueurs. Agir seulement au moment de la passe ne toucherait personne :
    // sur 100 m le coureur reaccelere, et toute correction ponctuelle se
    // dissout — c'est la raison pour laquelle l'effet dure.
    RELAY_PASS_VMAX: [0.940, 1.000, 1.045],
    RELAY_PASS_DRAG: [1.080, 1.000, 0.930],
    RELAY_PASS_BOOST: [0, 0.20, 0.45],
    RELAY_PASS_KEEP: [0.60, 1.00, 1.00],   // part de la vitesse de lancement gardee
    RELAY_PASS_FREEZE: [0.15, 0, 0],       // le temoin echappe des mains
    // Le lieu du passage ne se negocie pas : hors de la zone, avant la zone,
    // ou temoin lache — l'equipe est eliminee. Il n'y a donc pas de bareme
    // pour un passage mal place, seulement pour un passage mal synchronise.
    // C'est la regle de l'athletisme, et elle change la nature du mode : on
    // n'y perd pas des secondes, on y perd la course.
    // L'effet couvre tout le relais : au-dela de la duree d'une portion, la
    // valeur exacte n'a plus d'importance.
    RELAY_EFFECT_TIME: 30.0,

    TRANS_FLOOR: 0.125,
    TRANS_MIN_PRESS: 8,
    TRANS_BOOST: [0, 0.26, 0.55],   // impulsion immediate, selon la note
    TRANS_DRAG: [1.0, 0.88, 0.78],  // freinage allege pendant TRANS_TIME
    TRANS_TIME: [0, 2.2, 3.0],
    // Une transition reussie ne donne pas seulement un coup d'accelerateur :
    // elle fixe la vitesse maximale tenue jusqu'a l'arrivee. C'est la que se
    // joue l'essentiel du gain, de l'ordre du dixieme de seconde.
    //
    // Releve juste assez pour que jouer la transition rapporte vraiment :
    // avec l'imprecision reelle du doigt, l'ancienne valeur la rendait
    // legerement perdante (-0,025 s), donc decorative.
    TRANS_VMAX: [1.0, 1.018, 1.042],

    // --- morphologie ---------------------------------------------------
    MODEL_H: 1.72,
    MIN_H: 1.60,
    MAX_H: 2.00,

    // --- piste ----------------------------------------------------------
    // Cotes officielles World Athletics, piste standard de 400 m. Le detail
    // et les sources sont dans docs/piste-athletisme.md.
    LANE_W: 1.22,
    LANE_COUNT: 8,
    // La corde : le bord interieur de la piste, la ou se pose la bordure.
    // Ce n'est PAS la ligne sur laquelle on mesure les 400 m — celle-la
    // passe trente centimetres plus loin, et c'est elle qui vaut 400,00 m
    // (2 x 84,39 + 2 pi x 36,80 = 400,00).
    R1: 36.50,
    // Ligne de mesure. Trente centimetres de la corde au couloir 1, parce
    // qu'une bordure physique ecarte le coureur ; vingt centimetres de la
    // ligne peinte pour les autres couloirs, ou il n'y a rien a eviter.
    // C'est la trajectoire qu'un coureur suit reellement, donc celle que
    // l'on fait suivre a nos coureurs.
    MES_1: 0.30,
    MES_N: 0.20,
    RUNOUT: 26.0
  };

  // LE CASSE (l'auteur, 09/11 : « en fin de course glisse les deux pouces vers l'exterieur pour casser sur la ligne ;
  // si tu casses trop tot tu perds en vitesse, si ton casse est parfait tu gagnes quelques centiemes »).
  // LA REGLE (World Athletics, TR 18.2 et TR 19.2, relue le 09/11/2026 dans l'edition 2024) : l'ordre d'arrivee et le
  // chrono se prennent quand le TORSE — ni la tete, ni le cou, ni les bras, ni les jambes — atteint le plan vertical du
  // bord de la ligne le plus proche du depart. Projeter la poitrine fait franchir la ligne avant les hanches.
  // LE MOMENT (avis d'entraineurs, aucune mesure publiee trouvee) : sur la derniere foulee, « sur la ligne » (Ato Boldon,
  // ESPN) ; beaucoup cassent un metre ou deux trop tot, et un casse trop tot fait decelerer. Aucune etude ne chiffre le
  // gain ni la perte : ce qui suit est un reglage de jeu. La poitrine : un buste de 0,5 m qui passe de 10° a 45° vers
  // l'avant avance de 0,5 x (sin 45° - sin 10°) = 0,27 m ; 0,30 m ici, soit 0,03 s a 10 m/s au mieux.
  // Le moteur juge la ligne sur `d + avanceCasse` (Runner.stepPlayer) ; pendant le geste on ne pousse presque plus.
  const CASSE = {
    avance: 0.30,      // m : la poitrine devant les hanches, casse plein
    monte: 0.16,       // s : jusqu'au casse plein
    tient: 0.12,       // s : tenu
    releve: 0.32,      // s : le buste se redresse si la ligne n'est pas passee
    frein: 1.0,        // m/s² de plus, penche : on ne court plus, on tombe en avant
    freinReleve: 4.0,  // m/s² de plus en se redressant : le rythme est casse
    pousse: 0.6,       // ce qui reste de la poussee d'un appui pendant le geste
    zone: 20,          // m : les derniers metres ou le geste se lit
    plein: 0.85,       // part de l'avance, sur la ligne, qui fait un casse parfait (s'il fait gagner)
    bon: 0.003,        // s gagnees qui font encore un bon casse
    consigne: 12,      // m : la consigne du geste s'affiche (engine.ts, consigneDuGeste)
  };
  const lisseCasse = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  /** L'avance de la poitrine, `tau` secondes apres le debut du casse (0 avant, 0 une fois redresse). */
  function avanceCasse(tau) {
    if (!(tau >= 0)) return 0;
    const K = CASSE;
    if (tau < K.monte) return K.avance * lisseCasse(tau / K.monte);
    if (tau < K.monte + K.tient) return K.avance;
    return K.avance * (1 - lisseCasse((tau - K.monte - K.tient) / K.releve));
  }
  const DUREE_CASSE = CASSE.monte + CASSE.tient + CASSE.releve;
  // l'adversaire qui prend un coup de coude (stepAI) : la part de son allure qu'il perd le temps de se retablir
  const RETARD = { vitesse: 0.35 };
  // LES DEUX GESTES DANS LE RIG (pose) : angles absolus, 0 vers le bas, positif vers l'avant ; le buste negatif vers
  // l'avant. Le casse couche le buste a pres de 50° et jette les deux bras en arriere ; le coup de coude plie le bras du
  // cote du voisin et l'ecarte du corps (roulis, en radians, ajoute a `rouleBras` ; mesure a l'image le 09/11 : dans la
  // chaine du bras, `side x roulis` positif ecarte le coude du corps).
  const CASSE_POSE = { buste: -0.85, bras: -1.1, avBras: -0.75 };
  const COUDE_POSE = { bras: -0.25, avBras: 1.25, roule: 1.05, rouleAv: 0.6 };

  // LES RECORDS DU MONDE MASCULINS, PLAFOND DE CHAQUE EPREUVE (l'auteur, 28/10 : « plafonne les temps des 60 m en
  // salle, 100 m, 200 m, 400 m, 200 m et 400 m en salle a leurs records du monde respectifs chez les hommes ») :
  // personne — joueur ni adversaire — ne court plus vite. Verifies le 28/10/2026 : 60 m salle 6,34 (Coleman 2018),
  // 100 m 9,58 et 200 m 19,19 (Bolt 2009), 400 m 43,03 (van Niekerk 2016), 200 m salle 19,92 (Fredericks 1996),
  // 400 m salle 44,49 (Morales Williams 2024).
  // LES HAIES AUSSI (l'auteur, 02/11 : « calibre comme sur Sprinter ») — verifies le 02/11/2026 : 100 m haies 12,09
  // (Masai Russell, Zurich, 27/08/2026), 110 m haies 12,80 (Aries Merritt 2012), 400 m haies 45,80 (Alison Dos Santos,
  // Zurich, 27/08/2026) ; en salle, 60 m haies 7,27 (Grant Holloway 2024) et 7,65 (Devynne Charlton 2024 et 2026).
  const RECORDS_DU_MONDE = { '60': 6.34, '100': 9.58, '200': 19.19, '400': 43.03, '200s': 19.92, '400s': 44.49,
                             '100h': 12.09, '110h': 12.80, '400h': 45.80, '60h': 7.27, '60hf': 7.65 };
  // L'ALLURE DU JOUEUR, part de la vitesse et de la poussee du moteur d'avant (l'auteur, 29/10 : « meme niveau de
  // difficulte » que pour le chrono le plus rapide faisable dans le jeu public) : la limite de ce moteur — depart et
  // transition parfaits, cadence sans fin — valait 4,81 / 7,90 / 16,15 / 33,47 / 16,16 / 33,55 s ; ramenee ici
  // pile sur le record. Le meilleur reel du classement (8,16 s au 100 m) donne desormais ~9,9 s.
  // TEST 3D (l'auteur, 29/10 : « applique pour toutes les courses ») : 39 appuis/s, depart et transition parfaits,
  // donnent pile le record sur le plat ; valeurs de main : 0,7533 / 0,8219 / 0,8406 / 0,7772 / 0,8082 / 0,752.
  // Recalculer avec tools/records-du-monde-test.mjs si BOOST, DRAG ou un maxSpeed change.
  // Aux haies, la limite se mesure appel et ciseau du joueur compris (tools/records-du-monde-test.mjs) : elle bouge
  // d'un dixieme selon l'instant de la premiere frappe, on vise donc la ligne qui passe au milieu de ce bruit.
  const ALLURE_DU_JOUEUR = { '60': 0.7816, '100': 0.8455, '200': 0.8571, '400': 0.7887, '200s': 0.8253, '400s': 0.764,
                             '100h': 0.777, '110h': 0.811, '400h': 0.821, '60h': 0.788, '60hf': 0.734,
                             // le relais (l'auteur, 07/11 : « comme sur les autres courses ») : l'allure du 100 m, un relayeur sprinte ;
                             // a 20 appuis/s il finit a +6,5 % du record (36,84), le 100 m a +6,3 % du sien.
                             '4x100': 0.8219 };
  // ET LES ADVERSAIRES SUIVENT (l'auteur, 29/10 : « meme conversion ») : les plateaux, chronos fixes et plateaux de
  // la carriere restent ecrits dans l'echelle d'avant ; leur temps tire est multiplie par ce que l'allure fait au
  // joueur a 17 appuis/s (x1,19 a x1,21 de 8 a 40 appuis/s au 100 m) — chaque course garde sa difficulte.
  const CONVERSION_ADVERSAIRES = { '60': 1.244, '100': 1.169, '200': 1.160, '400': 1.263, '200s': 1.201, '400s': 1.300,
                                   '100h': 1.282, '110h': 1.234, '400h': 1.220, '60h': 1.272, '60hf': 1.363 };

  // Trois epreuves. Le 100 m est le cas particulier sans virage ; le 400 m
  // est un tour complet de piste (deux virages, deux lignes droites).
  const RACES = {
    '100': {
      key: '100', label: '100 METRES', sub: 'la ligne droite',
      arc: 0, straight: 100, maxSpeed: 12.435, best: 9.10,
      // Le dernier rang est la finale ZEZE. Il ne se lit pas comme les
      // autres : c'est le seul ou l'adversaire court plus vite que le joueur
      // ne peut le faire en tapant a dix appuis par seconde. Mesure sur cette
      // physique, avec une alternance parfaite et sans faux pas : 10,25 s a
      // huit appuis par seconde, 9,22 s a dix, 8,87 s a treize, 8,61 s a
      // dix-sept. Battre le meilleur ZEZE demande donc d'y tenir treize a
      // quatorze appuis, ce qui est le geste d'un joueur qui s'entraine.
      ranges: [[12.50, 15.00], [11.20, 12.50], [10.00, 10.50],
               [9.58, 10.00], [9.58, 9.85], [8.75, 9.00]]
    },
    '200': {
      key: '200', label: '200 METRES', sub: 'virage et ligne droite',
      arc: 115.61, straight: 84.39, maxSpeed: 12.021, best: 18.20,
      // Meme mesure sur le tour partiel : 19,47 s a huit appuis par seconde,
      // 18,13 s a dix, 17,74 s a treize. Le meilleur ZEZE passe donc d'un
      // cheveu sous ce que treize appuis donnent.
      ranges: [[25.00, 30.00], [22.40, 25.00], [20.00, 21.00],
               [19.16, 20.00], [19.16, 19.70], [17.75, 18.00]]
    },
    // Le relais emprunte la geometrie du 400 m — un tour de piste — mais se
    // court en quatre portions de cent metres. La vitesse de pointe est celle
    // du 100 m : un relayeur sprinte, il ne gere pas un tour.
    '4x100': {
      key: '4x100', label: '4 x 100 METRES', sub: 'le relais',
      fullLap: true, relay: true, legs: 4, legLength: 100,
      arc: 115.61, straight: 84.39, maxSpeed: 12.435, best: 36.84,
      ranges: [[50.00, 60.00], [45.00, 50.00], [40.00, 44.00],
               [38.00, 40.00], [37.20, 38.00], [36.84, 37.60]]
    },
    '400': {
      key: '400', label: '400 METRES', sub: 'un tour de piste', fullLap: true,
      arc: 115.61, straight: 84.39, maxSpeed: 11.536, best: 36.90,
      // Le tour complet pardonne davantage : 37,92 s a huit appuis par
      // seconde, 36,88 s a dix, 36,37 s a treize. Le meilleur ZEZE reste
      // devant un joueur a dix appuis, et derriere un joueur a treize.
      ranges: [[55.00, 60.00], [49.00, 55.00], [44.50, 49.00],
               [43.50, 44.50], [43.18, 43.50], [36.70, 37.00]]
    }
  };

  // pool : carnation du plateau. 'divers' pour les etapes locales,
  // 'sprint' pour le mondial, les Jeux mondiaux et la finale ZEZE.
  // CHAQUE ETAPE GARDE SON STADE.
  //
  // Les quatre premieres sont passees un temps sur `mondiaux`, le stade du
  // one shot, pour que la carriere ne commence pas dans le decor le plus
  // pauvre. Le resultat n'etait pas celui qu'on cherchait : cinq etapes sur
  // six dans le meme stade bleu, et la traversee du championnat ne racontait
  // plus rien. On revient donc a l'echelle d'origine — la qualite d'un stade
  // se travaille dans son theme, pas en les remplacant les uns par les
  // autres.
  const LEVELS = [
    { name: 'Competition scolaire', theme: 'day', pool: 'divers',
      names: ['Paul Martin', 'Leo Dubois', 'Noah Petit', 'Enzo Roy',
              'Nathan Blanc', 'Lina Fontaine', 'Rayan Girard'] },
    { name: 'Niveau regional', theme: 'day', pool: 'divers',
      names: ['Karim Faure', 'Yanis Perrin', 'Bilal Moreau', 'Malik Simon',
              'Idris Laurent', 'Ana Ferreira', 'Souleymane Garcia'] },
    { name: 'Niveau national', theme: 'day', pool: 'divers',
      names: ['Vince Rapido', 'Max Eclair', 'Eddie Foudre', 'Timo Flash',
              'Ken Turbo', 'Dan Sonic', 'Lea Comet'] },
    { name: 'Championnat du monde', theme: 'day', pool: 'sprint',
      names: ['Erik Rocket', 'Ivan Blitz', 'Otto Rush', 'Sven Dash',
              'Lars Zoom', 'Nils Storm', 'Freya Comet'] },
    // « 0.Games » : le nom de l'etape, dans les deux langues. Il ne traduit
    // rien et ne se traduit pas — c'est un nom propre, pose la ou le terme
    // olympique ne peut pas l'etre (article L141-5 du code du sport, voir
    // juridique/lettre-scellee.html annexe E). La cle du theme reste
    // `mondiaux` : elle est interne au moteur et ne s'affiche nulle part.
    { name: '0.Games', theme: 'mondiaux', pool: 'sprint',
      names: ['Blaze Kade', 'Jett Cruz', 'Rex Solar', 'Kai Volt',
              'Ash Comet', 'Neo Flash', 'Ray Quick'] },
    { name: 'Inter galactique', theme: 'cosmos', pool: 'sprint',
      names: ['Benbezi ZEZE', 'Ryan ZEZE', 'Mickeal ZEZE', 'Greta ZEZE',
              'Herman ZEZE', 'Ervie ZEZE', 'Victoire ZEZE'] }
  ];

  // ------------------------------------------------------- stades hors serie
  //
  // Un stade qui n'est pas une etape du championnat. La difference n'est pas
  // cosmetique : les six etapes ci-dessus forment une echelle — on monte de la
  // cour d'ecole a l'intergalactique — et y accrocher un septieme barreau
  // reviendrait a dire que la finale ZEZE n'est plus la fin. Celui-ci est un
  // LIEU, qu'on choisit pour y courir une epreuve, et le championnat l'ignore.
  //
  // Il porte donc son plateau avec lui, au lieu d'ajouter une septieme entree
  // aux `ranges` de chaque epreuve : ces tableaux-la sont alignes sur les six
  // etapes, et une entree de plus y ferait croire a une etape de plus.
  //
  // La Riviera est un meeting d'ete au bord de l'eau : le plateau est fort,
  // d'un cheveu sous la finale olympique, mais on n'y elimine personne.
  const STADES_HORS_SERIE = [
    // LE STADE DU DANUBE — l'edition speciale, ouverte a tout le monde.
    //
    // Elle sort pendant qu'une grande reunion d'athletisme se court pour de
    // vrai au bord de ce fleuve. Ce stade-ci en prend les COULEURS, et rien
    // d'autre : la piste terre cuite, le liseret d'ocre qui l'entoure, la
    // couronne d'acier blanc posee au-dessus des gradins, et le
    // rouge-blanc-vert du pays sur les panneaux.
    //
    // CE QU'IL NE PREND PAS, ET POURQUOI C'EST ECRIT ICI. Ni le nom de la
    // competition, ni celui du stade, ni son embleme, ni un seul athlete reel
    // sur la ligne de depart. Une teinte ne s'accapare pas ; un nom depose,
    // si — et une reprise de nom est la seule chose, dans tout ce fichier,
    // qui puisse valoir une lettre d'avocat. Les sept noms ci-dessous sont
    // inventes, comme partout ailleurs dans le jeu. Voir
    // juridique/edition-danube.md, qui tient la liste de ce qu'on s'interdit.
    //
    // `ouvert` LE DISTINGUE DES DEUX AUTRES. La Riviera et les Trois Soleils
    // n'existent que sur le canal de test ; celui-ci part dans la version
    // publique, sinon il n'y a pas d'edition speciale — juste un stade que
    // personne ne peut atteindre.
    //
    // LE PLATEAU EST CELUI D'UNE FINALE SUR INVITATION : sept coureurs entre
    // 9,55 et 9,88 au 100 m. Au-dessus du championnat du monde, sous la
    // finale olympique, et tres loin sous les ZEZE — l'echelle du
    // championnat reste ce qu'elle etait.
    { cle: 'danube', name: 'Stade du Danube', theme: 'danube',
      pool: 'sprint',
      horsSerie: true,
      ouvert: true,
      // Une finale sur invitation remplit un stade : les gradins sont pleins,
      // juste sous la finale intergalactique.
      foule: 0.97,
      plateau: { '100': [9.55, 9.88], '200': [19.25, 19.92],
                 '400': [43.15, 44.10], '4x100': [37.35, 38.30] },
      names: ['Zoltan Arrow', 'Bela Volt', 'Marko Surge', 'Gabor Onyx',
              'Levente Spark', 'Emese Vega', 'Dorka Swift'] },

    // LE CIMETIERE MUNICIPAL — la nuit du molosse.
    //
    // L'edition limitee d'Halloween. Elle vient APRES le Danube et AVANT les
    // deux stades du canal de test, parce que l'ordre de cette liste est un
    // contrat : un stade ouvert qui passerait derriere un stade ferme prendrait
    // un index different selon le canal, et le classement public annoncerait
    // un lieu que personne n'a couru (voir le commentaire de la boucle qui
    // remplit LEVELS, dans sprinter-app.js).
    //
    // CE STADE NE SE COURT PAS COMME LES AUTRES, ET POURTANT IL EST ORDINAIRE
    // ICI. Le molosse, le compte a rebours, la morsure : rien de tout cela
    // n'est dans cette entree, et c'est voulu — le moteur pose une piste et
    // sept adversaires, le reste se greffe par-dessus (game/halloween.ts),
    // exactement comme les haies se greffent sur une course plate. Un stade qui
    // porterait sa propre regle serait un stade qu'on ne peut plus ouvrir sans
    // relire le moteur.
    //
    // LE PLATEAU EST CELUI D'UNE COURSE QU'ON NE REGARDE PAS. Sept coureurs
    // entre 10,40 et 11,60 au 100 m — le niveau national, pas davantage. Ils
    // sont la pour peupler les couloirs, et la nuit se joue contre le chien :
    // un plateau mondial aurait mis un second enjeu dans une course qui n'en
    // supporte qu'un, et le joueur aurait perdu contre le chien en croyant
    // avoir perdu contre eux.
    //
    // Les sept noms sont ceux d'un cortege, et ils sont inventes comme partout
    // ailleurs dans le jeu.
    { cle: 'cimetiere', name: 'Cimetiere municipal', theme: 'halloween',
      pool: 'divers',
      horsSerie: true,
      ouvert: true,
      // Un cimetiere la nuit n'est pas un stade plein. Les gradins sont
      // clairsemes, et ce qui s'y tient n'est pas venu pour applaudir.
      foule: 0.34,
      // Les cinq traces de la nuit ont leur plateau ici : `buildLevel` lit
      // `lvl.plateau[R.key]` pour un stade hors serie, et une clef manquante
      // fait tomber la construction de la course. Les sept du cortege courent
      // au niveau national, pas plus : la nuit se joue contre le chien, et un
      // plateau mondial aurait mis un second enjeu dans une course qui n'en
      // supporte qu'un.
      plateau: { '100': [10.40, 11.60], '200': [21.00, 23.00],
                 '400': [47.00, 52.00], '4x100': [41.00, 45.00],
                 'nuit-100': [10.40, 11.60], 'nuit-100v': [10.60, 11.80],
                 'nuit-200': [21.00, 23.00], 'nuit-300': [32.00, 35.00],
                 'nuit-400': [47.00, 52.00] },
      names: ['Igor Tombal', 'Vlad Crampon', 'Morgue Belfort', 'Cyprien Caveau',
              'Osselet Marchand', 'Lilith Corbeau', 'Nosfera Toussaint'] },

    // LE CHAMP-DE-MARS — la course hors stade du premier championnat de
    // France. Une piste tricolore posee dans les parterres, la tour au bout.
    //
    // RESERVE, ET PAS FERME. Il part dans la version publique — sans quoi le
    // championnat ne pourrait pas s'y rejouer — mais n'apparait dans aucune
    // liste qu'un joueur puisse choisir : `reserve` le retire du choix du lieu
    // en ONE SHOT (ModePanels.tsx) hors canal de test. C'est l'edition qui
    // l'appelle, par le lieu que le serveur lui donne (LIEUX,
    // worker/src/championnats-config.js) : le premier Championnat de France,
    // et lui seul. Sur le canal de test il reste un lieu comme les autres.
    //
    // Il vient donc AVEC LES OUVERTS, juste apres le cimetiere et avant les
    // deux stades du canal de test : l'index d'un lieu doit dire la meme chose
    // sur les deux canaux (voir le commentaire de la boucle qui remplit
    // LEVELS, dans sprinter-app.js).
    //
    // LE PLATEAU EST CELUI D'UNE FINALE NATIONALE : sept coureurs entre 9,95
    // et 10,35 au 100 m, sous le championnat du monde.
    { cle: 'champdemars', name: 'Champ-de-Mars', theme: 'champdemars',
      pool: 'divers',
      horsSerie: true,
      ouvert: true,
      reserve: true,
      // Du monde le long des barrieres et une tribune provisoire pleine.
      foule: 0.9,
      plateau: { '100': [9.95, 10.35], '200': [20.05, 20.80],
                 '400': [44.90, 46.20], '4x100': [38.40, 39.40] },
      names: ['Mathis Duval', 'Yanis Moreau', 'Theo Garnier', 'Enzo Delmas',
              'Nolan Vasseur', 'Lucas Morvan', 'Ilyes Barthe'] },

    // LE STADE COUVERT JESSE OWENS, VAL-DE-REUIL (26/10). La piste couverte (piste-salle.js,
    // salle-3d.ts) : on n'y court que ses epreuves, 60 m, 200 m et 400 m en salle — le menu ne
    // propose qu'elles quand ce stade est choisi (ModePanels). « Le stade n'apparait pas, la
    // distance 60 m non plus » (l'auteur, 26/10) : il manquait ici. Le plateau est celui de
    // l'avant-derniere etape (les France U18-U20 s'y courent).
    // OUVERT A TOUT LE MONDE AVEC LA 3D (l'auteur, 29/10) : remonte avec les stades ouverts, juste apres
    // le Champ-de-Mars, pour que son index soit le meme sur les deux canaux (voir le contrat plus haut).
    { cle: 'salle', name: 'Stade couvert Jesse Owens', theme: 'salle',
      pool: 'sprint',
      horsSerie: true,
      ouvert: true,
      // ... mais cache du menu jusqu'a la sortie de la 3D (canal.ts, TROIS_D_OUVERTE ; ModePanels.tsx) :
      // il garde son index, la piste couverte n'existe qu'en 3D
      avecLa3D: true,
      salle: true,
      noms: ['Stade couvert Jesse Owens', 'Jesse Owens Indoor Stadium'],
      foule: 0.8,
      plateau: { '60': [6.50, 6.65], '200s': [19.54, 20.09], '400s': [43.83, 44.15],
                 // le 60 m haies, hommes et femmes (game/haies.js) : la meme avant-derniere etape
                 '60h': [7.20, 7.29], '60hf': [7.01, 7.35] },
      names: ['Hugo Lemaire', 'Yanis Bertin', 'Lucas Ferrand', 'Noam Diallo',
              'Theo Marchal', 'Ilan Rousseau', 'Sacha Morel'] },

    // LE VILLAGE DE L'ETOILE — l'evenement de Noel 2026 (15/11, « creer un stade dedie a
    // l'evenement »). La place du Marche de l'histoire (docs/NOEL_HISTOIRE.md) : le grand
    // sapin au milieu, la neige, les guirlandes (noel-3d.ts).
    //
    // AVEC LES OUVERTS, JUSTE APRES LA SALLE : aucun index public ne bouge (voir le contrat
    // de la boucle qui remplit LEVELS, sprinter-app.js). RESERVE comme le Champ-de-Mars : il
    // part dans la version publique, mais c'est le mode Noel qui l'appelle (game/noel.ts) ;
    // il n'apparait dans le choix du lieu que sur le canal de test.
    //
    // Le 60 m est l'epreuve de la bataille de boules de neige : son plateau est ici, une
    // clef manquante ferait tomber la construction de la course.
    { cle: 'noel', name: "Village de l'Etoile", theme: 'noel',
      pool: 'sprint',
      horsSerie: true,
      ouvert: true,
      reserve: true,
      noms: ["Village de l'Étoile", 'Star Village'],
      foule: 0.9,
      plateau: { '60': [6.55, 6.85], '100': [10.15, 10.60], '200': [20.50, 21.50],
                 '400': [45.80, 47.80], '4x100': [39.20, 40.60] },
      // le Pere Noel est au depart (VEDETTES) : il court ici, et il va vite
      names: ['Père Noël', 'Noe Fabre', 'Awa Diarra', 'Leon Sapin',
              'Yuki Tanaka', 'Nael Givry', 'Ines Benali'] },

    // LE DEFI AUREL MANGA — l'evenement qui annonce Hurdlers.
    //
    // Un 110 m haies contre un vrai hurdleur de l'equipe de France, qui a
    // donne son accord pour y courir sous son nom (voir VEDETTES). Le battre
    // debloque son skin (game/vedettes.ts, game/vestiaire.ts).
    //
    // UN EVENEMENT, PAS UN LIEU. `evenement` le retire de tout choix du lieu :
    // on n'y entre que par sa banniere, et on n'y court que le 110 m haies.
    // Le plateau porte quand meme toutes les epreuves — une clef manquante
    // fait tomber la construction de la course, et un index voyage (un defi
    // enregistre, une revanche) plus loin qu'on ne l'imagine.
    //
    // FERME, ET DEJA A SA PLACE. Il vient juste apres les stades ouverts et
    // avant ceux du canal de test : l'ouvrir a tout le monde se reduira a
    // passer `ouvert` a true (et DEFI_VEDETTE_OUVERT, dans canal.ts), sans
    // rien deplacer — l'index qu'il a sur le canal de test sera celui qu'il
    // aura en public. Voir le commentaire de la boucle qui remplit LEVELS,
    // dans sprinter-app.js, et LEVEL_NAMES dans sprinter-i18n.js.
    //
    // LE PLATEAU LAISSE LE DUEL AU MILIEU. Aurel court au couloir 5, juste a
    // droite du joueur (quatrieme nom : les trois premiers prennent les
    // couloirs 1 a 3, le joueur le 4). Son chrono ne se tire pas : il est
    // FIXE, dans `cibles`, pour que « battre Aurel Manga » veuille dire la
    // meme chose a chaque tentative et pour tout le monde. Les six autres
    // courent une demi-seconde derriere lui : ils peuplent une finale, ils ne
    // la jouent pas.
    //
    // 11,80 s AU 110 m HAIES (03/10, a la demande de l'auteur ; c'etait
    // 12,45, puis 12,20 le meme jour). Sur l'echelle du jeu (PLATEAUX,
    // game/haies.js), c'est entre les ZEZE (11,30-11,45) et les Jeux mondiaux
    // (12,75-12,90) depuis le bareme du 29 septembre 2026. Mesure sur le vrai
    // moteur avec l'appel du joueur, doigt irregulier : 12,65 s a neuf
    // frappes, 12,30 a dix, 11,50 a onze — il faut donc pres de onze frappes
    // par seconde ET des haies bien prises.
    //
    // IL COURT L'UNE DE SES TROIS COURSES, comme Meba-Mickael (03/10, « mets
    // les 3 types de courses comme Mickael ») : `allure: 'canon'` sur son
    // look, et STYLES_CANON tire le canon, le finisseur ou le regulier a
    // chaque tentative. Le chrono tombe pile dans les trois.
    //
    // IL SE COURT AU STADE JEAN-DELBERT, A MONTREUIL — celui du meeting
    // international de Montreuil (theme 'montreuil', sprinter-app.js).
    { cle: 'defi-manga', name: 'Stade Jean-Delbert', theme: 'montreuil',
      pool: 'sprint',
      horsSerie: true,
      evenement: true,
      ouvert: false,
      // ENTRE DANS LEVELS AU LANCEMENT DES DEFIS (02/10, sprinter-app.js), en
      // meme temps que celui de Meba-Mickael Zeze, juste apres : sans lui,
      // l'index de l'autre ne serait plus le meme que sur le canal de test.
      // Sa banniere s'ouvre avec (03/10 : game/vedettes.ts, `lancement`), et
      // tout se referme une semaine apres.
      auLancement: true,
      // Un meeting sur une tribune de 1 400 places : bien garnie, pas une
      // enceinte de finale mondiale.
      foule: 0.8,
      plateau: { '100': [9.80, 10.20], '200': [19.80, 20.60],
                 '400': [44.20, 45.40], '4x100': [38.00, 39.00],
                 '100h': [12.00, 12.60], '110h': [12.95, 13.60],
                 '400h': [42.50, 44.00], '60h': [7.32, 7.68], '60hf': [7.44, 7.81] },
      cibles: { '110h': { 'Aurel MANGA': 11.80 } },
      names: ['Hugo Lestrade', 'Noa Berthier', 'Samuel Kane', 'Aurel MANGA',
              'Liam Ferrand', 'Yohan Serre', 'Idriss Fofana'] },

    // LE DEFI MEBA-MICKAEL ZEZE — l'evenement special du sprint, au 100 m et
    // au 200 m. Meme mecanique que celui d'Aurel Manga (game/vedettes.ts) :
    // un chrono FIXE, le couloir 5 juste a droite du joueur, et son skin a la
    // cle.
    //
    // 8,39 s AU 100 m, 17,30 s AU 200 m. Ce sont les chronos demandes, et ils
    // sont au-dela de la finale ZEZE (8,75 et 17,75). Mesure sur ce moteur,
    // doigt parfait et sans temps de reaction : 8,39 demande vingt-cinq
    // appuis par seconde tenus d'un bout a l'autre, 17,30 environ dix-neuf.
    // C'est un defi de record, pas un palier : on le sait, et c'est voulu.
    //
    // IL COURT L'UNE DE SES TROIS COURSES (STYLES_CANON) : le canon qui
    // s'erode, le finisseur qui relance a mi-course, ou le regulier — tiree a
    // chaque tentative, et la fiche ne le dit pas. Le chrono, lui, tombe pile
    // dans les trois : « le battre » veut dire « passer sous ce temps ».
    //
    // A SA PLACE DE FERME, juste apres le defi d'Aurel Manga et avant les
    // stades du canal de test : les deux defis s'ouvriront sans rien
    // deplacer (voir le contrat d'ordre dans sprinter-app.js). LEVEL_NAMES,
    // dans sprinter-i18n.js, suit le meme ordre.
    //
    // IL SE COURT AU STADE DE LA RIVIERA — le choix de Benbezi : le bord de
    // mer, le soleil, la tribune pleine d'un meeting d'ete (theme 'riviera').
    // Le stade garde son decor, pas sa musique : la city pop de la Riviera
    // (112 BPM) est faite pour qu'on n'ait pas envie de courir plus vite que
    // le soleil, et l'evenement veut l'inverse. Il porte donc SON morceau
    // (`musique`, voir raceTrack et game/musique-defi-meba.ts), au tempo des
    // ZEZE — 150 BPM —, et tant que ce morceau n'est pas la, la course joue
    // celui des ZEZE (`musiqueRepli`).
    { cle: 'defi-meba', name: 'Stade de la Riviera', theme: 'riviera',
      musique: 'defi_meba', musiqueRepli: 'race3',
      pool: 'sprint',
      horsSerie: true,
      evenement: true,
      ouvert: false,
      // OUVERT A TOUT LE MONDE LE SAMEDI 3 OCTOBRE 2026 A 21 H 30 (02/10) :
      // il entre dans LEVELS des cette heure-la (sprinter-app.js).
      auLancement: true,
      // Un meeting d'ete au bord de l'eau, un soir d'evenement : plein.
      foule: 0.95,
      plateau: { '100': [9.20, 9.60], '200': [18.60, 19.40],
                 '400': [42.80, 43.80], '4x100': [37.20, 38.00],
                 '100h': [12.00, 12.60], '110h': [12.95, 13.60],
                 '400h': [42.50, 44.00], '60h': [7.32, 7.68], '60hf': [7.44, 7.81] },
      cibles: { '100': { 'Méba-Mickael ZÉZÉ': 8.39 },
                '200': { 'Méba-Mickael ZÉZÉ': 17.30 } },
      names: ['Enzo Marchal', 'Kylian Brault', 'Jordan Mensah', 'Méba-Mickael ZÉZÉ',
              'Rayan Delorme', 'Tom Guerin', 'Moussa Keita'] },

    { cle: 'riviera', name: 'Stade de la Riviera', theme: 'riviera',
      pool: 'divers',
      // Ce que les ecrans lisent pour ne pas le numeroter comme une etape.
      horsSerie: true,
      // IL SE GAGNE (02/10, a la demande de l'auteur : « il faut le battre sur
      // les deux disciplines pour debloquer le stade Riviera ») : il ne se
      // choisit qu'une fois Meba-Mickael Zeze battu au 100 m ET au 200 m
      // (game/vedettes.ts, stadeDebloque ; ModePanels.tsx). Il entre dans
      // LEVELS au lancement des defis, juste apres eux : son index est celui
      // du canal de test.
      auLancement: true,
      debloque: 'meba',
      // Un meeting d'ete au bord de l'eau : gradins bien garnis, sans
      // l'affluence d'une finale mondiale.
      foule: 0.72,
      plateau: { '100': [9.62, 9.92], '200': [19.30, 19.90],
                 '400': [43.30, 44.00], '4x100': [37.60, 38.60] },
      names: ['Rick Palma', 'Sunny Marino', 'Kenji Aoyama', 'Milo Cabana',
              'Vince Corsair', 'Lisa Miramar', 'Nina Solaris'] },

    // LE STADE JEAN-DELBERT, A GAGNER (03/10, a la demande de l'auteur :
    // « pour battre Aurel debloque le stade et le skin »). Meme regle que
    // la Riviera pour Meba-Mickael : il ne se choisit en one shot qu'une fois
    // Aurel Manga battu au 110 m haies (game/vedettes.ts, stadeDebloque), et
    // il entre dans LEVELS au lancement des defis, juste apres la Riviera —
    // derniere des entrees `auLancement`, donc rien d'ouvert ne bouge. Le meme
    // stade que celui du defi, sans Aurel au couloir 5 : un lieu ou courir.
    { cle: 'montreuil', name: 'Stade Jean-Delbert', theme: 'montreuil',
      pool: 'sprint',
      horsSerie: true,
      auLancement: true,
      debloque: 'manga',
      foule: 0.8,
      plateau: { '100': [9.80, 10.20], '200': [19.80, 20.60],
                 '400': [44.20, 45.40], '4x100': [38.00, 39.00],
                 '100h': [12.00, 12.60], '110h': [12.95, 13.60],
                 '400h': [42.50, 44.00], '60h': [7.32, 7.68], '60hf': [7.44, 7.81] },
      names: ['Bastien Royer', 'Malik Sissoko', 'Thibault Carel', 'Noah Vidal',
              'Ilyes Benali', 'Quentin Morel', 'Axel Durand'] },

    // LE STADE DES TROIS SOLEILS — la planete verte des mangas de combat.
    //
    // Trois soleils, donc jamais de nuit : c'est le detail qui fait toute la
    // planete, et c'est pour lui que le ciel de ce stade est jaune-vert au
    // lieu d'etre bleu. Le reste suit — une mer d'emeraude, des aiguilles de
    // roche et leurs arches au fond, des arbres a chapeau, et un plateau de
    // sept coureurs a la peau verte et au crane nu (pool 'namek').
    //
    // Le nom affiche vit dans les traductions, pas ici (voir LEVEL_NAMES) :
    // c'est la un seul endroit a changer si l'on veut le rapprocher — ou
    // l'eloigner — de l'oeuvre qui l'inspire, ce qui, pour un jeu publie sur
    // les magasins, n'est pas une question de gout mais de droit.
    //
    // LE PLATEAU EST FORT, ET IL S'ARRETE SOUS LES ZEZE. Ces sept-la sortent
    // du 100 m entre 9,28 et 9,66 — au-dessus de la finale olympique, sous
    // la finale intergalactique. Les faire courir plus vite que les ZEZE
    // aurait donne la meme chose qu'une septieme etape : la fin du
    // championnat n'aurait plus ete la fin.
    { cle: 'namek', name: 'Stade des Trois Soleils', theme: 'namek',
      pool: 'namek',
      horsSerie: true,
      // Un tournoi qui deplace une planete entiere : gradins pleins, juste
      // sous la finale ZEZE.
      foule: 0.94,
      plateau: { '100': [9.28, 9.66], '200': [18.60, 19.20],
                 '400': [41.80, 43.00], '4x100': [37.05, 37.85] },
      // Sept noms tires des instruments de musique, comme le veut la
      // coutume de ce peuple. Ils sont inventes : aucun ne sort de l'oeuvre.
      names: ['Ocarina Kess', 'Tamtam Solo', 'Gong Mirai', 'Cymba Loro',
              'Fifre Nahon', 'Rebec Tanou', 'Sitara Vale'] },

    // LA PISTE ARC-EN-CIEL — un pont de lumiere pose dans l'espace.
    //
    // Elle doit son idee aux pistes arc-en-ciel des jeux de course, et rien
    // d'autre : ni nom, ni personnage, ni objet repris. Un arc-en-ciel, des
    // etoiles, un satellite et une fusee n'appartiennent a personne. Comme les
    // Trois Soleils, son nom affiche vit dans les traductions (LEVEL_NAMES),
    // seul endroit a toucher s'il fallait l'eloigner de ce qui l'inspire.
    //
    // FERMEE, comme la Riviera et les Trois Soleils : elle n'existe que sur le
    // canal de test, et vient donc apres eux (voir l'ordre des stades plus
    // haut). L'ouvrir, c'est lui donner `ouvert` ET la remonter avec les
    // ouverts.
    //
    // LE PLATEAU EST CELUI D'UN GRAND MEETING : sept coureurs entre 9,45 et
    // 9,80 au 100 m — au-dessus de la Riviera, sous les Trois Soleils.
    { cle: 'arcenciel', name: 'Piste Arc-en-ciel', theme: 'arcenciel',
      pool: 'sprint',
      horsSerie: true,
      // Des gradins en orbite, bien garnis : on vient de loin pour la voir.
      foule: 0.9,
      plateau: { '100': [9.45, 9.80], '200': [19.00, 19.70],
                 '400': [42.80, 43.80], '4x100': [37.30, 38.30] },
      names: ['Nova Prisma', 'Iris Solenne', 'Orion Vega', 'Lumen Arcos',
              'Stella Rivka', 'Cosmo Delaunay', 'Aurore Lys'] },

    // LE STADE D'OR — Dark Luxury (n° 11 de la planche des styles, 22/10).
    //
    // Noir profond, filets d'or, lumiere subtile : une piste laquee noire sous
    // des projecteurs chauds, des gradins de pierre noire cercles d'or. Son
    // rendu a ete cherche dans Unity (projets/Sprinter-Unity-Halloween,
    // StadeOr.cs) et valide par l'auteur avant d'entrer ici ; il est fait pour
    // la course 3D (course-3d.ts, `luxe`), le dessin 2D n'en reprend que les
    // couleurs.
    //
    // FERME, et dernier de la liste pour la meme raison que l'Arc-en-ciel.
    //
    // LE PLATEAU EST CELUI D'UNE SOIREE DE GALA : sept coureurs entre 9,50 et
    // 9,85 au 100 m.
    { cle: 'or', name: "Stade d'Or", theme: 'or',
      pool: 'sprint',
      horsSerie: true,
      // SUR LA BRANCHE DE TEST FERME 3D, il se choisit quel que soit le canal (« le
      // stade luxury n'est pas selectionnable dans le test 3D », l'auteur, 22/10).
      // Hors du canal de test il ne tombe donc pas a l'index de LEVEL_NAMES qui
      // l'attend : `noms` repose son nom a sa vraie place (sprinter-app.js).
      noms: ["Stade d'Or", 'Golden Stadium'],
      foule: 0.92,
      plateau: { '100': [9.50, 9.85], '200': [19.10, 19.80],
                 '400': [43.00, 44.00], '4x100': [37.40, 38.40] },
      names: ['Auguste Varenne', 'Celeste Moreau', 'Leandre Saint-Ange', 'Ines de Valcourt',
              'Octave Marlowe', 'Margaux Delorme', 'Felix Aurelien'] },

    // LE STADE NEON — cyberpunk (22/10). Une nuit de pluie dans une megapole : piste
    // noire mouillee, couloirs cyan, bords magenta, une ville de tours tout autour,
    // des panneaux holographiques. Cherche dans Unity (StadeCyber.cs), valide par
    // l'auteur, construit pour la course 3D (course-3d.ts, `cyber`). Ferme, dernier
    // de la liste, choisissable sur la branche de test 3D comme le Stade d'Or.
    { cle: 'cyber', name: 'Stade Neon', theme: 'cyber',
      pool: 'sprint',
      horsSerie: true,
      noms: ['Stade Néon', 'Neon Stadium'],
      foule: 0.9,
      plateau: { '100': [9.45, 9.85], '200': [19.00, 19.80],
                 '400': [42.90, 44.00], '4x100': [37.30, 38.40] },
      names: ['Kai Voltaire', 'Nyx Arden', 'Rook Calder', 'Juno Vex',
              'Axel Marrow', 'Sable Quinn', 'Orin Hale'] },

    // LA PLAGE PARADIS (22/10). « Une piste fondue au sable sur une plage paradisiaque,
    // pas de gradins : un public debout, d'autres sur une chaise, d'autres sur leurs
    // bateaux de marque BENBEZI. » Cherchee dans Unity (StadePlage.cs, quatre passes),
    // validee par l'auteur, construite pour la course 3D (plage-3d.ts). Fermee, derniere
    // de la liste, choisissable sur la branche de test 3D.
    { cle: 'plage', name: 'Plage Paradis', theme: 'plage',
      pool: 'sprint',
      horsSerie: true,
      noms: ['Plage Paradis', 'Paradise Beach'],
      foule: 0.8,
      plateau: { '100': [9.60, 9.95], '200': [19.30, 20.00],
                 '400': [43.40, 44.60], '4x100': [37.60, 38.60] },
      names: ['Kai Moana', 'Leilani Sol', 'Teva Marin', 'Ines Coral',
              'Malo Riviera', 'Nalu Ferreira', 'Sofia Lagos'] },

    // LE PALAIS ROYAL (23/10). « Un stade a l'interieur d'un chateau : la piste couleur
    // cristal, pas de gradins, des invites assis sur des chaises, d'autres a table,
    // d'autres a la mezzanine. » Cherche dans Unity (StadeChateau.cs, Galerie des Glaces,
    // valide par l'auteur), construit pour la course 3D (palais-3d.ts).
    { cle: 'palais', name: 'Palais Royal', theme: 'palais',
      pool: 'sprint',
      horsSerie: true,
      noms: ['Palais Royal', 'Royal Palace'],
      foule: 0.85,
      plateau: { '100': [9.60, 9.95], '200': [19.30, 20.00],
                 '400': [43.40, 44.60], '4x100': [37.60, 38.60] },
      names: ['Louis Beaumont', 'Adele Versant', 'Victor Lisle', 'Margaux Ormel',
              'Gaspard Roy', 'Clemence Doré', 'Hugo Fontaine'] },

    // LE STADE BERNARD AMSALEM, VAL-DE-REUIL (27/10). La piste exterieure, a cote de la halle
    // Jesse Owens : 100, 200 et 400 m en 3D (amsalem-3d.ts). « Est-ce que tu l'as aussi ajoute
    // dans le jeu ? Pour le 100 m, 200 m, 400 m en 3D » (l'auteur, 27/10). Une petite tribune :
    // un meeting regional, peu de monde.
    { cle: 'amsalem', name: 'Stade Bernard Amsalem', theme: 'amsalem',
      pool: 'sprint',
      horsSerie: true,
      noms: ['Stade Bernard Amsalem', 'Bernard Amsalem Stadium'],
      // (« le gradin est place de facon vide », l'auteur, 27/10 : a moitie, la petite tribune paraissait deserte)
      foule: 0.85,
      plateau: { '100': [10.40, 10.90], '200': [21.00, 22.20],
                 '400': [47.00, 49.50], '4x100': [40.50, 42.50] },
      names: ['Rayan Lefort', 'Mathis Carre', 'Elias Boyer', 'Nolan Petit',
              'Kylian Masson', 'Adam Guerin', 'Ethan Roche'] },

    // LE STADE BERNARD AMSALEM, EDITION CHAMPIONNAT DE FRANCE (27/10) : le meme stade, habille pour la finale du soir
    // (THEMES.amsalemFrance) ; l'edition classique, au-dessus, reste nue. Tribune pleine, plateau de finale nationale.
    { cle: 'amsalem-france', name: 'Stade Bernard Amsalem — Championnat de France', theme: 'amsalemFrance',
      pool: 'sprint',
      horsSerie: true,
      noms: ['Stade Bernard Amsalem — Championnat de France', 'Bernard Amsalem Stadium — French Championship'],
      foule: 1,
      plateau: { '100': [10.05, 10.40], '200': [20.30, 21.00],
                 '400': [45.20, 46.80], '4x100': [39.00, 40.20] },
      names: ['Rayan Lefort', 'Mathis Carre', 'Elias Boyer', 'Nolan Petit',
              'Kylian Masson', 'Adam Guerin', 'Ethan Roche'] },

  ];

  // ---------------------------------------------------------------------
  // CYCLE DE FOULEE
  // ---------------------------------------------------------------------
  // Points cles d'un cycle de sprint (deux appuis), interpoles par une
  // spline de Catmull-Rom : la vitesse angulaire reste continue d'un point
  // au suivant, ce qu'une sinusoide ne donne pas.
  //   q = 0.00 pose du pied      q = 1.50 poussee
  //   q = 2.70 talon-fesse       q = 4.85 genou haut

  function catmull(keys, n) {
    n = n || 192;
    const m = keys.length, out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const q = TAU * i / n;
      let j = 0;
      for (let t = 0; t < m; t++) {
        let q0 = keys[t][0], q1 = keys[(t + 1) % m][0];
        if (q1 < q0) q1 += TAU;
        const qq = q >= q0 ? q : q + TAU;
        if (qq >= q0 && qq <= q1) { j = t; break; }
      }
      const p0 = keys[(j - 1 + m) % m][1], p1 = keys[j][1];
      const p2 = keys[(j + 1) % m][1], p3 = keys[(j + 2) % m][1];
      let a0 = keys[j][0], a1 = keys[(j + 1) % m][0];
      if (a1 < a0) a1 += TAU;
      const qq = q >= a0 ? q : q + TAU;
      const t = (qq - a0) / Math.max(1e-6, a1 - a0), t2 = t * t;
      out[i] = 0.5 * (2 * p1 + (-p0 + p2) * t +
                      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                      (-p0 + 3 * p1 - 3 * p2 + p3) * t2 * t);
    }
    return out;
  }

  function gait(table, q) {
    const n = table.length;
    let x = ((q % TAU) + TAU) % TAU / TAU * n;
    const i = Math.floor(x), f = x - i;
    return table[i % n] + (table[(i + 1) % n] - table[i % n]) * f;
  }

  const GAIT = {
    thigh: catmull([[0, 0.38], [0.75, -0.02], [1.50, -0.50], [2.20, -0.30],
                    [3.10, 0.20], [4.10, 0.68], [4.85, 0.80], [5.55, 0.66]]),
    knee: catmull([[0, -0.28], [0.50, -0.60], [1.10, -0.30], [1.50, -0.16],
                   [2.10, -1.20], [2.70, -2.00], [3.40, -2.05], [4.20, -1.55],
                   [5.00, -0.90], [5.60, -0.42]]),
    ankle: catmull([[0, 0.12], [0.60, 0.02], [1.45, -0.52], [2.10, -0.30],
                    [3.20, 0.16], [4.60, 0.20], [5.60, 0.14]]),
    arm: catmull([[0, 0.42], [1.10, 0.10], [2.20, -0.46], [3.14, -0.95],
                  [4.10, -0.60], [5.10, 0.05], [5.70, 0.30]]),
    elbow: catmull([[0, 1.60], [1.10, 1.34], [2.20, 0.98], [3.14, 0.78],
                    [4.10, 1.04], [5.10, 1.44], [5.70, 1.56]])
  };

  // Couplage bras / jambes (biomecanique du sprint) : le bras doit etre au
  // plus loin en arriere quand la cuisse du MEME cote est au plus haut
  // devant, et inversement. Les deux courbes n'ayant pas leurs extremes au
  // meme endroit du cycle (cuisse avant vers 4,81 rad, bras arriere vers
  // 3,18 rad), un simple dephasage de PI ne les met PAS en opposition : on
  // obtenait un bras et un genou qui montaient du meme cote, ce qui ne
  // ressemble a rien d'athletique. On cale donc le bras sur la cuisse a
  // partir des extremes reels des tables, plutot qu'en supposant qu'elles
  // sont alignees.
  // ---- profils de foulee -------------------------------------------------
  // Chaque athlete court avec SA biomecanique. Les tables donnent la forme du
  // cycle (angles au fil de la foulee) ; les scalaires donnent le caractere :
  // amplitude des membres, inclinaison du buste, rebond vertical, et longueur
  // d'appui (stride) qui arbitre entre foulee longue et haute frequence.
  // 'base' reprend a l'identique la foulee historique : tout athlete sans
  // profil declare court exactement comme avant.
  /* ---------------------------------------------------------------------
     LES DEUX FOULEES — VELOCE ET ACADEMIQUE
     ---------------------------------------------------------------------
     A ne pas confondre avec `GAITS`, juste en dessous, qui est un AUTRE AXE.
     `GAITS` donne la biomecanique d'un ATHLETE — celui-ci court en frequence,
     celui-la en puissance — et deux coureurs d'une meme course peuvent en
     avoir deux differentes. Ceci donne l'allure d'une EPREUVE, et tout le
     monde y court la meme : on ne s'engage pas dans un tour comme dans un
     cent metres, et cela se voit avant meme de regarder le chrono.

     LA FOULEE VELOCE est celle du sprint pur : on arrache la vitesse dans la
     transition, talon claque sous la fesse, bras qui tirent. Elle coute cher
     et ne se tient pas longtemps — c'est precisement pourquoi elle appartient
     aux distances ou l'on n'a pas a la tenir.

     LA FOULEE ACADEMIQUE est la foulee tenue : la meme mecanique de depart —
     personne ne sort des blocs autrement — mais sans la surenchere du milieu.
     C'est celle d'un tour de piste, d'une course de haies ou l'on doit rester
     reglable entre les obstacles, et d'une course d'elan qui prepare un saut
     plutot qu'un chrono.

     TOUT CE QUI N'EST PAS NOMME EST ACADEMIQUE, et c'est voulu : les sauts
     n'existent pas encore comme epreuves jouables, et le jour ou leur course
     d'elan sera dessinee elle prendra l'allure tenue sans qu'on ait rien a
     ajouter ici.
  */
  const FOULEES = {
    veloce: { transit: 1 },
    academique: { transit: 0 },
  };

  /**
   * Qui court en veloce. Le reste — le tour, les haies, les sauts — est tenu.
   *
   * LE RELAIS EN FAIT PARTIE, et c'est la seule entree qui demande un mot
   * d'explication. Sa cle dit « 4 x 100 » et sa geometrie est celle du tour,
   * ce qui l'aurait range avec le 400 m ; mais personne n'y court un tour —
   * quatre relayeurs y courent cent metres chacun, et c'est l'epreuve la plus
   * rapide de la piste. L'allure suit donc ce que les jambes font, pas ce que
   * la distance totale affiche.
   *
   * La cloche de transition se recale d'elle-meme sur chaque portion : elle
   * est comptee depuis `legStart`, si bien que les quatre relayeurs recoivent
   * chacun la sienne la ou il demarre, au lieu que le premier la prenne pour
   * tout le monde.
   */
  const FOULEE_DES_EPREUVES = { '100': 'veloce', '200': 'veloce', '4x100': 'veloce' };

  /**
   * L'allure de la course en cours.
   *
   * Elle vit ici plutot que sur chaque coureur parce qu'elle appartient a
   * l'epreuve : les huit couloirs la partagent, les fantomes et les coureurs
   * en direct aussi, et aucun d'eux n'a a se la voir poser a la construction —
   * ils sont crees a huit endroits differents, et l'un d'eux aurait ete oublie.
   */
  let allure = 'academique';

  /** Poser l'allure depuis la cle de l'epreuve. A appeler en construisant. */
  function poserLAllure(cle) {
    allure = FOULEE_DES_EPREUVES[cle] || 'academique';
    return allure;
  }

  /** L'allure courante, pour qui veut la lire. */
  function allureCourante() { return allure; }

  const GAITS = {
    base: Object.assign({}, GAIT, {
      boost: 1.18, armAmp: 1.00, lean: 1.00, bob: 1.00, stride: 1.00
    }),

    // Cadence tres elevee plutot que foulee longue, recuperation talon-fessier
    // tres compacte et maintenue tard, buste haut, bras relaches.
    cadence: {
      thigh: catmull([[0, 0.34], [0.75, -0.02], [1.50, -0.44], [2.20, -0.26],
                      [3.10, 0.18], [4.10, 0.62], [4.85, 0.74], [5.55, 0.60]]),
      knee: catmull([[0, -0.26], [0.50, -0.58], [1.10, -0.30], [1.50, -0.18],
                     [2.10, -1.44], [2.70, -2.28], [3.40, -2.34], [4.20, -1.86],
                     [5.00, -1.02], [5.60, -0.40]]),
      ankle: catmull([[0, 0.14], [0.60, 0.04], [1.45, -0.48], [2.10, -0.28],
                      [3.20, 0.18], [4.60, 0.22], [5.60, 0.15]]),
      arm: catmull([[0, 0.36], [1.10, 0.08], [2.20, -0.40], [3.14, -0.82],
                    [4.10, -0.52], [5.10, 0.04], [5.70, 0.26]]),
      elbow: catmull([[0, 1.72], [1.10, 1.48], [2.20, 1.12], [3.14, 0.92],
                      [4.10, 1.18], [5.10, 1.58], [5.70, 1.68]]),
      boost: 1.14, armAmp: 0.90, lean: 0.82, bob: 0.88, stride: 0.97
    },

    // Sprinteur vif : appuis brefs, genou avant qui remonte tot et vite,
    // bras nerveux. Amplitude contenue, tout est dans la frequence.
    sharp: {
      thigh: catmull([[0, 0.42], [0.75, 0.00], [1.50, -0.46], [2.20, -0.24],
                      [3.10, 0.28], [4.10, 0.76], [4.85, 0.84], [5.55, 0.66]]),
      knee: catmull([[0, -0.30], [0.50, -0.64], [1.10, -0.32], [1.50, -0.14],
                     [2.10, -1.34], [2.70, -2.12], [3.40, -2.08], [4.20, -1.44],
                     [5.00, -0.78], [5.60, -0.38]]),
      ankle: catmull([[0, 0.16], [0.60, 0.02], [1.45, -0.56], [2.10, -0.32],
                      [3.20, 0.20], [4.60, 0.24], [5.60, 0.16]]),
      arm: catmull([[0, 0.48], [1.10, 0.12], [2.20, -0.50], [3.14, -1.02],
                    [4.10, -0.64], [5.10, 0.06], [5.70, 0.34]]),
      elbow: catmull([[0, 1.62], [1.10, 1.32], [2.20, 0.94], [3.14, 0.72],
                      [4.10, 1.00], [5.10, 1.46], [5.70, 1.58]]),
      boost: 1.20, armAmp: 1.08, lean: 1.06, bob: 0.94, stride: 0.94
    },

    // Puissance : poussee longue, forte extension derriere, jambe plus
    // tendue a l'appui, bras amples. Frequence plus basse, foulee qui avale.
    power: {
      thigh: catmull([[0, 0.40], [0.75, -0.06], [1.50, -0.64], [2.20, -0.40],
                      [3.10, 0.18], [4.10, 0.72], [4.85, 0.86], [5.55, 0.72]]),
      knee: catmull([[0, -0.22], [0.50, -0.50], [1.10, -0.26], [1.50, -0.12],
                     [2.10, -1.02], [2.70, -1.74], [3.40, -1.80], [4.20, -1.40],
                     [5.00, -0.84], [5.60, -0.38]]),
      ankle: catmull([[0, 0.10], [0.60, 0.00], [1.45, -0.62], [2.10, -0.34],
                      [3.20, 0.14], [4.60, 0.18], [5.60, 0.12]]),
      arm: catmull([[0, 0.50], [1.10, 0.12], [2.20, -0.54], [3.14, -1.08],
                    [4.10, -0.68], [5.10, 0.06], [5.70, 0.36]]),
      elbow: catmull([[0, 1.52], [1.10, 1.26], [2.20, 0.90], [3.14, 0.70],
                      [4.10, 0.96], [5.10, 1.36], [5.70, 1.48]]),
      boost: 1.26, armAmp: 1.12, lean: 1.14, bob: 1.10, stride: 1.03
    },

    // Foulee huilee : aucune cassure, extremes adoucis, tres peu de rebond.
    // Amplitude large mais posee - l'impression de glisser sans forcer.
    fluid: {
      thigh: catmull([[0, 0.36], [0.75, -0.04], [1.50, -0.54], [2.20, -0.34],
                      [3.10, 0.16], [4.10, 0.64], [4.85, 0.76], [5.55, 0.64]]),
      knee: catmull([[0, -0.26], [0.50, -0.54], [1.10, -0.32], [1.50, -0.20],
                     [2.10, -1.10], [2.70, -1.80], [3.40, -1.88], [4.20, -1.50],
                     [5.00, -0.92], [5.60, -0.44]]),
      ankle: catmull([[0, 0.11], [0.60, 0.02], [1.45, -0.46], [2.10, -0.28],
                      [3.20, 0.14], [4.60, 0.17], [5.60, 0.12]]),
      arm: catmull([[0, 0.38], [1.10, 0.10], [2.20, -0.42], [3.14, -0.86],
                    [4.10, -0.56], [5.10, 0.04], [5.70, 0.28]]),
      elbow: catmull([[0, 1.56], [1.10, 1.34], [2.20, 1.02], [3.14, 0.84],
                      [4.10, 1.08], [5.10, 1.42], [5.70, 1.52]]),
      boost: 1.16, armAmp: 0.96, lean: 0.88, bob: 0.72, stride: 0.98
    },

    // Frequence elevee ET grande amplitude, talon qui claque tres haut sous
    // la fesse, buste redresse jusqu'a paraitre en arriere, epaules relachees.
    //
    // Ce profil portait le nom d'un sprinteur reel. Les six autres decrivent
    // un geste — cadence, sharp, power, fluid, drive, glide — et celui-ci
    // designait une personne. Il ne s'affichait nulle part, mais il partait
    // dans le build public, lisible par qui ouvre le fichier : le nom d'un
    // athlete vivant accroche a la foulee d'un personnage de jeu. On decrit
    // donc le geste, comme partout ailleurs. Voir juridique/edition-danube.md.
    whip: {
      thigh: catmull([[0, 0.38], [0.75, -0.04], [1.50, -0.58], [2.20, -0.32],
                      [3.10, 0.24], [4.10, 0.78], [4.85, 0.92], [5.55, 0.74]]),
      knee: catmull([[0, -0.28], [0.50, -0.62], [1.10, -0.34], [1.50, -0.18],
                     [2.10, -1.50], [2.70, -2.34], [3.40, -2.42], [4.20, -1.92],
                     [5.00, -1.06], [5.60, -0.44]]),
      ankle: catmull([[0, 0.14], [0.60, 0.02], [1.45, -0.58], [2.10, -0.32],
                      [3.20, 0.18], [4.60, 0.22], [5.60, 0.14]]),
      arm: catmull([[0, 0.44], [1.10, 0.10], [2.20, -0.48], [3.14, -0.92],
                    [4.10, -0.58], [5.10, 0.05], [5.70, 0.32]]),
      elbow: catmull([[0, 1.66], [1.10, 1.40], [2.20, 1.06], [3.14, 0.86],
                      [4.10, 1.12], [5.10, 1.50], [5.70, 1.62]]),
      boost: 1.22, armAmp: 0.98, lean: 0.70, bob: 0.92, stride: 1.00
    },

    // Puissance appuyee : buste plus engage, poussee qui dure, rebond franc.
    // Une foulee qui laboure plutot qu'elle ne caresse.
    drive: {
      thigh: catmull([[0, 0.44], [0.75, -0.02], [1.50, -0.60], [2.20, -0.38],
                      [3.10, 0.22], [4.10, 0.70], [4.85, 0.82], [5.55, 0.70]]),
      knee: catmull([[0, -0.24], [0.50, -0.56], [1.10, -0.28], [1.50, -0.14],
                     [2.10, -1.16], [2.70, -1.90], [3.40, -1.96], [4.20, -1.52],
                     [5.00, -0.88], [5.60, -0.40]]),
      ankle: catmull([[0, 0.13], [0.60, 0.00], [1.45, -0.60], [2.10, -0.34],
                      [3.20, 0.17], [4.60, 0.21], [5.60, 0.13]]),
      arm: catmull([[0, 0.52], [1.10, 0.14], [2.20, -0.52], [3.14, -1.04],
                    [4.10, -0.66], [5.10, 0.07], [5.70, 0.36]]),
      elbow: catmull([[0, 1.50], [1.10, 1.24], [2.20, 0.88], [3.14, 0.68],
                      [4.10, 0.94], [5.10, 1.34], [5.70, 1.46]]),
      boost: 1.24, armAmp: 1.10, lean: 1.20, bob: 1.14, stride: 1.04
    },

    // LA FOULEE DE MICKAEL MEBA-ZEZE, relevee sur ses videos d'entrainement
    // (educatifs de sortie de blocs, lignes droites et « wickets » filmees a
    // l'entrainement, 200 m de Lievin 2018 et de Villeneuve-d'Ascq 2019).
    //
    // Ce qu'on y voit, et que `drive` n'a pas : le bras qui part tres loin
    // DERRIERE la hanche, coude ouvert, et revient haut devant le visage —
    // c'est un bras de pousseur, plus ample que la jambe ne le demanderait ;
    // une extension complete de la jambe d'appui, hanche-genou-cheville
    // alignes, qui dure ; un genou avant qui monte franc sans aller au-dela de
    // l'horizontale ; le buste engage, la tete dans l'axe. Une foulee de
    // departs, pas de fin de course : sa fatigue (Runner.fatigue) la
    // redresse, voir pose().
    //
    // PLUS FREQUENT QU'AMPLE (retour de Benbezi, 29 septembre 2026). Sa
    // premiere version sortait des blocs en grandes enjambees : c'est la
    // cadence qui fait sa puissance, pas l'amplitude. Appuis plus courts sur
    // toute la course (`stride`), et encore plus a la sortie des blocs
    // (`departFrequence`) ; la moitie seulement de ce que le moteur ajoute
    // devant a la sortie des blocs (`departAmple`), la poussee entiere derriere
    // (`poussee`). Les tables, elles, sont ses angles mesures (voir plus bas).
    canon: {
      // RELEVEE SUR SA VIDEO, PAS DESSINEE (tools/biomeca/). MediaPipe a suivi
      // ses articulations image par image sur un 60 m d'entrainement filme de
      // profil (72 images, de la 2e a la 4e seconde, l'acceleration), et les
      // cycles moyennes donnent ces courbes, dans la convention de pose() — un
      // angle absolu, 0 vers le bas, positif vers l'avant ; le genou, le pied
      // et le coude relatifs au segment d'au-dessus. Ce qu'elles disent : la
      // mecanique d'un sprinteur d'elite, TOUT DEVANT. Le genou monte a
      // 1,30 rad (75 degres) et la jambe ne traine presque pas derriere
      // (-0,46 rad) ; le talon remonte sous la fesse (-2,25) ; le bras part tres
      // loin derriere (-1,21) quand le genou du meme cote est en haut, et le
      // coude se ferme devant le visage (2,0 rad) pour se deplier derriere
      // (0,2). Sa premiere foulee, faite a l'oeil, faisait l'inverse — genou bas,
      // jambe qui balayait derriere — et se lisait en grandes enjambees.
      thigh: catmull([[0, 0.55], [0.79, -0.21], [1.57, -0.46], [2.36, -0.27],
                      [3.14, 0.28], [3.93, 1.01], [4.71, 1.30], [5.50, 1.11]]),
      knee: catmull([[0, -0.69], [0.79, -0.49], [1.57, -0.64], [2.36, -1.44],
                     [3.14, -2.03], [3.93, -2.17], [4.71, -1.62], [5.50, -0.95]]),
      ankle: catmull([[0, 0.05], [0.79, -0.03], [1.57, -0.56], [2.36, -0.42],
                      [3.14, -0.37], [3.93, -0.17], [4.71, -0.04], [5.50, 0.00]]),
      arm: catmull([[0, -0.38], [0.79, 0.16], [1.57, 0.31], [2.36, -0.29],
                    [3.14, -0.35], [3.93, -0.68], [4.71, -1.21], [5.50, -0.85]]),
      // LE COUDE RESTE PLIE DERRIERE. Releve, il se depliait a 0,18 rad quand
      // le bras passait derriere le corps — la ou, de profil, MediaPipe perd
      // l'avant-bras derriere la hanche : le bras filait droit en balancier.
      // Il garde donc un angle franc (60 a 65 degres) en arriere, et se ferme
      // toujours devant le visage (2,0 rad).
      elbow: catmull([[0, 0.85], [0.79, 1.27], [1.57, 2.01], [2.36, 1.85],
                      [3.14, 0.90], [3.93, 1.05], [4.71, 1.12], [5.50, 1.05]]),
      // Les tables sont ses angles : le moteur ne les amplifie plus (boost et
      // armAmp a 1). Le buste mesure (-0,27 rad a cette vitesse) donne `lean`.
      boost: 1.0, armAmp: 1.0, lean: 1.27, bob: 0.92, stride: 0.86,
      departFrequence: 0.24, departAmple: 0.5, poussee: 1.10
    },

    // ASAFA POWELL (« ajoute la technique de course, gestuelle et biomecanique d'Asafa Powell
    // comme technique des coureurs », l'auteur, 23/10). RELEVEE COMME `canon` (tools/biomeca),
    // sur un ralenti x2 de profil du dernier relais du 4 x 100 de Pekin 2008, en pleine vitesse
    // lancee (de 6,4 a 10 s de la video, cote droit : le gauche, temoin en main, se confondait
    // avec l'autre jambe a l'appui). 4,80 appuis/s, pres des 4,96 mesures a Osaka 2007. Ce qui
    // le distingue de `canon` : le genou reste plie a l'appui (-0,65 a -0,95 rad, « pas de
    // verrouillage », analyse d'Osaka), le talon remonte plus haut sous la fesse (-2,31), le
    // bras part plus loin derriere (-1,50) et se ferme plus devant (2,18), le buste penche un
    // peu plus (-0,31 rad). La cheville reste celle de `canon` : au ralenti, ses pieds sont
    // flous et le releve s'y disperse. Sa foulee (1,26 fois sa taille) est deja celle du jeu.
    // Ses bras sont gardes pour memoire mais ne servent pas : voir SPRINT.
    powell: {
      thigh: catmull([[0, 0.65], [0.79, -0.04], [1.57, -0.45], [2.36, -0.31],
                      [3.14, 0.28], [3.93, 0.89], [4.71, 1.29], [5.50, 1.10]]),
      knee: catmull([[0, -0.95], [0.79, -0.65], [1.57, -0.80], [2.36, -1.41],
                     [3.14, -2.07], [3.93, -2.31], [4.71, -1.52], [5.50, -0.97]]),
      ankle: catmull([[0, 0.05], [0.79, -0.03], [1.57, -0.56], [2.36, -0.42],
                      [3.14, -0.37], [3.93, -0.17], [4.71, -0.04], [5.50, 0.00]]),
      arm: catmull([[0, -0.88], [0.79, -0.07], [1.57, 0.31], [2.36, -0.22],
                    [3.14, -0.59], [3.93, -0.76], [4.71, -1.50], [5.50, -1.37]]),
      elbow: catmull([[0, 1.36], [0.79, 1.61], [1.57, 2.18], [2.36, 1.77],
                      [3.14, 0.74], [3.93, 0.83], [4.71, 1.13], [5.50, 1.21]]),
      boost: 1.0, armAmp: 1.0, lean: 1.45, bob: 0.92, stride: 0.97,
      departFrequence: 0.24, departAmple: 0.5, poussee: 1.10
    },

    // LES FOULEES RELEVEES PAR ATHLETE (4/12, l'auteur : « calque sur la foulee d'Asafa Powell ; pour les femmes
    // Carmelita Jeter, Allyson Felix ou Shelly-Ann Fraser-Pryce ; pour les hommes Bolt, Meba-Zeze, Yohan Blake, Asafa
    // Powell, Noah Lyles et Marcell Jacobs »). Relevees comme `canon` et `powell` (tools/biomeca, references-foulees/),
    // chacune sous un nom de GESTE : aucun nom d'athlete ne part dans le build (juridique/edition-danube.md).
    // `releve` : en foulee veloce, le profil garde SES jambes (au lieu de la mecanique avant commune, SPRINT), tirees
    // vers elle de `versAvant` (la CUISSE seulement, par pas de 0,1 : le minimum qui tient la regle du 13/11,
    // tools/cycle-avant-test.mjs) ; le genou reste le sien (`versAvantGenou` sinon) — tirer le genou ne ramenait pas
    // le pied, tirer la cuisse si (essai sur `levier` : cuisse 0,7 tient tout juste, le genou intact — la mesure flotte de 14 a 17 % d un passage a l autre —, on prend 0,8 ; il fallait 0,8 aux deux pour un resultat moins bon).
    // `brasDe` : le profil dont il prend les bras, quand les siens sont mal releves (bras loin de la camera, cache
    // par le buste). `lean` : -buste / 0,21 (le buste a pleine vitesse vaut -0,21 x lean, voir pose()).
    //
    // `levier` — USAIN BOLT, ralenti x14 de profil (bolt.mp4, 0 a 10,5 s, 314 images) : de grands leviers, le genou
    // le plus haut des releves (1,41 rad devant), le talon sous la fesse (-2,37), un appui court sous le bassin, le
    // buste presque droit (-0,13). Ses bras, du cote loin de la camera, ne vont qu'a 0,21 rad devant : ceux de `canon`.
    levier: {
      thigh: catmull([[0.00, 0.49], [0.79, 0.03], [1.57, -0.36], [2.36, -0.20], [3.14, 0.22], [3.93, 0.94], [4.71, 1.41], [5.50, 1.05]]),
      knee: catmull([[0.00, -0.22], [0.79, -0.44], [1.57, -0.53], [2.36, -1.38], [3.14, -2.13], [3.93, -2.37], [4.71, -1.85], [5.50, -0.79]]),
      ankle: catmull([[0.00, -0.24], [0.79, 0.15], [1.57, -0.47], [2.36, -0.53], [3.14, -0.40], [3.93, -0.30], [4.71, -0.12], [5.50, -0.19]]),
      arm: null, elbow: null, brasDe: 'canon',
      boost: 1.0, armAmp: 1.0, lean: 0.60, bob: 0.95, stride: 1.04, releve: true, versAvant: 0.8,
    },

    // `allonge` — CHRISTOPHE LEMAITRE (4/12, l'auteur : « ajoute aussi la foulee Christophe Lemaitre pour les hommes »),
    // releve sur sa demi-finale et sa finale du 100 m des championnats de France 2010 (references-foulees/, ralenti
    // ~x12,5, de profil), avec cycle.py --segments : le 3/12 le releve avait ete juge inutilisable (courbes a double
    // bosse), mais c'etait l'echange gauche/droite de MediaPipe, pas la video. Les deux courses concordent. Un grand
    // gabarit qui court DEVANT : genou a 1,44 rad, talon sous la fesse (-2,32), appui court sous le bassin, buste
    // presque droit en pleine vitesse (+0,01 rad mesure ; `lean` 0,4 pour ne pas le coucher en arriere). Jambes : la
    // moyenne des deux courses (le genou a la phase 0, un pic isole dans les deux, pris a la moyenne de ses voisins).
    // Bras : ceux de la finale (la demi les avait dephases), le coude tenu a 0,9 rad derriere, comme `canon`.
    // Cuisse tiree a 0,7 vers AVANT (0,6 tient tout juste la regle du 13/11 ; brute, 25 % du cycle pied haut derriere).
    allonge: {
      thigh: catmull([[0.00, 0.46], [0.79, 0.11], [1.57, -0.44], [2.36, -0.36], [3.14, 0.31], [3.93, 1.03], [4.71, 1.44], [5.50, 1.11]]),
      knee: catmull([[0.00, -0.73], [0.79, -0.71], [1.57, -0.63], [2.36, -1.23], [3.14, -2.00], [3.93, -2.32], [4.71, -1.75], [5.50, -0.76]]),
      ankle: catmull([[0.00, -0.37], [0.79, 0.22], [1.57, -0.37], [2.36, -0.78], [3.14, -0.71], [3.93, -0.33], [4.71, -0.21], [5.50, -0.18]]),
      arm: catmull([[0.00, -0.34], [0.79, 0.35], [1.57, 0.56], [2.36, 0.25], [3.14, -0.11], [3.93, -0.69], [4.71, -1.17], [5.50, -0.95]]),
      elbow: catmull([[0.00, 1.14], [0.79, 1.31], [1.57, 1.90], [2.36, 1.53], [3.14, 0.90], [3.93, 0.90], [4.71, 0.90], [5.50, 1.02]]),
      boost: 1.0, armAmp: 1.0, lean: 0.40, bob: 0.95, stride: 1.02, releve: true, versAvant: 0.7,
    },

    // `ample` — ALLYSON FELIX (4/12, videos telechargees avec l'accord de l'auteur : references-foulees/dl-4-12/felix,
    // « 2009 2019 slowmo collection », le plan de profil de 155,5 a 175 s, ralenti ~x8,4 fixe par une cadence de 400 m,
    // cycle.py --segments). Une foulee de 400 m : genou moins haut que les sprinteurs (1,09 rad devant), talon tres
    // replie (-2,54), buste droit (-0,07 rad mesure, `lean` 0,33), bras amples des deux cotes (-0,88 a +0,65).
    ample: {
      thigh: catmull([[0.00, 0.54], [0.79, 0.10], [1.57, -0.45], [2.36, -0.42], [3.14, -0.04], [3.93, 0.62], [4.71, 1.09], [5.50, 0.84]]),
      knee: catmull([[0.00, -0.43], [0.79, -0.56], [1.57, -0.35], [2.36, -1.05], [3.14, -2.17], [3.93, -2.54], [4.71, -1.74], [5.50, -0.61]]),
      ankle: catmull([[0.00, -0.09], [0.79, 0.11], [1.57, -0.56], [2.36, -0.63], [3.14, -0.58], [3.93, -0.28], [4.71, -0.22], [5.50, -0.12]]),
      arm: catmull([[0.00, -0.22], [0.79, 0.26], [1.57, 0.59], [2.36, 0.58], [3.14, 0.15], [3.93, -0.46], [4.71, -0.83], [5.50, -0.78]]),
      elbow: catmull([[0.00, 1.54], [0.79, 1.61], [1.57, 1.96], [2.36, 1.60], [3.14, 1.18], [3.93, 1.36], [4.71, 1.74], [5.50, 1.79]]),
      boost: 1.0, armAmp: 1.0, lean: 0.33, bob: 0.95, stride: 1.03, releve: true, versAvant: 0.6,
    },

    // `compact` — CARMELITA JETER (4/12, references-foulees/dl-4-12/jeter : « 2011 World Championships high knee run
    // side view slow motion », 480p agrandie x2, ralenti ~x5,3 fixe par sa cadence ~4,7 appuis/s). Une course
    // d'echauffement, pas une finale : genou tres haut (1,49 rad devant), appui court, buste penche (-0,26 mesure ;
    // `lean` tenu a 1,0 au lieu de 1,2, l'echauffement le couchait). Le coude tenu a 0,9 derriere (l'avant-bras s'y
    // perd derriere la hanche, comme `canon`).
    compact: {
      thigh: catmull([[0.00, 0.62], [0.79, 0.15], [1.57, -0.31], [2.36, -0.42], [3.14, -0.02], [3.93, 0.84], [4.71, 1.49], [5.50, 1.21]]),
      knee: catmull([[0.00, -0.37], [0.79, -0.45], [1.57, -0.33], [2.36, -0.62], [3.14, -1.53], [3.93, -2.10], [4.71, -1.79], [5.50, -0.92]]),
      ankle: catmull([[0.00, -0.37], [0.79, -0.01], [1.57, 0.00], [2.36, -0.50], [3.14, -0.28], [3.93, -0.15], [4.71, -0.23], [5.50, -0.29]]),
      arm: catmull([[0.00, -0.47], [0.79, -0.16], [1.57, 0.27], [2.36, 0.14], [3.14, -0.26], [3.93, -0.42], [4.71, -1.02], [5.50, -0.99]]),
      elbow: catmull([[0.00, 0.90], [0.79, 0.90], [1.57, 1.73], [2.36, 2.24], [3.14, 1.19], [3.93, 0.90], [4.71, 0.90], [5.50, 0.90]]),
      boost: 1.0, armAmp: 1.0, lean: 1.00, bob: 0.95, stride: 0.96, releve: true, versAvant: 0.4,
    },

    // `virage` — NOAH LYLES (4/12, video telechargee avec l'accord de l'auteur : references-foulees/dl-lyles2, « Noah
    // Lyles does it again », finale du 200 m de Doha 2019, camera sur rail de profil). Le film melange temps reel et
    // ralentis : seul le passage de 9,0 a 10,5 s est en temps reel et propre (trois cycles identiques, 0,48 s chacun,
    // fin de 200 m), releve a la main sur les sommets de cuisse. Cuisse et bras fiables (ecart entre cycles 0,5 rad) :
    // genou haut (1,15 rad), jambe loin derriere (-0,61), grands bras (-1,14 a +0,69), buste droit (-0,04, `lean` 0,35).
    // Le cadrage serre coupe le pied : le genou a l'appui (phases 0 et 0,79) et la cheville viennent d'`allonge`.
    // Cuisse tiree a 0,8 vers AVANT (0,6 tient la regle du 13/11 a 0,149 et la rate une fois sur deux ; 0,7 frole -25 deg).
    virage: {
      thigh: catmull([[0.00, 0.47], [0.79, 0.12], [1.57, -0.61], [2.36, -0.52], [3.14, -0.01], [3.93, 0.82], [4.71, 1.15], [5.50, 0.96]]),
      knee: catmull([[0.00, -0.73], [0.79, -0.71], [1.57, -0.38], [2.36, -1.27], [3.14, -2.00], [3.93, -2.37], [4.71, -1.56], [5.50, -0.89]]),
      ankle: catmull([[0.00, -0.37], [0.79, 0.22], [1.57, -0.37], [2.36, -0.78], [3.14, -0.71], [3.93, -0.33], [4.71, -0.21], [5.50, -0.18]]),
      arm: catmull([[0.00, -0.42], [0.79, 0.30], [1.57, 0.69], [2.36, 0.32], [3.14, -0.26], [3.93, -0.72], [4.71, -1.14], [5.50, -0.98]]),
      elbow: catmull([[0.00, 1.32], [0.79, 1.57], [1.57, 2.08], [2.36, 1.68], [3.14, 0.89], [3.93, 0.93], [4.71, 1.14], [5.50, 1.26]]),
      boost: 1.0, armAmp: 1.0, lean: 0.35, bob: 0.95, stride: 1.02, releve: true, versAvant: 0.8,
    },

    // Foulee aerienne : suspension longue, genou qui monte haut et retombe
    // lentement, peu d'appuis. Silhouette longiligne qui semble planer.
    glide: {
      thigh: catmull([[0, 0.34], [0.75, -0.06], [1.50, -0.56], [2.20, -0.36],
                      [3.10, 0.14], [4.10, 0.66], [4.85, 0.84], [5.55, 0.68]]),
      knee: catmull([[0, -0.28], [0.50, -0.52], [1.10, -0.34], [1.50, -0.22],
                     [2.10, -1.06], [2.70, -1.72], [3.40, -1.84], [4.20, -1.56],
                     [5.00, -0.98], [5.60, -0.46]]),
      ankle: catmull([[0, 0.10], [0.60, 0.03], [1.45, -0.44], [2.10, -0.26],
                      [3.20, 0.13], [4.60, 0.16], [5.60, 0.11]]),
      arm: catmull([[0, 0.34], [1.10, 0.09], [2.20, -0.38], [3.14, -0.80],
                    [4.10, -0.52], [5.10, 0.03], [5.70, 0.24]]),
      elbow: catmull([[0, 1.58], [1.10, 1.38], [2.20, 1.08], [3.14, 0.90],
                      [4.10, 1.14], [5.10, 1.46], [5.70, 1.54]]),
      boost: 1.20, armAmp: 0.92, lean: 0.78, bob: 1.06, stride: 1.06
    }
  };

  // Couplage bras / jambes (biomecanique du sprint) : le bras doit etre au
  // plus loin en arriere quand la cuisse du MEME cote est au plus haut
  // devant, et inversement. Les deux courbes n'ayant pas leurs extremes au
  // meme endroit du cycle, un simple dephasage de PI ne les met PAS en
  // opposition : on obtenait un bras et un genou qui montaient du meme cote,
  // ce qui ne ressemble a rien d'athletique. On cale donc le bras sur la
  // cuisse a partir des extremes reels des tables, plutot qu'en supposant
  // qu'elles sont alignees. Chaque profil ayant ses propres tables, le
  // dephasage se calcule par profil (et se retient, c'est un balayage).
  function peakAt(table, sign) {
    let best = -Infinity, at = 0;
    for (let i = 0; i < 720; i++) {
      const q = TAU * i / 720, v = sign * gait(table, q);
      if (v > best) { best = v; at = q; }
    }
    return at;
  }

  const armPhaseCache = new Map();
  function armPhaseOf(P) {
    let v = armPhaseCache.get(P);
    if (v === undefined) {
      v = ((peakAt(P.arm, -1) - peakAt(P.thigh, 1)) % TAU + TAU) % TAU;
      armPhaseCache.set(P, v);
    }
    return v;
  }

  const EMPTY_MORPH = {};

  // LE CLAP DE MEBA-MICKAEL ZEZE (L.clap), voir pose : les angles du bras et de
  // l'avant-bras, absolus comme toute la pose, et le roulis de chacun (positif
  // vers l'axe du corps pour l'avant-bras). `frappe` et `rouleAvFrappe`
  // s'ajoutent a mesure que les mains se ferment.
  // DEVANT LE VISAGE, PAS AU-DESSUS DE LA TETE : bras leves a l'horizontale
  // devant lui, coudes a peine ouverts, avant-bras dresses qui se rejoignent a
  // hauteur des yeux, trente centimetres devant le buste (mesure dans
  // tools/vedettes-test.mjs : 20 cm entre les mains ouvertes, 1 cm a la frappe).
  // (02/10, « 3 claps forts et pas timides ») : les mains s'ouvrent plus grand
  // entre deux frappes — l'avant-bras revient de 0,12 rad au lieu de 0,22 —, et
  // se rejoignent au meme endroit (0,67 rad a la frappe).
  const CLAP = { bras: 1.40, avBras: 2.95, frappe: 0.05,
                 rouleBras: 0.12, rouleAv: 0.12, rouleAvFrappe: 0.55 };

  // SON CRI, « LET'S GOO ! » (voir pose) : arme sur ses jambes, le buste
  // penche vers la ligne, le menton leve ; les coudes tires en arriere et
  // ecartes (roulis negatif : loin de l'axe), les poings serres devant le
  // bassin. Les `...Coup` s'ajoutent sur le mot : les poings partent vers le
  // bas, le corps descend. Les jambes plient autour de leur corde verticale
  // — chaque pied reste sous la hanche, l'un a sept centiemes devant l'autre —
  // et `leve` descend le bassin d'autant, pour que les pieds restent au sol.
  // (genou plie de 0,80 rad, 1,10 sur le mot : six centimetres de moins, puis
  // douze — vu de la tribune, un cri de 3 cm ne se voyait pas)
  const CRI = { cuisse: 0.395, tibia: -0.405, cuisseCoup: 0.146, tibiaCoup: -0.154, ecart: 0.07,
                leve: -0.063, leveCoup: -0.053, buste: -0.32, busteCoup: -0.14,
                tete: 0.38, teteCoup: 0.14, bras: -0.30, brasCoup: -0.30,
                avBras: 1.20, avBrasCoup: -0.55, rouleBras: -0.55, rouleAv: 0.40 };
  // ... ET IL JAILLIT SUR « LET'S » : sur la pointe des pieds (le bassin monte
  // d'autant), un bond de huit centimetres (`criBond`), la poitrine en avant,
  // la tete renversee, les deux poings au ciel, bras en V (roulis loin de
  // l'axe). C'est ce qui se voit a l'echelle de la course.
  const CRI_HAUT = { pied: -0.25, leve: 0.045, bond: 0.08, buste: 0.12, tete: 0.25,
                     bras: 2.75, avBras: 3.05, rouleBras: -0.35, rouleAv: -0.10 };

  // L'ENTREE D'AUREL MANGA (03/10, a la demande de l'auteur : « fais-le
  // arriver de derriere l'ecran, derriere les starts, et poser avec une
  // attitude de boss avant de s'installer dans les blocs » ; « il arrive
  // depuis le bout du cote droit de l'ecran, avec une attitude de boss dans
  // la demarche aussi »). Deux postures, posees par engine.ts (entrerEnBoss) :
  //
  // LA DEMARCHE (`marche`, 0 a 1, et sa phase `marcheT`, en radians). Le jeu
  // ne savait que courir : a petite vitesse, sa foulee devient un trottinement.
  // Celle-ci marche — la jambe d'appui tendue sous lui, le genou ne plie que
  // pour revenir —, et elle le fait en patron : le buste en arriere, le menton
  // leve, un grand balancier des bras coudes un peu ouverts (roulis loin de
  // l'axe), le bassin qui monte sur chaque appui.
  const MARCHE = { cuisse: 0.30, genou: 0.62, pied: -0.18, bras: 0.34, coude: 0.30,
                   rouleBras: -0.16, buste: 0.07, tete: 0.14, rebond: 0.018 };
  // LE GESTE (`pointe`, 0 a 1 ; 03/10, a la demande de l'auteur : « il marche
  // jusque devant les starts, pointe la ligne d'arrivee ») : arrete derriere
  // ses blocs, il tend le bras droit — celui que la camera voit, elle le
  // regarde du cote de la pelouse — droit vers l'arrivee, dans l'axe de la
  // piste et un rien au-dessus de l'horizontale ; l'autre bras pend, le
  // buste se tient droit, le menton leve. (Avant : les poings sur les
  // hanches, puis les bras croises — refuses.)
  const POINTE = { cuisse: 0.09, tibia: 0.07, bras: 1.66, avBras: 1.70,
                   repos: -0.04, reposAv: 0.14, buste: 0.04, tete: 0.14 };

  // LES ATTITUDES D'AVANT LE DEPART (voir pose) : pour chaque attitude et
  // chaque instant, les angles absolus des jambes [cuisse, tibia, pied] et des
  // bras [bras, avant-bras] (0 vers le bas, positif vers l'avant), le buste,
  // la hauteur du bassin (`leve`, en metres) et la tete (negative : il baisse
  // les yeux). Le buste comme `lean` : NEGATIF VERS L'AVANT (celui de la
  // course l'est). Debout, les jambes sont celles de `debout`.
  const ATTITUDES = ['sautille', 'secoue', 'moulinets', 'cuisses', 'genou', 'fixe'];
  function attitude(k, t) {
    const S = Math.sin, TA = TAU;
    const doux = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
    const debG = [0.07, 0.05, 0.0], debD = [-0.07, -0.05, 0.0];
    const pend = [0.06, 0.28];
    switch (ATTITUDES[k % ATTITUDES.length]) {
      case 'sautille': {
        // sur la pointe des pieds, 2,4 rebonds par seconde, les bras ballants
        const ph = t * 2.4 * TA, h = Math.max(0, S(ph)), fl = 0.24 * (1 - h);
        return { l: [0.07 + fl, 0.05 - fl, -0.25 * h], rr: [-0.02 + fl, -0.02 - fl, -0.25 * h],
                 al: [0.06 + 0.16 * S(ph), 0.32 + 0.18 * S(ph)], ar: [0.06 + 0.16 * S(ph + 0.4), 0.32 + 0.18 * S(ph + 0.4)],
                 lean: -0.06, leve: 0.045 * h - 0.025 * (1 - h), tete: 0.0 };
      }
      case 'secoue': {
        // une jambe levee qu'on secoue sous le genou, puis l'autre
        const cote = Math.floor(t / 0.8) % 2, lev = Math.pow(S(Math.PI * ((t / 0.8) % 1)), 0.7);
        const sec = 0.22 * S(t * 7 * TA);
        const leg = [0.32 * lev, 0.32 * lev - (0.5 + sec) * lev, 0.32 * lev - (0.7 + sec) * lev];
        const appui = [0.0, 0.0, 0.0];
        return { l: cote ? leg : appui, rr: cote ? appui : leg,
                 al: [0.08, 0.3 + 0.1 * S(t * 7 * TA + 1)], ar: [0.08, 0.3 + 0.1 * S(t * 7 * TA + 2)],
                 lean: -0.03, leve: 0, tete: -0.1 };
      }
      case 'moulinets': {
        // les bras balances grand, l'un devant l'autre derriere, les genoux souples
        const ph = t * 1.4 * TA, sw = 0.95 * S(ph), fl = 0.05 * (1 + S(2 * ph));
        return { l: [0.07 + fl, 0.05 - fl, 0.0], rr: [-0.07 + fl, -0.05 - fl, 0.0],
                 al: [sw, sw + 0.4], ar: [-sw, -sw + 0.4], lean: -0.04, leve: -0.01 * (1 + S(2 * ph)), tete: 0.05 };
      }
      case 'cuisses': {
        // penche, il se tape les cuisses, a gauche puis a droite, trois fois par seconde
        const ph = t * 3 * TA, g = Math.max(0, S(ph)), d = Math.max(0, -S(ph));
        return { l: [0.2, -0.05, 0.0], rr: [0.05, -0.2, 0.0],
                 al: [0.22, 0.28 + 0.85 * (1 - g)], ar: [0.22, 0.28 + 0.85 * (1 - d)],
                 lean: -0.22, leve: -0.03, tete: -0.25 };
      }
      case 'genou': {
        // un genou monte a la poitrine, tire des deux mains, puis l'autre
        const cote = Math.floor(t / 1.0) % 2, lev = doux(Math.min(1, ((t / 1.0) % 1) / 0.35)) * doux(Math.min(1, (1 - (t / 1.0) % 1) / 0.25));
        const leg = [1.35 * lev, 1.35 * lev - 1.9 * lev, 1.35 * lev - 1.6 * lev];
        const appui = [-0.02, -0.02, 0.0];
        return { l: cote ? leg : appui, rr: cote ? appui : leg,
                 al: [0.06 + 0.85 * lev, 0.28 + 1.25 * lev], ar: [0.06 + 0.85 * lev, 0.28 + 1.25 * lev],
                 lean: 0.03 * lev, leve: 0.01 * lev, tete: 0.0 };
      }
      default: {
        // il fixe la ligne : les yeux qui descendent puis remontent, une grande respiration
        const res = S(t * 0.45 * TA);
        return { l: debG, rr: debD, al: [pend[0] + 0.04 * res, pend[1]], ar: [pend[0] + 0.04 * res, pend[1]],
                 lean: -0.02 - 0.03 * res, leve: 0.006 * res, tete: -0.32 + 0.42 * doux(((t / 2.6) % 1) * 1.6) };
      }
    }
  }

  // LA MECANIQUE AVANT DU SPRINT (23/10, l'auteur : « le cycle de course du sprinter est en
  // cycle arriere et pas un cycle avant ; la poulie ne correspond pas au sprinter mais aux
  // demi-fondeurs et aux coureurs de 400 m a la limite »). Les profils dessines a l'oeil
  // montaient le genou a 0,8 rad et repliaient le talon tres haut DERRIERE, la cuisse encore
  // en arriere — une poulie de coureur de tour — et le moteur l'amplifiait encore de 14 a
  // 26 %. Le seul profil releve sur un vrai sprinteur (`canon`, MediaPipe, tools/biomeca)
  // court tout devant : genou a 1,30 rad, jambe qui traine a peine (-0,46). En foulee veloce
  // (100, 200, 4 x 100), les jambes de chaque profil sont donc calees aux trois quarts sur
  // cette mecanique mesuree, et leur amplification ramenee au tiers ; les bras, le buste, le
  // rebond et la longueur d'appui gardent le caractere de chacun. Le tour (foulee
  // academique) garde sa poulie.
  // DEPUIS LE 23/10, CETTE MECANIQUE EST CELLE D'ASAFA POWELL (`powell`, relevee comme `canon`) :
  // jambes et buste aux trois quarts sur lui — chaque profil en garde un quart. PAS LES BRAS
  // (« les mouvements de bras et de jambe ne sont pas synchronises », l'auteur, 24/10) : son bras
  // releve est celui du cote loin de la camera, cache par le buste quand il passe devant ; melange,
  // il n'allait plus qu'a 0,21 rad devant pour 1,20 derriere, les mains collees aux hanches.
  const melangeTable = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  // PAS DE CYCLE ARRIERE EN PLEINE COURSE (13/11, l'auteur : « attention au cycle de course en pleine course, pas de
  // cycle arriere, respecte bien la technique de course des sprinters »). Mesure (tools/cycle-avant-test.mjs) : a
  // 11,8 m/s, le pied de la jambe libre remontait jusqu'a 56 cm DERRIERE la hanche, talon a 50 cm du sol, la moitie du
  // temps de jambe libre passee derriere le corps — le genou se repliait lentement, cuisse encore en arriere. La
  // technique du sprint : jambe presque tendue a l'impulsion, la cuisse repart aussitot vers l'avant, le talon monte
  // sous la fesse PENDANT que le genou avance, passe au-dessus du genou d'appui, la cuisse monte pres de l'horizontale,
  // puis le pied griffe le sol sous le bassin. L'appui (0 a 1,57) reste celui releve sur Asafa Powell ; le retour de
  // jambe est redessine, et les jambes de chaque profil y sont calees en entier (les bras, le buste et le rebond gardent
  // le caractere de chacun).
  const AVANT = {
    thigh: catmull([[0, 0.55], [0.79, 0.02], [1.45, -0.36], [1.95, -0.06], [2.45, 0.20],
                    [3.14, 0.55], [3.93, 1.00], [4.71, 1.25], [5.50, 1.05]]),
    knee: catmull([[0, -0.70], [0.79, -0.50], [1.45, -0.42], [1.95, -1.45], [2.45, -2.02],
                   [3.14, -2.12], [3.93, -1.95], [4.71, -1.48], [5.50, -0.92]]),
  };
  // (les bras empruntes, voir `brasDe` : avant tout le reste, pour que les deux allures les aient)
  for (const k of Object.keys(GAITS)) {
    const P = GAITS[k];
    if (P.brasDe) { P.arm = GAITS[P.brasDe].arm; P.elbow = GAITS[P.brasDe].elbow; }
  }
  const SPRINT = {};
  const MODELE = GAITS.powell, SUR_LUI = 0.75;
  for (const k of Object.keys(GAITS)) {
    const P = GAITS[k];
    if (P.releve) {
      SPRINT[k] = Object.assign({}, P, {
        thigh: melangeTable(P.thigh, AVANT.thigh, P.versAvant || 0),
        knee: melangeTable(P.knee, AVANT.knee, P.versAvantGenou || 0),
      });
      continue;
    }
    SPRINT[k] = Object.assign({}, P, {
      thigh: AVANT.thigh,
      knee: AVANT.knee,
      ankle: P === MODELE ? P.ankle : melangeTable(P.ankle, MODELE.ankle, SUR_LUI),
      lean: P.lean + (MODELE.lean - P.lean) * SUR_LUI,
      boost: 1 + (P.boost - 1) * 0.35,
    });
  }
  function gaitOf(look) {
    const T = allure === 'veloce' ? SPRINT : GAITS;
    return (look && T[look.gait]) || T.base;
  }

  const ARM_PHASE = armPhaseOf(GAITS.base);

  // ---------------------------------------------------------------------
  // ATHLETES
  // ---------------------------------------------------------------------
  const SKIN = {
    ebene: [74, 46, 32], cacao: [96, 60, 40], acajou: [108, 66, 42],
    noisette: [120, 76, 50], bronze: [142, 92, 58],
    ambre: [176, 122, 78], miel: [198, 150, 104],
    olive: [206, 166, 118], sable: [224, 186, 142],
    clair: [238, 204, 166], porcelaine: [246, 220, 190],
    // La onzieme n'est pas une carnation humaine, et n'entre dans aucun
    // tirage : elle n'existe que pour le plateau du stade des trois soleils
    // (voir SKIN_POOL.namek). Rangee ici quand meme, parce que c'est le seul
    // endroit ou le moteur sait traduire un nom de peau en trois octets.
    vert: [104, 176, 96]
  };
  // Les etapes locales reunissent un plateau tire au hasard parmi toutes
  // les carnations (rien n'empeche deux ou six coureurs de sortir avec la
  // meme couleur, c'est un vrai tirage). A partir du championnat du monde,
  // le plateau reste surtout noir, comme les vraies finales du 100 m, mais
  // toutes les carnations y entrent (l'auteur, 08/11 : « ajoute plus de
  // personnes de couleurs differentes ») : les foncees comptent double.
  const SKIN_POOL = {
    divers: ['ebene', 'cacao', 'acajou', 'noisette', 'bronze', 'ambre',
             'miel', 'olive', 'sable', 'clair', 'porcelaine'],
    sprint: ['ebene', 'ebene', 'cacao', 'cacao', 'acajou', 'noisette',
             'bronze', 'ambre', 'miel', 'olive', 'sable', 'clair', 'porcelaine'],
    namek: ['vert']
  };
  // Un plateau peut imposer sa coiffure.
  //
  // Le peuple du stade des trois soleils est CHAUVE, tous autant qu'ils sont,
  // et c'est la moitie de ce qui le rend reconnaissable : la peau verte sous
  // une natte ou une queue de cheval ne dit plus rien du tout. Le tirage de
  // `lookFor` reste fait quand meme, puis on ecrase le resultat — retirer le
  // tirage decalerait la suite aleatoire, et les huit athletes des deux autres
  // plateaux changeraient tous de visage pour une raison qui ne les concerne
  // pas.
  const POOL_CRANE = { namek: 'shaved' };
  const crane = (pool, tire) => POOL_CRANE[pool] || tire;
  // Et sa tenue.
  //
  // Les sept maillots ordinaires sont vifs et melanges, ce qui va bien a une
  // carnation humaine. Sur une peau verte, un tirage sur deux sortait un
  // maillot vert ou turquoise : l'athlete devenait une silhouette d'une seule
  // couleur, et on ne distinguait plus le torse des bras a trois couloirs de
  // distance. Blanc et violet, la tenue de ce peuple, redonnent le contraste
  // que la peau ne donne plus.
  const POOL_TENUE = {
    namek: [[240, 240, 246], [152, 112, 210], [232, 232, 238], [126, 94, 190]]
  };
  const HAIR_COLS = {
    noir: [28, 22, 22], brun: [56, 36, 24], chatain: [92, 62, 36],
    blond: [188, 154, 88], roux: [148, 74, 38], gris: [176, 176, 182]
  };
  const HAIR = HAIR_COLS.noir;

  function look(o) {
    return {
      build: o.build || 'm',
      // Une carnation se donne par son nom (SKIN) ou, pour un athlete reel,
      // par ses trois octets : la sienne n'a pas a tomber sur l'une des onze.
      skin: Array.isArray(o.skin) ? o.skin : (SKIN[o.skin] || SKIN.cacao),
      jersey: o.jersey,
      shorts: o.shorts || [28, 28, 42],
      shoe: o.shoe || [250, 250, 255],
      hair: o.hair || 'crop',
      hairCol: o.hairCol || HAIR,
      h: Math.max(C.MIN_H, Math.min(C.MAX_H, o.h || 1.80)),
      // Profil de foulee (voir GAITS) et retouches de gabarit : deux athletes
      // de meme taille doivent pouvoir avoir une silhouette et une gestuelle
      // reconnaissables. Absents => foulee historique et gabarit standard.
      gait: o.gait || 'base',
      morph: o.morph || null,
      // UNE TENUE DE VILLE, pour ceux qui ne courent pas. Des manches et un
      // pantalon a la couleur donnee au lieu de bras et de jambes nus, des
      // lunettes, et `civil` : ni dossard ni bandes de kit sur le buste — un
      // starter en dossard avait l'air d'un coureur qui s'est trompe de place.
      manches: o.manches || null,
      pantalon: o.pantalon || null,
      lunettes: o.lunettes || null,
      civil: !!o.civil,
      // CE QUI FAIT QU'ON RECONNAIT UN ATHLETE REEL (voir VEDETTES).
      //
      // `profil` : son corps a lui, sculpte et mesure dans Blender
      // (coureur-vedettes.js) au lieu du corps commun. Ses epaisseurs y sont
      // deja : les facteurs de `morph` ne s'y appliquent plus qu'au squelette
      // — l'ecart des epaules et des hanches.
      // `bandeau` : la couleur d'un bandeau de front.
      // `poignet` : { col, cote } — un poignet eponge, 1 a gauche, -1 a droite.
      // `barbe`   : la couleur d'une barbe courte et d'une moustache.
      // `barbePleine` : une barbe qui descend sous le menton (voir pose).
      // `meches`  : la couleur des vanilles de la coiffure 'twists'.
      // `chaine`  : la couleur d'une chaine au ras du cou, et son pendentif.
      // `allure`  : 'canon' — trois courses au meme chrono (STYLES_CANON).
      // `departParfait` : voir plus bas, a son champ.
      // `rituel`  : sa mise en place dans les blocs (BLOC.rituel, phaseBlocs).
      // `clap`    : son clap au-dessus de la tete, apres la ligne et quand on
      //             le presente (pose).
      // `facettes` : le nombre MINIMUM de faces de chacun de ses volumes au
      //             palier ULTRA (facetCount, sprinter-app.js).
      profil: o.profil || null,
      bandeau: o.bandeau || null,
      poignet: o.poignet || null,
      barbe: o.barbe || null,
      barbePleine: !!o.barbePleine,
      meches: o.meches || null,
      chaine: o.chaine || null,
      allure: o.allure || null,
      // `departParfait` : la marge du depart parfait, multipliee (1,2 = vingt
      //             pour cent de temps de reaction en plus pour decrocher le
      //             « TOP ») ; et un depart parfait porte alors l'image
      //             remanente de la transition parfaite (poussee-gestes.ts).
      departParfait: o.departParfait || 0,
      // `transParfaite` : la marge de la transition parfaite, multipliee
      //             (1,2 = la montee de cadence comptee vingt pour cent plus
      //             franche qu'elle n'est ; voir gradeTransition).
      transParfaite: o.transParfaite || 0,
      // `freinHaie` : la part du freinage d'une haie mal passee que garde le
      //             coureur du joueur (0,8 = vingt pour cent de moins ; voir
      //             adoucir, haies-jeu.js). Rien sur une haie bien passee.
      freinHaie: o.freinHaie || 0,
      // `ouverture` : l'ecart des jambes, en radians — chaque cuisse et chaque
      //             jambe s'ouvrent d'autant vers l'exterieur, a la hanche,
      //             les pieds restant a plat (voir les os des jambes, dans
      //             pose). Il s'efface dans les blocs et au-dessus d'une
      //             haie.
      ouverture: o.ouverture || 0,
      rituel: !!o.rituel,
      clap: !!o.clap,
      // `maillage` : le chemin de son vrai maillage (GLB), dessine en WebGL
      //             par game/vedette-3d.ts a la place des troncs, qui restent
      //             sa doublure tant qu'il n'est pas charge.
      maillage: o.maillage || null,
      facettes: o.facettes || 0,
      // `lisse` : un corps d'un seul tenant — deltoides qui suivent le bras,
      //           fessiers ronds, rotules a la taille du membre (voir pose).
      lisse: !!o.lisse,
      // `pereNoel` : le bonnet et la barbe du Pere Noel, en 3D (course-3d/corps.ts).
      pereNoel: !!o.pereNoel
    };
  }

  // Meme regle que le reste du plateau "sprint" a partir du mondial :
  // que des carnations noires (ebene) pour la finale ZEZE.
  const ZEZE = {
    // Sept athletes, sept foulees et sept gabarits : chacun doit etre
    // reconnaissable de loin a sa silhouette, et de pres a sa gestuelle.
    // Le profil (voir GAITS) porte la biomecanique, morph le gabarit.
    'Benbezi ZEZE': look({ build: 'm', skin: 'ebene', jersey: [214, 48, 62],
      shorts: [26, 26, 40], hair: 'fade', h: 1.86,
      gait: 'whip', morph: { sh: 1.06, hip: 0.98, arm: 1.04, leg: 1.04 } }),
    'Ryan ZEZE': look({ build: 'm', skin: 'ebene', jersey: [48, 132, 232],
      shorts: [24, 30, 52], shoe: [250, 224, 70], hair: 'crop', h: 1.78,
      gait: 'sharp', morph: { sh: 1.02, hip: 0.98, arm: 1.02, leg: 1.06 } }),
    'Mickeal ZEZE': look({ build: 'm', skin: 'ebene', jersey: [44, 190, 128],
      shorts: [22, 34, 32], shoe: [246, 126, 46], hair: 'flattop', h: 1.85,
      gait: 'power', morph: { sh: 1.14, hip: 1.02, arm: 1.16, leg: 1.12 } }),
    'Herman ZEZE': look({ build: 'm', skin: 'ebene', jersey: [246, 150, 40],
      shorts: [34, 26, 22], shoe: [126, 226, 250], hair: 'shaved', h: 2.00,
      gait: 'fluid', morph: { sh: 0.96, hip: 0.94, arm: 0.92, leg: 0.94 } }),
    'Greta ZEZE': look({ build: 'f', skin: 'ebene', jersey: [162, 92, 232],
      shorts: [28, 22, 44], hair: 'bun', h: 1.70,
      gait: 'drive', morph: { sh: 1.12, hip: 1.06, arm: 1.10, leg: 1.14 } }),
    'Ervie ZEZE': look({ build: 'f', skin: 'ebene', jersey: [36, 198, 196],
      shorts: [20, 34, 36], shoe: [250, 224, 70], hair: 'braids', h: 1.75,
      gait: 'glide', morph: { sh: 0.92, hip: 0.94, arm: 0.88, leg: 0.92 } }),
    'Victoire ZEZE': look({ build: 'f', skin: 'ebene', jersey: [236, 96, 178],
      shorts: [36, 22, 36], shoe: [246, 126, 46], hair: 'ponytail', h: 1.63,
      gait: 'cadence', morph: { sh: 0.98, hip: 1.02, arm: 0.96, leg: 1.12 } })
  };

  const PLAYER_LOOK = look({ build: 'm', skin: 'ebene', jersey: [248, 205, 74],
    shorts: [38, 40, 68], hair: 'crop', h: 1.82 });

  // ---------------------------------------------------------------------
  // LES ATHLETES REELS
  // ---------------------------------------------------------------------
  // Des athletes qui existent, et qui ont donne leur accord pour entrer dans
  // le jeu : ils y ont leur nom, leur corps et leur allure. C'est l'exception
  // a la regle du jeu, ou tous les noms sont inventes — et c'est pour cela
  // qu'ils vivent ici, a part, plutot que dans un plateau. Un nom de cette
  // table ne se tire jamais au sort : il n'apparait que la ou un defi
  // l'appelle (voir game/vedettes.ts).
  //
  // Ce qui les rend reconnaissables, dans l'ordre ou l'oeil le lit :
  //   - la silhouette : taille, carrure, et le corps sculpte a leurs mesures
  //     (`profil`, tools/blender/anatomie.py, ATHLETES) ;
  //   - les signes qu'ils portent en course : bandeau, poignet, barbe ;
  //   - la carnation, relevee sur leurs photos et non choisie dans une liste ;
  //   - la tenue, et la foulee.
  const VEDETTES = {
    // LE PERE NOEL EST UN ATHLETE (l'auteur, 15/11) : il court au Village de l'Etoile (stade `noel`). Tenue
    // rouge, pointes noires ; le bonnet et la barbe sont poses sur son corps en 3D (course-3d/corps.ts,
    // habillerPereNoel). Un grand gabarit, une foulee de puissance : il a du chemin a faire cette nuit-la.
    'Père Noël': look({ build: 'm', skin: 'cacao', jersey: [196, 30, 42], shorts: [196, 30, 42], shoe: [24, 22, 24],
      hair: 'ras', hairCol: [236, 236, 232], h: 1.88, gait: 'power', pereNoel: true }),
    // AUREL MANGA — 110 m haies, equipe de France. Bronze mondial en salle du
    // 60 m haies (Birmingham, 2018), bronze europeen en salle (Glasgow, 2019).
    //
    // 1,90 m pour 89 kg. Le bandeau blanc haut sur le front, le poignet
    // eponge blanc au bras GAUCHE — il le porte la d'une course a l'autre,
    // photos de 2018 a aujourd'hui —, la barbe courte et la moustache, le
    // cheveu ras au-dessus du bandeau. La carnation est relevee sur ses
    // joues et ses bras, sous la lumiere des salles : un brun chaud, plus
    // rouge que l'ebene du plateau.
    //
    // SON CORPS EST UN VRAI MAILLAGE (02/10, refait de zero dans Tripo a la
    // demande de l'utilisateur : tools/blender/vedette_tripo.py), dessine
    // par game/vedette-3d.ts ; ces troncs sont sa doublure, le temps qu'il se
    // charge. Ils en portent donc la tenue — la combinaison marine de
    // l'equipe de France, FRANCE en blanc, les pointes orange, relevees sur
    // sa texture — et non plus la violette de ses videos d'entrainement.
    // Le fichier s'appelle manga-* : le deploiement retire ces fichiers de la
    // production tant que son defi n'y est pas ouvert.
    //
    // SON VISAGE N'EST PAS DANS LES TRONCS. A l'echelle de la course, des yeux
    // et un nez en troncs de cone faisaient un masque plutot qu'un visage : on
    // le reconnait a son maillage, et de pres sur son portrait (public/vedettes/).
    //
    // LA FOULEE EST PROVISOIRE. `sharp` est celle d'un coureur de frequence,
    // buste haut — la plus proche d'un hurdleur parmi celles du jeu. Elle
    // sera remplacee par la sienne, relevee sur ses videos.
    'Aurel MANGA': look({ build: 'm', skin: [104, 62, 44], profil: 'manga',
      jersey: [29, 33, 78], shorts: [29, 33, 78], shoe: [214, 81, 33],
      hair: 'ras', h: 1.90, gait: 'sharp',
      // `sh` : l'ecart des epaules du squelette, ou le jeu pose ses bras. Il
      // est celui de son MAILLAGE, comme pour Meba (03/10, a la demande de
      // l'utilisateur, « donne-lui un physique plus imposant ») : son corps
      // Tripo, elargi de dix pour cent du buste aux bras (vedette_tripo.py,
      // CARRURE), a ses epaules a 1,14, et y est cale (--sh 1.14 --hip 1.0).
      // Ses troncs de doublure gardent les epaisseurs de leur sculpture
      // (carrure 1,06) : leurs bras s'ecartent d'un centimetre, sous le deltoide.
      morph: { sh: 1.14 },
      bandeau: [244, 244, 246], poignet: { col: [244, 244, 246], cote: 1 },
      // SON SKIN SE RELEVE MIEUX D'UNE HAIE MAL PASSEE (03/10, a la demande de
      // l'auteur : « reduit de 20 % le freinage suite a un mauvais passage de
      // haie ») : chaque perte d'une faute — appel, rythme, jambe, ciseau,
      // plafond de l'intervalle, frappes en vol, haie percutee — est un
      // cinquieme plus petite (haies-jeu.js, adoucir). Seul le coureur du
      // joueur passe par haies-pas.js : Aurel adversaire n'y gagne rien.
      freinHaie: 0.8,
      // SES TROIS COURSES (03/10) : celles de Meba-Mickael, tirees a chaque
      // tentative (STYLES_CANON). Voir le stade du defi, plus haut.
      allure: 'canon',
      // LES JAMBES UN PEU OUVERTES (03/10, a la demande de l'auteur : « ecarte
      // un peu plus les jambes des deux skins, ils marchent comme des
      // poupees ») : droites sous la hanche, ses cuisses se touchaient et ses
      // pieds tombaient sur une seule ligne. Voir `ouverture`.
      ouverture: 0.08,
      barbe: [50, 34, 28], maillage: 'vedettes/manga-corps.glb' }),

    // MEBA-MICKAEL ZEZE — sprint, equipe de France. 9"99 au 100 m et 19"97 au
    // 200 m, le meme apres-midi de juillet 2022 ; premier
    // relayeur du 4 x 100 m francais, finaliste olympique a Paris (2024),
    // vice-champion d'Europe du relais a Amsterdam (2016) et a Munich (2022).
    // 1,77 m pour 74 kg selon la FFA (les autres sources donnent 1,74 a 1,75).
    //
    // SON NOM. Le prenom est compose — Meba-Mickael — et le nom est ZEZE. Il
    // n'a rien a voir avec « Mickeal ZEZE », l'un des sept de la finale
    // intergalactique : lookFor() cherche les ZEZE par nom EXACT, et l'accent
    // comme le prenom compose les separent.
    //
    // CE QU'ON RECONNAIT, releve sur ses photos et ses videos : les cheveux
    // noirs courts, du volume sur le dessus, degrades sur les cotes (ses
    // photos de face et de profil ; les vanilles blond miel et le bandeau noir
    // de ses videos de course, portes jusqu'au 01/10, ont ete retires a la
    // demande de l'utilisateur) ; la barbe pleine, carree sous la machoire ; la chaine en
    // or au ras du cou ; les pointes jaune fluo de ses entrainements. La
    // carnation est relevee a son cou, a l'ombre du projecteur. La tenue est
    // le blanc de l'equipe de France, short bleu marine — sans aucun logo.
    //
    // SA COURSE, SES GESTES : l'allure canon et ses trois courses (setPace,
    // STYLES_CANON), la foulee de base des autres coureurs (depuis le 02/10),
    // le V renverse dans les blocs (BLOC.rituel), le clap au-dessus
    // de la tete (pose). Et soixante-quatre facettes au moins par volume a
    // l'ultra : c'est le skin premium de l'evenement.
    // (peau eclaircie le 30/09, comme celle du maillage : qu'on le distingue)
    'Méba-Mickael ZÉZÉ': look({ build: 'm', skin: [112, 69, 53], profil: 'meba',
      jersey: [242, 244, 248], shorts: [30, 44, 110], shoe: [214, 240, 44],
      // SES CHEVEUX, SUR SES PHOTOS (01/10, a sa demande) : noirs, courts,
      // du volume sur le dessus, degrades sur les cotes, sans bandeau — les
      // vanilles blondes et le bandeau du 30/09 ne lui ressemblaient pas.
      hair: 'fade', hairCol: [22, 18, 17],
      // SES EPAULES ET SON BASSIN SONT CEUX DE SON MAILLAGE (02/10) : le corps
      // cartoon de Quaternius avait ses jointures a 0,185 et 0,100 ; remis a
      // 0,154 et 0,082, ses bras rentraient dans le buste. Le rig du jeu s'y
      // aligne, pour que mains et pieds tombent juste (le clap, les blocs).
      // Son corps refait dans Tripo (02/10, tools/blender/vedette_tripo.py) les
      // a lus a 0,184 et 0,097, et y est cale (--sh 1.20 --hip 1.22).
      // SA TECHNIQUE DE COURSE EST CELLE DES AUTRES (02/10, a sa demande :
      // « recupere celle des assets classiques ») : la foulee de base, pas
      // GAITS.canon. Son allure (`allure`, ses trois courses) reste la sienne.
      // Les bras plus fins (02/10, a sa demande) : `arm` affine ceux de sa
      // doublure en tubes, comme meba_cartoon.py (BRAS) ceux du maillage
      // cartoon. Le corps Tripo garde les bras de son dessin.
      h: 1.77, morph: { sh: 1.20, hip: 1.22, arm: 0.80 },
      barbe: [36, 26, 24], barbePleine: true,
      chaine: [226, 184, 72], allure: 'canon', rituel: true, clap: true,
      // SON SKIN PART PLUS FORT : vingt pour cent de chances en plus de
      // decrocher le depart parfait, qui s'allume alors comme une transition
      // parfaite — le halo ET l'image remanente.
      // ET IL RELANCE MIEUX (02/10, a la demande de l'auteur : « le skin
      // apporte 20 % de reussite sur les departs canon et transition
      // parfaite ») : vingt pour cent de marge aussi sur la transition.
      departParfait: 1.2, transParfaite: 1.2,
      // les jambes un peu ouvertes, comme Aurel (03/10 ; voir `ouverture`)
      ouverture: 0.08,
      facettes: 64, lisse: true, maillage: 'vedettes/meba.glb' })
  };

  const JERSEYS = [[64, 178, 235], [72, 214, 132], [236, 92, 88],
                   [176, 108, 235], [46, 206, 190], [246, 166, 52],
                   [226, 96, 168]];
  const SHOES = [[250, 250, 255], [250, 224, 70], [246, 126, 46],
                 [126, 226, 250]];
  const HAIRS = ['crop', 'fade', 'shaved', 'bun', 'ponytail', 'braids',
                 'flattop'];

  // Generateur deterministe : un meme nom donne toujours le meme athlete.
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0);
  }

  // LE PRENOM DIT LE GENRE (4/12/2026, l'auteur : « une validation automatique empechant toute inversion entre un prenom
  // masculin/feminin et son modele 3D ») : le genre d'un adversaire etait tire au hasard (un sur trois en femme) — Lina
  // Fontaine courait dans un corps d'homme, Enzo Roy et Rayan Girard dans des corps de femme. Les prenoms des listes
  // d'etapes ont maintenant leur genre ; seuls les noms de fantaisie (Ash, Kai, Neo, Nova...) gardent le tirage.
  // (un prenom ajoute a une liste d'etape doit etre range ici ; sinon il est tire au hasard)
  const PRENOMS_F = new Set(['Adele', 'Ana', 'Aurore', 'Awa', 'Celeste', 'Clemence', 'Dorka', 'Emese', 'Freya', 'Greta',
    'Ines', 'Iris', 'Juno', 'Lea', 'Leilani', 'Lilith', 'Lina', 'Lisa', 'Margaux', 'Nina', 'Nyx', 'Sitara', 'Sofia',
    'Stella', 'Victoire']);
  const PRENOMS_M = new Set(['Adam', 'Auguste', 'Aurel', 'Axel', 'Bastien', 'Bela', 'Benbezi', 'Bilal', 'Cyprien', 'Dan',
    'Eddie', 'Elias', 'Enzo', 'Erik', 'Ethan', 'Felix', 'Gabor', 'Gaspard', 'Herman', 'Hugo', 'Idris', 'Idriss', 'Igor',
    'Ilan', 'Ilyes', 'Ivan', 'Jett', 'Karim', 'Ken', 'Kenji', 'Kylian', 'Lars', 'Leandre', 'Leo', 'Leon', 'Levente',
    'Liam', 'Louis', 'Lucas', 'Malik', 'Malo', 'Marko', 'Mathis', 'Max', 'Mickeal', 'Milo', 'Moussa', 'Méba-Mickael',
    'Nael', 'Nathan', 'Nils', 'Noah', 'Noam', 'Nolan', 'Octave', 'Orin', 'Orion', 'Otto', 'Paul', 'Quentin', 'Rayan',
    'Rex', 'Rick', 'Ryan', 'Samuel', 'Souleymane', 'Sven', 'Teva', 'Theo', 'Thibault', 'Timo', 'Tom', 'Victor', 'Vince',
    'Vlad', 'Yanis', 'Yohan', 'Zoltan']);
  function genreDuPrenom(name) {
    const p = String(name || '').split(' ')[0];
    return PRENOMS_F.has(p) ? 'f' : PRENOMS_M.has(p) ? 'm' : null;
  }

  // LES JOUEURS DONT LE PSEUDO NE DIT PAS LE GENRE (21/12/2026, l'auteur : « Jodyteacher, c'est un gars, pas une
  // fille »). Un pseudo absent des listes de prenoms tire son genre au hasard (34 % 'f', plus bas) : on fixe ici ce
  // que l'on sait du joueur. Les autres tirages (peau, maillot, taille, chaussures) ne bougent pas. Cle : le nom en
  // minuscules. (Le film de cloture du 20/12 le montre ainsi : homme, coupe 'fade'.)
  const RETOUCHES_JOUEURS = { jodyteacher: { build: 'm', hair: 'fade' } };

  function lookFor(name, pool) {
    if (ZEZE[name]) return ZEZE[name];
    if (VEDETTES[name]) return VEDETTES[name];
    let s = hashSeed(name + '|' + (pool || 'divers'));
    const nx = () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
    const skins = SKIN_POOL[pool] || SKIN_POOL.divers;
    const skin = skins[Math.floor(nx() * skins.length)];
    // Les cheveux clairs ne vont qu'avec les carnations claires.
    const pale = ['sable', 'clair', 'porcelaine', 'olive'].indexOf(skin) >= 0;
    const hairs = pale ? ['noir', 'brun', 'chatain', 'blond', 'roux']
                       : ['noir', 'noir', 'brun'];
    const tire = nx() < 0.34 ? 'f' : 'm';   // (tire quand meme : les tirages suivants, peau, maillot..., ne bougent pas)
    const retouche = RETOUCHES_JOUEURS[String(name || '').toLowerCase()] || null;
    return look({
      build: (retouche && retouche.build) || genreDuPrenom(name) || tire,
      skin: skin,
      jersey: (POOL_TENUE[pool] || JERSEYS)[
        Math.floor(nx() * (POOL_TENUE[pool] || JERSEYS).length)],
      shorts: [26 + Math.floor(nx() * 14), 26 + Math.floor(nx() * 10),
               36 + Math.floor(nx() * 16)],
      shoe: SHOES[Math.floor(nx() * SHOES.length)],
      // (la coiffure se tire quand meme : les tirages suivants ne bougent pas)
      hair: crane(pool, ((h) => (retouche && retouche.hair) || h)(HAIRS[Math.floor(nx() * HAIRS.length)])),
      hairCol: HAIR_COLS[hairs[Math.floor(nx() * hairs.length)]],
      h: C.MIN_H + nx() * (C.MAX_H - C.MIN_H)
    });
  }

  // ---------------------------------------------------------------------
  // PISTE
  // ---------------------------------------------------------------------
  // La piste est celle de World Athletics : deux demi-cercles de 36,50 m de
  // rayon a la corde, relies par deux lignes droites de 84,39 m. Le detail
  // des cotes est dans docs/piste-athletisme.md.
  //
  // Le 200 m enchaine un virage puis une ligne droite ; le 100 m est le meme
  // trace avec un virage de longueur nulle. Le 400 m et le relais sont un
  // tour complet : ce meme virage + ligne droite, suivis d'un second
  // demi-tour tourne de 180 degres.
  //
  // Tout le monde court la meme distance — c'est la regle de l'athletisme,
  // et c'est aussi ce qui rend le jeu juste : le couloir ne change pas le
  // chrono possible. Ce qui change d'un couloir a l'autre, c'est OU l'on
  // demarre : voir bend1(), qui fabrique le depart en quinconce a partir du
  // seul rayon.
  function Track(race) {
    this.arc = race.arc;
    this.straight = race.straight;
    this.fullLap = !!race.fullLap;
    this.total = this.fullLap ? 2 * (race.arc + race.straight) : race.arc + race.straight;
    this.curved = race.arc > 0;
    this.relay = !!race.relay;
    this.legs = race.legs || 0;
    this.legLength = race.legLength || 0;
    // LA PISTE COUVERTE (piste-salle.js) : un anneau qu'on tourne une ou deux
    // fois, avec sa propre geometrie (rayon, couloirs, virages releves).
    this.salle = race.salle || null;
    if (this.salle) { this.total = race.total; this.fullLap = true; this.curved = true; }
    // le nombre de couloirs : six sur l'anneau couvert et sur sa ligne droite centrale (le plan
    // de Val-de-Reuil), huit partout ailleurs
    this.lanes = this.salle ? this.salle.couloirs : race.salleDroite ? race.couloirs : C.LANE_COUNT;
  }
  // L'anneau couvert, couloir de rayon r : ou en est-on, `s` metres apres le
  // depart ? On compte depuis l'arrivee (u, metres apres la ligne) : le depart en
  // quinconce en sort tout seul, chaque couloir parcourant `total`. Meme repere
  // que la piste exterieure : arrivee en (0, -r), premier virage autour de
  // l'origine, ligne droite opposee en y = r, second virage autour de (S, 0).
  // `theta` = angle tourne depuis la ligne (le cap vaut pi - theta), `bend` =
  // 1 ou 2 dans un virage, 0 en ligne droite, `v` = angle dans le virage ou
  // abscisse sur la droite.
  // LES VIRAGES SONT ALLONGES (piste-salle.js : 35 m de ligne droite, 65 m de virage au
  // couloir 1) : `r` reste la distance a l'axe en ligne droite ; dans un virage, on suit
  // la parallele au bord interieur a r - rayon metres, `v` est son angle (0 a pi) et
  // `theta` le cap tourne.
  //
  // LE 400 M SE RABAT (piste-salle.js, rabattement) : chaque couloir court dans le sien jusqu'a la sortie
  // du second virage, rejoint la corde en diagonale sur la ligne droite d'arrivee (`decal` : l'ecart de
  // rayon deja rattrape), puis fait son dernier tour sur la ligne de mesure du couloir 1.
  Track.prototype.boucle = function (s, r) {
    const P = this.salle, d = r - P.rayon;
    if (P.rabat) {
      const R = P.rabattement(d, this.total), r1 = P.rayon + R.d1;
      if (s < R.avant) return this.surBoucle(R.u0 + s - (P.tours || 1) * R.tour, d);
      if (s < R.avant + R.diag) {
        const t = (s - R.avant) / R.diag;
        return { bend: 0, v: t * this.straight, theta: 2 * Math.PI, tours: 0, moitie: 1, decal: t * (r1 - r) };
      }
      return Object.assign(this.surBoucle(s - this.total, R.d1), { decal: r1 - r });
    }
    return this.surBoucle(s - this.total, d);
  };
  // `brut` : metres apres l'arrivee (negatif avant), sur la boucle a d metres du bord interieur
  Track.prototype.surBoucle = function (brut, d) {
    const P = this.salle;
    const S = this.straight, B = P.longueurVirage(d), L = 2 * S + 2 * B;
    const n = Math.floor(brut / L);
    let u = brut - n * L;
    const tours = 2 * Math.PI * (n + (this.salle.tours || 1));
    if (u < B) { const v = P.phiVirage(u, d); return { bend: 1, v, theta: P.capVirage(v), tours, rem: B - u }; }
    u -= B;
    if (u < S) return { bend: 0, v: u, theta: Math.PI, tours, moitie: 0 };
    u -= S;
    if (u < B) { const v = P.phiVirage(u, d); return { bend: 2, v, theta: Math.PI + P.capVirage(v), tours, rem: B - u }; }
    return { bend: 0, v: u - B, theta: 2 * Math.PI, tours, moitie: 1 };
  };
  // Le point de la boucle `b` au rayon `r` (r peut differer du couloir : relais, bords peints).
  Track.prototype.pointDeBoucle = function (b, r) {
    const S = this.straight;
    r += b.decal || 0;
    if (b.bend) { const q = this.salle.virage(b.v, r - this.salle.rayon); return b.bend === 1 ? [-q[0], -q[1]] : [S + q[0], q[1]]; }
    return b.moitie === 0 ? [b.v, r] : [S - b.v, -r];
  };
  // LA PISTE COUVERTE SOUS LE COUREUR (piste-salle.js), a la vitesse v : ce qu'elle lui prend (`perte`,
  // m/s² negatifs — la montee d'un virage, la force centrifuge que le devers ne porte pas) et ce qu'elle lui
  // rend (`gain`, la descente). Runner.stepPlayer y applique le rythme du joueur.
  Track.prototype.accelPente = function (s, lane, v) {
    const P = this.salle;
    if (!P || !P.pente) return { perte: 0, gain: 0 };
    const r = this.radius(lane);
    const z = (q) => { const b = this.boucle(q, r); return b.bend ? P.hauteur(b.v, r + (b.decal || 0) - P.rayon) : 0; };
    const g = (z(s + 0.5) - z(s - 0.5));
    let perte = g > 0 ? -9.81 * g * P.pente.monte : 0;
    const gain = g < 0 ? -9.81 * g * P.pente.descend : 0;
    const b = this.boucle(s, r);
    if (b.bend && v) {
      const d = r + (b.decal || 0) - P.rayon;
      perte -= P.serre * Math.max(0, v * v / P.rayonVirage(b.v, d) - 9.81 * P.devers(b.v, d));
    }
    return { perte, gain };
  };
  // LE PELOTON DU 400 M EN SALLE (piste-salle.js) : la part de la diagonale de rabattement faite (0 avant
  // la ligne, 1 a la corde), et l'ecart du coureur a la ligne de mesure du couloir 1, en travers.
  Track.prototype.rabattu = function (s, lane) {
    const P = this.salle;
    if (!P || !P.rabat) return 0;
    const R = P.rabattement(this.radius(lane) - P.rayon, this.total);
    return Math.min(1, Math.max(0, (s - R.avant) / R.diag));
  };
  // `travers` : sa place une fois rabattu, en metres vers l'exterieur depuis la ligne de mesure du couloir 1 — la
  // corde, l'epaule ou le couloir 2 (piste-salle.js, PELOTON ; sprinter-app.js la tient a jour, coureur par coureur).
  // Sans elle, la corde.
  Track.prototype.enTravers = function (s, lane, travers) {
    const k = this.rabattu(s, lane);
    return (this.radius(lane) - this.radius(0)) * (1 - k) + (travers || 0) * k;
  };
  // Deux coureurs de la piste couverte au contact : rabattus (ou en train de l'etre) et colles l'un a l'autre.
  // `zone` : P.contact (l'accrochage subi) ou P.coude (a portee de coude).
  Track.prototype.auContact = function (a, b, zone) {
    const P = this.salle;
    if (!P || !P.rabat || !this.rabattu(a.d, a.lane) || !this.rabattu(b.d, b.lane)) return false;
    const Z = zone || P.contact;
    return Math.abs(a.d - b.d) < Z.long && Math.abs(this.enTravers(a.d, a.lane, a.travers) - this.enTravers(b.d, b.lane, b.travers)) < Z.large;
  };
  /**
   * LA PLACE DE CHACUN EN TRAVERS AU PELOTON (piste-salle.js, PELOTON), a chaque pas : `travers` (ou il est, qui
   * glisse en PELOTON.glisse secondes), `traversVise` (ou il va), `enferme` (le joueur seul). Dans l'ordre de course :
   * le premier prend la corde ; a moins de PELOTON.long d'un coureur deja place devant ou a sa hauteur, sa place est
   * prise et l'on court a l'epaule, puis au couloir 2 pour un troisieme de front. LE JOUEUR NE SORT PAS DU COULOIR 1
   * DE LUI-MEME : la corde et l'epaule prises, il reste ou il est, enferme (retenir) — a lui de choisir le couloir 2
   * (`couloir2`, sprinter-app.js, changerCouloir).
   */
  Track.prototype.placerPeloton = function (runners, dt) {
    const P = this.salle;
    if (!P || !P.rabat) return;
    const PE = P.peloton, k = 1 - Math.exp(-3 * dt / PE.glisse);
    const ordre = runners.filter(r => r && Number.isFinite(r.d)).sort((a, b) => b.d - a.d);
    const places = [];
    for (const r of ordre) {
      const libre = (x) => !places.some(q => q.d - r.d > -0.3 && q.d - r.d < PE.long && Math.abs(q.x - x) < 0.3);
      const dedans = this.rabattu(r.d, r.lane) >= 0.5;
      let x;
      r.enferme = false;
      if (!dedans) x = 0;
      else if (r.isPlayer && r.couloir2) x = PE.dehors;
      else if (libre(PE.corde)) x = PE.corde;
      else if (libre(PE.epaule)) x = PE.epaule;
      else if (r.isPlayer) { x = r.traversVise === PE.epaule ? PE.epaule : PE.corde; r.enferme = true; }
      else x = libre(PE.dehors) ? PE.dehors : PE.dehors + PE.epaule;
      if (dedans) places.push({ d: r.d, x });
      r.traversVise = x;
      r.travers = r.travers == null ? x : r.travers + (x - r.travers) * k;
    }
  };
  /**
   * ENFERME (placerPeloton), le joueur ne court pas plus vite que le coureur juste devant lui a sa place : il le
   * suit a PELOTON.garde metres. Retient `r.v` et rend le coureur qui le retient, ou null.
   */
  Track.prototype.retenir = function (r, runners) {
    const P = this.salle;
    if (!P || !P.rabat || !r.enferme || r.couloir2) return null;
    const PE = P.peloton;
    let devant = null;
    for (const o of runners) {
      if (o === r || this.rabattu(o.d, o.lane) < 0.5 || Math.abs((o.travers || 0) - (r.travers || 0)) > 0.3) continue;
      const ecart = o.d - r.d;
      if (ecart > 0 && ecart < PE.bloque && (!devant || ecart < devant.d - r.d)) devant = o;
    }
    if (devant) r.v = Math.min(r.v, Math.max(0, devant.v + 3 * (devant.d - r.d - PE.garde)));
    return devant;
  };
  // LE CHEMIN DE PLUS LOIN DE LA CORDE : rabattu, on mesure sa course sur la ligne de mesure du couloir 1 ; a
  // `travers` metres de plus vers l'exterieur, un virage est plus long (pi x travers par virage entier, quelle que
  // soit sa forme). Rend la part de chaque pas qui avance sur la ligne du couloir 1 : 1 en ligne droite.
  Track.prototype.trajetPeloton = function (s, lane, travers) {
    const P = this.salle;
    if (!P || !P.rabat || !(travers > 0.01)) return 1;
    const k = this.rabattu(s, lane);
    if (k < 1) return 1;
    const b = this.boucle(s, this.radius(lane));
    if (!b.bend) return 1;
    return P.longueurVirage(P.mes1) / P.longueurVirage(P.mes1 + travers);
  };
  // Rayon de la ligne de mesure du couloir (lane compte a partir de zero) :
  // la trajectoire du coureur, pas le milieu du couloir.
  Track.prototype.radius = function (lane) {
    const P = this.salle;
    if (P) return lane === 0 ? P.rayon + P.mes1 : P.rayon + lane * P.couloir + P.mesN;
    return lane === 0 ? C.R1 + C.MES_1 : C.R1 + lane * C.LANE_W + C.MES_N;
  };
  // Rayon d'une ligne peinte : edge(0) est la corde, edge(8) le bord
  // exterieur du huitieme couloir.
  Track.prototype.edge = function (e) { return this.salle ? this.salle.rayon + e * this.salle.couloir : C.R1 + e * C.LANE_W; };
  // Longueur du PREMIER virage, pour un rayon donne — et c'est la que se
  // fabrique le depart en quinconce.
  //
  // Sur un tour complet, le second virage est un demi-tour entier : le
  // coureur du couloir 8 y parcourt pi x 45,24 = 142,13 m la ou celui du
  // couloir 1 en parcourt 115,61. Comme tout le monde court 400 m et finit
  // sur la meme ligne, ce que le couloir exterieur prend au second virage,
  // il ne l'a pas au premier : il n'en fait que 400 - 2 x 84,39 - 142,13 =
  // 89,09 m, donc il demarre plus loin dans la courbe. C'est exactement le
  // decalage de 53,03 m qu'on lit sur une vraie piste.
  //
  // Sur un demi-tour (200 m), le virage vaut 115,61 m pour tous les
  // couloirs — 200 moins la ligne droite — et c'est l'angle balaye qui
  // diminue vers l'exterieur.
  Track.prototype.bend1 = function (r) {
    // piste couverte : ce qui reste du premier virage au depart (depart en quinconce)
    if (this.salle) { const b = this.boucle(0, r); return b.bend === 1 ? b.rem : 0; }
    return this.fullLap ? this.total - 2 * this.straight - Math.PI * r : this.arc;
  };
  Track.prototype.posR = function (v, r, onBend) {
    if (this.salle && onBend) { const q = this.salle.virage(v, r - this.salle.rayon); return [-q[0], q[1]]; }
    if (this.curved && onBend) return [-r * Math.sin(v), r * Math.cos(v)];
    return [v, this.curved ? r : r];
  };
  // Second demi-tour : meme forme que le premier, tournee de 180 degres et
  // translatee pour raccorder au bout de la premiere ligne droite. Ici le
  // virage est toujours un demi-tour complet, quel que soit le rayon.
  //
  // PASSE LA LIGNE, LE TOUR CONTINUE. La ligne droite opposee s'arrete a
  // l'arrivee, et la ou elle s'arrete commence le premier virage : c'est un
  // ovale. Les vingt-six metres de decelaration filaient pourtant tout droit
  // dans le prolongement, et le decor avec eux (voir samples) : au depart de
  // chaque 400 m, une bande de piste et ses gradins traversaient en biais les
  // couloirs du premier virage, et le coureur du couloir 8 finissait sa course
  // dans la tribune. Au-dela de la ligne, on suit donc le premier virage.
  Track.prototype.posLap2 = function (s2, r) {
    const B = Math.PI * r, S = this.straight;
    if (s2 < B) {
      const phi = (B - s2) / r;
      return [S + r * Math.sin(phi), -r * Math.cos(phi)];
    }
    const e = s2 - B - S;
    if (e > 0) return [-r * Math.sin(e / r), -r * Math.cos(e / r)];
    return [S - (s2 - B), -r];
  };
  // Position a la distance s, pour un rayon donne directement (pas
  // necessairement une ligne de mesure : sert aussi au rendu, qui dessine
  // des reperes a des rayons arbitraires comme les bords de piste).
  //
  // Le trace boucle exactement : a s = total, tous les rayons tombent sur
  // [0, -r], c'est-a-dire sur une meme ligne d'arrivee radiale. Et pour le
  // couloir 1 d'un tour complet, bend1 vaut pi x 36,80, donc le depart
  // tombe lui aussi sur cette ligne — le tour est parfait, comme sur une
  // vraie piste.
  Track.prototype.posAtR = function (s, r) {
    if (this.salle) return this.pointDeBoucle(this.boucle(s, r), r);
    const A = this.bend1(r);
    if (this.fullLap && s >= A + this.straight) {
      return this.posLap2(s - A - this.straight, r);
    }
    if (s < A) {
      const phi = (A - s) / r;
      return [-r * Math.sin(phi), r * Math.cos(phi)];
    }
    return [s - A, r];
  };
  Track.prototype.pos = function (s, lane) {
    if (!this.curved) return [s, C.LANE_W * (lane + 0.5)];
    return this.posAtR(s, this.radius(lane));
  };

  /**
   * LE MEME POINT, DECALE LATERALEMENT DANS LE COULOIR.
   *
   * `dr` est un ecart en metres par rapport a la ligne de mesure du couloir.
   * Il sert au relais, ou deux coequipiers partagent un couloir : l'un serre
   * la corde, l'autre court a l'exterieur.
   *
   * POURQUOI UNE FONCTION A PART, ET NON UN COULOIR FRACTIONNAIRE. `pos()`
   * tire l'abscisse curviligne du rayon : `bend1(r)` raccourcit quand le
   * rayon grandit, ce qui est exactement le depart en quinconce. Pour deux
   * couloirs voisins c'est juste — chacun court sa propre distance. Pour deux
   * coureurs du MEME couloir, c'est faux : places tous les deux a 112 m, ils
   * se retrouvaient a **1,9 m l'un de l'autre** a l'ecran, le plus a
   * l'exterieur en avant. Une transmission que le serveur declare au contact
   * s'affichait donc a deux bonnes foulees d'ecart.
   *
   * On garde donc l'abscisse du couloir — le meme angle pour les deux — et on
   * ne bouge que le rayon.
   */
  Track.prototype.posDemi = function (s, lane, dr) {
    if (!dr) return this.pos(s, lane);
    if (!this.curved) return [s, C.LANE_W * (lane + 0.5) + dr];
    if (this.salle) { const rRef = this.radius(lane); return this.pointDeBoucle(this.boucle(s, rRef), rRef + dr); }
    const rRef = this.radius(lane), r = rRef + dr;
    const A = this.bend1(rRef);
    if (this.fullLap && s >= A + this.straight) {
      const s2 = s - A - this.straight, B = Math.PI * rRef;
      if (s2 < B) {
        const phi = (B - s2) / rRef;
        return [this.straight + r * Math.sin(phi), -r * Math.cos(phi)];
      }
      // passe la ligne, dans le premier virage (voir posLap2)
      const e = s2 - B - this.straight;
      if (e > 0) return [-r * Math.sin(e / rRef), -r * Math.cos(e / rRef)];
      return [this.straight - (s2 - B), -r];
    }
    if (s < A) {
      const phi = (A - s) / rRef;
      return [-r * Math.sin(phi), r * Math.cos(phi)];
    }
    return [s - A, r];
  };
  // Le meme point, mais exprime comme un echantillon du rendu :
  // [surVirage, v, moitie]. Sur un virage v est l'angle, sur une ligne
  // droite c'est l'abscisse depuis le debut de cette droite. Cela permet de
  // tracer un repere RADIAL — un trait qui traverse le couloir a angle
  // constant — au lieu de relier deux points pris a la meme distance
  // parcourue, qui sur un virage ne sont pas alignes sur le meme rayon.
  Track.prototype.markAt = function (s, lane) {
    if (!this.curved) return [false, s, 0];
    if (this.salle) { const b = this.boucle(s, this.radius(lane)); return b.bend ? [true, Math.PI - b.v, b.bend - 1] : [false, b.v, b.moitie]; }
    const r = this.radius(lane), A = this.bend1(r), S = this.straight;
    if (this.fullLap && s >= A + S) {
      const s2 = s - A - S, B = Math.PI * r;
      if (s2 < B) return [true, (B - s2) / r, 1];
      // passe la ligne, dans le premier virage (voir posLap2)
      if (s2 - B > S) return [true, Math.PI - (s2 - B - S) / r, 0];
      return [false, s2 - B, 1];
    }
    if (s < A) return [true, (A - s) / r, 0];
    return [false, s - A, 0];
  };
  Track.prototype.heading = function (s, lane) {
    if (!this.curved) return 0;
    // cap continu sur plusieurs tours : pi au depart dans le premier virage, -pi a l'arrivee d'un tour
    if (this.salle) { const b = this.boucle(s, this.radius(lane)); return Math.PI - b.theta - b.tours; }
    const r = this.radius(lane), A = this.bend1(r);
    if (this.fullLap && s >= A + this.straight) {
      const s2 = s - A - this.straight, B = Math.PI * r;
      if (s2 < B) return (B - s2) / r - Math.PI;
      // passe la ligne, le cap tourne avec le premier virage (voir posLap2)
      const e = s2 - B - this.straight;
      if (e > 0) return -Math.PI - e / r;
      return -Math.PI;
    }
    if (s >= A) return 0;
    return (A - s) / r;
  };
  Track.prototype.lean = function (s, lane, v) {
    if (!this.curved) return 0;
    const r = this.radius(lane), A = this.bend1(r);
    // Distance restant a courir dans le virage, ou null hors virage.
    let rem = null;
    if (this.salle) { const b = this.boucle(s, r); rem = b.bend ? b.rem : null; }
    else if (this.fullLap && s >= A + this.straight) {
      const s2 = s - A - this.straight, B = Math.PI * r;
      if (s2 < B) rem = B - s2;
    } else if (s < A) {
      rem = A - s;
    }
    if (rem === null) return 0;
    const a = Math.atan((v * v) / (9.81 * r));
    const fade = Math.max(0, Math.min(1, rem / 9));
    // En debut de courbe (depart en quinconce, ou en sortie du second
    // virage), l'orientation (headAng) peut depasser 90 degres : combinee
    // a l'inclinaison laterale, la projection isometrique ecrasait
    // visuellement le coureur. On attenue donc l'inclinaison quand le cap
    // s'ecarte trop de l'axe de course, pour ne la laisser pleinement
    // visible qu'une fois le coureur revenu vers cet axe.
    const heading = Math.abs(this.heading(s, lane));
    const tempered = Math.max(0.4, 1 - heading / (Math.PI * 0.85));
    return Math.min(a, 0.38) * fade * tempered;
  };

  // ---------------------------------------------------------------------
  // COUREUR
  // ---------------------------------------------------------------------
  function Runner(name, lane, opts) {
    opts = opts || {};
    this.name = name;
    this.lane = lane;
    this.isPlayer = !!opts.isPlayer;
    this.look = this.isPlayer ? PLAYER_LOOK : lookFor(name, opts.pool);
    this.d = 0; this.v = 0;
    this.finished = false; this.finishTime = null;
    this.stride = alea() * TAU;
    this.lastStep = 0;
    this.stumbleTimer = 0; this.fallAnim = 0; this.lastKey = null;
    // depart : reaction, cadence de poussee, note de transition
    this.reaction = null; this.reactBonus = 0; this.jumped = false;
    this.freeze = 0; this.pressTimes = []; this.stumbledInDrive = false;
    /** Tous les appuis de la course, faux pas compris, en secondes de course (cadence.ts). */
    this.appuis = [];
    // Relais : note du passage recu, et ecart entre les deux touches.
    this.passGrade = null; this.passGap = 0;
    // Ou commence la portion de ce coureur, et sur quelle longueur il se met
    // en action. Zero et DRIVE_END pour une course ordinaire — un relayeur,
    // lui, demarre a 100, 200 ou 300 metres du depart, et dispose de trente
    // metres de lancement au lieu de quinze de poussee. Sans ces deux
    // reperes, la transition serait notee au mauvais endroit et le troisieme
    // relayeur serait juge sur une phase qu'il a franchie depuis longtemps.
    this.legStart = 0;
    /**
     * OU S'ARRETE CE RELAYEUR, en metres absolus.
     *
     * Un relayeur ne court pas jusqu'a l'arrivee : sa course finit au bout de
     * SA zone de transmission. Sans cette borne, le donneur continuait tout
     * droit apres avoir lache le temoin — on le voyait a trois cents metres
     * du depart, courant une portion qui n'etait pas la sienne, pendant que
     * son coequipier courait la vraie. `null` pour une course ordinaire et
     * pour le quatrieme, que la ligne d'arrivee arrete deja.
     */
    this.relaisFin = null;
    /**
     * Ma moitie de couloir, en metres depuis la ligne de mesure.
     * Zero pour une course ordinaire : on court sur sa ligne.
     */
    this.demi = 0;
    /**
     * Le temoin, et dans quelle main : 1 ou -1, `null` s'il ne l'a pas.
     * Un seul coureur le porte a un instant donne. Voir `pose`.
     */
    this.temoin = null;
    this.driveEnd = C.DRIVE_END;
    this.transGrade = null; this.transRatio = 0;
    this.boostT = 0; this.boostDrag = 1; this.drivePitch = C.DRIVE_PITCH;
    this.target = opts.target || null;
    /** Le record du monde de l'epreuve (RECORDS_DU_MONDE) : le temps le plus court permis. `null` : sans plafond. */
    this.record = opts.record || null;
    /** ALLURE_DU_JOUEUR (1 / CONVERSION_ADVERSAIRES pour les autres) : ce qui reste de la vitesse de pointe, de la poussee
     *  de chaque appui et de la longueur de foulee. 1 : le moteur d'avant. */
    this.allure = opts.allure || 1;
    this.maxSpeed = (opts.maxSpeed || 12) * this.allure;
    this.best = opts.best || 9.1;
    this.total = opts.total || 100;
    /**
     * LA FOULEE DU HURDLEUR, en part de celle du sprinteur. 1 partout ailleurs.
     *
     * Un hurdleur ne court pas comme un sprinteur a la meme vitesse : entre
     * deux haies du 110 m il couvre 5,59 m en trois foulees, 1,86 m chacune,
     * la ou un sprinteur lance en met 2,2 a 2,5. Il court plus serre et plus
     * vite en frequence. Sans ce facteur, le nombre d'appuis que le reglement
     * attend d'un intervalle ne tombait qu'a une vitesse de footing.
     *
     * C'est une propriete du coureur, posee par le jeu des haies a l'armement
     * et retiree au rangement : le moteur n'a pas a savoir pourquoi elle
     * change, et une course plate ne la voit jamais bouger.
     */
    this.foulee = 1;
    /** L'horloge des gestes d'apres-course (le clap, voir pose), en secondes. */
    this.gesteT = 0;
    /** Combien la foulee s'est alourdie, de 0 a 1 — l'allure canon seule. */
    this.fatigue = 0;
    /**
     * SA COURSE DU JOUR, pour qui court a l'allure canon : 'canon',
     * 'finisseur' ou 'regulier' (STYLES_CANON). Tiree une fois, ici, pour
     * toute la course ; `opts.style` l'impose (les tests).
     */
    this.styleCourse = this.look && this.look.allure === 'canon'
      ? (Object.prototype.hasOwnProperty.call(STYLES_CANON, opts.style) ? opts.style : tirerStyleCanon())
      : null;
    if (this.target) this.setPace(this.target);
  }

  Runner.prototype.setPace = function (T) {
    if (this.record && T < this.record) T = this.record;   // (RECORDS_DU_MONDE : jamais plus vite)
    // v(t) = vmax (1 - e^-t/tau) : montee en vitesse puis allure tenue.
    // Une courbe en S ferait ralentir le coureur jusqu'a l'arret sur la
    // ligne, ce qui donne l'illusion d'etre double au dernier metre.
    this.target = T;
    this.canon = null;
    if (this.look && this.look.allure === 'canon') {
      this.canon = allureVedette(T, this.total, this.styleCourse || 'canon'); return;
    }
    this.tau = Math.max(0.35, Math.min(1.10, T * 0.16));
    const den = T - this.tau * (1 - Math.exp(-T / this.tau));
    this.vmax = this.total / Math.max(0.01, den);
  };

  // L'ALLURE CANON — un depart que personne ne suit, une fin que tout le monde
  // rattrape. C'est celle de Mickael Meba-Zeze (voir VEDETTES), et elle ne
  // sert qu'a lui.
  //
  //   v(t) = A (1 - e^-t/tau) - B t
  //   d(t) = A (t - tau (1 - e^-t/tau)) - B t^2 / 2
  //
  // Une montee en vitesse deux a trois fois plus seche que celle des autres
  // (tau = 0,30 s contre 1,10), puis une vitesse qui s'erode en ligne droite
  // jusqu'a l'arrivee. Le chrono reste EXACT : A se deduit de d(T) = total,
  // comme vmax pour les autres, et le coureur passe la ligne a T pile — c'est
  // ce qui fait que « faire 8,39 » et « le battre » sont la meme condition.
  //
  // `fin` est la vitesse sur la ligne en part de la vitesse de pointe : 0,66
  // au 100 m, 0,56 au 200 m, ou le virage et la distance usent davantage.
  // Mesure sur le vrai moteur (tools/vedettes-test.mjs) : il pointe a plus de
  // 14 m/s vers quinze metres, mene de cinq metres a mi-course un joueur qui
  // tient vingt-cinq appuis par seconde, et se fait reprendre sur la ligne.
  // Plus douce, la loi le laissait deborder des les premiers appuis par un
  // joueur sans temps de reaction ; plus raide, il marchait sur la fin.
  const CANON_TAU = 0.30;
  function allureCanon(T, total) {
    const tau = CANON_TAU;
    const fin = Math.max(0.50, Math.min(0.80, 0.76 - 0.001 * total));
    const forme = (b, t) => (1 - Math.exp(-t / tau)) - b * t;
    // la pointe : v' = 0 en t* = -tau ln(b tau), si elle tombe avant T
    const rapport = (b) => {
      const ts = b * tau < 1 ? Math.min(T, -tau * Math.log(b * tau)) : 0;
      const pic = Math.max(forme(b, ts), 1e-9);
      return forme(b, T) / pic;
    };
    let lo = 0, hi = 1 / T;
    for (let i = 0; i < 50; i++) {
      const m = (lo + hi) / 2;
      if (rapport(m) > fin) lo = m; else hi = m;
    }
    const b = (lo + hi) / 2;
    const A = total / Math.max(0.01, T - tau * (1 - Math.exp(-T / tau)) - b * T * T / 2);
    const ts = b * tau < 1 ? Math.min(T, -tau * Math.log(b * tau)) : 0;
    const pic = A * forme(b, ts), vFin = A * forme(b, T);
    return { style: 'canon', tau, A, B: A * b, ts, pic, vFin, chute: pic - vFin,
             d: (t) => A * (t - tau * (1 - Math.exp(-t / tau))) - A * b * t * t / 2 };
  }

  // TROIS COURSES POUR LE MEME CHRONO. Meba-Mickael ne court pas toujours
  // pareil, et la fiche du defi ne le dit pas : c'est au joueur de le voir.
  // Chaque tentative tire l'une des trois, jamais deux fois la meme de suite.
  //
  //   canon     — un depart que personne ne suit, puis une vitesse qui
  //               s'erode jusqu'a la ligne (allureCanon, ci-dessus) ;
  //   finisseur — le plus lent des blocs, a la traine jusqu'a mi-course, puis
  //               une relance a pres de 14,5 m/s qu'il tient jusqu'a la ligne ;
  //   regulier  — une montee sans eclat et une vitesse presque egale du
  //               premier au dernier metre.
  //
  // Les deux derniers sont une FORME de vitesse, v(t) a un facteur pres :
  // integree en table, elle est mise a l'echelle pour que d(T) = total — le
  // chrono reste exact, comme pour le canon. Leur pas est en part de T, pour
  // que le 200 m soit le meme dessin, etire.
  //
  // Mesure contre un doigt parfait a vingt-cinq appuis par seconde, qui fait
  // lui-meme 8,39 (son avance quand le joueur passe 10, 30, 50, 70, 90 m) :
  //   canon      +1,0  +4,0  +5,2  +4,6  +2,0
  //   finisseur  -4,7  -7,8  -8,2  -5,3  -1,8
  //   regulier   -1,9  -1,4  -0,6  -0,1   0,0
  // et ses dix premiers metres : 0,95 s, 1,52 s, 1,18 s.
  const sigmoide = (x) => 1 / (1 + Math.exp(-x));
  const STYLES_CANON = {
    canon: null,
    // une montee molle (tau 0,75 s), une croisiere a 80 % de sa fin, et la
    // relance centree a mi-course, sur un vingtieme de la course
    finisseur: (T) => (t) => (1 - Math.exp(-t / 0.75)) * (0.80 + 0.20 * sigmoide((t / T - 0.50) / 0.05)),
    // tau 0,45 s, et a peine 5 % de vitesse perdue de la pointe a la ligne
    regulier: (T) => (t) => (1 - Math.exp(-t / 0.45)) - 0.08 * t / T,
  };
  let dernierStyleCanon = null;
  function tirerStyleCanon() {
    // Math.random, pas alea() : un tirage de plus sur une suite semee
    // decalerait le temps de tous les autres couloirs
    const choix = Object.keys(STYLES_CANON).filter(s => s !== dernierStyleCanon);
    dernierStyleCanon = choix[Math.floor(Math.random() * choix.length) % choix.length];
    return dernierStyleCanon;
  }

  function allureVedette(T, total, style) {
    const forme = STYLES_CANON[style] && STYLES_CANON[style](T);
    if (!forme) return allureCanon(T, total);
    const N = 2048, D = new Float64Array(N + 1);
    let prec = forme(0), pic = 0, ts = 0;
    for (let i = 1; i <= N; i++) {
      const t = T * i / N, v = forme(t);
      D[i] = D[i - 1] + (prec + v) / 2 * (T / N);
      if (v > pic) { pic = v; ts = t; }
      prec = v;
    }
    const A = total / D[N];
    // LA FATIGUE se mesure a la chute du canon : celui qui ne perd presque
    // rien ne se met pas a courir lourd sur la ligne
    const finCanon = Math.max(0.50, Math.min(0.80, 0.76 - 0.001 * total));
    return {
      style, A, ts, pic: A * pic, vFin: A * forme(T), chute: A * pic * (1 - finCanon),
      d: (t) => {
        const x = Math.max(0, Math.min(N, t / T * N)), i = Math.min(N - 1, Math.floor(x));
        return A * (D[i] + (D[i + 1] - D[i]) * (x - i));
      },
    };
  }

  // Distance couverte par UN appui (un pied), pas par le cycle complet :
  // un sprinteur d'elite pose le pied environ tous les 2,2 a 2,5 m a pleine
  // vitesse (~41 a 48 appuis sur 100 m). r.stride avance de PI (demi-tour)
  // par appui, donc de TAU (le cycle complet, 2 appuis) pour deux fois
  // cette distance - c'est ce qui fixe le bon nombre de foulees vs le
  // chrono, plutot qu'un cycle deux fois trop rapide.
  Runner.prototype.strideLength = function () {
    const amp = 0.34 + 0.66 * Math.min(1, this.v / this.maxSpeed);
    // Le joueur compte ses appuis sur SON gabarit, quelle que soit la tenue
    // qu'il porte : un skin (game/vestiaire.ts) est un dessin, pas une autre
    // foulee. Un skin plus grand courrait sinon avec moins d'appuis, et aux
    // haies un appui de moins par intervalle est une haie mal prise.
    const Lp = this.isPlayer ? PLAYER_LOOK : this.look;
    const leg = 0.87 * (Lp.h / C.MODEL_H);
    // stride > 1 : foulee qui avale, moins d'appuis. stride < 1 : haute
    // frequence. La vitesse ne change pas, seul le nombre d'appuis pour la
    // couvrir - c'est la difference entre un finisseur et un frequenciel.
    const P = gaitOf(Lp);
    // UN DEPART EN FREQUENCE (P.departFrequence). Un frequenciel ne sort pas
    // des blocs en grandes enjambees : ses premiers appuis sont plus courts,
    // donc plus nombreux, et s'allongent a mesure qu'il se redresse. Le gain
    // s'efface sur la transition (TRANS_END), ou il retrouve sa foulee.
    const qD = Math.min(1, Math.max(0, ((this.d || 0) - (this.legStart || 0)) / C.TRANS_END));
    const dep = 1 - (P.departFrequence || 0) * (1 - qD) * (1 - qD);
    // la cadence lancee du joueur (C.CADENCE_LANCEE), de TRANS_END a dix metres plus loin
    const qL = this.cadenceLancee ? Math.min(1, Math.max(0, ((this.d || 0) - (this.legStart || 0) - C.TRANS_END) / 10)) : 0;
    const lance = 1 + (C.CADENCE_LANCEE - 1) * qL * qL * (3 - 2 * qL);
    // L'ALLURE 3D (ALLURE_DU_JOUEUR, CONVERSION_ADVERSAIRES) ralentit la course, pas les jambes : la foulee
    // raccourcit d'autant (« plus lourd, moins technique, moins frequent », l'auteur, 29/10 : 6,0 -> 4,9 appuis/s).
    // SAUF AUX HAIES (enHaies, haies-pas.js) : l'intervalle impose ses appuis — quatre entre deux haies du 110 m, le
    // reglement le compte (haies.js, APPUIS). Une foulee raccourcie de l'allure en mettait un de trop a chaque haie.
    const parAllure = this.enHaies ? 1 : this.allure;
    return Math.max(0.85, 4 * leg * P.stride * dep * (this.foulee || 1) * parAllure *
                    Math.sin(Math.min(1.15, 0.70 * amp)) / lance);
  };

  // Inclinaison du corps entier, en radians, d'apres la distance parcourue.
  // Maximale a la sortie des blocs, nulle une fois la vitesse maximale
  // atteinte. La decroissance est en puissance 1,6 : le redressement est
  // rapide sur les premiers metres puis s'adoucit, comme chez un sprinteur.
  Runner.prototype.pitchAt = function () {
    const q = Math.min(1, Math.max(0, (this.d - this.legStart) / C.TRANS_END));
    return C.DRIVE_PITCH * Math.pow(1 - q, 1.6);
  };

  // Phase courante : 0 poussee, 1 transition, 2 vitesse maximale.
  Runner.prototype.phase = function () {
    const p = this.d - this.legStart;
    if (p < this.driveEnd) return 0;
    return p < C.TRANS_END ? 1 : 2;
  };

  // Note de transition : on compare la cadence de la premiere moitie de la
  // poussee a celle de la seconde. Un bon depart monte en frequence sans
  // a-coup ; trebucher annule la note.
  //
  // Deux precautions, chacune corrigeant un defaut mesure. On prend les
  // MEDIANES de chaque moitie, et non la moyenne de trois appuis : sur si peu
  // d'echantillons, l'imprecision du doigt pesait plus lourd que l'intention,
  // et la note basculait sur vingt millisecondes. Et la seconde moitie doit
  // atteindre une cadence reelle : autrement le moyen le plus sur d'obtenir la
  // note parfaite etait de trainer expres au depart, ce qui recompensait
  // exactement le contraire d'un bon demarrage.
  function mediane(a) {
    const s = a.slice().sort((x, y) => x - y), n = s.length;
    return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
  }
  /**
   * Note un passage de temoin et en applique les effets.
   *
   * `ecart` est le decalage entre les deux touches, en secondes, mesure sur
   * l'horloge commune de la salle — pas sur celle d'un telephone.
   *
   * Cette note ne juge que la SYNCHRONISATION. Le lieu du passage, lui, ne se
   * note pas : hors zone, l'equipe est eliminee, et la question du bareme ne
   * se pose plus.
   *
   * La vitesse de lancement acquise dans la zone n'est pas remplacee : elle
   * est conservee, entierement sur un bon passage, amputee sur un mauvais.
   * C'est le sens du geste — on ne redonne pas de la vitesse a celui qui rate,
   * on lui retire celle qu'il avait construite.
   */
  Runner.prototype.gradeHandoff = function (ecart) {
    const e = Math.abs(Number(ecart) || 0);
    const g = e <= C.RELAY_SYNC_PERFECT ? 2 : e <= C.RELAY_SYNC_GOOD ? 1 : 0;
    this.passGrade = g;
    this.passGap = e;
    this.v = Math.min(this.maxSpeed,
                      this.v * C.RELAY_PASS_KEEP[g] + C.RELAY_PASS_BOOST[g]);
    this.maxSpeed *= C.RELAY_PASS_VMAX[g];
    this.boostT = C.RELAY_EFFECT_TIME;
    this.boostDrag = C.RELAY_PASS_DRAG[g];
    if (C.RELAY_PASS_FREEZE[g] > 0) this.stumbleTimer = C.RELAY_PASS_FREEZE[g];
    return g;
  };

  Runner.prototype.gradeTransition = function () {
    const p = this.pressTimes;
    if (this.stumbledInDrive || p.length < C.TRANS_MIN_PRESS) {
      this.transGrade = 0; return;
    }
    const gap = [];
    for (let i = 1; i < p.length; i++) gap.push(p[i] - p[i - 1]);
    const moitie = Math.floor(gap.length / 2);
    const late = mediane(gap.slice(moitie));
    const ratio = late > 0.0001 ? mediane(gap.slice(0, moitie)) / late : 0;
    this.transRatio = ratio;
    // UN SKIN QUI ELARGIT LA TRANSITION PARFAITE (look.transParfaite) : la
    // montee de cadence est jugee plus franche d'autant — ce qui depasse 1
    // dans le rapport, multiplie par la marge. La parfaite tombe alors des
    // 1,167 au lieu de 1,20 avec 1,2, la bonne des 1,075 au lieu de 1,09 :
    // vingt pour cent de marge, comme le depart (press). Le rapport garde,
    // lui, reste le vrai ; la cadence d'arrivee (TRANS_FLOOR) ne change pas.
    const marge = (this.look && this.look.transParfaite) || 1;
    const jugee = 1 + (ratio - 1) * marge;
    // Une montee qui n'aboutit pas a une vraie cadence ne vaut rien : c'est
    // ce qui distingue un demarrage maitrise d'un depart simplement lent.
    const abouti = late <= C.TRANS_FLOOR;
    this.transGrade = !abouti ? 0
      : (jugee >= C.TRANS_PERFECT ? 2 : (jugee >= C.TRANS_GOOD ? 1 : 0));
    const g = this.transGrade;
    this.maxSpeed *= C.TRANS_VMAX[g];
    this.v = Math.min(this.maxSpeed, this.v + C.TRANS_BOOST[g]);
    this.boostT = C.TRANS_TIME[g];
    this.boostDrag = C.TRANS_DRAG[g];
  };

  Runner.prototype.press = function (key, elapsed) {
    if (!this.finished && elapsed !== undefined && this.appuis) this.appuis.push(elapsed);
    if (this.finished || this.stumbleTimer > 0 || this.freeze > 0) return false;
    // premier appui : on mesure le temps de reaction et on en fait un gain
    if (this.reaction === null && elapsed !== undefined) {
      this.reaction = Math.max(0, elapsed);
      if (!this.jumped) {
        const w = C.REACT_WINDOW - C.REACT_BEST;
        // UN SKIN QUI ELARGIT LE DEPART PARFAIT (look.departParfait) : la
        // reaction est jugee comme si elle etait plus courte d'autant. Le
        // « TOP » tombe a 82 % du gain, soit sous 0,156 s d'ordinaire et
        // sous 0,187 s avec 1,2 — vingt pour cent de marge en plus. Le temps
        // affiche reste le vrai.
        const marge = (this.look && this.look.departParfait) || 1;
        const jugee = this.reaction / marge;
        // LE PRE-ELAN (depart debout de la nuit du molosse, `elan` pose par
        // le dessin du depart) : parti buste en avant, le gain monte jusqu'a
        // 1,4 fois ; buste en arriere, il tombe a 0,6. Ailleurs, 1.
        const elan = this.elan || 1;
        this.reactBonus = C.REACT_BONUS * elan *
          Math.min(1, Math.max(0, (C.REACT_WINDOW - jugee) / w));
        this.v += this.reactBonus;
      }
    }
    if (elapsed !== undefined && this.d - this.legStart < this.driveEnd)
      this.pressTimes.push(elapsed);
    // LA CADENCE DES APPUIS, qui fait l'effort de la posture (voir pose) : une moyenne
    // glissante de l'ecart entre deux appuis
    if (elapsed !== undefined) {
      if (this.dernierAppui != null) {
        const ecart = Math.max(0.02, elapsed - this.dernierAppui);
        if (ecart < 0.6) this.ecartAppuis = this.ecartAppuis ? this.ecartAppuis * 0.7 + ecart * 0.3 : ecart;
      }
      this.dernierAppui = elapsed;
    }
    let stumbled = false;
    // PENCHE SUR LA LIGNE, ON NE POUSSE PRESQUE PLUS (CASSE.pousse) ; `vSans` court la meme course sans le casse,
    // pour dire au joueur ce que son geste lui a fait gagner ou perdre (stepPlayer)
    const kCasse = this.casseT != null && elapsed !== undefined && elapsed - this.casseT < DUREE_CASSE ? CASSE.pousse : 1;
    if (this.lastKey === key) {
      const risk = (C.STUMBLE_BASE +
        C.STUMBLE_SPEED * Math.min(1, this.v / this.maxSpeed)) *
        C.STUMBLE_INPUT_SCALE * (this.coefChute || 1);
      if (alea() < risk) {
        this.v *= C.STUMBLE_KEEP;
        if (this.vSans != null) this.vSans *= C.STUMBLE_KEEP;
        this.stumbleTimer = C.STUMBLE_TIME;
        this.fallAnim = 1;
        if (this.d - this.legStart < this.driveEnd) this.stumbledInDrive = true;
        stumbled = true;
      } else {
        const b = C.BOOST * 0.3 * (this.coefBoost || 1) * this.allure;
        this.v = Math.min(this.plafond(), this.v + b * kCasse);
        if (this.vSans != null) this.vSans = Math.min(this.plafond(), this.vSans + b);
      }
    } else {
      const b = C.BOOST * (this.coefBoost || 1) * this.allure;
      this.v = Math.min(this.plafond(), this.v + b * kCasse);
      if (this.vSans != null) this.vSans = Math.min(this.plafond(), this.vSans + b);
    }
    this.lastKey = key;
    return stumbled;
  };

  // Le plafond d'un appui : la vitesse de pointe — sauf a la piste couverte, ou la descente d'un virage
  // l'ouvre (`elan`, voir stepPlayer) et ou l'appui ne ramene jamais en arriere une vitesse deja prise.
  Runner.prototype.plafond = function () { return this.pente ? Math.max(this.maxSpeed + (this.elan || 0), this.v) : this.maxSpeed; };
  // LE TAPIS DU 60 M EN SALLE (« les coureurs arrivent tellement vite qu'ils ont besoin du tapis pour freiner »,
  // l'auteur, 2/11) : passe le couloir 6 du 200 m, on freine a peine, on touche le tapis et il arrete net.
  // PLUS LE CHRONO EST BON, PLUS LE CHOC EST FORT (l'auteur, 2/11) : 6,5 m/s au record de l'epreuve (`tapisRecord` : 6,34 s au plat, 7,27 s aux haies), 1,5 m/s a 2,16 s de plus et au-dela.
  // Le chrono et non la vitesse sur la ligne : mesuree, celle-ci ne bouge presque pas de 7,76 s a 7,00 s (9,57 et 9,73 m/s).
  // Ailleurs, la deceleration de toujours (k). `tapis` : metres apres la ligne, pose au depart (startRace).
  Runner.prototype.apresLigne = function (dt, k) {
    if (this.tapis == null || this.total !== 60) {
      // PERSONNE NE S'ARRETE NET (l'auteur, 08/11 : « les 3 premiers celebrent, les autres trottinent puis marchent,
      // mais personne ne s'arrete de facon nette »). Un freinage borne jusqu'au trot, quatre secondes de trot, puis le
      // pas, qui ne s'arrete pas. (`gesteT` : les secondes depuis la ligne, comptees par stepPlayer et stepAI ; `k`
      // garde l'ecart d'avant entre le joueur et les autres.)
      // LA DANSE DE VICTOIRE (course-3d/danse-victoire.ts) : le vainqueur freine jusqu'a l'arret, puis danse ;
      // `danseT` compte les secondes de danse, que lisent le geste, la camera et la fin de course (engine.ts)
      if (this.danseFete) {
        this.v = Math.max(0, this.v - 4.5 * dt);
        if (this.v < 0.05) { this.v = 0; this.danseT = (this.danseT || 0) + dt; }
        this.fete = Math.max(0, (this.fete || 0) - 2 * dt);
        this.d += this.v * dt;
        return;
      }
      // LES PERDANTS REGARDENT LE DANSEUR (danse a la demande, course-3d/danse-victoire.ts, 3/12) : ceux qui arrivent
      // derriere lui freinent pour s'arreter trois metres dans son dos — l'arriere-plan du gros plan ; ceux qui sont
      // deja devant s'arretent sur place. A l'arret, ils se tiennent debout (`debout`) ; danse-victoire.ts les tourne
      // vers lui et lance leurs reponses.
      if (this.regardeDanse) {
        const reste = this.regardeDanse.d - 3 - this.d;
        const cible = reste > 0 ? Math.min(4.2, Math.sqrt(2 * 5 * reste)) : 0;   // (4/12 : ils arrivent plus vite, la danse est courte)
        this.v = this.v > cible ? Math.max(cible, this.v - 7 * dt) : Math.min(cible, this.v + 3 * dt);
        if (this.v < 0.6) this.debout = Math.min(1, (this.debout || 0) + 2 * dt);
        this.fete = Math.max(0, (this.fete || 0) - 2 * dt);
        this.d += this.v * dt;
        return;
      }
      const t = this.gesteT || 0, TROT = 3.3, PAS = 1.5;
      const cible = t < 4 ? TROT : t < 7 ? TROT + (PAS - TROT) * (t - 4) / 3 : PAS;
      this.v = this.v > cible ? Math.max(cible, this.v - 2.9 * k * dt) : Math.min(cible, this.v + dt);
      // SEUL LE VAINQUEUR CELEBRE (l'auteur, 08/11 soir : « seulement le gagnant de la course celebre apres la course » ;
      // c'etaient les trois premiers) — `place`, posee par engine.ts, des qu'il ne sprinte plus
      if (this.place === 1 && this.v < 7) this.fete = Math.min(1, (this.fete || 0) + 2 * dt);
      this.d += this.v * dt;
      return;
    }
    const bout = this.total + this.tapis;
    // LE CHOC (Maurice Greene, 6,39 s, Madrid : encore lance, il finit plaque au mur bleu) : de face, de l'epaule ou
    // de dos, au hasard (l'auteur, 2/11). Le geste vient sur le dernier metre et demi ; plus le choc est fort, plus le corps y va.
    // LE CORPS ENCAISSE, S'AFFAISSE UN INSTANT, PUIS REVIENT SUR LA PISTE EN TROTTINANT (l'auteur, 2/11) : il enfonce un peu la
    // mousse (`creuxTapis`, salle-3d.ts), rebondit, plie les jambes, se releve, se retourne et trottine jusqu'a la piste.
    if (this.d >= bout) this.auTapisT = this.auTapisT == null ? 0 : this.auTapisT;
    const T = this.auTapisT;
    if (this.chocTapis != null) {
      const seuil = (a, b) => Math.min(1, Math.max(0, (T - a) / (b - a)));
      const debout = T == null ? 0 : seuil(0.2, 0.5), w = T != null ? 1 - debout : Math.max(0, Math.min(1, (this.d - (bout - 1.5)) / 1.5)), f = this.chocTapis / 6.5, g = this.chocGeste;
      const plie = T == null ? 0 : seuil(0.05, 0.2) * (1 - seuil(0.2, 0.45)) * (0.25 + 0.35 * f);
      this.posture = g === 'dos'
        ? { w, jambes: [[0.25 + plie, -0.2 * plie, -0.1], [0.05 + plie, -0.35 - plie, -0.5]], bras: [[0.7, 1.0], [0.6, 1.1]], buste: 0.05 + 0.15 * f - plie, leve: -0.45 * plie }
        : g === 'epaule'
          ? { w, jambes: [[0.35 + plie, -0.2 * plie, -0.2], [-0.2 + plie, -0.6 - plie, -0.8]], bras: [[1.6, 1.8], [0.3, 1.4]], buste: -0.1 - 0.15 * f - 0.5 * plie, leve: -0.45 * plie }
          : { w, jambes: [[0.35 + plie, -0.2 * plie, -0.2], [-0.25 + plie, -0.7 - plie, -0.9]], bras: [[1.5, 1.7], [1.35, 1.9]], buste: -0.15 - 0.2 * f - 0.5 * plie, leve: -0.45 * plie };
      const cote = g === 'epaule' && this.lane % 2 === 0 ? -1 : 1, geste = g === 'dos' ? Math.PI : g === 'epaule' ? 1.2 : 0;
      this.cap = cote * (geste * (T != null ? 1 : w) + (Math.PI - geste) * debout);
    }
    if (T != null) {
      const f = (this.chocTapis || 1.5) / 6.5, e = 0.05 + 0.15 * f, recul = 0.2 + 0.5 * f, x = Math.min(1, Math.max(0, (T - 0.07) / 0.28));
      this.creuxTapis = T < 0.07 ? e * T / 0.07 : e * Math.max(0, 1 - (T - 0.07) / 1.2);
      this.auTapisT = T + dt;
      if (T < 0.35) { this.d = T < 0.07 ? bout + e * T / 0.07 : bout + e - (e + recul) * x * (2 - x); this.v = 0; return; }
      // LE VAINQUEUR CELEBRE AUSSI EN SALLE (« les danses doivent etre dispo [...] en salle », l'auteur, 08/12/2026) :
      // une fois releve du tapis, il revient vers la piste le poing serre, comme dehors. `feteAuTapis` : pose par
      // sprinter-app.js (le canal de test seul pour l'instant).
      if (this.feteAuTapis && this.place === 1 && T > 0.6) this.fete = Math.min(1, (this.fete || 0) + 2 * dt);
      // (assez loin du tapis pour etre de retour sur les couloirs de l'anneau : la fin du couloir 6 est a 23,9 m de la ligne)
      const arret = this.total + 12;
      this.v = this.d > arret ? 2.8 * Math.min(1, (T - 0.35) / 0.2 + 0.25) : 0;
      this.d = Math.max(arret, this.d - this.v * dt);
      // LA DANSE AU RETOUR DU TAPIS (course-3d/danse-victoire.ts, 8/12) : demandee pendant le retour, elle commence
      // a l'arret ; `danseT` compte ses secondes, comme sur une course plate
      if (this.danseFete && this.v === 0) { this.danseT = (this.danseT || 0) + dt; this.fete = Math.max(0, (this.fete || 0) - 2 * dt); }
      return;
    }
    if (this.freinTapis == null) {
      const rec = this.tapisRecord || 6.34, choc = Math.max(1.5, Math.min(6.5, 1.5 + (rec + 2.16 - (this.finishTime || rec + 2.16)) * 5 / 2.16));
      this.chocTapis = choc;
      this.chocGeste = ['face', 'epaule', 'dos'][Math.floor(Math.random() * 3)];
      this.freinTapis = Math.max(0, (this.v * this.v - choc * choc) / (2 * Math.max(0.1, bout - this.d)));
    }
    this.v = Math.max(0, this.v - this.freinTapis * dt);
    this.d = Math.min(bout, this.d + this.v * dt);
  };
  Runner.prototype.stepPlayer = function (dt, elapsed) {
    // L'EFFORT : dix appuis par seconde valent 1 (7,5 le neutre, 0,75) ; sans appui, il retombe
    if (elapsed !== undefined) {
      let cible = this.ecartAppuis ? Math.min(1.25, 0.1 / this.ecartAppuis) : 0.75;
      const depuis = this.dernierAppui == null ? 0 : elapsed - this.dernierAppui;
      if (depuis > 0.25) cible *= Math.exp(-(depuis - 0.25) * 3);
      if (this.effort == null) this.effort = 0.75;
      this.effort += (cible - this.effort) * (1 - Math.exp(-6 * dt));
    }
    if (this.fallAnim > 0) {
      this.fallAnim = Math.max(0, this.fallAnim - dt / C.FALL_TIME);
    }
    if (this.freeze > 0) this.freeze = Math.max(0, this.freeze - dt);
    if (this.boostT > 0) this.boostT = Math.max(0, this.boostT - dt);
    if (this.finished) {
      // l'horloge des gestes d'apres-course (le clap, voir pose)
      this.gesteT = (this.gesteT || 0) + dt;
      this.apresLigne(dt, 1.15);
      this.stride += this.v * dt * (Math.PI / this.strideLength());
      this.drivePitch = 0;
      // la ligne passee, le buste se redresse (le casse, voir pose)
      if (this.casse) this.casse = this.casse > 0.01 ? this.casse * Math.exp(-5 * dt) : 0;
      return;
    }
    // (le casse : `vSans` et `dSans` suivent la meme course sans lui, voir press)
    const sans = this.vSans != null;
    if (this.stumbleTimer > 0) {
      this.stumbleTimer -= dt;
      this.v *= Math.exp(-6 * dt);
      if (sans) this.vSans *= Math.exp(-6 * dt);
    } else {
      // le freinage est allege quelques secondes apres une bonne transition
      const drag = C.DRAG * (this.boostT > 0 ? this.boostDrag : 1) * (this.coefDrag || 1);
      this.v *= Math.exp(-drag * dt);
      if (sans) this.vSans *= Math.exp(-drag * dt);
    }
    // la montee et la descente des virages releves (piste couverte : Track.accelPente) — et le rythme y
    // compte : la cadence tenue (effort 1 a dix appuis par seconde) limite la perte dans la montee, et la
    // descente ne rend que ce qu'on y tient
    // LA MONTEE DEMANDE PLUS D'APPUIS, LA DESCENTE REND PLUS A QUI EN DONNE (l'auteur, 27/10) : la perte
    // fond quand la cadence monte, le gain grandit avec elle — et peut porter au-dela de la vitesse de pointe
    if (this.pente) {
      const a = this.pente(this.d, this.v), e = this.effort == null ? 1 : this.effort, rend = Math.max(0, 1.5 * e - 0.5);
      const dv = (a.perte * (1.6 - 0.6 * e) + a.gain * rend) * dt;
      this.v = Math.max(0, this.v + dv);
      if (sans) this.vSans = Math.max(0, this.vSans + dv);
      // la descente ouvre le plafond a qui y appuie : jusqu'a 1,2 m/s de mieux au couloir 6, presque rien au 1
      this.elan = Math.min(1.2, a.gain * 0.3 * rend);
    }
    // les accrochages du 400 m en salle (Track.auContact) ; et le peloton, qui peut enfermer le joueur
    // (sprinter-app.js, bousculade)
    if (this.bouscule) {
      const v0 = this.v;
      this.bouscule(dt, elapsed);
      if (sans && v0 > 0) this.vSans *= this.v / v0;
    }
    // LE CASSE (CASSE) : penche, on freine un peu ; en se redressant avant la ligne, beaucoup
    const tau = this.casseT != null && elapsed !== undefined ? elapsed - this.casseT : -1;
    if (tau >= 0 && tau < DUREE_CASSE)
      this.v = Math.max(0, this.v - (tau < CASSE.monte + CASSE.tient ? CASSE.frein : CASSE.freinReleve) * dt);
    const before = this.d;
    // AU PELOTON DU 400 M EN SALLE, CELUI QUI COURT LOIN DE LA CORDE FAIT PLUS DE CHEMIN DANS LES VIRAGES
    // (`trajet`, pose par sprinter-app.js : la part de son pas qui avance sur la ligne de mesure du couloir 1)
    const trajet = this.trajet == null ? 1 : this.trajet;
    this.d += this.v * dt * trajet;
    if (sans) this.dSans += this.vSans * dt * trajet;
    // LE BOUT DE LA ZONE EST UN MUR, PAS UNE LIGNE D'ARRIVEE.
    //
    // On ne le « termine » pas — un relayeur qui passe son temoin n'a pas
    // fini une course, il a fini SA portion, et le chrono de l'equipe
    // continue sans lui. On le retient donc sur place, et il s'arrete comme
    // on s'arrete apres une transmission : en deceleration, pas net.
    if (this.relaisFin != null && this.d >= this.relaisFin) {
      this.d = this.relaisFin;
      this.v *= Math.exp(-7 * dt);
    }
    this.stride += this.v * dt * (Math.PI / this.strideLength());
    this.drivePitch = this.pitchAt();
    const fin = this.legStart + this.driveEnd;
    if (this.transGrade === null && before < fin && this.d >= fin) {
      this.gradeTransition();
    }
    // LA LIGNE SE JUGE AU TORSE (CASSE) : la poitrine, `avance` devant les hanches pendant le casse
    const avance = tau >= 0 ? avanceCasse(tau) : 0;
    this.casse = avance / CASSE.avance;
    if (this.d + avance >= this.total) {
      this.finished = true;
      // Le chrono affiche doit toujours etre le temps reellement couru : le
      // plancher a `this.best` cachait les performances qui le battaient
      // (rendait par exemple un 37 s affiche comme 40,50 s sur le 400 m).
      // Le plafond du record du monde (RECORDS_DU_MONDE) porte sur le chrono, pas sur la course : retenir le
      // coureur en route le freinait au depart, ou il va plus vite que le profil du record (0,58 s perdus au 100 m).
      this.finishTime = this.record ? Math.max(elapsed, this.record) : elapsed;
      if (tau >= 0) this.jugerCasse(tau, avance);
    }
  };

  /**
   * LE JOUEUR CASSE (engine.ts, casser) : une fois par course, dans les CASSE.zone derniers metres. Rend la note
   * si elle tombe a l'instant (un casse donne apres la ligne : « trop tard »), sinon null — la note tombe sur la
   * ligne (jugerCasse).
   */
  Runner.prototype.casser = function (elapsed) {
    if (this.casseT != null || this.casseNote) return null;
    if (this.finished) {
      // la ligne vient d'etre passee : le geste arrive trop tard, et ne change rien
      if (elapsed - this.finishTime < 0.5) { this.casseNote = 'tard'; this.casseGain = 0; return 'tard'; }
      return null;
    }
    if (this.total - this.d > CASSE.zone) return null;
    this.casseT = elapsed;
    this.vSans = this.v; this.dSans = this.d;
    return null;
  };
  // LA NOTE DU CASSE, sur la ligne. `casseGain` (s, positif = gagne) compare a la meme course sans casse (vSans,
  // dSans) : l'avance de la poitrine moins la vitesse laissee pendant le geste. Parfait : la poitrine pleinement
  // projetee sur la ligne, et du temps gagne ; bon : du temps gagne ; sinon trop tot si le buste se redressait deja,
  // trop tard s'il commencait a peine. (La note suit le chrono : un « bon casse » qui fait perdre n'existe pas.)
  Runner.prototype.jugerCasse = function (tau, avance) {
    const k = avance / CASSE.avance, pic = CASSE.monte + CASSE.tient / 2;
    const v = Math.max(1, this.vSans || this.v), gain = (this.total - this.dSans) / v;
    this.casseGain = gain;
    this.casseNote = k >= CASSE.plein && gain > 0 ? 'parfait' : gain > CASSE.bon ? 'bon' : tau > pic ? 'tot' : 'tard';
    this.vSans = null;
  };

  Runner.prototype.stepAI = function (dt, elapsed) {
    this.drivePitch = this.finished ? 0 : this.pitchAt();
    if (this.finished) {
      this.gesteT = (this.gesteT || 0) + dt;
      this.apresLigne(dt, 1.05);
      this.stride += this.v * dt * (Math.PI / this.strideLength());
      if (this.casse) this.casse = this.casse > 0.01 ? this.casse * Math.exp(-5 * dt) : 0;
      return;
    }
    const K = this.canon;
    // LE COUP DE COUDE RECU (sprinter-app.js, coupDeCoude) : son horloge retarde de `retard` secondes. Il ne les
    // perd pas d'un coup — `retardVise` monte a l'impact, `retard` le rejoint a RETARD.vitesse : le temps de se
    // retablir, il court a 65 % de son allure. Son chrono final en porte autant (finishTime).
    if (this.retardVise > (this.retard || 0)) this.retard = Math.min(this.retardVise, (this.retard || 0) + RETARD.vitesse * dt);
    const t = elapsed - (this.retard || 0);
    // LE CASSE DES ADVERSAIRES, a l'image seulement : il tombe pile sur la ligne, leur chrono est deja ecrit
    if (this.casseT == null && this.target - t <= CASSE.monte + CASSE.tient / 2) this.casseT = elapsed;
    if (this.casseT != null) this.casse = avanceCasse(elapsed - this.casseT) / CASSE.avance;
    if (t >= this.target) {
      this.d = this.total;
      this.v = K ? K.vFin : this.vmax * (1 - Math.exp(-this.target / this.tau));
      this.finished = true;
      this.finishTime = this.target + (this.retard || 0);
      return;
    }
    let d = K ? K.d(t) : this.vmax * (t - this.tau * (1 - Math.exp(-t / this.tau)));
    d = Math.max(0, Math.min(this.total, d));
    if (dt > 0) this.v = Math.max(0, (d - this.d) / dt);
    this.d = Math.max(this.d, d);
    // LA FOULEE QUI S'ALOURDIT. 0 jusqu'a la pointe, 1 sur la ligne : pose()
    // le lit pour redresser le buste, raccourcir le genou et appuyer le
    // rebond — ce qu'on voit d'un sprinteur qui perd sa vitesse.
    if (K) this.fatigue = t <= K.ts ? 0
      : Math.max(0, Math.min(1, (K.pic - this.v) / Math.max(0.01, K.chute)));
    // l'effort d'un adversaire : franc a la mise en action, qui s'use avec la fatigue
    this.effort = Math.max(0.3, 0.98 + 0.1 * Math.sin(this.lane * 1.7) - 0.45 * (this.fatigue || 0));
    this.stride += this.v * dt * (Math.PI / this.strideLength());
  };

  Runner.prototype.tookStep = function () {
    const s = Math.floor(this.stride / Math.PI);
    if (s !== this.lastStep) { this.lastStep = s; return true; }
    return false;
  };

  // Forme de la chute, a partir de fallAnim (1 au faux pas -> 0 a la fin).
  // L'ancienne version basculait le corps d'un coup a 1,25 rad puis le
  // redressait lineairement : ca partait raide et ca se terminait mou.
  // Ici tout passe par une enveloppe qui part de zero, culmine, puis
  // retombe, avec des oscillations amorties par dessus : le coureur pique
  // du nez, part de travers, mouline des bras et se retablit en titubant.
  function fallShape(fallAnim) {
    if (!fallAnim || fallAnim <= 0) return null;
    const p = 1 - Math.max(0, Math.min(1, fallAnim));   // 0 -> 1
    // montee rapide (p^0.45), retour plus lent : le desequilibre est
    // brutal, le retablissement laborieux — c'est ce qui fait le comique.
    const env = Math.sin(Math.PI * Math.pow(p, 0.45));
    const damp = 1 - p;                                  // oscillations qui s'eteignent
    return {
      // piqué du nez + rebonds de redressement
      pitch: env * (0.92 + 0.34 * Math.sin(p * Math.PI * 4.6) * damp),
      // deport lateral : on titube d'un cote puis de l'autre
      roll: env * 0.46 * Math.sin(p * Math.PI * 2.4),
      // moulinets de bras, a fond au plus fort du desequilibre
      flail: env
    };
  }

  // ---------------------------------------------------------------------
  // LE DEPART DANS LES BLOCS
  // ---------------------------------------------------------------------
  //
  // Un sprinteur ne part pas debout. A « a vos marques », il est dans ses
  // blocs : genou arriere au sol, mains posees juste derriere la ligne,
  // epaules a l'aplomb des mains, pieds calés contre les pedales. A « prets »,
  // le bassin monte au-dessus des epaules, le genou avant se ferme a angle
  // droit, le poids passe sur les mains. Au coup de feu, il pousse.
  //
  // Les deux postures se donnent par ce qui TOUCHE : ou sont les chevilles
  // (sur les pedales, voir le bloc de tools/blender/decors), ou sont les
  // mains (sur la ligne), ou est le bassin. Les angles des membres ne sont
  // pas ecrits a la main — ils se deduisent par une cinematique inverse a deux
  // segments, avec les longueurs memes du rig. Changer la hauteur du bassin
  // ne peut donc pas decoller un pied de sa pedale ni une main du sol.
  //
  // Reperes en metres, x vers l'avant, 0 sur la ligne de depart, z en haut.
  const BLOC = {
    // (4/12, l'auteur : « travaille la position a vos marques, la position des mains n'est pas bonne ». Les guides
    // d'entraineurs : bras perpendiculaires au sol, epaules presque a l'aplomb des mains ; a vos marques, le genou
    // arriere au sol ; prets, les hanches plus hautes que les epaules, le tibia avant a ~45 degres. Avant, l'epaule
    // n'etait qu'a 0,52 m : le bras du corps 3D, plus la main, n'y tenait pas tendu — coude plie en arriere, doigts
    // dans la piste. Maintenant : a vos marques, epaule (-0,05 ; 0,66), genou arriere a 4 cm du sol ; prets, hanche a
    // 0,77, epaule (-0,055 ; 0,62), genou avant 100 degres, arriere 119, tibia avant ~45. Les mains du corps 3D se posent
    // ensuite sur ses os : course-3d/mains-blocs.ts.)
    marques: { hanche: [-0.47, 0.45], buste: -1.12 },
    prets:   { hanche: [-0.50, 0.77], buste: -1.90 },
    // la hauteur de l'epaule, bras tendus a l'aplomb des mains (le buste s'en deduit, voir pose)
    epaule: 0.66,
    // Le V renverse du rituel de Mickael Meba-Zeze (voir pose) : le bassin a
    // quatre-vingt-six centimetres, la tete sous les hanches, l'epaule a
    // l'aplomb des mains — le bras y arrive presque tendu, la jambe arriere
    // aussi. Verifie a la cinematique : l'epaule tombe a 0,513 m des doigts
    // pour un bras de 0,524, et la cheville arriere a 0,743 m de la hanche
    // pour une jambe de 0,772.
    rituel:  { hanche: [-0.50, 0.86], buste: -2.33 },
    // Les chevilles sur les pedales, les bouts des doigts sur la piste. La
    // cible de la main est le bout de l'OS, et la main depasse de l'os : elle
    // vise donc trois centimetres plus haut que la piste, pour que ce soit la
    // pulpe des doigts qui la touche et non le dos de la main qui s'y enfonce.
    piedAvant: [-0.56, 0.16], piedArriere: [-0.86, 0.19], main: [-0.03, 0.04],
    // le pied sur la pedale inclinee : pointe en bas, talon contre la plaque
    cheville: -0.80,
  };

  /**
   * Deux segments de longueurs a et b, du pivot (px, pz) jusqu'a (tx, tz).
   * Rend les deux angles absolus du rig (0 = vers le bas, positif = vers
   * l'avant). `devant` choisit le coude — ou le genou — qui pointe vers
   * l'avant.
   */
  function deuxSegments(px, pz, tx, tz, a, b, devant) {
    const dx = tx - px, dz = tz - pz;
    const d = Math.min(Math.max(Math.hypot(dx, dz), Math.abs(a - b) + 1e-4), a + b - 1e-4);
    const base = Math.atan2(dx, -dz);
    const c = (a * a + d * d - b * b) / (2 * a * d);
    const ouv = Math.acos(Math.max(-1, Math.min(1, c)));
    const t1 = devant ? base + ouv : base - ouv;
    const kx = px + a * Math.sin(t1), kz = pz - a * Math.cos(t1);
    return [t1, Math.atan2(tx - kx, -(tz - kz))];
  }

  const melange = (x, y, t) => x + (y - x) * t;

  // Jusqu'ou le buste penche sans emporter le bassin — en radians. La
  // course n'y arrive jamais (un quart de radian au plus), les blocs et les
  // haies le depassent largement. Voir pose().
  const PLI_TAILLE = 0.3;

  // ---------------------------------------------------------------------
  // PAR-DESSUS UNE HAIE
  // ---------------------------------------------------------------------
  // La posture du franchissement, du pied d'appel (t = 0) a la reception
  // (t = 1). Memes angles que le rig : 0 vers le bas, positif vers l'avant,
  // absolus. Chaque ligne : [t, valeurs...].
  //
  // LA JAMBE D'ATTAQUE part genou en avant, se tend au-dessus de la barre,
  // talon devant, pied releve, puis redescend tendue sous le bassin : c'est
  // elle qui se pose la premiere.
  //
  // LA JAMBE D'ESQUIVE est la seule qui sorte du plan de course. Poussee en
  // arriere a l'appel, elle s'ouvre ensuite sur le cote, cuisse a
  // l'horizontale et jambe repliee vers l'arriere, et revient genou haut
  // devant pour la foulee suivante. Le rig ne sait tourner un segment que
  // dans son plan ; l'ouverture passe donc par le LACET de chaque segment
  // (valeurs impaires ci-dessous : cuisse, jambe, pied), compte vers
  // l'exterieur de la hanche. Elle reste repliee a l'horizontale tant que le
  // pied n'a pas franchi le plan de la haie : la hanche passe a t = 0,6, le
  // pied, trente centimetres derriere elle, vers t = 0,75.
  //
  // LES BRAS croisent : celui qui est du cote de la jambe d'esquive part
  // loin devant et balaie vers l'arriere, l'autre reste replie. Le buste
  // plonge sur la haie — franchement : la vue du jeu raccourcit tout ce qui
  // penche vers l'avant, et a quarante degres il paraissait droit — puis se
  // redresse a la reception.
  const SAUT = {
    attaque: [[0, 0.95, -0.25, -0.10], [0.25, 1.60, 1.25, 1.40],
              [0.50, 1.45, 1.40, 1.55], [0.75, 0.75, 0.55, 0.70],
              [1, 0.12, 0.02, -0.20]],
    esquive: [[0, -0.40, 0, -0.50, 0, -0.90, 0],
              [0.30, -0.20, 0.40, -1.50, 0.10, -1.20, 0.10],
              [0.55, 1.45, 1.35, -1.57, 0, 0.30, 1.40],
              [0.74, 1.50, 1.05, -1.50, 0.15, 0.25, 1.10],
              [0.90, 1.25, 0.45, -0.55, 0.25, 0, 0.30],
              [1, 1.05, 0, -0.35, 0, -0.20, 0]],
    brasAvant: [[0, 1.20, 1.50], [0.40, 1.55, 1.65], [0.80, 0.60, 1.20], [1, 0.10, 1.00]],
    brasReplie: [[0, -0.55, 0.50], [0.50, -0.60, 0.40], [1, 0.30, 1.40]],
    buste: [[0, -0.40], [0.30, -0.95], [0.60, -0.90], [1, -0.35]],
  };

  /** Une ligne de SAUT a l'instant t, adoucie entre deux reperes. */
  function sautA(table, t) {
    let j = 0;
    while (j < table.length - 2 && t > table[j + 1][0]) j++;
    const a = table[j], b = table[j + 1];
    const f = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    const e = f * f * (3 - 2 * f);
    const out = [];
    for (let i = 1; i < a.length; i++) out.push(melange(a[i], b[i], e));
    return out;
  }

  /** Un point du corps tourne autour de la verticale du coureur. */
  const lacer = (P, a) => [P[0] * Math.cos(a) - P[1] * Math.sin(a),
                           P[0] * Math.sin(a) + P[1] * Math.cos(a), P[2]];

  // ---------------------------------------------------------------------
  // SQUELETTE
  // ---------------------------------------------------------------------
  // Deux couleurs fixes, sorties de pose() : le rendu garde ses teintes en
  // cache par couleur, et un tableau recree a chaque image n'aurait jamais
  // ete retrouve dans ce cache — un dossard et un temoin repeints a chaque
  // frame pour rien, huit fois par course.
  // Chaque element : [couleur, pivot, angle, decalage, dimensions, lacet]
  // dimensions = [demi-x bas, demi-y bas, demi-x haut, demi-y haut, demi-h]
  const DOSSARD = [242, 242, 238];
  // Le numero porte sur le dossard plaque d'un corps lisse (voir pose).
  const NUMERO = [34, 36, 48];
  const SEMELLE = [236, 236, 232];
  const TEMOIN = [250, 206, 62];

  // ---------------------------------------------------------------------
  // DES MAINS
  // ---------------------------------------------------------------------
  //
  // Le rig s'arrete au bout des doigts — c'est la que les blocs posent la
  // main sur la piste, voir BLOC.main — mais l'avant-bras s'y terminait en
  // cone : un bras nu finissait en pointe de quille, et il fallait une
  // manche pour qu'une main soit dessinee du tout. En gros plan, un athlete
  // n'avait pas de mains.
  //
  // OU COMMENCE LA MAIN. L'os mesure porte le poignet a -20,6 cm du coude et
  // la main dans ce qui reste (tools/blender/anatomie.py). On coupe donc la
  // chaine mesuree au poignet, exactement comme la cuisse se coupe a
  // l'ourlet du short : l'avant-bras garde ses troncs, la main prend la
  // suite, et pas un volume ne se pose sur un autre — deux volumes coaxiaux
  // a la meme profondeur se departagent au millimetre, et une main enfilee
  // par-dessus le bout du bras en serait ressortie en manchon.
  //
  // LA MAIN D'UN SPRINTER EST PLATE, ET DE CHAMP. Paume tournee vers le
  // corps, pouce en l'air, doigts a peine fermes : ce qu'on voit d'elle,
  // c'est le dos de la main, large de huit centimetres dans le sens de la
  // course et epais de cinq. C'est aussi ce qui la distingue de tout le
  // reste du corps a cette taille-la — une section RELEVEE (MESURE), donc,
  // et non arrondie en moyenne comme les pieces ecrites a la main.
  //
  // Ce que la main et la chaussure donnent — au poignet, dans les blocs, en
  // tenue de ville, par-dessus une haie et aux trois niveaux de detail — se
  // regarde dans tools/apercu-mains-pieds.html.
  //
  // COMBIEN ELLE MESURE. Le dos de la main fait neuf centimetres et demi
  // dans le sens de la course et six d'epaisseur — une main de sprinter,
  // pas une main de mannequin. Elle depasse d'un centimetre et demi le bout
  // de l'os : l'os s'arrete a la derniere phalange PLIEE, les doigts fermes
  // vont un peu au-dela, et a la taille ou le jeu montre un coureur presente
  // ou une scenette, une main juste anatomique se lisait comme un moignon.
  const POIGNET = -0.20;     // hauteur de coupe, dans le repere du coude
  const DOIGTS = -0.291;     // le bout des doigts, un peu au-dela de l'os

  /**
   * La main au bout d'un avant-bras coupe au poignet.
   *
   * @param add  la fonction d'ajout de pose()
   * @param PREM le module des corps mesures, pour ses drapeaux de bout
   * @param niv  niveau de detail
   * @param E    le pivot du coude, dans le repere du corps
   * @param aF   l'angle de l'avant-bras — la main reste dans son axe
   * @param zPo  la hauteur locale ou la chaine s'est vraiment arretee
   * @param sec  la section mesuree de l'avant-bras a cette hauteur
   * @param peau la couleur de la peau, qui n'est pas celle d'une manche
   * @param k    le gabarit de bras de l'athlete
   * @param yaw  le lacet du buste
   */
  function mainDe(add, PREM, niv, E, aF, zPo, sec, peau, k, yaw, roule) {
    const MESURE = PREM.MESURE, LIBRE = PREM.LIBRE;
    const SOUS_BAS = PREM.ENFOUI_BAS, SOUS_HAUT = PREM.ENFOUI_HAUT;
    const cb = sec[0];
    // Meme garde que pour le pied : l'ultra (palier ULTRA, sauteur de Jumper)
    // porte la main entiere.
    if (PREM.detaille ? !PREM.detaille(niv) : niv === PREM.MOYEN || niv === PREM.LOIN) {
      // DES QUE LE COUREUR S'ELOIGNE, UN SEUL VOLUME : LE POING.
      //
      // Il coute exactement ce que coutait le tronc de chaine qu'il
      // remplace, et a quarante pixels le metre — l'echelle d'une course —
      // une main entiere mesure deux pixels : le pouce et les phalanges n'y
      // seraient qu'un supplement de calcul, huit fois par image.
      add(peau, E, aF, [cb + 0.008, 0, (zPo + DOIGTS) * 0.5, cb],
          [0.039 * k, 0.027 * k], [sec[1], sec[2]], (zPo - DOIGTS) * 0.5, yaw,
          MESURE | LIBRE | SOUS_HAUT);
      return;
    }
    // LES PHALANGES tombent aux trois cinquiemes de la main : au-dessus, le
    // dos de la main s'elargit depuis le poignet ; en dessous, les doigts se
    // referment. La main se creuse vers l'avant a mesure qu'on descend —
    // c'est le galbe d'une main qui se ferme, et il prolonge la cambrure de
    // l'avant-bras au lieu de repartir droit.
    const zK = zPo + (DOIGTS - zPo) * 0.48;
    add(peau, E, aF, [cb + 0.006, 0, (zPo + zK) * 0.5, cb],
        [0.048 * k, 0.031 * k], [sec[1], sec[2]], (zPo - zK) * 0.5, yaw,
        MESURE | SOUS_BAS | SOUS_HAUT);
    // ET LES DOIGTS SE COMPTENT.
    //
    // Un seul volume au bout de la paume donnait une moufle : le poing avait
    // la bonne taille et la bonne forme, mais rien ne disait qu'il etait fait
    // de doigts. Ils sont donc trois — pas quatre : a trois, chacun fait deux
    // centimetres et demi de large, ce qui est la largeur d'un vrai doigt, et
    // le quatrieme n'ajouterait qu'un volume de plus a payer huit fois par
    // image.
    //
    // Ils SE CHEVAUCHENT de deux millimetres : trois volumes poses cote a cote
    // sans se toucher laisseraient voir la piste entre eux des que la main
    // passe devant le vide, et un trait de stade en travers d'une main se voit
    // de loin. Ce qui les separe, ce n'est pas un jour, c'est la calotte de
    // chacun : trois bosses au bout, deux creux entre elles, et la main se lit
    // comme une main fermee plutot que comme un gant.
    // ILS NE FINISSENT PAS TOUS AU MEME ENDROIT. Trois doigts de meme
    // longueur font un rateau ; sur une main, le majeur depasse et les deux
    // autres suivent en arc. Sept millimetres suffisent — a cette taille,
    // c'est ce decalage qu'on lit, bien avant le jour entre deux doigts.
    const ecart = 0.026 * k, large = 0.018 * k;
    for (const [dx, court] of [[-ecart, 0.007], [0, 0], [ecart, 0.007]]) {
      const bout = DOIGTS + court;
      add(peau, E, aF, [cb + 0.014 + dx, 0, (zK + bout) * 0.5 + 0.003,
                        cb + 0.006 + dx * 0.92],
          [large, 0.026 * k], [large * 1.04, 0.030 * k],
          (zK - bout) * 0.5 + 0.003, yaw, MESURE | LIBRE | SOUS_HAUT);
    }
    // LE POUCE, ET POURQUOI IL EST LE MEME DES DEUX COTES. Paume vers le
    // corps, les deux pouces pointent vers l'AVANT, pas vers l'interieur :
    // ils n'ont donc pas de cote, et une seule piece sert aux deux mains.
    // Sans lui la main reste un galet ; avec lui, elle se lit comme une
    // main a la premiere image.
    // Son pivot est le poignet, pris sur l'avant-bras : il suit donc le
    // roulis de l'avant-bras (le clap, voir pose), sans quoi le pouce restait
    // pendu en l'air a la hauteur du coude pendant que la main montait.
    const rl = roule || 0, vz = zPo * Math.cos(aF);
    const Po = [E[0] - zPo * Math.sin(aF), E[1] - vz * Math.sin(rl), E[2] + vz * Math.cos(rl)];
    add(peau, Po, aF + 0.42, [0.015, 0, -0.030], [0.015 * k, 0.014 * k],
        [0.020 * k, 0.018 * k], 0.030, yaw, MESURE | LIBRE | SOUS_HAUT);
  }

  // ---------------------------------------------------------------------
  // ET DES PIEDS
  // ---------------------------------------------------------------------
  //
  // La chaussure etait deux troncs ecrases, poses a plat sous la cheville,
  // et ecrits comme des ellipses de vingt centimetres sur neuf. Mais une
  // piece ecrite a la main sans le drapeau MESURE, le rendu l'arrondit en
  // MOYENNE : ces ellipses-la se dessinaient en disques de quatorze
  // centimetres. Les coureurs couraient sur deux boules.
  //
  // Un pied se construit donc dans SON axe, du talon vers la pointe, et non
  // dans celui de la jambe : le tronc va de l'arriere vers l'avant, sa
  // section porte l'epaisseur et la largeur, et il s'affine vers l'avant
  // comme un pied s'affine. La semelle claire porte, la tige colore ;
  // chacune est coupee au niveau de la plante, la ou un pied est le plus
  // large, parce qu'un seul cone ne peut pas etre etroit au talon, large a
  // la plante et etroit a la pointe.
  //
  // COMBIEN ELLE MESURE. Vingt-quatre centimetres du talon a la pointe et dix
  // de large a la plante, sur un corps d'un metre soixante-douze : la
  // proportion d'un vrai pied, et de quoi porter le coureur. Vingt-deux
  // centimetres, sa premiere taille, le faisaient courir en chaussons.
  //
  // REPERE LOCAL, une fois la piece tournee d'un quart de tour sur l'angle
  // de cheville : z va vers la POINTE, x va vers le BAS. La cheville du rig
  // est a 7,8 cm du sol, la semelle passe donc a 6,2 cm sous elle et touche
  // la piste. Tout le reste tourne avec l'angle de cheville — orteils
  // pointes sur les cales de depart, pied a plat a l'appui — sans que rien
  // ici n'ait a le savoir.
  const PIED = {
    talon: -0.068, plante: 0.058, pointe: 0.174,   // le long du pied
    sol: 0.062, releve: 0.057,                     // la semelle sous la cheville
  };

  /**
   * Chausser un pied.
   *
   * @param add  la fonction d'ajout de pose()
   * @param PREM le module des corps mesures, pour ses drapeaux de bout
   * @param An   la cheville, dans le repere du corps
   * @param ft   l'angle de cheville du rig (0 = jambe tendue, pied a plat)
   * @param yaw  le lacet de la jambe
   * @param col  la couleur de la chaussure
   * @param niv  niveau de detail
   */
  function chausser(add, PREM, An, ft, yaw, col, niv) {
    const MESURE = PREM.MESURE, LIBRE = PREM.LIBRE;
    const SOUS_BAS = PREM.ENFOUI_BAS, SOUS_HAUT = PREM.ENFOUI_HAUT;
    const a = ft - Math.PI / 2;
    const P = PIED, mi = (u, v) => (u + v) * 0.5, dm = (u, v) => (v - u) * 0.5;
    // UNE CALOTTE DEPASSE, ET IL FAUT LUI FAIRE LA PLACE.
    //
    // Le bout LIBRE d'un volume s'arrondit, et cet arrondi sort du volume :
    // d'un peu plus d'un demi-rayon (voir le rendu, `rond`). Un talon ecrit
    // a sa vraie place se terminait donc un centimetre et demi plus loin, en
    // bulbe, comme une chaussure a bout ferre ; et la semelle, finie a la
    // meme abscisse que la tige, ressortait devant elle en museau blanc.
    //
    // Chaque bout est donc RECULE de ce que sa calotte va rendre. La
    // chaussure occupe alors exactement la longueur qu'on lui a donnee, et la
    // semelle reste dessous : on ne la voit que par son liseret, comme sur
    // une vraie pointe d'athletisme.
    const avance = (hx, hy) => 0.275 * (hx + hy);
    // les sections des quatre bouts : talon et pointe, tige puis semelle
    const tT = [0.025, 0.028], tP = [0.013, 0.032];
    const sT = [0.012, 0.031], sP = [0.010, 0.037];
    const zTt = P.talon + avance(tT[0], tT[1]), zTp = P.pointe - avance(tP[0], tP[1]);
    const zSt = P.talon + 0.008 + avance(sT[0], sT[1]);
    const zSp = P.pointe - 0.014 - avance(sP[0], sP[1]);
    // `detaille` et non `niv > PRES` : l'ultra est range apres LOIN mais porte
    // le pied entier, comme le niveau pres.
    if (PREM.detaille ? !PREM.detaille(niv) : niv === PREM.MOYEN || niv === PREM.LOIN) {
      // De loin, une semelle et une tige, d'un seul tenant chacune : le pied
      // garde sa longueur et son profil de coin, il perd le galbe de la
      // plante. C'est le meme nombre de volumes qu'avant.
      add(SEMELLE, An, a, [P.sol, 0, mi(zSt, zSp), P.releve],
          sT, [0.011, 0.041], dm(zSt, zSp), yaw, MESURE | LIBRE);
      add(col, An, a, [0.031, 0, mi(zTt, zTp), 0.045],
          tT, [0.015, 0.035], dm(zTt, zTp), yaw, MESURE | LIBRE);
      return;
    }
    // LA SEMELLE. Elle deborde de deux millimetres sous la tige, tout du
    // long : c'est ce liseret clair qui fait une basket et non un chausson.
    // Et elle se releve a la pointe — un pied qui deroule ne pose jamais le
    // bout de sa semelle a plat.
    add(SEMELLE, An, a, [P.sol, 0, mi(zSt, P.plante), P.sol],
        sT, [0.013, 0.051], dm(zSt, P.plante), yaw,
        MESURE | LIBRE | SOUS_HAUT);
    add(SEMELLE, An, a, [P.sol, 0, mi(P.plante, zSp), P.releve],
        [0.013, 0.051], sP, dm(P.plante, zSp), yaw,
        MESURE | SOUS_BAS | LIBRE);
    // LA TIGE. Haute au talon — le contrefort remonte jusque sous la
    // cheville et cache le joint du mollet — basse sur les orteils.
    add(col, An, a, [0.030, 0, mi(zTt, P.plante), 0.036],
        tT, [0.022, 0.049], dm(zTt, P.plante), yaw,
        MESURE | LIBRE | SOUS_HAUT);
    add(col, An, a, [0.036, 0, mi(P.plante, zTp), 0.046],
        [0.022, 0.049], tP, dm(P.plante, zTp), yaw,
        MESURE | SOUS_BAS | LIBRE);
  }

  function pose(r, lod) {
    const L = r.look, fem = L.build === 'f';
    // `decalePas` n'avance que l'image, jamais le compte : voir haies-rendu.js.
    const p = r.stride + (r.decalePas || 0);
    const sp = Math.max(0, Math.min(1, r.v / (r.maxSpeed || 12)));
    const P = gaitOf(L);
    const A = 0.34 + 0.66 * sp;
    // OU L'ON EN EST DE LA SORTIE DES BLOCS : 1 au premier appui hors des
    // blocs, 0 une fois le corps redresse (TRANS_END). On le lit sur
    // l'inclinaison que le moteur tient deja plutot que de recalculer une
    // distance : les deux doivent s'eteindre ensemble, sans quoi le buste se
    // redresserait avant la jambe, ou l'inverse.
    //
    // DANS les blocs, rien : on n'y court pas, et la posture posee
    // (BLOC, plus bas) doit rester exactement ce qu'elle est.
    const wBloc = Math.max(0, Math.min(1, r.enBloc || 0));
    const sortie = Math.max(0, Math.min(1, (r.drivePitch || 0) / C.DRIVE_PITCH)) * (1 - wBloc);
    // LA CLOCHE DE TRANSITION : nulle a la fin de la poussee, pleine au
    // milieu du redressement, nulle une fois le corps droit. `legStart` la
    // recale sur la portion de chaque relayeur.
    const dTr = (Number.isFinite(r.d) ? r.d : 0) - (r.legStart || 0);
    const uTr = (dTr - C.DRIVE_END) / Math.max(1, C.TRANS_END - C.DRIVE_END);
    // ET ELLE NE BAT QU'EN FOULEE VELOCE. La mecanique de DEPART, elle, reste
    // a tout le monde : personne ne sort des blocs autrement, et c'est la
    // surenchere du milieu de course qui appartient au sprint pur.
    const transit = (!(uTr > 0 && uTr < 1) ? 0 : Math.sin(Math.PI * uTr))
                    * (1 - wBloc) * FOULEES[allure].transit;
    // `buste` penche le haut du corps a la demande (positif = en arriere) :
    // un prof qui attend, les reins cales, ne se tient pas comme un coureur.
    // LA FATIGUE (Runner.fatigue, l'allure canon seule) : 0 a la pointe, 1
    // sur la ligne. Le buste se releve et s'assoit un peu, le genou avant
    // monte moins, le rebond s'appuie — la foulee s'alourdit sans changer de
    // rythme, parce que le rythme, lui, suit deja la vitesse qui baisse.
    const lourd = Math.max(0, Math.min(1, r.fatigue || 0));
    // L'EFFORT (23/10, l'auteur : « je ne vois pas plus d'agressivite si j'appuie plus vite
    // qu'un autre ... de changement de biomecanique par rapport a l'effort applique »). La
    // posture ne lisait que la vitesse, qui plafonne : a fond, taper plus vite ne changeait
    // plus rien au corps. `effort` (Runner.press, la cadence des appuis ; 0,75 = neutre,
    // jusqu'a 1,25) penche le buste vers l'avant, monte les genoux, arme les bras et tourne
    // les epaules ; un effort mou redresse le coureur et raccourcit sa gestuelle. Rien
    // dans les blocs, ni apres la ligne.
    const ef = r.finished ? 0.75 : Math.max(0, Math.min(1.25, r.effort == null ? 0.75 : r.effort));
    const ke = (ef - 0.75) * (1 - wBloc) * Math.min(1, sp * 2.5);
    let lean = -(0.05 + 0.16 * sp) * P.lean * (1 - 0.55 * lourd) + 0.035 * lourd
               - 0.22 * ke + (r.buste || 0);
    const rot = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a),
                              x * Math.sin(a) + z * Math.cos(a)];

    // Foulee plus marquee (genou plus haut, bras plus amples, buste plus
    // vivant). Le meme facteur s'applique a toute la chaine (cuisse ET
    // mollet, bras ET avant-bras) : amplifier seulement le premier
    // segment sans le second cassait l'effet d'entrainement naturel d'un
    // membre (le bout semblait trainer derriere le haut), ce qui donnait
    // une impression de mouvement disloque plutot que coordonne.
    const LIMB_BOOST = P.boost;
    // l'effort arme DEVANT (genou, bras) bien plus que derriere : un sprinteur qui force monte
    // le genou, il ne balaie pas plus loin derriere lui
    const EF_AV = 1 + 0.34 * ke, EF_AR = 1 + 0.08 * ke;
    // La part de sortie de blocs qu'ajoute le moteur a tout le monde — cuisse
    // lancee, genou haut, bras amples. Un frequenciel en garde moins
    // (P.departAmple) : sa puissance se lit a la cadence, pas a l'enjambee.
    //
    // MAIS LA POUSSEE RESTE ENTIERE (« pousser puissant non attenue, mais
    // amplitude attenuee »). Ce qui s'attenue, c'est ce qui passe DEVANT : le
    // genou qui remonte, le talon qui revient, les bras. La cuisse qui pousse
    // derriere garde toute sa part de depart, et un peu plus (P.poussee).
    const sortieA = sortie * (P.departAmple == null ? 1 : P.departAmple);
    const sortieP = sortie * (P.poussee || 1);
    function leg(q) {
      const gt = gait(P.thigh, q);
      // La part AVANT du cycle : nulle quand la cuisse est derriere, jusqu'a
      // son maximum quand le genou est au plus haut devant. C'est elle qui
      // porte le gain de depart, et c'est ce qui l'empeche de devenir un
      // coureur assis — voir DRIVE_FRONT.
      const devant = Math.max(0, gt);
      // derriere, la cuisse qui pousse retrouve l'ampleur que `boost` a
      // contenue pour tout le reste (P.arriere) : c'est elle, la puissance
      let th = (gt * (A + C.DRIVE_THIGH * (gt > 0 ? sortieA : sortieP) + C.TRANSIT_AMPL * transit)
                + C.DRIVE_FRONT * sortieA * devant - 0.20 * lourd * devant) * LIMB_BOOST
               * (gt < 0 ? (P.arriere || 1) * EF_AR : EF_AV);
      // LE TALON SOUS LA FESSE. Le repli de genou est deja au plus fort a
      // l'arriere du cycle : on l'y accentue pendant la transition, la ou il
      // se voit et ou il veut dire quelque chose — une jambe qui se replie
      // vite est une jambe qui repart vite. Amplifier le repli PARTOUT aurait
      // aussi plie la jambe d'appui, qui doit rester tendue sous le bassin.
      const gk = gait(P.knee, q);
      const replie = Math.max(0, -gk) / 2.05;     // 1 au talon-fesse du cycle
      let kn = (gk * (0.42 + 0.58 * A + C.DRIVE_KNEE * sortieA
                      + C.TRANSIT_TALON * transit * replie)
                - C.DRIVE_SHANK * sortieA * devant) * LIMB_BOOST * (gt > 0 ? EF_AV : EF_AR);
      // LA LIGNE DE POUSSEE. La part ARRIERE du cycle tire la cuisse et le
      // genou vers l'axe du corps : les deux du meme facteur, sans quoi on
      // redresserait la cuisse en laissant le tibia casse dessous. Le pied
      // (`an`) n'est pas touche — une cheville qui pousse est en extension,
      // elle ne s'aligne pas.
      const derriere = Math.min(1, Math.max(0, -gt) / C.DRIVE_ARRIERE);
      const ligne = C.DRIVE_LIGNE * sortie * derriere;
      th *= (1 - ligne);
      kn *= (1 - ligne);
      // LE CYCLE ARRIERE (« cycle arriere trop importante », puis « reduit », l'auteur, 20/11/2026).
      // Pour tous, le repli du genou est borne (C.REPLI_LIBRE, C.REPLI_MAX). Une mascotte
      // (L.cycleArriere, 0 a 1) — cuisses courtes, gros mollets, grands pieds — reduit en plus son
      // repli au talon-fesse et la cuisse qui part derriere. Le genou devant reste haut, la poussee entiere.
      if (L.cycleArriere != null) {
        const ca = L.cycleArriere;
        if (gt < 0) th *= ca;
        if (kn < 0) kn *= 1 - (1 - ca) * Math.min(1, 1.5 * replie);
      }
      if (-kn > C.REPLI_LIBRE) {
        const marge = C.REPLI_MAX - C.REPLI_LIBRE;
        kn = -(C.REPLI_LIBRE + marge * Math.tanh((-kn - C.REPLI_LIBRE) / marge));
      }
      // La cheville ne recoit pas la sortie : au depart le pied reste arme,
      // il ne fouette pas. L'amplifier donnait un coup de talon de patineur.
      const an = gait(P.ankle, q) * (0.50 + 0.50 * A) * LIMB_BOOST;
      return [th, th + kn, th + kn + an];
    }
    function arm(q) {
      // a l'effort, les bras cognent : plus d'amplitude, de la hanche a la joue
      const ua = gait(P.arm, q) * (0.55 + 0.45 * A + C.DRIVE_ARM * sortieA
                                   + C.TRANSIT_ARM * transit)
                 * LIMB_BOOST * P.armAmp * (1 + 0.28 * ke);   // les bras, eux, cognent dans les deux sens
      let ef = gait(P.elbow, q) * (0.62 + 0.38 * A) * LIMB_BOOST;
      // LES BRAS SORTENT DU CORPS (4/12, vu sur les corps pro en course : « bras courts, serres devant la poitrine »).
      // Mesure sur le maillage, a pleine vitesse, la main ne passait que 17 cm derriere le bassin et une image sur
      // huit ; devant, le bras montait a 21 degres et le coude se refermait a fond : la main restait collee au menton.
      // Les releves video sous-estiment le bras devant (il passe devant le buste, MediaPipe le perd). En pleine
      // course seulement (wBr, rien dans les blocs ni au pas) : le bras est porte en avant et amplifie (BR_K, BR_D),
      // le coude se ferme au plus a BR_COUDE devant (main a hauteur de menton, devant le visage, pas sur la poitrine)
      // et s'ouvre derriere (BR_OUVRE), la main passe derriere la fesse.
      if (wBr > 0) {
        let ua2 = BR_K * ua + BR_D;
        // (plafonne devant : une foulee deja ample — `ample`, +0,65 rad releves — passait a 66 degres, la main au-dessus
        //  de la tete)
        if (ua2 > BR_AV_MAX) ua2 = BR_AV_MAX + 0.3 * (ua2 - BR_AV_MAX);
        const derr = Math.min(1, Math.max(0, -ua2 / 1.2));
        let ef2 = ef > BR_COUDE ? BR_COUDE + 0.25 * (ef - BR_COUDE) : ef;
        ef2 *= 1 - BR_OUVRE * derr;
        return [ua + (ua2 - ua) * wBr, ua + (ua2 - ua) * wBr + ef + (ef2 - ef) * wBr];
      }
      return [ua, ua + ef];
    }
    // (voir arm : le poids de la correction des bras, plein a partir de 75 % de la vitesse de pointe)
    const BR_K = 1.3, BR_D = 0.30, BR_AV_MAX = 0.85, BR_COUDE = 1.65, BR_OUVRE = 0.25, BR_ECART = 0.10;
    const wBr = Math.min(1, Math.max(0, (sp - 0.35) / 0.4)) * (1 - wBloc) * (1 - Math.min(1, r.celebrate || 0));

    // cote +1 : jambe en phase p, donc bras cale en opposition sur cette
    // meme phase ; cote -1 : tout est decale d'un demi-cycle.
    const AP = armPhaseOf(P);
    let l = leg(p), rr = leg(p + Math.PI);
    let al = arm(p + AP), ar = arm(p + Math.PI + AP);
    // les bras leves : les presentations et les cinematiques (`celebrate`) — plus la fete d'apres course
    const cel = r.celebrate || 0;
    if (cel > 0) {
      const ul = 2.55 + 0.22 * Math.sin(p * 0.8);
      const ur = 2.55 + 0.22 * Math.sin(p * 0.8 + 1.1);
      al = [al[0] * (1 - cel) + ul * cel, al[1] * (1 - cel) + (ul + 0.3) * cel];
      ar = [ar[0] * (1 - cel) + ur * cel, ar[1] * (1 - cel) + (ur + 0.3) * cel];
    }
    // LE POING SERRE DU VAINQUEUR (« les bras en l'air sont moches », l'auteur, 08/11 soir ; choisi parmi quatre
    // gestes) : apres la ligne (`fete`, Runner.apresLigne), le bras droit plie devant lui, l'avant-bras dresse, le
    // poing pompe un peu plus d'une fois par seconde ; l'autre bras se relache le long du corps.
    const fete = Math.max(0, (r.fete || 0) - cel);
    if (fete > 0) {
      // (08/11 soir, « les mains ne sont pas naturelles, on dirait qu'ils sont tetraplegiques » : le bras leve a
      //  45-60 degres ramenait le poing devant le visage, avant-bras replie. Le geste est celui du « Yes ! » : coude au
      //  corps, avant-bras vers l'avant, le poing qui descend de la poitrine a la hanche ; l'autre bras pend.)
      const pompe = 0.5 + 0.5 * Math.sin((r.gesteT || 0) * 6);
      const ua = 0.12 + 0.22 * pompe, fa = 1.05 + 0.55 * pompe;
      ar = [ar[0] * (1 - fete) + ua * fete, ar[1] * (1 - fete) + fa * fete];
      const lache = 0.75 * fete;
      al = [al[0] * (1 - lache) + 0.05 * lache, al[1] * (1 - lache) + 0.2 * lache];
    }
    // LE CLAP DEVANT LE VISAGE — le geste de Mickael Meba-Zeze (L.clap).
    //
    // La course finie, il se retourne vers la tribune et frappe dans ses
    // mains devant son visage — bras leves devant lui, avant-bras dresses —,
    // deux frappes et demie par seconde, le sourire en plus. C'est lui qui
    // fait lever le public ; c'est aussi ce qu'il fait quand on le presente.
    // (Un premier clap, au-dessus du crane, n'etait pas le sien : corrige a
    // la demande de l'utilisateur le 29/09/2026. Les angles sont dans CLAP.)
    //
    // Les mains ne se rejoignent qu'en sortant du plan de course : chaque bras
    // porte donc un ROULIS vers l'axe du corps (`rouleBras`, en radians, positif
    // vers l'axe), que les os et personCapsules appliquent autour de l'epaule
    // puis du coude : l'avant-bras revient de 0,22 a 0,67 rad, et les mains
    // passent de vingt centimetres d'ecart a la frappe.
    //
    // Il monte avec la presentation (`celebrate`) et, apres la ligne, a mesure
    // que le coureur ralentit : on ne frappe pas dans ses mains a douze metres
    // par seconde.
    let rouleBras = null;
    // la frappe en cours (0 a 1) et son numero : le corps les suit, plus bas
    let fermeClap = 0, kClap = 0;
    const wCl = L.clap ? Math.max(cel, r.finished
      ? Math.max(0, Math.min(1, (5.5 - (r.v || 0)) / 2.5)) : 0) : 0;
    if (wCl > 0) {
      const tc = r.finished ? (r.gesteT || 0) : p / 1.1;
      // la frappe est breve, l'ouverture plus longue : une puissance sur le
      // cosinus tient les mains ecartees les deux tiers du temps
      // (une puissance de 3 : les mains claquent vite et franchement, et
      // restent grandes ouvertes entre deux frappes)
      const ferme = Math.pow(0.5 - 0.5 * Math.cos(tc * 2.5 * TAU), 3.0);
      fermeClap = ferme * wCl;
      kClap = Math.floor(tc * 2.5 + 0.5);
      // UN ARC, PAS UN COMPAS (02/10, « pas assez humain ») : les bras
      // redescendent un peu en s'ouvrant et remontent dans la frappe — les
      // mains decrivent une courbe, au lieu de pivoter sur une meme hauteur.
      // A la frappe, rien ne change (CLAP, mesure dans vedettes-test).
      const uA = CLAP.bras - 0.20 * (1 - ferme), fA = CLAP.avBras + CLAP.frappe * ferme;
      al = [melange(al[0], uA, wCl), melange(al[1], fA, wCl)];
      ar = [melange(ar[0], uA, wCl), melange(ar[1], fA, wCl)];
      rouleBras = [CLAP.rouleBras * wCl, (CLAP.rouleAv + CLAP.rouleAvFrappe * ferme) * wCl];
    }
    // DEBOUT DERRIERE SES BLOCS, LE BUSTE DROIT (`debout`, 0 a 1 ; pose par
    // le cri d'avant les blocs, engine.ts applaudir). Il crie « LET'S GOO ! »
    // et frappe dans ses mains face a la ligne d'arrivee : les jambes tendues
    // sous le bassin, un pied a peine devant l'autre, le buste redresse, la
    // poitrine en avant. Sans cela il restait fige dans une foulee, penche en
    // diagonale, le regard au sol (vu le 02/10).
    const wD = Math.max(0, Math.min(1, r.debout || 0));
    if (wD > 0) {
      l = [melange(l[0], 0.07, wD), melange(l[1], 0.05, wD), melange(l[2], 0.0, wD)];
      rr = [melange(rr[0], -0.07, wD), melange(rr[1], -0.05, wD), melange(rr[2], 0.0, wD)];
      // ET LE CORPS FRAPPE AVEC LES MAINS (02/10) : le buste s'incline un peu
      // dans chaque frappe (voir aussi `bob` et `yawTop`, plus bas)
      lean = melange(lean, 0.04 + 0.10 * fermeClap, wD);
    }
    // DES BRAS QU'ON TIENT, PLUTOT QUE DES BRAS QUI COURENT.
    //
    // Le starter n'est pas un athlete : il se tient debout, le pistolet le
    // long du corps, puis le bras bien haut. `bras` impose donc l'angle des
    // deux bras — [gauche, droit, coude gauche, coude droit] — la ou
    // `celebrate` se contente de les lever ensemble.
    if (r.bras) {
      al = [r.bras[0], r.bras[0] + (r.bras[2] || 0.18)];
      ar = [r.bras[1], r.bras[1] + (r.bras[3] || 0.18)];
    }
    // PAR-DESSUS UNE HAIE. `saut` est pose par le rendu des haies, et par
    // lui seul (haies-rendu.js) : `t` va de l'appel a la reception, `w` est
    // le poids de la posture — il monte avant l'appel et redescend apres la
    // reception, pour que la foulee y entre et en sorte sans a-coup — et
    // `pied` est le cote de la jambe d'attaque. `haut` leve le bassin au
    // sommet du vol, en unites du rig.
    const saut = r.saut;
    const wS = saut ? Math.max(0, Math.min(1, saut.w)) : 0;
    let lacets = null, leve = 0;
    if (wS > 0) {
      const t = Math.max(0, Math.min(1, saut.t));
      const at = sautA(SAUT.attaque, t), es = sautA(SAUT.esquive, t);
      const ba = sautA(SAUT.brasAvant, t), bp = sautA(SAUT.brasReplie, t);
      const vers3 = (x, y) => [melange(x[0], y[0], wS), melange(x[1], y[1], wS),
                               melange(x[2], y[2], wS)];
      const vers2 = (x, y) => [melange(x[0], y[0], wS), melange(x[1], y[1], wS)];
      const jA = [at[0], at[1], at[2]], jE = [es[0], es[2], es[4]];
      const cA = saut.pied > 0 ? 1 : -1, cE = -cA;
      if (cA > 0) { l = vers3(l, jA); rr = vers3(rr, jE); al = vers2(al, bp); ar = vers2(ar, ba); }
      else { rr = vers3(rr, jA); l = vers3(l, jE); ar = vers2(ar, bp); al = vers2(al, ba); }
      lacets = { cote: cE, cuisse: cE * es[1] * wS, jambe: cE * es[3] * wS, pied: cE * es[5] * wS };
      lean = melange(lean, sautA(SAUT.buste, t)[0], wS);
      leve = (saut.haut || 0) * 4 * t * (1 - t);
    }

    // UNE POSTURE IMPOSEE, MEMBRE PAR MEMBRE.
    //
    // La haie a sa table, parce que son geste est toujours le meme. Le saut en
    // longueur n'en a pas : l'appel dure ce que le joueur le tient, le ramene
    // tombe quand il le decide, et la reception depend de ce qu'il a fait des
    // deux. C'est donc le jeu du saut qui calcule les angles a chaque image
    // (longueur-rendu.js) et les pose ici, dans la convention du rig : absolus,
    // 0 vers le bas, positif vers l'avant. `jambes[0]` et `bras[0]` sont ceux
    // du cote de la phase p, comme `l` et `al`.
    //
    // `w` est le poids de la posture : il monte a l'appel et redescend quand
    // l'athlete se releve, pour que la foulee y entre et en sorte sans a-coup.
    // `leve` hausse — ou baisse, assis dans le sable — le bassin, en unites du
    // rig ; `hanche` l'avance ou le recule sur ses pieds.
    const posture = r.posture;
    const wPo = posture ? Math.max(0, Math.min(1, posture.w)) : 0;
    if (wPo > 0) {
      const v3 = (x, y) => [melange(x[0], y[0], wPo), melange(x[1], y[1], wPo),
                            melange(x[2], y[2], wPo)];
      const v2 = (x, y) => [melange(x[0], y[0], wPo), melange(x[1], y[1], wPo)];
      if (posture.jambes) { l = v3(l, posture.jambes[0]); rr = v3(rr, posture.jambes[1]); }
      if (posture.bras) { al = v2(al, posture.bras[0]); ar = v2(ar, posture.bras[1]); }
      if (posture.buste != null) lean = melange(lean, posture.buste, wPo);
      leve += (posture.leve || 0) * wPo;
    }
    // LE CASSE (CASSE ; Runner.casse, de 0 a 1 : la part de l'avance de la poitrine) : le buste plonge vers la ligne
    // et les bras partent en arriere (« baisser la tete, plier a la taille, jeter les mains en arriere », Lee Evans)
    const wCa = Math.max(0, Math.min(1, r.casse || 0));
    if (wCa > 0) {
      lean = melange(lean, CASSE_POSE.buste, wCa);
      al = [melange(al[0], CASSE_POSE.bras, wCa), melange(al[1], CASSE_POSE.avBras, wCa)];
      ar = [melange(ar[0], CASSE_POSE.bras, wCa), melange(ar[1], CASSE_POSE.avBras, wCa)];
    }
    // LE COUP DE COUDE (sprinter-app.js, coupDeCoude ; Runner.coude de 0 a 1, `coudeCote` 1 a gauche, -1 a droite) :
    // le bras du cote du voisin se plie et part en dehors, l'avant-bras devant (son roulis : plus bas, avec les bras)
    const wCo = Math.max(0, Math.min(1, r.coude || 0)), cCo = r.coudeCote || 1;
    if (wCo > 0) {
      const b = cCo > 0 ? al : ar, plie = [melange(b[0], COUDE_POSE.bras, wCo), melange(b[1], COUDE_POSE.avBras, wCo)];
      if (cCo > 0) al = plie; else ar = plie;
    }

    // LES ATTITUDES D'AVANT LE DEPART (02/10, a la demande de l'auteur :
    // « ajoute les attitudes de sprinter avant les departs, c'est trop sec »).
    //
    // Debout derriere ses blocs, avant « a vos marques », chacun fait ce que
    // font les sprinteurs : il sautille, secoue une jambe puis l'autre, fait
    // tourner les bras, se tape les cuisses, monte un genou a la poitrine, ou
    // fixe la ligne en respirant. Deux attitudes par coureur, tirees a la
    // construction de la course (`attitudes`, sprinter-app.js), qui se relaient
    // toutes les 1,3 s ; `attitudeW` (pose par phaseBlocs) s'eteint a mesure
    // qu'il entre dans les blocs, `attitudeT` est l'horloge de l'attente et
    // `attDecal` decale chacun pour qu'aucun ne bouge en meme temps qu'un autre.
    const wAt = Math.max(0, Math.min(1, r.attitudeW || 0));
    let teteAt = 0;
    if (wAt > 0 && r.attitudes) {
      const tt = Math.max(0, r.attitudeT || 0), ph0 = r.attDecal || 0;
      const SEG = 1.3, seg = Math.floor(tt / SEG), fr = (tt - seg * SEG) / SEG;
      const kA = r.attitudes[seg % 2], kB = r.attitudes[(seg + 1) % 2];
      const wB2 = fr < 0.8 ? 0 : (u => u * u * (3 - 2 * u))((fr - 0.8) / 0.2);
      const a = attitude(kA, tt + ph0), b = attitude(kB, tt + ph0);
      const m = (x, y) => melange(x, y, wB2);
      const cible = {
        l: [m(a.l[0], b.l[0]), m(a.l[1], b.l[1]), m(a.l[2], b.l[2])],
        rr: [m(a.rr[0], b.rr[0]), m(a.rr[1], b.rr[1]), m(a.rr[2], b.rr[2])],
        al: [m(a.al[0], b.al[0]), m(a.al[1], b.al[1])],
        ar: [m(a.ar[0], b.ar[0]), m(a.ar[1], b.ar[1])],
        lean: m(a.lean, b.lean), leve: m(a.leve, b.leve), tete: m(a.tete, b.tete),
      };
      l = [melange(l[0], cible.l[0], wAt), melange(l[1], cible.l[1], wAt), melange(l[2], cible.l[2], wAt)];
      rr = [melange(rr[0], cible.rr[0], wAt), melange(rr[1], cible.rr[1], wAt), melange(rr[2], cible.rr[2], wAt)];
      al = [melange(al[0], cible.al[0], wAt), melange(al[1], cible.al[1], wAt)];
      ar = [melange(ar[0], cible.ar[0], wAt), melange(ar[1], cible.ar[1], wAt)];
      lean = melange(lean, cible.lean, wAt);
      leve += cible.leve * wAt;
      teteAt = cible.tete * wAt;
    }

    // SON CRI, « LET'S GOO ! » (03/10, a la demande de l'auteur : « donne plus
    // d'attitude a Mickael lorsqu'il crie let's go »). Il restait droit, les
    // bras figes a mi-foulee, jusqu'au premier clap. Il s'arme avant le mot,
    // les poings partent vers le bas sur « LET'S », et les bras passent aux
    // claps sur « GOOO » ; apres le dernier, un dernier coup de poings.
    // `cri` (0 a 1) et `criCoup` (l'accent sur le mot) sont poses par
    // engine.ts (applaudir) ; les angles sont dans CRI.
    const wCr = Math.max(0, Math.min(1, r.cri || 0));
    if (wCr > 0) {
      const k = Math.max(0, Math.min(1, r.criCoup || 0));
      const cu = CRI.cuisse + CRI.cuisseCoup * k, ti = CRI.tibia + CRI.tibiaCoup * k;
      l = [melange(l[0], cu + CRI.ecart, wCr), melange(l[1], ti + CRI.ecart, wCr), melange(l[2], 0, wCr)];
      rr = [melange(rr[0], cu - CRI.ecart, wCr), melange(rr[1], ti - CRI.ecart, wCr), melange(rr[2], 0, wCr)];
      const uA = CRI.bras + CRI.brasCoup * k, fA = CRI.avBras + CRI.avBrasCoup * k;
      al = [melange(al[0], uA, wCr), melange(al[1], fA, wCr)];
      ar = [melange(ar[0], uA, wCr), melange(ar[1], fA, wCr)];
      rouleBras = [melange(rouleBras ? rouleBras[0] : 0, CRI.rouleBras, wCr),
                   melange(rouleBras ? rouleBras[1] : 0, CRI.rouleAv, wCr)];
      lean = melange(lean, CRI.buste + CRI.busteCoup * k, wCr);
      leve += (CRI.leve + CRI.leveCoup * k) * wCr;
      teteAt += (CRI.tete + CRI.teteCoup * k) * wCr;
    }
    const wCh = Math.max(0, Math.min(1, r.criHaut || 0));
    if (wCh > 0) {
      const H = CRI_HAUT;
      l = [melange(l[0], 0.07, wCh), melange(l[1], 0.05, wCh), melange(l[2], H.pied, wCh)];
      rr = [melange(rr[0], -0.07, wCh), melange(rr[1], -0.05, wCh), melange(rr[2], H.pied, wCh)];
      al = [melange(al[0], H.bras, wCh), melange(al[1], H.avBras, wCh)];
      ar = [melange(ar[0], H.bras, wCh), melange(ar[1], H.avBras, wCh)];
      rouleBras = [melange(rouleBras ? rouleBras[0] : 0, H.rouleBras, wCh),
                   melange(rouleBras ? rouleBras[1] : 0, H.rouleAv, wCh)];
      lean = melange(lean, H.buste, wCh);
      leve = melange(leve, H.leve, wCh) + H.bond * Math.max(0, r.criBond || 0);
      teteAt = melange(teteAt, H.tete, wCh);
    }

    // SA DEMARCHE DE PATRON, puis SON GESTE (l'entree d'Aurel Manga, voir
    // MARCHE et POINTE ; poses par engine.ts, entrerEnBoss).
    const wMa = Math.max(0, Math.min(1, r.marche || 0));
    if (wMa > 0) {
      const M = MARCHE, ph = r.marcheT || 0;
      const jambe = (q) => {
        const c = M.cuisse * Math.sin(q);
        // le genou ne plie qu'au retour de la jambe, jamais en appui
        const flex = M.genou * Math.pow(Math.max(0, Math.cos(q + 0.45)), 1.6);
        return [c, c - flex, M.pied * flex];
      };
      const jg = jambe(ph), jd = jambe(ph + Math.PI);
      l = [melange(l[0], jg[0], wMa), melange(l[1], jg[1], wMa), melange(l[2], jg[2], wMa)];
      rr = [melange(rr[0], jd[0], wMa), melange(rr[1], jd[1], wMa), melange(rr[2], jd[2], wMa)];
      // les bras a l'oppose des jambes, et le coude qui s'ouvre en arriere
      const bg = -M.bras * Math.sin(ph), bd = -M.bras * Math.sin(ph + Math.PI);
      al = [melange(al[0], bg, wMa), melange(al[1], bg + M.coude, wMa)];
      ar = [melange(ar[0], bd, wMa), melange(ar[1], bd + M.coude, wMa)];
      rouleBras = [melange(rouleBras ? rouleBras[0] : 0, M.rouleBras, wMa),
                   melange(rouleBras ? rouleBras[1] : 0, 0, wMa)];
      lean = melange(lean, M.buste, wMa);
      // le bassin monte sur chaque jambe tendue
      leve = melange(leve, M.rebond * Math.abs(Math.cos(ph)), wMa);
      teteAt = melange(teteAt, M.tete, wMa);
    }
    const wGe = Math.max(0, Math.min(1, r.pointe || 0));
    if (wGe > 0) {
      const B = POINTE;
      l = [melange(l[0], B.cuisse, wGe), melange(l[1], B.tibia, wGe), melange(l[2], 0, wGe)];
      rr = [melange(rr[0], -B.cuisse, wGe), melange(rr[1], -B.tibia, wGe), melange(rr[2], 0, wGe)];
      // `al` est le bras gauche (+Y), `ar` le droit, du cote de la camera
      al = [melange(al[0], B.repos, wGe), melange(al[1], B.reposAv, wGe)];
      ar = [melange(ar[0], B.bras, wGe), melange(ar[1], B.avBras, wGe)];
      rouleBras = rouleBras ? [melange(rouleBras[0], 0, wGe), melange(rouleBras[1], 0, wGe)] : null;
      lean = melange(lean, B.buste, wGe);
      leve = melange(leve, 0, wGe);
      teteAt = melange(teteAt, B.tete, wGe);
    }
    // LA POSTURE IMPOSEE A AUSSI UNE TETE ET DES ROULIS (06/10, les entrees des
    // boss de la carriere Legende, game/legende/entrees.ts : une reverence, une
    // main sur le coeur, une montre qu'on consulte). `tete` : positive le menton
    // leve, negative les yeux baisses, comme `teteAt`. `roule` : [bras,
    // avant-bras], positif vers l'axe du corps, comme `rouleBras`. Poses apres
    // la demarche et le geste, que la posture remplace a mesure de son poids.
    // Le saut, qui n'en pose aucun, ne voit rien changer.
    if (wPo > 0) {
      if (posture.tete != null) teteAt = melange(teteAt, posture.tete, wPo);
      if (posture.roule) {
        rouleBras = [melange(rouleBras ? rouleBras[0] : 0, posture.roule[0], wPo),
                     melange(rouleBras ? rouleBras[1] : 0, posture.roule[1], wPo)];
      }
    }

    // Moulinets de bras pendant la chute : les deux bras tournent en
    // opposition, bien plus vite que la foulee, comme quelqu'un qui essaie
    // de rattraper son equilibre.
    const fsh = fallShape(r.fallAnim);
    if (fsh && fsh.flail > 0.01) {
      const f = fsh.flail, w = (1 - r.fallAnim) * Math.PI * 5.4;
      const wl = 1.9 + 1.5 * Math.sin(w);
      const wr = 1.9 + 1.5 * Math.sin(w + 2.4);
      al = [al[0] * (1 - f) + wl * f, al[1] * (1 - f) + (wl + 0.55) * f];
      ar = [ar[0] * (1 - f) + wr * f, ar[1] * (1 - f) + (wr + 0.55) * f];
    }

    // DANS LES BLOCS. `enBloc` va de 0 (en course) a 1 (pose dans les blocs),
    // `prets` de 0 (a vos marques) a 1 (prets) ; le rendu les tient a jour
    // pendant le decompte et pendant la sortie des blocs (phaseBlocs,
    // sprinter-app.js). Tout ce qui balance en course — rebond, lacet,
    // roulis — s'efface a mesure qu'on est dans les blocs : on n'y bouge pas.
    const wB = Math.max(0, Math.min(1, r.enBloc || 0));
    const calme = (1 - wB) * (1 - wS) * (1 - wPo) * (1 - wD) * (1 - wAt);
    let hipX = wPo > 0 ? (posture.hanche || 0) * wPo : 0, hipZ = null;
    if (wB > 0) {
      const t = Math.max(0, Math.min(1, r.prets || 0));
      let hx = melange(BLOC.marques.hanche[0], BLOC.prets.hanche[0], t);
      let hz = melange(BLOC.marques.hanche[1], BLOC.prets.hanche[1], t);
      // LE BUSTE PAR LA HAUTEUR DE L'EPAULE (4/12) : bras perpendiculaires au sol dans les deux postures, l'epaule est
      // a la hauteur du bras tendu, main comprise (BLOC.epaule) ; le buste penche ce qu'il faut depuis la hanche. Le corps
      // 3D ajuste cette hauteur a ses bras (r.epauleBloc, course-3d/corps.ts). LE RENDU 2D (aucun corps 3D n'a touche
      // r.epauleBloc) : le bras du rig, 0,25 + 0,274, s'arrete au bout des doigts ; a 0,66 il laissait les doigts 10 cm
      // au-dessus de la piste. L'epaule y est a la hauteur de CE bras tendu au-dessus de BLOC.main.
      const hautEp = r.epauleBloc === undefined ? BLOC.main[1] + (0.25 + 0.274) * 0.985 : BLOC.epaule + r.epauleBloc;
      let bu = -Math.acos(Math.max(-1, Math.min(1, (hautEp - hz) / 0.47)));
      // LE RITUEL AVANT « A VOS MARQUES » (L.rituel, pose par phaseBlocs).
      //
      // Mickael Meba-Zeze ne s'installe pas directement : les pieds deja
      // cales sur les pedales, il pose les mains a la ligne et monte le bassin
      // tres haut, jambes presque tendues — le corps en V renverse, comme on
      // le voit sur ses videos de mise en place —, balance deux fois d'avant
      // en arriere pour charger les deux pedales, puis descend le genou et
      // se pose. `rituel` va de 1 (bassin haut) a 0 (a vos marques).
      const wR = Math.max(0, Math.min(1, r.rituel || 0));
      if (wR > 0) {
        const bal = Math.sin((r.rituelT || 0) * TAU * 0.9);
        hx = melange(hx, BLOC.rituel.hanche[0] + 0.035 * bal, wR);
        hz = melange(hz, BLOC.rituel.hanche[1] + 0.040 * bal, wR);
        bu = melange(bu, BLOC.rituel.buste + 0.06 * bal, wR);
      }
      // les jambes : genou vers l'avant, cheville sur sa pedale
      const jA = deuxSegments(hx, hz - 0.02, BLOC.piedAvant[0], BLOC.piedAvant[1], 0.392, 0.380, true);
      const jR = deuxSegments(hx, hz - 0.02, BLOC.piedArriere[0], BLOC.piedArriere[1], 0.392, 0.380, true);
      // les bras : de l'epaule aux doigts poses sur la piste, coude en arriere
      const sx = hx - 0.470 * Math.sin(bu), sz = hz + 0.470 * Math.cos(bu);
      const br = deuxSegments(sx, sz, BLOC.main[0], BLOC.main[1], 0.25, 0.274, false);
      l = [melange(l[0], jA[0], wB), melange(l[1], jA[1], wB), melange(l[2], BLOC.cheville, wB)];
      rr = [melange(rr[0], jR[0], wB), melange(rr[1], jR[1], wB), melange(rr[2], BLOC.cheville, wB)];
      al = [melange(al[0], br[0], wB), melange(al[1], br[1], wB)];
      ar = [melange(ar[0], br[0], wB), melange(ar[1], br[1], wB)];
      lean = melange(lean, bu, wB);
      hipX += hx * wB;
      hipZ = hz;
    }

    // debout derriere ses blocs, les genoux plient de deux centimetres et demi a
    // chaque frappe, et les epaules tournent un peu, une fois a gauche, une
    // fois a droite : un homme qui se motive, pas un metronome
    const wDc = Math.max(0, Math.min(1, r.debout || 0)) * fermeClap;
    const bob = -0.036 * A * Math.cos(2 * (p - 0.75)) * P.bob * (1 + 0.8 * lourd) * (1 + 0.7 * ke) * calme
      - 0.025 * wDc;
    const yawHip = -0.16 * A * Math.sin(p) * (1 + 0.35 * ke) * calme;
    const yawTop = 0.21 * A * Math.sin(p) * (1 + 0.45 * ke) * calme + 0.08 * wDc * (kClap % 2 ? 1 : -1);
    const sway = 0.016 * A * Math.sin(p) * calme;

    // Gabarit plus athletique qu'un mannequin filiforme : torse et epaules
    // elargis, cuisses epaisses qui s'affinent vers le mollet, bras avec
    // un vrai galbe biceps/avant-bras. Seules les largeurs changent, pas
    // les longueurs de segment (deja calees sur la taille du personnage).
    // Gabarit de base selon le sexe, puis retouches par athlete : epaules,
    // bassin, bras et cuisses se reglent independamment pour que chaque
    // silhouette soit reconnaissable de loin, avant meme la gestuelle.
    const MO = L.morph || EMPTY_MORPH;
    const shY = (fem ? 0.130 : 0.154) * (MO.sh || 1);
    const hipY = (fem ? 0.094 : 0.082) * (MO.hip || 1);
    const hip = [hipX, sway, (hipZ === null ? 0.87 + bob : melange(0.87 + bob, hipZ, wB)) + leve];
    const out = [];
    // LE DERNIER ARGUMENT DIT CE QUE DEVIENNENT LES BOUTS.
    //
    // Le rendu arrondit le bout d'un segment quand on le lui demande, et
    // seulement alors. Le squelette est le seul a savoir lequel merite de
    // l'etre : un crane, une main, une pointe de chaussure se terminent
    // dans le vide, tandis qu'une cuisse ou un buste s'emboitent dans le
    // segment suivant. Arrondir ces derniers leur ajoutait une calotte qui
    // sortait du corps — le buste portait une collerette au-dessus des
    // epaules, parfaitement visible sur l'ecran de presentation.
    //
    // `true` reste le bout libre d'autrefois. Les corps mesures y ajoutent
    // les bouts ENFOUIS, qui ne recoivent aucun disque : voir
    // coureur-premium.js.
    //
    // LE HUITIEME CHAMP EST LE ROULIS DE L'OS autour de l'axe de course, en
    // radians, applique autour de son pivot (voir `rouleBras`). Nul partout
    // sauf sur des bras qui sortent du plan de course.
    let roule = 0;
    const add = (c, pv, a, o, hb, ht, hz, yaw, bout) =>
      out.push([c, pv, a, o, [hb[0], hb[1], ht[0], ht[1], hz], yaw || 0,
                bout === true ? 1 : (bout | 0), roule]);

    // LE CORPS VIENT DE BLENDER. Chaque os porte une suite de troncs de
    // cone dont l'epaisseur a ete relevee sur un maillage sculpte — un
    // sprinter en metaballs, converti en maillage, puis sonde par vingt-
    // quatre rayons a chaque hauteur — et non choisie a vue. La ou il y
    // avait deux ou trois troncs par membre, il y en a jusqu'a sept : le
    // ventre du biceps tombe au tiers superieur, la taille se pince sous les
    // cotes, le mollet est haut et court, la cheville fine, et le fessier
    // comme la poitrine debordent de l'os. Voir coureur-hd.js et
    // tools/blender/.
    //
    // Rien d'autre ne change : memes pivots, memes longueurs, memes angles.
    // C'est la seule raison pour laquelle ces coureurs-la courent dans le
    // virage comme les autres — personCapsules fait tourner des segments, et
    // un coureur mesure n'est fait que de segments.
    const PREM = root.SprinterPremium;
    const LIBRE = PREM.LIBRE, SOUS_BAS = PREM.ENFOUI_BAS, SOUS_HAUT = PREM.ENFOUI_HAUT;
    // UN ATHLETE REEL A SON CORPS A LUI (voir VEDETTES et coureur-vedettes.js).
    // Ses epaisseurs sont celles de sa sculpture : les facteurs de gabarit ne
    // s'y appliquent pas une seconde fois. Seul le squelette les garde —
    // shY et hipY, plus haut —, parce que c'est sur SES epaules que ses bras
    // ont ete mesures.
    const PR = PREM.profils(fem, L.profil);
    const sculpte = PREM.sculpte(L.profil);
    // Le niveau que CE corps sait servir : un athlete sculpte avant l'ultra
    // retombe sur son niveau pres (voir niveauDe dans coureur-premium.js).
    const niv = PREM.niveauDe ? PREM.niveauDe(PR, lod) : (lod === undefined ? PREM.PRES : lod);
    const kSh = sculpte ? 1 : (MO.sh || 1), kHip = sculpte ? 1 : (MO.hip || 1);
    const kArm = sculpte ? 1 : (MO.arm || 1), kLeg = sculpte ? 1 : (MO.leg || 1);

    // LE BASSIN SUIT LE BUSTE QUAND CELUI-CI SE COUCHE.
    //
    // Le buste tourne autour de la hanche ; le bassin, lui, restait droit.
    // En course, le maillot descend assez bas sur le short pour que ce pli
    // ne se voie pas. Mais a vos marques, prets, ou par-dessus une haie, le
    // buste se couche et emporte le bas du maillot a vingt centimetres du
    // haut du short. Les deux bouts sont enfouis — sans disque — et le rendu
    // ne dessine pas l'interieur d'un tube : c'est la piste qu'on voyait au
    // creux des reins, et, de face, par tout le haut du short.
    //
    // Aucune piece posee dans ce pli ne le bouchait vraiment. Un raccord qui
    // tourne vers l'avant n'atteint jamais le bord arriere du short : on
    // continuait de voir la piste de face. Un dome referme sur le short la
    // cachait, mais se lisait comme un couvercle pose sur les fesses. Or
    // c'est l'anatomie qui etait fausse : un sprinteur dans ses blocs a le
    // bassin bascule avec le dos, et la cuisse plie a la hanche. Les pivots
    // des cuisses ne dependent pas du bassin : le tourner ne deplace aucune
    // jambe.
    //
    // En course, rien ne bouge : tant que le buste ne penche pas plus que
    // PLI_TAILLE, le bassin reste droit, comme avant. Au-dela, il suit
    // l'excedent. Dans les blocs et par-dessus une haie, il suit tout, et le
    // maillot recouvre le short comme buste droit. Entre les deux — l'entree
    // dans les blocs, la sortie, l'approche de la haie — il suit tout des le
    // premier tiers de la posture : couche aux deux tiers mais pas tout a
    // fait aligne, le bassin montrait deja un filet de piste de face. Le pli
    // ne depasse donc jamais PLI_TAILLE, et il est nul des que le buste
    // plonge vraiment.
    const wP = Math.min(1, 3 * Math.max(wB, wS, wPo));
    const angB = lean - Math.max(-PLI_TAILLE, Math.min(PLI_TAILLE, lean)) * (1 - wP);
    // LE SQUELETTE D'UN ATHLETE EN MAILLAGE (L.maillage, voir game/vedette-3d.ts).
    // Ses volumes ne sont pas dessines en troncs : ils le sont quand meme ici,
    // en doublure, mais on releve au passage ce qu'il faut pour poser son
    // maillage — les memes angles, pris aux memes endroits. Rien n'est calcule
    // deux fois, et le maillage ne peut pas faire un geste que les tubes ne
    // font pas.
    // (r.squelette3D : un maillage pose sur ce squelette — la course en 3D, game/course-3d.ts, et la ville de la
    // carriere, game/athlete/ville.ts)
    const sq = (L.maillage || r.squelette3D) ? (r.squelette = {
      hip: hip.slice(), angB, lean, yawHip, yawTop, tete: (r.tete || 0) + teteAt - 0.12 * ke * calme,   // a l'effort, le menton rentre
      jambes: [], bras: [],
      // (les poings du cri restent fermes, meme quand il sort des claps)
      mains: wCl > 0.5 && wCl > Math.max(wCr, wCh) ? 'plat' : (wB > 0.5 ? 'sol' : 'poing'),
    }) : null;
    // L'ourlet du short se voit ; sa ceinture disparait sous le maillot.
    //
    // Couche, le bassin presente son fond a la camera. Un disque l'y
    // coupait net, en boite de conserve : il y prend une calotte, le
    // fessier. Droit, il garde son disque, comme avant — une chute, qui
    // pique tout le corps, le montre tel qu'il a toujours ete.
    PREM.chaine(add, PR, 'pelvis', niv, L.shorts, hip, angB, 0, yawHip, kHip,
                0, angB !== 0 || L.lisse ? LIBRE : 0, SOUS_HAUT);
    // Le maillot descend par-dessus la ceinture du short. Sans ce
    // recouvrement, le buste bascule en course et decouvre le haut du short
    // par l'arriere. Son bas est donc enfoui ; son haut garde un disque nu,
    // sans calotte — c'est elle qui faisait la collerette.
    PREM.chaine(add, PR, 'torso', niv, L.jersey, hip, lean, 0, yawTop, kSh,
                0, SOUS_BAS, 0);
    // LE MAILLOT S'EVASE SUR UN BASSIN PLUS LARGE QUE LUI.
    //
    // Chez les femmes, le haut du cuissard est plus large que le bas du
    // maillot, d'un centimetre de chaque cote. Buste droit, ce rebord
    // regarde le ciel et le buste le masque presque. Bassin couche, il
    // regarde la camera, et depuis l'avant on voyait la piste en croissant
    // entre le maillot et le cuissard.
    //
    // Le bas du maillot s'evase donc jusqu'a la section MESUREE du haut du
    // bassin, un rien plus large, sur le modele du raccord de genou : un
    // tronc dans l'axe du buste, dont le bas s'enfonce de deux centimetres
    // dans le cuissard et le haut se perd dans le buste. Pas de disque : les
    // deux bouts sont enfouis. Il n'apparait qu'a mesure que le bassin se
    // couche, et pas du tout quand le buste recouvre deja le bassin — chez
    // les hommes, c'est toujours le cas.
    const trP = PR.pelvis[niv] || PR.pelvis[PREM.PRES], hautP = trP[trP.length - 1];
    const zP = hautP[0] + hautP[1];
    const [cP, pP, lP] = PREM.section(PR, 'pelvis', niv, zP, kHip);
    const [cT0, pT0, lT0] = PREM.section(PR, 'torso', niv, zP, kSh);
    const evase = Math.min(1, Math.abs(angB) / 0.5);
    if (evase > 0 && (pP > pT0 || lP > lT0)) {
      const [cT1, pT1, lT1] = PREM.section(PR, 'torso', niv, 0.14, kSh);
      const z0 = zP - 0.02;
      const pb = pT0 + (Math.max(pP, pT0) * 1.03 - pT0) * evase;
      const lb = lT0 + (Math.max(lP, lT0) * 1.03 - lT0) * evase;
      const cb = cT0 + (cP - cT0) * evase;
      add(L.jersey, hip, lean, [(cb + cT1) * 0.5, 0, (z0 + 0.14) * 0.5],
          [pb, lb], [pT1 * 0.97, lT1 * 0.97], (0.14 - z0) * 0.5,
          (yawHip + yawTop) * 0.5, PREM.MESURE | SOUS_BAS | SOUS_HAUT);
    }
    // Le dossard : un vrai kit d'athletisme plutot qu'un aplat uniforme. Il se
    // pose sur la peau MESUREE et non a une abscisse fixe — sinon il
    // s'enfonce dans un torse epais et flotte devant un torse mince.
    if (!L.civil) {
      // LE DOSSARD EST UNE FEUILLE, PAS UNE BOITE DE CONSERVE.
      //
      // Il etait decrit mince et large (1 cm sur 14), mais sans le drapeau
      // MESURE : le rendu arrondissait donc sa section en moyenne, et posait
      // devant la poitrine un cylindre blanc de dix centimetres de diametre.
      // En course, a trente pixels le metre, cela passait pour un dossard ; en
      // gros plan dans les scenettes, le coureur tenait une canette.
      //
      // La feuille garde maintenant sa section, et une section qui a la MEME
      // COURBURE que le torse sur le devant (demi-profondeur = largeur² x
      // profondeur du torse / largeur du torse²) : elle suit la poitrine a six
      // millimetres de la peau, et ses bords rentrent dans le corps au lieu de
      // flotter devant.
      const [cT, pT, lT] = PREM.section(PR, 'torso', niv, 0.352, kSh);
      const lB = Math.min(lT * 0.60, shY * 0.55);
      const pB = lT > 0 ? lB * lB * pT / (lT * lT) : 0.01;
      if (L.lisse) {
        // UN DOSSARD PLAQUE, pour un corps lisse. Six millimetres devant la
        // peau et ses deux bords en disque, il se lisait en boite collee sur
        // la poitrine — d'autant plus qu'il est blanc sur un maillot blanc,
        // et qu'on n'en voyait QUE les tranches. Il ne sort ici que de deux
        // millimetres, sans rebord (bouts enfouis), et porte un numero sombre :
        // c'est le numero qui dit « dossard », pas l'epaisseur.
        add(DOSSARD, hip, lean, [cT + pT + 0.002 - pB, 0, 0.352],
            [pB, lB], [pB, lB], 0.062, yawTop,
            PREM.MESURE | PREM.ENFOUI_BAS | PREM.ENFOUI_HAUT);
        const lN = lB * 0.46, pN = lT > 0 ? lN * lN * pT / (lT * lT) : 0.004;
        add(NUMERO, hip, lean, [cT + pT + 0.003 - pN, 0, 0.350],
            [pN, lN], [pN, lN], 0.020, yawTop,
            PREM.MESURE | PREM.COLLE | PREM.ENFOUI_BAS | PREM.ENFOUI_HAUT);
      } else {
        add(DOSSARD, hip, lean, [cT + pT + 0.006 - pB, 0, 0.352],
            [pB, lB], [pB, lB], 0.066, yawTop, PREM.MESURE);
      }
      // LES DEUX BANDES VERTICALES NE SONT PLUS LA. Un trait de la couleur des
      // chaussures descendait au milieu du maillot, un autre au milieu du
      // short. A l'echelle de la course, un pixel d'accent ; en gros plan, la
      // premiere passait sous la feuille et en faisait un panneau plante sur
      // un piquet, la seconde un baton pendu a la ceinture.
    }
    const peauBras = L.manches || L.skin;
    const peauJambes = L.pantalon || L.skin;

    // Le deltoide : c'est lui qui fait la carrure. Son sommet garde un
    // disque nu — une calotte y posait un bouton clair sur l'epaule.
    //
    // UN CORPS LISSE (L.lisse) : le deltoide suit le bras. Planté droit sur
    // le buste pendant que le bras tournait dessous, il se lisait en
    // epaulette, un bloc pose sur un tube. Il tourne donc autour de l'epaule
    // d'un peu moins de la moitie de l'angle du bras — c'est ce que fait le
    // muscle, tire par l'humerus —, prend une part de son roulis, et son
    // sommet s'arrondit : c'est le galbe de l'epaule, plus un couvercle.
    for (const side of [1, -1]) {
      if (L.lisse) {
        const shL = rot(0, 0.470, lean);
        const S = [hip[0] + shL[0], side * shY, hip[2] + shL[1]];
        const aB = side > 0 ? al[0] : ar[0];
        roule = ((rouleBras ? side * rouleBras[0] : 0) + (side === cCo ? side * COUDE_POSE.roule * wCo : 0)) * 0.45;
        PREM.chaine(add, PR, 'deltoid', niv, peauBras, S, lean + 0.45 * (aB - lean), 0,
                    yawTop, kSh, -0.470, SOUS_BAS, LIBRE);
        roule = 0;
      } else {
        PREM.chaine(add, PR, 'deltoid', niv, peauBras, hip, lean, side * shY,
                    yawTop, kSh, 0, SOUS_BAS, 0);
      }
    }
    // LE TRAPEZE D'UN CORPS LISSE. Le buste s'arrete a l'epaule sur un disque :
    // de pres, un plateau blanc de trente centimetres dont le cou sortait
    // comme d'une assiette. Une calotte n'y va pas (elle monterait de huit
    // centimetres, la collerette). On pose donc la pente qui manquait : un
    // tronc du haut du maillot jusqu'a la base du cou, qui se resserre de la
    // largeur des epaules a peine plus que celle du cou — le trapeze, sous la
    // bretelle. Son disque du haut, a peine plus large que le cou, s'y cache.
    if (L.lisse) {
      const trT = PR.torso[niv], hT = trT[trT.length - 1];
      const zT = hT[0] + hT[1];
      const [cA, pA, lA] = PREM.section(PR, 'torso', niv, zT - 0.004, kSh);
      const [cN0, pN0, lN0] = PREM.section(PR, 'neck', niv, 0.531, 1);
      add(L.jersey, hip, lean, [cA, 0, zT + 0.017, cN0],
          [pA * 0.99, lA * 0.99], [pN0 * 1.12, lN0 * 1.16], 0.021, yawTop,
          PREM.MESURE | PREM.ENFOUI_BAS);
    }
    PREM.chaine(add, PR, 'neck', niv, L.skin, hip, lean, 0, yawTop * 0.5, 1,
                0, SOUS_BAS, SOUS_HAUT);
    // LA CHAINE EN OR, au ras du cou (L.chaine), et son pendentif sur le
    // sternum. Collee au cou (PREM.COLLE) : laissee au tri, elle passait
    // sous la peau qu'elle entoure, a profondeur egale.
    if (L.chaine) {
      const [cN, pN, lN] = PREM.section(PR, 'neck', niv, 0.536, 1);
      add(L.chaine, hip, lean, [cN, 0, 0.536], [pN * 1.13, lN * 1.13],
          [pN * 1.11, lN * 1.11], 0.004, yawTop * 0.5,
          PREM.MESURE | PREM.COLLE | PREM.ENFOUI_BAS | PREM.ENFOUI_HAUT);
      const [cS, pS] = PREM.section(PR, 'torso', niv, 0.452, kSh);
      add(L.chaine, hip, lean, [cS + pS + 0.004, 0, 0.452], [0.004, 0.008],
          [0.004, 0.008], 0.010, yawTop, PREM.MESURE | PREM.LIBRE);
    }
    // LA TETE SE PENCHE AUTOUR DU COU, PAS DU BASSIN. `tete` l'incline
    // (negatif = vers l'avant, le nez dans un livre) : la tete, les cheveux,
    // les lunettes et les antennes tournent alors autour de la base du cou.
    // Sans ce pivot, incliner la tete revenait a pencher tout le haut du
    // corps depuis les hanches.
    const tete = (r.tete || 0) + teteAt;
    const cou = rot(0, 0.52, lean);
    const pvT = tete ? [hip[0] + cou[0], hip[1], hip[2] + cou[1]] : hip;
    const angT = lean + tete, dzT = tete ? -0.52 : 0;
    const addT = (c, da, o, hb, ht, hz, yaw, bout) =>
      add(c, pvT, angT + da, [o[0], o[1], o[2] + dzT], hb, ht, hz, yaw, bout);
    // Le sommet du crane ne s'arrondit pas : les cheveux s'en chargent. Arrondi
    // lui aussi, il depassait de la calotte de cheveux, et la chevelure ne
    // formait plus qu'un anneau autour d'un crane nu.
    PREM.chaine(add, PR, 'head', niv, L.skin, pvT, angT, 0, yawTop * 0.2, 1,
                -bob * 0.55 + dzT, SOUS_BAS, 0);
    // CE QUI TIENT AU CRANE LE SUIT. La tete ne rebondit qu'a moitie avec le
    // bassin (le -bob x 0,55 ci-dessus) ; un bandeau ou une barbe poses sur
    // le bassin glisseraient donc de deux centimetres sur le visage a chaque
    // foulee. Ils prennent le meme decalage que le crane.
    const dzCrane = -bob * 0.55;
    const addCrane = (c, o, hb, ht, hz, bout) =>
      addT(c, 0, [o[0], o[1], o[2] + dzCrane], hb, ht, hz, yawTop * 0.2, bout);
    const hy = yawTop * 0.2, hc = L.hairCol;
    // Sous un bandeau, les cheveux tiennent au crane comme lui : sans quoi le
    // bandeau, qui suit le crane, glisserait sur la calotte a chaque foulee.
    const dzH = L.bandeau ? dzCrane : 0;
    // LES CHEVEUX COIFFENT LE CRANE MESURE. Leurs rayons avaient ete regles
    // sur l'ancienne tete, plus etroite : sur le crane releve dans Blender,
    // la calotte ne le couvrait plus et la peau ressortait entre deux
    // bandes de cheveux. Dix pour cent de plus, et elle le coiffe.
    const addH = (da, o, hb, ht, hz, yaw, bout) =>
      addT(hc, da, [o[0], o[1], o[2] + dzH], [hb[0] * 1.10, hb[1] * 1.10],
           [ht[0] * 1.10, ht[1] * 1.10], hz, yaw, bout);
    // LA CALOTTE — la premiere piece de chaque coiffure — se dessine APRES le
    // haut du crane, au pire juste derriere lui (PREM.APRES, voir
    // coureur-premium.js) : au niveau ULTRA, le tri de profondeur la faisait
    // passer dessous.
    const CALOTTE = PREM.LIBRE | (PREM.APRES || 0);
    switch (L.hair) {
      case 'shaved':
        addH(0, [-0.004, 0, 0.744], [0.076, 0.075], [0.070, 0.069],
            0.016, hy, CALOTTE); break;
      case 'flattop':
        addH(0, [-0.004, 0, 0.772], [0.074, 0.074], [0.072, 0.072],
            0.048, hy, CALOTTE); break;
      case 'fade':
        addH(0, [-0.006, 0, 0.752], [0.077, 0.077], [0.070, 0.070],
            0.030, hy, CALOTTE);
        addH(0, [-0.058, 0, 0.690], [0.020, 0.070], [0.022, 0.072],
            0.046, hy, true); break;
      case 'bun':
        addH(0, [-0.006, 0, 0.756], [0.078, 0.078], [0.072, 0.072],
            0.034, hy, CALOTTE);
        addH(0, [-0.084, 0, 0.742], [0.040, 0.044], [0.044, 0.048],
            0.044, hy, true); break;
      case 'ponytail':
        addH(0, [-0.006, 0, 0.754], [0.078, 0.078], [0.072, 0.072],
            0.032, hy, CALOTTE);
        addH(0.22 * Math.sin(p) * A, [-0.104, 0, 0.674],
            [0.058, 0.032], [0.036, 0.022], 0.028, hy, true); break;
      case 'braids':
        addH(0, [-0.006, 0, 0.756], [0.078, 0.078], [0.072, 0.072],
            0.034, hy, CALOTTE);
        for (const dy of [-0.044, 0, 0.044]) {
          addH(0.18 * Math.sin(p) * A, [-0.092, dy, 0.662],
              [0.046, 0.015], [0.030, 0.012], 0.018, hy, true);
        }
        break;
      case 'twists': {
        // LES VANILLES DECOLOREES — la coiffure qu'avait Mickael Meba-Zeze
        // jusqu'au 01/10 (il porte desormais 'fade', ses cheveux des photos) : les
        // cotes ras sous le bandeau, et sur le dessus une touffe de vanilles
        // blond miel, courtes, qui partent en gerbe. Chacune est un petit
        // tube incline vers l'avant ou l'arriere (l'angle de l'os) et
        // ecarte sur le cote par le roulis de l'os, comme les bras qui
        // frappent : sans ce roulis, elles se tenaient toutes droites, en
        // brosse.
        addH(0, [-0.004, 0, 0.753], [0.072, 0.066], [0.054, 0.050],
            0.011, hy, CALOTTE);
        // Chaque vanille a SON pivot, sa racine sur le crane : le roulis d'un
        // os tourne autour de son pivot, et celui de la tete est le bassin —
        // roulee autour de lui, une meche partait de vingt centimetres sur le
        // cote. La racine est donc posee dans le monde, et le tube part d'elle.
        // UNE TOUFFE, PAS UN BOUQUET DE CHEVILLES. Sur ses photos, les
        // vanilles se touchent : on ne voit jamais le crane entre elles, et
        // elles partent dans tous les sens, les unes couchees, les autres
        // droites. Il y a donc d'abord une MASSE blonde, un dome pose sur le
        // haut du crane au-dessus du bandeau — c'est elle qui fait la couleur
        // de loin —, puis vingt-deux vanilles courtes qui en sortent, fines,
        // en deux tons : le miel de la decoloration et une meche plus sombre
        // qui le casse. Chacune a sa racine dans le monde et son propre
        // roulis, et leur inclinaison n'est pas radiale : un angle tire de
        // leur rang les couche un peu de travers, comme des cheveux et non
        // comme des rayons.
        const mc = L.meches || hc;
        const mc2 = [0, 1, 2].map(j => Math.round(mc[j] * 0.72 + hc[j] * 0.28));
        const cT = Math.cos(angT), sT = Math.sin(angT);
        addT(mc2, 0, [-0.006, 0, 0.768 + dzH], [0.064, 0.058], [0.046, 0.042],
             0.016, hy, true);
        const N = 22;
        for (let j = 0; j < N; j++) {
          // une spirale de Fermat : des racines serrees, jamais alignees
          const q = j * 2.39996, rq = 0.058 * Math.sqrt((j + 0.5) / N);
          const x = rq * Math.cos(q) - 0.006, y = rq * Math.sin(q) * 0.92;
          const r2 = x * x + y * y;
          const hzT = 0.020 - 2.4 * r2;
          const zR = 0.772 + dzH + dzT - 8 * r2;
          const R = [pvT[0] + x * cT - zR * sT, y, pvT[2] + x * sT + zR * cT];
          const trav = Math.sin(j * 1.7) * 0.35;
          roule = -y * 9 + trav;
          add(j % 3 === 1 ? mc2 : mc, R,
              angT + x * 8 + Math.cos(j * 2.3) * 0.30 + 0.06 * Math.sin(p + j) * A,
              [0, 0, hzT], [0.0115, 0.0115], [0.0075, 0.0075], hzT, hy, true);
        }
        roule = 0;
        break;
      }
      case 'ras':
        // Le cheveu court sous un bandeau : une calotte en dome, large a la
        // base pour couvrir le crane, etroite au sommet. Un tube comme
        // `shaved`, depassant d'un bandeau, se lisait en haut-de-forme.
        addH(0, [-0.004, 0, 0.753], [0.072, 0.066], [0.054, 0.050],
            0.011, hy, CALOTTE); break;
      default:
        addH(0, [-0.004, 0, 0.750], [0.077, 0.076], [0.072, 0.071],
            0.026, hy, CALOTTE);
    }
    // LE BANDEAU, haut sur le front, a la lisiere des cheveux.
    //
    // Il se pose JUSTE APRES les cheveux, et COLLE a eux (PREM.COLLE) : il
    // se dessine immediatement apres la calotte, par-dessus elle et par-
    // dessus le crane. Laisse au tri de profondeur, il perdait contre le
    // haut du crane, dont le centre est un rien plus haut que le sien — et
    // un bandeau peint sous la tete ne se voit que par son liseré.
    // Il epouse la section MESUREE du crane, un rien plus large : le front
    // devant, la nuque derriere, sans flotter.
    if (L.bandeau) {
      const [cB, pB, lB] = PREM.section(PR, 'head', niv, 0.721, 1);
      const [cH, pH, lH] = PREM.section(PR, 'head', niv, 0.747, 1);
      // UN ANNEAU, OUVERT AUX DEUX BOUTS. Ferme, son disque du haut — qui
      // fait face a une camera placee au-dessus — coiffait tout le crane
      // d'une calotte blanche, cheveux compris. Ouvert, on voit par le haut
      // ce qui est dessine dessous : les cheveux.
      addCrane(L.bandeau, [cB, 0, 0.734, cH], [pB * 1.07, lB * 1.08],
               [pH * 1.09, lH * 1.10], 0.0135,
               PREM.MESURE | PREM.COLLE | PREM.ENFOUI_BAS | PREM.ENFOUI_HAUT);
    }
    // LA BARBE ET LES LUNETTES VIENNENT APRES LES CHEVEUX dans la liste : la
    // calotte (PREM.APRES, plus bas) se range par rapport a la piece qui la
    // precede, et ce doit etre le haut du crane. Elles gardent chacune leur
    // propre profondeur ; leur rang ne change rien a leur dessin.
    // LA BARBE : une coque sur la machoire, poussee vers l'avant. Son centre
    // est devant celui de la tete, si bien que le tri de profondeur la
    // dessine APRES la machoire vue de face, et AVANT vue de dos — ou elle
    // disparait derriere la nuque au lieu de s'y peindre. Elle couvre le
    // menton et les joues jusqu'aux oreilles, pas la bouche : la moustache
    // est une piece a part, un trait au-dessus de la levre.
    //
    // SON HAUT EST ENFOUI : c'est la joue, pas un rebord. Avec un disque, la
    // camera — qui regarde d'en haut — voyait le dessus de la coque, et une
    // ellipse sombre barrait le visage a hauteur de bouche, en masque. Le bas,
    // lui, s'arrondit sous le menton.
    //
    // ET ELLE NE FAIT PAS LE TOUR. Une coque autour de toute la machoire
    // se lisait de face comme une sangle noire d'une oreille a l'autre ; une
    // barbe courte tient au menton et au devant des joues. La coque est donc
    // avancee de la moitie de la profondeur du crane : son dos reste dans la
    // tete, et vue de dos elle passe derriere la nuque. Son centre est un rien
    // plus haut que celui du tronc de la machoire, pour que le tri la dessine
    // apres lui, de face comme de profil.
    if (L.barbe) {
      // Une barbe PLEINE (`barbePleine`) descend sous le menton et remplit
      // les joues : la coque est plus large, plus epaisse, un centimetre plus
      // bas — celle de Mickael Meba-Zeze, taillee carree sous la machoire.
      const kB = L.barbePleine ? 1.16 : 1, dzB = L.barbePleine ? -0.010 : 0;
      const [cM, pM, lM] = PREM.section(PR, 'head', niv, 0.618, 1);
      addCrane(L.barbe, [cM + pM * 0.60, 0, 0.620 + dzB], [pM * 0.44 * kB, lM * 0.66 * kB],
               [pM * 0.47 * kB, lM * 0.72 * kB], 0.015 * (L.barbePleine ? 1.35 : 1),
               PREM.MESURE | PREM.LIBRE | PREM.ENFOUI_HAUT);
      const [cL, pL] = PREM.section(PR, 'head', niv, 0.652, 1);
      addCrane(L.barbe, [cL + pL - 0.003, 0, 0.653], [0.006, 0.022],
               [0.006, 0.022], 0.004, PREM.MESURE | PREM.LIBRE);
    }
    // des lunettes : deux verres minces devant les yeux
    if (L.lunettes) {
      for (const side of [1, -1]) {
        addT(L.lunettes, 0, [0.090, side * 0.036, 0.690], [0.005, 0.020],
             [0.005, 0.020], 0.016, yawTop * 0.2, PREM.MESURE);
      }
    }

    const sh = rot(0, 0.470, lean);
    /** Le poing du bras armé, garde pour y accrocher le pistolet. */
    let poing = null;
    /** Le poing qui porte le temoin, quand ce coureur l'a en main. */
    let main = null;
    /** La main qui tient le livre du prof. */
    let livre = null;
    for (const [side, aArm, aFore] of [[1, al[0], al[1]], [-1, ar[0], ar[1]]]) {
      const S = [hip[0] + sh[0], side * shY, hip[2] + sh[1]];
      // (le coup de coude ecarte le bras de son cote : un roulis vers l'exterieur, voir COUDE_POSE)
      const co = side === cCo ? wCo : 0;
      // (en pleine course l'epaule s'ecarte un peu, BR_ECART : le bras ne rentre plus dans le buste — voir arm)
      const rB = (rouleBras ? side * rouleBras[0] : 0) + side * COUDE_POSE.roule * co + side * BR_ECART * wBr;
      const rAv = (rouleBras ? side * rouleBras[1] : 0) + side * COUDE_POSE.rouleAv * co + side * BR_ECART * wBr;
      roule = rB;
      // LE HAUT DU BRAS SE FERME, LUI AUSSI.
      //
      // Il entre dans le deltoide, et c'est le deltoide qui le cachait —
      // tant que le bras pend. Bras leve, ou ramene devant la poitrine,
      // l'epaule sortait du deltoide, et le tube ouvert montrait le fond du
      // stade par le haut du bras. Une calotte le referme : elle est de la
      // couleur du bras, donc de celle du deltoide qui l'entoure, et le
      // rendu ne la dessine que quand ce bout-la regarde la camera.
      PREM.chaine(add, PR, 'upperarm', niv, peauBras, S, aArm, 0, yawTop,
                  kArm * (L.manches ? 1.10 : 1), 0, 0, LIBRE);
      const e = rot(0, -0.250, aArm);
      // le coude suit le roulis du bras ; l'avant-bras et la main prennent le leur
      const E = [S[0] + e[0], S[1] - e[1] * Math.sin(rB), S[2] + e[1] * Math.cos(rB)];
      roule = rAv;
      // LES ARTICULATIONS SE VOYAIENT.
      //
      // Deux troncs qui se rencontrent a un angle laissent une marche : le
      // bras finit a un rayon, l'avant-bras repart a un autre, dans une autre
      // direction. Une rotule sur le pivot avale les deux bouts. Elle prend
      // le plus epais des deux rayons MESURES a la jonction, un rien au-dela,
      // pour couvrir sans faire de bosse. Elle s'arrondit : un disque plat en
      // travers d'un coude ou d'un genou plie se lisait comme un coup de scie.
      // Un corps lisse la tient a la taille du membre : a +6 %, c'etait une
      // bille entre deux tubes.
      const rCoude = Math.max(PREM.rayon(PR, 'upperarm', niv, 'bas', kArm),
                              PREM.rayon(PR, 'forearm', niv, 'haut', kArm)) * (L.lisse ? 0.99 : 1.06);
      add(peauBras, E, aFore, [0, 0, -0.012], [rCoude, rCoude], [rCoude, rCoude],
          0.026, yawTop, LIBRE);
      // L'AVANT-BRAS S'ARRETE AU POIGNET, ET LA MAIN PREND LA SUITE.
      //
      // Le bord de coupe se lit sur la chaine (voir `bord`) : il tombe plus
      // bas quand le corps est echantillonne grossierement, et la main le
      // rejoint la ou il est plutot que la ou on l'aurait cru. Son bout bas
      // n'est donc plus LIBRE — il ne s'arrondit plus en pointe de quille,
      // il est ENFOUI sous la main.
      //
      // Une manche s'arrete au meme endroit, et c'en est une vraie : le
      // poignet fait la fin de la manche, la main repart en peau. C'est ce
      // qui remplace la main-bouchon qu'on ne posait qu'aux habilles.
      const kAv = kArm * (L.manches ? 1.12 : 1);
      const zPo = PREM.bord(PR, 'forearm', niv, POIGNET);
      // LE POIGNET EPONGE est le bas de l'avant-bras, pas une piece posee
      // dessus : les troncs qui partent du poignet sont dessines a sa
      // couleur, les suivants en peau — la meme coupe que le short sur la
      // cuisse, et pour la meme raison. Un anneau un peu plus large pose
      // par-dessus se serait dispute la profondeur avec le tronc qu'il
      // entoure, et serait ressorti en lanieres.
      //
      // Ou il s'arrete depend du niveau de detail, parce que les troncs n'y
      // ont pas la meme longueur : un seul au plus fin (cinq centimetres),
      // un seul au niveau moyen (neuf). Au plus grossier, rien : il ferait la
      // moitie de l'avant-bras, pour un bras de trois pixels. L'ultra prend la
      // hauteur du niveau pres : il coupe aux memes joints (coupeA, dans
      // coureur-premium.js), donc le bandeau y fait les memes cinq
      // centimetres, en deux troncs au lieu d'un.
      const bande = L.poignet && L.poignet.cote === side && !L.manches
        ? [-0.14, -0.09, null, -0.14][niv] : null;
      if (bande !== null && bande !== undefined) {
        PREM.chaine(add, PR, 'forearm', niv, L.poignet.col, E, aFore, 0, yawTop,
                    kAv, 0, SOUS_BAS, SOUS_HAUT, POIGNET, bande);
        PREM.chaine(add, PR, 'forearm', niv, peauBras, E, aFore, 0, yawTop,
                    kAv, 0, SOUS_BAS, SOUS_HAUT, bande);
      } else {
        PREM.chaine(add, PR, 'forearm', niv, peauBras, E, aFore, 0, yawTop,
                    kAv, 0, SOUS_BAS, SOUS_HAUT, POIGNET);
      }
      mainDe(add, PREM, niv, E, aFore, zPo,
             PREM.section(PR, 'forearm', niv, zPo, kAv), L.skin, kArm, yawTop, rAv);
      if (r.livre === side) livre = [E, aFore];
      if (r.pistolet === side) poing = [E, aFore];
      if (r.temoin === side) main = [E, aFore];
      if (sq) sq.bras.push({ side, a: aArm, f: aFore, rB, rAv });
      roule = 0;
    }

    // LES ANTENNES.
    //
    // Deux tiges et deux bulbes au-dessus du crane, et c'est tout ce qu'il
    // faut : le reste de la silhouette est celle de n'importe qui, et c'est
    // justement ce qui rend la difference lisible d'un coup d'oeil. Sert au
    // starter du stade des ZEZE, qui n'est pas d'ici.
    if (r.antennes) {
      for (const dy of [-0.042, 0.042]) {
        addT(L.skin, 0, [-0.012, dy, 0.806], [0.011, 0.011],
             [0.008, 0.008], 0.058, hy);
        addT(r.antennes, 0, [-0.018, dy, 0.884], [0.026, 0.026],
             [0.024, 0.024], 0.016, hy, true);
      }
    }

    for (const [side, th, sk, ft] of [[1, l[0], l[1], l[2]],
                                      [-1, rr[0], rr[1], rr[2]]]) {
      let H = [hip[0], side * hipY, hip[2] - 0.02];
      // UNE JAMBE QUI S'OUVRE SUR LE COTE. Le rendu tourne chaque segment
      // autour de la verticale DU COUREUR, pas de sa propre articulation : un
      // segment tourne de son lacet emporte donc son pivot avec lui. On le
      // lui rend en le tournant d'avance en sens inverse, apres avoir place
      // le genou et la cheville la ou le lacet de la cuisse et de la jambe
      // les mettent. Sans ouverture, cette branche ne sert pas, et la jambe
      // est construite comme elle l'a toujours ete.
      //
      // L'ECART DES JAMBES (`ouverture`) : un roulis de la cuisse et de la
      // jambe, autour de l'axe de course, loin de l'axe du corps — positif
      // ouvre une jambe qui pend, comme le roulis d'un bras (voir le coude,
      // `E`). Le genou et la cheville suivent ; le pied reste a plat. Il
      // s'efface dans les blocs, ou les pieds sont sur les cales, et le temps
      // d'une haie, que la jambe d'esquive franchit deja ouverte.
      const ouv = L.ouverture ? side * L.ouverture * (1 - wB) * (1 - wS) : 0;
      const ouvrir = (v) => [v[0], -v[1] * Math.sin(ouv), v[1] * Math.cos(ouv)];
      let yT = yawHip, yS = yawHip, yF = yawHip, Kp = null, Ap = null;
      if (lacets && lacets.cote === side) {
        yT = yawHip + lacets.cuisse;
        yS = yawHip + lacets.jambe;
        yF = yawHip + lacets.pied;
        const Hw = lacer(H, yawHip);
        const kv0 = rot(0, -0.392, th), a0 = rot(0, -0.380, sk);
        const dk = lacer(ouvrir(kv0), yT);
        const Kw = [Hw[0] + dk[0], Hw[1] + dk[1], Hw[2] + dk[2]];
        const da = lacer(ouvrir(a0), yS);
        const Aw = [Kw[0] + da[0], Kw[1] + da[1], Kw[2] + da[2]];
        H = lacer(Hw, -yT);
        Kp = lacer(Kw, -yS);
        Ap = lacer(Aw, -yF);
      }
      // un pantalon tombe plus large que la jambe qu'il habille
      const kPant = L.pantalon ? 1.10 : 1;
      // LE VETEMENT EST LE HAUT DE LA CUISSE, IL N'EST PAS POSE DESSUS.
      //
      // Un short d'athletisme masculin a des jambes, et elles se levent avec
      // le genou : la jambe de short est donc accrochee au pivot de la
      // cuisse et suit son angle, comme un vetement porte et non comme un
      // anneau pose sur le bassin. Mais elle ne peut pas etre un SECOND cone
      // un peu plus large autour du premier : deux volumes coaxiaux a la
      // meme profondeur se departagent au millimetre, et le short
      // ressortait en travers de la cuisse — deux lanieres noires et un
      // eperon a la hanche des que le genou montait.
      //
      // La cuisse est donc COUPEE a l'ourlet : les troncs du haut sont
      // dessines en couleur de short, ceux du bas en couleur de peau. Meme
      // os, memes mesures, un seul volume — la couleur change en cours de
      // route, et l'ourlet est exactement le joint entre deux troncs. Rien
      // ne se recouvre, donc rien ne peut ressortir.
      //
      // OU TOMBE L'OURLET. Au tiers de la cuisse pour un short d'homme. Pour
      // un cuissard de femme, au premier joint sous la hanche : le vetement
      // reste le volume du bassin, comme avant, et cette bande-la ne sert
      // qu'a fermer le haut de la cuisse. Un pantalon habille toute la
      // jambe, de la meme couleur que la ceinture : la coupure ne se voit
      // pas.
      const ourlet = (!fem && !L.pantalon) ? -0.156 : 0;
      // ET LES DEUX BOUTS DE LA CUISSE SE FERMENT.
      //
      // Le haut de la cuisse mesuree est le fessier : une ellipse de vingt-
      // quatre centimetres, ouverte, que le bassin cachait tant que la jambe
      // restait sous lui. Des que la hanche s'ouvre ou que le genou monte,
      // cette ouverture sortait du short — et le rendu ne dessine pas
      // l'interieur d'un tube : c'est la piste qu'on voyait en pleine
      // cuisse, en coin, entre le short et la jambe. En bas, meme histoire au
      // genou : la rotule couvre le joint quand la jambe est tendue, pas
      // quand elle se replie au point d'ecarter les deux os.
      //
      // Une calotte ferme chaque bout. Elle se dessine a la couleur de sa
      // chaine, et c'est tout l'interet d'avoir coupe la cuisse a l'ourlet :
      // celle du haut est de la couleur du short, qui l'entoure de partout,
      // celle du bas de la couleur de la peau, comme la rotule du genou. Un
      // simple disque suffisait a boucher, mais un disque est plat : il
      // prenait la lumiere d'un seul coup et se lisait comme un couvercle
      // pose sur la hanche.
      roule = ouv;
      PREM.chaine(add, PR, 'thigh', niv, L.shorts, H, th, 0, yT, kLeg * kPant,
                  0, SOUS_BAS, LIBRE, ourlet);
      roule = 0;
      // LES FESSIERS D'UN CORPS LISSE. Le bassin mesure est un tube, et un
      // tube de short vu de trois quarts arriere se lit comme une boite de
      // conserve : le galbe qui fait un sprinteur n'y etait pas. Chaque
      // fessier est un volume a lui, rond aux deux bouts, pose en arriere du
      // bassin et de son cote, sous le short ; il suit sa cuisse d'un quart
      // de son angle — il s'etire quand le genou monte, il se ramasse quand
      // la jambe pousse derriere.
      if (L.lisse && !fem) {
        const [cF, pF, lF] = PREM.section(PR, 'pelvis', niv, -0.040, kHip);
        add(L.shorts, hip, angB + 0.25 * (th - angB),
            [cF - pF * 0.42, side * lF * 0.46, -0.050],
            [pF * 0.60, lF * 0.52], [pF * 0.66, lF * 0.56], 0.050, yawHip,
            PREM.MESURE | LIBRE);
      }
      roule = ouv;
      PREM.chaine(add, PR, 'thigh', niv, peauJambes, H, th, 0, yT, kLeg * kPant,
                  0, LIBRE, SOUS_HAUT, undefined, ourlet);
      const kv = rot(0, -0.392, th);
      const dK = ouvrir(kv);
      const K = Kp || [H[0] + dK[0], H[1] + dK[1], H[2] + dK[2]];
      const rGenou = Math.max(PREM.rayon(PR, 'thigh', niv, 'bas', kLeg),
                              PREM.rayon(PR, 'shank', niv, 'haut', kLeg)) * (L.lisse ? 0.99 : 1.04);
      add(peauJambes, K, sk, [0, 0, -0.020], [rGenou * kPant, rGenou * kPant],
          [rGenou * kPant, rGenou * kPant], 0.034, yS, LIBRE);
      PREM.chaine(add, PR, 'shank', niv, peauJambes, K, sk, 0, yS,
                  kLeg * (L.pantalon ? 1.18 : 1), 0, 0, SOUS_HAUT);
      const a = rot(0, -0.380, sk);
      const dA = ouvrir(a);
      const An = Ap || [K[0] + dA[0], K[1] + dA[1], K[2] + dA[2]];
      roule = 0;
      chausser(add, PREM, An, ft, yF, L.shoe, niv);
      if (sq) sq.jambes.push({ side, th, sk, ft, yT, yS, yF, ouv });
    }

    // LE LIVRE DU PROF, OUVERT DANS SA MAIN.
    //
    // Il part de la main et monte, incline d'une trentaine de degres : c'est
    // l'angle d'un livre qu'on lit debout. Tenu dans le prolongement de
    // l'avant-bras, il se couchait a plat comme un plateau. La couverture
    // regarde la camera, les pages le lecteur — deux plaques minces, dont la
    // section aplatie (MESURE) fait un livre et non un rouleau. Pose AVANT le
    // pistolet, qui doit rester la derniere capsule.
    if (livre) {
      const [E, aF] = livre;
      const h = rot(0, -0.262, aF);
      const main = [E[0] + h[0], E[1], E[2] + h[1]];
      const aL = Math.PI - 0.55;                 // vers le haut, le haut du livre en avant
      const COUV = r.livreCol || [168, 44, 52], PAGES = [244, 238, 222];
      // Un grand livre, a dessein : a la taille ou le jeu montre le prof, un
      // livre de poche ne se lisait pas.
      add(PAGES, main, aL, [0.008, 0, -0.120], [0.016, 0.094], [0.016, 0.094],
          0.118, yawTop, PREM.MESURE);
      add(COUV, main, aL, [-0.012, 0, -0.120], [0.007, 0.102], [0.007, 0.102],
          0.126, yawTop, PREM.MESURE);
    }

    // LE PISTOLET DU STARTER, DANS LE PROLONGEMENT DE L'AVANT-BRAS.
    //
    // C'est ce qui lui donne son geste sans qu'on ait rien a animer de plus :
    // bras le long du corps, l'arme pend vers le sol ; bras leve, elle vise le
    // ciel. Un vrai starter ne fait pas autre chose.
    //
    // ELLE EST AJOUTEE EN DERNIER, ET C'EST UN CONTRAT : le rendu prend la
    // derniere capsule pour savoir ou allumer l'eclair du coup de feu — voir
    // `dessinerLeStarter` dans sprinter-app.js.
    if (poing) {
      const [M, a] = poing;
      // Une crosse sombre et un canon d'acier : sur un short bleu nuit, une
      // arme entierement noire ne se voit pas, et c'est pourtant la seule
      // chose que le joueur doit repérer dans la main du starter.
      const CROSSE = [38, 40, 50], CANON = [176, 182, 196];
      add(CROSSE, M, a, [0.030, 0, -0.300], [0.022, 0.018], [0.026, 0.020],
          0.034, yawTop);
      add(CANON, M, a, [-0.004, 0, -0.378], [0.015, 0.014], [0.018, 0.016],
          0.066, yawTop);
    }

    // LE TEMOIN, DANS LA MAIN DU PORTEUR.
    //
    // Il n'existait pas. Le relais se jouait sur un objet qu'on ne voyait
    // jamais : deux coureurs se croisaient, un chiffre changeait de ligne, et
    // rien a l'ecran ne disait que quelque chose etait passe d'une main a
    // l'autre. C'est pourtant la seule piece du mode.
    //
    // Il chevauche le poing — trente centimetres, comme le vrai — plutot que
    // de prolonger l'avant-bras comme le pistolet du starter : un baton tenu
    // par son milieu se lit tout de suite comme un baton, et non comme une
    // rallonge du bras. Jaune vif : sur une piste bleue et un maillot sombre,
    // c'est la couleur qui accroche l'oeil de loin.
    if (main) {
      const [M, a] = main;
      add(TEMOIN, M, a, [0.010, 0, -0.300], [0.019, 0.019], [0.019, 0.019],
          0.085, yawTop, true);
    }
    return out;
  }

  const CUBE = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
                [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]];
  const FACES = [[[0, 3, 2, 1], [0, 0, -1]], [[4, 5, 6, 7], [0, 0, 1]],
                 [[0, 4, 7, 3], [-1, 0, 0]], [[1, 2, 6, 5], [1, 0, 0]],
                 [[0, 1, 5, 4], [0, -1, 0]], [[3, 7, 6, 2], [0, 1, 0]]];
  const LIGHT = (function () {
    const v = [-0.42, 0.28, 0.86];
    const n = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / n, v[1] / n, v[2] / n];
  })();

  root.SprinterCore = {
    TAU, C, RACES, LEVELS, STADES_HORS_SERIE,
    GAIT, GAITS, gaitOf, gait, catmull, Track, Runner, CLAP,
    FOULEES, FOULEE_DES_EPREUVES, poserLAllure, allureCourante,
    pose, fallShape, alea, semer, desemer, estSeme, CASSE, avanceCasse, RETARD,
    ZEZE, PLAYER_LOOK, lookFor, look, CUBE, FACES, LIGHT, SKIN, SKIN_POOL, RECORDS_DU_MONDE, ALLURE_DU_JOUEUR, CONVERSION_ADVERSAIRES,
    VEDETTES
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
