// La course se ferme quand le dernier coureur invente passe la ligne, meme si le minuteur sonne un peu trop tot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SalleChampionnat } from '../src/salle-championnat.js';

test('un minuteur en avance de deux millisecondes ferme quand meme la course', () => {
  const vrai = Date.now; let t = 1_800_000_000_000; Date.now = () => t;
  try {
    const s = new SalleChampionnat({}, {});
    const poses = [];
    s.plus_tard = (ms, f) => { poses.push({ a: t + ms, f }); };
    let fermees = 0; s.terminer = () => { fermees++; s.phase = 'terminee'; };
    // le joueur est disqualifie : plus aucune arrivee ne viendra relancer le verdict
    s.coureurs.set('moi', { cle: 'moi', statut: 'dq', motif: 'faux_depart', fin: null });
    for (const [cle, ms] of [['a', 7011], ['b', 7346]]) s.coureurs.set(cle, { cle, fictif: true, statut: 'engage', fin: ms, cible: ms });
    s.phase = 'appel'; s.departN = 2;
    s.coupDePistolet(2);
    assert.equal(fermees, 0, 'pas avant que le dernier soit arrive');
    const verdict = poses.sort((x, y) => x.a - y.a)[0];
    t = verdict.a - 2;
    verdict.f();
    assert.equal(fermees, 1);
  } finally { Date.now = vrai; }
});
