/* ---------------------------------------------------------------------------
   JUMPER — les receptions dans le sable, en 3D (longueur, triple saut)
   ---------------------------------------------------------------------------
   « La reception dans le sable se termine toujours a quatre pattes, il doit y
   avoir des receptions plus pro que ca, ca donne un effet comme quoi chaque saut
   se ressemble » puis « reprends ce qui existe sur Jumper 2D » (l'auteur,
   23/12/2026). La 2D (longueur-rendu.js, postureDe) a une reception par note du
   ramene ; la 3D les avait toutes ramenees a une : a genoux, deux mains au sable.
   Les voici, une par une, avec les moyens d'un vrai corps :

     avant    (parfait, bon)   LA GLISSADE : les talons entrent, le bassin file dans
                               leur trou, assis en « V », jambes levees ; puis il
                               pivote sur la hanche, un genou, debout. A gauche, a
                               droite, ou LE RESSORT : l'elan le remet d'un coup sur
                               ses pieds.
     decale   (a la francaise) LA FENTE : le pied arriere reste ou il est entre, le
                               genou va au sable, le pied de devant accroche plus
                               loin ; il se releve dessus en une seule poussee.
     cote     (trop tot)       PAR-DESSUS LES PIEDS : les genoux plient a fond, le
                               bassin passe au-dessus des talons, il ressort debout.
     pieds    (tard, sans)     EN FOULEES : les pieds sous lui, il encaisse et l'elan
                               l'emporte en trois foulees qui se redressent.
     main     (decale rate)    SUR LE COTE : il roule, une main derriere les talons —
                               la marque —, puis il repasse sur ses pieds.
     assis    (beaucoup trop tot)  sauts-attitudes.js, preparerAssis, inchange.

   CE FICHIER NE DECIDE DE RIEN : ni la marque, ni la note, ni la duree. Tout est
   compte depuis la marque des talons, en metres du rig, dans un repere qui TOURNE
   AVEC LE CORPS : `u` avance dans la direction ou il regarde (`cap`). Un pied pose
   garde son `u` : il ne glisse pas. Aucune reception n'est a quatre pattes — deux
   mains et deux genoux au sable : tools/attitudes-test.mjs le verifie.
--------------------------------------------------------------------------- */

import {
  courbe, deuxOs, borne, mix, doux, tronc, jambe, bras,
  CUISSE, JAMBE, PIVOT, X, Z, BASSIN, D1, D2, D3, TETE, ROULIS, LBAS, LHAUT, DOIGTS, CAP, Y, JAMBES, BRAS,
} from './sauts-attitudes.js';

/** Combien de facons de se recevoir pour chaque variante ; elles se suivent d'un saut a l'autre. */
export const FACONS = { avant: 3, decale: 1, cote: 2, pieds: 2, main: 1 };
const suite = {};
/** La facon de ce saut : jamais deux fois de suite la meme pour une meme note, quand il y en a plusieurs. */
export function faconSuivante(variante) {
  const n = FACONS[variante] || 1, k = suite[variante] || 0;
  suite[variante] = (k + 1) % n;
  return k;
}

const FIN = 1.76, PAS = 1 / 240;
const FIN_TRONC = [1.75, -0.04, -0.04, -0.03, -0.01, 0.02], FIN_BRAS = [1.75, 0.02, 0.36, 0.10];

/**
 * Le chemin du bassin : il arrive a `v`, le sable le freine jusqu'a `fin` (exponentielle), puis `suite` prend le relais.
 * Dans le repere qui tourne : X et Y se cumulent le long du cap.
 */
function chemin(L, talon, v, o) {
  const x0 = L[X] - talon, course = Math.max(0.30, o.fin - x0), tau = course / Math.max(3, v);
  const su = courbe(o.suite, { debut: [0], fin: [1.18] });
  const t0 = o.suite[0][0];
  const u = (t) => x0 + course * (1 - Math.exp(-t / tau)) + su(Math.max(t0, t))[0];
  const cap = o.cap ? courbe(o.cap) : null;
  const n = Math.ceil(FIN / PAS) + 1, px = new Float64Array(n), py = new Float64Array(n);
  px[0] = x0;
  for (let i = 1; i < n; i++) {
    const t = i * PAS, du = u(t) - u(t - PAS), c = cap ? cap(t - PAS / 2)[0] : 0;
    px[i] = px[i - 1] + Math.cos(c) * du; py[i] = py[i - 1] + Math.sin(c) * du;
  }
  const lire = (P, t) => { const q = borne(t / PAS, 0, n - 1.001), i = Math.floor(q); return mix(P[i], P[i + 1], q - i); };
  return { u, cap: cap ? (t) => cap(t)[0] : () => 0, x: (t) => lire(px, t), y: (t) => lire(py, t), x0, course, tau };
}

/* --------------------------------------------------- les receptions, une par une */

/** Ce que le corps apporte du vol. */
const duVol = (L, i) => ({
  T: [L[BASSIN], L[D1], L[D2], L[D3], L[TETE]],
  pied: L[JAMBES[i] + 2], b: [L[BRAS[i]], L[BRAS[i] + 1], 0.16],
});

/**
 * LA GLISSADE. `s` : 1, il pivote a gauche ; -1, a droite. La hanche de ce cote-la est au sable, la main de ce cote
 * l'aide a se relever ; l'autre pied fait le pas. `court` : un ramene trop tot, il s'assoit moins loin et moins longtemps.
 */
function glissade(L, talon, v, s) {
  const bas = s > 0 ? 0 : 1, haut = 1 - bas, z0 = L[Z];
  const C = chemin(L, talon, v, {
    fin: 0.30, suite: [[0.38, 0], [0.64, 0.06], [0.88, 0.16], [1.08, 0.31], [1.28, 0.51], [1.50, 0.76], [1.75, 1.05]],
    cap: [[0, 0], [0.36, 0], [0.55, 0.48 * s], [0.77, 0.98 * s], [0.90, 1.04 * s], [1.18, 0.99 * s], [1.46, 0.62 * s], [1.75, 0.30 * s]],
  });
  const r = (t, du, z, ft) => [t, C.u(t) + du, z, ft], pose = C.u(0.90) + 0.32, plie = C.u(0.95) - 0.25, pas = C.u(1.62) + 0.17;
  const A = duVol(L, bas), B = duVol(L, haut);
  return { ...C, nom: s > 0 ? 'glissade gauche' : 'glissade droite',
    z: courbe([[0, z0], [0.05, mix(z0, 0.22, 0.60)], [0.12, 0.195], [0.20, 0.155], [0.32, 0.125], [0.48, 0.135], [0.64, 0.17], [0.78, 0.27], [0.92, 0.41], [1.06, 0.545], [1.22, 0.69], [1.40, 0.80], [1.58, 0.845], [1.75, 0.856]], { debut: [-1.8] }),
    // les talons entrent, puis chassent le sable et montent ; les jambes redescendent en pivotant, se replient, et l'une fait le pas
    jambes: { [bas]: courbe([[0, -0.03, 0.05, A.pied], [0.082, -0.03, 0.045, 0.95], [0.20, C.u(0.20) + 0.47, 0.12, 1.36], [0.30, C.u(0.30) + 0.67, 0.19, 1.62], r(0.40, 0.70, 0.20, 1.66), r(0.52, 0.60, 0.17, 1.40), r(0.64, 0.34, 0.11, 0.45), r(0.75, 0.04, 0.10, -0.45), r(0.85, -0.20, 0.095, -1.15), [0.95, plie, 0.09, -1.30], [1.08, plie, 0.10, -1.22], [1.22, plie + 0.15, 0.19, -1.05], [1.35, C.u(1.35) + 0.08, 0.18, -0.60], [1.50, pas, 0.084, 0.06], [1.58, pas, 0.074, 0], [1.75, pas, 0.074, 0]]),
      [haut]: courbe([[0, -0.03, 0.05, B.pied], [0.086, -0.03, 0.045, 0.92], [0.21, C.u(0.21) + 0.46, 0.105, 1.30], [0.31, C.u(0.31) + 0.65, 0.145, 1.50], r(0.42, 0.69, 0.15, 1.52), r(0.54, 0.61, 0.135, 1.30), r(0.68, 0.47, 0.13, 0.75), r(0.80, 0.37, 0.09, 0.15), [0.90, pose, 0.074, 0], [1.28, pose, 0.074, 0], [1.44, pose, 0.092, -0.25], [1.58, pose + 0.06, 0.16, -0.90], [1.75, C.u(1.75) - 0.06, 0.18, -0.80]]) },
    ecart: courbe([[0, 0.07], [0.3, 0.12], [0.64, 0.16], [1.0, 0.10], [1.4, 0.03], [1.75, 0.02]]),
    // assis EN ARRIERE, le dos rond, les jambes levees : un « V » qui bouge, jamais un buste pose droit
    tronc: courbe([[0, ...A.T], [0.08, -0.26, -0.42, -0.58, -0.70, -0.24], [0.18, 0.20, 0.02, -0.16, -0.32, -0.30], [0.29, 0.66, 0.58, 0.40, 0.14, -0.30], [0.41, 0.74, 0.66, 0.48, 0.20, -0.26], [0.58, 0.38, 0.22, 0.04, -0.14, -0.16], [0.78, -0.16, -0.30, -0.42, -0.50, -0.18], [0.94, -0.38, -0.48, -0.56, -0.60, -0.20], [1.14, -0.42, -0.48, -0.52, -0.53, -0.17], [1.36, -0.18, -0.21, -0.23, -0.24, -0.08], FIN_TRONC]),
    roulis: courbe([[0.24, 0], [0.48, -0.26 * s], [0.65, -0.40 * s], [0.80, -0.22 * s], [1.00, -0.04 * s], [1.20, 0]]),
    lacet: courbe([[0.32, 0, 0], [0.54, 0.10 * s, 0.26 * s], [0.78, 0.04 * s, 0.12 * s], [1.08, 0, -0.10 * s], [1.36, 0.08 * s, -0.10 * s], [1.75, 0, 0]]),
    bras: { [bas]: courbe([[0, ...A.b], [0.10, 1.36, 1.46, 0.16], [0.24, 1.62, 1.84, 0.18], [0.38, 1.48, 1.68, 0.22], [0.52, 0.62, 0.86, 0.34], [0.68, -0.12, 0.08, 0.36], [0.90, -0.16, 0.12, 0.30], [1.08, 0.12, 0.85, 0.20], [1.28, 0.42, 1.25, 0.14], [1.52, 0.02, 0.60, 0.12], FIN_BRAS]),
      [haut]: courbe([[0, ...B.b], [0.10, 1.34, 1.44, 0.16], [0.25, 1.56, 1.78, 0.18], [0.40, 1.52, 1.74, 0.22], [0.60, 1.24, 1.56, 0.24], [0.80, 0.88, 1.48, 0.18], [0.98, 0.60, 1.42, 0.12], [1.18, 0.10, 0.90, 0.12], [1.40, -0.36, 0.28, 0.13], FIN_BRAS]) },
    mains: { [bas]: { u: C.u(0.78) - 0.20, z: 0.04, T: [0.56, 0.70, 0.88, 1.02] } },
    // il ne s'installe pas : a peine assis, il pivote deja (l'horloge du geste, plus vive au milieu)
    temps: courbe([[0, 0], [0.26, 0.26], [0.36, 0.385], [0.52, 0.60], [0.68, 0.78], [0.90, 0.985], [1.24, 1.29], [1.75, 1.75]], { debut: [1], fin: [1] }),
    sable: [[0.10, 0.10, 0.9, 'chasse'], [0.18, 0, 0.8, 'fesses'], [0.70, -0.2, 0.5, 'main'], [0.90, 0.30, 0.35, 'pas']],
    trace: 0.95,
  };
}

/** LE RESSORT : la meme glissade, mais les talons raccrochent devant et l'elan le bascule debout, bras lances. */
function ressort(L, talon, v) {
  const z0 = L[Z], A = duVol(L, 0), B = duVol(L, 1);
  const C = chemin(L, talon, v, { fin: 0.34, suite: [[0.40, 0], [0.60, 0.09], [0.78, 0.25], [0.96, 0.46], [1.14, 0.62], [1.38, 0.82], [1.75, 1.20]] });
  const r = (t, du, z, ft) => [t, C.u(t) + du, z, ft], pose = C.u(0.60) + 0.33;
  return { ...C, nom: 'ressort',
    z: courbe([[0, z0], [0.05, mix(z0, 0.22, 0.60)], [0.12, 0.195], [0.20, 0.158], [0.34, 0.13], [0.48, 0.15], [0.62, 0.22], [0.78, 0.33], [0.95, 0.48], [1.12, 0.67], [1.30, 0.80], [1.48, 0.845], [1.75, 0.856]], { debut: [-1.8] }),
    jambes: { 0: courbe([[0, -0.03, 0.05, A.pied], [0.082, -0.03, 0.045, 0.95], [0.20, C.u(0.20) + 0.45, 0.12, 1.34], [0.29, C.u(0.29) + 0.65, 0.18, 1.60], r(0.38, 0.63, 0.17, 1.45), r(0.50, 0.44, 0.11, 0.70), [0.60, pose, 0.074, 0.05], [1.14, pose, 0.074, 0], [1.28, pose + 0.06, 0.16, -0.90], [1.44, C.u(1.44) + 0.06, 0.18, -0.60], [1.60, C.u(1.72) + 0.14, 0.084, 0.05], [1.68, C.u(1.72) + 0.14, 0.074, 0], [1.75, C.u(1.72) + 0.14, 0.074, 0]]),
      1: courbe([[0, -0.03, 0.05, B.pied], [0.086, -0.03, 0.045, 0.92], [0.21, C.u(0.21) + 0.44, 0.105, 1.28], [0.30, C.u(0.30) + 0.63, 0.15, 1.50], r(0.40, 0.59, 0.145, 1.34), r(0.52, 0.38, 0.10, 0.55), [0.62, pose - 0.10, 0.074, 0.02], [1.40, pose - 0.10, 0.076, -0.04], [1.54, pose, 0.14, -0.80], [1.75, C.u(1.75) + 0.02, 0.17, -0.70]]) },
    ecart: courbe([[0, 0.07], [0.3, 0.12], [0.7, 0.18], [1.1, 0.10], [1.5, 0.03], [1.75, 0.02]]),
    tronc: courbe([[0, ...A.T], [0.08, -0.26, -0.42, -0.58, -0.70, -0.24], [0.18, 0.16, 0.0, -0.18, -0.36, -0.28], [0.29, 0.56, 0.44, 0.26, 0.02, -0.30], [0.42, 0.20, 0.0, -0.22, -0.42, -0.28], [0.60, -0.44, -0.64, -0.82, -0.94, -0.36], [0.78, -0.72, -0.86, -0.98, -1.06, -0.40], [0.96, -0.62, -0.72, -0.80, -0.86, -0.32], [1.16, -0.28, -0.34, -0.38, -0.40, -0.14], [1.40, -0.08, -0.08, -0.08, -0.08, 0.0], FIN_TRONC]),
    roulis: null, lacet: null,
    bras: { 0: courbe([[0, ...A.b], [0.10, 1.36, 1.46, 0.16], [0.24, 1.72, 1.94, 0.18], [0.36, 1.90, 2.15, 0.20], [0.52, 1.62, 1.92, 0.20], [0.70, 1.42, 1.76, 0.18], [0.92, 1.12, 1.62, 0.18], [1.14, 0.42, 1.10, 0.16], [1.36, -0.22, 0.34, 0.14], FIN_BRAS]),
      1: courbe([[0, ...B.b], [0.10, 1.34, 1.44, 0.16], [0.25, 1.66, 1.86, 0.18], [0.38, 1.82, 2.05, 0.20], [0.54, 1.56, 1.86, 0.20], [0.72, 1.36, 1.70, 0.18], [0.94, 1.02, 1.55, 0.18], [1.16, 0.50, 1.20, 0.16], [1.40, 0.24, 0.86, 0.14], FIN_BRAS]) },
    mains: {},
    sable: [[0.10, 0.10, 0.9, 'chasse'], [0.18, 0, 0.8, 'fesses'], [0.60, 0.33, 0.45, 'pas']],
    trace: 1.0,
  };
}

/**
 * LA FENTE. `D` : la jambe qui accroche devant. L'autre pied reste ou il est entre : le bassin passe dessus, le genou va
 * au sable devant lui, et il se releve en poussant sur la jambe de devant. `main` : une main effleure le sable devant.
 */
function fente(L, talon, v, D, main) {
  const R = 1 - D, z0 = L[Z], A = duVol(L, D), B = duVol(L, R), s = D ? -1 : 1;
  const C = chemin(L, talon, v, { fin: 0.22, suite: [[0.30, 0], [0.52, 0.07], [0.74, 0.24], [0.96, 0.46], [1.18, 0.66], [1.42, 0.88], [1.75, 1.26]],
    // (la sortie controlee du decale : un peu du cote du pied de devant, jamais en arriere — RAMENE.reception.sortieCote)
    cap: [[0, 0], [0.58, 0], [1.05, 0.24 * s], [1.45, 0.18 * s], [1.75, 0.08 * s]] });
  const pose = C.u(0.30) + 0.46, pas = C.u(1.34) + 0.30;
  return { ...C, nom: main ? 'fente, une main' : 'fente',
    z: courbe([[0, z0], [0.06, mix(z0, 0.27, 0.55)], [0.13, 0.29], [0.22, 0.335], [0.34, 0.375], [0.48, 0.40], [0.64, 0.47], [0.82, 0.60], [1.00, 0.74], [1.18, 0.83], [1.40, 0.856], [1.75, 0.856]], { debut: [-1.2] }),
    jambes: { [D]: courbe([[0, -0.03, 0.05, A.pied], [0.08, -0.03, 0.045, 0.60], [0.15, 0.20, 0.14, 0.60], [0.23, C.u(0.22) + 0.40, 0.13, 0.42], [0.31, pose, 0.074, 0.04], [0.96, pose, 0.074, 0], [1.08, pose + 0.01, 0.10, -0.40], [1.22, pose + 0.10, 0.18, -1.05], [1.42, C.u(1.42) + 0.10, 0.18, -0.70], [1.60, C.u(1.75) + 0.16, 0.090, 0.05], [1.75, C.u(1.75) + 0.16, 0.074, 0]]),
      [R]: courbe([[0, -0.03, 0.05, B.pied], [0.08, -0.03, 0.045, 0.30], [0.15, -0.03, 0.06, -0.35], [0.24, -0.02, 0.085, -0.95], [0.36, -0.01, 0.095, -1.25], [0.62, 0.0, 0.095, -1.25], [0.78, 0.10, 0.16, -1.30], [0.96, C.u(0.96) - 0.02, 0.22, -0.95], [1.14, pas - 0.10, 0.13, -0.05], [1.24, pas, 0.076, 0.03], [1.62, pas, 0.078, -0.06], [1.75, pas + 0.02, 0.12, -0.50]]) },
    ecart: courbe([[0, 0.07], [0.3, 0.05], [1.0, 0.03], [1.75, 0.02]]),
    tronc: courbe(main
      ? [[0, ...A.T], [0.10, -0.36, -0.52, -0.66, -0.76, -0.26], [0.22, -0.56, -0.70, -0.82, -0.90, -0.34], [0.36, -0.70, -0.84, -0.94, -1.00, -0.36], [0.54, -0.62, -0.74, -0.82, -0.88, -0.30], [0.76, -0.42, -0.50, -0.54, -0.56, -0.18], [1.00, -0.18, -0.20, -0.22, -0.22, -0.06], [1.30, -0.05, -0.05, -0.04, -0.03, 0.02], FIN_TRONC]
      : [[0, ...A.T], [0.10, -0.32, -0.46, -0.58, -0.66, -0.22], [0.22, -0.34, -0.42, -0.48, -0.50, -0.16], [0.38, -0.26, -0.30, -0.32, -0.32, -0.08], [0.56, -0.30, -0.36, -0.38, -0.38, -0.10], [0.80, -0.30, -0.34, -0.36, -0.36, -0.10], [1.04, -0.12, -0.14, -0.14, -0.13, -0.02], [1.32, -0.04, -0.04, -0.03, -0.02, 0.02], FIN_TRONC]),
    roulis: courbe([[0, 0], [0.18, 0.05 * s], [0.42, 0.06 * s], [0.80, 0]]),
    lacet: courbe([[0, 0, 0], [0.24, -0.12 * s, 0.16 * s], [0.60, -0.10 * s, 0.12 * s], [1.05, 0.08 * s, -0.08 * s], [1.6, 0, 0]]),
    // les bras s'opposent aux jambes, comme en courant : c'est ce qui le tient droit
    bras: { [D]: courbe([[0, ...A.b], [0.10, 1.10, 1.40, 0.18], [0.24, 0.10, 0.75, 0.26], [0.40, -0.62, 0.20, 0.30], [0.62, -0.50, 0.35, 0.24], [0.84, 0.05, 0.85, 0.18], [1.08, 0.52, 1.50, 0.12], [1.36, 0.20, 0.90, 0.10], FIN_BRAS]),
      [R]: courbe(main
        ? [[0, ...B.b], [0.10, 1.26, 1.50, 0.18], [0.24, 1.05, 1.22, 0.20], [0.38, 0.92, 1.02, 0.18], [0.54, 0.88, 1.10, 0.16], [0.72, 0.62, 1.30, 0.14], [0.96, 0.02, 0.90, 0.14], [1.20, -0.42, 0.30, 0.14], [1.48, -0.10, 0.36, 0.12], FIN_BRAS]
        : [[0, ...B.b], [0.10, 1.32, 1.60, 0.18], [0.24, 1.22, 1.90, 0.20], [0.40, 0.98, 2.00, 0.18], [0.62, 0.72, 1.75, 0.16], [0.84, 0.16, 1.05, 0.14], [1.08, -0.46, 0.35, 0.14], [1.36, -0.16, 0.34, 0.12], FIN_BRAS]) },
    mains: main ? { [R]: { u: C.u(0.42) + 0.46, z: 0.04, T: [0.24, 0.36, 0.48, 0.62] } } : {},
    sable: [[0.10, 0.10, 0.7, 'chasse'], [0.31, 0.46, 0.6, 'pas'], [0.24, 0.05, 0.4, 'fesses'], ...(main ? [[0.36, 0.45, 0.4, 'main']] : [])],
    trace: 0.75,
  };
}

/** PAR-DESSUS LES PIEDS : il plie a fond, les bras restent derriere puis lancent, et l'elan le remonte. Les pieds n'ont pas bouge. */
function parDessus(L, talon, v, A) {
  const B = 1 - A, z0 = L[Z], P = duVol(L, A), Q = duVol(L, B), s = A ? 1 : -1;
  const C = chemin(L, talon, v, { fin: 0.13, suite: [[0.24, 0], [0.42, 0.10], [0.60, 0.26], [0.80, 0.47], [1.02, 0.72], [1.26, 0.97], [1.50, 1.24], [1.75, 1.54]] });
  const p1 = C.u(0.74) + 0.30, p2 = C.u(1.12) + 0.30, p3 = C.u(1.56) + 0.28;
  return { ...C, nom: 'par-dessus les pieds',
    z: courbe([[0, z0], [0.06, mix(z0, 0.30, 0.55)], [0.14, 0.315], [0.22, 0.30], [0.32, 0.33], [0.46, 0.44], [0.62, 0.60], [0.80, 0.735], [1.00, 0.815], [1.24, 0.85], [1.75, 0.856]], { debut: [-1.0] }),
    jambes: { [B]: courbe([[0, -0.03, 0.05, Q.pied], [0.08, -0.03, 0.05, 0.22], [0.18, -0.03, 0.062, -0.10], [0.32, -0.02, 0.085, -0.45], [0.46, 0.02, 0.13, -0.95], [0.60, 0.34, 0.19, -0.55], [0.73, p1, 0.078, 0.06], [0.80, p1, 0.074, 0], [1.10, p1, 0.076, -0.05], [1.22, p1 + 0.06, 0.16, -0.95], [1.38, C.u(1.38) + 0.10, 0.18, -0.70], [1.53, p3, 0.080, 0.05], [1.75, p3, 0.074, 0]]),
      [A]: courbe([[0, -0.03, 0.05, P.pied], [0.08, -0.03, 0.05, 0.24], [0.18, -0.03, 0.060, -0.05], [0.34, -0.03, 0.078, -0.34], [0.58, -0.02, 0.10, -0.62], [0.76, 0.08, 0.19, -1.20], [0.94, C.u(0.94) + 0.06, 0.19, -0.75], [1.10, p2, 0.078, 0.06], [1.17, p2, 0.074, 0], [1.50, p2, 0.076, -0.05], [1.62, p2 + 0.05, 0.14, -0.80], [1.75, C.u(1.75) + 0.02, 0.17, -0.75]]) },
    ecart: courbe([[0, 0.07], [0.18, 0.14], [0.40, 0.12], [0.75, 0.04], [1.75, 0.02]]),
    tronc: courbe([[0, ...P.T], [0.10, -0.44, -0.62, -0.78, -0.90, -0.32], [0.22, -0.66, -0.80, -0.92, -1.00, -0.38], [0.36, -0.66, -0.78, -0.88, -0.94, -0.34], [0.54, -0.46, -0.54, -0.60, -0.64, -0.22], [0.76, -0.24, -0.28, -0.30, -0.32, -0.10], [1.02, -0.10, -0.12, -0.12, -0.12, -0.02], [1.35, -0.04, -0.04, -0.03, -0.02, 0.02], FIN_TRONC]),
    roulis: courbe([[0, 0], [0.24, 0.05 * s], [0.6, 0]]),
    lacet: courbe([[0.30, 0, 0], [0.62, 0.12 * s, -0.14 * s], [0.98, -0.12 * s, 0.14 * s], [1.40, 0.08 * s, -0.10 * s], [1.75, 0, 0]]),
    bras: { [A]: courbe([[0, ...P.b], [0.10, 0.60, 0.95, 0.22], [0.20, -0.30, 0.0, 0.30], [0.32, -0.55, -0.10, 0.30], [0.48, 0.30, 0.85, 0.24], [0.66, 0.92, 1.75, 0.18], [0.90, -0.10, 0.75, 0.14], [1.14, -0.50, 0.30, 0.12], [1.42, 0.22, 0.95, 0.10], FIN_BRAS]),
      [B]: courbe([[0, ...Q.b], [0.10, 0.66, 1.00, 0.22], [0.21, -0.22, 0.08, 0.30], [0.34, -0.48, -0.02, 0.30], [0.50, 0.12, 0.72, 0.24], [0.68, 0.02, 0.75, 0.18], [0.90, 0.52, 1.45, 0.14], [1.14, 0.62, 1.55, 0.12], [1.42, -0.22, 0.55, 0.10], FIN_BRAS]) },
    mains: {},
    sable: [[0.14, 0.05, 0.7, 'chasse'], [0.73, 0.30, 0.40, 'pas'], [1.10, 0.30, 0.30, 'pas']],
    trace: 0.55,
  };
}

/** EN FOULEES : les pieds sont sous lui, le sable ne l'arrete pas ; il encaisse et ressort en courant, trois pas de plus en plus droits. */
function foulees(L, talon, v, A) {
  const B = 1 - A, z0 = L[Z], P = duVol(L, A), Q = duVol(L, B), s = A ? 1 : -1;
  const C = chemin(L, talon, v, { fin: 0.30, suite: [[0.12, 0], [0.28, 0.17], [0.46, 0.45], [0.66, 0.75], [0.90, 1.04], [1.16, 1.28], [1.45, 1.54], [1.75, 1.86]] });
  const p1 = C.u(0.34) + 0.36, p2 = C.u(0.68) + 0.34, p3 = C.u(1.10) + 0.28, p4 = C.u(1.56) + 0.26;
  return { ...C, nom: 'en foulees',
    z: courbe([[0, z0], [0.07, mix(z0, 0.47, 0.6)], [0.15, 0.475], [0.24, 0.50], [0.36, 0.555], [0.50, 0.63], [0.62, 0.655], [0.76, 0.71], [0.94, 0.78], [1.14, 0.815], [1.36, 0.85], [1.75, 0.856]], { debut: [-1.0] }),
    jambes: { [B]: courbe([[0, -0.03, 0.05, Q.pied], [0.09, -0.02, 0.05, -0.05], [0.17, 0.10, 0.20, -0.95], [0.26, C.u(0.26) + 0.24, 0.26, -0.10], [0.35, p1, 0.080, 0.12], [0.42, p1, 0.074, 0], [0.62, p1, 0.082, -0.18], [0.74, p1 + 0.06, 0.20, -1.25], [0.92, C.u(0.92) + 0.06, 0.25, -0.70], [1.09, p3, 0.080, 0.08], [1.16, p3, 0.074, 0], [1.44, p3, 0.080, -0.12], [1.57, p3 + 0.05, 0.15, -0.90], [1.75, C.u(1.75) - 0.02, 0.19, -0.80]]),
      [A]: courbe([[0, -0.03, 0.05, P.pied], [0.09, -0.03, 0.05, 0.04], [0.22, -0.02, 0.075, -0.40], [0.36, 0.02, 0.14, -1.10], [0.50, C.u(0.50) - 0.04, 0.27, -1.00], [0.60, C.u(0.60) + 0.24, 0.22, -0.05], [0.69, p2, 0.080, 0.10], [0.76, p2, 0.074, 0], [1.00, p2, 0.080, -0.15], [1.13, p2 + 0.06, 0.18, -1.10], [1.34, C.u(1.34) + 0.08, 0.20, -0.60], [1.52, p4, 0.080, 0.06], [1.75, p4, 0.074, 0]]) },
    ecart: courbe([[0, 0.07], [0.3, 0.05], [1.0, 0.03], [1.75, 0.02]]),
    tronc: courbe([[0, ...P.T], [0.10, -0.52, -0.66, -0.78, -0.86, -0.28], [0.22, -0.66, -0.76, -0.84, -0.88, -0.26], [0.38, -0.54, -0.60, -0.64, -0.66, -0.16], [0.58, -0.36, -0.40, -0.42, -0.42, -0.08], [0.84, -0.20, -0.21, -0.21, -0.20, -0.02], [1.14, -0.08, -0.08, -0.07, -0.06, 0.02], [1.45, -0.03, -0.02, -0.01, 0.0, 0.03], FIN_TRONC]),
    roulis: courbe([[0, 0], [0.30, 0.06 * s], [0.62, -0.06 * s], [1.00, 0.02 * s], [1.40, 0]]),
    lacet: courbe([[0.05, 0, 0], [0.32, 0.16 * s, -0.20 * s], [0.66, -0.16 * s, 0.20 * s], [1.08, 0.12 * s, -0.14 * s], [1.50, -0.08 * s, 0.08 * s], [1.75, 0, 0]]),
    // les bras loin du corps : il se rattrape
    bras: { [A]: courbe([[0, ...P.b], [0.12, 0.90, 1.50, 0.34], [0.34, 1.10, 1.90, 0.46], [0.52, 0.10, 0.90, 0.50], [0.68, -0.72, 0.10, 0.42], [0.90, -0.10, 0.80, 0.28], [1.10, 0.70, 1.60, 0.18], [1.34, -0.05, 0.70, 0.13], [1.54, -0.35, 0.35, 0.11], FIN_BRAS]),
      [B]: courbe([[0, ...Q.b], [0.12, 0.30, 0.80, 0.36], [0.32, -0.80, -0.05, 0.48], [0.50, 0.0, 0.80, 0.50], [0.68, 0.98, 1.85, 0.42], [0.90, 0.20, 1.00, 0.28], [1.10, -0.55, 0.25, 0.18], [1.34, 0.15, 0.85, 0.13], [1.54, 0.42, 1.10, 0.11], FIN_BRAS]) },
    mains: {},
    sable: [[0.12, 0.05, 0.6, 'chasse'], [0.35, 0.36, 0.65, 'pas'], [0.69, 0.34, 0.5, 'pas'], [1.09, 0.28, 0.35, 'pas']],
    trace: 0.42,
  };
}

/**
 * SUR LE COTE : le decale rate. Il roule du cote du pied de derriere (`i`), la main va au sable derriere les talons
 * (`main`, m du rig devant la marque des talons : negatif), la hanche touche, puis il repasse sur ses pieds.
 */
function surLeCote(L, talon, v, i, main) {
  const h = 1 - i, s = i ? -1 : 1, z0 = L[Z], A = duVol(L, i), B = duVol(L, h);
  const C = chemin(L, talon, v, { fin: 0.02, suite: [[0.42, 0], [0.62, 0.09], [0.80, 0.25], [1.00, 0.41], [1.22, 0.53], [1.46, 0.74], [1.75, 1.06]],
    cap: [[0, 0], [0.14, 0], [0.40, 0.42 * s], [0.70, 0.55 * s], [1.20, 0.50 * s], [1.75, 0.16 * s]] });
  const r = (t, du, z, ft) => [t, C.u(t) + du, z, ft], pose = C.u(0.58) + 0.36, pas = C.u(1.50) + 0.28;
  return { ...C, nom: 'sur le cote',
    z: courbe([[0, z0], [0.06, mix(z0, 0.28, 0.55)], [0.14, 0.255], [0.24, 0.195], [0.38, 0.17], [0.52, 0.185], [0.66, 0.26], [0.82, 0.42], [1.00, 0.61], [1.18, 0.76], [1.38, 0.84], [1.75, 0.856]], { debut: [-1.2] }),
    jambes: { [i]: courbe([[0, -0.03, 0.05, A.pied], [0.11, -0.03, 0.05, 0.70], [0.22, 0.20, 0.09, 0.60], r(0.34, 0.40, 0.10, 0.70), r(0.48, 0.34, 0.09, 0.35), [0.60, pose - 0.14, 0.076, 0.04], [0.66, pose - 0.14, 0.074, 0], [1.20, pose - 0.14, 0.078, -0.12], [1.34, pose - 0.04, 0.17, -1.00], [1.48, pas - 0.10, 0.13, -0.10], [1.58, pas, 0.077, 0.04], [1.75, pas, 0.074, 0]]),
      [h]: courbe([[0, -0.03, 0.05, B.pied], [0.11, -0.03, 0.05, 0.75], [0.22, 0.26, 0.11, 0.85], r(0.34, 0.56, 0.20, 1.20), r(0.48, 0.50, 0.14, 0.80), [0.58, pose, 0.076, 0.06], [0.64, pose, 0.074, 0], [1.44, pose, 0.076, -0.06], [1.58, pose + 0.02, 0.10, -0.50], [1.75, C.u(1.75) - 0.12, 0.18, -1.00]]) },
    ecart: courbe([[0, 0.07], [0.3, 0.16], [0.7, 0.16], [1.1, 0.06], [1.75, 0.02]]),
    tronc: courbe([[0, ...A.T], [0.10, -0.30, -0.44, -0.58, -0.68, -0.24], [0.22, 0.10, -0.04, -0.20, -0.34, -0.18], [0.35, 0.40, 0.27, 0.10, -0.08, -0.16], [0.52, -0.02, -0.18, -0.34, -0.46, -0.20], [0.70, -0.52, -0.66, -0.78, -0.86, -0.32], [0.90, -0.54, -0.64, -0.72, -0.76, -0.26], [1.12, -0.26, -0.32, -0.36, -0.38, -0.12], [1.38, -0.07, -0.08, -0.08, -0.07, 0.0], FIN_TRONC]),
    roulis: courbe([[0, 0], [0.10, -0.10 * s], [0.28, -0.44 * s], [0.44, -0.44 * s], [0.66, -0.16 * s], [0.90, 0]]),
    lacet: courbe([[0.05, 0, 0], [0.26, 0.10 * s, 0.34 * s], [0.46, 0.10 * s, 0.30 * s], [0.80, 0, -0.06 * s], [1.2, 0, 0]]),
    bras: { [i]: courbe([[0, ...A.b], [0.10, 0.50, 0.70, 0.26], [0.22, -0.55, -0.35, 0.40], [0.44, -0.55, -0.30, 0.40], [0.62, -0.20, 0.25, 0.30], [0.80, 0.50, 1.10, 0.20], [1.02, 0.60, 1.40, 0.15], [1.28, -0.10, 0.60, 0.12], FIN_BRAS]),
      [h]: courbe([[0, ...B.b], [0.10, 1.35, 1.65, 0.22], [0.24, 1.80, 2.20, 0.34], [0.42, 1.70, 2.10, 0.32], [0.60, 1.30, 1.70, 0.22], [0.82, 0.90, 1.45, 0.16], [1.06, 0.30, 1.00, 0.14], [1.32, 0.35, 1.00, 0.12], FIN_BRAS]) },
    mains: { [i]: { u: main, z: 0.05, T: [0.10, 0.24, 0.44, 0.60], ferme: true } },
    sable: [[0.16, 0.10, 0.7, 'chasse'], [0.26, 0, 0.7, 'fesses'], [0.58, 0.36, 0.4, 'pas']],
    trace: 0.70,
  };
}

/**
 * LE CHEMIN DE CETTE RECEPTION, prepare une fois, au contact. `L` : la pose du contact ; `talon` : la marque (m du rig) ;
 * `v` : la vitesse d'arrivee ; `o` : { variante, facon, A (la jambe d'appel), devant, main (m du rig, depuis la marque) }.
 * null : une variante qui n'est pas d'ici (assis).
 */
export function preparerReception(L, talon, v, o) {
  switch (o.variante) {
    case 'avant': return o.facon === 1 ? ressort(L, talon, v) : glissade(L, talon, v, o.facon === 2 ? -1 : 1);
    case 'decale': return fente(L, talon, v, o.devant >= 0 ? o.devant : 0, false);
    case 'cote': return o.facon === 1 ? fente(L, talon, v, 1 - o.A, true) : parDessus(L, talon, v, o.A);
    case 'pieds': return o.facon === 1 ? parDessus(L, talon, v, 1 - o.A) : foulees(L, talon, v, o.A);
    case 'main': return surLeCote(L, talon, v, o.devant >= 0 ? 1 - o.devant : o.A, o.main != null ? o.main : -0.28);
    default: return null;
  }
}

/**
 * CE QUE CETTE RECEPTION FAIT AU SABLE : [t, u devant le bassin (m du rig), force, sorte], en metres du sautoir pour le jeu
 * (longueur-course.js, sable3D) — les talons qui chassent, les fesses qui se posent, une main, chaque pas pour sortir.
 */
export function sableDe(S, talonX, ech) {
  const quand = (g) => { let t = 0; if (S.temps) while (t < 1.75 && S.temps(t)[0] < g) t += PAS; return S.temps ? t : g; };
  return S.sable.map(([t, u, force, sorte]) => {
    const c = S.cap(t);
    return { t: quand(t), sorte, force, x: talonX + (S.x(t) + Math.cos(c) * u) / ech, dy: (S.y(t) + Math.sin(c) * u) / ech, cap: c, fait: false };
  });
}

/** Le corps, `t` secondes apres le contact. Rend les appuis (tenirLesAppuis), dans le repere qui avance avec lui. */
export function poseReception(V, S, t, talon, devant, avance) {
  if (S.temps) t = S.temps(t)[0];
  const u = S.u(t);
  V[X] = talon + S.x(t); V[Y] = S.y(t); V[CAP] = S.cap(t); V[Z] = S.z(t)[0];
  let q = S.tronc(t); tronc(V, q[0], q[1], q[2], q[3], q[4]);
  const appuis = { pieds: [null, null], mains: [null, null] }, ec = S.ecart(t)[0];
  const P = [0, 1].map(i => { const p = S.jambes[i](t); return [p[0] + (devant === i ? avance * (1 - doux((t - 0.05) / 0.18)) : 0) - u, p[1], p[2]]; });
  // UN PAS OUVRE LE COMPAS : le bassin descend de ce qu'il faut pour que le pied pose reste a portee de jambe
  for (const [du, pz] of P) {
    const w = 1 - doux((pz - 0.085) / 0.05), h = pz + PIVOT + Math.sqrt(Math.max(0.04, 0.745 * 0.745 - du * du)), x = V[Z] - h;
    if (w > 0) V[Z] -= w * 0.5 * (x + Math.sqrt(x * x + 0.0006));
  }
  for (let i = 0; i < 2; i++) {
    // (une jambe se tend de moins en moins vite, sans jamais claquer ; et un talon ne traverse pas la cuisse)
    const [du, pz, ft] = P[i], dz = pz - (V[Z] - PIVOT), D = Math.max(0.02, Math.hypot(du, dz)), M = 0.762, m = 0.69, q = 0.30, Q = 0.215;
    const k = (D > m ? m + (M - m) * Math.tanh((D - m) / (M - m)) : D < q ? q - (q - Q) * Math.tanh((q - D) / (q - Q)) : D) / D;
    const [th, sk] = deuxOs(du * k, dz * k, CUISSE, JAMBE, 1);
    jambe(V, i, th, sk, ft, ec);
    // (l'appui se compte depuis le bassin : tenirLesAppuis le lit dans le plan du corps, meme quand il tourne)
    appuis.pieds[i] = { x: V[X] + du * k, z: V[Z] - PIVOT + dz * k, w: 1 };
  }
  // LE GENOU NE PASSE PAS SOUS LE SABLE : s'il y entrait, c'est le bassin qui monte
  for (let n = 0; n < 2; n++) {
    let manque = 0;
    for (const j of JAMBES) { const m = 0.015 - (V[Z] - PIVOT - Math.cos(V[j]) * CUISSE); manque += 0.5 * (m + Math.sqrt(m * m + 0.0009)); }
    V[Z] += manque * 0.5;
    for (let i = 0; i < 2; i++) { const p = appuis.pieds[i], r = deuxOs(p.x - V[X], p.z - (V[Z] - PIVOT), CUISSE, JAMBE, 1); V[JAMBES[i]] = r[0]; V[JAMBES[i] + 1] = r[1]; }
  }
  for (let i = 0; i < 2; i++) {
    const b = S.bras[i](t); bras(V, i, b[0], b[1], b[2], b[2] * 0.4, 0.05);
    const M = S.mains[i];
    if (!M) continue;
    const T = M.T, w = doux((t - T[0]) / (T[1] - T[0])) * (1 - doux((t - T[2]) / (T[3] - T[2])));
    if (w > 0) { appuis.mains[i] = { x: V[X] + M.u - u, z: M.z, w }; V[BRAS[i] + 7] = (M.u < u ? -0.9 : 1.15) * w; }
  }
  V[ROULIS] = S.roulis ? S.roulis(t)[0] : 0;
  q = S.lacet ? S.lacet(t) : null; V[LBAS] = q ? q[0] : 0; V[LHAUT] = q ? q[1] : 0;
  V[DOIGTS] = 1 - 0.7 * doux((t - 1.1) / 0.5);
  return appuis;
}
