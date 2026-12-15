import assert from 'node:assert/strict';
import { concours, entrer, jouer, quitter, echeance } from '../src/concours-sauts.js';

function salle(n, tournoi = true, ep = 'longueur') {
  const s = concours('ABC123', ep, n, tournoi, 1000);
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
const s = salle(16);
for (const n of [16, 8, 7, 6, 5, 4, 3, 2]) {
  assert.equal(actifs(s).length, n);
  assert.equal(s.essai, 1);
  assert.ok(actifs(s).every(j => j.marques.length === 0));
  manche(s);
  if (s.manche === 2) assert.equal(jouer(s, s.joueurs[8], note(s, 800), s.depart + 1), false);
}
assert.equal(s.phase, 'fin');
assert.equal(s.manche, 8);
assert.deepEqual(s.joueurs.map(j => j.place), Array.from({ length: 16 }, (_, i) => i + 1));

// En dessous de 16, la règle du tournoi classique s'applique dès la première manche.
for (let n = 3; n < 16; n++) {
  const classique = salle(n);
  manche(classique);
  assert.equal(actifs(classique).length, n - 1);
  assert.equal(classique.joueurs[n - 1].place, n);
}

// Les places se décident sur la manche en cours, y compris à la finale.
const inverse = salle(16);
manche(inverse);
manche(inverse, id => 800 + id);
assert.equal(inverse.joueurs[0].place, 8);
assert.equal(inverse.joueurs[7].place, null);
const finale = salle(3);
manche(finale);
manche(finale, () => 805);
assert.deepEqual(finale.barrage, ['1', '2']);
essai(finale, id => 790 + id);
assert.equal(finale.phase, 'fin');
assert.equal(finale.joueurs[1].place, 1);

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
assert.equal(jouer(duo, j, note(duo, 2500), duo.depart), false);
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
const absent = salle(3);
absent.joueurs[0].absent = 12000;
echeance(absent, 12000);
assert.equal(absent.joueurs[0].forfait, true);
echeance(absent, absent.limite);
assert.equal(absent.essai, 2);
assert.deepEqual(absent.joueurs[1].marques, [0]);
console.log('OK · 16 → 8 → 7 → 6 → 5 → 4 → 3 → 2 → vainqueur, ex æquo, barrages, forfaits, duo et concours libre');
