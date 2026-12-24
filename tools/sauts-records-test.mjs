// LA REGLE DES RECORDS DU MONDE A JUMPER (16/12/2026), verifiee sans le moteur :
// personne ne passe le record du monde masculin — ni le joueur, ni un
// adversaire, ni la barre — et le saut parfait tombe dessus ; les memoires
// d'avant la regle perdent leur record ; les plateaux convertis restent sous
// le record et gardent leur ordre.
//
//   node tools/sauts-records-test.mjs

import { STYLES_LONGUEUR, STYLES_TRIPLE } from '../src/game/sauts-profils.js';
import * as L from '../src/game/longueur-jeu.js';
import * as T from '../src/game/triple-jeu.js';
import { marque } from '../src/game/longueur.js';
import {
  nouveauConcours, aQui, inscrire, avancerJusquAuJoueur, choisirBarre, classement,
  RECORD_HAUTEUR, PLATEAU_RECORDS as PLATEAU_HAUTEUR_RECORDS, pesanteurDe, PESANTEUR,
} from '../src/game/hauteur-jeu.js';
import { cm } from '../src/game/hauteur.js';
import { REGLE_SAUTS, sousLaRegle } from '../src/game/sauts-records.js';
import { fusionnerProfils as fusionner } from '../src/game/profil-fusion.js';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = (t) => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);
let graine = 3;
const alea = () => (graine = (graine * 16807) % 2147483647) / 2147483647;

// La vitesse d'appel du joueur depasse son plafond d'elan d'environ 4,2 % au
// sommet d'une transition parfaite (mesure du 16/12, longueur-course.js) ; le
// vent le plus fort que le jeu tire est de 3,1 m/s (tirerVent).
const TRANSITION = 1.042, VENT_MAX = 3.1;

/** Le meilleur saut en longueur a cette vitesse : angle et ciseau cherches sur une grille. */
function longueurParfaite(v, vent, plafond = null) {
  let best = 0;
  for (let a = L.ANGLE_MIN; a <= L.ANGLE_MAX; a += 0.25) {
    for (const ciseau of [false, true]) {
      best = Math.max(best, L.sauter({ vElan: v, ecart: 0, angle: a, avance: L.RAMENE_VISE, ciseau, vent, plafond }).metres);
    }
  }
  return best;
}
/** Le meilleur triple saut a cette vitesse : les trois angles cherches autour des angles vises. */
function tripleParfait(v, vent, plafond = null) {
  let best = 0;
  const A = T.ANGLES_VISES;
  for (let d0 = -4; d0 <= 4; d0++) for (let d1 = -4; d1 <= 4; d1++) for (let d2 = -6; d2 <= 6; d2++) {
    const r = T.sauterTriple({ vElan: v, ecart: 0, angles: [A[0] + d0, A[1] + d1, A[2] + d2], poses: [0, 0], avance: L.RAMENE_VISE, vent, plafond });
    if (!r.mordu) best = Math.max(best, r.metres);
  }
  return best;
}

titre('LONGUEUR : 8,95 M, ET PAS UN CENTIMETRE DE PLUS');
{
  ok('le record est celui de Powell, 8,95', L.RECORD_LONGUEUR === 8.95);
  const parfait = longueurParfaite(L.VITESSE_ELAN_RECORDS * TRANSITION, VENT_MAX);
  ok(`le saut parfait, au vent le plus fort, tombe sur le record (${parfait.toFixed(3)} m)`,
     parfait > 8.85 && parfait < 8.95 + 0.03, parfait.toFixed(3));
  ok('sans vent, il reste en dessous', longueurParfaite(L.VITESSE_ELAN_RECORDS * TRANSITION, 0) < 8.95);
  const fort = longueurParfaite(11.6 * TRANSITION, VENT_MAX, L.RECORD_LONGUEUR);
  ok(`l'ancien elan, plafonne, s'arrete net au record (${fort.toFixed(3)} m)`, Math.abs(fort - 8.95) < 1e-9);
  ok('la marque d\'un saut au plafond est 8,95', marque(fort) === 8.95);
  let pire = 0;
  for (let etape = 0; etape < 6; etape++) for (let k = 0; k < 4000; k++) {
    for (const style of [null, ...STYLES_LONGUEUR]) pire = Math.max(pire, L.essaiAdversaire(9.4, etape, alea, style, L.RECORD_LONGUEUR).metres);
  }
  ok(`un adversaire hors normes reste sous le record (${pire.toFixed(3)} m)`, pire <= 8.95);
  const P = L.PLATEAU_RECORDS;
  ok('six plateaux convertis, tous sous le record', P.length === 6 && P.every(([a, b]) => a < b && b < 8.95));
  ok('qui montent d\'une etape a l\'autre', P.every((p, i) => i === 0 || (p[0] > P[i - 1][0] && p[1] > P[i - 1][1])));
  const c = L.nouveauConcours({ etape: 5, noms: ['A', 'B', 'C'], alea, plateau: P, plafond: L.RECORD_LONGUEUR });
  ok('le concours garde son plafond', c.plafond === 8.95);
}

titre('TRIPLE : 18,29 M');
{
  ok('le record est celui d\'Edwards, 18,29', T.RECORD_TRIPLE === 18.29);
  ok('la vitesse de la regle remplace celle de chaque etape',
     [0, 3, 5].every(et => T.vitesseTriple(et, true) === T.VITESSE_TRIPLE_RECORDS) && T.vitesseTriple(5) !== T.VITESSE_TRIPLE_RECORDS);
  const parfait = tripleParfait(T.VITESSE_TRIPLE_RECORDS * TRANSITION, VENT_MAX);
  ok(`le triple parfait, au vent le plus fort, tombe sur le record (${parfait.toFixed(3)} m)`,
     parfait > 18.15 && parfait < 18.29 + 0.05, parfait.toFixed(3));
  const fort = tripleParfait(11.6 * TRANSITION, VENT_MAX, T.RECORD_TRIPLE);
  ok(`l'elan intergalactique, plafonne, s'arrete au record (${fort.toFixed(3)} m)`, fort <= 18.29 + 1e-9 && fort > 18.2);
  let pire = 0;
  for (let etape = 0; etape < 6; etape++) for (let k = 0; k < 2000; k++) {
    for (const style of [null, ...STYLES_TRIPLE]) pire = Math.max(pire, T.essaiTripleAdversaire(19, etape, alea, style, T.RECORD_TRIPLE).metres);
  }
  ok(`un adversaire hors normes reste sous le record (${pire.toFixed(3)} m)`, pire <= 18.29);
  const P = T.PLATEAU_TRIPLE_RECORDS;
  ok('six plateaux convertis, tous sous le record', P.length === 6 && P.every(([a, b]) => a < b && b < 18.29));
  ok('le scolaire ne commence pas avant le sable (13,50 m)', P[0][0] >= 13.5);
}

titre('HAUTEUR : LA BARRE NE PASSE JAMAIS 2,45 M');
{
  ok('le record est celui de Sotomayor, 2,45', RECORD_HAUTEUR === 2.45);
  ok('la pesanteur de la station redevient celle de la Terre', pesanteurDe(5, true) === 9.81 && pesanteurDe(5) === PESANTEUR[5]);
  ok('les niveaux de la derniere etape restent sous le record',
     PLATEAU_HAUTEUR_RECORDS[5].niveaux[1] < 2.45 && PLATEAU_HAUTEUR_RECORDS[5].barres.every(h => h <= 2.45));
  // Le joueur franchit tout : la barre monte jusqu'au record, et le concours finit la.
  graine = 21;
  const c = nouveauConcours({ etape: 5, noms: ['Ana', 'Ben', 'Cy', 'Dee', 'Eli', 'Fox', 'Gus'], alea, joueur: 'TOI', records: true });
  ok('le concours porte le plafond', c.plafond === 2.45);
  let haut = 0, tours = 0;
  while (!c.fini && !c.partage && tours++ < 800) {
    avancerJusquAuJoueur(c, alea);
    haut = Math.max(haut, c.h);
    const i = aQui(c);
    if (i === null) break;
    if (c.libre) choisirBarre(c, 2.60);          // il demande plus haut que le record...
    haut = Math.max(haut, c.h);
    inscrire(c, i, 'o');
  }
  ok(`la barre n'est jamais montee au-dessus de 2,45 (${haut.toFixed(2)})`, cm(haut) <= 245, haut);
  ok('le concours finit', c.fini || !!c.partage);
  const moi = classement(c).find(l => l.joueur);
  ok(`le joueur finit sur le record, a egalite au plus (${moi.meilleur})`, moi.meilleur === 2.45 && moi.place === 1);
  // Sans la regle, rien ne change : la barre peut passer le record.
  const libre = nouveauConcours({ etape: 5, noms: ['Ana'], alea, joueur: 'TOI' });
  ok('sans la regle, pas de plafond', libre.plafond == null);
}

titre('LES RECORDS D\'AVANT LA REGLE');
{
  const avant = { debloque: 4, plusLoin: 5, pb: { m: 9.67, vent: 1.2 }, marques: [{ m: 9.67, etape: 5 }] };
  const lue = sousLaRegle(avant);
  ok('une memoire d\'avant garde ses etapes', lue.debloque === 4 && lue.plusLoin === 5);
  ok('mais perd son record et ses marques', lue.pb === null && lue.marques.length === 0 && lue.regle === REGLE_SAUTS);
  const neuve = { debloque: 4, plusLoin: 5, pb: { m: 8.1 }, marques: [{ m: 8.1, etape: 4 }], regle: REGLE_SAUTS };
  ok('une memoire sous la regle reste telle quelle', sousLaRegle(neuve) === neuve);
  // La synchronisation : le record d'un ancien appareil ne revient pas.
  const ici = { 'sprinter.longueur.v1': JSON.stringify(neuve) };
  const ancien = { 'sprinter.longueur.v1': JSON.stringify(avant) };
  const f = JSON.parse(fusionner(ici, ancien)['sprinter.longueur.v1']);
  ok(`la fusion garde le record d'aujourd'hui (${f.pb && f.pb.m})`, f.pb && f.pb.m === 8.1);
  ok('et les etapes les plus avancees des deux', f.debloque === 4 && f.plusLoin === 5);
  ok('sans marque d\'avant', f.marques.every(m => m.m <= 8.95));
  const f2 = JSON.parse(fusionner(ancien, { 'sprinter.longueur.v1': JSON.stringify({ ...avant, pb: { m: 7 } }) })['sprinter.longueur.v1']);
  ok('deux memoires d\'avant : la fusion ne touche a rien (la regle n\'est pas encore la)', f2.pb.m === 9.67);
}

console.log(e ? `\n   ${e} ECHEC(S).\n` : '\n   TOUT PASSE.\n');
process.exit(e ? 1 : 0);
