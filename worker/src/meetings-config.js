/* ---------------------------------------------------------------------------
   LE MEETING DE FIN DE MOIS (l'auteur, 25/12/2026)
   ---------------------------------------------------------------------------
   Le dernier vendredi du mois, toutes les courses le meme soir : les seize
   meilleurs du classement des duels de chaque discipline, des series a partir
   de 20 h 00, les finales a partir de 22 h 00, heure de Paris.

   Une discipline est une edition de championnat comme une autre (meme tables,
   meme salle en direct, meme rejeu), d'echelon `meeting`. Ce fichier ne porte
   que ses nombres. Il n'importe rien : `championnats-config.js` le lit.

   Ferme au jeu public : la tache planifiee n'annonce un meeting que sur la
   base du canal de test, et l'essai y est reserve (voir index.js).
--------------------------------------------------------------------------- */

export const ECHELON_MEETING = 'meeting';
export const ZONE_MEETING = 'MEETING';
export const estMeeting = (echelon) => echelon === ECHELON_MEETING;

/** Le premier meeting : aucun avant cette date. */
export const PREMIER_MEETING = '2027-01-29';

/** La base ou la tache planifiee annonce le meeting du mois. La production reste fermee. */
export const MEETING_AUTOMATIQUE = { test: true, prod: false };

/** Combien de temps avant le soir du meeting il s'annonce : celui du mois suivant suit le precedent. */
export const ANNONCE_AVANT_JOURS = 35;

/** Combien de temps apres le soir on montre encore ses resultats, avant de passer au suivant. */
export const RESULTATS_JOURS = 3;

/** La selection : gelee le mardi soir, 23 h 59 a Paris, trois jours avant le vendredi. */
export const CLOTURE_MEETING = { joursAvant: 3, h: 23, m: 59 };

/** Le premier depart de la soiree, a Paris. Toutes les minutes ci-dessous partent de la. */
export const PREMIER_DEPART = { h: 20, m: 0 };

/**
 * LE PROGRAMME : un depart toutes les cinq minutes. L'ordre des finales n'est
 * pas celui des series : le 60 m et le 100 m ferment la soiree, et chaque
 * discipline a au moins quarante minutes entre sa derniere serie et sa finale.
 */
export const EPREUVES_MEETING = ['60hf', '60h', '60', '100h', '110h', '100', '400s', '400', '400h', '200s', '200'];
const ORDRE_FINALES = ['60hf', '60h', '100h', '110h', '400s', '400', '400h', '200s', '200', '60', '100'];
const PAS_MIN = 5;
const FINALES_A_MIN = 120;

/** L'anneau de la salle n'a que six couloirs : trois series, et une finale a six. */
const ANNEAU = new Set(['200s', '400s']);

/**
 * Seize partants, deux series de huit, une finale de huit : les quatre premiers
 * de chaque serie. PAS DE REPECHAGE QUAND LA FINALE EST PLEINE (l'auteur,
 * 25/12) : « pas de repechage si 8 personnes qualifiees et confirmees, sinon
 * oui ». Une place que personne n'a gagnee (forfait, carton rouge), ou qu'un
 * adversaire invente a prise, va au meilleur chrono des joueurs restes dehors :
 * c'est cloturerPhase qui complete, `repechages` ne compte que les places reservees.
 */
const FORMAT_MEETING = {
  partants: 16,
  phases: [
    { cle: 'series', nom: 'Séries', courses: 2, parCourse: 8, directsParCourse: 4, repechages: 0 },
    { cle: 'finale', nom: 'Finale', courses: 1, parCourse: 8, directsParCourse: 0, repechages: 0, podium: 3 },
  ],
};
/** Sur l'anneau : trois series (6, 5, 5), les deux premiers de chacune, finale a six. Meme regle de repechage. */
const FORMAT_MEETING_ANNEAU = {
  partants: 16,
  phases: [
    { cle: 'series', nom: 'Séries', courses: 3, parCourse: 6, directsParCourse: 2, repechages: 0 },
    { cle: 'finale', nom: 'Finale', courses: 1, parCourse: 6, directsParCourse: 0, repechages: 0, podium: 3 },
  ],
};
export function formatMeeting(epreuve) {
  return ANNEAU.has(String(epreuve)) ? FORMAT_MEETING_ANNEAU : FORMAT_MEETING;
}

/** La minute de chaque serie, comptee depuis le premier depart, discipline par discipline. */
const MINUTES_SERIES = (() => {
  const m = {};
  let t = 0;
  for (const ep of EPREUVES_MEETING) {
    m[ep] = Array.from({ length: formatMeeting(ep).phases[0].courses }, () => { const x = t; t += PAS_MIN; return x; });
  }
  return m;
})();

/**
 * Entre la derniere serie et la revelation des finalistes : la tache planifiee
 * passe toutes les cinq minutes, et une course sans joueur se range huit
 * minutes apres son heure (RANGEMENT_MEETING_MIN).
 */
const REVELATION_APRES_MIN = 10;
export const RANGEMENT_MEETING_MIN = 8;
const SACRE_APRES_MIN = 5;

/** Les rendez-vous d'une discipline, en minutes depuis `debut` (le premier depart de la soiree, ou de l'essai). */
export function calendrierMeeting(epreuve, essai = false) {
  const ep = String(epreuve);
  const n = formatMeeting(ep).phases[0].courses;
  // L'essai : la discipline seule, sans la soiree autour.
  const series = essai ? Array.from({ length: n }, (_, i) => i * PAS_MIN) : (MINUTES_SERIES[ep] || [0, PAS_MIN]);
  const derniere = series[series.length - 1];
  const finale = essai ? derniere + 20 : FINALES_A_MIN + Math.max(0, ORDRE_FINALES.indexOf(ep)) * PAS_MIN;
  return {
    jour1: [
      ...series.map((minute, i) => ({ cle: `serie-${i + 1}`, phase: 'series', course: i + 1, minute })),
      { cle: 'reveal-finale', phase: 'series', reveal: true, minute: derniere + REVELATION_APRES_MIN },
      { cle: 'finale', phase: 'finale', course: 1, minute: finale },
      { cle: 'sacre', phase: 'finale', ceremonie: true, minute: finale + SACRE_APRES_MIN },
    ],
    jour2: [],
  };
}

/**
 * LES ADVERSAIRES INVENTES, quand une discipline n'a pas seize classes qui
 * viennent : [le plus rapide, le plus lent], en millisecondes. Pris sur les
 * chronos reels du classement au 25/12/2026, entre la dixieme et la soixantieme
 * place : assez pour courir, pas assez pour gagner une finale a la place d'un joueur.
 */
export const CHRONO_INVENTE = {
  '60': [6640, 6950], '100': [10100, 10600], '200': [20200, 21200], '400': [45400, 47600],
  '200s': [21000, 22000], '400s': [47100, 49400],
  '60hf': [8900, 9900], '60h': [8500, 9400], '100h': [14800, 16300], '110h': [15200, 16700], '400h': [52000, 54600],
};

/* ------------------------------------------------------------- les dates */

/** Un instant donne en heure de Paris, en millisecondes UTC (heure d'hiver comme d'ete). */
export function instantDeParis(annee, mois, jour, h = 0, m = 0) {
  const naif = Date.UTC(annee, mois - 1, jour, h, m);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: 'numeric',
    day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(new Date(naif)).map(x => [x.type, Number(x.value)]));
  return naif - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - naif);
}

/** Le dernier vendredi d'un mois (1 a 12), en AAAA-MM-JJ. */
export function dernierVendredi(annee, mois) {
  const fin = new Date(Date.UTC(annee, mois, 0));
  fin.setUTCDate(fin.getUTCDate() - ((fin.getUTCDay() - 5 + 7) % 7));
  return fin.toISOString().slice(0, 10);
}

/** Le jour du meeting d'un mois : le dernier vendredi, sauf le 31 decembre (le reveillon), avance au jeudi 30. */
export function jourDuMeeting(annee, mois) {
  return dernierVendredi(annee, mois).replace(/-12-31$/, '-12-30');
}

/** La soiree du `le` (AAAA-MM-JJ) : son premier depart, et la fermeture de sa selection. */
export function soireeDu(le) {
  const [a, mo, j] = String(le).split('-').map(Number);
  return {
    le,
    debut: instantDeParis(a, mo, j, PREMIER_DEPART.h, PREMIER_DEPART.m),
    cloture: instantDeParis(a, mo, j - CLOTURE_MEETING.joursAvant, CLOTURE_MEETING.h, CLOTURE_MEETING.m),
  };
}

/** Le prochain meeting dont la selection n'est pas encore fermee. */
export function prochaineSoiree(maintenant) {
  const d = new Date(maintenant);
  for (let i = 0; i < 24; i++) {
    const m = d.getUTCMonth() + i;
    const le = jourDuMeeting(d.getUTCFullYear() + Math.floor(m / 12), (m % 12) + 1);
    if (le < PREMIER_MEETING) continue;
    const s = soireeDu(le);
    if (s.cloture > maintenant) return s;
  }
  return null;
}

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** « Meeting de janvier », « Meeting d'avril », « Meeting d'essai ». */
export function titreMeeting(le) {
  const mo = /^\d{4}-(\d{2})-\d{2}$/.exec(String(le || ''));
  if (!mo) return { fr: 'Meeting d’essai', en: 'Trial meeting' };
  const i = Number(mo[1]) - 1;
  return { fr: `Meeting ${/^[ao]/.test(MOIS[i]) ? 'd’' : 'de '}${MOIS[i]}`, en: `${MOIS_EN[i]} Meeting` };
}
