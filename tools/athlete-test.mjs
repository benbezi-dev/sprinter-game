// LA CARRIERE D'ATHLETE — les regles et le recit, sans navigateur.
//
// Ce qui compte et qui pourrait casser sans qu'on le voie :
//   1. une seance rend selon sa qualite, et moins quand la qualite est haute ;
//   2. la vitesse suit les stats : 12"50 a zero, le jeu principal a 100 % (la
//      frequence des appuis garde la main) ;
//   3. la famille modeste paie ses deplacements, l'aisee non ;
//   4. le podium ET les stats qualifient, le reste retente le meme niveau ;
//   5. l'histoire ne boucle pas (refuser les coachs ne les rappelle qu'apres
//      la course suivante).
//
//   node tools/athlete-test.mjs

import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

const dir = mkdtempSync(join(tmpdir(), 'athlete-'));
const entree = join(dir, 'entree.ts');
writeFileSync(entree, `export * from '${join(process.cwd(), 'src/game/athlete/regles.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/activites.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/quartier.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/recit.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/gens.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/telephone.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/sante.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/guide.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/garde-robe.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/vie.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/lieux.ts')}';
export * from '${join(process.cwd(), 'src/game/athlete/actus.ts')}';`);
const sortie = join(dir, 'athlete.mjs');
await build({ entryPoints: [entree], bundle: true, format: 'esm', platform: 'node', outfile: sortie, logLevel: 'silent' });
const R = await import(sortie);

const toujours = v => () => v;

titre('les seances');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  a.evenement = null;
  const bon = R.gainDeSeance(a, 'lundi', 1).vitesse;
  const rate = R.gainDeSeance(a, 'lundi', 0).vitesse;
  ok('une bonne seance rend plus qu\'une ratee', bon > rate, `${bon} / ${rate}`);
  ok('une seance ratee rend quand meme', rate > 0);
  const haut = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); haut.stats.vitesse = 90;
  ok('plus la qualite est haute, moins on y gagne', R.gainDeSeance(haut, 'lundi', 1).vitesse < bon);
  const r = R.faireLaSeance(a, 'lundi', 1, toujours(0.99));
  ok('la seance s\'applique', r && a.stats.vitesse > 0 && a.faites.includes('lundi'));
  ok('pas deux fois la meme seance', R.faireLaSeance(a, 'lundi', 1, toujours(0.99)) === null);
  a.fatigue = 96;
  const b = R.faireLaSeance(a, 'mercredi', 1, toujours(0));
  ok('s\'entrainer epuise : le surmenage', b && b.blessure && b.type === 'surmenage' && a.blessure >= 1 && a.blessureType === 'surmenage');
  ok('blesse : plus de seance', R.seancePossible(a, 'vendredi') === 'blesse');
  R.finirLaSemaine(a); R.finirLaSemaine(a);
  ok('deux semaines plus tard, gueri', a.blessure === 0 && a.blessureType === null);
  const s = R.nouvelAthlete('T', 'aisee', 'specialiste', '100');
  const p = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); p.evenement = null; p.stats.vitesse = R.COMPETITIONS[0].plafond - 0.5;
  R.faireLaSeance(p, 'lundi', 1, toujours(0.99));
  ok('pas au-dela du plafond du niveau', p.stats.vitesse === R.COMPETITIONS[0].plafond);
  p.niveau = 1; p.faites = []; p.nee -= 86400000 * 30; p.secondesActives=3600*10;
  R.faireLaSeance(p, 'lundi', 1, toujours(0.99));
  ok('le niveau du dessus rouvre la progression', p.stats.vitesse > R.COMPETITIONS[0].plafond);
  ok('le specialiste gagne plus sur sa qualite cle',
     R.gainDeSeance(s, 'lundi', 1).vitesse > R.gainDeSeance({ ...s, voie:'polyvalent', specialite:null }, 'lundi', 1).vitesse);
}

titre('la course');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  for (const k of R.STATS) a.stats[k] = 0;
  a.materiel = [];
  const bas = R.reglages(a, 0);
  for (const k of R.STATS) a.stats[k] = 100;
  a.materiel = ['pointes3', 'tenue', 'starting'];
  const haut = R.reglages(a, 0);
  ok('vitesse de A_ZERO a 1 (le jeu principal)', bas.vitesse === R.A_ZERO.vitesse && haut.vitesse === 1, `${bas.vitesse} → ${haut.vitesse}`);
  ok('la poussee monte avec la force', haut.boost > bas.boost);
  ok('l\'endurance freine moins', haut.drag < bas.drag);
  ok('la technique fait moins tomber', haut.chute < bas.chute);
  a.fatigue = 100;
  ok('la fatigue coute de la vitesse', R.reglages(a, 0).vitesse < haut.vitesse);
}

titre('l\'argent');
{
  const riche = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  const pauvre = R.nouvelAthlete('T', 'modeste', 'polyvalent', null);
  ok('l\'aisee ne paie pas ses deplacements', R.coutDuDeplacement(riche, 3) === 0);
  ok('la modeste paie le sien', R.coutDuDeplacement(pauvre, 3) === 8);
  pauvre.club = 'quartier';
  ok('le club : categorie 3, 35 % de sa poche (video du 15/11)', R.coutDuDeplacement(pauvre, 3) === 3);
  ok('un boulot rapporte', R.prendreUnBoulot(pauvre, 'marche') && pauvre.argent === 80);
  ok('pas deux fois le meme', !R.prendreUnBoulot(pauvre, 'marche'));
  ok('deux boulots se cumulent', R.prendreUnBoulot(pauvre, 'livraison') && pauvre.argent === 125);
  ok('pas un troisieme', !R.prendreUnBoulot(pauvre, 'babysitting'));
  // un adulte : les deux boulots les moins payes couvrent le loyer et laissent de quoi se deplacer
  const paies = R.BOULOTS.map(b => b.adulte).sort((x, y) => x - y);
  ok('deux boulots paient le loyer d\'un adulte', paies[0] + paies[1] - R.LOYER >= 40);
  ok('le marche prend le samedi', R.seancePossible(pauvre, 'samedi') === 'boulot');
  ok('pas les pointes carbone sans les autres', R.achatPossible(riche, 'pointes3') === 'avant');
  ok('les pointes montent en gamme', R.acheter(riche, 'pointes2') && !riche.materiel.includes('pointes1'));
  ok('l\'argent de poche tombe', (() => { const m = riche.argent; R.finirLaSemaine(riche); return riche.argent === m + 30; })());
}

titre('les competitions');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  a.semaine = 4;
  ok('semaine 4 : jour de competition', R.jourDeCompetition(a));
  // le podium sans les stats : « qualifie, pas encore pret » (l'auteur, 26/10 : les stats liberent les niveaux)
  const r0 = R.conclureLaCompetition(a, '100', 1, 12.1);
  ok('podium sans les stats : on reste', !r0.qualifie && r0.pasPret && a.niveau === 0);
  a.semaine = 4;
  for (const k of R.STATS) a.stats[k] = R.exigePourMonter(0);
  ok('les stats au seuil du niveau', R.pretPourLaSuite(a));
  const r = R.conclureLaCompetition(a, '100', 2, 12.3);
  ok('le podium et les stats qualifient', r.qualifie && a.niveau === 1);
  for (const k of R.STATS) a.stats[k] = 99;
  ok('aux departementaux, la suivante dans 2 semaines', a.prochaine === 6);
  const dep = R.COMPETITIONS[1].chronos['100'], reg = [11.2, 12.5];
  ok('les departementaux entre scolaire et regionaux', dep[0] > reg[0] && dep[1] < 15 && dep[1] > reg[1]);
  const r2 = R.conclureLaCompetition(a, '100', 5, 12.9);
  ok('hors podium : meme niveau', !r2.qualifie && a.niveau === 1);
  const f = R.conclureLaCompetition(a, '100', 1, null);
  ok('un faux depart ne qualifie pas', !f.qualifie && a.niveau === 1);
  a.niveau = 3; R.conclureLaCompetition(a, '100', 1, 10.2);
  ok('au national, 6 semaines de preparation (4 avant le 15/11)', a.prochaine === a.semaine + 6);
  a.niveau = 5;
  ok('premier aux mondiaux : champion du monde (le sommet, ce sont les Grands Jeux)', R.conclureLaCompetition(a, '100', 1, 9.9).mondial);
}

titre('l\'histoire');
{
  const a = R.nouvelAthlete('T', 'modeste', 'polyvalent', null);
  ok('elle commence par le prof d\'EPS', a.evenement === 'intro');
  R.repondre(a, 0);
  ok('puis plus rien avant la premiere course', a.evenement === null);
  a.semaine = 4; R.conclureLaCompetition(a, '100', 6, 13.4);
  ok('apres la course, les coachs', R.tournant(a) === 'approche');
  a.evenement = 'approche';
  ok('Horizon trop cher pour la modeste', !R.repondre(a, 0));
  R.repondre(a, 2);
  ok('refuser ne rappelle pas les coachs tout de suite', a.evenement === null && R.tournant(a) === null);
  a.semaine = 8; R.conclureLaCompetition(a, '100', 6, 13.2);
  ok('ils reviennent apres la course suivante', R.tournant(a) === 'approche');
  a.evenement = 'approche';
  const avant = a.argent;
  R.repondre(a, 1);
  ok('le club de quartier, licence offerte', a.club === 'quartier' && a.argent === avant);
  ok('le programme suit', a.evenement === 'programme');
  R.repondre(a, 2);
  ok('objectif : les mondiaux', a.objectif === 'monde');
  let n = 0;
  for (let i = 0; i < 200; i++) if (R.tirerLaSemaine(a, Math.random)) n++;
  ok('la vie du club arrive une semaine sur deux environ', n > 70 && n < 150, `${n}/200`);
  ok('chaque evenement a au moins un choix', R.EVENEMENTS.every(x => x.choix.length > 0));
}

titre('les exercices, le kine, le parc');
{
  const a = R.nouvelAthlete('T', 'modeste', 'polyvalent', null);
  ok('seul : les cotes se font a la cote', R.exerciceDuJour(a, 'mercredi') === 'cotes' && R.lieuDeLExercice(a, 'cotes') === 'cote');
  ok('seul : le reste au parc', R.lieuDeLExercice(a, R.exerciceDuJour(a, 'lundi')) === 'parc');
  a.club = 'quartier'; a.coach = 'dede';
  const vus = new Set(); for (let s = 0; s < 6; s++) { a.semaine = s; for (const j of R.JOURS) vus.add(R.exerciceDuJour(a, j)); }
  ok('avec un coach, au moins huit exercices differents', vus.size >= 8, [...vus].join(','));
  ok('la muscu a la salle du club', R.lieuDeLExercice(a, 'muscu') === 'club_quartier');
  ok('les departs au stade', R.lieuDeLExercice(a, 'departs') === 'stade');
  a.argent = 100; a.fatigue = 60; a.blessure = 2;
  ok('le kine : 35 % de sa poche en categorie 3', R.chezLeKine(a) === null && a.argent === 100 - Math.round(R.KINE * 0.35));
  ok('il soulage et fait guerir plus vite', a.fatigue === 35 && a.blessure === 1);
  ok('une fois par semaine', R.chezLeKine(a) === 'fait');
  a.blessure = 0;
  ok('le footing au parc repose', R.footingAuParc(a) && a.fatigue === 23 && !R.footingAuParc(a));
  R.finirLaSemaine(a);
  ok('la semaine suivante, on peut y retourner', !a.kine && !a.footing);
}

titre('la journee, comme les Sims');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  ok('on se reveille un lundi a 7 h', a.jour === 0 && a.heure === 420);
  const f0 = a.besoins.faim;
  R.avancer(a, 60);
  ok('une heure passe : la faim baisse', a.besoins.faim < f0 && a.heure === 480);
  ok('a 8 h, on peut aller en cours', R.actionPossible(a, 'cours') === null);
  const ev = R.avancer(a, 61);
  ok('9 h passe sans cours : absence notee', ev.includes('absence') && a.ecole < 60);
  const b = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); b.heure = 8 * 60;
  R.faireUneAction(b, 'cours');
  ok('les cours menent a 16 h 30', b.heure === 990 && b.cours && b.ecole > 60);
  ok('pas deux fois les cours', R.actionPossible(b, 'cours') === 'fait');
  ok('lundi 16 h 30 : la seance du lundi est ouverte', R.seancePossible(b, 'lundi') === null);
  ok('mercredi aussi, le lundi', R.seancePossible(b, 'mercredi') === null);
  b.heure = 22 * 60; b.besoins.energie = 20;
  R.faireUneAction(b, 'dormir');
  ok('dormir : mardi 7 h, l\'energie remontee', b.jour === 1 && b.heure === 420 && b.besoins.energie > 90);
  const c = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); c.evenement = null;
  c.jour = 6; c.heure = 22 * 60; c.semaine = c.prochaine;
  const s0 = c.semaine;
  R.faireUneAction(c, 'dormir');
  ok('dormir le dimanche soir tourne la semaine', c.semaine === s0 + 1 && c.jour === 0);
  ok('une competition manquee devient un forfait', c.journal.some(l => /Forfait/.test(l.fr)));
  const d = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  const plein = R.gainDeSeance(d, 'lundi', 1).vitesse;
  d.besoins.energie = 5; d.besoins.faim = 5;
  ok('a jeun et sans sommeil, la seance rend moins', R.gainDeSeance(d, 'lundi', 1).vitesse < plein);
  ok('la pizza coute', (() => { const e = R.nouvelAthlete('T', 'modeste', 'polyvalent', null); e.argent = 5; return R.actionPossible(e, 'pizza') === 'argent'; })());
}

titre('les gens');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  a.heure = 9 * 60;
  ok('lundi 9 h : le prof et Ines au college', R.ouEst(a, 'prof') === 'college' && R.ouEst(a, 'amie') === 'college');
  ok('sans club : pas de coach', R.ouEst(a, 'coach') === null);
  a.heure = 17 * 60 + 30;
  ok('lundi 17 h 30 : Ines au parc, Yanis au stade', R.ouEst(a, 'amie') === 'parc' && R.ouEst(a, 'rival') === 'stade');
  a.heure = 20 * 60;
  ok('le soir, les parents a la maison', R.ouEst(a, 'maman') === 'maison' && R.ouEst(a, 'papa') === 'maison');
  a.club = 'horizon'; a.coach = 'mireille'; a.heure = 18 * 60;
  ok('au club Horizon, le coach a la salle du club', R.ouEst(a, 'coach') === 'club_horizon');
  const v0 = R.lienDe(a, 'amie');
  const r = R.interagir(a, 'amie', 'discuter', () => 0.5);
  ok('discuter avec Ines : une replique, la relation monte', r.replique && R.lienDe(a, 'amie') > v0);
  ok('le temps passe', a.heure === 18 * 60 + 15);
  a.argent = 10;
  ok('la pizza demande 24 euros', !!R.interagir(a, 'amie', 'pizza').refus);
  ok('pas de chambrage avec sa mere', !!R.interagir(a, 'maman', 'chambrer').refus);
  R.interagir(a, 'coach', 'conseil', () => 0);
  const b = R.bonusDeSeance(a);
  ok('le conseil du coach : un bonus pour la seance suivante, une fois', b > 0.05 && R.bonusDeSeance(a) < b);
  const plein = R.gainDeSeance(a, 'lundi', 1), bonifie = R.gainDeSeance(a, 'lundi', 1, 0.1);
  ok('le bonus fait gagner plus', bonifie.vitesse > plein.vitesse);
  a.argent = 0; const avant = R.lienDe(a, 'papa');
  R.interagir(a, 'papa', 'argent', () => 0);
  ok('famille aisee : papa donne 25 euros, une fois par semaine', a.argent === 25 && !!R.interagir(a, 'papa', 'argent').refus);
  const loin = R.lienDe(a, 'prof');
  a.vus_semaine = [];
  R.laSemainePasse(a);
  ok('une semaine sans se voir : la relation retombe', R.lienDe(a, 'prof') === loin - 2 && !a.argentParents);
  ok('chaque personne a de quoi faire', R.PERSONNES.every(p => R.interactionsAvec(p).length >= 2));
  ok('l\'etiquette suit la relation', R.etiquette(90)[0] === 'Inséparables' && R.etiquette(-60)[0] === 'En froid');
}

titre('l\'age et les etapes de vie');
{
  const jeune = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 13);
  ok('13 ans : college, scolaire, l\'histoire du prof', R.etape(jeune) === 'college' && jeune.niveau === 0 && jeune.evenement === 'intro');
  const lyc = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 16); lyc.heure = 8 * 60;
  ok('16 ans : le lycee, pas le college', R.etape(lyc) === 'lycee' && R.actionPossible(lyc, 'cours') === 'etape' && R.actionPossible(lyc, 'cours_lycee') === null);
  const ad = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 26); ad.heure = 8 * 60;
  ok('26 ans : vie active, pas de lycee, departementaux d\'entree', R.etape(ad) === 'adulte' && R.actionPossible(ad, 'cours_lycee') === 'etape' && ad.niveau === 1 && ad.evenement === null);
  const m0 = ad.argent;
  R.faireUneAction(ad, 'travail');
  ok('une journee de travail : 17 h, salaire verse', ad.heure === 17 * 60 && ad.argent === m0 + R.SALAIRE);
  const m1 = ad.argent; R.finirLaSemaine(ad);
  ok('le loyer tombe en fin de semaine', ad.argent === m1 - R.LOYER);
  ok('le releve de compte garde la trace', ad.compte[0].fr === 'Loyer' && ad.compte[1].fr === 'Salaire');
  ok('categories d\'age', R.categorie(13)[0] === 'Benjamin' && R.categorie(15)[0] === 'Minime' && R.categorie(26)[0] === 'Senior' && R.categorie(36)[0] === 'Master');
  ok('adulte : Ines au travail, le patron aussi', (() => { ad.jour = 1; ad.heure = 10 * 60; return R.ouEst(ad, 'amie') === 'travail' && R.ouEst(ad, 'prof') === 'travail' && R.roleDe(ad, 'prof')[0] === 'Ton patron'; })());
  ok('adulte : les parents chez eux', (() => { ad.heure = 20 * 60; return R.ouEst(ad, 'maman') === 'parents'; })());
  const r = R.conclureLaCompetition(R.nouvelAthlete('T', 'aisee', 'polyvalent', null), '100', 1, 12.34);
  ok('un premier chrono est un record personnel', r.record);
}

titre('le telephone');
{
  const a = R.nouvelAthlete('T', 'modeste', 'polyvalent', null);
  a.club = 'quartier'; a.coach = 'dede'; a.jour = 6; a.heure = 22 * 60; a.evenement = null;
  R.faireUneAction(a, 'dormir'); R.messagesDuReveil(a, () => 0.99);
  ok('lundi matin avec un club : le coach rappelle la seance', a.messages.some(m => m.de === 'coach' && /Ce soir 18 h/.test(m.fr)));
  ok('les messages arrivent non lus', R.nonLus(a) > 0);
  R.toutLire(a);
  ok('et se lisent', R.nonLus(a) === 0);
  const c = R.classement(a, '100');
  ok('un classement de quarante, sans record : dernier', c.total === 40 && c.moi.temps === null && c.moi.rang === 40);
  a.records = { '100': 9.0 };
  ok('avec un record imbattable : premier', R.classement(a, '100').moi.rang === 1);
  ok('le classement est toujours le meme', R.classement(a, '200').lignes[3].nom === R.classement(a, '200').lignes[3].nom);
  a.heure = 23 * 60;
  ok('bus disponible la nuit', !R.trajet(a, 'bus', 1000).refus);
  ok('pas de velo sans velo', !!R.trajet(a, 'velo', 1000).refus);
  a.heure = 10 * 60; a.velo = true;
  ok('le velo va trois fois plus vite qu\'a pied', R.trajet(a, 'velo', 1500).minutes * 3 <= R.trajet(a, 'pied', 1500).minutes + 6);
  const m0 = a.argent, b0 = R.soldeCarriere(a); R.voyager(a, 'bus', 1500);
  ok('ticket en B$ et temps simulé', a.argent === m0 && R.soldeCarriere(a) === b0 - R.TICKET && a.heure > 10 * 60);
  const sem = R.agenda(a);
  ok('l\'agenda : sept jours, cours en semaine, seance le lundi', sem.length === 7 && sem[0].some(r => r.quoi[0] === 'Cours') && sem[0].length === 2);
  const ad = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 25);
  ok('adulte : le travail a l\'agenda', R.agenda(ad)[1].some(r => r.quoi[0] === 'Travail'));
  for (const j of R.JOURS) {
    const jour = R.JOUR_DE[j], seance = sem[jour].find(x => x.seance === j);
    const [debut, fin] = seance.quand;
    const possible = heure => R.seancePossible({ ...a, jour, heure }, j) === null;
    ok(j + ' : le créneau est indicatif', possible(debut-1) && possible(debut) && possible(fin) && possible(fin+1));
    ok(j + ' : le même lieu sur la carte et dans le guide', seance.ou === R.seanceDuJourDe({ ...a, jour }).lieu);
  }
  ok('compétition en direct le mardi, sans doublon le dimanche', R.agenda(a,1)[1].some(r=>r.competition && r.ou==='stade') && !R.agenda(a,1)[6].length);
  ad.niveau=4; ad.sponsors=['magasin','equipementier'];
  ok('les devoirs ne sont plus proposés aux adultes',R.actionPossible(ad,'devoirs')==='etape');
  ok('quand le sport est le métier, aucun trajet au bureau imposé', !R.agenda(ad).flat().some(r=>r.ou==='travail') && R.conseil(ad,false).lieu!=='travail');
  const r = R.conclureLaCompetition(a, '100', 2, 11.5);
  R.messagesDeCourse(a, r);
  ok('apres un podium : papa et le coach ecrivent', a.messages.some(m => m.de === 'papa') && a.messages.some(m => m.de === 'coach' && /11\.50/.test(m.fr)));
}

titre('le corps : des consequences, pas du hasard');
{
  // la meme semaine jouee deux fois donne exactement le meme corps
  const jouer = () => {
    const a = R.nouvelAthlete('T', 'aisee', 'specialiste', '100'); a.club = 'quartier'; a.coach = 'dede'; a.evenement = null;
    const vu = [];
    for (let k = 0; k < 6; k++) { a.faites = []; a.fatigue = 75; const r = R.faireLaSeance(a, 'lundi', 1, Math.random); vu.push(r && (r.blessure ? 'B' : r.gene ? 'G' : '.')); }
    return { vu: vu.join(''), usure: JSON.stringify(a.usure), blessure: a.blessure };
  };
  const x = jouer(), y = jouer();
  ok('sans hasard : deux fois la meme histoire', x.vu === y.vu && x.usure === y.usure && x.blessure === y.blessure, `${x.vu} / ${y.vu}`);
  ok('des departs fatigues a repetition : une gene, puis la blessure', /G.*B/.test(x.vu), x.vu);
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); a.age = 20;
  const sans = R.usurePrevue(a, 'course').ischio; a.echauffe = true;
  const avec = R.usurePrevue(a, 'course').ischio;
  ok('courir sans echauffement use bien plus les ischios', sans >= avec + 10, `${sans} / ${avec}`);
  const f = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); f.age = 20;
  const frais = R.usurePrevue(f, 'cotes').achille; f.fatigue = 90; f.besoins.energie = 20;
  ok('fatigue et vide : la meme seance use plus', R.usurePrevue(f, 'cotes').achille > frais * 1.8);
  const n = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); n.usure = { ischio: 70, periostite: 0, achille: 0, cheville: 0 }; R.majGene(n);
  ok('a 70 sur les ischios : la gene', n.gene === 'ischio');
  n.heure = 22 * 60; R.faireUneAction(n, 'dormir');
  ok('une bonne nuit fait redescendre', n.usure.ischio < 70);
  n.argent = 100; R.chezLeKine(n);
  ok('le kine traite la zone la plus usee : plus de gene', n.usure.ischio < 50 && n.gene === null);
  const g = R.nouvelAthlete('T', 'aisee', 'polyvalent', null); g.usure = { ischio: 101, periostite: 0, achille: 0, cheville: 0 };
  R.tirerLeCorps(g, 'gainage');
  ok('pousse au-dela de 100 : grade 3, la plus longue absence', g.blessureType === 'ischio' && g.blessureGrade === 3 && g.blessure === 7);
}

titre('l\'espace sante');
{
  const a = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 20); a.argent = 500;
  a.usure = { ischio: 93, periostite: 0, achille: 0, cheville: 0 };
  R.tirerLeCorps(a, 'gainage');
  ok('blesse : grade 2 des ischios', a.blessureType === 'ischio' && a.blessureGrade === 2 && a.blessure === 4);
  ok('sans diagnostic, on ne connait que la douleur', R.etatDeSante(a).titre[0].startsWith('Douleur'));
  ok('pas d\'IRM sans prescription', !!R.soinPossible(a, 'irm'));
  const m0 = a.argent; R.soigner(a, 'medecin');
  ok('le medecin nomme la blessure, prescrit l\'IRM, et c\'est paye en partie', a.diagnostic && R.soinPossible(a, 'irm') === null && a.argent === m0 - R.resteACharge(a, 'medecin'));
  ok('il delivre aussi le certificat de la saison', !R.certificatRequis(a));
  R.soigner(a, 'irm');
  ok('l\'IRM lit le grade, la reeducation adaptee fait gagner une semaine', a.diagnostic.grade === 2 && a.blessure === 3);
  const p = R.nouvelAthlete('T', 'modeste', 'polyvalent', null); p.argent = 500;
  p.usure = { ischio: 0, periostite: 101, achille: 0, cheville: 0 }; R.tirerLeCorps(p, 'gainage'); R.soigner(p, 'medecin'); R.soigner(p, 'radio');
  ok('un tibia pousse au grade 3 : la radio trouve la fracture de fatigue', p.diagnostic.fracture === true);
  const q = R.nouvelAthlete('T', 'modeste', 'polyvalent', null); q.argent = 500;
  q.usure = { ischio: 0, periostite: 88, achille: 0, cheville: 0 }; R.tirerLeCorps(q, 'gainage'); R.soigner(q, 'medecin'); R.soigner(q, 'radio');
  ok('grade 1 : pas de fracture', !q.diagnostic.fracture);
  const riche = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  ok('mineur, famille aisee : les parents paient tout', R.resteACharge(riche, 'irm') === 0 && R.resteACharge(riche, 'osteo') === 0);
  const adulte = R.nouvelAthlete('T', 'aisee', 'polyvalent', null, undefined, 25);
  ok('adulte sans certificat : il faut voir le medecin pour courir', R.certificatRequis(adulte));
  ok('l\'osteo n\'est pas rembourse', R.resteACharge(adulte, 'osteo') === 55);
  const nd = R.nouvelAthlete('T', 'modeste', 'polyvalent', null);
  nd.usure = { ischio: 0, periostite: 0, achille: 0, cheville: 86 }; R.tirerLeCorps(nd, 'gainage');
  const w = nd.blessure; R.finirLaSemaine(nd);
  ok('sans diagnostic, la blessure dure une semaine de plus', nd.blessure === w);
}

titre('le calage sur le direct, a partir de la France');
{
  const a = R.nouvelAthlete('T', 'aisee', 'polyvalent', null);
  a.semaine = 20; a.prochaine = 10;
  const rdv = { id: 'ED1', debut: 1_000_000 };
  a.niveau = 2;
  // l'auteur, 25/10 : departementaux et regionaux suivent aussi le calendrier des France
  ok('aux regionaux, la date reelle aussi', !R.jourCale(a, rdv, 0).jour && R.jourCale(a, rdv, 0).date === rdv.debut);
  a.niveau = 0;
  ok('au scolaire, les semaines de jeu', R.jourCale(a, rdv, 0).jour && R.jourCale(a, rdv, 0).date === null);
  a.niveau = 2;
  a.niveau = 3;
  ok('France annoncee : pas avant sa date reelle', !R.jourCale(a, rdv, 999_999).jour && R.jourCale(a, rdv, 0).date === 1_000_000);
  ok('France le jour venu : on court', R.jourCale(a, rdv, 1_000_000).jour);
  ok('sans championnat annonce : les semaines de jeu', R.jourCale(a, null, 0).jour);
  R.datesDesChampionnats([[3,{id:'futur',debut:Date.now()+86400000}]]);
  const b = {...a,jour:6,heure:1439,age:17};
  ok('un dimanche libre avant les France permet un meeting', !R.jourDeCompetition(b) && R.meetingPossible(b,false) === null);
  R.avancer(b,2);
  ok('pas de forfait anticipé avant la date réelle', b.semaine === 21 && b.prochaine === 10 && !R.jourDeCompetition(b));
  R.datesDesChampionnats([]);
  ok('sans calendrier en ligne la semaine reste jouable', R.jourDeCompetition(b));
  a.rendezVous = 'ED1';
  ok('un vrai championnat ne se court qu\'une fois', R.jourCale(a, rdv, 2_000_000).date === null);
}

titre('la vitesse suit les stats (carriere)');
{
  // L'auteur, 26/10 : stats a zero, l'athlete court en 12"50 ; 100 % des stats, c'est le
  // coureur du jeu principal, que seule la frequence des appuis fait aller plus vite.
  await import('../src/game/sprinter-core.js');
  const { RACES, Track, Runner } = globalThis.SprinterCore;
  const chrono = (cle, f, rj) => {
    const race = RACES[cle], track = new Track(race);
    const p = new Runner('TOI', 3, { isPlayer: true, maxSpeed: race.maxSpeed, best: race.best, total: track.total });
    if (rj) { p.maxSpeed *= rj.vitesse; p.coefBoost = rj.boost; p.coefDrag = rj.drag; p.coefChute = rj.chute; }
    const dt = 1 / 120; let t = 0, prochain = 0.18, cote = 0;
    while (!p.finished && t < 90) {
      while (t >= prochain) { p.press(cote ? 'R' : 'L', prochain); cote ^= 1; prochain += 1 / f; }
      p.stepPlayer(dt, t); t += dt;
    }
    return p.finishTime ?? t;
  };
  const a = R.nouvelAthlete('T', 'modeste', 'specialiste', '100');
  ok('les stats partent de zero', R.STATS.every(k => a.stats[k] === 0));
  const a100 = v => { for (const k of R.STATS) a.stats[k] = v; return R.reglages(a, 0); };
  const t = Object.fromEntries([0, 30, 60, 100].map(v => [v, chrono('100', 10, a100(v))]));
  console.log('      100 m a 10 appuis/s :', Object.entries(t).map(([v, c]) => `${v} % → ${c.toFixed(2)}`).join(' · '), `· jeu principal ${chrono('100', 10, null).toFixed(2)}`);
  ok('a zero : 12"50 sans forcer (100 m, 10 appuis/s)', Math.abs(t[0] - 12.5) < 0.2, t[0].toFixed(2));
  const r = a100(100);
  ok('a 100 % : exactement le coureur du jeu principal', r.vitesse === 1 && r.boost === 1 && r.drag === 1 && r.chute === 1);
  ok('chaque stat fait gagner du temps', t[0] > t[30] && t[30] > t[60] && t[60] > t[100]);
  a.materiel = ['pointes3', 'tenue', 'starting']; a.objectif = 'monde'; a.assiduite = { proposees: 12, faites: 12 };
  const m = R.reglages(a, R.NIVEAU_OBJECTIF.monde);
  ok('ni le materiel ni le pic de forme ne depassent le jeu principal', m.vitesse <= 1 && m.boost <= 1 && m.drag >= 1 && m.chute >= 1);
  a.materiel = []; a.objectif = null;
  ok('la frequence des appuis garde la main', chrono('100', 14, a100(0)) < chrono('100', 8, a100(0)));
}

titre('les tours : series, demies, finale (format du direct)');
{
  const rapide = [10,10.01,10.02,10.03,10.04,10.05,10.06,10.07];
  const lente = rapide.map(t => t + .4);
  const t = (tour, place, course, rivaux) => R.apresLeTour(tour, place, course,
    Array(tour === 'serie' ? 3 : 1).fill(rivaux));
  ok('les deux premiers passent même dans une série lente', !t('serie',2,lente,rapide).auTemps && t('serie',2,lente,rapide).suivant === 'demie');
  ok('un 5e rapide passe au temps', t('serie',5,rapide,lente).auTemps);
  ok('un 3e lent peut sortir en série', t('serie',3,lente,rapide).suivant === null);
  ok('le 4e de demie peut rester hors finale', !t('demie',4,lente,rapide).suivant);
  ok('un 6e rapide peut accéder à la finale', t('demie',6,rapide,lente).suivant === 'finale');
  ok('8e de demie la plus lente finit 16e', t('demie',8,lente,rapide).placeFinale === 16);
  ok('la finale ne qualifie pour rien', R.apresLeTour('finale',1,rapide,[]).suivant === null);
  for(const [tour,n] of [['serie',4],['demie',2]]) {
    const autres = R.autresSeries(tour,127,[9.9,10.5]);
    ok('simulation stable ' + tour, autres.length === n-1 && JSON.stringify(autres) === JSON.stringify(R.autresSeries(tour,127,[9.9,10.5])));
    const egalite = Array(8).fill(10);
    const bord = t(tour,4,egalite,egalite);
    ok('égalité sans place excédentaire ' + tour, bord.auTemps && !t(tour,5,egalite,egalite).suivant);
  }
  const b = R.nouvelAthlete('X','modeste','polyvalent',null,undefined,23);
  b.argent=1000; b.benbedollars=0; b.niveau=3; b.jour=6;
  R.acheterBenbedollars(b,10); R.debiterBenbedollars(b,3);
  const aide = R.billetCourse(b,R.coutDuDeplacement(b,3));
  ok('7 B$ disponibles, trajet à 8 et change épuisé', R.changeRestant(b)===0 && aide.solidaire && aide.prix===0);
  ok('sans crédit ni débit',R.debiterBenbedollars(b,aide.prix) && b.benbedollars===7);
  ok('le billet reste payant si le solde suffit',R.billetCourse(b,7).prix===7);
  b.benbedollars=0;
  ok('meeting possible sans budget',R.meetingPossible(b,false)===null && R.billetCourse(b,2).solidaire);
  b.tourAttendu={semaine:b.semaine,tour:'finale',epreuve:'100'};
  ok('pas de meeting entre les tours', !!R.meetingPossible(b,false));
  const forfait = structuredClone(b);
  R.declarerForfait(forfait);
  ok('forfait synchronisable, sans tour restant', forfait.finChampionnat===forfait.semaine && !forfait.tourAttendu);
  R.conclureLaCompetition(b,'100',2,10.18,1);
  ok('finale classée et qualification consommée', b.finChampionnat===b.semaine && !b.tourAttendu && b.palmares[0].place===2);
  const m=R.nouvelAthlete('X','modeste','polyvalent',null);
  for (const k of R.STATS) m.stats[k]=30;
  const avant=m.reputation;
  ok('maîtrise au plafond sans augmenter les stats',R.faireLaSeance(m,'lundi',.95,()=>.99).maitrise && m.reputation===avant+1 && R.moyenneDes(m)===30);
  ok('pas de double récompense',!R.faireLaSeance(m,'lundi',1,()=>.99)&&m.reputation===avant+1);
  ok('pas de bonus sur séance ratée',!R.faireLaSeance(m,'mercredi',.2,()=>.99).maitrise);
}

titre('vie de quartier');
{
  const a = R.nouvelAthlete('Alex','modeste','polyvalent',null);
  const voir = (action,id='sami') => R.voirVoisin(a,id,action);
  const possible = (action,id='sami') => R.choixQuartier(a,id).includes(action);
  voir('discuter'); voir('discuter');
  ok('une rencontre par jour', R.relation(a,'sami').rencontres===1);
  voir('balade'); a.pasEnsemble=59; voir('fin');
  ok('pas de prime sans vraie balade', R.relation(a,'sami').affinite===10);
  for (let j=0;j<4;j++) {
    a.jour=j;
    for(const id of ['sami','noa','salome']){
      voir('discuter',id); voir('balade',id); a.pasEnsemble=62; voir('fin',id);
    }
  }
  ok('amitiés possibles à tous les âges',!possible('couple')&&R.relation(a,'noa').affinite===88);
  a.age=21;
  ok('relation amoureuse entre adultes seulement',possible('couple')&&!possible('couple','noa'));
  voir('couple');
  ok('un seul partenaire, pas de mariage immédiat',!possible('couple','salome')&&!possible('mariage'));
  a.semaine+=4; voir('mariage');
  ok('mariage sauvegardé',R.lienQuartier(JSON.parse(JSON.stringify(a)),'sami')[0]==='Mariés');
  voir('balade'); voir('dispute');
  ok('dispute interrompt la promenade',!a.accompagnant && !possible('balade')&&possible('pardon'));
  voir('pardon'); voir('rupture');
  ok('séparation',!a.couple && !R.relation(a,'sami').maries && possible('couple','salome'));
}

titre('activité différée et dernier palier');
{
  const a=R.nouvelAthlete('Sam','modeste','polyvalent',null);
  a.argent=500; a.heure=500; a.fatigue=65;
  const t=1000;
  ok('délai de la séance cinéma',R.commencerActivite(a,'sortie:cinema',t)&&a.activite.fin===51000&&a.heure===500);
  ok('cinéma terminé',R.finirActivite(a,false,51000)&&a.heure===600);
  ok('la récupération est différée',R.commencerActivite(a,'kine',t)&&!a.kine&&!R.finirActivite(a,false,t));
  ok('kiné une fois',R.finirActivite(a,false,a.activite.fin)&&a.kine&&!R.commencerActivite(a,'kine',t));
  ok('certificat à la fin de la visite',R.commencerActivite(a,'medecin',t)&&R.finirActivite(a,false,a.activite.fin)&&a.certificat===0&&!!a.avisSoin);
  ok('piscine et footing partagent le créneau',R.commencerActivite(a,'natation',t)&&R.finirActivite(a,false,a.activite.fin)&&!R.commencerActivite(a,'footing',t));
  R.voirVoisin(a,'salome','discuter'); R.voirVoisin(a,'salome','balade');
  for(let i=0;i<2;i++){
    R.commencerActivite(a,'sortie:cinema',t);
    R.finirActivite(a,false,a.activite.fin);
  }
  const r = R.relation(a,'salome');
  ok('deux sorties le même jour, un seul bonus et un souvenir',r.affinite===16&&r.souvenir?.lieu==='Cinéma Les Arcades'&&r.souvenir.sorties===1);
  const argent=a.argent;
  ok('salaire versé une seule fois',R.commencerActivite(a,'boulot:livraison',t)&&a.argent===argent&&R.finirActivite(a,false,a.activite.fin)&&a.argent===argent+45&&!R.commencerActivite(a,'boulot:livraison',t));
  a.age=29; a.semaine=R.SAISON;
  R.finirLaSemaine(a);
  ok('pas de vieillissement prématuré si on enchaîne les saisons',a.age===29);
  a.nee=Date.now()-365*86400000; a.secondesActives=360000; a.niveau=R.MONDE;
  a.semaine=R.SAISON*2; R.finirLaSemaine(a);
  ok('vieillissement normal après les deux seuils',a.age===30);
  a.stats.vitesse=99.9;
  R.faireLaSeance(a,'lundi',.8,()=>1);
  ok('la dernière marche reste accessible',a.stats.vitesse===100);
}

titre('rythme de carrière, coach et Benbedollars');
{
  const a = R.nouvelAthlete('A','modeste','polyvalent',null);
  const t = a.nee;
  a.niveau=R.MONDE;
  a.secondesActives=3600*R.HEURES_SOMMET;
  ok('après un cycle, même les plus actifs restent sous 75', R.plafondCarriere(a,t+90*86400000)<75);
  ok('maximum après les deux seuils', R.plafondCarriere(a,R.finDeuxCycles(t))===100);
  a.secondesActives=0;
  ok('laisser dormir le compte ne suffit pas', R.plafondCarriere(a,t+365*86400000)<40);
  a.stats.vitesse=82;
  R.faireLaSeance(a,'lundi',1,()=>1);
  ok('ancienne sauvegarde préservée',a.stats.vitesse===82);
  a.benbedollars=0;
  a.argent=200; const coins=a.argent;
  ok('impossible de dépenser sans provision',!R.debiterBenbedollars(a,1) && !R.debiterBenbedollars(a,-1));
  ok('lot invalide ou trop cher refusé',!R.acheterBenbedollars(a,-1) && !R.acheterBenbedollars(a,100));
  ok('conversion de carrière',R.acheterBenbedollars(a,5)&&a.benbedollars===5&&a.argent===coins-5*R.TAUX_CHANGE);
  ok('limite quotidienne du change', !R.acheterBenbedollars(a,10) && R.changeRestant(a)===5 && R.changeRestant(a,t+86400000)===10);
  ok('deux cycles complets, fin de mois comprise',R.finDeuxCycles(Date.UTC(2026,7,31))===Date.UTC(2027,1,28));
  ok('une action à la fois',R.commencerActivite(a,'sieste',t)&&!R.commencerActivite(a,'manger',t));
  const fin=a.activite.fin;
  ok('aucun effet prématuré',!R.finirActivite(a,false,fin-1));
  const b=JSON.parse(JSON.stringify(a));
  ok('hors ligne puis retour gratuit',R.finirActivite(b,false,fin)&&b.benbedollars===5 && !b.activite);
  ok('accélération débitée une fois',R.finirActivite(a,true,t)&&!R.finirActivite(a,true,t)&&a.benbedollars===4);
  const rangs = new Set();
  for(let i=1;i<=500;i++){a.semaine=i;rangs.add(R.intervenant(a).bonus)}
  ok('cinq rangs dont un légendaire',rangs.size===5&&rangs.has(20));
  while (R.intervenant(a).bonus!==20 && a.semaine<2000) a.semaine++;
  ok('Pierre Grondin garde ses 20 % au rechargement',R.intervenant(a).nom==='Pierre Grondin'&&R.intervenant({...a}).bonus===20);
}

titre('le cycle des championnats et les meetings');
{
  const france = { id: 'FR1', debut: Date.UTC(2026, 11, 5) }; // un samedi
  const d = R.rendezVousAvantFrance(1, france), r = R.rendezVousAvantFrance(2, france);
  ok('departementaux 8 semaines avant les France, un samedi', d.debut === france.debut - 56 * 864e5 && new Date(d.debut).getUTCDay() === 6);
  ok('regionaux 4 semaines avant', r.debut === france.debut - 28 * 864e5 && r.id !== d.id);
  ok('pas de France annoncee : pas de date', R.rendezVousAvantFrance(1, null) === null && R.rendezVousAvantFrance(3, france) === null);
  const a = R.nouvelAthlete('M', 'modeste', 'polyvalent', null); a.evenement = null;
  a.niveau = 1; a.jour = R.DIMANCHE; a.argent = 100;
  ok('le 100 m garde le nom du meeting de la semaine', R.meetingDe(a, '100')[0] === R.meetingDe(a)[0]);
  ok('les courses en salle annoncent Jesse Owens', R.EPREUVES_SALLE.every(e => R.meetingDe(a,e)[0].includes('Jesse Owens')));
  ok('un meeting le dimanche', R.meetingPossible(a, false) === null);
  ok('pas le jour du championnat', R.meetingPossible(a, true) !== null);
  const n0 = a.niveau, p0 = a.prochaine, m0 = a.argent;
  const res = R.conclureLeMeeting(a, '100', 1, 12.4, 0.5);
  ok('il ne qualifie pour rien et ne decale pas le championnat', a.niveau === n0 && a.prochaine === p0 && !res.qualifie);
  ok('prime et record', a.argent === m0 + 30 && a.records['100'] === 12.4 && a.palmares[0].meeting);
  a.meeting = a.semaine;
  ok('un seul meeting par dimanche', R.meetingPossible(a, false) !== null);
}

titre('le guide du moment');
{
  const a = R.nouvelAthlete('G', 'modeste', 'polyvalent', null); a.evenement = null;
  a.jour = 0; a.heure = 7 * 60 + 30; a.cours = false;
  ok('lundi 7 h 30 : aller en cours', R.conseil(a, false).lieu === 'college');
  a.besoinsJ = undefined; R.besoinsDe(a).energie = 10;
  ok('plus d’energie : rentrer dormir, en urgence', R.conseil(a, false).lieu === 'maison' && R.conseil(a, false).urgent);
  R.besoinsDe(a).energie = 90;
  a.blessure = 2; a.blessureType = 'ischio'; a.diagnostic = null;
  ok('blesse sans diagnostic : le medecin d’abord', R.conseil(a, false).lieu === 'kine');
  a.blessure = 0;
  a.cours = true; a.heure = 17 * 60;
  const s = R.seanceDuJourDe(a);
  ok('lundi 17 h : la seance, au bon lieu', s && R.conseil(a, false).lieu === s.lieu);
  a.faites.push('lundi');
  const j = R.journee(a, false);
  ok('la journee se coche : cours et seance faits', j.find(x => x.texte[0].startsWith('Aller')).fait && j.find(x => x.texte[0].startsWith('Séance')).fait);
  R.faireUneAction(a, 'douche');
  ok('la douche faite se coche, et se remet a zero au reveil', R.journee(a, false).find(x => x.texte[0] === 'Douche').fait);
  a.heure = 22 * 60; R.dormir(a);
  ok('…le lendemain, plus rien de coche hors seances', !R.journee(a, false).find(x => x.texte[0] === 'Douche').fait);
  a.jour = R.DIMANCHE; a.heure = 9 * 60;
  ok('jour de compétition au stade', R.conseil(a, true).lieu === 'stade');
  a.tourAttendu = { tour:'demie', semaine:a.semaine, epreuve:'100' };
  a.heure = 22*60;
  ok('même le soir, le guide rappelle le tour en attente sans nouveau trajet', R.conseil(a,true).titre[0] === 'Demi-finale au stade');
  ok('bus du club et voiture sur place', R.transportsCompetition('quartier','stade',3.9).join() === 'bus,voiture');
  ok('sans club, voiture uniquement', R.transportsCompetition(null,'stade',0).join() === 'voiture');
  ok('aucun départ à distance', [4,100,Infinity,NaN].every(d => !R.transportsCompetition('quartier','stade',d).length));
  ok('pas de bus de compétition à la maison', !R.transportsCompetition('quartier','maison',0).length);
  ok('à la gare, seul le train est disponible', R.transportsCompetition('quartier','gare',0).join() === 'train');
}

titre('la garde-robe');
{
  const peau = [150, 100, 70];
  const jean = R.couleursDe(R.tenue('tshirt-jean'), peau);
  ok('t-shirt et jean : manches couvertes, jambes en jean, avant-bras nus', jean.manches[0] === 240 && jean.mollets[2] === 140 && jean.avantbras === peau);
  const deb = R.couleursDe(R.tenue('debardeur-short'), peau);
  ok('debardeur : bras et cuisses nus', deb.manches === peau && deb.cuisses === peau && deb.short[0] === 30);
  const robe = R.couleursDe(R.tenue('robe-ete'), peau);
  ok('robe : jusqu’au genou, mollets nus', robe.cuisses[0] === 248 && robe.mollets === peau);
  ok('le maillot de competition prend la couleur de l’athlete', R.couleursDe(R.tenue('competition'), peau, [1, 2, 3]).maillot[2] === 3);
  ok('pas de robe ni de brassiere pour un corps d’homme', R.tenuesDu('ville', 'm').every(t => t.pour !== 'f') && R.tenuesDu('entrainement', 'm').every(t => t.pour !== 'f'));
  ok('une tenue de ville stable sur un nom', R.tenueDeVilleDe('passant-3', 'f').id === R.tenueDeVilleDe('passant-3', 'f').id);
  const sea = { debut: 16.5 * 60, fin: 21 * 60, faite: false };
  ok('le moment : nuit, competition, entrainement, ville', R.momentDe(23 * 60, false, sea) === 'nuit' && R.momentDe(9 * 60, true, null) === 'competition'
    && R.momentDe(16 * 60, false, sea) === 'entrainement' && R.momentDe(11 * 60, false, sea) === 'ville');
  ok('seance faite : retour en tenue de ville', R.momentDe(18 * 60, false, { ...sea, faite: true }) === 'ville');
  ok('on part avec une tenue pour chaque moment', ['ville', 'entrainement', 'competition', 'nuit'].every(m => R.GARDE_ROBE_DE_DEPART.possede.includes(R.GARDE_ROBE_DE_DEPART.porte[m])));
}

titre('la semaine, la nuit, le travail (lot 1, 14/11)');
{
  // minuit passe le dimanche : la semaine tourne quand meme (loyer, seances remises a zero)
  const a = R.nouvelAthlete('S', 'modeste', 'polyvalent', null, undefined, 19);
  a.jour = R.DIMANCHE; a.heure = 23 * 60 + 30; a.faites = ['lundi']; a.prochaine = a.semaine + 5;
  const s0 = a.semaine, argent0 = a.argent;
  R.avancer(a, 60);
  ok('minuit le dimanche : la semaine tourne', a.semaine === s0 + 1 && R.jourDe(a) === 0, `semaine ${a.semaine}, jour ${R.jourDe(a)}`);
  ok('… le loyer tombe', a.argent === argent0 - R.LOYER, `${argent0} → ${a.argent}`);
  ok('… et le lundi n’est plus bloque', a.faites.length === 0);
  // competition manquee a minuit : forfait, une fois
  const b = R.nouvelAthlete('F', 'aisee', 'polyvalent', null);
  b.jour = R.DIMANCHE; b.heure = 23 * 60; b.prochaine = b.semaine;
  R.avancer(b, 90);
  ok('competition non courue a minuit : forfait', b.journal.some(l => /^Forfait/.test(l.fr)) && b.prochaine > b.semaine);
  // se coucher apres minuit
  const c = R.nouvelAthlete('N', 'aisee', 'polyvalent', null);
  c.jour = 2; c.heure = 60;
  ok('dormir a 1 h du matin est permis', R.actionPossible(c, 'dormir') === null, R.actionPossible(c, 'dormir'));
  R.faireUneAction(c, 'dormir');
  ok('… reveil a 7 h le meme jour', R.heureDe(c) === R.REVEIL && R.jourDe(c) === 2);
  c.heure = 15 * 60;
  ok('dormir a 15 h reste refuse', R.actionPossible(c, 'dormir') === 'heure');
  // dormir le dimanche soir tourne la semaine une seule fois
  const d = R.nouvelAthlete('D', 'aisee', 'polyvalent', null);
  d.jour = R.DIMANCHE; d.heure = 22 * 60; d.prochaine = d.semaine + 5;
  const sd = d.semaine; R.faireUneAction(d, 'dormir');
  ok('dormir le dimanche soir : une semaine de plus, lundi', d.semaine === sd + 1 && R.jourDe(d) === 0);
  // le samedi n'est plus obligatoire : trois seances suffisent pour monter un peu l'endurance
  const g = R.gainDeSeance(R.nouvelAthlete('V', 'aisee', 'polyvalent', null), 'vendredi', 0.8);
  ok('le vendredi fait aussi l’endurance', (g.endurance || 0) > 0, JSON.stringify(g));
  // radio apres guerison : refusee
  const h = R.nouvelAthlete('H', 'aisee', 'polyvalent', null);
  h.blessure = 0; h.blessureType = 'cheville'; h.diagnostic = { examen: false };
  ok('radio refusee une fois gueri', R.soinPossible(h, 'radio') !== null);
}

titre('grandir : plafond par age, salle d hiver, rivaux (lot 3, 15/11)');
{
  ok('plafond : Minime regionaux, Cadet France, Junior Europe, Senior Monde et Grands Jeux',
     R.niveauMaxDe(14) === 2 && R.niveauMaxDe(16) === 3 && R.niveauMaxDe(19) === 4 && R.niveauMaxDe(23) === R.JEUX);
  ok('les France s ouvrent a 16 ans, le Monde a 23', R.ageQuiOuvre(2) === 16 && R.ageQuiOuvre(4) === 23 && R.ageQuiOuvre(6) === null);
  // un minime pret, sur le podium des regionaux : il reste aux regionaux
  const m = R.nouvelAthlete('M', 'aisee', 'polyvalent', null, undefined, 14);
  m.niveau = 2; for (const k of R.STATS) m.stats[k] = 60;
  const r = R.conclureLaCompetition(m, '100', 1, 11.0);
  ok('minime vainqueur des regionaux : pas de France avant 16 ans', m.niveau === 2 && r.tropJeune === 16 && !r.qualifie && !r.pasPret, JSON.stringify({ n: m.niveau, t: r.tropJeune }));
  m.age = 16; R.conclureLaCompetition(m, '100', 1, 11.0);
  ok('… a 16 ans, le meme podium ouvre les France', m.niveau === 3);
  ok('une seance ratee (score 0,2) rend bien moins qu une reussie',
     (R.gainDeSeance(R.nouvelAthlete('Q', 'aisee', 'polyvalent', null), 'lundi', 0.2).vitesse || 0) * 4 < (R.gainDeSeance(R.nouvelAthlete('Q', 'aisee', 'polyvalent', null), 'lundi', 0.9).vitesse || 0));
  const s = R.nouvelAthlete('S', 'aisee', 'polyvalent', null);
  s.semaine = 1; const hors = R.saisonEnSalle(s), avant = R.semainesAvantLaSalle(s);
  s.semaine = 14; const pendant = R.saisonEnSalle(s);
  s.semaine = 30; const apres = R.saisonEnSalle(s);
  ok('la salle : l hiver seulement (semaines 13 a 24 de la saison)', !hors && avant === 12 && pendant && !apres, `${hors} ${avant} ${pendant} ${apres}`);
  // les rivaux s approchent de leur meilleur niveau au fil de la saison
  const c = R.nouvelAthlete('C', 'aisee', 'polyvalent', null, undefined, 16);
  c.semaine = 1; const debut = R.classement(c, '100').lignes.filter(l => !l.moi).reduce((t, l) => t + l.temps, 0);
  c.semaine = 35; const fin = R.classement(c, '100').lignes.filter(l => !l.moi).reduce((t, l) => t + l.temps, 0);
  ok('les rivaux vont plus vite en fin de saison', fin < debut, `${debut.toFixed(2)} → ${fin.toFixed(2)}`);
  // la duree d une carriere : 14 ans, quatre seances reussies par semaine, toujours vainqueur quand il court
  const a = R.nouvelAthlete('D', 'aisee', 'specialiste', '100', undefined, 14); a.evenement = null; a.coach = true;
  let semaines = 0;
  while (a.niveau < 5 && semaines < 600) {
    semaines++; a.semaine++; a.fatigue = 0; a.moral = 80;
    if (a.semaine % R.SAISON === 0) a.age++;
    for (const j of ['lundi', 'mercredi', 'vendredi', 'samedi']) {
      const g = R.gainDeSeance(a, j, 0.8), pl = R.COMPETITIONS[a.niveau].plafond;
      for (const k of Object.keys(g)) a.stats[k] = Math.min(pl, Math.max(a.stats[k], a.stats[k] + g[k]));
    }
    if (a.semaine >= a.prochaine) R.conclureLaCompetition(a, '100', 1, 10.5);
  }
  const saisons = semaines / R.SAISON;
  console.log(`      14 ans, bien entraine, toujours vainqueur : champion du monde apres ${semaines} semaines (${saisons.toFixed(1)} saisons, a ${a.age} ans)`);
  ok('une carriere au sommet dure entre 6 et 12 saisons (plus jamais une seule)', saisons >= 6 && saisons <= 12, saisons.toFixed(1));
}

titre('les Grands Jeux et le changement de discipline (testeur, 15/11 : « fini en moins d une semaine »)');
{
  const J = R.semaineDesProchainsJeux(1);
  ok('les premiers Jeux : la 4e saison, semaine 30', J === 3 * R.SAISON + R.SEMAINE_DES_JEUX + 1 && R.anneeDesJeux(J) && !R.anneeDesJeux(J - R.SAISON), String(J));
  ok('puis tous les quatre saisons', R.semaineDesProchainsJeux(J + 1) === J + 4 * R.SAISON);
  const fort = () => { const a = R.nouvelAthlete('J', 'aisee', 'specialiste', '200', undefined, 25); a.evenement = null; for (const k of R.STATS) a.stats[k] = 95; a.niveau = R.MONDE; return a; };
  const a = fort(); a.semaine = 10;
  let r = R.conclureLaCompetition(a, '200', 1, 20.1);
  ok('champion du monde hors saison des Jeux : titre, pas de selection', r.mondial && !r.selection && a.niveau === R.MONDE && r.avantLesJeux === J - 10);
  const b = fort(); b.semaine = J - 6;
  r = R.conclureLaCompetition(b, '200', 2, 20.2);
  ok('podium aux Mondes la saison des Jeux : selectionne, la date des Jeux', r.selection && b.niveau === R.JEUX && b.prochaine === J);
  b.semaine = J; r = R.conclureLaCompetition(b, '200', 1, 19.9);
  ok('les Jeux courus : champion, retour aux Mondes, la discipline peut changer', r.sommet && r.jeux && b.niveau === R.MONDE && b.apresJeux && b.jeux.length === 1);
  R.changerDeDiscipline(b, '400');
  ok('changer de discipline : specialiste du 400, aux France, qualites a 80 %', b.specialite === '400' && b.niveau === R.NATIONAL && b.stats.vitesse === 76 && !b.apresJeux);
  const c = fort(); c.semaine = J + 2;
  r = R.conclureLaCompetition(c, '200', 1, 20.0);
  ok('les Mondes apres les Jeux ne selectionnent pas', !r.selection && c.niveau === R.MONDE);
  // la duree : un adulte de 23 ans, bien entraine, toujours vainqueur ; trois disciplines, trois Jeux
  const d = R.nouvelAthlete('D', 'aisee', 'specialiste', '100', undefined, 23); d.evenement = null; d.coach = true;
  let w = 0, auxMondes = 0, jeux = [];
  while (jeux.length < 3 && w < 2000) {
    w++; d.semaine++; d.fatigue = 0; d.moral = 80;
    if (d.semaine % R.SAISON === 0) d.age++;
    for (const j of ['lundi', 'mercredi', 'vendredi', 'samedi']) {
      const g = R.gainDeSeance(d, j, 0.8), pl = R.COMPETITIONS[d.niveau].plafond;
      for (const k of Object.keys(g)) d.stats[k] = Math.min(pl, Math.max(d.stats[k], d.stats[k] + g[k]));
    }
    if (d.semaine >= d.prochaine) {
      const n = d.niveau; R.conclureLaCompetition(d, d.specialite, 1, 10);
      if (!auxMondes && d.niveau >= R.MONDE) auxMondes = w;
      if (n === R.JEUX) { jeux.push(w); R.changerDeDiscipline(d, ['200', '400', '100'][jeux.length - 1]); }
    }
  }
  console.log(`      adulte de 23 ans, toujours vainqueur : aux Mondes en ${auxMondes} semaines, Grands Jeux aux semaines ${jeux.join(', ')} (${(w / R.SAISON).toFixed(1)} saisons)`);
  ok('aux Mondes en plus de deux saisons (1,2 avant le 15/11)', auxMondes > 2 * R.SAISON, String(auxMondes));
  ok('trois disciplines et trois Jeux : au moins dix saisons', jeux.length === 3 && w >= 10 * R.SAISON, String(w));
}

titre('les quatre categories d athletes (video de l auteur, 15/11)');
{
  const a = R.nouvelAthlete('C', 'modeste', 'polyvalent', null, undefined, 20); a.evenement = null; a.club = null; a.sponsors = []; a.niveau = 2;
  ok('sans club ni sponsor : categorie 4, tout de sa poche', R.statutDe(a) === 4 && R.coutDuDeplacement(a, 3) === R.COMPETITIONS[3].deplacement && R.prixDuKine(a) === R.KINE);
  a.club = 'horizon';
  ok('un club : categorie 3, 35 % de sa poche', R.statutDe(a) === 3 && R.coutDuDeplacement(a, 3) === Math.round(R.COMPETITIONS[3].deplacement * 0.35));
  a.sponsors = ['equipementier']; a.niveau = R.NATIONAL;
  ok('un sponsor et les France : categorie 2, 150 €/semaine', R.statutDe(a) === 2 && R.revenuDuSport(a) === 150);
  a.sponsors.push('marque'); a.niveau = 4;
  ok('deux contrats et l Europe : categorie 1, rien de sa poche', R.statutDe(a) === 1 && R.coutDuDeplacement(a, 5) === 0 && R.resteACharge(a, 'irm') === 0 && R.prixDuMateriel(a, 450) === 0);
  // en categorie 1, pas d'absence au travail
  a.jour = 1; a.heure = 8 * 60; a.cours = false; const n0 = a.journal.length; R.avancer(a, 120);
  ok('categorie 1 : personne ne l attend au travail', !a.journal.slice(0, a.journal.length - n0).some(l => /Absent au travail/.test(l.fr)));
  // le passage d'une categorie a l'autre est annonce a la fin de la semaine
  const b = R.nouvelAthlete('B', 'modeste', 'polyvalent', null, undefined, 20); b.evenement = null; b.club = null; b.statut = 4; b.club = 'horizon';
  R.finirLaSemaine(b);
  ok('changer de categorie se note au journal', b.statut === 3 && b.journal.some(l => /catégorie 3/.test(l.fr)));
  const m = R.nouvelAthlete('M', 'aisee', 'polyvalent', null, undefined, 14);
  ok('un mineur aise : ses parents paient deplacement et meeting, pas le materiel', R.coutDuDeplacement(m, 3) === 0 && R.coutDuMeeting(m) === 0 && R.prixDuMateriel(m, 100) === 100);
  const lst = R.classement(R.nouvelAthlete('L', 'aisee', 'polyvalent', null, undefined, 20), '100').lignes;
  ok('au classement senior, les quatre categories se melangent', [1, 2, 3, 4].every(c => lst.some(l => l.statut === c)));
  ok('pas de categorie chez les Minimes', R.classement(m, '100').lignes.every(l => l.statut === undefined));
}

titre('Materiel use, sponsors realistes (24/11)');
{
  const a = R.nouvelAthlete('U', 'aisee', 'polyvalent', null, undefined, 20); a.evenement = null; a.argent = 5000;
  ok('les pointes de depart donnent de la vitesse', R.bonusMateriel(a).vitesse === 3);
  for (let i = 0; i < 12; i++) R.conclureLaCompetition(a, '100', 8, 12.4);
  ok('12 courses usent les pointes d entree de gamme : plus de bonus', R.usureDuMateriel(a, 'pointes1') === 100 && R.bonusMateriel(a).vitesse === 0);
  ok('usees, elles se rachetent et repartent neuves', R.achatPossible(a, 'pointes1') === null && R.acheter(a, 'pointes1') && R.usureDuMateriel(a, 'pointes1') === 0 && R.bonusMateriel(a).vitesse === 3);
  R.acheter(a, 'pointes2'); a.usureMat.pointes2 = 100;
  ok('des pointes de competition usees se rachetent (sans repasser par l entree de gamme)', R.achatPossible(a, 'pointes2') === null);
  ok('le maillot du club demande un club', R.achatPossible(a, 'maillot_club') === 'club');
  R.acheter(a, 'elastiques'); R.acheter(a, 'traineau'); R.acheter(a, 'baskets');
  ok('les outils du jour s additionnent, 30 % au plus', Math.abs(R.outilDuJour(a, 'mercredi') - 1.3) < 1e-9 && Math.abs(R.outilDuJour(a, 'lundi') - 1.05) < 1e-9);
  // les sponsors
  const s = R.nouvelAthlete('S', 'modeste', 'polyvalent', null, undefined, 20); s.evenement = null; s.reputation = 200; s.abonnes = 6000; s.niveau = 3;
  s.records = { '100': 12.0 };
  ok('12"00 au 100 m, 6 000 abonnes : aucun sponsor', R.SPONSORS.every(x => !R.sponsorPossible(s, x)));
  s.abonnes = 25000;
  ok('12"00 mais 25 000 abonnes : les sponsors viennent (pas la grande marque)', R.sponsorPossible(s, R.sponsor('nutrition')) && !R.sponsorPossible(s, R.sponsor('marque')));
  const j = R.nouvelAthlete('J', 'modeste', 'polyvalent', null, undefined, 14); j.reputation = 40; j.records = { '100': 11.5 };
  ok('a 14 ans en 11"50 : le magasin et l equipementier proposent', R.sponsorPossible(j, R.sponsor('magasin')) && R.sponsorPossible(j, R.sponsor('equipementier')));
  s.abonnes = 0; s.records = { '100': 10.2 };
  for (const x of R.SPONSORS) if (R.sponsorPossible(s, x)) R.signer(s, x.id);
  ok('quatre sponsors au plus, chacun sa paie', s.sponsors.length === 4 && R.paieDesSponsors(s) === s.sponsors.reduce((t, id) => t + R.sponsor(id).paie, 0));
  ok('la grande marque fournit les pointes carbone', !s.sponsors.includes('marque') || s.materiel.includes('pointes3'));
  const f = R.nouvelAthlete('F', 'modeste', 'polyvalent', null, { corps: 'f', peau: 'cacao', coiffure: 'braids', cheveux: 'noir', taille: 1.7, couleur: 1 }, 22);
  f.reputation = 40; f.records = { '100': 11.85 };
  ok('une femme en 11"85 est sponsorisable, un homme non', R.sponsorisable(f) && !R.sponsorisable({ ...f, apparence: { ...f.apparence, corps: 'm' } }));
}

titre('la vie : reve, envie, fin de carriere');
{
  const a = R.nouvelAthlete('T', 'modeste', 'polyvalent', null, undefined, 18);
  a.aspiration = 'travail'; a.paliers = 0; a.moral = 50;
  ok('pas de palier sans les seances', R.suivreAspiration(a) === 0 && a.paliers === 0);
  a.seances = 160;
  ok('160 seances : deux paliers d\'un coup, moral +30', R.suivreAspiration(a) === 2 && a.paliers === 2 && a.moral === 80);
  ok('un palier ne se gagne qu\'une fois', R.suivreAspiration(a) === 0);
  const s = R.nouvelAthlete('S', 'aisee', 'polyvalent', null);
  s.aspiration = 'sommet'; s.paliers = 0;
  s.palmares.push({ s: 1, niveau: R.NATIONAL, epreuve: '100', place: 2, chrono: 11, meeting: 'Meeting' });
  ok('un meeting ne compte pas pour un podium aux France', R.suivreAspiration(s) === 0);
  s.palmares.push({ s: 2, niveau: R.NATIONAL, epreuve: '100', place: 3, chrono: 11 });
  ok('un podium aux France : premier palier', R.suivreAspiration(s) === 1);

  const e = R.nouvelAthlete('E', 'aisee', 'polyvalent', null);
  e.besoins = { ...R.BESOINS_PLEINS }; e.jour = 1; e.heure = 12 * 60; e.argent = 100; e.moral = 50;
  const envie = R.envieDuJour(e);
  const autre = R.ENVIES.find(x => x.id !== envie.id && x.id !== 'fruits');
  e.moral = 50; R.faireUneAction(e, autre.id); const apresAutre = e.moral;
  ok('une autre action que l\'envie ne donne pas le bonus', apresAutre === 50, `moral ${apresAutre}`);
  const avant = e.moral;
  const r = R.faireUneAction(e, envie.id);
  ok(`l'envie du jour (${envie.id}) faite : moral +${R.ENVIE_MORAL}`, r === null && e.moral === avant + R.ENVIE_MORAL, `r=${r} moral ${avant}→${e.moral}`);
  ok('l\'envie change selon le jour, sans hasard', R.envieDuJour({ ...e, jour: 2 }).id !== envie.id && R.envieDuJour(e).id === envie.id);

  const v = R.nouvelAthlete('V', 'aisee', 'polyvalent', null, undefined, 30);
  v.stats = { vitesse: 80, force: 80, technique: 80, endurance: 80 };
  v.age = 30; R.vieillir(v);
  ok('a 30 ans, rien ne baisse', v.stats.vitesse === 80);
  v.age = 33; R.vieillir(v);
  ok('a 33 ans : -6 %', v.stats.vitesse === 75.2, `${v.stats.vitesse}`);
  ok('on peut raccrocher apres 30 ans', R.peutRaccrocher(v) && !R.peutRaccrocher(R.nouvelAthlete('J', 'aisee', 'polyvalent', null)));
  v.age = 40; R.vieillir(v);
  ok('a 40 ans, la carriere s\'arrete', !!v.retraite && v.retraite.age === 40 && !R.peutRaccrocher(v));
  v.palmares.push({ s: 9, niveau: R.MONDE, epreuve: '200', place: 1, chrono: 20 }, { s: 8, niveau: R.MONDE, epreuve: '200', place: 4, chrono: 20.5 });
  v.semaine = 36 * 10 + 1;
  const b = R.bilan(v);
  ok('le bilan : titres, sommet, ages', b.titres[R.MONDE] === 1 && b.sommet === R.MONDE && b.fin === 40 && b.debut === 30, JSON.stringify(b));

  // une saison entiere par le chemin du jeu : l'anniversaire passe 30 ans fait vieillir (carriere.ts, siLaSemaineATourne, simule ici)
  const w = R.nouvelAthlete('W', 'aisee', 'polyvalent', null, undefined, 31);
  w.stats = { vitesse: 50, force: 50, technique: 50, endurance: 50 };
  w.semaine = R.SAISON; const avantS = w.semaine;
  R.finirLaSemaine(w);
  if (avantS % R.SAISON === 0) R.vieillir(w);
  ok('l\'anniversaire de 32 ans : -4 %', w.age === 32 && w.stats.force === 48, `${w.age} ${w.stats.force}`);
}

titre('les humeurs et la serie quotidienne');
{
  const a = R.nouvelAthlete('H', 'aisee', 'polyvalent', null);
  a.moral = 70; a.prochaine = a.semaine + 2;
  ok('moral 70, pas de course : motive', R.humeurDe(a) === 'motive', R.humeurDe(a));
  const base = R.gainDeSeance(a, 'lundi', 1).vitesse;
  a.moral = 20;
  // Les deux valeurs sont arrondies au dixième après le bonus du coach de cette semaine.
  const triste = R.gainDeSeance(a, 'lundi', 1).vitesse;
  ok('moral 20 : triste, et la seance rend moins', R.humeurDe(a) === 'triste' && triste < base && Math.abs(triste - base * .85 * (.91 / 1.06)) <= .05 * (1 + .85 * .91 / 1.06));
  a.moral = 70; a.prochaine = a.semaine;
  ok('course cette semaine : stresse', R.humeurDe(a) === 'stresse');
  a.moral = 90; a.prochaine = a.semaine + 2;
  ok('moral 90 : inspire, la seance rend plus', R.humeurDe(a) === 'inspire' && R.gainDeSeance(a, 'lundi', 1).vitesse > base);
  a.moral = 70; a.fatigue = 80;
  ok('fatigue 80 : epuise', R.humeurDe(a) === 'epuise');

  const s = R.nouvelAthlete('S', 'modeste', 'polyvalent', null);
  const argent = s.argent;
  ok('premier jour : serie 1', R.pointerLeJour(s, '2026-12-01').n === 1 && s.serie.n === 1);
  ok('le meme jour ne compte pas deux fois', R.pointerLeJour(s, '2026-12-01') === null && s.serie.n === 1);
  R.pointerLeJour(s, '2026-12-02'); R.pointerLeJour(s, '2026-12-03');
  ok('J3 : 20 euros', s.serie.n === 3 && s.argent === argent + 20, `${s.serie.n} ${s.argent - argent}`);
  for (let d = 4; d <= 7; d++) R.pointerLeJour(s, `2026-12-0${d}`);
  ok('J7 : un gel et le survetement', s.serie.n === 7 && s.serie.gels === 1 && s.garde.possede.includes('survetement'), JSON.stringify(s.serie));
  R.pointerLeJour(s, '2026-12-09');
  ok('un jour manque : le gel sauve la serie', s.serie.n === 8 && s.serie.gels === 0, JSON.stringify(s.serie));
  const r = R.pointerLeJour(s, '2026-12-12');
  ok('deux jours manques sans gel : la serie repart', s.serie.n === 1 && r.perdue === 8 && s.serie.record === 8, JSON.stringify(s.serie));
  ok('passage de mois et d\'annee', R.pointerLeJour(s, '2026-12-13').n === 2 && (() => { s.serie.j = '2026-12-31'; return R.pointerLeJour(s, '2027-01-01').n === 3; })());
  ok('l\'horloge qui recule ne retire rien', R.pointerLeJour(s, '2026-11-30') === null && s.serie.n === 3);
  const p = R.nouvelAthlete('P', 'modeste', 'polyvalent', null);
  p.serie = { n: 29, j: '2026-12-01', gels: 0, record: 29 };
  const av = p.argent; R.pointerLeJour(p, '2026-12-02');
  ok('J30 : des pointes', p.materiel.includes('pointes1') && p.argent === av);
  const q = R.nouvelAthlete('Q', 'aisee', 'polyvalent', null);
  const nb = () => q.materiel.filter(m => m.startsWith('pointes')).length;
  q.materiel.push('pointes2'); const avant = nb(); q.serie = { n: 29, j: '2026-12-01', gels: 0, record: 29 };
  const aq = q.argent; R.pointerLeJour(q, '2026-12-02');
  ok('J30 avec des pointes : leur prix', nb() === avant && q.argent === aq + 60, `${q.argent - aq}`);
  q.retraite = { s: 1, age: 30 };
  ok('a la retraite, plus de serie', R.pointerLeJour(q, '2026-12-03') === null);
}

titre('l\'xp et les niveaux');
{
  const a = R.nouvelAthlete('X', 'modeste', 'polyvalent', null);
  ok('au depart : 0 XP, Benjamin, niveau deja note', R.xpDe(a) === 0 && R.niveauXpDe(0) === 0 && a.niveauXp === 0);
  a.besoins = undefined; a.fatigue = 0;
  R.faireLaSeance(a, 'lundi', 1, () => 0.99);
  ok('une seance : +10 XP, compteur cumule', a.seances === 1 && R.xpDe(a) === 10, `${a.seances} ${R.xpDe(a)}`);
  a.assiduite = { proposees: 0, faites: 0 };
  ok('le championnat remet l\'assiduite a zero, pas l\'XP', R.xpDe(a) === 10);
  a.palmares.push({ s: 1, niveau: 0, epreuve: '100', place: 1, chrono: 12 }, { s: 2, niveau: 0, epreuve: '100', place: 3, chrono: 12.3 }, { s: 3, niveau: 0, epreuve: '100', place: 6, chrono: 12.6 });
  ok('courses : victoire 50, podium 35, sinon 20', R.xpDe(a) === 10 + 50 + 35 + 20, `${R.xpDe(a)}`);
  a.seances = 14; a.serie = { n: 3, j: '2026-12-01', gels: 0, record: 3, total: 4 };
  ok('jours de serie (total) et palier du reve', (a.paliers = 1, R.xpDe(a) === 140 + 105 + 20 + 50), `${R.xpDe(a)}`);
  const argent = a.argent;
  const g = R.suivreNiveau(a);
  ok('315 XP : Minime, polo offert, message du club', g.join() === '1' && a.niveauXp === 1 && a.garde.possede.includes('polo-bermuda') && a.messages.some(m => m.de === 'club'), JSON.stringify(g));
  ok('le meme niveau n\'est pas fete deux fois', R.suivreNiveau(a).length === 0);
  a.seances = 120;
  const g2 = R.suivreNiveau(a);
  ok('deux niveaux d\'un coup : Cadet et Junior', g2.join() === '2,3' && a.garde.possede.includes('tshirt-cuissard') && a.garde.possede.includes('chemise-chino'), `${R.xpDe(a)} ${g2}`);
  ok('aucune tenue payee en argent tant qu\'on ne l\'a pas', a.argent === argent);
  const v = R.nouvelAthlete('V', 'modeste', 'polyvalent', null);
  delete v.niveauXp; v.seances = 600;
  ok('vieille sauvegarde : prend son niveau sans pluie de cadeaux', R.suivreNiveau(v).length === 0 && v.niveauXp === R.niveauXpDe(R.xpDe(v)));
  const w = R.nouvelAthlete('W', 'modeste', 'polyvalent', null);
  w.xpDebut = 0; w.seances = 3;
  ok('XP de la semaine', R.xpDeLaSemaine(w) === 30);
  R.nouvelleSemaineXp(w);
  ok('la semaine tourne : remise a zero', R.xpDeLaSemaine(w) === 0 && R.xpDe(w) === 30);
  const z = R.nouvelAthlete('Z', 'modeste', 'polyvalent', null);
  z.seances = 1000; const az = z.argent; R.suivreNiveau(z);
  ok('Elite : 500 euros, et les tenues', z.niveauXp === 6 && z.argent === az + 500 && z.garde.possede.includes('veste-jean'), `${z.niveauXp} ${z.argent - az}`);
}

titre('les lieux vivants');
{
  const a = R.nouvelAthlete('L', 'modeste', 'polyvalent', null);
  a.jour = 1; a.heure = 8 * 60;
  const p1 = R.phraseDuJour(a, 'stade');
  ok('le stade a une phrase du matin', !!p1 && R.phraseDuJour(a, 'stade') === p1);
  a.heure = 19 * 60;
  ok('le soir, une autre phrase', !!R.phraseDuJour(a, 'stade') && R.phraseDuJour(a, 'stade') !== p1);
  ok('un lieu sans phrase : null', R.phraseDuJour(a, 'maison') === null);
  const soir = R.athletesPresents(a, 'stade'), nSoir = soir.reduce((n, g) => n + g.n, 0);
  ok('du monde au stade le soir', nSoir >= 6 && nSoir <= 12, JSON.stringify(soir));
  ok('le meme creneau dit la meme chose', JSON.stringify(R.athletesPresents(a, 'stade')) === JSON.stringify(soir));
  a.heure = 10 * 60;
  const matin = R.athletesPresents(a, 'stade').reduce((n, g) => n + g.n, 0);
  ok('peu de monde un matin de semaine', matin <= 3, `${matin}`);
  a.heure = 23 * 60;
  ok('personne la nuit', R.athletesPresents(a, 'stade').length === 0);
  ok('la maison : pas d\'athletes', R.athletesPresents(a, 'maison').length === 0);
  let total = 0, bornes = true;
  for (let s = 1; s < 60; s++) for (let j = 0; j < 7; j++) { a.semaine = s; a.jour = j; a.heure = 18 * 60; const g = R.athletesPresents(a, 'club_horizon'); const n = g.reduce((m, x) => m + x.n, 0); total += n; if (n > 10 || g.some(x => x.n <= 0)) bornes = false; }
  ok('jamais plus que le maximum, jamais un groupe vide', bornes);
  ok('les coins du stade existent et sont des coins', R.COINS.stade.every(id => R.action(id)?.coin));
  a.semaine = 1; a.jour = 1; a.heure = 18 * 60; a.besoins = { energie: 80, faim: 80, hygiene: 80, social: 40, plaisir: 40 };
  const st = { ...a.stats };
  ok('un coin se fait, sans gagner de qualite', R.actionPossible(a, 'sautoir') === null && (R.faireUneAction(a, 'sautoir'), JSON.stringify(a.stats) === JSON.stringify(st)) && a.besoins.plaisir > 40);
}

titre('les filieres a echelons');
{
  // le metier d'un adulte : la competence (les jours travailles) fait le poste et la paie
  const a = R.nouvelAthlete('M', 'modeste', 'polyvalent', null);
  a.age = 20; a.semaine = 1; a.jour = 1; a.heure = 8 * 60; a.cours = false;
  const st = JSON.stringify(a.stats);
  let av = a.argent;
  ok('interimaire : 65 euros la journee', R.salaireDe(a) === 65 && R.faireUneAction(a, 'travail') === null && a.argent === av + 65 && a.metier === 1, `${a.argent - av}`);
  ok('pas encore d\'echelon', R.suivreFilieres(a).length === 0 && a.echelons.metier === 0);
  a.metier = 19; a.jour = 2; a.heure = 8 * 60; a.cours = false; av = a.argent;
  R.faireUneAction(a, 'travail');
  const dits = R.suivreFilieres(a);
  ok('20 jours : en CDI, 75 euros', a.metier === 20 && a.echelons.metier === 1 && R.salaireDe(a) === 75 && dits.length === 1 && a.messages[0].de === 'banque');
  a.jour = 3; a.heure = 8 * 60; a.cours = false; av = a.argent; R.faireUneAction(a, 'travail');
  ok('la journee suivante paie 75', a.argent === av + 75);
  a.metier = 500; R.suivreFilieres(a);
  ok('au sommet : responsable, 120 euros', a.echelons.metier === R.METIERS.length - 1 && R.salaireDe(a) === 120);
  ok('le metier ne donne jamais de qualites', JSON.stringify(a.stats) === st);

  // le club : des seances avec le groupe, du lien, puis l'age et un podium
  const c = R.nouvelAthlete('C', 'modeste', 'polyvalent', null);
  c.evenement = null; c.seancesClub = 30; c.relations.club = 50;
  ok('sans club, pas d\'echelon', R.suivreFilieres(c).length === 0 && c.echelons.club === 0);
  const d = R.nouvelAthlete('D', 'modeste', 'polyvalent', null);
  d.evenement = null; d.club = 'quartier'; d.coach = 'dede'; d.chapitre = 'club'; d.seancesClub = 14; d.relations.club = 9;
  ok('14 seances : encore recrue', R.suivreFilieres(d).length === 0);
  R.faireLaSeance(d, 'lundi', 1, toujours(0.99));
  ok('une seance au club : +1 seance, +1 de lien', d.seancesClub === 15 && d.relations.club === 10);
  ok('15 seances et 10 de lien : membre du groupe', R.suivreFilieres(d).length === 1 && d.echelons.club === 1 && d.messages[0].de === 'club');
  d.jour = 1; d.heure = 18 * 60; d.faitAujourdhui = [];
  R.faireUneAction(d, 'discuter_club'); R.faireUneAction(d, 'discuter_club');
  ok('trainer avec le groupe : +3, une fois par jour', d.relations.club === 13, `${d.relations.club}`);
  d.seancesClub = 200; d.relations.club = 100; d.age = 14; d.palmares = [];
  let ad = d.argent; const sd = JSON.stringify(d.stats);
  R.suivreFilieres(d);
  ok('trop jeune pour encadrer : pilier, 50 euros', d.echelons.club === 2 && d.argent === ad + 50, `${d.echelons.club} ${d.argent - ad}`);
  d.age = 16; ad = d.argent; R.suivreFilieres(d);
  ok('16 ans sans podium : mentor, pas capitaine', d.echelons.club === 3 && d.argent === ad + 80);
  d.palmares = [{ s: 3, niveau: 1, epreuve: '100', place: 2, chrono: 12.1 }]; ad = d.argent; R.suivreFilieres(d);
  ok('un podium : capitaine, 150 euros', d.echelons.club === 4 && d.argent === ad + 150);
  d.relations.club = -50; R.suivreFilieres(d);
  ok('un echelon fete reste, meme si le lien retombe', d.echelons.club === 4);
  ok('le club ne donne jamais de qualites', JSON.stringify(d.stats) === sd);
}

titre('les classements');
{
  const a = R.nouvelAthlete('K', 'modeste', 'polyvalent', null);
  a.departement = '27';
  const dep = R.classement(a, '100', 'dep'), reg = R.classement(a, '100', 'region'), fr = R.classement(a, '100', 'france');
  ok('departement 40, region 150, France 600', dep.total === 40 && reg.total === 150 && fr.total === 600, `${dep.total} ${reg.total} ${fr.total}`);
  ok('la region contient le departement', dep.lignes.filter(l => !l.moi).every(l => reg.lignes.some(m => m.nom === l.nom && m.temps === l.temps)));
  ok('le meilleur de France va plus vite', fr.lignes[0].temps < dep.lignes[0].temps);
  ok('le nom des echelles', R.nomDeLEchelle(a, 'dep')[0] === 'Eure' && R.nomDeLEchelle(a, 'region')[0] === 'Normandie' && R.nomDeLEchelle(a, 'france')[0] === 'France');
  ok('pas de record : pas de rang en ville', R.tonRang(a) === null);
  let mono = true;
  for (const t of [9.9, 10.6, 11.2, 11.8, 12.5, 14]) {
    a.records = { '100': t };
    const r = R.ECHELLES.map(z => R.classement(a, '100', z).moi.rang);
    if (!(r[0] <= r[1] && r[1] <= r[2])) mono = false;
  }
  ok('ton rang ne baisse jamais en montant d\'echelle', mono);
  a.records = { '100': 11.8, '200': 30 };
  const t = R.tonRang(a);
  ok('ton rang : la meilleure epreuve au departement', t && t.e === '100' && t.rang === R.classement(a, '100').moi.rang && t.total === 40, JSON.stringify(t));
  const b = R.nouvelAthlete('K', 'modeste', 'polyvalent', null); b.departement = '13';
  ok('un autre departement : d\'autres athletes', R.classement(b, '100').lignes[0].nom + R.classement(b, '100').lignes[0].temps !== dep.lignes[0].nom + dep.lignes[0].temps);
  a.specialite = '200'; a.records = { '100': 11.0, '200': 30 };
  ok('le specialiste : son epreuve d\'abord', R.tonRang(a).e === '200');
}

titre('les vrais joueurs dans le classement');
{
  const a = R.nouvelAthlete('K', 'modeste', 'polyvalent', null);
  a.departement = '27'; a.records = { '100': 12.6 };
  const reels = [
    { nom: 'Vraie1', temps: 12.2, departement: '27', region: 'NOR' },
    { nom: 'Vraie2', temps: 13.5, departement: '27', region: 'NOR' },
    { nom: 'Rouen', temps: 12.0, departement: '76', region: 'NOR' },
    { nom: 'Marseille', temps: 11.9, departement: '13', region: 'PAC' },
  ];
  const dep = R.classement(a, '100', 'dep', reels.filter(r => r.departement === '27'));
  ok('deux joueurs de l\'Eure remplacent deux inventes : toujours 40', dep.total === 40 && dep.lignes.filter(l => l.joueur).length === 2);
  ok('un joueur est marque, a son chrono', dep.lignes.find(l => l.nom === 'Vraie1')?.joueur === true && dep.lignes.find(l => l.nom === 'Vraie1').temps === 12.2);
  const reg = R.classement(a, '100', 'region', reels.filter(r => r.region === 'NOR'));
  ok('la region : 150, avec ses trois joueurs', reg.total === 150 && reg.lignes.filter(l => l.joueur).length === 3);
  const fr = R.classement(a, '100', 'france', reels);
  ok('la France : 600, avec les quatre', fr.total === 600 && fr.lignes.filter(l => l.joueur).length === 4);
  ok('les inventes gardes au departement le restent a la region', dep.lignes.filter(l => !l.joueur && !l.moi).every(l => reg.lignes.some(m => m.nom === l.nom && m.temps === l.temps)));
  const beaucoup = Array.from({ length: 50 }, (_, i) => ({ nom: `J${i}`, temps: 12 + i / 10, departement: '27', region: 'NOR' }));
  const plein = R.classement(a, '100', 'dep', beaucoup);
  ok('plus de joueurs que de places : plus aucun invente', plein.total === 51 && plein.lignes.every(l => l.joueur || l.moi));
  const rapide = [{ nom: 'Rapide', temps: 10.5, departement: '27', region: 'NOR' }];
  const avec = R.tonRang(a, () => rapide), c = R.classement(a, '100', 'dep', rapide);
  ok('ton rang en ville compte les vrais joueurs', avec.rang === c.moi.rang && c.lignes[0].nom === 'Rapide' && avec.total === 40, `${avec.rang} / ${c.moi.rang}`);
}

titre('la cause de l\'humeur');
{
  const a = R.nouvelAthlete('H', 'modeste', 'polyvalent', null);
  a.prochaine = a.semaine + 3; a.moral = 70; a.fatigue = 40; a.besoins = { energie: 0, faim: 0, hygiene: 0, social: 40, plaisir: 34 };
  ok('fatigue 40 mais energie 0 : epuise, a cause de l\'energie', R.humeurDe(a) === 'epuise' && R.causeHumeur(a)[0] === 'énergie 0');
  a.fatigue = 80;
  ok('fatigue 80 : la fatigue d\'abord', R.causeHumeur(a)[0] === 'fatigue 80');
  a.fatigue = 10; a.besoins.energie = 80;
  ok('motive : le moral', R.humeurDe(a) === 'motive' && R.causeHumeur(a)[0] === 'moral 70');
  a.moral = 45;
  ok('calme : rien a expliquer', R.humeurDe(a) === 'calme' && R.causeHumeur(a) === null);
}

titre('epuise en plein jour');
{
  // la ville (CarriereAthlete, VieEnVille) : a 0 d'energie, dormir la nuit, une sieste le jour
  const a = R.nouvelAthlete('E', 'modeste', 'polyvalent', null);
  a.jour = 6; a.heure = 18 * 60; a.besoins = { energie: 0, faim: 0, hygiene: 0, social: 40, plaisir: 34 };
  ok('a 18 h, dormir est refuse', R.actionPossible(a, 'dormir') === 'heure');
  ok('la sieste, elle, est possible et sort de l\'epuisement', R.actionPossible(a, 'sieste') === null && (R.faireUneAction(a, 'sieste'), a.besoins.energie > 0) && a.heure === 19 * 60);
  a.heure = 22 * 60; a.besoins.energie = 0;
  ok('a 22 h, on dort', R.actionPossible(a, 'dormir') === null);
}

titre('les actus du telephone');
{
  const a = R.nouvelAthlete('N', 'modeste', 'polyvalent', null);
  a.evenement = null;
  ok('pour commencer : trois choses, aucune faite', R.troisChoses(a)?.length === 3 && R.troisChoses(a).every(x => !x.fait));
  ok('au debut, le fil est vide', R.filDActus(a).filter(x => x.genre !== 'rival').length === 0);
  const v = R.aVenir(a);
  ok('a venir : le championnat du niveau, au bon delai', v.some(r => r.quoi[0] === 'Compétition scolaire' && r.dans === a.prochaine - a.semaine));
  ok('pas de meeting avant la fin du scolaire', !v.some(r => r.quoi[0] === 'Meeting de club'));
  ok('a venir, du plus proche au plus lointain', v.every((r, i) => i === 0 || v[i - 1].dans <= r.dans));
  a.niveau = 1; a.palmares = [{ s: 3, niveau: 0, epreuve: '100', place: 2, chrono: 12.41 }]; a.records = { '100': 12.41 }; a.semaine = 4; a.seances = 3;
  const fil = R.filDActus(a);
  ok('le resultat, le record, le rang', fil.some(x => x.genre === 'resultat' && x.texte[0].includes('2e en 12.41')) && fil.some(x => x.genre === 'record') && fil.some(x => x.genre === 'rang'));
  ok('le plus recent d\'abord', fil.every((x, i) => i === 0 || fil[i - 1].s >= x.s));
  ok('premier du departement : « 1er », et l\'autre est derriere toi', R.classement(a, '100').moi.rang !== 1 || (fil.some(x => x.texte[0].includes('tu es 1er')) && fil.some(x => x.genre === 'rival' && x.texte[0].includes('derrière toi'))));
  ok('des le niveau 1 : les meetings du dimanche', R.aVenir(a).some(r => r.quoi[0] === 'Meeting de club'));
  ok('tout est fait : l\'aide disparait', R.troisChoses(a) === null);
  a.stats = { vitesse: 45, force: 45, technique: 45, endurance: 45 };
  ok('le niveau atteint : la rumeur de selection', R.filDActus(a).some(x => x.genre === 'rumeur'));
  ok('jamais deux fois la meme chose a la meme ouverture', JSON.stringify(R.filDActus(a)) === JSON.stringify(R.filDActus(a)));
}

console.log(e ? `\n${e} echec(s)\n` : '\nTout passe.\n');
process.exit(e ? 1 : 0);
