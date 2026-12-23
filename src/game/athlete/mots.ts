// LES MOTS DE LA CARRIERE D'ATHLETE, en [francais, anglais].
//
// Ici et non dans sprinter-i18n.js, pour la raison de la Legende
// (legende/mots.ts) : tout le mode doit sortir du paquet public d'un seul
// drapeau, et une table posee sur un global y resterait.

import { type Jour, type Athlete, type Exercice, exerciceDuJour } from './regles';

export const MOTS: Record<string, [string, string]> = {
  titre:        ['CARRIÈRE D’ATHLÈTE', 'ATHLETE CAREER'],
  sous:         ['De la compétition scolaire aux Mondiaux. Ton club, ton coach, ta vie.', 'From the school meet to the Worlds. Your club, your coach, your life.'],
  creer:        ['CRÉER MON ATHLÈTE', 'CREATE MY ATHLETE'],
  ouvrir:       ['OUVRIR MA CARRIÈRE', 'OPEN MY CAREER'],
  fermer:       ['FERMER', 'CLOSE'],
  semaine:      ['SEMAINE {n}', 'WEEK {n}'],
  argent:       ['{n} BC', '{n} BC'],
  fatigue:      ['Fatigue', 'Fatigue'],
  moral:        ['Moral', 'Morale'],
  vitesse:      ['Vitesse', 'Speed'],
  force:        ['Force', 'Strength'],
  technique:    ['Technique', 'Technique'],
  endurance:    ['Endurance', 'Endurance'],
  // la creation
  famille:      ['TA FAMILLE', 'YOUR FAMILY'],
  aisee:        ['Famille aisée', 'Well-off family'],
  aisee_d:      ['600 BC de départ, pointes et tenue offertes, 30 BC d’argent de poche par semaine, déplacements payés par les parents.', '600 BC to start, spikes and kit provided, 30 BC pocket money a week, parents pay for travel.'],
  modeste:      ['Famille modeste', 'Low-income family'],
  modeste_d:    ['20 BC en poche. Petits boulots pour payer l’équipement et les déplacements. Le club de quartier t’ouvre ses portes.', '20 BC in your pocket. Odd jobs to pay for kit and travel. The neighbourhood club opens its doors.'],
  voie:         ['TA VOIE', 'YOUR PATH'],
  polyvalent:   ['Toucher à tout', 'Try everything'],
  polyvalent_d: ['100, 200, 400 : tu choisis à chaque compétition. Le coach te demandera de te spécialiser plus tard.', '100, 200, 400: pick at every meet. Your coach will ask you to specialise later.'],
  specialiste:  ['Se spécialiser direct', 'Specialise now'],
  specialiste_d:['Une seule épreuve, et +20 % sur les qualités qui la font.', 'One event, and +20% on the qualities that make it.'],
  lancer:       ['COMMENCER L’HISTOIRE', 'START THE STORY'],
  // la semaine
  lundi:        ['LUNDI', 'MONDAY'],
  mercredi:     ['MERCREDI', 'WEDNESDAY'],
  vendredi:     ['VENDREDI', 'FRIDAY'],
  samedi:       ['SAMEDI · BONUS', 'SATURDAY · BONUS'],
  dimanche:     ['DIMANCHE', 'SUNDAY'],
  faite:        ['FAITE', 'DONE'],
  blesse:       ['BLESSÉ', 'INJURED'],
  pris:         ['AU TRAVAIL', 'AT WORK'],
  sentrainer:   ['S’ENTRAÎNER', 'TRAIN'],
  repos:        ['Repos', 'Rest'],
  fin_semaine:  ['FINIR LA SEMAINE', 'END THE WEEK'],
  seul:         ['Sans coach permanent, tu profites du bonus du coach invité.', 'Without a permanent coach, you still get the guest coach bonus.'],
  // la competition
  competition:  ['COMPÉTITION', 'COMPETITION'],
  dans:         ['dans {n} sem.', 'in {n} wk'],
  ce_dimanche:  ['CE DIMANCHE', 'THIS SUNDAY'],
  courir:       ['COURIR', 'RACE'],
  forfait:      ['FORFAIT', 'WITHDRAW'],
  deplacement:  ['Déplacement · {n} B$', 'Travel · {n} B$'],
  paye:         ['Déplacement payé', 'Travel paid'],
  pas_moyens:   ['Pas les moyens du déplacement', 'Can’t afford the trip'],
  objectif:     ['Objectif : {o}', 'Goal: {o}'],
  pic:          ['PIC DE FORME', 'PEAK FORM'],
  assiduite:    ['Assiduité du cycle : {f}/{p}', 'Cycle attendance: {f}/{p}'],
  scolaire:     ['Compétition scolaire', 'School meet'],
  departementaux: ['Championnats départementaux', 'County championships'],
  regionaux:    ['Championnats régionaux', 'Regional championships'],
  france:       ['Championnats de France', 'French championships'],
  europe:       ['Championnats d’Europe', 'European championships'],
  monde:        ['Championnats du Monde', 'World championships'],
  jeux:         ['0.Games', '0.Games'],
  // l'argent
  boulots:      ['PETITS BOULOTS', 'ODD JOBS'],
  boulot_pris:  ['Fait cette semaine', 'Done this week'],
  babysitting:  ['Baby-sitting', 'Babysitting'],
  livraison:    ['Livraison à vélo', 'Bike delivery'],
  marche:       ['Marché du samedi', 'Saturday market'],
  prend_samedi: ['prend la séance du samedi', 'takes the Saturday session'],
  boutique:     ['MATÉRIEL', 'GEAR'],
  acheter:      ['ACHETER', 'BUY'],
  possede:      ['À TOI', 'OWNED'],
  pointes1:     ['Pointes d’entrée de gamme', 'Entry-level spikes'],
  pointes2:     ['Pointes de compétition', 'Racing spikes'],
  pointes3:     ['Pointes carbone', 'Carbon spikes'],
  tenue:        ['Tenue de compétition', 'Racing kit'],
  elastiques:   ['Élastiques de résistance', 'Resistance bands'],
  plots:        ['Plots et échelle de rythme', 'Cones and agility ladder'],
  montre:       ['Montre GPS', 'GPS watch'],
  starting:     ['Starting-blocks perso', 'Personal starting blocks'],
  recup:        ['Kit de récupération', 'Recovery kit'],
  maillot_club: ['Maillot du club', 'Club vest'],
  survet_club:  ['Survêtement du club', 'Club tracksuit'],
  baskets:      ['Chaussures d’entraînement', 'Training shoes'],
  traineau:     ['Traîneau de sprint', 'Sprint sled'],
  haies_basses: ['Mini-haies', 'Mini hurdles'],
  gilet:        ['Gilet lesté', 'Weighted vest'],
  rouleau:      ['Rouleau de massage', 'Foam roller'],
  toutes_plus:  ['toutes les séances +{n} %', 'every session +{n}%'],
  usure:        ['usé à {n} %', '{n}% worn'],
  use:          ['USÉ : plus d’effet', 'WORN OUT: no effect'],
  racheter:     ['Racheter', 'Replace'],
  en_course:    ['en course', 'in races'],
  seance_plus:  ['séance du {j} +15 %', '{j} session +15%'],
  recup_d:      ['fatigue −{n} chaque semaine', 'fatigue −{n} every week'],
  // le club
  club:         ['CLUB', 'CLUB'],
  sans_club:    ['Pas encore de club', 'No club yet'],
  horizon:      ['Club Athlé Horizon', 'Club Athlé Horizon'],
  quartier:     ['Foulées du Quartier', 'Foulées du Quartier'],
  mireille:     ['Coach Mireille', 'Coach Mireille'],
  dede:         ['Coach Dédé', 'Coach Dédé'],
  rel_coach:    ['Coach', 'Coach'],
  rel_club:     ['Club', 'Club'],
  rel_rival:    ['Rival', 'Rival'],
  reputation:   ['Réputation {n}', 'Reputation {n}'],
  abonnes:      ['{n} abonnés', '{n} followers'],
  sponsors:     ['Sponsors : {n}', 'Sponsors: {n}'],
  journal:      ['JOURNAL', 'LOG'],
  palmares:     ['PALMARÈS', 'RECORD'],
  recommencer:  ['Recommencer une carrière', 'Start a new career'],
  sur:          ['Effacer cet athlète ? ', 'Delete this athlete? '],
  oui:          ['OUI', 'YES'],
  non:          ['NON', 'NO'],
  // la seance
  pret:         ['Alterne ← → (ou les deux zones) le plus juste possible.', 'Alternate ← → (or the two zones) as cleanly as you can.'],
  go:           ['GO', 'GO'],
  frequence_d:  ['Fréquence max : le plus d’appuis alternés en 6 s.', 'Max frequency: as many alternating taps as you can in 6 s.'],
  charge_d:     ['Sous charge : tiens une cadence haute pendant 10 s.', 'Under load: hold a high cadence for 10 s.'],
  rythme_d:     ['Rythme : tape sur chaque battement, gauche puis droite.', 'Rhythm: tap on every beat, left then right.'],
  tempo_d:      ['Tempo : reste dans la zone verte pendant 16 s.', 'Tempo: stay in the green zone for 16 s.'],
  appuis:       ['{n} appuis/s', '{n} taps/s'],
  score:        ['Qualité de la séance : {n} %', 'Session quality: {n}%'],
  gains:        ['Gains', 'Gains'],
  blessure_s:   ['Blessé ! Deux semaines d’arrêt.', 'Injured! Two weeks off.'],
  continuer:    ['CONTINUER', 'CONTINUE'],
  gauche:       ['GAUCHE', 'LEFT'],
  droite:       ['DROITE', 'RIGHT'],
  // la fin de course
  qualifie:     ['QUALIFIÉ·E POUR : {c}', 'QUALIFIED FOR: {c}'],
  direct:       ['En même temps que le vrai championnat en direct.', 'At the same time as the real live championship.'],
  pas_qualifie: ['Pas de podium. Prochaine chance dans {n} semaines.', 'No podium. Next chance in {n} weeks.'],
  prime:        ['Prime : {n} BC', 'Prize: {n} BC'],
  rep_plus:     ['Réputation +{n}', 'Reputation +{n}'],
  sommet:       ['CHAMPION·NE DES 0.GAMES', '0.GAMES CHAMPION'],
  mondial:      ['CHAMPION·NE DU MONDE', 'WORLD CHAMPION'],
  place:        ['{o} place', '{o} place'],
  faux:         ['FAUX DÉPART', 'FALSE START'],
  retour_carriere: ['RETOUR À LA CARRIÈRE', 'BACK TO CAREER'],
};

export function lang(): 'fr' | 'en' {
  const N = (globalThis as any).SprinterI18N;
  return N && N.getLang && N.getLang() === 'en' ? 'en' : 'fr';
}

export function mot(k: string, p: Record<string, string | number> = {}): string {
  const m = MOTS[k];
  let s = m ? m[lang() === 'en' ? 1 : 0] : k;
  for (const c of Object.keys(p)) s = s.split(`{${c}}`).join(String(p[c]));
  return s;
}

/** Un texte [fr, en] dans la langue du jeu. */
export const dans = (t: [string, string]) => t[lang() === 'en' ? 1 : 0];

/* ------------------------------------------------ les exercices */

// Le nom, la seance telle que l'entraineur l'ecrit, et ce qu'on fait au
// mini-jeu. Des seances reelles de sprinteur, ecrites pour l'exemple : le jour
// ou des coachs partenaires apporteront les leurs, elles prendront cette place.
export const EXOS: Record<Exercice, { nom: [string, string]; serie: [string, string]; seul: [string, string]; jeu: [string, string]; jeuSeul?: [string, string] }> = {
  departs: {
    nom: ['Départs en blocs', 'Block starts'],
    serie: ['5 départs en blocs', '5 block starts'],
    seul: ['5 départs accroupis', '5 crouch starts'],
    jeu: ['Attends le signal, puis tape une fois. Un faux départ coûte un essai.', 'Wait for the signal, then tap once. A false start costs one attempt.'],
  },
  lancee: {
    nom: ['Vitesse lancée', 'Flying sprints'],
    serie: ['3 s d’élan puis 3 s de sprint', '3 s build-up then 3 s sprint'],
    seul: ['Sprint au parc · 3 s d’élan puis 3 s à fond', 'Park sprint · 3 s build-up then 3 s flat out'],
    jeu: ['Alterne gauche et droite. Accélère dans la zone lancée, seuls les trois dernières secondes comptent.', 'Alternate left and right. Speed up in the flying zone. Only the last three seconds count.'],
  },
  gammes: {
    nom: ['Gammes', 'Drills'],
    serie: ['3 éducatifs de 8 appuis', '3 drills of 8 steps'],
    seul: ['Au parc · 3 éducatifs de 8 appuis', 'Park · 3 drills of 8 steps'],
    jeu: ['Tape du côté indiqué quand la pastille atteint le trait. Le même côté peut revenir deux fois.', 'Tap the matching side when the dot reaches the line. The same side can repeat.'],
  },
  virage: {
    nom: ['Virage', 'Bend running'],
    serie: ['4 × 80 m en virage', '4 × 80 m on the bend'],
    seul: ['10 s en courbe · 6 à 9 appuis/s', '10 s on the bend · 6 to 9 taps/s'],
    jeu: ['Pars au signal puis alterne gauche et droite jusqu’aux 80 m.', 'Start on the signal, then alternate sides for 80 m.'],
    jeuSeul: ['Alterne gauche et droite. Garde le curseur dans le vert pour suivre la courbe.', 'Alternate sides. Keep the marker in green to stay on the bend.'],
  },
  cotes: {
    nom: ['Côtes', 'Hill sprints'],
    serie: ['Forêt de Bord · Les Damps · 4 × 60 m', 'Bord Forest · Les Damps · 4 × 60 m'],
    seul: ['Forêt de Bord · Les Damps · 4 × 60 m', 'Bord Forest · Les Damps · 4 × 60 m'],
    jeu: ['Alterne gauche et droite pour atteindre 60 m en 8 secondes. Vise 8 appuis par seconde.', 'Alternate left and right to cover 60 m in 8 seconds. Aim for 8 taps a second.'],
  },
  muscu: {
    nom: ['Musculation', 'Weights'],
    serie: ['5 squats avec barre', '5 barbell squats'],
    // sans club, pas de salle ni de barre : des pompes dans la chambre (le mini-jeu suit, SeancesAthlete.tsx)
    seul: ['5 pompes dans ta chambre', '5 push-ups in your bedroom'],
    jeu: ['Maintiens pour descendre. Relâche quand le trait blanc entre dans le vert, puis attends la remontée.', 'Hold to squat. Release when the white line reaches green, then wait until you stand up.'],
    jeuSeul: ['Maintiens pour descendre. Relâche dans le vert pour remonter.', 'Hold to lower your chest. Release in green to push back up.'],
  },
  bonds: {
    nom: ['Bondissements', 'Bounding'],
    serie: ['12 foulées bondissantes', '12 bounding strides'],
    seul: ['12 bonds au parc', '12 bounds in the park'],
    jeu: ['Tape du côté indiqué quand le cercle atteint la cible, au contact du pied avec le sol.', 'Tap the indicated side as the ring reaches the target and the foot lands.'],
  },
  gainage: {
    nom: ['Gainage', 'Core'],
    serie: ['Planche sur les avant-bras · 20 s', 'Forearm plank · 20 s'],
    seul: ['Planche dans ta chambre · 20 s', 'Bedroom plank · 20 s'],
    jeu: ['Garde le point dans le vert. Si le point part à gauche, tape à droite, et inversement.', 'Keep the dot in green. Tap right if it drifts left and left if it drifts right.'],
  },
  elan: {
    nom: ['Course d’élan', 'Run-up'],
    serie: ['Saut en longueur · 4 essais au sautoir', 'Long jump · 4 attempts at the pit'],
    seul: ['Saut en longueur · 4 essais au sautoir', 'Long jump · 4 attempts at the pit'],
    jeu: ['Choisis ton lancement et ton nombre d’appuis, cours, puis corrige ta marque.', 'Pick your start and your number of steps, run, then adjust your mark.'],
  },
  fractionne: {
    nom: ['Fractionné', 'Intervals'],
    serie: ['3 efforts de 6 s · 2,5 s de récupération', '3 × 6 s efforts · 2.5 s recovery'],
    seul: ['3 accélérations de 6 s au parc', '3 × 6 s efforts in the park'],
    jeu: ['Alterne gauche et droite pour rester dans le vert. La cadence demandée augmente à chaque série.', 'Alternate sides to stay in green. The target pace increases each round.'],
  },
  tempo: {
    nom: ['Tempo', 'Tempo'],
    serie: ['16 s à allure régulière · 5 à 7 appuis/s', '16 s at a steady pace · 5 to 7 taps/s'],
    seul: ['16 s au parc · 5 à 7 appuis/s', '16 s in the park · 5 to 7 taps/s'],
    jeu: ['Alterne gauche et droite à un rythme régulier. Garde le curseur dans le vert pendant 16 secondes.', 'Alternate left and right steadily. Keep the marker in green for 16 seconds.'],
  },
};

/** La seance du jour, telle qu'on la lit sur le tableau. */
export function seanceDuJour(a: Athlete, j: Jour): string {
  const e = EXOS[exerciceDuJour(a, j)];
  return dans(a.coach ? e.serie : e.seul);
}
