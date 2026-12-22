/* ---------------------------------------------------------------------------
   JUMPER — les attitudes du sauteur en 3D (longueur, triple saut, hauteur)
   ---------------------------------------------------------------------------
   La 2D garde ses postures (longueur-rendu.js) : elles vont bien a ses troncs.
   Un corps en maillage montre tout ce qu'elles taisent — un dos d'un seul bloc,
   un bassin qui s'arrete net, une pose qui en remplace une autre. Ce fichier
   donne a la 3D ses attitudes a elle. Il ne decide de RIEN : ni l'angle, ni la
   marque, ni la note ; il lit l'etat du saut (longueur-course.js) et rend un
   corps. Rien ne touche ni a l'ecran ni a three.js : il se teste dans Node
   (tools/attitudes-test.mjs). La colle est dans course-3d/attitude-saut.ts.

   QUATRE PRINCIPES :

   1. LE CENTRE DE MASSE SUIT LA PARABOLE, PAS LE BASSIN. En l'air, personne ne
      deplace son centre de masse ; quand les bras montent et que les genoux
      viennent a la poitrine, c'est le bassin qui bouge autour de lui. Le bassin
      se deduit donc de la pose (centreDe), masse par masse.
   2. UN APPUI NE GLISSE PAS. Le pied d'appel sur la planche, les talons dans le
      sable, les mains quand il se releve : la jambe ou le bras les rejoint par
      le calcul (deuxOs), une fois tout le reste pose.
   3. AUCUNE POSE N'EN REMPLACE UNE AUTRE. A chaque changement de phase, l'ecart
      entre ce que faisait le corps et ce qu'il doit faire — en position ET en
      vitesse — s'eteint en un a deux dixiemes (melanger) : c'est l'« inertialization »
      des jeux d'action.
   4. LE BASSIN NE S'ARRETE PAS A L'IMPACT. Il arrive a huit metres par seconde,
      il freine dans le sable, passe par-dessus les talons, et le corps bascule
      devant : genoux, mains, un pied, debout, dehors. Assis derriere ses talons,
      c'est la marque d'un saut rate (`assis`), et elle seule.

   LES ANGLES sont ceux du rig (sprinter-core.js) : absolus, en radians ; un
   membre a 0 pend, positif vers l'avant ; un tronc a 0 est droit, NEGATIF il se
   penche en avant ; la tete pareil. Les longueurs sont en metres du rig.
--------------------------------------------------------------------------- */

import { RAMENE, jugerRamene } from './sauts-ramene.js';
import { ANGLE_MIN, ANGLE_VISE, VENT_PAR_MS } from './longueur-jeu.js';
import { ANGLES_VISES } from './triple-jeu.js';
import { ANGLE_MIN as HAUT_MIN, ANGLE_PAR_S as HAUT_PAR_S, CORPS, gestesA } from './hauteur-jeu.js';
import { TAPIS } from './hauteur.js';

export const CUISSE = 0.392, JAMBE = 0.380, PIED_Z = 0.07, PIVOT = 0.02;
export const BRAS_L = 0.270, AVANT_L = 0.235;      // epaule-coude, coude-poignet
/** Le tronc, du pivot des cuisses aux epaules : le bassin, puis trois vertebres. */
export const TRONC = [0.11, 0.11, 0.12, 0.13];
const POINTE = 0.155;                               // de la cheville a l'avant de la semelle

/* ----------------------------------------------------- le corps, en nombres */

/** Les canaux du corps. X : le bassin sur la piste, en metres du sautoir ; Z : sa hauteur, en metres du rig. */
export const X = 0, Z = 1, BASSIN = 2, D1 = 3, D2 = 4, D3 = 5, TETE = 6, ROULIS = 7, LBAS = 8, LHAUT = 9, DOIGTS = 10;
export const JAMBES = [11, 15];                     // cuisse, jambe, pied, ecart — index 0 : la gauche
export const BRAS = [19, 27];                       // bras, avant-bras, roulis x2, lacet x2, epaule, main
export const N = 35;
const COTE = [1, -1];

const borne = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, k) => a + (b - a) * k;
/** Une montee sans a-coup : vitesse et acceleration nulles aux deux bouts. */
const doux = (x) => { x = borne(x); return x * x * x * (x * (6 * x - 15) + 10); };
const tourner = (a) => { const T = Math.PI * 2; return a - T * Math.round(a / T); };

/**
 * Une courbe par ses points : [[t, v0, v1…], …], cubique, sans depassement
 * entre deux points (les tangentes de Fritsch et Carlson). `pentes` impose la
 * vitesse aux deux bouts : { debut: [...], fin: [...] }.
 */
export function courbe(cles, pentes = null) {
  const n = cles.length, m = cles[0].length - 1;
  const P = cles.map(() => new Float64Array(m));
  for (let k = 0; k < m; k++) {
    const s = [];
    for (let i = 0; i < n - 1; i++) s.push((cles[i + 1][k + 1] - cles[i][k + 1]) / (cles[i + 1][0] - cles[i][0]));
    for (let i = 1; i < n - 1; i++) {
      if (s[i - 1] * s[i] <= 0) { P[i][k] = 0; continue; }
      const h0 = cles[i][0] - cles[i - 1][0], h1 = cles[i + 1][0] - cles[i][0], a = 2 * h1 + h0, b = h1 + 2 * h0;
      P[i][k] = (a + b) / (a / s[i - 1] + b / s[i]);
    }
    if (pentes && pentes.debut && pentes.debut[k] != null) P[0][k] = pentes.debut[k];
    if (pentes && pentes.fin && pentes.fin[k] != null) P[n - 1][k] = pentes.fin[k];
  }
  const out = new Float64Array(m);
  return (t) => {
    let i = 0;
    while (i < n - 2 && t > cles[i + 1][0]) i++;
    const a = cles[i], b = cles[i + 1], h = b[0] - a[0], u = borne((t - a[0]) / h);
    const u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = 3 * u2 - 2 * u3, h11 = u3 - u2;
    for (let k = 0; k < m; k++) out[k] = h00 * a[k + 1] + h10 * h * P[i][k] + h01 * b[k + 1] + h11 * h * P[i + 1][k];
    return out;
  };
}

/** Deux os vers un point (dx, dz) : [angle du premier, angle du second]. `sens` 1 : le genou devant ; -1 : le coude derriere. */
export function deuxOs(dx, dz, l1, l2, sens) {
  const d = borne(Math.hypot(dx, dz), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.998);
  const phi = Math.atan2(dx, -dz);
  const a = Math.acos(borne((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const b = Math.acos(borne((l2 * l2 + d * d - l1 * l1) / (2 * l2 * d), -1, 1));
  return [phi + sens * a, phi - sens * b];
}

/** L'epaule, depuis le pivot des cuisses. */
function epauleDe(V) {
  let x = 0, z = 0;
  for (let i = 0; i < 4; i++) { const a = V[BASSIN + i]; x -= Math.sin(a) * TRONC[i]; z += Math.cos(a) * TRONC[i]; }
  return [x, z];
}

/**
 * LE CENTRE DE MASSE, depuis le pivot des cuisses (metres du rig). Les parts de
 * masse et la place du centre de chaque segment : de Leva 1996, hommes, arrondies.
 */
export function centreDe(V) {
  const [ex, ez] = epauleDe(V);
  let x = 0.435 * ex * 0.52, z = 0.435 * ez * 0.52;
  x += 0.069 * (ex - Math.sin(V[TETE]) * 0.17); z += 0.069 * (ez + Math.cos(V[TETE]) * 0.17);
  for (const j of JAMBES) {
    const gx = Math.sin(V[j]) * CUISSE, gz = -Math.cos(V[j]) * CUISSE;
    const cx = gx + Math.sin(V[j + 1]) * JAMBE, cz = gz - Math.cos(V[j + 1]) * JAMBE;
    x += 0.142 * gx * 0.41 + 0.043 * mix(gx, cx, 0.44) + 0.014 * (cx + 0.06 * Math.cos(V[j + 2]));
    z += 0.142 * gz * 0.41 + 0.043 * mix(gz, cz, 0.44) + 0.014 * (cz + 0.06 * Math.sin(V[j + 2]) - 0.03);
  }
  for (const b of BRAS) {
    const kx = ex + Math.sin(V[b]) * BRAS_L, kz = ez - Math.cos(V[b]) * BRAS_L;
    const px = kx + Math.sin(V[b + 1]) * AVANT_L, pz = kz - Math.cos(V[b + 1]) * AVANT_L;
    x += 0.027 * mix(ex, kx, 0.58) + 0.022 * mix(kx, px, 0.62);
    z += 0.027 * mix(ez, kz, 0.58) + 0.022 * mix(kz, pz, 0.62);
  }
  return [x, z];
}

/* ------------------------------------------------------------ ecrire une pose */

const jambe = (V, i, th, sk, ft, ecart = 0.03) => { const j = JAMBES[i]; V[j] = th; V[j + 1] = sk; V[j + 2] = ft; V[j + 3] = ecart; };
/** Un bras : son angle, celui de l'avant-bras, et de combien ils s'ecartent du corps (ou que pointe le bras). */
function bras(V, i, a, f, ecart = 0.10, ecartAvant = ecart * 0.4, epaule = 0, main = 0) {
  const b = BRAS[i], s = COTE[i];
  V[b] = a; V[b + 1] = f;
  V[b + 2] = s * ecart * Math.cos(a); V[b + 3] = s * ecartAvant * Math.cos(f);
  V[b + 4] = s * ecart * Math.sin(a); V[b + 5] = s * ecartAvant * Math.sin(f);
  V[b + 6] = epaule; V[b + 7] = main;
}
const tronc = (V, b, d1, d2, d3, tete) => { V[BASSIN] = b; V[D1] = d1; V[D2] = d2; V[D3] = d3; V[TETE] = tete; };
/** L'epaule monte avec le bras : presque rien jusqu'a l'horizontale, tout au-dessus de la tete. */
const leveeDe = (a) => 0.30 * ((1 - Math.cos(a)) / 2) ** 2;

/* ---------------------------------------------------------------- l'appel */

/*
 * L'IMPULSION, par l'avancement `u` du bassin au-dessus du pied (0 : le pied se
 * pose ; 1 : il quitte la planche a l'angle qui rend le plus).
 * MESURE aux Mondiaux de Londres 2017 (Leeds Beckett, moyennes des finales ;
 * references-gestes/longueur-triple.md) : le genou d'appel a 173° a la pose, 139° au
 * plus plie en longueur, 135 / 128 / 131° aux trois appuis du triple ; le buste droit a
 * l'envol en longueur, penche de 2, 7 et 13° au triple ; la cuisse libre 17° AU-DESSUS de
 * l'horizontale (23, 26 et 20° au triple). Les bras et la tete n'y sont pas : a l'oeil.
 */
const GENOU_APPEL = [139, 135.5, 128.4, 131].map(g => courbe([[0, 3.02], [0.45, g * Math.PI / 180], [1, 3.02]]));
const LIBRE_HAUT = [0, 0.10, 0.15, 0.05], BUSTE_ENVOL = [0, -0.03, -0.12, -0.23];
const PIED_APPEL = courbe([[0, 0.16], [0.16, 0.0], [0.55, -0.16], [0.8, -0.55], [1, -1.02]]);
const LIBRE = courbe([[0, -0.40, -1.75, -2.05], [0.30, 0.22, -1.78, -1.85], [0.64, 1.22, -0.55, -0.50], [1, 1.86, 0.16, 0.20]]);
const BRAS_AVANT = courbe([[0, -0.72, -0.10], [0.35, 0.10, 0.95], [0.70, 1.12, 2.30], [1, 1.78, 2.92]]);
const BRAS_ARRIERE = courbe([[0, 0.78, 2.00], [0.35, 0.22, 1.35], [0.70, -0.52, 0.45], [1, -0.92, -0.02]]);
const BRAS_DOUBLE = courbe([[0, -0.62, 0.02], [0.35, 0.02, 0.80], [0.70, 0.88, 1.80], [1, 1.45, 2.48]]);

/**
 * `o` : { orteil, hx (le bassin devant la pointe, m du rig), u, charge, ecartAngle
 * (au-dessus — positif — ou en dessous de l'angle vise, -1 a 1), A, bond, double }.
 * Rend la hauteur du bassin et la place de la cheville : l'appui est au sol.
 */
function poseAppel(V, o) {
  const { u, charge, A } = o, B = 1 - A, haut = Math.max(0, o.ecartAngle), plat = Math.max(0, -o.ecartAngle);
  const ft = PIED_APPEL(u)[0];
  // la cheville tourne autour de la pointe, posee
  const cx = -POINTE * Math.cos(ft) - PIED_Z * Math.sin(ft), cz = Math.max(PIED_Z, -POINTE * Math.sin(ft) + PIED_Z * Math.cos(ft));
  // (0 : la longueur ; 1 a 3 : les appuis du triple)
  const n = o.triple ? 1 + Math.min(2, o.bond | 0) : 0, g = GENOU_APPEL[n](u)[0] - 0.42 * charge;
  const d = Math.sqrt(CUISSE * CUISSE + JAMBE * JAMBE - 2 * CUISSE * JAMBE * Math.cos(g));
  const dx = o.hx - cx;
  const hz = cz + Math.sqrt(Math.max(0.2, d * d - dx * dx)) + PIVOT;
  V[Z] = hz;
  const [th, sk] = deuxOs(-dx, cz - (hz - PIVOT), CUISSE, JAMBE, 1);
  jambe(V, A, th, sk, ft, 0.0);
  const L = LIBRE(u);
  jambe(V, B, L[0] + LIBRE_HAUT[n] * doux(u) + 0.10 * haut - 0.14 * plat, L[1] - 0.10 * haut, L[2], 0.0);
  // le buste haut, la poitrine devant ; il recule quand on cherche trop la hauteur, il pique quand on part a plat
  const t = courbeTronc(u)[0] + BUSTE_ENVOL[n] * doux((u - 0.3) / 0.7) + 0.15 * haut - 0.10 * plat - 0.10 * charge * (1 - haut);
  tronc(V, t * 0.6, t * 0.8, t + 0.01, t + 0.05 * u + 0.02, t * 0.4 + 0.07 * u + 0.10 * haut);
  const a1 = o.double ? BRAS_DOUBLE(u) : BRAS_AVANT(u);
  bras(V, A, a1[0] + 0.25 * haut, a1[1] + 0.12 * haut, 0.12, 0.02, 0.6 * leveeDe(a1[0] + 0.25 * haut) + 0.05 * u);
  const a2 = o.double ? BRAS_DOUBLE(Math.max(0, u - 0.04)) : BRAS_ARRIERE(u);
  bras(V, B, a2[0], a2[1], o.double ? 0.12 : 0.22, o.double ? 0.02 : 0.12, o.double ? 0.6 * leveeDe(a2[0]) : 0.03);
  // la torsion : le bassin suit le genou libre, les epaules le bras oppose
  const s = COTE[B];
  V[LBAS] = -s * mix(-0.12, 0.16, doux(u)); V[LHAUT] = o.double ? 0 : s * mix(-0.12, 0.16, doux(u));
  V[ROULIS] = 0; V[DOIGTS] = 0.25 + 0.35 * u;
  return { cx, cz };
}
const courbeTronc = courbe([[0, 0.05], [0.4, 0.03], [1, 0.0]]);

/* ------------------------------------------------------------ la suspension */

/*
 * LE VOL EN EXTENSION. D'abord la TENUE : un dixieme de seconde, il emporte la
 * pose de l'envol, genou haut — c'est elle qu'on voit sur toutes les photos.
 * Puis le corps s'ouvre : la jambe libre descend et rejoint l'autre derriere,
 * les bras montent l'un apres l'autre, le dos se cambre. Temps en secondes.
 */
const VOL_A = courbe([[0, -0.36, -0.44, -1.15], [0.07, -0.55, -0.80, -1.55], [0.16, -0.60, -1.40, -2.05], [0.28, -0.42, -1.82, -2.40], [0.42, -0.24, -1.72, -2.30], [0.56, -0.12, -1.55, -2.10]]);
const VOL_B = courbe([[0, 1.86, 0.16, 0.20], [0.09, 1.66, 0.22, 0.18], [0.20, 0.96, 0.12, -0.08], [0.32, 0.14, -0.78, -1.10], [0.44, -0.12, -1.42, -1.90], [0.56, -0.08, -1.48, -2.02]]);
const VOL_BRAS_A = courbe([[0, 1.78, 2.92], [0.09, 2.02, 2.98], [0.22, 2.58, 3.12], [0.36, 3.02, 3.38], [0.56, 3.16, 3.56]]);
const VOL_BRAS_B = courbe([[0, -0.92, -0.02], [0.08, -0.80, -0.06], [0.18, -0.05, 0.42], [0.28, 1.20, 1.62], [0.38, 2.40, 2.72], [0.48, 2.94, 3.28], [0.56, 3.08, 3.48]]);
const VOL_TRONC = courbe([[0, -0.01, -0.02, -0.01, 0.05, 0.06], [0.10, 0.02, 0.02, 0.04, 0.09, 0.10], [0.32, -0.06, 0.06, 0.20, 0.32, 0.26], [0.56, -0.04, 0.07, 0.21, 0.31, 0.18]]);

function poseSuspension(V, v, A, double) {
  const B = 1 - A;
  // un vol court (un envol a plat) fait les memes gestes, plus vite
  const t = v.t / borne((v.duree - RAMENE.fenetre.vise) / 0.52, 0.55, 1.15);
  let q = VOL_A(t); jambe(V, A, q[0], q[1], q[2], 0.05);
  q = VOL_B(t); jambe(V, B, q[0], q[1], q[2], 0.05);
  q = VOL_BRAS_A(t); bras(V, A, q[0], q[1], 0.16, 0.05, leveeDe(q[0]));
  // au triple, les deux bras partent ensemble
  q = double ? VOL_BRAS_A(Math.max(0, t - 0.02)) : VOL_BRAS_B(t); bras(V, B, q[0], q[1], 0.18, 0.06, leveeDe(q[0]));
  q = VOL_TRONC(t); tronc(V, q[0], q[1], q[2], q[3], q[4]);
  const s = COTE[B], k = 1 - doux(t / 0.30);
  V[LBAS] = -s * 0.16 * k; V[LHAUT] = double ? 0 : s * 0.16 * k;
  V[ROULIS] = 0; V[DOIGTS] = 0.7;
}

/**
 * LE CISEAU : il court en l'air, un demi-tour par appui (longueur-course.js,
 * v.phase). La jambe revient genou serre, se deplie devant, balaie tendue ; les
 * bras tournent a l'oppose, par-dessus la tete.
 */
function poseCiseau(V, v, A, phi) {
  const B = 1 - A;
  const une = (i, q) => {
    const th = 0.32 + 0.98 * Math.sin(q);
    const plie = 0.16 + 1.72 * Math.pow(Math.max(0, Math.cos(q + 0.62)), 1.6);
    const sk = th - plie;
    jambe(V, i, th, sk, sk - 0.10 - 0.30 * Math.max(0, -Math.sin(q)), 0.03);
  };
  une(A, phi - Math.PI / 2); une(B, phi + Math.PI / 2);
  const moulin = (i, a) => { bras(V, i, a, a + 0.42 + 0.30 * Math.sin(a), 0.20, 0.08, leveeDe(a)); };
  moulin(A, 1.85 - phi); moulin(B, 1.85 - phi - Math.PI);
  const t = 0.02 + 0.03 * Math.sin(phi);
  tronc(V, t - 0.03, t, t + 0.05, t + 0.10, 0.08);
  const s = COTE[B];
  V[LBAS] = -s * 0.16 * Math.cos(phi); V[LHAUT] = s * 0.18 * Math.cos(phi);
  V[ROULIS] = 0; V[DOIGTS] = 0.7;
}

/* --------------------------------------------------------------- le ramene */

/** Le temps que prennent les jambes pour venir devant, meme quand personne ne les appelle. */
const RAMENE_AUTO = 0.28, RAMENE_LONG = 0.34;

/**
 * LA POSE DU CONTACT : le corps plie en avant, dos rond, les bras vers les pieds,
 * les jambes presque tendues ; les talons LA OU LE JUGE LES TROUVERA.
 * `o` : { cmx, cmz (le centre de masse, m du rig), talon (m du rig), A, devant, avance, plie }.
 */
function poseContact(V, o) {
  const f = o.plie;                    // 1 : un ramene franc ; 0 : pieds sous lui
  // (mesure au triple, Londres 2017 : le buste penche de 25°, la hanche a 78°, le genou a 131°)
  tronc(V, mix(-0.08, -0.18, f), mix(-0.18, -0.38, f), mix(-0.26, -0.58, f), mix(-0.34, -0.74, f), mix(-0.10, -0.24, f));
  for (let i = 0; i < 2; i++) bras(V, i, mix(0.95, 1.36, f), mix(1.45, 1.50, f), 0.16, 0.02, 0.04 + 0.08 * f);
  V[ROULIS] = 0; V[LBAS] = V[LHAUT] = 0; V[DOIGTS] = 0.9;
  const ft = [0, 0];
  let hx = o.cmx - 0.25 * f, hz = o.cmz - 0.08;
  const pose = () => {
    for (let i = 0; i < 2; i++) {
      const avant = o.devant === i ? o.avance : 0;
      const x = o.talon + avant - 0.03 * f, z = PIED_Z - 0.02 + (o.devant >= 0 && o.devant !== i ? 0.02 : 0);
      const [th, sk] = deuxOs(x - hx, z - (hz - PIVOT), CUISSE, JAMBE, 1);
      ft[i] = sk + mix(-0.10, 0.10, f);
      jambe(V, i, th, sk, ft[i], 0.07);
    }
  };
  for (let n = 0; n < 5; n++) {
    pose();
    const [gx, gz] = centreDe(V);
    hx = o.cmx - gx; hz = Math.max(0.24, o.cmz - gz + PIVOT);
    // les talons sont hors de portee : le bassin vient a eux (le reste se rend sur tout le vol)
    const dx = o.talon + (o.devant >= 0 ? o.avance : 0) - 0.03 * f - hx, dz = PIED_Z - 0.02 - (hz - PIVOT), d = Math.hypot(dx, dz), max = (CUISSE + JAMBE) * 0.988;
    if (d > max) { hx += dx * (1 - max / d); hz += dz * (1 - max / d); }
  }
  pose();
  V[X] = hx; V[Z] = hz;
}

/** Combien de tours retirer au bras pour qu'il descende vers `vers` par devant. */
function tourDuBras(a, vers) {
  const tour = Math.PI * 2;
  let n = 0;
  while (a + n > vers + 4.4) n -= tour;
  while (a + n < vers - (tour - 4.4)) n += tour;
  return n;
}

/** La pose du vol fond vers celle du contact : les cuisses d'abord, puis les jambes se tendent, les bras et le buste se referment ensemble. */
function versLeContact(V, L, k, tours) {
  const w = (a, b) => doux((k - a) / (b - a));
  const kc = w(0, 0.62), kj = w(0.12, 0.86), kt = w(0.08, 0.96), kb = w(0.06, 0.94);
  for (const j of JAMBES) {
    // la cuisse passe par-dessus sa place, genou a la poitrine, et y redescend
    V[j] = mix(V[j], L[j] + 0.42 * Math.sin(Math.PI * borne((k - 0.12) / 0.88)) ** 2, kc);
    V[j + 1] = mix(V[j + 1], L[j + 1], kj);
    V[j + 2] = mix(V[j + 2], L[j + 2], kj);
    V[j + 3] = mix(V[j + 3], L[j + 3], kt);
  }
  for (const c of [BASSIN, D1, D2, D3, TETE, LBAS, LHAUT, DOIGTS, ROULIS]) V[c] = mix(V[c], L[c], kt);
  for (let i = 0; i < 2; i++) {
    // de la-haut vers les pieds, par devant ; un bras deja bas y va tout droit (le tour se choisit UNE fois : tourDuBras)
    const b = BRAS[i];
    V[b] = mix(V[b] + tours[i], L[b], kb); V[b + 1] = mix(V[b + 1] + tours[i], L[b + 1], kb);
    for (let n = 2; n < 8; n++) V[b + n] = mix(V[b + n], L[b + n], kb);
  }
}

/* ------------------------------------------------- les deux premiers bonds */

// (en part du vol) LE CLOCHE-PIED : la jambe d'appel fait un tour complet et griffe la piste ; l'autre balaie derriere
const CLOCHE_A = courbe([[0, -0.36, -0.44, -1.15], [0.17, -0.58, -1.45, -2.00], [0.36, 0.02, -2.02, -2.35], [0.56, 0.96, -1.00, -1.05], [0.76, 1.16, 0.32, 0.30], [1, 0.42, 0.26, 0.16]]);
const CLOCHE_B = courbe([[0, 1.95, 0.20, 0.22], [0.17, 1.50, 0.20, 0.10], [0.38, 0.40, -0.30, -0.50], [0.58, -0.36, -0.95, -1.45], [0.78, -0.62, -1.50, -2.00], [1, -0.40, -1.75, -2.05]]);
const CLOCHE_BRAS_A = courbe([[0, 1.78, 2.92], [0.18, 1.62, 2.55], [0.45, 0.45, 1.05], [0.66, -0.62, -0.08], [0.84, -0.98, -0.42], [1, -0.62, 0.02]]);
const CLOCHE_BRAS_B = courbe([[0, -0.92, -0.02], [0.25, -0.62, 0.20], [0.55, -0.62, 0.05], [0.82, -0.98, -0.40], [1, -0.62, 0.02]]);
// LA FOULEE : le grand ecart TENU, genou devant a l'horizontale, puis la jambe s'ouvre et vient griffer
const FOULEE_B = courbe([[0, 2.00, 0.20, 0.22], [0.22, 1.84, 0.16, 0.20], [0.56, 1.58, 0.10, 0.20], [0.80, 1.14, 0.46, 0.42], [1, 0.42, 0.26, 0.16]]);
const FOULEE_A = courbe([[0, -0.36, -0.44, -1.15], [0.18, -0.64, -1.10, -1.75], [0.55, -0.58, -1.42, -1.95], [0.82, -0.58, -1.62, -2.05], [1, -0.40, -1.75, -2.05]]);
const FOULEE_BRAS = courbe([[0, 1.45, 2.48], [0.14, 1.72, 2.72], [0.30, 1.48, 2.36], [0.52, 0.62, 1.35], [0.72, -0.55, 0.02], [0.86, -0.98, -0.42], [1, -0.62, 0.02]]);
const BOND_TRONC = courbe([[0, -0.01, -0.02, -0.01, 0.05, 0.06], [0.4, 0.0, 0.0, 0.01, 0.04, 0.05], [1, -0.02, 0.0, 0.03, 0.06, 0.04]]);

function poseBond(V, v, A) {
  const B = 1 - A, s = v.t / v.duree, hop = v.bond === 0;
  let q = (hop ? CLOCHE_A : FOULEE_A)(s); jambe(V, A, q[0], q[1], q[2], 0.02);
  q = (hop ? CLOCHE_B : FOULEE_B)(s); jambe(V, B, q[0], q[1], q[2], 0.02);
  q = (hop ? CLOCHE_BRAS_A : FOULEE_BRAS)(s); bras(V, A, q[0], q[1], 0.18, 0.06, 0.6 * leveeDe(q[0]));
  q = hop ? CLOCHE_BRAS_B(s) : FOULEE_BRAS(Math.max(0, s - 0.03)); bras(V, B, q[0], q[1], 0.18, 0.06, 0.6 * leveeDe(q[0]));
  q = BOND_TRONC(s); tronc(V, q[0], q[1], q[2], q[3], q[4]);
  const c = COTE[B], k = Math.cos(Math.PI * s);
  V[LBAS] = -c * 0.14 * k; V[LHAUT] = c * 0.10 * (hop ? k : 0);
  V[ROULIS] = 0; V[DOIGTS] = 0.45;
}

/* ------------------------------------------------------------- la reception */

/** Ou le bassin vient se mettre a genoux, devant la marque des talons (m du rig), selon la reception. */
const GENOUX_A = { avant: 0.30, decale: 0.30, cote: 0.26, main: 0.24, pieds: 0.44 };

/**
 * LE CHEMIN DANS LE SABLE, prepare une fois, au contact : tout y est compte
 * depuis la marque des talons (m du rig), le temps depuis le contact.
 *   0 - 0,15 s     les talons plantes, les genoux plient, le bassin vient sur eux ;
 *   0,15 - 0,35    il passe par-dessus, les genoux vont au sable devant ;
 *   0,35 - 0,85    les mains au sable, le dos long : l'elan est mort ;
 *   0,85 - 1,20    un pied devant, il pousse sur les mains ;
 *   1,20 - 1,75    debout, et il sort droit devant.
 */
function preparerGenoux(L, talon, v, variante) {
  const x0 = L[X] - talon, z0 = L[Z], k = GENOUX_A[variante] ?? 0.30, course = Math.max(0.35, k - x0), tau = course / Math.max(3, v) * (variante === 'pieds' ? 2.0 : 1);
  const T = [L[BASSIN], L[D1], L[D2], L[D3], L[TETE]];
  const fA = L[JAMBES[0] + 2], fB = L[JAMBES[1] + 2], h = variante === 'pieds' ? 1 : 0;
  return {
    x: (t) => x0 + course * (1 - Math.exp(-t / tau)),
    xSort: courbe([[0.50, 0], [0.85, 0.02], [1.10, 0.09], [1.35, 0.24], [1.60, 0.47], [1.75, 0.645]], { debut: [0], fin: [1.18] }),
    k, course, tau,
    // (pieds sous lui, il ne s'ecrase pas : il est deja plie, et il bascule)
    z: courbe([[0, z0], [0.06 + 0.05 * h, mix(z0, 0.27 + 0.09 * h, 0.62)], [0.14 + 0.065 * h, 0.262 + 0.105 * h], [0.24 + 0.05 * h, 0.305 + 0.075 * h], [0.36, 0.372 + 0.02 * h], [0.46, 0.408], [0.62, 0.42], [0.85, 0.445], [1.10, 0.53], [1.35, 0.70], [1.58, 0.835], [1.75, 0.856]], { debut: [-1.6] }),
    // les deux chevilles : x, z, pied. L'une reste derriere et passe en dernier, l'autre fait le pas.
    a: courbe([[0, -0.03, 0.05, fA], [0.08, -0.03, 0.045, 0.45], [0.16, -0.03, 0.05, -0.02], [0.25, k - 0.27, 0.075, -0.62], [0.36, k - 0.24, 0.095, -1.12], [0.50, k - 0.22, 0.09, -1.34], [0.85, k - 0.22, 0.09, -1.30], [1.15, k - 0.21, 0.10, -1.12], [1.38, k - 0.12, 0.17, -1.05], [1.58, k + 0.28, 0.17, -0.70], [1.75, k + 0.72, 0.11, -0.05]]),
    b: courbe([[0, -0.03, 0.05, fB], [0.08, -0.03, 0.045, 0.42], [0.17, -0.03, 0.05, -0.06], [0.27, k - 0.29, 0.075, -0.66], [0.38, k - 0.26, 0.095, -1.14], [0.52, k - 0.24, 0.09, -1.34], [0.72, k - 0.22, 0.10, -1.28], [0.90, k + 0.06, 0.16, -0.62], [1.07, k + 0.30, 0.075, 0.0], [1.40, k + 0.30, 0.072, 0.0], [1.60, k + 0.30, 0.085, -0.14], [1.75, k + 0.31, 0.12, -0.42]]),
    tronc: courbe([[0, ...T], [0.09, -0.40, -0.62, -0.82, -0.96, -0.36], [0.19, -0.62, -0.84, -1.00, -1.12, -0.48], [0.32, -0.88, -1.00, -1.10, -1.18, -0.56], [0.46, -1.04, -1.12, -1.18, -1.20, -0.60], [0.70, -1.04, -1.12, -1.16, -1.16, -0.52], [0.95, -0.86, -0.92, -0.98, -1.02, -0.40], [1.20, -0.50, -0.58, -0.68, -0.74, -0.30], [1.45, -0.20, -0.24, -0.28, -0.32, -0.12], [1.75, -0.04, -0.04, -0.03, -0.01, 0.02]]),
    // les bras libres : vers les pieds, puis ils s'ouvrent devant pour chercher le sable ; debout, le long du corps
    bras: courbe([[0, L[BRAS[0]], L[BRAS[0] + 1]], [0.10, 1.08, 1.30], [0.22, 0.86, 1.18], [0.36, 0.80, 1.05], [0.60, 0.45, 0.62], [0.95, 0.25, 0.60], [1.20, 0.10, 0.62], [1.45, -0.06, 0.40], [1.75, 0.02, 0.36]]),
    // les mains au sable : devant les epaules
    main: [k + 0.48, k + 0.52], sable: [[0.27, 0.40, 0.92, 1.12], [0.30, 0.43, 1.00, 1.20]],
  };
}

function poseGenoux(V, S, t, talon, A, o) {
  const B = 1 - A;
  V[X] = talon + S.x(t) + S.xSort(Math.max(0.5, t))[0]; V[Z] = S.z(t)[0];
  let q = S.tronc(t); tronc(V, q[0], q[1], q[2], q[3], q[4]);
  const appuis = { pieds: [null, null], mains: [null, null] };
  const pose = (i, c, avance) => {
    const p = c(t), ax = talon + p[0] + avance * (1 - doux((t - 0.15) / 0.22)), az = p[1];
    const [th, sk] = deuxOs(ax - V[X], az - (V[Z] - PIVOT), CUISSE, JAMBE, 1);
    jambe(V, i, th, sk, p[2], 0.07 + 0.05 * doux(t / 0.2) - 0.09 * doux((t - 1.1) / 0.5));
    appuis.pieds[i] = { x: ax, z: az, w: 1 };
  };
  pose(A, S.a, o.devant === A ? o.avance : 0); pose(B, S.b, o.devant === B ? o.avance : 0);
  // LE GENOU NE PASSE PAS SOUS LE SABLE : s'il y entrait, c'est le bassin qui monte
  for (let n = 0; n < 2; n++) {
    let manque = 0;
    for (const j of JAMBES) { const m = 0.015 - (V[Z] - PIVOT - Math.cos(V[j]) * CUISSE); manque += 0.5 * (m + Math.sqrt(m * m + 0.0009)); }   // (sans coude : la butee se sent venir)
    V[Z] += manque * 0.5;
    for (let i = 0; i < 2; i++) { const p = appuis.pieds[i], r = deuxOs(p.x - V[X], p.z - (V[Z] - PIVOT), CUISSE, JAMBE, 1); V[JAMBES[i]] = r[0]; V[JAMBES[i] + 1] = r[1]; }
  }
  const b = S.bras(t);
  for (let i = 0; i < 2; i++) {
    bras(V, i, b[0], b[1], 0.20, 0.06, 0.05);
    const T = S.sable[i === A ? 0 : 1];
    const w = doux((t - T[0]) / (T[1] - T[0])) * (1 - doux((t - T[2]) / (T[3] - T[2])));
    if (w > 0) { appuis.mains[i] = { x: talon + S.main[i === A ? 0 : 1], z: 0.03, w }; V[BRAS[i] + 7] = 1.25 * w; }
  }
  V[LBAS] = V[LHAUT] = 0; V[DOIGTS] = 1 - 0.7 * doux((t - 1.2) / 0.4); V[ROULIS] = 0;
  return appuis;
}

/** ASSIS : les fesses ont touche derriere les talons. Il part en arriere, se rattrape des mains, bascule sur ses pieds et se releve. */
function preparerAssis(L, talon, v) {
  const x0 = L[X] - talon, z0 = L[Z], fin = Math.max(x0 + 0.10, -0.34), course = fin - x0, tau = course / Math.max(3, v);
  const T = [L[BASSIN], L[D1], L[D2], L[D3], L[TETE]], fA = L[JAMBES[0] + 2], fB = L[JAMBES[1] + 2];
  return {
    x: (t) => x0 + course * (1 - Math.exp(-t / tau)), fin, course, tau,
    xSort: courbe([[0.50, 0], [0.80, 0.06], [1.05, 0.26], [1.30, 0.40], [1.55, 0.58], [1.75, 0.80]], { debut: [0], fin: [1.18] }),
    z: courbe([[0, z0], [0.05, mix(z0, 0.15, 0.6)], [0.11, 0.135], [0.30, 0.125], [0.60, 0.13], [0.82, 0.20], [1.05, 0.36], [1.32, 0.62], [1.58, 0.83], [1.75, 0.856]], { debut: [-2.2] }),
    a: courbe([[0, -0.03, 0.05, fA], [0.14, -0.03, 0.05, 0.70], [0.26, 0.03, 0.10, 0.55], [0.45, 0.0, 0.07, 0.20], [0.70, -0.05, 0.07, 0.0], [1.30, -0.05, 0.07, 0.0], [1.52, 0.06, 0.15, -0.55], [1.75, 0.62, 0.11, -0.05]]),
    b: courbe([[0, -0.03, 0.05, fB], [0.14, -0.03, 0.05, 0.64], [0.27, 0.04, 0.08, 0.50], [0.45, 0.04, 0.07, 0.16], [0.70, 0.02, 0.07, 0.0], [1.50, 0.02, 0.07, 0.0], [1.75, 0.04, 0.12, -0.40]]),
    tronc: courbe([[0, ...T], [0.09, -0.10, -0.16, -0.24, -0.30, -0.14], [0.20, 0.26, 0.22, 0.14, 0.04, -0.12], [0.34, 0.22, 0.16, 0.06, -0.06, -0.16], [0.62, -0.10, -0.26, -0.42, -0.54, -0.24], [0.90, -0.52, -0.68, -0.82, -0.92, -0.36], [1.15, -0.60, -0.70, -0.78, -0.84, -0.34], [1.45, -0.22, -0.26, -0.30, -0.34, -0.12], [1.75, -0.04, -0.04, -0.03, -0.01, 0.02]]),
    bras: courbe([[0, L[BRAS[0]], L[BRAS[0] + 1]], [0.10, 0.70, 0.95], [0.24, -0.62, -0.42], [0.55, -0.60, -0.40], [0.80, 0.30, 0.62], [1.05, 0.85, 1.20], [1.30, 0.35, 0.75], [1.55, -0.02, 0.40], [1.75, 0.02, 0.36]]),
    main: [fin - 0.26, fin - 0.22], sable: [[0.16, 0.26, 0.56, 0.74], [0.17, 0.28, 0.58, 0.76]],
  };
}

/* ------------------------------------------------------- l'etat, en une pose */

const _V = new Float64Array(N), _L = new Float64Array(N);

/** Ou les talons entreront dans le sable (m du sautoir), avant meme le contact : ce que longueur-course.js calculera. */
function talonPrevu(e, v) {
  const r = jugerRamene(v.tRamene == null ? null : v.duree - v.tRamene, v.ciseaux >= RAMENE.fenetre.ciseauAppuis);
  const cm = v.x0 + v.vx * v.duree;
  return { x: cm + r.gain + (r.note === 'assis' ? RAMENE.marques.fesses : 0) + (e.pilote ? 0 : (e.vent || 0) * (VENT_PAR_MS || 0) * 0.9), note: r.note };
}

/**
 * LA POSE DE CET INSTANT. `e` : l'etat du saut (longueur-course.js) ; `d` : la
 * place du coureur sur la piste, `ech` : metres du rig par metre.
 * Rend { cle, V, appuis, fondu } — `cle` change avec la phase ; null : la foulee
 * et les postures du moteur vont bien, on ne touche a rien.
 */
export function attitudeDe(e, d, ech, S) {
  const V = _V, triple = e.epreuve === 'triple';
  if (e.phase === 'appel' || e.phase === 'pose') {
    const A = jambeDe(e), attend = e.phase === 'pose', a = attend ? e.pose : e.appel;
    const bond = attend ? Math.min(2, (e.bond | 0) + 1) : e.bond | 0;
    const vise = triple ? ANGLES_VISES[Math.min(2, bond)] : ANGLE_VISE;
    const u = attend ? 0.16 * borne(a.t / 0.25) : a.u, charge = attend ? 0.6 * borne(a.t / 0.3) : a.charge;
    // LE BASSIN AVANCE SANS S'ARRETER : le moteur l'amene au-dessus du pied puis l'y tient ; ici il continue, de plus en plus lentement
    const debut = attend ? null : (a.d0 - a.orteil), fin = triple && bond < 2 ? 0.20 : 0.25;
    const hx = attend ? d - a.orteil : mix(debut, fin, u) + 0.07 * (1 - Math.exp(-charge * 2.5));
    const p = poseAppel(V, { u, charge, A, bond, hx: (hx - 0.02 * u) * ech, triple, double: triple && bond > 0,
      ecartAngle: attend ? 0 : borne((a.angle - vise) / 11, a.u < 1 ? -0.001 : 0, 1) });
    V[X] = a.orteil + hx - 0.02 * u;
    const pieds = [null, null];
    pieds[A] = { x: a.orteil * ech + p.cx, z: p.cz, w: 1 };
    return { cle: 'appel' + bond + (attend ? 'a' : ''), V, appuis: { pieds, mains: [null, null] }, fondu: 0.075 };
  }
  if (e.phase === 'vol') {
    const v = e.vol, A = jambeDe(e), B = 1 - A, t = v.t, T = v.duree, s = t / T;
    const cle = 'vol' + (v.bond | 0) + (v.pose ? '' : v.tRamene != null ? 'r' : v.ciseaux > 0 ? 'c' : '');
    // la pose de l'arrivee, une fois par geste
    if (S.arrivee !== cle) {
      const L = S.L || (S.L = new Float64Array(N));
      const cmx = (v.x0 + v.vx * T) * ech, cmz = v.hauteur(T) * ech;
      if (v.pose) {
        const C = v.bond === 0 ? A : B, W = { t: T, duree: T, bond: v.bond };
        poseBond(L, W, A);
        // le pied qui vient se poser : a plat, devant le bassin
        const [gx, gz] = centreDe(L);
        let hx = cmx - gx, hz = cmz - gz + PIVOT;
        const ax = v.orteilSuivant * ech - POINTE, az = PIED_Z + 0.01, dd = Math.hypot(ax - hx, az - hz + PIVOT), max = (CUISSE + JAMBE) * 0.985;
        if (dd > max) hz = az + PIVOT + Math.sqrt(Math.max(0.2, max * max - (ax - hx) ** 2));
        const [th, sk] = deuxOs(ax - hx, az - (hz - PIVOT), CUISSE, JAMBE, 1);
        const j = JAMBES[C]; L[j] = th; L[j + 1] = sk; L[j + 2] = 0.14;
        L[X] = hx; L[Z] = hz; S.pied = C;
      } else {
        const p = talonPrevu(e, v), dv = v.coteDevant ? (v.coteDevant === 'left' ? 0 : 1) : -1;
        const franc = S.plie = p.note === 'parfait' || p.note === 'bon' ? 1 : p.note === 'tot' ? 0.8 : p.note === 'assis' ? 0.55 : p.note === 'tard' ? 0.6 : 0.35;
        poseContact(L, { cmx, cmz, talon: p.x * ech, devant: dv, avance: dv >= 0 ? RAMENE.decale.avancePied * ech : 0, plie: franc });
        S.talon = p.x;
      }
      const [gx, gz] = centreDe(L);
      S.c1 = [L[X] - (cmx - gx), L[Z] - (cmz - gz)];
      S.arrivee = cle;
    }
    if (v.pose) {
      poseBond(V, v, A);
      const j = JAMBES[S.pied], k = doux((s - 0.70) / 0.30);
      for (let n = 0; n < 3; n++) V[j + n] = mix(V[j + n], S.L[j + n], k);
    } else {
      // (les jambes suivent le pouce avec un rien de retard : un demi-tour ne se fait pas en un dixieme de seconde)
      if (S.phiPour !== v) { S.phiPour = v; S.phi = 0; S.phiT = t; }
      S.phi += (v.phase - S.phi) * (1 - Math.exp(-Math.max(0, t - S.phiT) * 13)); S.phiT = t;
      if (v.ciseaux > 0) poseCiseau(V, v, A, S.phi); else poseSuspension(V, v, A, triple);
      const debut = Math.min(v.tRamene != null ? v.tRamene : T, T - RAMENE_AUTO);
      if (t > debut) {
        if (S.tourPour !== cle) { S.tourPour = cle; S.tours = BRAS.map(b => tourDuBras(V[b], S.L[b])); }
        versLeContact(V, S.L, (t - debut) / Math.min(T - debut, RAMENE_LONG), S.tours);
      }
    }
    // LE CENTRE DE MASSE SUR SA PARABOLE : le bassin s'en deduit. Ce qui reste d'ecart aux deux bouts — le pied sur la
    // planche au depart, les talons a leur marque a l'arrivee — se rend tout au long du vol, sans se voir.
    const [gx, gz] = centreDe(V);
    const x = (v.x0 + v.vx * t) * ech - gx, z = v.hauteur(t) * ech - gz;
    if (S.envol !== v) { S.envol = v; S.c0 = S.dernier ? [S.dernier[X] * ech - x, S.dernier[Z] - z] : [0, 0]; if (Math.hypot(S.c0[0], S.c0[1]) > 0.5) S.c0 = [0, 0]; }
    V[X] = (x + mix(S.c0[0], S.c1[0], s)) / ech; V[Z] = z + mix(S.c0[1], S.c1[1], s);
    return { cle, V, appuis: null, fondu: cle.endsWith('r') ? 0.13 : 0.14 };
  }
  if (e.phase === 'reception' && e.reception) {
    const c = e.reception, fin = RAMENE.sequence.sortie, A = jambeDe(e);
    if (c.t >= fin) return null;
    if (S.sable !== c) {
      // le corps du contact, avec les talons du verdict
      S.sable = c;
      const v = e.vol, L = S.L || (S.L = new Float64Array(N));
      const dv = c.coteDevant ? (c.coteDevant === 'left' ? 0 : 1) : -1;
      S.devant = dv; S.avance = dv >= 0 && c.devantX != null ? (c.devantX - c.talonX) * ech : 0;
      S.assis = c.variante === 'assis';
      const franc = S.plie != null ? S.plie : c.variante === 'avant' || c.variante === 'decale' ? 1 : S.assis ? 0.55 : c.variante === 'pieds' ? 0.45 : 0.8;
      poseContact(L, { cmx: c.x * ech, cmz: v ? v.hauteur(v.duree) * ech : 0.52, talon: c.talonX * ech, devant: dv, avance: S.avance, plie: franc });
      S.chemin = (S.assis ? preparerAssis : preparerGenoux)(L, c.talonX * ech, (v ? v.vx : 8) * ech, c.variante);
    }
    const talon = c.talonX * ech;
    const appuis = poseGenoux(V, S.chemin, c.t, talon, A, { devant: S.devant, avance: S.avance });
    // LA CHUTE DE COTE : le corps roule, une main part chercher le sable derriere les talons — c'est la marque
    if (c.variante === 'main' && c.main && S.devant >= 0) {
      const De = RAMENE.posture.desequilibre, i = 1 - S.devant, w = doux((c.t - 0.05) / 0.22) * (1 - doux((c.t - 0.50) / 0.30));
      V[ROULIS] = -(S.devant === 0 ? -1 : 1) * De.roulis * 0.75 * w;
      const m = appuis.mains[i], b = BRAS[i] + 7;
      if (w > 0) { V[b] = mix(V[b], -0.9, w); appuis.mains[i] = { x: m ? mix(m.x, c.main.x * ech, w) : c.main.x * ech, z: 0.05, w: m ? Math.max(m.w, w) : w }; }
    } else if (c.variante === 'cote') V[ROULIS] = 0.16 * doux(c.t / 0.25) * (1 - doux((c.t - 0.5) / 0.4));
    V[X] /= ech;
    // (les pieds sous lui, jambes deja pliees : ils se calent dans le sable en cinq centiemes, sans claquer)
    return { cle: 'sable', V, appuis, fondu: 0.085, prise: c.variante === 'pieds' ? 0.044 : 0.03 };
  }
  return null;
}

/* ------------------------------------------------------ les dernieres foulees */

const TOUR = 2 * Math.PI, POSE_GAUCHE = -0.12;   // (la phase du moteur ou le pied gauche touche ; le droit, un demi-tour apres)

/**
 * LES DERNIERES FOULEES S'ACCORDENT A L'APPEL, comme celles d'un vrai sauteur : le pied d'appel arrive au sol quand
 * le pouce doit se poser, au lieu de fouetter de 70 cm de haut en trois centiemes. Rend `decalePas` (sprinter-core.js) :
 * l'image de la foulee seulement — ni la vitesse, ni le compte des pas, ni la mesure n'en savent rien.
 *   `reste`   metres avant l'endroit juste ; `parMetre` : la phase parcourue par metre ;
 *   `jambe`   0 gauche, 1 droite, null : celle qui demande le moins de changement ; `depuis` : ou l'on commence.
 */
export function accorderFoulee(M, stride, parMetre, reste, jambe, depuis) {
  if (reste > depuis) { M.ecart = null; return (M.decale = 0); }
  if (reste < 0.05) return M.decale || 0;
  const pas = jambe == null ? Math.PI : TOUR, juste = POSE_GAUCHE + (jambe || 0) * Math.PI - (stride + reste * parMetre);
  // l'ecart le plus court, choisi une fois ; il se suit ensuite sans sauter d'un tour
  const pres = M.ecart == null ? 0 : M.ecart;
  M.ecart = juste - pas * Math.round((juste - pres) / pas);
  return (M.decale = M.ecart * doux((depuis - reste) / (depuis * 0.92)));
}

/** La jambe qui touche le sol, ou va le toucher, a cette phase de la foulee. */
export const jambeAuSol = (phase) => (Math.cos(phase - POSE_GAUCHE - 0.35) >= 0 ? 0 : 1);

/**
 * La jambe d'appel montree : celle que la foulee a posee sur la planche. Quand le pouce en a designe l'autre (`miroir`,
 * longueur-course.js), tout le saut se joue de l'autre cote — les trois bonds du triple gardent leur ordre.
 */
const jambeDe = (e) => { const j = e.jambeAppel || 0; return e.miroir ? 1 - j : j; };

/* ------------------------------------------------------ le saut en hauteur */

/*
 * LE ROULEAU DORSAL. Mesure (finales de Londres 2017, references-gestes/hauteur-perche.md) : le genou d'appel a 166° a
 * la pose, 134° au plus plie, 172° a l'envol ; le buste en arriere de 18° a la pose. En vol, le corps tourne a la
 * vitesse du jeu (V.rotation) et le bassin est A LA HAUTEUR QUE LA BARRE JUGE (CORPS, hauteur-jeu.js) — la cambrure et
 * le lancer des jambes seulement un peu plus doux que dans la regle, qui les fait en huit centiemes.
 * Ici le canal X est l'ecart du bassin a la place du coureur, dans son cap (m du rig) : son cap tourne en l'air.
 */
const GENOU_HAUT = courbe([[0, 2.90], [0.50, 2.34], [1, 3.00]], { fin: [1.6] });
// (le genou libre monte plie, la jambe ne se deplie qu'en haut)
const LIBRE_H = courbe([[0, -0.25, -2.12, -2.10], [0.34, 0.36, -1.92, -1.82], [0.72, 1.28, -0.70, -0.62], [1, 1.72, 0.14, 0.18]]);
const BRAS_H = courbe([[0, -0.85, -0.10], [0.32, -0.10, 0.95], [0.68, 1.35, 2.35], [1, 2.42, 3.02]]);
// (la cheville pousse en dernier, et pousse encore quand la pointe quitte le sol)
const PIED_H = courbe([[0, 0.10], [0.22, 0.0], [0.70, -0.14], [1, -1.05]], { fin: [-5.0] });
const BUSTE_H = courbe([[0, 0.30], [0.5, 0.20], [1, 0.08]]);
/** Le tapis s'enfonce de vingt-deux centimetres au plus sous l'epaule, puis se regonfle sous le corps couche. */
const CREUX_MAX = 0.22;
const creuxDu = (t) => mix(CREUX_MAX, 0.035, doux((t - 0.06) / 0.44));

/** Ce que la cambrure et les jambes ont fait, sans coude ; et de combien le bassin s'ecarte du centre de masse. */
function gestesVus(v, t) {
  const k = v.tJambes == null ? 0 : doux((t - v.tJambes) / 0.185), c = v.tCambre == null ? 0 : doux((t - v.tCambre + 0.01) / 0.17);
  return { a: c * (1 - k), k };
}
const B_CORPS = CORPS.find((p) => p.cle === 'bassin');
const bassinA = (phi, a, k) => { const l = B_CORPS.cambre * a + B_CORPS.jambes * k; return [B_CORPS.s * Math.sin(phi) - l * Math.cos(phi), B_CORPS.s * Math.cos(phi) + l * Math.sin(phi)]; };

function poseRouleau(V, v, t) {
  const phi = v.V.rotation(t), { a, k } = gestesVus(v, t), s = doux(t / 0.36), sb = doux((t - 0.05) / 0.34);
  // LE DOS EN PONT, vertebre par vertebre ; puis il s'enroule quand les jambes partent
  tronc(V, mix(0.05, phi + 0.02 * a + 0.12 * k, s), mix(0.07, phi + 0.22 * a - 0.08 * k, s), mix(0.09, phi + 0.50 * a - 0.32 * k, s), mix(0.12, phi + 0.78 * a - 0.55 * k, s), 0);
  // la tete part en arriere, regarde le tapis ; le menton revient sur la poitrine quand les jambes partent
  V[TETE] = V[D3] + mix(0.10, 0.22, s) + 0.34 * a - 0.85 * k;
  const cuisse = phi - 0.10 - 0.52 * a + 0.72 * k, plie = (0.95 + 0.50 * a) * (1 - k) + 0.10, tibia = cuisse - plie;
  const pied = tibia - 0.75 * (1 - k) - 0.05;
  jambe(V, 0, mix(-0.36, cuisse, s), mix(-0.48, tibia, s), mix(-1.15, pied, s), 0.03 + 0.16 * a + 0.05 * k);
  jambe(V, 1, mix(1.74, cuisse - 0.03, s), mix(0.26, tibia - 0.05, s), mix(0.30, pied, s), 0.03 + 0.16 * a + 0.05 * k);
  // les bras, leves a l'appel : ils montent encore, puis redescendent contre les hanches, l'un apres l'autre
  for (let i = 0; i < 2; i++) {
    const b = i ? doux((t - 0.10) / 0.34) : sb, haut = 2.42 + 0.35 * doux(t / 0.10) * (1 - b);
    const x = mix(haut, V[D3] + 0.02 - 0.48 * a + 0.34 * k, b);
    bras(V, i, x, mix(3.02 + 0.10 * (1 - b), V[D3] + 0.30 - 0.48 * a + 0.34 * k, b), 0.16 + 0.10 * a + 0.36 * k, 0.05 + 0.10 * k, leveeDe(2.6) * (1 - b));
  }
  V[LBAS] = V[LHAUT] = 0; V[DOIGTS] = 0.75;
  return bassinA(phi, a, k);
}

/** LE TAPIS, depuis le contact : le haut du dos d'abord, les jambes passent, le dos se deroule, il s'assoit. */
function preparerTapis(L) {
  const T = [L[BASSIN], L[D1], L[D2], L[D3], L[TETE]], j = JAMBES, b = BRAS;
  return {
    tronc: courbe([[0, ...T], [0.18, 2.10, 2.02, 1.92, 1.80, 1.35], [0.40, 1.92, 1.82, 1.70, 1.60, 1.22], [0.68, 1.60, 1.60, 1.60, 1.58, 1.50], [0.98, 1.54, 1.54, 1.52, 1.46, 1.16], [1.30, 1.02, 0.84, 0.62, 0.44, 0.22], [1.62, 0.34, 0.16, 0.0, -0.08, -0.02], [2.0, 0.18, 0.10, 0.04, 0.0, 0.10]]),
    jambe: (n) => courbe([[0, L[j[n]], L[j[n] + 1], L[j[n] + 2]], [0.18, 2.98 - 0.06 * n, 2.78 - 0.05 * n, 2.60], [0.40, 2.82 - 0.10 * n, 2.10 - 0.10 * n, 2.00], [0.68, 2.42 - 0.08 * n, 1.16 - 0.10 * n, 1.20], [0.98, 2.26 - 0.06 * n, 0.86 - 0.08 * n, 0.95], [1.30, 2.02 - 0.08 * n, 0.98 - 0.08 * n, 1.20], [1.62, 1.68 - 0.06 * n, 1.36 - 0.06 * n, 1.75], [2.0, 1.55 - 0.08 * n, 1.50 - 0.06 * n, 1.85]]),
    // les bras s'ouvrent et amortissent a plat, mains sur le tapis et non dedans, puis poussent pour l'asseoir
    bras: courbe([[0, L[b[0]], L[b[0] + 1]], [0.18, 1.98, 2.14], [0.40, 1.80, 1.92], [0.68, 1.68, 1.76], [0.98, 1.42, 1.60], [1.30, 0.42, 0.62], [1.62, -0.28, 0.02], [2.0, 0.10, 0.50]]),
    ecart: courbe([[0, 0.45], [0.18, 0.95], [0.68, 0.80], [1.0, 0.55], [1.35, 0.30], [2.0, 0.20]]),
    z0: L[Z],
  };
}

/** Le plus bas du corps couche, sous `sol` : de combien le bassin doit monter pour que rien n'entre dans le tapis. */
function sousLeTapis(V, sol, creux) {
  const h = V[Z] - PIVOT, [, ez] = epauleDe(V);
  // (un maximum arrondi : quand l'epaule relaie la tete, le bassin ne sursaute pas)
  let x = 0;
  const voir = (z, r) => { x += Math.exp((sol + r - z) / 0.03); };
  voir(h, 0.115); voir(h + ez, 0.095); voir(h + ez + Math.cos(V[TETE]) * 0.20, 0.10);
  for (const j of JAMBES) { const g = h - Math.cos(V[j]) * CUISSE, c = g - Math.cos(V[j + 1]) * JAMBE; voir(g, 0.05); voir(c, 0.05 + 0.035 * Math.abs(Math.sin(V[j + 1]))); voir(c + Math.sin(V[j + 2]) * POINTE, 0.03); }
  for (const b of BRAS) { const c = h + ez - Math.cos(V[b]) * BRAS_L; voir(c, 0.035); voir(c - Math.cos(V[b + 1]) * AVANT_L, 0.03); }
  // (mou : il resiste d'autant plus qu'il s'enfonce — le corps ne s'arrete jamais d'un coup)
  x = 0.03 * Math.log(1 + x);
  return x - creux * Math.tanh(x / creux);
}

/**
 * LE BASSIN PASSE SUR LE PIED D'APPEL : de sa place a la pose jusqu'a seize centimetres devant la pointe, a allure
 * tenue ; le pouce encore appuye, il ralentit sans s'arreter d'un coup. Rend [x, y] dans le sautoir.
 */
export function placeAppel(a, dir) {
  const dx = a.pointe[0] + 0.16 * dir[0] - a.cm0[0], dy = a.pointe[1] + 0.16 * dir[1] - a.cm0[1], course = Math.max(0.05, Math.hypot(dx, dy));
  const allure = course / Math.max(0.05, (a.vise.angle - HAUT_MIN) / HAUT_PAR_S);
  // (il arrive vite et son pied le freine)
  const k = a.u * (1 + 0.9 * (1 - a.u) * (1 - a.u)) + 0.08 / course * (1 - Math.exp(-a.charge * 0.4 * allure / 0.08));
  return [a.cm0[0] + dx * k, a.cm0[1] + dy * k];
}

/** L'attitude du sauteur en hauteur. `place` : { d, y, cap, roulis } du coureur dans le sautoir. */
export function attitudeHauteur(e, place, ech, S) {
  const V = _V;
  if (e.phase === 'appel') {
    const a = e.appel, u = a.u, cx = Math.cos(place.cap), cy = Math.sin(place.cap);
    const hx = (place.d - a.pointe[0]) * cx + (place.y - a.pointe[1]) * cy;
    const ecart = borne((a.angle - a.vise.angle) / 14, u < 1 ? -0.001 : 0, 1), haut = Math.max(0, ecart);
    // (tenu au-dela de l'angle juste : la poussee s'eteint, elle ne se coupe pas)
    const bon = Math.max(0.05, (a.vise.angle - HAUT_MIN) / HAUT_PAR_S), traine = 1 - Math.exp(-a.charge * 0.4 * 14 / bon);
    const ft = PIED_H(u)[0] - 0.357 * traine, pz = Math.max(PIED_Z, -POINTE * Math.sin(ft) + PIED_Z * Math.cos(ft)), px = -POINTE * Math.cos(ft) - PIED_Z * Math.sin(ft);
    const g = GENOU_HAUT(u)[0] + 0.05 * traine - 0.36 * a.charge, d = Math.sqrt(CUISSE * CUISSE + JAMBE * JAMBE - 2 * CUISSE * JAMBE * Math.cos(g));
    // LE PIED RESTE OU LA FOULEE L'A POSE : sa cheville, a la premiere image de l'appel, et non a un point calcule
    if (S.appel !== a) {
      S.appel = a; S.clou = 0;
      const D = S.dernier, j = JAMBES[0];
      if (D && D[Z] - PIVOT - Math.cos(D[j]) * CUISSE - Math.cos(D[j + 1]) * JAMBE < 0.22) S.clou = borne(hx * ech + D[X] + Math.sin(D[j]) * CUISSE + Math.sin(D[j + 1]) * JAMBE - px, -0.06, 0.24);
    }
    const x = hx * ech - px - S.clou;
    V[X] = 0; V[Z] = pz + Math.sqrt(Math.max(0.2, d * d - x * x)) + PIVOT;
    const [th, sk] = deuxOs(-x, pz - (V[Z] - PIVOT), CUISSE, JAMBE, 1);
    jambe(V, 0, th, sk, ft, 0.0);
    const l = LIBRE_H(u); jambe(V, 1, l[0], l[1], l[2], 0.0);
    const t = BUSTE_H(u)[0] + 0.12 * haut;
    tronc(V, t * 0.6, t * 0.85, t, t + 0.05 * u, t * 0.5 + 0.12 * u + 0.08 * haut);
    const b = BRAS_H(u); for (let i = 0; i < 2; i++) bras(V, i, b[0] - 0.08 * i, b[1], 0.16, 0.04, leveeDe(b[0]));
    V[LBAS] = mix(-0.14, 0.16, doux(u)); V[LHAUT] = -0.5 * V[LBAS]; V[ROULIS] = place.roulis; V[DOIGTS] = 0.3 + 0.4 * u;
    return { cle: 'appel', V, appuis: { pieds: [{ x: V[X] - x, z: pz, w: 1 }, null], mains: [null, null] }, fondu: 0.085 };
  }
  if (e.phase === 'vol') {
    const v = e.vol, t = v.t, b = poseRouleau(V, v, t), g = gestesA(t, v.tCambre, v.tJambes), brut = bassinA(v.V.rotation(t), g.cambre, g.jambes);
    // (le jeu fait partir le centre de masse trente centimetres au-dessus du bassin qu'on vient de voir : l'ecart se
    //  rend pendant la montee, il est rendu avant la barre)
    if (S.envol !== v) { S.envol = v; S.c0 = [0, S.dernier ? borne(S.dernier[Z] - (v.V.z(t) + b[1]) * ech, -0.5, 0.2) : 0]; }
    const rendu = 1 - doux(t / Math.min(0.40, v.V.sommetT));
    V[X] = (b[0] - brut[0]) * Math.cos(place.cap) * ech; V[Z] = (v.V.z(t) + b[1]) * ech + S.c0[1] * rendu; V[ROULIS] = place.roulis;
    return { cle: 'vol', V, appuis: null, fondu: 0.16, sol: t > v.V.sommetT ? { z: TAPIS.hauteur * ech, creux: CREUX_MAX * ech } : null };
  }
  if (e.phase === 'reception' && e.reception && e.reception.t < 2.0) {
    const c = e.reception, t = c.t;
    if (S.sable !== c) {
      S.sable = c;
      const L = S.L || (S.L = new Float64Array(N));
      L.set(S.dernier || V); S.tapis = preparerTapis(L); S.tapis.j = [S.tapis.jambe(0), S.tapis.jambe(1)];
    }
    const P = S.tapis, creux = creuxDu(t);
    let q = P.tronc(t); tronc(V, q[0], q[1], q[2], q[3], q[4]);
    for (let i = 0; i < 2; i++) { q = P.j[i](t); jambe(V, i, q[0], q[1], q[2], 0.10); }
    // assis, il a vu : les bras au ciel si la barre tient, les mains sur la tete si elle est tombee
    const franchi = e.resultat && e.resultat.franchi, lu = doux((t - 1.45) / 0.42);
    q = P.bras(t); const ec = P.ecart(t)[0], fin = franchi ? [2.85, 3.05] : [1.95, 3.55];
    for (let i = 0; i < 2; i++) bras(V, i, mix(q[0], fin[0] - 0.08 * i, lu), mix(q[1], fin[1] - 0.08 * i, lu), mix(ec, 0.22, lu), mix(ec * 0.7, 0.05, lu), 0.6 * lu * leveeDe(fin[0]));
    V[X] = 0; V[Z] = mix(P.z0, (TAPIS.hauteur + 0.11) * ech - creux * ech * 0.7, doux(t / 0.30)); V[ROULIS] = place.roulis; V[LBAS] = V[LHAUT] = 0; V[DOIGTS] = 0.9;
    return { cle: 'tapis', V, appuis: null, fondu: 0.12, sol: { z: TAPIS.hauteur * ech, creux: creux * ech } };
  }
  return null;
}

/* --------------------------------------------------- passer d'une pose a l'autre */

/** Un corps neuf : ce que le melange garde d'une image a l'autre. */
export function etatNeuf() {
  return { cle: null, h: 0, dernier: null, mele: new Float64Array(N), tours: [0, 0], tourPour: null, phi: 0, phiT: 0, phiPour: null, plie: null, vit: new Float64Array(N), ecart: new Float64Array(N), ecartV: new Float64Array(N),
           cible: new Float64Array(N), attente: false, t: 1, duree: 0.1, arrivee: null, envol: null, sable: null, L: null, c0: [0, 0], c1: [0, 0], reste: 0, dReste: 0, leve: 0, leveV: 0 };
}

/**
 * L'ECART S'ETEINT, EN POSITION ET EN VITESSE (l'« inertialization » de D. Bollo,
 * Gears of War, GDC 2018). `cible` : la pose voulue ; `cle` : la phase ; `fondu` :
 * en combien de temps l'ecart s'efface ; `dt` : le temps ecoule depuis l'image
 * d'avant ; `appuis` : ce que le corps tient (tenirLesAppuis), `prise` : en combien
 * de temps il s'en saisit ; `sol` : la hauteur du tapis, que rien ne traverse. L'ecart part de ce qui a ete MONTRE, appuis compris.
 */
export function avancer(S, cible, cle, fondu, dt, /** @type {any} */ appuis = null, ech = 1, prise = 0.05, /** @type {{ z: number, creux: number } | null} */ sol = null) {
  if (!S.dernier || dt > 0.25 || dt < 0) {
    S.dernier = S.dernier || new Float64Array(N); S.dernier.set(cible); S.vit.fill(0); S.cle = cle; S.cible.set(cible);
    S.attente = false; S.t = 1; S.duree = 0.1; S.ecart.fill(0); S.ecartV.fill(0); S.leve = S.leveV = 0;
    if (appuis) tenirLesAppuis(S.dernier, appuis, ech, 1);
    return S.dernier;
  }
  const D = S.dernier, M = S.mele;
  // UN GENOU NE PLIE NI A L'ENVERS NI PLUS QU'UN GENOU : il y arrive de moins en moins vite (au sol, c'est l'appui qui commande)
  if (!appuis) for (const j of JAMBES) {
    const pli = cible[j] - cible[j + 1];
    if (pli > 2.05) cible[j + 1] = cible[j] - (2.05 + 0.55 * Math.tanh((pli - 2.05) / 0.55));
    else if (pli < 0.06) cible[j + 1] = cible[j] - (0.06 - 0.10 * Math.tanh((0.06 - pli) / 0.10));
  }
  if (cle !== S.cle) { S.cle = cle; S.attente = S.neuf = true; S.duree = fondu; }
  if (dt < 1e-6) { if (S.attente) { S.cible.set(cible); S.neuf = false; } return D; }
  if (S.attente && S.neuf) {
    // la premiere image de la phase : le corps continue sur sa lancee, le temps de connaitre la vitesse de la nouvelle pose
    for (let i = 0; i < N; i++) D[i] += S.vit[i] * dt;
    if (sol) { D[Z] -= S.leve + S.leveV * dt; const l = sousLeTapis(D, sol.z, sol.creux); D[Z] += l; S.vit[Z] += (l - S.leve) / dt - S.leveV; S.leveV = (l - S.leve) / dt; S.leve = l; }
    S.cible.set(cible); S.neuf = false;
    return D;
  }
  if (S.attente) {
    for (let i = 0; i < N; i++) {
      const rond = i > 1 && i !== DOIGTS, e = D[i] - S.cible[i], v = cible[i] - S.cible[i];
      S.ecart[i] = rond ? tourner(e) : e; S.ecartV[i] = S.vit[i] - (rond ? tourner(v) : v) / dt;
    }
    // (ce que le tapis a deja leve n'est pas un ecart de pose : il le relevera lui-meme, plus bas)
    if (sol) { S.ecart[Z] -= S.leve; S.ecartV[Z] -= S.leveV; }
    S.attente = false; S.t = 0;
  }
  S.t += dt;
  const s = borne(S.t / S.duree), s3 = s * s * s;
  const p = 1 + s3 * (-10 + s * (15 - 6 * s)), q = S.duree * (s + s3 * (-6 + s * (8 - 3 * s)));
  for (let i = 0; i < N; i++) M[i] = cible[i] + (s < 1 ? S.ecart[i] * p + S.ecartV[i] * q : 0);
  if (appuis) tenirLesAppuis(M, appuis, ech, doux(S.t / prise));
  const leve = sol ? sousLeTapis(M, sol.z, sol.creux) : 0;
  M[Z] += leve; S.leveV = (leve - S.leve) / dt; S.leve = leve;
  for (let i = 0; i < N; i++) {
    const e = M[i] - D[i];
    S.vit[i] = (i > 1 && i !== DOIGTS ? tourner(e) : e) / dt; D[i] = M[i];
  }
  S.cible.set(cible);
  return D;
}

/**
 * LA PLACE AUSSI : d'une phase a l'autre le jeu change la vitesse du coureur d'un coup (il court, il pousse, il vole).
 * Le meme fondu que la pose, sur sa place : il garde la vitesse qu'il avait et la perd en `fondu` secondes.
 * `L` : { cle } au depart ; rend L, dont x et y sont la place a montrer.
 */
export function adoucirPlace(L, x, y, cle, fondu, dt) {
  if (L.x == null || dt > 0.25 || dt < 0) { Object.assign(L, { x, y, vx: 0, vy: 0, rx: x, ry: y, cle, attente: 0, t: 1, duree: 1, ex: 0, ey: 0, wx: 0, wy: 0 }); return L; }
  if (dt < 1e-6) return L;
  if (cle !== L.cle) { L.cle = cle; L.duree = fondu; L.x += L.vx * dt; L.y += L.vy * dt; L.attente = 1; L.rx = x; L.ry = y; return L; }
  if (L.attente) {
    L.attente = 0; L.t = 0; L.ex = L.x - L.rx; L.ey = L.y - L.ry; L.wx = L.vx - (x - L.rx) / dt; L.wy = L.vy - (y - L.ry) / dt;
  }
  L.t += dt;
  const s = borne(L.t / L.duree), s3 = s * s * s, p = 1 + s3 * (-10 + s * (15 - 6 * s)), q = L.duree * (s + s3 * (-6 + s * (8 - 3 * s)));
  const nx = x + L.ex * p + L.wx * q, ny = y + L.ey * p + L.wy * q;
  L.vx = (nx - L.x) / dt; L.vy = (ny - L.y) / dt; L.x = nx; L.y = ny; L.rx = x; L.ry = y;
  return L;
}

/** LES APPUIS NE GLISSENT PAS : une fois le corps mele, jambes et bras rejoignent leur point (m du rig, x compte depuis le sautoir). */
export function tenirLesAppuis(V, appuis, ech, force = 1) {
  if (!appuis) return;
  const hx = V[X] * ech, hz = V[Z] - PIVOT;
  for (let i = 0; i < 2; i++) {
    const p = appuis.pieds[i];
    if (p && p.w > 0) {
      const w = p.w * force, j = JAMBES[i], r = deuxOs(p.x - hx, p.z - hz, CUISSE, JAMBE, 1);
      V[j] += tourner(r[0] - V[j]) * w; V[j + 1] += tourner(r[1] - V[j + 1]) * w;
    }
    const m = appuis.mains[i];
    if (m && m.w > 0) {
      const [ex, ez] = epauleDe(V), b = BRAS[i], r = deuxOs(m.x - hx - ex, m.z - hz - ez, BRAS_L, AVANT_L, -1);
      V[b] += tourner(r[0] - V[b]) * m.w; V[b + 1] += tourner(r[1] - V[b + 1]) * m.w;
    }
  }
}
