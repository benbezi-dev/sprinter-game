/* ---------------------------------------------------------------------------
   JUMPER — le ramene, commun au saut en longueur et au triple saut
   ---------------------------------------------------------------------------
   Le saut en longueur et le dernier bond du triple saut finissent de la meme
   facon : les jambes viennent devant, les talons entrent dans le sable, le
   corps passe par-dessus. Tout ce qui le decide vit ici, une seule fois.
   Rien ne touche ni au moteur ni a l'ecran : ce fichier se teste dans Node
   (tools/ramene-test.mjs).

   QUATRE TEMPS, DEUX EN L'AIR ET DEUX DANS LE SABLE :

     tuck_prepare        les genoux montent vers la poitrine ; le buste et
                         le regard restent hauts. Un buste qui pique trop tot
                         ecrase la trajectoire.
     leg_extension       les jambes se tendent loin devant, dans l'axe ; le
                         tronc compense un peu vers l'arriere.
     heel_impact_absorb  les talons touchent les premiers — c'est la marque —,
                         les genoux plient en amortisseur et le bassin vient
                         au niveau des pieds, pas derriere. Le sable gicle
                         devant et sur les cotes.
     forward_exit        l'elan passe devant (ou un peu de cote, en sortie
                         controlee) : on ne retombe ni sur les fesses ni sur
                         les mains.

   DEUX VARIANTES, AU CHOIX DU JOUEUR :

     A. sur deux pieds (« deux ») — les deux pouces ENSEMBLE. Les deux jambes
        arrivent ensemble ; c'est le ramene de toujours, tolerant.
     B. decale, « a la francaise » (« decale ») — les deux pouces DECALES : le
        second arrive un peu apres le premier, et le pied du premier part plus
        loin devant. Bien fait — le ramene juste, l'impulsion juste, l'appel
        dans l'axe —, le talon de derriere, celui que l'on mesure, gagne cinq a
        dix centimetres. Mal fait, le corps part de cote (une main dans le
        sable) ou en arriere (les fesses) : la marque recule d'autant.

   LE JUGE MESURE LA TRACE LA PLUS PROCHE DE LA PLANCHE. Un ramene reussi
   laisse les talons devant tout le reste : on mesure aux talons. Une chute
   laisse une marque derriere eux — les fesses, une main — et c'est elle qui
   compte. En decale, le pied de devant ne sert a rien a la mesure : c'est le
   talon de derriere qui est le plus proche.
--------------------------------------------------------------------------- */

/**
 * TOUS LES REGLAGES DU RAMENE. Rien de ce qui suit n'a de nombre en dur : on
 * retouche ici, manette en main, sans relire la mecanique.
 */
export const RAMENE = {
  /**
   * LA FENETRE DU GESTE, en secondes de jeu restant avant le contact quand le
   * second pouce s'abaisse. Trois dixiemes : le temps que mettent deux jambes
   * a se tendre devant. Le ciseau (au moins `ciseauAppuis` appuis alternes en
   * l'air) equilibre le vol et elargit la fenetre.
   */
  fenetre: { vise: 0.30, tolerance: 0.07, ciseauTolerance: 1.4, ciseauAppuis: 2 },

  /**
   * CE QUE LES TALONS GAGNENT DEVANT LE CENTRE DE MASSE, en metres, selon la
   * note. Hors de la fenetre, le gain baisse de `penteTot` (trop tot) ou
   * `penteTard` (trop tard) metres par seconde d'ecart, jusqu'aux planchers.
   * Sous zero, trop tot, l'athlete s'est assis derriere ses talons.
   */
  gain: { parfait: 0.55, bon: 0.45, sans: 0.05, plancherTard: 0.08, plancherTot: -0.30,
          penteTot: 3.0, penteTard: 1.6 },

  /**
   * LES MARQUES D'UNE CHUTE, en metres DERRIERE les talons : les fesses d'un
   * athlete retombe en arriere, la main de celui qui part de cote.
   */
  marques: { fesses: 0.45, main: 0.30 },

  /**
   * LA VARIANTE B, le ramene decale.
   *
   *   simultane, max   l'ecart entre les deux pouces, en secondes de jeu : en
   *                    deca de `simultane`, c'est le ramene sur deux pieds ;
   *                    jusqu'a `max`, le decale ; au-dela, le premier pouce
   *                    etait tenu depuis longtemps — deux pieds, comme avant.
   *   bonus            le gain du decale reussi, du juste-passable au parfait
   *   avancePied       de combien le pied de devant tombe devant l'autre
   *   impulsion        l'ecart toleré a l'angle vise, en degres
   *   planches         les appels qui laissent le corps dans l'axe (longueur)
   *   poses            les poses de la foulee qui le laissent dans l'axe (triple)
   *   poidsTiming      la part du ramene dans la qualite, le reste a l'angle
   */
  decale: {
    simultane: 0.08, max: 0.25,
    bonus: [0.05, 0.10],
    avancePied: 0.16,
    impulsion: 3.0,
    planches: ['planche', 'proche'],
    poses: ['actif', 'bon'],
    poidsTiming: 0.6,
  },

  /**
   * LE DECLENCHEMENT SANS GESTE. Le ramene NOTE reste le geste du joueur. Mais
   * aucun sauteur n'arrive jambes pendantes : sans les pouces, les jambes
   * viennent quand meme, `auto` secondes avant le contact (le centre de masse
   * est alors a une soixantaine de centimetres au-dessus de sa reception), et
   * seulement a `ampleurAuto` de leur course — la note `sans` le paie deja.
   */
  declenchement: { auto: 0.17, ampleurAuto: 0.72 },

  /**
   * LA SEQUENCE, en secondes de jeu. En l'air, depuis le geste : la montee des
   * genoux, puis l'extension. Dans le sable, depuis le contact : la fin de
   * l'amorti, puis la sortie jusqu'a ce qu'il reparte en marchant. Sans geste,
   * la montee et l'extension se partagent `declenchement.auto` (partAuto).
   */
  sequence: { tuck: 0.10, extension: 0.16, partAuto: 0.40, absorbe: 0.40, sortie: 1.75 },

  /**
   * LES POSTURES DU RAMENE, en radians du rig (0 vers le bas, positif vers
   * l'avant ; buste negatif : penche en avant ; tete positive : renversee).
   *
   *   tuck         la cuisse monte au-dessus de l'horizontale, le genou plie de
   *                `plie`, le buste reste haut, le regard aussi.
   *   extension    les jambes tendues (leur angle se deduit de la hauteur du
   *                bassin au contact) ; le tronc revient de `compense` vers
   *                l'arriere ; `ecart` separe un peu les deux jambes ; dans les
   *                `abaisse` dernieres secondes, elles descendent juste assez
   *                pour que les talons touchent le sable pile au contact.
   *   decale       la jambe de devant monte de `cuisse` de plus, tendue ; celle
   *                de derriere plie le genou pour poser son talon
   *                `avancePied` derriere l'autre et `talonArriere` plus haut
   *                (il touche un rien apres) ; les bras se croisent en sens
   *                inverse (`bras`) ; le corps roule un peu (`roulis`).
   *   desequilibre la chute de cote : le roulis, le bras qui part chercher le
   *                sable, la hauteur ou le bassin s'arrete.
   *   bras         en l'air : `haut` au-dessus de la tete tant que les genoux
   *                montent, puis lances vers les pieds (`pieds`), a partir de
   *                la part `lance` du geste ; l'extension penche alors le
   *                buste de `penche` vers les jambes.
   *   assisV       la reception reussie : le bassin se pose juste derriere les
   *                talons et les jambes restent tendues, levees a `jambes`
   *                (rad, au-dessus de l'horizontale passe pi/2), puis
   *                redescendues de `baisse` a la fin de la tenue ; le buste un
   *                peu en arriere, les bras tendus vers les pieds. Les temps,
   *                en secondes depuis le contact : `debut`, `pose`, `tenue`.
   *   pivot        puis la sortie de cote : couche sur la hanche (`roulis`) a
   *                `hanche` s, a genoux a `genoux` s (cuisse a `cuisse`, genou
   *                a `genou` du sable), un pied pose `piedDevant` devant a
   *                `pas` s, debout a la sortie.
   *
   *   La video de reference de ces trois-la : references-ramene/ (YouTube
   *   tcLpTPQAEWM, 2/12/2026) — bras au-dessus de la tete puis vers les pieds,
   *   assis en V au contact, pivot sur la hanche pour sortir.
   */
  posture: {
    tuck: { cuisse: 1.92, plie: 2.15, pied: 0.30, buste: -0.18, tete: 0.10 },
    extension: { compense: 0.12, ecart: 0.05, pied: 0.55, tete: 0.04, abaisse: 0.06, penche: 0.24 },
    decale: { cuisse: 0.10, talonArriere: 0.03, bras: 0.35, roulis: 0.06 },
    desequilibre: { roulis: 0.38, bassin: 0.16, buste: -0.22, debut: 0.08, appui: 0.30, retour: 1.0 },
    bras: { haut: [3.10, 3.35], pieds: [1.50, 1.62], lance: 0.35 },
    assisV: { jambes: 1.90, baisse: 0.16, ecart: 0.04, buste: 0.22, bras: [1.62, 1.80],
              debut: 0.06, pose: 0.30, tenue: 0.62 },
    pivot: { roulis: 0.50, hanche: 1.05, genoux: 1.28, pas: 1.45, bassinHanche: 0.20,
             cuisse: 0.20, genou: 0.06, piedDevant: 0.34, buste: -0.30 },
  },

  /**
   * LA RECEPTION DANS LE SABLE.
   *
   *   bassinDerriereTalons  ou le bassin se pose, en metres derriere les
   *                         talons, apres un ramene reussi : au niveau des
   *                         pieds, pas en arriere
   *   glisse                de combien le bassin avance une fois les talons
   *                         plantes, pour les autres receptions
   *   sortieCote            le pas de cote de la sortie controlee (decale), m
   *   avancePivot           de combien le corps passe devant ses talons en
   *                         pivotant sur la hanche, apres un ramene reussi
   *                         (RAMENE.posture.pivot), m
   */
  reception: {
    bassinDerriereTalons: 0.04,
    avancePivot: 0.50,
    glisse: { avant: 0.42, decale: 0.42, cote: 0.25, pieds: 0.36, assis: -0.04, main: 0.10 },
    sortieCote: 0.22,
  },

  /**
   * LE SABLE QUI VOLE, en part des gerbes de reference (SENSATIONS.grains,
   * longueur-sensations.js, qui tient leur nombre et leur vitesse) : l'impact
   * des talons, le second talon du decale, la main d'une chute de cote.
   */
  sable: { impact: 1.0, secondTalon: 0.45, main: 0.7, retard: 0.03 },

  /**
   * L'IMAGE DE SABLE de chaque reception (tools/blender/longueur/sable.py). Le
   * decale et la chute de cote n'ont pas d'image a eux : ils empruntent celle
   * d'une reception voisine, et la marque qui leur est propre (le talon de
   * devant, la main) se dessine par-dessus.
   */
  empreintes: { decale: 'avant', main: 'pieds' },
};

/** Les quatre temps, dans l'ordre. */
export const SOUS_PHASES = ['tuck_prepare', 'leg_extension', 'heel_impact_absorb', 'forward_exit'];

const borne = (x) => Math.max(0, Math.min(1, x));

/* --------------------------------------------------------------- la note */

/** La tolerance du ramene, en secondes de part et d'autre du moment vise. */
export function toleranceRamene(ciseau = false) {
  const F = RAMENE.fenetre;
  return F.tolerance * (ciseau ? F.ciseauTolerance : 1);
}

/**
 * Le ramene, note. `avance` est le temps restant avant le contact quand les
 * deux pouces sont baisses (null s'ils ne l'ont jamais ete). Rend la note, ce
 * que les talons gagnent devant le centre de masse, et l'ecart au moment vise
 * (positif : trop tot).
 */
export function jugerRamene(avance, ciseau = false) {
  const R = RAMENE.gain;
  if (avance == null) return { note: 'sans', gain: R.sans, ecart: null };
  const tol = toleranceRamene(ciseau);
  const e = avance - RAMENE.fenetre.vise;
  if (Math.abs(e) <= tol * 0.5) return { note: 'parfait', gain: R.parfait, ecart: e };
  if (Math.abs(e) <= tol) return { note: 'bon', gain: R.bon, ecart: e };
  if (e > 0) {
    const gain = Math.max(R.plancherTot, R.bon - (e - tol) * R.penteTot);
    return { note: gain < 0 ? 'assis' : 'tot', gain, ecart: e };
  }
  const gain = Math.max(R.plancherTard, R.bon - (-e - tol) * R.penteTard);
  return { note: 'tard', gain, ecart: e };
}

/* ---------------------------------------------------------- la variante */

/**
 * Les deux pouces, decales ou ensemble. `decalage` est le temps de jeu entre
 * l'appui du premier pouce et celui du second (null : le premier etait tenu
 * d'avant le vol).
 */
export function estDecale(decalage) {
  const D = RAMENE.decale;
  return decalage != null && decalage > D.simultane && decalage <= D.max;
}

/**
 * LA MARQUE LA PLUS PROCHE DE LA PLANCHE, parmi celles que laisse le corps.
 * `marques` : { nom: position en metres, comptee vers l'avant }. Rend le nom et
 * la position de celle que le juge mesure.
 */
export function marqueLaPlusProche(marques) {
  let nom = null, x = Infinity;
  for (const [n, p] of Object.entries(marques)) {
    if (p != null && p < x) { nom = n; x = p; }
  }
  return { nom, x };
}

/**
 * LA RECEPTION, de tout ce que le joueur a fait a la marque que le juge prend.
 *
 *   avance     le temps restant avant le contact au ramene (null : aucun)
 *   ciseau     l'athlete a-t-il pedale en l'air
 *   decalage   l'ecart entre les deux pouces (estDecale)
 *   angle      l'angle d'envol du bond qui finit dans le sable
 *   angleVise  l'angle qui rend le plus pour ce bond
 *   axe        le corps est-il parti dans l'axe (un bon appel en longueur, une
 *              bonne pose de la foulee au triple saut)
 *
 * Rend :
 *   note       la note du ramene (jugerRamene)
 *   variante   'deux' ou 'decale'
 *   chute      null, 'arriere' (sur les fesses) ou 'cote' (une main)
 *   bonus      ce que le decale a gagne, en metres (0 sinon)
 *   marque     la trace mesuree : 'talons', 'fesses' ou 'main'
 *   gain       la position de cette trace devant le centre de masse, en m
 *   talons     de combien les talons (celui de derriere) sont devant elle
 *   avancePied de combien le pied de devant est devant l'autre (decale)
 */
export function receptionRamene({ avance = null, ciseau = false, decalage = null, angle = null,
                                  angleVise = null, axe = true } = {}) {
  const M = RAMENE.marques;
  const j = jugerRamene(avance, ciseau);
  // OU SONT LES TALONS, selon la note : devant le centre de masse du gain de
  // la note, sauf l'athlete assis, dont le gain est deja celui des fesses.
  const assis = j.note === 'assis';
  const talons = assis ? j.gain + M.fesses : j.gain;
  const marques = { talons };
  if (assis) marques.fesses = talons - M.fesses;
  let variante = 'deux', chute = assis ? 'arriere' : null, bonus = 0, avancePied = 0;

  if (avance != null && estDecale(decalage)) {
    const D = RAMENE.decale;
    variante = 'decale';
    const tol = toleranceRamene(ciseau);
    const ecartAngle = angle != null && angleVise != null ? Math.abs(angle - angleVise) : Infinity;
    const juste = (j.note === 'parfait' || j.note === 'bon') && ecartAngle <= D.impulsion && axe;
    if (juste) {
      // LE DECALE REUSSI : le talon de derriere, la trace mesuree, tombe plus
      // loin ; celui de devant le precede de `avancePied`, sans compter.
      const qt = 1 - borne(Math.abs(j.ecart) / tol);
      const qa = 1 - borne(ecartAngle / D.impulsion);
      const q = D.poidsTiming * qt + (1 - D.poidsTiming) * qa;
      bonus = D.bonus[0] + (D.bonus[1] - D.bonus[0]) * q;
      marques.talons = talons + bonus;
      avancePied = D.avancePied;
    } else if (!assis) {
      // LE DECALE RATE : trop tot, le corps bascule en arriere ; sinon — trop
      // tard, l'angle ou l'appel hors de l'axe — il part de cote et une main
      // va chercher le sable derriere les talons.
      chute = j.ecart > tol ? 'arriere' : 'cote';
      if (chute === 'arriere') marques.fesses = talons - M.fesses;
      else marques.main = talons - M.main;
    }
  }

  const m = marqueLaPlusProche(marques);
  return {
    note: j.note, ecart: j.ecart, variante, chute, bonus, avancePied,
    marque: m.nom, gain: m.x, talons: marques.talons - m.x,
  };
}

/**
 * L'empreinte que la reception laisse dans le sable (longueur-rendu.js) :
 * 'avant', 'cote', 'pieds', 'assis', et pour le decale 'decale' ou 'main'.
 */
const EMPREINTE_DE_LA_NOTE = { parfait: 'avant', bon: 'avant', tot: 'cote', assis: 'assis', tard: 'pieds', sans: 'pieds' };
export function empreinteDe(r) {
  if (r.chute === 'arriere') return 'assis';
  if (r.chute === 'cote') return 'main';
  if (r.variante === 'decale') return 'decale';
  return EMPREINTE_DE_LA_NOTE[r.ramene || r.note] || 'avant';
}

/* -------------------------------------------------------- les quatre temps */

/**
 * LE RAMENE NE S'OUVRE QUE DANS UN BOND QUI FINIT DANS LE SABLE : jamais au
 * cloche-pied ni a la foulee bondissante du triple saut, qui finissent sur un
 * pied, sur la piste (`vol.pose`).
 */
export function rameneOuvert(vol) {
  return !!vol && !vol.pose;
}

/**
 * Ou en est le ramene, `t` secondes apres l'envol d'un vol de `duree`, le
 * geste donne a `tRamene` (null : pas de geste). Rend null tant qu'il n'a pas
 * commence, sinon le temps en cours, l'avancement de la montee des genoux
 * (`tuck`) et de l'extension (`extension`), de 0 a 1, et l'ampleur du geste.
 */
export function sousPhaseVol(t, duree, tRamene) {
  const S = RAMENE.sequence, A = RAMENE.declenchement;
  const auto = tRamene == null;
  const t0 = auto ? duree - A.auto : tRamene;
  if (t < t0) return null;
  const dT = auto ? A.auto * S.partAuto : S.tuck;
  const dE = auto ? A.auto * (1 - S.partAuto) : S.extension;
  const tuck = borne((t - t0) / dT);
  const extension = borne((t - t0 - dT) / dE);
  return {
    nom: t - t0 < dT ? 'tuck_prepare' : 'leg_extension',
    tuck, extension, auto, ampleur: auto ? A.ampleurAuto : 1, debut: t0,
  };
}

/** Le temps de la reception, `tau` secondes apres le contact des talons. */
export function sousPhaseReception(tau) {
  return tau < RAMENE.sequence.absorbe ? 'heel_impact_absorb' : 'forward_exit';
}
