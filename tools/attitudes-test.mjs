/* -----------------------------------------------------------------------
   LES ATTITUDES 3D DU SAUTEUR (src/game/sauts-attitudes.js), sans ecran.
   Un essai entier est rejoue a 60 images par seconde — l'appel, le vol, le
   ramene, le sable — pour chaque note de ramene et pour le triple, et l'on
   verifie ce que l'oeil reproche a un corps mal anime :
     - rien ne saute d'une image a l'autre ;
     - un genou ne plie jamais a l'envers, une jambe ne s'etire pas ;
     - le pied d'appel et les talons ne glissent pas ;
     - le centre de masse suit sa parabole ;
     - apres un bon ramene, le bassin passe DEVANT les talons, buste en avant.
     node tools/attitudes-test.mjs [--trace=nom:phase]
   ----------------------------------------------------------------------- */
import * as A from '../src/game/sauts-attitudes.js';
import * as J from '../src/game/longueur-jeu.js';
import * as T from '../src/game/triple-jeu.js';
import { RAMENE, jugerRamene } from '../src/game/sauts-ramene.js';

const tour = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
let faux = 0, vrai = 0;
const dit = (ok, quoi) => { if (ok) vrai++; else { faux++; console.log('  FAUX  ' + quoi); } };
const ECH = 1.72 / 1.82, DT = 1 / 120;
const lisse = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** La foulee du moteur, en gros : de quoi partir d'une vraie course. */
function course(V, d, t) {
  V.fill(0);
  const p = Math.PI - 0.2 + (d + 0.35) * 1.4;      // a -0,35 m, le pied d'appel va se poser : jambe devant, presque tendue
  V[A.X] = d; V[A.Z] = 0.86;
  for (const c of [A.BASSIN]) V[c] = 0;
  for (const c of [A.D1, A.D2, A.D3, A.TETE]) V[c] = -0.06;
  for (let i = 0; i < 2; i++) {
    const q = p + i * Math.PI, th = 0.35 + 0.75 * Math.sin(q), sk = th - 0.25 - 1.3 * Math.max(0, Math.cos(q + 0.4));
    const j = A.JAMBES[i], b = A.BRAS[i]; V[j] = th; V[j + 1] = sk; V[j + 2] = sk; V[b] = -0.7 * Math.sin(q); V[b + 1] = V[b] + 1.5;
  }
  return V;
}

/** Un essai : les memes nombres que longueur-course.js, sans l'ecran. */
function essai({ triple = false, avance = 0.30, ciseaux = 0, angle = 21.5, variante = 'avant', coteDevant = null }) {
  const S = A.etatNeuf(), M = new Float64Array(A.N), imgs = [];
  const e = { epreuve: triple ? 'triple' : 'longueur', phase: 'elan', horlogeT: 0, vent: 0, bond: 0, jambeAppel: 0 };
  let d = -1.2, v = 10, orteil = 0;
  const image = (dt, ph) => {
    const at = e.phase === 'elan' ? null : A.attitudeDe(e, d, ECH, S);
    const V = A.avancer(S, at ? at.V : course(M, d, e.horlogeT), at ? at.cle : 'moteur', at ? at.fondu : 0.3, dt, at ? at.appuis : null, ECH, at && at.cle === 'sable' ? 0.03 : 0.05);
    imgs.push({ t: e.horlogeT, ph, V: V.slice(), d, tp: e.phase === 'reception' ? e.reception.t : e.phase === 'vol' ? e.vol.t : 0 });
  };
  while (d < -0.35) { d += v * DT; e.horlogeT += DT; image(DT, 'elan'); }
  let ent = v;
  for (let b = triple ? 0 : 2; b < 3; b++) {
    e.bond = triple ? b : 0;
    e.phase = 'appel';
    const vise = triple ? T.ANGLES_VISES[b] : angle, bon = ((triple ? T.ANGLES_VISES[b] : J.ANGLE_VISE) - J.ANGLE_MIN) / J.ANGLE_PAR_S;
    e.appel = { orteil, d0: d, u: 0, charge: 0, angle: J.ANGLE_MIN };
    for (let h = 0; J.angleDe(h) < vise;) {
      h += DT; const a = e.appel; a.angle = J.angleDe(h); a.u = Math.min(1, h / bon); a.charge = Math.max(0, Math.min(1, (h - bon) / 0.4));
      d = a.d0 + (orteil + (triple && b < 2 ? 0.20 : 0.25) - a.d0) * lisse(a.u);
      e.horlogeT += DT * J.RALENTI; image(DT * J.RALENTI, 'appel' + b);
    }
    e.phase = 'vol';
    if (triple && b < 2) {
      const B = T.bond(b, ent, vise), p = T.BONDS_JEU[b], pose = orteil + p.envol + B.vol;
      e.vol = { bond: b, pose: true, t: 0, duree: B.duree, x0: d, vx: (pose - d) / B.duree, hauteur: (t) => T.hauteurBond(B, t), orteilSuivant: pose + p.pose, ciseaux: 0, tRamene: null };
      ent = B.vApres;
    } else {
      const V = J.vol(ent, vise), c = orteil + J.DISTANCE_ENVOL + V.longueur;
      e.vol = { bond: e.bond, pose: false, t: 0, duree: V.duree, x0: d, vx: (c - d) / V.duree, hauteur: (t) => J.hauteurA(V, t), ciseaux: 0, phase: 0, phaseVise: 0, phaseV: 0, tRamene: null, coteDevant: null };
    }
    const w = e.vol;
    while (w.t < w.duree) {
      w.t = Math.min(w.duree, w.t + DT); d = w.x0 + w.vx * w.t; e.horlogeT += DT;
      if (!w.pose) {
        if (w.ciseaux < ciseaux && w.t > 0.05 + 0.2 * w.ciseaux) { w.ciseaux++; w.phaseVise += Math.PI; }
        const ec = w.phase - w.phaseVise; w.phaseV += (-324 * ec - 36 * w.phaseV) * DT; w.phase += w.phaseV * DT;
        if (avance != null && w.tRamene == null && w.duree - w.t <= avance) { w.tRamene = w.t; w.coteDevant = coteDevant; }
      }
      image(DT, 'vol' + b);
    }
    if (w.pose) { orteil = w.orteilSuivant; if (b === 1) e.jambeAppel = 1; }
  }
  const w = e.vol, r = jugerRamene(w.tRamene == null ? null : w.duree - w.tRamene, ciseaux >= 2);
  const talonX = d + r.gain + (r.note === 'assis' ? RAMENE.marques.fesses : 0);
  e.phase = 'reception';
  const c = e.reception = { t: 0, x: d, variante, talonX, coteDevant, devantX: talonX + (coteDevant ? 0.16 : 0), main: variante === 'main' ? { x: talonX - 0.3 } : null };
  while (c.t < 1.74) { c.t += DT; e.horlogeT += DT; image(DT, 'sable'); }
  return { imgs, talonX, note: r.note, S };
}

const pied = (V, i) => { const j = A.JAMBES[i]; return [V[A.X] * ECH + Math.sin(V[j]) * A.CUISSE + Math.sin(V[j + 1]) * A.JAMBE, V[A.Z] - A.PIVOT - Math.cos(V[j]) * A.CUISSE - Math.cos(V[j + 1]) * A.JAMBE]; };
const cas = [
  ['parfait', { avance: 0.30 }], ['parfait, deux ciseaux', { avance: 0.30, ciseaux: 2 }], ['decale', { avance: 0.30, variante: 'decale', coteDevant: 'left' }],
  ['tard', { avance: 0.14, variante: 'pieds' }], ['sans geste', { avance: null, variante: 'pieds' }], ['trop tot', { avance: 0.42, variante: 'cote' }],
  ['assis', { avance: 0.62, variante: 'assis' }], ['main', { avance: 0.18, variante: 'main', coteDevant: 'left' }],
  ['a plat, 12 degres', { avance: 0.30, angle: 12 }], ['en cloche, 34 degres', { avance: 0.30, angle: 34 }], ['triple', { triple: true, avance: 0.30 }], ['triple, decale', { triple: true, avance: 0.30, variante: 'decale', coteDevant: 'right' }],
];
for (const [nom, o] of cas) {
  const { imgs, talonX, S } = essai(o);
  let vMax = 0, ou = '', aMax = 0, aOu = '', genou = 0, gOu = '', nan = false, glisse = 0, bas = 0, bOu = '';
  for (let i = 0; i < imgs.length; i++) {
    const V = imgs[i].V;
    for (const x of V) if (!Number.isFinite(x)) nan = true;
    for (const j of A.JAMBES) { const p = V[j] - V[j + 1]; if (p < -0.12 && -p > genou) { genou = -p; gOu = imgs[i].ph + ' ' + imgs[i].tp.toFixed(2); } if (p > 2.75 && p - 2.62 > genou) { genou = p - 2.62; gOu = 'trop plie ' + imgs[i].ph + ' ' + imgs[i].tp.toFixed(2); } }
    for (const k of [0, 1]) { const z = V[A.Z] - A.PIVOT - Math.cos(V[A.JAMBES[k]]) * A.CUISSE; if (z < bas) { bas = z; bOu = imgs[i].tp.toFixed(2); } }
    if (i > 1) {
      // (pendant l'impulsion le jeu tourne au ralenti : la vitesse compte telle qu'on la voit)
      const vu = imgs[i].ph.startsWith('appel') ? J.RALENTI : 1;
      const h = (imgs[i].t - imgs[i - 1].t) / vu, h0 = (imgs[i - 1].t - imgs[i - 2].t) / vu;
      for (let k = 2; k < A.N; k++) {
        if (k === A.DOIGTS) continue;
        const v1 = tour(imgs[i - 1].V[k] - imgs[i - 2].V[k]) / h0, v2 = tour(V[k] - imgs[i - 1].V[k]) / h;
        if (Math.abs(v2) > vMax) { vMax = Math.abs(v2); ou = `canal ${k} ${imgs[i].ph} ${imgs[i].tp.toFixed(3)}`; }
        // (le pied qui frappe la piste ou le sable s'arrete pour de vrai : les jambes y ont droit a un choc)
        const choc = k > 10 && k < 19 && ((imgs[i].ph === 'sable' && imgs[i].tp < 0.06) || (imgs[i].ph.startsWith('appel') && imgs[i].t - imgs.find(x => x.ph === imgs[i].ph).t < 0.03));
        const saut = Math.abs(v2 - v1) / (choc ? 3.5 : 1); if (saut > aMax) { aMax = saut; aOu = `canal ${k} ${imgs[i].ph} ${imgs[i].tp.toFixed(3)}`; }
      }
    }
  }
  const contact = imgs.filter(x => x.ph === 'sable' && x.tp > 0.035 && x.tp < 0.14);
  for (const k of [0, 1]) { const xs = contact.map(x => pied(x.V, k)[0]); glisse = Math.max(glisse, Math.max(...xs) - Math.min(...xs)); }
  const ici = (t) => imgs.filter(x => x.ph === 'sable').reduce((a, b) => (Math.abs(b.tp - t) < Math.abs(a.tp - t) ? b : a)).V;
  const rel = (t) => (ici(t)[A.X] - talonX).toFixed(2);
  console.log(`${nom.padEnd(24)} vitesse max ${vMax.toFixed(0)} rad/s (${ou}) | saut de vitesse ${aMax.toFixed(1)} (${aOu}) | talons ${(glisse * 100).toFixed(1)} cm | bassin/talons 0:${rel(0)} .15:${rel(.15)} .5:${rel(.5)} 1.74:${rel(1.74)} | c0 ${S.c0.map(x => x.toFixed(2))} c1 ${S.c1.map(x => x.toFixed(2))}`);
  dit(!nan, nom + ' : un nombre impossible');
  dit(genou === 0, `${nom} : genou a l'envers ou trop plie de ${genou.toFixed(2)} (${gOu})`);
  dit(vMax < 40, `${nom} : ${vMax.toFixed(0)} rad/s, ${ou}`);
  dit(aMax < 10, `${nom} : la vitesse saute de ${aMax.toFixed(1)} rad/s d'une image a l'autre, ${aOu}`);
  dit(glisse < 0.02, `${nom} : les talons glissent de ${(glisse * 100).toFixed(1)} cm dans le sable`);
  dit(bas > -0.05, `${nom} : le genou entre de ${(-bas * 100).toFixed(0)} cm dans le sable (${bOu})`);
  if (o.variante !== 'assis') {
    dit(ici(0.30)[A.X] > talonX, nom + ' : le bassin ne passe pas devant les talons');
    dit(ici(0.40)[A.D2] < -0.6, nom + ' : le buste reste droit dans le sable');
  }
  const quoi = process.argv.find(x => x.startsWith('--trace='));
  if (quoi && quoi.slice(8).split(':')[0] === nom) for (const x of imgs) if (x.ph === quoi.split(':')[1]) console.log(x.tp.toFixed(3), Array.from(x.V).map(v => v.toFixed(2)).join(' '));
}
console.log(faux ? `\n${faux} FAUX, ${vrai} vrais` : `\ntout est bon : ${vrai} verifications`);
process.exit(faux ? 1 : 0);
