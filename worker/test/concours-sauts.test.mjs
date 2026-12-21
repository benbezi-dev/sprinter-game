import assert from 'node:assert/strict';
import { concours, entrer, jouer, quitter, echeance } from '../src/concours-sauts.js';

function salle(n, tournoi = true, ep = 'longueur', test = true, ancienne = false) {
  const s = concours('ABC123', ep, n, tournoi, 1000, test);
  if (ancienne) s.mini = false;   // (une salle ouverte avant le 21/12 garde l'ancienne regle)
  for (let i = 0; i < n; i++) {
    const j = entrer(s, 'Joueur' + i);
    assert.ok(jouer(s, j, { t: 'pret', pret: true }, 2000));
  }
  assert.equal(s.phase, 'jeu');
  assert.equal(entrer(s, 'Intrus'), null);
  return s;
}
const actifs = s => s.joueurs.filter(j => j.place === null);
const note = (s, cm) => ({ t: 'essai', manche: s.manche, essai: s.essai, cm });
function essai(s, score) {
  const { manche, essai, depart, barrage } = s;
  for (const j of actifs(s)) {
    if (barrage.length && !barrage.includes(j.id)) continue;
    assert.ok(jouer(s, j, { t: 'essai', manche, essai, cm: score(+j.id, essai) }, depart + 5000));
  }
}
function manche(s, score = i => 820 - i) {
  for (let i = 0; i < 3; i++) essai(s, score);
}
for (const n of [1, 17, 3.5]) assert.equal(concours('ABCD12', 'longueur', n, true, 0), null);
assert.equal(concours('ABCD12', '100', 2, false, 0), null);
// Le mini-championnat : 16 → 8 en qualifications, puis la finale classe tout le monde.
const s = salle(16);
assert.equal(s.qualifies, 8);
manche(s);
assert.equal(actifs(s).length, 8);
assert.equal(s.manche, 2);
assert.equal(s.essai, 1);
assert.ok(actifs(s).every(j => j.marques.length === 0));
assert.equal(jouer(s, s.joueurs[8], note(s, 800), s.depart + 1), false);
manche(s);
assert.equal(s.phase, 'fin');
assert.equal(s.manche, 2);
assert.deepEqual(s.joueurs.map(j => j.place), Array.from({ length: 16 }, (_, i) => i + 1));

// Moins de 16 : la moitié passe (arrondie au-dessus), huit au plus, puis la finale.
for (let n = 3; n < 16; n++) {
  const t = salle(n);
  manche(t);
  const q = Math.min(8, Math.ceil(n / 2));
  assert.equal(actifs(t).length, q, 'qualifiés à ' + n);
  assert.equal(t.joueurs[n - 1].place, n);
  manche(t);
  assert.equal(t.phase, 'fin', 'finale à ' + n);
  assert.deepEqual(t.joueurs.map(j => j.place), Array.from({ length: n }, (_, i) => i + 1));
}

// Les places de la finale se décident sur la finale, pas sur les qualifications.
const inverse = salle(16);
manche(inverse);
manche(inverse, id => 800 + id);
assert.equal(inverse.joueurs[0].place, 8);
assert.equal(inverse.joueurs[7].place, 1);
// Des ex aequo pour le titre rejouent ; les autres places se partagent.
const finale = salle(3);
manche(finale);
manche(finale, () => 805);
assert.deepEqual(finale.barrage, ['1', '2']);
essai(finale, id => 790 + id);
assert.equal(finale.phase, 'fin');
assert.equal(finale.joueurs[1].place, 1);
assert.equal(finale.joueurs[0].place, 2);

const egal = salle(16);
manche(egal, id => id === 9 ? 812 : 820 - id);
assert.deepEqual(egal.barrage, ['8','9']);
assert.equal(jouer(egal, egal.joueurs[0], note(egal, 900), egal.depart + 1), false);
essai(egal, () => 810);
essai(egal, id => 800 + id);
assert.deepEqual(actifs(egal).map(j => j.id), ['1','2','3','4','5','6','7','9']);
const tri = salle(16);
manche(tri, (id, i) => id === 8 || id === 9 ? [812, 801, 790 + id][i - 1] : 820 - id);
assert.equal(tri.joueurs[7].place, 9);
assert.equal(tri.barrage.length, 0);

const duo = salle(2, true, 'triple');
assert.equal(duo.tournoi, false);
const j = duo.joueurs[0];
assert.equal(jouer(duo, j, note(duo, 1500), duo.depart - 1), false);
assert.equal(jouer(duo, j, note(duo, 1500), duo.depart - 100), false);
const message = note(duo, 1560);
assert.ok(jouer(duo, j, message, duo.depart + 5000));
assert.equal(jouer(duo, j, message, duo.depart + 5100), false);
assert.ok(jouer(duo, duo.joueurs[1], note(duo, 1590), duo.depart + 5200));
assert.equal(jouer(duo, j, message, duo.depart + 100), false);
assert.equal(entrer(duo, j.nom), j);
essai(duo, id => id === 1 ? 1626 : 0);
essai(duo, () => 0);
assert.equal(j.place, 1);
assert.equal(duo.phase, 'fin');

const normal = salle(16, false);
manche(normal);
assert.equal(normal.phase, 'fin');
const forfait = salle(16);
quitter(forfait, forfait.joueurs[0], forfait.depart);
manche(forfait);
assert.equal(actifs(forfait).length, 8);
// Au-delà du record du monde, l'essai compte au record, il n'est plus perdu.
const fort = salle(2, false);
assert.ok(jouer(fort, fort.joueurs[0], note(fort, 1044), fort.depart + 10));
assert.deepEqual(fort.joueurs[0].marques, [895]);
// Un troisième essai en retard vaut zéro, sans forfait.
const lent = salle(4, false);
essai(lent, id => id === 1 ? 850 : 800); essai(lent, () => 810);
for (const j of lent.joueurs.slice(1)) assert.ok(jouer(lent, j, note(lent, 790), lent.depart + 10));
echeance(lent, lent.limite);
assert.equal(lent.phase, 'fin');
assert.equal(lent.joueurs[0].forfait, false);
assert.deepEqual(lent.joueurs[0].marques, [850, 810, 0]);
assert.equal(lent.joueurs[0].place, 1);
// Le mini-championnat est ouvert au public (21/12) : une salle publique le joue.
assert.equal(salle(16, true, 'longueur', false).mini, true);
// Une salle ouverte avant l'ouverture garde l'ancienne regle.
const ancien = salle(16, true, 'longueur', false, true);
assert.equal(ancien.mini, false);
for (const n of [16, 8, 7, 6, 5, 4, 3, 2]) { assert.equal(actifs(ancien).length, n); manche(ancien); }
assert.equal(ancien.phase, 'fin');
assert.equal(ancien.manche, 8);
const ancienFort = salle(2, false, 'longueur', false, true);
assert.equal(jouer(ancienFort, ancienFort.joueurs[0], note(ancienFort, 1044), ancienFort.depart + 10), false);
const absent = salle(3);
absent.joueurs[0].absent = 12000;
echeance(absent, 12000);
assert.equal(absent.joueurs[0].forfait, true);
echeance(absent, absent.limite);
assert.equal(absent.essai, 2);
assert.deepEqual(absent.joueurs[1].marques, [0]);
console.log('OK · mini-championnat 16 → 8 → finale, ex æquo, barrages, forfaits, retard, plafond, duo et concours libre');
