// LES LIEUX VIVANTS (docs/carriere-athlete.md, tranche 5, point 2) : la phrase du jour de chaque lieu,
// les athletes qu'on y croise, et ses coins ou l'on va d'un toucher (les actions `coin`, regles.ts).
//
// Rien n'est tire au hasard : la semaine, le jour, l'heure et le lieu choisissent (meme regle que l'envie
// du jour). Deux ouvertures du meme lieu a la meme heure disent la meme chose.

import { type Athlete, jourDe, heureDe, saisonEnSalle } from './regles';
import type { Lieu } from './ville';

type Texte = [string, string];

/** Un nombre stable pour (lieu, semaine, jour, creneau) : remplace le hasard. */
function graine(lieu: string, a: Athlete, creneau = 0) {
  let h = 2166136261;
  for (const c of `${lieu}|${a.semaine}|${jourDe(a)}|${creneau}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
const choisir = <T,>(l: T[], g: number) => l[g % l.length];

/** Le moment : matin (avant 12 h), apres-midi, soir (apres 18 h). */
const moment = (a: Athlete) => { const h = heureDe(a); return h < 12 * 60 ? 'matin' : h < 18 * 60 ? 'aprem' : 'soir'; };

const PHRASES: Partial<Record<Lieu, { matin?: Texte[]; aprem?: Texte[]; soir?: Texte[]; hiver?: Texte[]; tous?: Texte[] }>> = {
  stade: {
    matin: [['Piste mouillée ce matin : les couloirs brillent.', 'Wet track this morning: the lanes are shining.'], ['Le jardinier passe la tondeuse sur la pelouse.', 'The groundskeeper is mowing the infield.']],
    aprem: [['Une classe de sixième fait le tour de la piste en chahutant.', 'A Year 7 class is jogging around the track, giggling.'], ['Le vent tourne : il pousse dans la ligne droite.', 'The wind has turned: it’s a tailwind on the straight.']],
    soir: [['Les projecteurs s’allument, la piste est à vous.', 'The floodlights come on, the track is yours.'], ['Ça sent le gazon coupé et le tartan chaud.', 'It smells of cut grass and warm tartan.']],
    hiver: [['Givre sur le virage : on court dans les couloirs extérieurs.', 'Frost on the bend: everyone runs in the outside lanes.'], ['Il fait nuit à 17 h, les projecteurs tournent déjà.', 'Dark by 5 pm, the floodlights are already on.']],
  },
  club_quartier: {
    tous: [['Le tableau du club affiche les engagés de dimanche.', 'The club noticeboard lists Sunday’s entries.'], ['Quelqu’un a encore oublié ses pointes dans le vestiaire.', 'Someone left their spikes in the locker room again.']],
    soir: [['Le coach note les chronos sur son carnet, sans un mot.', 'The coach writes the times in his notebook, silently.']],
  },
  club_horizon: {
    tous: [['La salle de muscu est pleine : les lanceurs ont pris les barres.', 'The weights room is packed: the throwers took the bars.'], ['Une photo du dernier podium est punaisée près de la porte.', 'A photo of the last podium is pinned by the door.']],
  },
  parc: {
    matin: [['Des joggeurs et un chien qui veut faire la course.', 'Joggers, and a dog that wants to race.']],
    aprem: [['Un match de foot improvisé sur la pelouse.', 'A pick-up football match on the grass.'], ['Les bancs sont pris, il fait doux.', 'The benches are taken, it’s mild out.']],
    soir: [['Les lampadaires s’allument le long de l’allée.', 'The lamps come on along the path.']],
  },
  cote: {
    tous: [['La côte commence sous les arbres de la forêt de Bord.', 'The climb starts beneath the trees in Bord Forest.'], ['Un cycliste te double en danseuse.', 'A cyclist passes you, standing on the pedals.']],
  },
  piscine: {
    tous: [['Le chlore pique les yeux dès l’entrée.', 'The chlorine stings your eyes at the door.'], ['Le bassin de 25 m est presque vide.', 'The 25 m pool is almost empty.']],
  },
  college: {
    matin: [['Ça court déjà dans la cour avant la sonnerie.', 'Kids are already running around the yard before the bell.']],
    aprem: [['Le prof d’EPS sort les haies pour demain.', 'The PE teacher is setting out hurdles for tomorrow.']],
  },
  marche: {
    matin: [['Les fraises sont arrivées, le marchand crie les prix.', 'The strawberries are in, the stallholder shouts the prices.']],
  },
  gare: {
    tous: [['Le panneau annonce un train en retard de dix minutes.', 'The board shows a train ten minutes late.']],
  },
};

/** La phrase du jour du lieu (ou null : le lieu n'a rien a dire). */
export function phraseDuJour(a: Athlete, lieu: Lieu): Texte | null {
  const p = PHRASES[lieu];
  if (!p) return null;
  const m = moment(a);
  const l = (saisonEnSalle(a) && p.hiver) || [...(p[m] || []), ...(p.tous || [])];
  return l.length ? choisir(l, graine(lieu, a)) : null;
}

/* ------------------------------------------------------------ qui est la */

type Groupe = { n: number; quoi: Texte };
const OU: Partial<Record<Lieu, { quoi: Texte[]; max: number }>> = {
  stade: { max: 12, quoi: [['aux blocs', 'on the blocks'], ['aux haies', 'at the hurdles'], ['au sautoir', 'at the long-jump pit'], ['en footing autour', 'jogging around'], ['au lancer de poids', 'putting the shot']] },
  club_quartier: { max: 8, quoi: [['au vestiaire', 'in the locker room'], ['au gainage', 'doing core work'], ['autour du coach', 'around the coach']] },
  club_horizon: { max: 10, quoi: [['en salle de muscu', 'in the weights room'], ['aux étirements', 'stretching'], ['autour du coach', 'around the coach']] },
  parc: { max: 5, quoi: [['en footing', 'jogging'], ['aux étirements sur la pelouse', 'stretching on the grass']] },
  cote: { max: 3, quoi: [['dans la côte', 'on the hill']] },
  piscine: { max: 4, quoi: [['dans les lignes d’eau', 'in the lanes']] },
};

/**
 * Les athletes qu'on croise ici a cette heure : beaucoup apres les cours (16 h 30 – 21 h) et le
 * samedi, presque personne le matin en semaine, personne la nuit.
 */
export function athletesPresents(a: Athlete, lieu: Lieu): Groupe[] {
  const o = OU[lieu];
  if (!o) return [];
  const h = heureDe(a), samedi = jourDe(a) === 5, dimanche = jourDe(a) === 6;
  if (h < 7 * 60 || h > 21 * 60 + 30) return [];
  const affluence = (h >= 16 * 60 + 30 && !dimanche) || (samedi && h >= 9 * 60 && h <= 19 * 60) ? 1 : 0.25;
  const creneau = Math.floor(h / 120);
  const g = graine(lieu, a, creneau);
  const n = Math.round(o.max * affluence * (0.5 + (g % 50) / 100));
  if (n <= 0) return [];
  // repartis sur deux ou trois activites, toujours les memes pour ce creneau
  const k = Math.min(o.quoi.length, n === 1 ? 1 : 2 + (g % 2));
  const groupes: Groupe[] = [];
  let reste = n;
  for (let i = 0; i < k && reste > 0; i++) {
    const part = i === k - 1 ? reste : Math.max(1, Math.round(reste / (k - i) + ((g >> (i + 3)) % 3) - 1));
    groupes.push({ n: Math.min(part, reste), quoi: o.quoi[(g + i * 7) % o.quoi.length] });
    reste -= part;
  }
  // deux fois la meme activite : on les reunit
  const r: Groupe[] = [];
  for (const x of groupes) { const d = r.find(y => y.quoi === x.quoi); if (d) d.n += x.n; else r.push(x); }
  return r.sort((x, y) => y.n - x.n);
}

/* ------------------------------------------------------------ les coins */

/** Les coins de chaque lieu (des id d'ACTIONS marquees `coin`, regles.ts). Le club : pour ses membres. */
export const COINS: Partial<Record<Lieu, string[]>> = {
  stade: ['couloirs', 'sautoir', 'tribune'],
  club_quartier: ['muscu'],
  club_horizon: ['muscu'],
};
