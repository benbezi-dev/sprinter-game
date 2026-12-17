import { besoinsDe, jourDe, noter, type Athlete } from './regles';

type Texte = [string, string];
type Voisin = { nom: string; age: number; f: boolean; metier: Texte; sujet: Texte; taille: number; largeur: number };
export const VOISINS = {
  salome: {
    nom: 'Salomé',
    age: 23,
    f: true,
    metier: ['Libraire', 'Bookseller'],
    sujet: ['Tu lis quoi en ce moment ?', 'What are you reading these days?'],
    taille: 1.64,
    largeur: 1.13,
  },
  sami: {
    nom: 'Sami',
    age: 25,
    f: false,
    metier: ['Boulanger', 'Baker'],
    sujet: ['La fournée de six heures, c’est ma préférée.', 'My favourite batch comes out at six.'],
    taille: 1.8,
    largeur: 1.18,
  },
  lucie: {
    nom: 'Lucie',
    age: 67,
    f: true,
    metier: ['Institutrice retraitée', 'Retired teacher'],
    sujet: ['Je me souviens de la toute première rentrée ici.', 'I still remember our very first school year here.'],
    taille: 1.56,
    largeur: 1.12,
  },
  luis: {
    nom: 'Luis',
    age: 44,
    f: false,
    metier: ['Conducteur de bus', 'Bus driver'],
    sujet: ['La première ligne passe devant la gare.', 'The first bus stops at the station.'],
    taille: 1.74,
    largeur: 1.23,
  },
  amel: {
    nom: 'Amel',
    age: 31,
    f: true,
    metier: ['Infirmière', 'Nurse'],
    sujet: ['Après ma garde, je marche au bord de l’Eure.', 'I walk along the Eure after my shift.'],
    taille: 1.69,
    largeur: 1.06,
  },
  nino: {
    nom: 'Nino',
    age: 12,
    f: false,
    metier: ['Collégien', 'Middle school student'],
    sujet: ['On a un tournoi au collège vendredi !', 'Our school tournament is on Friday!'],
    taille: 1.46,
    largeur: 0.96,
  },
  noa: {
    nom: 'Noa',
    age: 17,
    f: true,
    metier: ['Lycéenne', 'High school student'],
    sujet: ['Je prépare une expo photo pour le lycée.', 'I’m preparing a photo exhibition for school.'],
    taille: 1.62,
    largeur: 1.06,
  },
  marc: {
    nom: 'Marc',
    age: 71,
    f: false,
    metier: ['Cheminot retraité', 'Retired railway worker'],
    sujet: ['J’ai vu passer des milliers de trains ici.', 'I saw thousands of trains come through here.'],
    taille: 1.73,
    largeur: 1.16,
  },
  may: {
    nom: 'May',
    age: 28,
    f: true,
    metier: ['Ingénieure', 'Engineer'],
    sujet: ['On teste un nouveau prototype demain.', 'We’re testing a new prototype tomorrow.'],
    taille: 1.57,
    largeur: 1.2,
  },
  paul: {
    nom: 'Paul',
    age: 20,
    f: false,
    metier: ['Apprenti cuisinier', 'Apprentice cook'],
    sujet: ['Je me lance dans la pâtisserie.', 'I’m learning to make pastries.'],
    taille: 1.87,
    largeur: 1,
  },
  zoe: {
    nom: 'Zoé',
    age: 19,
    f: true,
    metier: ['Étudiante', 'Student'],
    sujet: ['Tu connais la programmation de l’Arsenal ?', 'Have you seen the Arsenal programme?'],
    taille: 1.72,
    largeur: 1.02,
  },
  bilal: {
    nom: 'Bilal',
    age: 35,
    f: false,
    metier: ['Jardinier', 'Gardener'],
    sujet: ['On replante des arbres près de la rivière.', 'We’re planting trees by the river.'],
    taille: 1.71,
    largeur: 1.16,
  },
  anne: {
    nom: 'Anne',
    age: 48,
    f: true,
    metier: ['Fleuriste', 'Florist'],
    sujet: ['Le marché est magnifique le matin.', 'The market is beautiful in the morning.'],
    taille: 1.6,
    largeur: 1.22,
  },
  theo: {
    nom: 'Théo',
    age: 16,
    f: false,
    metier: ['Lycéen', 'High school student'],
    sujet: ['On se retrouve au skatepark après les cours.', 'We meet at the skatepark after school.'],
    taille: 1.7,
    largeur: 0.98,
  },
} satisfies Record<string, Voisin>;
export type VoisinId = keyof typeof VOISINS;
export const QUARTIER = Object.keys(VOISINS) as VoisinId[];
export const estVoisin = (id: string): id is VoisinId => Object.hasOwn(VOISINS, id);
export type Relation = {
  affinite: number;
  dispute?: boolean;
  discute?: number;
  balade?: number;
  souvenir?: { jour: number; lieu: string; sorties: number };
  ensemble?: number;
  maries?: boolean;
  rencontres: number;
};
export function relation(a: Athlete, id: VoisinId): Relation {
  return a.voisinage?.[id] ?? { affinite: 0, rencontres: 0 };
}
// Une sortie se valide à la fin de son décompte. Le journal garde le lieu même après une séparation.
export function sortieEnsemble(a: Athlete, lieu: string) {
  const id = a.accompagnant;
  if (!id) return;
  const r = a.voisinage?.[id],
    jour = a.semaine * 7 + jourDe(a);
  if (!r || r.dispute || r.souvenir?.jour === jour) return;
  r.souvenir = { jour, lieu, sorties: (r.souvenir?.sorties ?? 0) + 1 };
  r.affinite = Math.min(100, r.affinite + 6);
  const nom = VOISINS[id].nom;
  noter(a, `${lieu} avec ${nom} · affinité +6`, `${lieu} with ${nom} · affinity +6`);
}
export function lienQuartier(a: Athlete, id: VoisinId): Texte {
  const r = relation(a, id);
  if (r.dispute) return ['En dispute', 'Arguing'];
  if (r.maries) return ['Mariés', 'Married'];
  if (r.ensemble !== undefined) return VOISINS[id].f ? ['Petite amie', 'Girlfriend'] : ['Petit ami', 'Boyfriend'];
  if (r.affinite >= 55) return ['Amitié forte', 'Close friends'];
  if (r.affinite >= 25) return ['Amis', 'Friends'];
  return r.rencontres ? ['Connaissance', 'Acquaintance'] : ['Première rencontre', 'First meeting'];
}
export const OPTIONS_SOCIALES = {
  discuter: ['Discuter', 'Chat'],
  balade: ['Se balader ensemble', 'Walk together'],
  fin: ['Fin de la balade', 'End walk'],
  couple: ['Proposer un rendez-vous', 'Ask on a date'],
  mariage: ['Demander en mariage', 'Propose marriage'],
  dispute: ['Se disputer', 'Argue'],
  pardon: ['Présenter ses excuses', 'Apologise'],
  rupture: ['Se séparer', 'Break up'],
} satisfies Record<string, Texte>;
export type InteractionQuartier = keyof typeof OPTIONS_SOCIALES;

export function choixQuartier(a: Athlete, id: VoisinId) {
  const r = relation(a, id),
    choix: InteractionQuartier[] = [];
  if (a.accompagnant === id) choix.push('fin');
  if (r.dispute) choix.push('pardon');
  else {
    choix.push('discuter');
    if (r.rencontres && !a.accompagnant) choix.push('balade');
    if (r.affinite >= 15) choix.push('dispute');
    if ((a.age ?? 14) >= 18 && VOISINS[id].age >= 18) {
      if (!a.couple && r.affinite >= 55 && r.rencontres >= 4) choix.push('couple');
      if (a.couple === id && !r.maries && r.ensemble !== undefined && a.semaine - r.ensemble >= 4 && r.affinite >= 85)
        choix.push('mariage');
    }
  }
  if (a.couple === id) choix.push('rupture');
  return choix;
}

export function voirVoisin(a: Athlete, id: VoisinId, action: InteractionQuartier): Texte {
  if (!choixQuartier(a, id).includes(action)) return ['Pas maintenant.', 'Not now.'];
  const v = VOISINS[id],
    r = relation(a, id),
    jour = a.semaine * 7 + jourDe(a);
  let gain = 0,
    texte: Texte;
  switch (action) {
    case 'discuter':
      if (r.discute === jour) return ['On reprend demain ?', 'Catch up tomorrow?'];
      r.discute = jour;
      r.rencontres++;
      gain = 10;
      texte =
        r.souvenir && r.rencontres % 3 === 0
          ? [
              `Tu te souviens de notre sortie ? ${r.souvenir.lieu}, c’était sympa. On remet ça ?`,
              `Remember our trip to ${r.souvenir.lieu}? We should go again!`,
            ]
          : r.maries
            ? [
                'J’ai gardé ma soirée pour nous. On va se balader au bord de l’Eure ?',
                'I kept tonight free for us. Shall we walk along the Eure?',
              ]
            : a.blessure && r.affinite >= 25
              ? [
                  'Comment va ta blessure ? On peut se faire un ciné si tu veux.',
                  'How is your injury? We could go to the movies.',
                ]
              : r.rencontres % 2
                ? v.sujet
                : [`Alors ${a.nom}, comment ça se passe à l’entraînement ?`, `How is training going, ${a.nom}?`];
      break;
    case 'balade':
      a.accompagnant = id;
      a.pasEnsemble = 0;
      texte = ['On fait un tour ?', 'Let’s walk!'];
      break;
    case 'fin':
      if ((a.pasEnsemble ?? 0) >= 60 && r.balade !== jour) {
        gain = 12;
        r.balade = jour;
        texte = ['Ça fait du bien de marcher ensemble !', 'That was a lovely walk!'];
      } else texte = ['À bientôt !', 'See you!'];
      delete a.accompagnant;
      delete a.pasEnsemble;
      break;
    case 'couple':
      a.couple = id;
      r.ensemble = a.semaine;
      gain = 5;
      texte = ['Oui, j’en ai envie aussi !', 'Yes, I’d like that too!'];
      break;
    case 'mariage':
      r.maries = true;
      gain = 8;
      texte = ['Oui ! On va se marier !', 'Yes! Let’s get married!'];
      break;
    case 'rupture':
      delete a.couple;
      delete r.ensemble;
      delete r.maries;
      gain = -32;
      texte = ['Il nous faut du temps.', 'We need some time.'];
      break;
    case 'dispute':
      r.dispute = true;
      gain = -18;
      texte = ['Je n’ai pas aimé ce que tu as dit.', 'I didn’t like what you said.'];
      break;
    case 'pardon':
      delete r.dispute;
      gain = 7;
      texte = ['Merci de m’avoir écouté.', 'Thanks for hearing me out.'];
      break;
  }
  if ((action === 'rupture' || action === 'dispute') && a.accompagnant === id) {
    delete a.accompagnant;
    delete a.pasEnsemble;
  }
  r.affinite = Math.min(100, Math.max(-100, r.affinite + gain));
  (a.voisinage ??= {})[id] = r;
  const besoins = besoinsDe(a);
  besoins.social = Math.min(100, Math.max(0, besoins.social + gain));
  a.moral = Math.max(0, Math.min(100, a.moral + Math.round(gain / 3)));
  if (['couple', 'mariage', 'rupture', 'dispute', 'pardon'].includes(action))
    noter(a, v.nom + ' · ' + OPTIONS_SOCIALES[action][0], v.nom + ' · ' + OPTIONS_SOCIALES[action][1]);
  return texte;
}
