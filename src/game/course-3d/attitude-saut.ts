// LES ATTITUDES DU SAUTEUR, POSEES SUR LE CORPS (22/12/2026). La logique est dans game/sauts-attitudes.js (elle se teste
// dans Node) ; ici, la colle : lire le squelette que le moteur vient de poser (r.squelette), le meler a l'attitude du
// saut, le rendre a `poser` (vedette-3d.ts). La 2D ne passe pas par la : elle garde ses postures (longueur-rendu.js).
// ?attitudes=0 rend l'ancien geste, pour comparer.
import { Q } from './reglages';
import { REJOUE } from '../sauts-verdict.js';
import { instantDuFilm, decalageDuFilm } from './planche-3d';
import type { Appui } from './appui-appel';
import { attitudeDe, jambeDe, attitudeHauteur, adoucirPlace, etatNeuf, avancer, X, Z, BASSIN, D1, D2, D3, TETE, ROULIS, LBAS, LHAUT, DOIGTS, CAP, Y, JAMBES, BRAS, N } from '../sauts-attitudes.js';

const ACTIF = Q.get('attitudes') !== '0', APPUI = Q.get('appui') !== '0';   // (?appui=0 : le pied du rig, sans appui-appel.ts, pour comparer)
const etats = new WeakMap<object, any>();
const M = new Float64Array(N);
/** En combien de temps le sauteur en hauteur change d'allure en entrant dans chaque phase (secondes du jeu). */
const FONDU_PLACE: Record<string, number> = { appel: 0.06, vol: 0.2, reception: 0.14 };

/** Ce que le moteur a pose, dans les canaux des attitudes. `d` : la place du coureur sur la piste du sautoir. */
function lire(sq: any, r: any, d: number, ech: number) {
  M[X] = d + sq.hip[0] / ech; M[Z] = sq.hip[2];
  M[BASSIN] = sq.angB; M[D1] = M[D2] = M[D3] = sq.lean; M[TETE] = sq.lean + sq.tete;
  M[ROULIS] = r.roulis || 0; M[LBAS] = sq.yawHip; M[LHAUT] = sq.yawTop; M[DOIGTS] = sq.mains === 'plat' ? 1 : 0;
  for (const j of sq.jambes) { const i = JAMBES[j.side > 0 ? 0 : 1]; M[i] = j.th; M[i + 1] = j.sk; M[i + 2] = j.ft; M[i + 3] = j.side * (j.ouv || 0); }
  for (const b of sq.bras) {
    const i = BRAS[b.side > 0 ? 0 : 1];
    M[i] = b.a; M[i + 1] = b.f; M[i + 2] = b.rB; M[i + 3] = b.rAv; M[i + 4] = M[i + 5] = M[i + 6] = M[i + 7] = 0;
  }
  M[CAP] = M[Y] = 0;
  return M;
}

function ecrire(sq: any, r: any, V: Float64Array, d: number, ech: number) {
  sq.hip[0] = (V[X] - d) * ech; sq.hip[2] = V[Z];
  sq.angB = V[BASSIN]; sq.lean = V[D2]; sq.dos = [V[D1], V[D2], V[D3]]; sq.tete = V[TETE] - V[D3];
  r.roulis = V[ROULIS]; sq.yawHip = V[LBAS]; sq.yawTop = V[LHAUT]; sq.doigts = Math.max(0, Math.min(1, V[DOIGTS]));
  for (const j of sq.jambes) {
    const i = JAMBES[j.side > 0 ? 0 : 1];
    j.th = V[i]; j.sk = V[i + 1]; j.ft = V[i + 2]; j.ouv = j.side * V[i + 3];
  }
  for (const b of sq.bras) {
    const i = BRAS[b.side > 0 ? 0 : 1];
    b.a = V[i]; b.f = V[i + 1]; b.rB = V[i + 2]; b.rAv = V[i + 3]; b.lB = V[i + 4]; b.lAv = V[i + 5]; b.epaule = V[i + 6]; b.main = V[i + 7];
  }
}

/**
 * LE FILM DE L'APPEL (23/12/2026) : les poses montrees autour de l'instant ou le pied se pose, gardees telles quelles.
 * Le gros plan sur la planche les rejoue au ralenti (sauts-verdict.js) — c'est bien ce pied-la, pas une reconstitution.
 */
type Image3D = { t: number; y: number; V: Float64Array };
function filmer(S: any, V: Float64Array, y: number, e: any, dt: number) {
  if (e.bond > 0 || (e.phase !== 'elan' && e.phase !== 'appel' && e.phase !== 'vol')) return;
  const F: Image3D[] = S.film || (S.film = []);
  S.filmT = (S.filmT || 0) + dt;
  if (e.phase === 'appel' && S.filmAppel == null) { S.filmAppel = S.filmT; S.filmA = jambeDe(e); }
  if (e.phase === 'vol' && S.filmAppel != null && S.filmVol == null) S.filmVol = S.filmT;
  if (S.filmAppel != null && S.filmT > S.filmAppel + REJOUE.apres + 0.05) return;
  if (dt < 1e-6 && F.length) return;
  // (avant l'appel, on ne garde que ce qui servira ; les plus vieilles images resservent)
  let im: Image3D | undefined;
  while (S.filmAppel == null && F.length > 1 && F[1].t < S.filmT + 2 * REJOUE.avant) im = F.shift();
  im = im || { t: 0, y: 0, V: new Float64Array(N) };
  im.t = S.filmT; im.y = y; im.V.set(V); F.push(im);
}
const FILM = new Float64Array(N);
/** Le film a l'instant `t` (secondes autour de l'appel) ; rend la place en travers, ou null s'il n'y a pas de film. */
function projeter(S: any, t: number): number | null {
  const F: Image3D[] = S.film;
  if (!F || F.length < 2 || S.filmAppel == null) return null;
  const x = S.filmAppel + t;
  let k = 1; while (k < F.length - 1 && F[k].t < x) k++;
  const a = F[k - 1], b = F[k], u = Math.max(0, Math.min(1, (x - a.t) / Math.max(1e-6, b.t - a.t)));
  for (let i = 0; i < N; i++) {
    let d = b.V[i] - a.V[i];
    if (i > Z && i !== DOIGTS && i !== Y) d = Math.atan2(Math.sin(d), Math.cos(d));   // (au plus court)
    FILM[i] = a.V[i] + d * u;
  }
  return a.y + (b.y - a.y) * u;
}

/** En combien de temps le pied se libere apres l'envol, et en combien il rejoint sa place avant un appui connu (secondes). */
const LIBERE = 0.07, REJOINT = 0.06;
const doux = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
/** CE QUE LE PIED TIENT SUR CETTE IMAGE (appui-appel.ts) : l'appel, les poses du triple ; null en course et en vol. */
function appuiDe(S: any, e: any): Appui | null {
  if (e.phase === 'appel' && e.appel) return (S.appui = { cote: jambeDe(e), x: e.appel.orteil, w: 1 });
  if (e.phase === 'pose' && e.pose) return (S.appui = { cote: jambeDe(e), x: e.pose.orteil, w: 1 });
  if (e.phase !== 'vol' || !e.vol) return null;
  const v = e.vol;
  if (S.appui && v.t < LIBERE) return { ...S.appui, w: 1 - doux(v.t / LIBERE) };
  // (le triple sait ou il se posera : le pied y va, au lieu d'y sauter)
  if (v.pose && v.orteilSuivant != null && v.duree - v.t < REJOINT) { const A = jambeDe(e); return { cote: v.bond === 0 ? A : 1 - A, x: v.orteilSuivant, w: doux(1 - (v.duree - v.t) / REJOINT) }; }
  return null;
}
/** Le meme, dans le film de l'appel : `f` secondes autour de l'instant ou le pied se pose. */
function appuiDuFilm(S: any, e: any, f: number): Appui | null {
  const fin = S.filmVol != null ? S.filmVol - S.filmAppel : REJOUE.appui;
  const w = f < 0 ? doux(1 + f / REJOINT) : f <= fin ? 1 : 1 - doux((f - fin) / LIBERE);
  return w > 0 && S.filmA != null ? { cote: S.filmA, x: e.ligne - e.verdict.ecart, w } : null;
}

/**
 * Apres pose() : le corps de cette image. `S3` : G.obstacles.saut3D ; `ech` : metres du rig par metre.
 * Rend vrai si l'attitude a pris la main (le roulis du corps est alors dans r.roulis).
 */
export function poserAttitude(S3: any, r: any, ech: number): boolean {
  r.appuiMontre = null;
  if (!ACTIF || !r.squelette || !S3) return false;
  const e = S3.etat(), haut = !!S3.hauteur;
  if (!e || (haut ? !e.place : e.dLocal == null)) return false;
  // (en hauteur, le canal X est l'ecart au coureur, dans son cap : ni abscisse, ni echelle)
  const d = haut ? 0 : e.dLocal, m = haut ? 1 : ech;
  let S = etats.get(r);
  // (avant l'elan, rien a poser ; et l'essai suivant repart d'un corps neuf, pas du sable)
  if (e.phase === 'attente' || e.phase === 'repos') { if (S) etats.delete(r); return false; }
  if (!S) { S = etatNeuf(); etats.set(r, S); }
  // LE GROS PLAN SUR LA PLANCHE : son appel, rejoue la-bas ; l'horloge du geste, elle, ne bouge pas
  if (!haut && e.verdict && !e.verdict.fini) {
    // (le film se cale sur sa chaussure : la pointe s'arrete exactement ou le juge l'a vue — planche-3d.ts, calerLePied)
    const f = instantDuFilm(e.verdict), y = projeter(S, f);
    if (y != null) FILM[X] += decalageDuFilm(e.verdict, f);
    if (y != null && APPUI) r.appuiMontre = appuiDuFilm(S, e, f);
    if (y != null) { S.sol = { p: S3.monde(FILM[X], y + FILM[Y]), cap: FILM[CAP] }; ecrire(r.squelette, r, FILM, FILM[X], m); return true; }
  }
  // l'horloge du geste : celle du jeu ; pendant l'impulsion, celle du pouce (l'arret sur image ne fige pas le melange)
  const h = e.horlogeT || 0, ici = performance.now();
  let dt = S.h ? h - S.h : 0;
  if (e.phase === 'appel' && S.ici) dt = Math.max(dt, Math.min(0.05, (ici - S.ici) / 1000) * (haut ? 0.55 : 0.4));
  S.h = h; S.ici = ici;
  // SA PLACE NE CHANGE PAS DE VITESSE D'UN COUP, de la course a l'appel, de l'appel au vol, du vol au tapis (placeMontree)
  if (haut) {
    const L = adoucirPlace(S.marche || (S.marche = {}), e.place.d, e.place.y, e.phase, FONDU_PLACE[e.phase] || 0.1, dt);
    e.place.d = L.x; e.place.y = L.y; S.montree = S3.monde(L.x, L.y);
  }
  const moteur = lire(r.squelette, r, d, m);
  // (il danse : le corps se releve avec le moteur)
  const A: any = haut ? (r.danseFete ? null : attitudeHauteur(e, e.place, ech, S)) : attitudeDe(e, e.dLocal, ech, S);
  let cible = A ? A.V : moteur;
  const cle = A ? A.cle : 'moteur';
  if (!A) {
    // IL SORT DU SABLE PLUS LOIN QUE LE MOTEUR NE LE CROIT : l'avance se rend en marchant, jamais sur place
    if (S.sable && !haut && e.phase === 'reception') {
      if (S.cle === 'sable' && S.dernier) { S.reste = S.dernier[X] - e.dLocal; S.dReste = e.dLocal; }
      const k = Math.max(0, 1 - Math.max(0, e.dLocal - S.dReste) / (1.2 + 2.2 * Math.abs(S.reste)));
      cible = moteur; cible[X] += S.reste * k * k * (3 - 2 * k);
      // IL EST SORTI DE COTE, et il garde sa place en travers : il se remet dans l'axe en marchant, sur un metre
      if (S.cle === 'sable' && S.dernier) { S.capSort = S.dernier[CAP]; S.ySort = S.dernier[Y]; S.dSort = S.dMarche = e.dLocal; }
      // (s'il danse, il n'avance plus : il finit de se tourner sur place, face a la camera)
      const u = Math.min(1, Math.max(0, e.dLocal - S.dSort) / 1.1), c = S.capSort * (1 - u * u * (3 - 2 * u)) * (r.danseFete ? 1 - doux((r.danseT || 0) / 0.5) : 1);
      S.ySort += Math.max(0, e.dLocal - S.dMarche) * Math.tan(c); S.dMarche = e.dLocal;
      cible[CAP] = c; cible[Y] = S.ySort;
    } else { S.reste = 0; S.ySort = S.capSort = 0; }
  }
  // l'appui se prend en un rien : le pied rejoint la planche, puis n'en bouge plus
  if (!haut && APPUI) r.appuiMontre = appuiDe(S, e);
  const V = avancer(S, cible, cle, A ? A.fondu : 0.32, dt, A ? A.appuis : null, m, (A && A.prise) || 0.05, (A && A.sol) || null);
  if (!haut) filmer(S, V, e.yLocal, e, dt);
  S.sol = null;
  if (cle === 'moteur' && !S.attente && S.t >= S.duree && !S.reste && !S.ySort) return false;   // (la foulee du moteur, telle quelle)
  // DANS LE SABLE, le corps se tourne et s'ecarte : sa place et son cap sont ceux de l'attitude, plus ceux du coureur
  if (!haut && S.sable && e.phase === 'reception') { S.sol = { p: S3.monde(V[X], e.yLocal + V[Y]), cap: V[CAP] }; ecrire(r.squelette, r, V, V[X], m); return true; }
  ecrire(r.squelette, r, V, d, m);
  return true;
}

/** Ou montrer le sauteur en hauteur, dans le monde du moteur : [d, demi] ; null : a la place du moteur. */
export function placeMontree(r: any): [number, number] | null {
  const S = etats.get(r);
  return S && S.montree ? S.montree : null;
}

/** Dans le sable (longueur, triple) : ou montrer le sauteur, [d, demi], et de combien il s'est tourne ; null ailleurs. */
export function placeAuSable(r: any): { p: [number, number]; cap: number } | null {
  const S = etats.get(r);
  return (S && S.sol) || null;
}
