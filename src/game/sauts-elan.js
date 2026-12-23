/* ---------------------------------------------------------------------------
   JUMPER — LA COURSE D'ELAN, TRAVAILLEE (l'auteur, 23/12/2026)
   ---------------------------------------------------------------------------
   « Dans le mode carriere d'athlete pour le saut en longueur il sera possible
   de travailler sa course d'elan, le nombre d'appuis et le style de lancement
   de la course d'elan. »

   Ce qu'un sauteur regle vraiment, et dans cet ordre :
     le lancement   arrete, marche ou trottine : plus on arrive lance sur sa
                    marque, plus on va vite, et moins le pied retombe pareil ;
     les appuis     le nombre de foulees, de deux en deux pour garder le meme
                    pied d'appel ; trop court, on accelere encore a la planche ;
                    trop long, on ralentit avant d'y arriver ;
     la marque      ou l'on demarre. Le dernier appui tombe n cm trop loin : on
                    recule sa marque de n cm ; trop court : on l'avance.

   Un pied qui ne tombe pas juste oblige a pietiner ou a s'etirer dans les
   dernieres foulees : cela coute de la vitesse. C'est ce que la seance apprend.

   SEULE LA CARRIERE S'EN SERT (G.reglagesSaut, pose par ElanAthlete.tsx) : le
   concours de Jumper, ses records et ses adversaires n'en savent rien.
   Module pur : ni moteur, ni fenetre (tools/elan-test.mjs).
--------------------------------------------------------------------------- */

const PI = Math.PI;
/** La phase de la foulee ou un pied touche (sauts-attitudes.js, POSE_GAUCHE). */
const CONTACT = 0.12;
/** La pointe du pied, devant le bassin (longueur-jeu.js, AVANCE_PIED). */
const PIED = 0.35;

/** Ou l'on veut poser la pointe : un peu avant la ligne, au milieu de la zone parfaite. */
export const CIBLE = 0.08;
/** En dessous, l'elan est cale : personne ne fait mieux deux fois de suite. */
export const CALE = 0.10;
/** La place devant la planche, en metres : la marque et l'approche tiennent dedans. */
export const PISTE = 47;
/** Les reglages de la marque se font au ruban, de cinq en cinq centimetres. */
const PAS_MARQUE = 0.05;
/** L'elan se juge a l'entree des dernieres foulees. */
const JUGE = 8;
/** Entre deux appuis des pouces, l'allure tient ce temps-la (s) : sept par seconde suffisent, au-dessous on ralentit. */
const SOUTIEN = 0.15;

export const APPUIS = [10, 12, 14, 16, 18, 20, 22];

/**
 * LES TROIS LANCEMENTS. `approche` : les metres faits avant la marque ; `v0` la vitesse en y passant ; `avance` :
 * les metres d'acceleration deja faits ; `mise` : ce que le lancement mange, en metres ; `jeu` : combien le pied varie d'un essai a l'autre.
 */
export const LANCEMENTS = {
  arrete:   { approche: 0, v0: 0,   avance: 1.0, mise: 0.46, jeu: 0.6 },
  marche:   { approche: 3, v0: 1.8, avance: 3.2, mise: 0.36, jeu: 1.0 },
  trottine: { approche: 6, v0: 3.8, avance: 6.8, mise: 0.29, jeu: 1.4 },
};

const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const lisse = (u) => { const x = borne(u, 0, 1); return x * x * (3 - 2 * x); };
export const arrondir = (m) => Math.round(m / PAS_MARQUE) * PAS_MARQUE;

/**
 * CE QUE L'ATHLETE A DANS LES JAMBES. `vitesse`, `endurance`, `technique` de 0 a 1 ; `vmax` sa pointe (m/s) ;
 * `foulee` la longueur d'un appui lance (m, le moteur la donne).
 *   tau     les metres qu'il met a se lancer : un rapide accelere plus longtemps
 *   tenue   les metres au bout desquels il ralentit
 *   ecart   de combien son pied varie, en part de la distance
 */
export function profilElan({ vitesse, endurance, technique, vmax, foulee }) {
  return { vmax, foulee, tau: 7.5 + 3 * vitesse, tenue: 22 + 22 * endurance, ecart: (0.9 - 0.55 * technique) / 100 };
}

/** La vitesse qu'il peut tenir a `x` metres de sa marque. */
export function vitesseA(profil, lancement, x) {
  const L = LANCEMENTS[lancement];
  const v = profil.vmax * (1 - Math.exp(-(x + L.avance) / profil.tau));
  return v * (1 - 0.012 * Math.max(0, x - profil.tenue));
}

/** La longueur d'un appui a cette vitesse : la loi du moteur (Runner.strideLength), sur un plafond qui ne bouge pas. */
const appuiA = (profil, v) => profil.foulee * (0.34 + 0.66 * Math.min(1, v / profil.vmax));

/** Ou tombe la pointe du pied au n-ieme appui, en metres de la marque, et a quelle vitesse. */
const connus = new WeakMap();   // (une table par athlete : l'ecran la relit a chaque toucher)
export function auxAppuis(profil, lancement, n) {
  const T = connus.get(profil) || connus.set(profil, {}).get(profil), cle = lancement + n;
  if (T[cle]) return T[cle];
  let x = 0, phase = 0;
  const dx = 0.04;
  while (phase < n * PI - CONTACT && x < 80) {
    phase += dx * PI / appuiA(profil, vitesseA(profil, lancement, x));
    x += dx;
  }
  // (`mise` : les pouces mettent un instant a lancer le corps, le moteur mesure)
  return (T[cle] = { pied: x + PIED - LANCEMENTS[lancement].mise, v: vitesseA(profil, lancement, x) });
}

/** La marque juste, pour cet elan-la. */
export const marqueJuste = (profil, lancement, n) => arrondir(auxAppuis(profil, lancement, n).pied + CIBLE);

/** Les nombres d'appuis qui tiennent sur la piste. */
export const appuisPossibles = (profil, lancement) =>
  APPUIS.filter(n => marqueJuste(profil, lancement, n) + LANCEMENTS[lancement].approche + 1 <= PISTE);

/** Le nombre d'appuis qui l'amene le plus vite a la planche, et le plus court des presque aussi bons. */
export function meilleursAppuis(profil, lancement) {
  const L = appuisPossibles(profil, lancement).map(n => ({ n, v: auxAppuis(profil, lancement, n).v }));
  const vmax = Math.max(...L.map(o => o.v));
  return L.find(o => o.v >= vmax * 0.994);
}

/** La plus grande vitesse a la planche, tous reglages confondus : la note de vitesse s'y compare. */
export const vitesseIdeale = (profil) => Math.max(...Object.keys(LANCEMENTS).map(l => meilleursAppuis(profil, l).v));

/**
 * LA PREMIERE MARQUE EST UNE ESTIMATION, celle que l'entraineur donne a l'oeil : 45 a 95 cm a cote, toujours la meme
 * pour ce reglage-la (`graine`). C'est le premier essai qui dit de combien.
 */
export function marqueEstimee(profil, lancement, n, graine = 0) {
  let h = Math.imul((graine | 0) ^ (n * 2654435761), 0x45d9f3b) ^ (lancement.length * 40503);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = (h ^ (h >>> 13)) >>> 0;
  const a = (h % 1000) / 1000, sens = (h >>> 12) & 1 ? 1 : -1;
  const m = marqueJuste(profil, lancement, n) + sens * (0.45 + 0.5 * a);
  return arrondir(Math.min(m, PISTE - LANCEMENTS[lancement].approche));
}

/* ------------------------------------------------------------ l'essai */

/** Le depart, sur la piste du sautoir : la marque, moins ce qu'on marche ou trottine avant. */
export const departDe = (R, ligne) => ligne - R.marque - LANCEMENTS[R.lancement].approche;

/** Un elan neuf. `hasard` : entre 0 et 1. */
export function nouvelElan(R, ligne, hasard = Math.random) {
  const { profil, lancement } = R;
  // deux des : une cloche, jamais loin
  const de = hasard() + hasard() - 1;
  return {
    R, ligne, marque: ligne - R.marque, phase: null, contacts: [], ecart: de * 2 * profil.ecart * LANCEMENTS[lancement].jeu,
    delta: null, perte: 0, part: 0, partN: 0, v: 0,
  };
}

/** Encore avant la marque ? Les pouces attendent : c'est la que la course commence. */
export const avantLaMarque = (L, d) => d < L.marque - 1e-6;

/**
 * Une image de l'elan, apres celle du moteur. `j` : le coureur (d, v, stride) ; `avant` : ou il etait ; `depuis` : le
 * temps passe depuis le dernier appui des pouces. Rend le nombre d'appuis poses pendant cette image. Le moteur garde ses pouces — qui ne tape pas n'avance pas — ; l'elan leur met un
 * plafond, celui d'un corps qui se lance, et compte les pieds.
 */
export function conduireElan(L, j, avant, dt, depuis = 0) {
  const { profil, lancement } = L.R, K = LANCEMENTS[lancement];
  if (avant < L.marque - 1e-6) {
    // l'approche : quelques pas a allure egale, et le pied tombe sur la marque
    j.v = K.v0;
    j.d = Math.min(L.marque, avant + K.v0 * dt);
    j.stride = (j.d - L.marque) * PI / appuiA(profil, K.v0);
    return 0;
  }
  if (L.phase == null) L.phase = 0;
  const x = j.d - L.marque, reste = L.ligne - (j.d + PIED);
  const haut = vitesseA(profil, lancement, x) * (1 - L.perte * lisse((JUGE - reste) / 6));
  if (depuis <= SOUTIEN) j.v = Math.max(j.v, L.v);
  if (x > 6) { L.part += Math.min(1, j.v / haut); L.partN++; }
  L.v = j.v = Math.min(j.v, haut);
  const appui = appuiA(profil, j.v) * (1 + L.ecart);
  L.phase += (j.d - avant) * PI / appui;
  j.stride = L.phase;
  let n = 0;
  while (L.phase >= (L.contacts.length + 1) * PI - CONTACT) {
    L.contacts.push(j.d + PIED - (L.phase - ((L.contacts.length + 1) * PI - CONTACT)) / PI * appui);
    n++;
  }
  if (L.delta == null && reste <= JUGE) {
    // OU TOMBERAIT LE DERNIER APPUI, si rien ne changeait : ce que l'entraineur regarde
    const N = L.R.appuis;
    const pied = L.contacts.length >= N ? L.contacts[N - 1] : j.d + PIED + (N * PI - CONTACT - L.phase) / PI * appui;
    L.delta = pied - (L.ligne - CIBLE);
    L.perte = borne((Math.abs(L.delta) - CALE) * 0.10, 0, 0.09);
  }
  return n;
}

/* ------------------------------------------------------------ le conseil */

/** Combien d'essais passes pesent dans la marque : assez pour oublier le hasard d'un pied, pas les progres d'un mois. */
const MEMOIRE = 3;

/**
 * LA BONNE MARQUE, ESSAI APRES ESSAI. Le pied ne tombe jamais deux fois au meme endroit : corrigee sur un seul essai, la
 * marque courait apres le hasard — recule, avance, recule. Chaque essai dit ou elle aurait du etre ; on garde la moyenne.
 * `avant` : { m, n }, ce qu'on savait deja pour ce lancement et ce nombre d'appuis, ou null.
 */
export function affinerLaMarque(R, delta, avant = null) {
  const n = Math.min(MEMOIRE, avant ? avant.n : 0), ici = R.marque + delta;
  return { m: n ? (avant.m * n + ici) / (n + 1) : ici, n: n + 1 };
}

/**
 * CE QUE L'ESSAI A MONTRE. `saut` : { ecart, mordu, vElan, metres, raison } ; ecart : de la pointe a la ligne, en m.
 *   calage    'cale' | 'loin' (reculer la marque) | 'court' (l'avancer) ; `cm` : de combien ; `marque` : la nouvelle
 *   conseil   une seule autre chose a changer, la plus utile, ou null :
 *             'rythme' il n'a pas tape assez ; 'planche' la marque est bonne, pas le pouce ;
 *             'plus' / 'moins' d'appuis (`appuis` : combien)
 *   mesure    ce qu'on sait maintenant de la bonne marque (affinerLaMarque) ; `avant` : ce qu'on en savait
 *   note      de 0 a 1 : 40 % le calage, 30 % la vitesse, 30 % la planche
 */
export function bilanElan(L, saut, avant = null) {
  const { R } = L, delta = L.delta == null ? 0 : L.delta, loin = Math.abs(delta);
  const calage = loin <= CALE ? 'cale' : delta > 0 ? 'loin' : 'court';
  const mesure = affinerLaMarque(R, delta, avant);
  const corrigee = arrondir(borne(mesure.m, 8, PISTE - LANCEMENTS[R.lancement].approche));
  // (marque deplacee a la main : jamais un conseil a l'envers de l'ecart qu'on vient de montrer)
  const marque = calage === 'cale' || (corrigee - R.marque) * delta < 0 ? R.marque : corrigee;
  const rythme = L.partN ? L.part / L.partN : 1;
  const mieux = meilleursAppuis(R.profil, R.lancement), ici = auxAppuis(R.profil, R.lancement, R.appuis).v;
  const appel = !!saut && saut.ecart != null && saut.raison !== 'traverse';
  let conseil = null, appuis = R.appuis;
  if (rythme < 0.972) conseil = 'rythme';
  else if (!appel || saut.mordu || saut.ecart > 0.45) conseil = calage === 'cale' ? 'planche' : null;
  else if (ici < mieux.v * 0.985) { conseil = mieux.n > R.appuis ? 'plus' : 'moins'; appuis = R.appuis + (mieux.n > R.appuis ? 2 : -2); }
  const notes = {
    calage: borne(1 - (loin - 0.08) / 0.8, 0, 1),
    vitesse: appel ? borne((saut.vElan / vitesseIdeale(R.profil) - 0.80) / 0.17, 0, 1) : 0,
    planche: !appel || saut.mordu ? 0 : borne(1 - (saut.ecart - 0.20) / 0.6, 0, 1),
  };
  return {
    delta, cm: Math.round(loin * 100), calage, marque, mesure, rythme, conseil, appuis, notes,
    note: 0.4 * notes.calage + 0.3 * notes.vitesse + 0.3 * notes.planche,
  };
}

/** La note de la seance : les trois meilleurs essais ; le premier sert a trouver sa marque. */
export function noteSeance(notes, essais) {
  const L = [...notes, ...Array(Math.max(0, essais - notes.length)).fill(0)].sort((a, b) => b - a).slice(0, essais - 1);
  return L.reduce((a, b) => a + b, 0) / L.length;
}
