// Le ramene, commun a la longueur et au triple saut, verifie par ce qu'il doit
// produire.
//
//   node tools/ramene-test.mjs
//
// Ce qu'on verifie : le ramene sur deux pieds n'a pas bouge d'un centimetre ;
// le decale reussi gagne cinq a dix centimetres, et rate, il recule la marque
// sur les fesses ou sur une main ; le juge prend toujours la trace la plus
// proche de la planche ; au triple saut, le ramene n'existe qu'au dernier bond ;
// les quatre temps se suivent dans l'ordre et au bon moment.

import {
  RAMENE, SOUS_PHASES, jugerRamene, receptionRamene, estDecale, marqueLaPlusProche, empreinteDe,
  rameneOuvert, sousPhaseVol, sousPhaseReception, toleranceRamene,
} from '../src/game/sauts-ramene.js';
import { sauter, RAMENE_VISE, RECEPTION, ANGLE_VISE, DISTANCE_ENVOL, vol } from '../src/game/longueur-jeu.js';
import { sauterTriple, ANGLES_VISES } from '../src/game/triple-jeu.js';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);
const pres = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const cm = (m) => `${(m * 100).toFixed(1)} cm`;

const V = RAMENE.fenetre.vise, D = RAMENE.decale, M = RAMENE.marques;
const decale = (D.simultane + D.max) / 2;   // un decalage franchement decale

/* ------------------------------------------------------------------------ */
titre('Le ramene sur deux pieds : rien n\'a bouge');

ok('les gains de la note sont ceux d\'avant (0,55 / 0,45 / 0,05 / 0,08 / -0,30)',
  RECEPTION.parfait === 0.55 && RECEPTION.bon === 0.45 && RECEPTION.sans === 0.05
  && RECEPTION.plancherTard === 0.08 && RECEPTION.plancherTot === -0.30);
ok('les noms d\'avant restent exportes par longueur-jeu.js', RAMENE_VISE === V);
{
  // L'ancienne note, reecrite telle qu'elle etait, pour comparer.
  const ancienne = (avance, ciseau) => {
    if (avance == null) return { note: 'sans', gain: 0.05 };
    const tol = 0.07 * (ciseau ? 1.4 : 1), x = avance - 0.30;
    if (Math.abs(x) <= tol * 0.5) return { note: 'parfait', gain: 0.55 };
    if (Math.abs(x) <= tol) return { note: 'bon', gain: 0.45 };
    if (x > 0) { const g = Math.max(-0.30, 0.45 - (x - tol) * 3.0); return { note: g < 0 ? 'assis' : 'tot', gain: g }; }
    return { note: 'tard', gain: Math.max(0.08, 0.45 - (-x - tol) * 1.6) };
  };
  let pareil = true, mesure = true;
  for (const ciseau of [false, true]) {
    for (let a = 0; a <= 0.9; a += 0.005) {
      const o = ancienne(a, ciseau), n = jugerRamene(a, ciseau), r = receptionRamene({ avance: a, ciseau });
      if (o.note !== n.note || !pres(o.gain, n.gain)) pareil = false;
      if (!pres(r.gain, o.gain) || r.variante !== 'deux') mesure = false;
    }
  }
  ok('la note est la meme sur toute la fenetre, avec ou sans ciseau', pareil);
  ok('sur deux pieds, la marque mesuree tombe la ou elle tombait', mesure);
}
{
  const assis = receptionRamene({ avance: V + 0.40 });
  ok('assis en arriere : on mesure aux fesses, talons 45 cm devant',
    assis.note === 'assis' && assis.marque === 'fesses' && assis.chute === 'arriere' && pres(assis.talons, M.fesses));
  const bon = receptionRamene({ avance: V });
  ok('ramene juste : on mesure aux talons', bon.marque === 'talons' && bon.talons === 0 && bon.chute === null);
}
{
  // sauter() sans decalage : la meme marque qu'avant, au millimetre.
  let pareil = true;
  for (const v of [8, 9.5, 11]) for (const angle of [15, 21, 27]) for (const avance of [null, 0.1, 0.3, 0.6]) {
    const r = sauter({ vElan: v, ecart: 0.05, angle, avance });
    const attendu = Math.max(0.5, DISTANCE_ENVOL + vol(v, angle).longueur + jugerRamene(avance).gain - 0.05);
    if (!pres(r.metres, attendu)) pareil = false;
  }
  ok('sauter() sans decalage rend la marque d\'avant', pareil);
}

/* ------------------------------------------------------------------------ */
titre('Les deux pouces : ensemble ou decales');

ok('pouces ensemble : deux pieds', !estDecale(0) && !estDecale(D.simultane));
ok('pouces decales : le decale', estDecale(D.simultane + 0.01) && estDecale(D.max));
ok('premier pouce tenu depuis longtemps : deux pieds, comme avant', !estDecale(D.max + 0.05) && !estDecale(null));
ok('sans ramene, pas de decale qui tienne',
  receptionRamene({ avance: null, decalage: decale }).variante === 'deux');

/* ------------------------------------------------------------------------ */
titre('Le decale reussi : cinq a dix centimetres');

const juste = { avance: V, angle: ANGLE_VISE, angleVise: ANGLE_VISE, axe: true, decalage: decale };
{
  const r = receptionRamene(juste);
  ok(`tout parfait : +${cm(r.bonus)}, le maximum`, r.variante === 'decale' && pres(r.bonus, D.bonus[1]) && !r.chute);
  ok('on mesure au talon de derriere ; celui de devant le precede de 16 cm',
    r.marque === 'talons' && r.talons === 0 && pres(r.avancePied, D.avancePied));
  const a = receptionRamene({ avance: V });
  ok('le gain s\'ajoute exactement a celui des deux pieds', pres(r.gain, a.gain + r.bonus));
}
{
  let dedans = true, lo = Infinity, hi = -Infinity;
  const tol = toleranceRamene(false);
  for (let x = -tol; x <= tol; x += tol / 20) {
    for (let da = -D.impulsion; da <= D.impulsion; da += D.impulsion / 10) {
      const r = receptionRamene({ ...juste, avance: V + x, angle: ANGLE_VISE + da });
      if (r.chute) { dedans = false; continue; }
      lo = Math.min(lo, r.bonus); hi = Math.max(hi, r.bonus);
      if (r.bonus < D.bonus[0] - 1e-9 || r.bonus > D.bonus[1] + 1e-9) dedans = false;
    }
  }
  ok(`dans toute la fenetre reussie, le bonus reste entre 5 et 10 cm (${cm(lo)} a ${cm(hi)})`, dedans);
  const centre = receptionRamene(juste).bonus;
  const bord = receptionRamene({ ...juste, avance: V + tol * 0.9, angle: ANGLE_VISE + 2.5 }).bonus;
  ok('plus le geste est juste, plus il rapporte', centre > bord);
}
{
  const r = sauter({ vElan: 11, ecart: 0.05, angle: ANGLE_VISE, avance: V, decalage: decale });
  const a = sauter({ vElan: 11, ecart: 0.05, angle: ANGLE_VISE, avance: V });
  ok(`sauter() : le decale reussi ajoute ${cm(r.metres - a.metres)} a la marque`,
    pres(r.metres - a.metres, r.bonus) && r.bonus >= D.bonus[0] && r.variante === 'decale');
}

/* ------------------------------------------------------------------------ */
titre('Le decale rate : la chute, et la marque qui recule');

{
  const tol = toleranceRamene(false);
  const tot = receptionRamene({ ...juste, avance: V + tol + 0.03 });
  const totA = receptionRamene({ avance: V + tol + 0.03 });
  ok(`trop tot : en arriere, mesure aux fesses (${cm(tot.gain - totA.gain)})`,
    tot.chute === 'arriere' && tot.marque === 'fesses' && pres(tot.gain, totA.gain - M.fesses));
  const tard = receptionRamene({ ...juste, avance: V - tol - 0.03 });
  const tardA = receptionRamene({ avance: V - tol - 0.03 });
  ok(`trop tard : de cote, une main derriere les talons (${cm(tard.gain - tardA.gain)})`,
    tard.chute === 'cote' && tard.marque === 'main' && pres(tard.gain, tardA.gain - M.main));
  const angle = receptionRamene({ ...juste, angle: ANGLE_VISE + D.impulsion + 1 });
  ok('impulsion hors de la tolerance, ramene parfait : de cote', angle.chute === 'cote' && angle.marque === 'main');
  const axe = receptionRamene({ ...juste, axe: false });
  ok('appel hors de l\'axe : de cote', axe.chute === 'cote');
  const loin = sauter({ vElan: 11, ecart: 0.70, angle: ANGLE_VISE, avance: V, decalage: decale });
  ok('sauter() : un appel loin de la planche fait tomber le decale', loin.planche === 'loin' && loin.chute === 'cote');
  ok('une chute coute toujours plus que ce que le decale peut rapporter', M.main > D.bonus[1] && M.fesses > D.bonus[1]);
}

/* ------------------------------------------------------------------------ */
titre('La mesure : la trace la plus proche de la planche');

ok('marqueLaPlusProche prend la plus petite',
  marqueLaPlusProche({ talons: 0.5, main: 0.2, fesses: 0.3 }).nom === 'main');
{
  let toujours = true;
  for (let a = 0; a <= 0.8; a += 0.01) for (const dec of [null, decale]) for (const axe of [true, false]) {
    const r = receptionRamene({ avance: a, decalage: dec, angle: ANGLE_VISE, angleVise: ANGLE_VISE, axe });
    // la trace mesuree n'est jamais devant les talons, et elle est la-derriere
    // exactement de la marque qu'on dit
    const recul = r.marque === 'talons' ? 0 : r.marque === 'fesses' ? M.fesses : M.main;
    if (r.talons < -1e-9 || !pres(r.talons, recul)) toujours = false;
  }
  ok('jamais devant les talons, toujours a la distance de la marque nommee', toujours);
}
ok('les empreintes : deux pieds, decale, main, assis',
  empreinteDe({ ramene: 'parfait', variante: 'deux' }) === 'avant'
  && empreinteDe({ ramene: 'bon', variante: 'decale' }) === 'decale'
  && empreinteDe({ ramene: 'tard', variante: 'decale', chute: 'cote' }) === 'main'
  && empreinteDe({ ramene: 'tot', variante: 'decale', chute: 'arriere' }) === 'assis'
  && empreinteDe({ ramene: 'sans', variante: 'deux' }) === 'pieds');

/* ------------------------------------------------------------------------ */
titre('Le triple saut : le ramene au dernier bond, et seulement la');

ok('le cloche-pied et la foulee ne l\'ouvrent pas', !rameneOuvert({ pose: true }));
ok('le saut final l\'ouvre', rameneOuvert({ pose: false }));
{
  const base = { vElan: 10.9, ecart: 0, angles: [15, 16, ANGLES_VISES[2]], pieds: [true, true], avance: V };
  const deux = sauterTriple({ ...base, poses: [0, 0] });
  const dec = sauterTriple({ ...base, poses: [0, 0], decalage: decale });
  ok(`decale reussi au dernier bond : +${cm(dec.metres - deux.metres)}`,
    dec.variante === 'decale' && !dec.chute && pres(dec.metres - deux.metres, dec.bonus));
  const ecrase = sauterTriple({ ...base, poses: [0, 0.2], decalage: decale });
  ok('foulee ecrasee : le dernier bond part hors de l\'axe, le decale tombe', ecrase.chute === 'cote');
  const rompu = sauterTriple({ ...base, poses: [null, 0], decalage: decale });
  ok('un bond rompu : pas de dernier bond, donc pas de ramene', rompu.ramene === null && rompu.variante === null);
}

/* ------------------------------------------------------------------------ */
titre('Les quatre temps');

ok('dans l\'ordre : tuck, extension, impact, sortie',
  SOUS_PHASES.join(' ') === 'tuck_prepare leg_extension heel_impact_absorb forward_exit');
{
  const T = 0.9, S = RAMENE.sequence;
  const tR = T - V;
  ok('rien avant le geste', sousPhaseVol(tR - 0.01, T, tR) === null);
  ok('d\'abord les genoux', sousPhaseVol(tR + S.tuck / 2, T, tR).nom === 'tuck_prepare');
  ok('puis les jambes', sousPhaseVol(tR + S.tuck + 0.01, T, tR).nom === 'leg_extension');
  const pile = sousPhaseVol(T - 0.03, T, tR);
  ok('geste juste : jambes tendues avant le sable', pile.tuck === 1 && pile.extension === 1);
  const tard = sousPhaseVol(T, T, T - 0.15);
  ok(`geste tard : jambes a moitie au contact (${Math.round(tard.extension * 100)} %)`, tard.extension < 0.5);
  const auto = sousPhaseVol(T - 0.01, T, null);
  ok('sans geste, les jambes viennent quand meme, a moitie', auto && auto.auto && auto.ampleur < 1
    && sousPhaseVol(T - RAMENE.declenchement.auto - 0.01, T, null) === null);
  ok('dans le sable : l\'amorti, puis la sortie',
    sousPhaseReception(0.1) === 'heel_impact_absorb' && sousPhaseReception(S.absorbe + 0.01) === 'forward_exit');
}

/* ------------------------------------------------------------------------ */
titre('Risque et recompense');
{
  // Un joueur qui vise juste, a la dispersion donnee : ce que le decale lui
  // rapporte en moyenne, par rapport aux deux pieds. Seme, reproductible.
  let s = 7;
  const alea = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const gauss = () => Math.sqrt(-2 * Math.log(alea() + 1e-12)) * Math.cos(2 * Math.PI * alea());
  const moyenne = (sigma) => {
    let gA = 0, gB = 0;
    for (let i = 0; i < 4000; i++) {
      const a = V + gauss() * sigma, ang = ANGLE_VISE + gauss() * 1.5;
      gA += receptionRamene({ avance: a, angle: ang, angleVise: ANGLE_VISE }).gain;
      gB += receptionRamene({ avance: a, angle: ang, angleVise: ANGLE_VISE, axe: true, decalage: decale }).gain;
    }
    return (gB - gA) / 4000;
  };
  const precis = moyenne(0.02), moyen = moyenne(0.05), brouillon = moyenne(0.10);
  console.log(`   (decale - deux pieds, en moyenne : precis ${cm(precis)}, moyen ${cm(moyen)}, brouillon ${cm(brouillon)})`);
  ok('pour un joueur precis, le decale rapporte', precis > 0);
  ok('pour un joueur brouillon, il coute', brouillon < 0);
}

console.log(`\n${'─'.repeat(62)}\n   ${e ? `${e} ECHEC(S).` : 'TOUT PASSE.'}\n${'─'.repeat(62)}`);
process.exit(e ? 1 : 0);
