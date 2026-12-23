// LES ATTITUDES DU SAUTEUR, POSEES SUR LE CORPS (22/12/2026). La logique est dans game/sauts-attitudes.js (elle se teste
// dans Node) ; ici, la colle : lire le squelette que le moteur vient de poser (r.squelette), le meler a l'attitude du
// saut, le rendre a `poser` (vedette-3d.ts). La 2D ne passe pas par la : elle garde ses postures (longueur-rendu.js).
// ?attitudes=0 rend l'ancien geste, pour comparer.
import { Q } from './reglages';
import { attitudeDe, attitudeHauteur, adoucirPlace, etatNeuf, avancer, X, Z, BASSIN, D1, D2, D3, TETE, ROULIS, LBAS, LHAUT, DOIGTS, JAMBES, BRAS, N } from '../sauts-attitudes.js';

const ACTIF = Q.get('attitudes') !== '0';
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
 * Apres pose() : le corps de cette image. `S3` : G.obstacles.saut3D ; `ech` : metres du rig par metre.
 * Rend vrai si l'attitude a pris la main (le roulis du corps est alors dans r.roulis).
 */
export function poserAttitude(S3: any, r: any, ech: number): boolean {
  if (!ACTIF || !r.squelette || !S3) return false;
  const e = S3.etat(), haut = !!S3.hauteur;
  if (!e || (haut ? !e.place : e.dLocal == null)) return false;
  // (en hauteur, le canal X est l'ecart au coureur, dans son cap : ni abscisse, ni echelle)
  const d = haut ? 0 : e.dLocal, m = haut ? 1 : ech;
  let S = etats.get(r);
  // (avant l'elan, rien a poser ; et l'essai suivant repart d'un corps neuf, pas du sable)
  if (e.phase === 'attente' || e.phase === 'repos') { if (S) etats.delete(r); return false; }
  if (!S) { S = etatNeuf(); etats.set(r, S); }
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
    } else S.reste = 0;
  }
  // l'appui se prend en un rien : le pied rejoint la planche, puis n'en bouge plus
  const V = avancer(S, cible, cle, A ? A.fondu : 0.32, dt, A ? A.appuis : null, m, (A && A.prise) || 0.05, (A && A.sol) || null);
  if (cle === 'moteur' && !S.attente && S.t >= S.duree && !S.reste) return false;   // (la foulee du moteur, telle quelle)
  ecrire(r.squelette, r, V, d, m);
  return true;
}

/** Ou montrer le sauteur en hauteur, dans le monde du moteur : [d, demi] ; null : a la place du moteur. */
export function placeMontree(r: any): [number, number] | null {
  const S = etats.get(r);
  return S && S.montree ? S.montree : null;
}
