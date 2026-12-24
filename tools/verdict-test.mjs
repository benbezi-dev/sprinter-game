// Le gros plan sur la planche, verifie par ce qu'il doit dire (sauts-verdict.js).
//
//   node tools/verdict-test.mjs
//
// Il ne s'ouvre que lorsqu'il apprend quelque chose : un pied qui a mordu a l'appel, ou un tres bon saut parti loin de
// la planche. Et tout ce qu'il ecrit se recalcule : l'ecart du juge, le temps de trop, la marque « a la planche ».

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sauter, RAMENE_VISE, ANGLE_VISE, jugerPlanche } from '../src/game/longueur-jeu.js';
import { sauterTriple, ANGLES_VISES } from '../src/game/triple-jeu.js';
import { verdictDe, DEROULE, REJOUE, DEBUT_2D, instantRejoue, regleA, chiffreA, toucher, ELAN_REUSSI, SAUT_REUSSI } from '../src/game/sauts-verdict.js';

let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; };
const eg = (a, b, m) => { assert.equal(a, b, m); n++; };
const VMAX = 11.6, V = 10.4;
// (en longueur, c'est le jeu qui ecrit la raison du nul : contact(), longueur-course.js)
const saut = (o = {}) => { const r = sauter({ vElan: V, ecart: 0.03, angle: ANGLE_VISE, avance: RAMENE_VISE, ...o }); r.raison = r.mordu ? 'planche' : null; return r; };
const juger = (r, o = {}) => verdictDe({ r, plafond: VMAX, ...o });

// --- mordu
for (const cm of [1, 3, 4, 12, 24]) {
  const r = saut({ ecart: -cm / 100 }), v = juger(r);
  ok(r.mordu, `${cm} cm : mordu`);
  eg(v.sorte, 'mordu'); eg(v.cm, cm); eg(v.marque, null, 'un essai mordu n’a pas de marque');
  ok(Math.abs(v.ms - cm / 100 / V * 1000) < 1e-6, 'le temps de trop, a la vitesse de cet elan');
  ok(Math.abs(v.valait - saut({ ecart: 0 }).metres) < 0.011, `sans la faute : ${v.valait}`);
  eg(v.conseil, cm <= 5 ? 'presque' : 'mordu');
}
{
  const v = juger(saut({ ecart: -0.004 }));
  assert.deepEqual(chiffreA(v, DEROULE.fin), { n: 4, unite: 'mm' }); n++;
  ok(chiffreA(juger(saut({ ecart: -0.0002 })), 9).n >= 1, 'jamais « 0 » pour un essai nul');
}
// un mordu se montre meme rate : c'est la faute qu'on regarde, pas le saut
eg(juger(saut({ ecart: -0.03, avance: null, vElan: 7 })).sorte, 'mordu');
// sans pied d'appel (couru a travers, temps ecoule), rien a mesurer
eg(verdictDe({ r: { mordu: true, raison: 'traverse', ecart: null, vElan: V }, plafond: VMAX }), null);
eg(verdictDe({ r: null, plafond: VMAX }), null);

// --- loin
{
  const r = saut({ ecart: 0.65 }), v = juger(r);
  eg(v.sorte, 'loin'); eg(v.cm, 65); eg(v.conseil, 'loin'); eg(v.marque, r.metres);
  ok(Math.abs(v.valait - v.marque - 0.65) < 0.011, 'la planche lui aurait rendu ses 65 cm');
}
for (const ecart of [0, 0.05, 0.2, 0.3, 0.45]) { ok(jugerPlanche(ecart) !== 'loin'); eg(juger(saut({ ecart })), null, `a ${ecart} m, on ne lui dit rien`); }
eg(juger(saut({ ecart: 0.65, vElan: VMAX * ELAN_REUSSI - 0.2 })), null, 'elan moyen');
eg(juger(saut({ ecart: 0.65, vElan: VMAX * ELAN_REUSSI - 0.2 }), { transition: 2 }).sorte, 'loin', 'une transition parfaite est un tres bon elan');
eg(juger(saut({ ecart: 0.65, avance: null })), null, 'sans ramene');
eg(juger(saut({ ecart: 0.65, avance: 0.62 })), null, 'assis');
eg(juger(saut({ ecart: 0.65, angle: 38 })), null, 'angle manque');

// --- au triple
{
  const triple = (o = {}) => sauterTriple({ vElan: 10, ecart: 0.05, angles: ANGLES_VISES, avance: RAMENE_VISE, ...o });
  const jt = (r) => verdictDe({ epreuve: 'triple', r, plafond: 10.9 });
  eg(jt(triple({ ecart: -0.06 })).cm, 6);
  eg(jt(triple({ ecart: 0.7 })).sorte, 'loin');
  eg(jt(triple()), null);
  const casse = { ...triple({ ecart: 0.7 }), mordu: true, raison: 'rompu' };
  eg(jt(casse), null, 'un bond casse n’est pas une faute de planche');
}

// --- le deroule
let avant = -Infinity, regle = -1, chiffre = -1;
const v = juger(saut({ ecart: -0.17 }));
for (let t = 0; t <= DEROULE.fin; t += 1 / 120) {
  const f = instantRejoue(t), g = regleA(t), c = chiffreA(v, t).n;
  ok(f >= avant - 1e-9 && g >= regle && c >= chiffre, `rien ne recule (${t.toFixed(2)} s)`);
  avant = f; regle = g; chiffre = c;
}
eg(instantRejoue(0), REJOUE.avant); ok(Math.abs(instantRejoue(DEROULE.pied)) < 1e-9, 'le pied se pose a l’instant dit');
eg(chiffre, 17); eg(regleA(DEROULE.chiffre), 1);
ok(DEROULE.pied < DEROULE.pose && DEROULE.pose < DEROULE.regle && DEROULE.regle < DEROULE.chiffre && DEROULE.chiffre < DEROULE.conseil && DEROULE.conseil + 2 < DEROULE.fin, 'le temps de lire le conseil');
ok(DEBUT_2D < DEROULE.regle);
v.t = 0.5; eg(toucher(v), false); eg(v.t, DEROULE.chiffre, 'le premier toucher mene au chiffre'); eg(toucher(v), true, 'le second ferme');
ok(SAUT_REUSSI > 0.9 && SAUT_REUSSI < 1);

// --- les mots, dans les deux langues (le fichier se lit : il importe le moteur)
const mots = fs.readFileSync(new URL('../src/game/sauts-mots.js', import.meta.url), 'utf8');
for (const m of ['ralenti', 'apres', 'avant', 'ms', 'ms_1', 'ms_0', 'tard', 'tot', 'valait_mordu', 'valait_loin', 'c_presque', 'c_mordu', 'c_loin']) {
  const x = mots.match(new RegExp(`^\\s*planche_${m}:\\s*\\['([^']+)', '([^']+)'\\],$`, 'm'));
  ok(x && x[1] !== x[2], 'planche_' + m);
}
console.log(`gros plan sur la planche : ${n} verifications, tout est bon`);
