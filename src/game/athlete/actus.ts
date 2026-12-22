// LES ACTUS DU TELEPHONE (docs/carriere-athlete.md, tranche 5, point 7) : une seule appli, pas cinquante.
// « À venir » : les rendez-vous des semaines qui viennent (le championnat du niveau, les meetings du
// dimanche, la salle, les Jeux). « Le fil » : tes resultats, tes records, ton rang, les rumeurs de
// selection, ce que font les meilleurs de ton departement. Et, pour qui commence, les trois choses a
// faire d'abord (l'ecran d'accueil du telephone).
//
// Tout se LIT dans la carriere : rien n'est tire au hasard, rien n'est garde de plus.

import {
  type Athlete, type Epreuve, COMPETITIONS, EPREUVES, NATIONAL, MONDE, JEUX, SELECTION_JEUX, SALLE_DEBUT, SAISON,
  rendezVousActuel, moyenneDes, exigePourMonter, niveauMaxDe, semaineDeSaison, saisonEnSalle, semaineDesProchainsJeux, libelleEpreuve,
} from './regles';
import { MOTS } from './mots';
import { classement, nomDeLEchelle } from './telephone';

type Texte = [string, string];
const nomCompet = (niveau: number): Texte => MOTS[COMPETITIONS[niveau].cle] as Texte;

/* ------------------------------------------------------------ a venir */

export type RendezVous = { debut?: number; dans: number; quoi: Texte; detail: Texte; ou: 'gare' | 'stade' };

/** Les rendez-vous des six semaines qui viennent, du plus proche au plus lointain. */
export function aVenir(a: Athlete): RendezVous[] {
  const r: RendezVous[] = [];
  const reprise = a.tourAttendu?.semaine === a.semaine;
  const debut = reprise ? undefined : rendezVousActuel(a)?.debut;
  const dansComp = reprise ? 0 : debut ? Math.max(0, Math.ceil((debut - Date.now()) / 604800000)) : Math.max(0, a.prochaine - a.semaine);
  r.push({ debut, dans: dansComp, quoi: nomCompet(a.niveau), detail: ['Le championnat de ton niveau, au départ du stade.', 'Your level’s championship, from the stadium.'], ou: 'stade' });
  // les meetings de club : chaque dimanche sans championnat, des la fin du scolaire
  if (a.niveau >= 1) {
    const libres = [0, 1, 2].filter(d => (d !== 0 || a.meeting !== a.semaine) && (debut && debut > Date.now() || d !== dansComp));
    if (libres.length) r.push({ dans: libres[0], quoi: ['Meeting de club', 'Club meet'], detail: ['Chaque dimanche sans championnat : ne qualifie pour rien, compte pour ton record.', 'Every Sunday without a championship: no qualification, counts for your PB.'], ou: 'stade' });
  }
  // la saison en salle (douze semaines d'hiver)
  const avantSalle = (SALLE_DEBUT - semaineDeSaison(a) + SAISON) % SAISON;
  if (!saisonEnSalle(a) && avantSalle <= 6) r.push({ dans: avantSalle, quoi: ['La saison en salle', 'The indoor season'], detail: ['Le 60 m, et le 200 et le 400 sur l’anneau du stade couvert.', 'The 60 m, and the 200 and 400 on the indoor ring.'], ou: 'stade' });
  // les Jeux : seulement pour qui peut y aller
  if (a.niveau >= MONDE && niveauMaxDe(a.age ?? 14) >= JEUX) {
    const n = semaineDesProchainsJeux(a.semaine) - a.semaine;
    if (n <= 6) r.push({ dans: n, quoi: ['Les 0.Games', 'The 0.Games'], detail: [`Sélection : un podium aux Mondes et ${SELECTION_JEUX} de moyenne.`, `Selection: a Worlds podium and a ${SELECTION_JEUX} average.`], ou: 'stade' });
  }
  return r.sort((x, y) => x.dans - y.dans);
}

/* ------------------------------------------------------------ le fil */

export type Actu = { s: number; genre: 'resultat' | 'record' | 'rang' | 'rumeur' | 'rival'; texte: Texte };

/** Le fil : le plus recent d'abord, douze au plus. */
export function filDActus(a: Athlete): Actu[] {
  const fil: Actu[] = [];
  // tes resultats, et le record quand le chrono est le meilleur de l'epreuve
  for (const p of a.palmares.slice(0, 8)) {
    const ou = p.meeting ? [p.meeting, p.meeting] : nomCompet(p.niveau);
    if (p.chrono === null) { fil.push({ s: p.s, genre: 'resultat', texte: [`${ou[0]} · ${libelleEpreuve(p.epreuve)} : faux départ.`, `${ou[1]} · ${libelleEpreuve(p.epreuve)}: false start.`] }); continue; }
    const rang = p.place === 1 ? ['1er', '1st'] : [`${p.place}e`, `P${p.place}`];
    fil.push({ s: p.s, genre: 'resultat', texte: [`${ou[0]} · ${libelleEpreuve(p.epreuve)} : ${a.nom} ${rang[0]} en ${p.chrono.toFixed(2)}.`, `${ou[1]} · ${libelleEpreuve(p.epreuve)}: ${a.nom} ${rang[1]} in ${p.chrono.toFixed(2)}.`] });
    if (a.records?.[p.epreuve] === Math.round(p.chrono * 100) / 100)
      fil.push({ s: p.s, genre: 'record', texte: [`Record personnel au ${libelleEpreuve(p.epreuve)} : ${p.chrono.toFixed(2)}.`, `Personal best in the ${libelleEpreuve(p.epreuve)}: ${p.chrono.toFixed(2)}.`] });
  }
  // ton rang au departement, la ou tu as un chrono
  const dep = nomDeLEchelle(a, 'dep');
  for (const e of EPREUVES) {
    if (a.records?.[e] == null) continue;
    const c = classement(a, e);
    fil.push({ s: a.semaine, genre: 'rang', texte: [`${dep[0]} · ${e} m : tu es ${c.moi.rang === 1 ? '1er' : `${c.moi.rang}e`} sur ${c.total}.`, `${dep[1]} · ${e} m: you are #${c.moi.rang} of ${c.total}.`] });
  }
  // les rumeurs de selection : quand le niveau du dessus se rapproche
  const m = moyenneDes(a);
  if (a.niveau < MONDE && a.niveau < niveauMaxDe(a.age ?? 14)) {
    const exige = exigePourMonter(a.niveau), suite = nomCompet(a.niveau + 1);
    if (m >= exige) fil.push({ s: a.semaine, genre: 'rumeur', texte: [`On parle de toi pour les ${suite[0]} : un podium et tu y es.`, `People are talking about you for the ${suite[1]}: one podium and you’re in.`] });
    else if (m >= exige * 0.85) fil.push({ s: a.semaine, genre: 'rumeur', texte: [`Les entraîneurs regardent ta progression pour les ${suite[0]}.`, `Coaches are watching your progress for the ${suite[1]}.`] });
  } else if (a.niveau >= MONDE && niveauMaxDe(a.age ?? 14) >= JEUX && m >= SELECTION_JEUX * 0.9) {
    fil.push({ s: a.semaine, genre: 'rumeur', texte: ['Ton nom circule pour la sélection des 0.Games.', 'Your name is going round for the 0.Games selection.'] });
  } else if (a.niveau >= NATIONAL && m >= exigePourMonter(a.niveau) * 0.85) {
    fil.push({ s: a.semaine, genre: 'rumeur', texte: ['Ton nom circule dans les couloirs de la fédération.', 'Your name is doing the rounds at the federation.'] });
  }
  // les meilleurs du departement, dans ton epreuve (des athletes du jeu, jamais de vrais noms)
  const e: Epreuve = a.specialite || '100';
  const lignes = classement(a, e).lignes, tete = lignes.find(l => !l.moi && !l.joueur);
  // en tete soi-meme : c'est le premier des autres qui pousse derriere
  if (tete?.temps) fil.push({ s: a.semaine, genre: 'rival', texte: lignes[0].moi
    ? [`${dep[0]} · ${e} m : derrière toi, ${tete.nom} en ${tete.temps.toFixed(2)}.`, `${dep[1]} · ${e} m: behind you, ${tete.nom} in ${tete.temps.toFixed(2)}.`]
    : [`${dep[0]} · ${e} m : ${tete.nom} mène le bilan en ${tete.temps.toFixed(2)}.`, `${dep[1]} · ${e} m: ${tete.nom} tops the list in ${tete.temps.toFixed(2)}.`] });
  return fil.sort((x, y) => y.s - x.s).slice(0, 12);
}

/* ------------------------------------------------------------ pour commencer */

export type Premiere = { texte: Texte; fait: boolean };

/** Les trois choses a faire d'abord ; null quand elles sont faites (l'aide disparait). */
export function troisChoses(a: Athlete): Premiere[] | null {
  const l: Premiere[] = [
    { texte: ['Fais ta première séance : « Ma semaine » te dit où et quand.', 'Do your first session: “My week” tells you where and when.'], fait: (a.seances ?? 0) > 0 || a.faites.length > 0 },
    { texte: ['Cours ta première compétition, le dimanche, au départ du stade.', 'Run your first meet, on Sunday, from the stadium.'], fait: a.palmares.length > 0 },
    { texte: ['Couche-toi le dimanche soir : la semaine tourne.', 'Go to bed on Sunday night: the week turns.'], fait: a.semaine > 1 },
  ];
  return l.every(x => x.fait) ? null : l;
}
