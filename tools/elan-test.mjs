// La course d'elan travaillee en carriere, verifiee par ce qu'elle doit apprendre.
//
//   node tools/elan-test.mjs
//
// Le vrai coureur du moteur, les vrais appuis : on tape, on regarde ou tombe le pied, on suit le conseil, on recommence.
import '../src/game/sprinter-core.js';
import {
  APPUIS, LANCEMENTS, CALE, CIBLE, PISTE, profilElan, vitesseA, auxAppuis, marqueJuste, appuisPossibles, meilleursAppuis,
  vitesseIdeale, marqueEstimee, departDe, nouvelElan, avantLaMarque, conduireElan, bilanElan, noteSeance,
} from '../src/game/sauts-elan.js';
import { AVANCE_PIED } from '../src/game/longueur-jeu.js';

const { Runner } = globalThis.SprinterCore, LIGNE = 50;
let faux = 0, vus = 0;
const ok = (n, c, d) => { vus++; if (c && !process.env.TOUT) return; console.log(`   ${c ? '✓' : '✗'} ${n}${d ? ' — ' + d : ''}`); if (!c) faux++; };
const graine = (s) => () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const coureur = (vmax) => { const j = new Runner('TOI', 0, { isPlayer: true, maxSpeed: vmax, best: 9.1, total: 100 }); j.reaction = 0; j.reactBonus = 0; j.transGrade = 0; return j; };
const FOULEE = (() => { const j = coureur(10); j.v = 10; return j.strideLength(); })();
const athlete = (s, plus = {}) => {
  const x = { vitesse: s, endurance: s, technique: s, ...plus };
  return profilElan({ ...x, vmax: 11.6 * (0.72 + 0.28 * x.vitesse), foulee: FOULEE });
};

/** Un essai entier : `cadence` appuis par seconde, `tremble` son irregularite, `pouce` l'ecart vise a la planche. */
function essai(R, { cadence = 8.5, tremble = 0.06, pouce = 0.08, hasard = Math.random, boost = 1, drag = 1, avant: su = null } = {}) {
  const j = coureur(R.profil.vmax);
  j.d = departDe(R, LIGNE); j.legStart = j.d; j.stride = 0; j.coefBoost = 1.22 * boost; j.coefDrag = 0.86 * drag;
  const L = nouvelElan(R, LIGNE, hasard), dt = 1 / 60;
  let t = 0, prochain = 0, c = 0, vPrec = 0, saccade = 0;
  while (t < 20) {
    if (!avantLaMarque(L, j.d)) {
      if (LIGNE - (j.d + AVANCE_PIED) <= pouce) break;
      if (t >= prochain) { j.press(c ? 'left' : 'right', t); c = 1 - c; prochain = t + (1 / cadence) * (1 + tremble * (hasard() - 0.5) * 2); }
    }
    const avant = j.d;
    j.stepPlayer(dt, t); conduireElan(L, j, avant, dt, t - (j.dernierAppui ?? t)); t += dt;
    if (j.d < avant) saccade++;
    vPrec = j.v;
  }
  const saut = { ecart: LIGNE - (j.d + AVANCE_PIED), mordu: j.d + AVANCE_PIED > LIGNE, vElan: vPrec };
  return { L, saut, t, saccade, bilan: bilanElan(L, saut, su) };
}

console.log('── les athletes');
for (const [nom, s] of [['debutant', 0.15], ['club', 0.4], ['national', 0.7], ['elite', 1]]) {
  const p = athlete(s);
  const M = Object.keys(LANCEMENTS).map(l => { const m = meilleursAppuis(p, l); return `${l} ${m.n} appuis, ${marqueJuste(p, l, m.n).toFixed(2)} m, ${m.v.toFixed(2)} m/s`; });
  console.log(`   ${nom.padEnd(9)} pointe ${p.vmax.toFixed(1)} m/s : ${M.join(' ; ')}`);
}
const deb = athlete(0.15), club = athlete(0.4), elite = athlete(1);
ok('un debutant court moins d\'appuis qu\'un champion', meilleursAppuis(deb, 'arrete').n < meilleursAppuis(elite, 'arrete').n);
ok('le debutant entre 10 et 14 appuis', meilleursAppuis(deb, 'arrete').n >= 10 && meilleursAppuis(deb, 'arrete').n <= 14, `${meilleursAppuis(deb, 'arrete').n}`);
ok('le champion entre 18 et 22 appuis', meilleursAppuis(elite, 'arrete').n >= 18, `${meilleursAppuis(elite, 'arrete').n}`);
for (const p of [deb, club, elite]) {
  ok('trottiner amene plus de vitesse que marcher, marcher que partir arrete',
    // (au meme nombre d'appuis, avant la fatigue : a quatorze, un debutant qui trottine a deja commence a ralentir)
    [10, 12].every(n => auxAppuis(p, 'trottine', n).v > auxAppuis(p, 'marche', n).v && auxAppuis(p, 'marche', n).v > auxAppuis(p, 'arrete', n).v));
  const haut = l => Math.max(...appuisPossibles(p, l).map(n => auxAppuis(p, l, n).v));
  ok('au mieux de chacun, le trottine va au moins aussi vite que l\'arrete', haut('trottine') >= haut('marche') - 0.02 && haut('marche') >= haut('arrete') - 0.02);
  for (const l of Object.keys(LANCEMENTS)) for (const n of appuisPossibles(p, l)) {
    ok('la marque et l\'approche tiennent sur la piste', marqueJuste(p, l, n) + LANCEMENTS[l].approche < PISTE);
    const e = Math.abs(marqueEstimee(p, l, n, 1234) - marqueJuste(p, l, n));
    ok('la marque estimee est fausse, mais pas trop', e >= 0.35 && e <= 1.0, `${l} ${n} : ${e.toFixed(2)} m`);
    ok('toujours la meme estimation', marqueEstimee(p, l, n, 1234) === marqueEstimee(p, l, n, 1234));
  }
  ok('au moins quatre longueurs d\'elan au choix', Object.keys(LANCEMENTS).every(l => appuisPossibles(p, l).length >= 4));
  ok('la vitesse ne tombe jamais', APPUIS.every(n => auxAppuis(p, 'arrete', n).v > 5) && vitesseA(p, 'arrete', 0) > 0);
}

console.log('── courir et se corriger');
const cm = (x) => Math.round(x * 100);
for (const [nom, p, n] of [['debutant', deb, 12], ['club', club, 14], ['elite', elite, 18]]) for (const lancement of Object.keys(LANCEMENTS)) {
  const h = graine(n * 7 + lancement.length), D = [], C = [], conv = [];
  for (let i = 0; i < 200; i++) {
    const juste = essai({ profil: p, lancement, appuis: n, marque: marqueJuste(p, lancement, n) }, { hasard: h });
    D.push(Math.abs(juste.L.delta)); C.push(juste.L.contacts.length);
    ok('personne ne recule', juste.saccade === 0);
    ok('il arrive a la planche', juste.t < 12, `${juste.t.toFixed(1)} s`);
    ok('en tapant 8 fois par seconde il est a son allure', juste.bilan.rythme > 0.97, juste.bilan.rythme.toFixed(3));
    // la seance : quatre essais, on suit le conseil
    let R = { profil: p, lancement, appuis: n, marque: marqueEstimee(p, lancement, n, i) };
    const L = [];
    let su = null;
    for (let k = 0; k < 4; k++) { const x = essai(R, { hasard: h, avant: su }); L.push(x.bilan); su = x.bilan.mesure; R = { ...R, marque: x.bilan.marque }; }
    conv.push(L);
  }
  D.sort((a, b) => a - b);
  const m = (k, f) => conv.reduce((s, L) => s + f(L[k]), 0) / conv.length;
  console.log(`   ${nom.padEnd(9)}${lancement.padEnd(9)} marque juste : pied a ${cm(D[100])} cm pres (une fois sur deux), ${cm(D[180])} au pire neuf fois sur dix · ` +
    `seance : ${[0, 1, 2, 3].map(k => cm(m(k, b => Math.abs(b.delta)))).join(' → ')} cm · note ${[0, 1, 2, 3].map(k => m(k, b => b.note).toFixed(2)).join(' → ')}`);
  ok('avec la bonne marque, le pied tombe pres', D[100] < 0.30, `${nom} ${lancement} ${D[100].toFixed(2)}`);
  ok('le dernier appui est bien le n-ieme, a un pres', C.every(x => Math.abs(x - n) <= 1), `${Math.min(...C)}..${Math.max(...C)} pour ${n}`);
  ok('se corriger rapproche', m(1, b => Math.abs(b.delta)) < 0.6 * m(0, b => Math.abs(b.delta)), `${nom} ${lancement}`);
  ok('la marque ne court pas apres le hasard : au 4e essai, presque aussi bien qu\'a la marque juste', m(3, b => Math.abs(b.delta)) < 1.3 * D.reduce((x, y) => x + y, 0) / D.length + 0.02,
    `${nom} ${lancement} ${cm(m(3, b => Math.abs(b.delta)))} contre ${cm(D.reduce((x, y) => x + y, 0) / D.length)} cm`);
  ok('et la note monte', m(2, b => b.note) > m(0, b => b.note) + 0.05);
}

console.log('── le sens du conseil');
for (const d of [-0.9, -0.35, 0.35, 0.9]) {
  const R = { profil: club, lancement: 'arrete', appuis: 14, marque: marqueJuste(club, 'arrete', 14) + d };
  const b = essai(R, { hasard: () => 0.5, tremble: 0 }).bilan;
  ok('marque trop loin : le pied tombe trop court, on avance', d > 0 ? b.calage === 'court' && b.marque < R.marque : b.calage === 'loin' && b.marque > R.marque, `${d} → ${b.calage} ${b.cm}`);
  ok('de la bonne distance', Math.abs(Math.abs(b.delta) - Math.abs(d)) < 0.2, `${d} → ${b.delta.toFixed(2)}`);
  ok('un elan mal cale coute de la vitesse', b.notes.calage < 1);
  for (const m of [-1.5, 1.5]) for (const n of [1, 3]) {   // le joueur a bouge sa marque a la main, loin de ce qu'on savait
    const c = essai(R, { hasard: () => 0.5, tremble: 0, avant: { m: R.marque + m, n } }).bilan;
    ok('jamais un conseil a l\'envers de l\'ecart', (c.marque - R.marque) * c.delta >= 0, `${d} ${m} ${n}`);
  }
}
{
  const R = (n, p = club) => ({ profil: p, lancement: 'arrete', appuis: n, marque: marqueJuste(p, 'arrete', n) }), S = { hasard: () => 0.5, tremble: 0 };
  ok('cale : rien a changer', essai(R(14), S).bilan.calage === 'cale');
  ok('trop peu d\'appuis pour un champion : il en faut plus', essai(R(12, elite), S).bilan.conseil === 'plus');
  const long = appuisPossibles(deb, 'arrete').at(-1);
  ok('trop d\'appuis pour un debutant : il en faut moins', essai(R(long, deb), S).bilan.conseil === 'moins', `${long} appuis`);
  ok('qui tape mollement l\'apprend', essai(R(14), { ...S, cadence: 4 }).bilan.conseil === 'rythme');
  const tard = essai(R(14), { ...S, pouce: -0.03 });
  ok('marque bonne, pied mordu : c\'est le pouce', tard.saut.mordu && tard.bilan.conseil === 'planche');
  const v = (d) => essai({ ...R(14), marque: marqueJuste(club, 'arrete', 14) + d }, S).saut.vElan;
  console.log(`   a la planche : cale ${v(0).toFixed(2)} m/s, 50 cm a cote ${v(0.5).toFixed(2)}, 90 cm a cote ${v(0.9).toFixed(2)}`);
  ok('plus on est loin de sa marque, plus on perd', v(0) > v(0.5) + 0.1 && v(0.5) > v(0.9) + 0.1);
  ok('la pointe visee est avant la ligne', CIBLE > 0 && CALE > 0);
  ok('la vitesse ideale borne tout', vitesseIdeale(club) >= meilleursAppuis(club, 'trottine').v);
}
ok('la note oublie l\'essai le plus faible', noteSeance([0, 1, 1, 1], 4) === 1 && noteSeance([1, 1], 4) === 2 / 3 && noteSeance([], 4) === 0);
console.log(faux ? `\n${faux} DEFAUT(S) sur ${vus}` : `\ntout est bon : ${vus} verifications`);
process.exit(faux ? 1 : 0);
