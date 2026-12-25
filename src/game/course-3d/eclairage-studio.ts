// LE STUDIO DE LA DANSE (4/12/2026, l'auteur : « un rig d'eclairage studio 3 points dedie aux celebrations vendues :
// Key Light chaude valorisante, Fill Light douce zero ombre noire sur le visage, Back/Rim Light sculptant les contours
// musculaires et les reflets des cheveux »). Pendant la scene de danse (danse-victoire.ts, G.sceneDanse), les reglages de
// lumiere des corps glissent en 0,6 s vers ceux du studio, puis reviennent a ceux du stade :
//   - KEY  : la lumiere de face du lisere (uLisereFace, haut-gauche de la camera, corps.ts lisere) ;
//   - FILL : la piece blanche (RoomEnvironment) plus forte sur les corps — aucune ombre ne reste noire ;
//   - RIM  : le contre-jour du lisere, blanc chaud, plus marque qu'en course.
// Le decor n'est pas touche : ce sont des lumieres des corps. ?studio=0 coupe tout.
import * as THREE from 'three';
import { uLisere, uLisereCoul, uLisereForce, uLisereFace, eclairerLesCorps, envDesCorps } from './corps';
import { renderer } from './scene';
import { Q } from './reglages';
import { pieceBlanche, aJour } from './cartes-lumiere';

const ACTIF = Q.get('studio') !== '0';
// (essai du 4/12 : face 1 et contre-jour 0,5 brulaient les pointes blanches — elles brillaient comme du chrome)
const STUDIO = { lisere: 1, coul: new THREE.Color(0xfff1e0), force: 0.35, face: 0.6, env: 0.6 };
const FONDU = 0.6;
let w = 0, tPrec = 0, piece: THREE.Texture | null = null;
let base: { lisere: number; coul: THREE.Color; force: number; face: number; env: THREE.Texture | null; envForce: number } | null = null;
const doux = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

/** A chaque image de la course 3D. */
export function eclairerLaScene(G: any) {
  if (!ACTIF) return;
  const maintenant = performance.now() / 1000, dt = tPrec ? Math.min(0.1, maintenant - tPrec) : 0;
  tPrec = maintenant;
  const v = G?.sceneVictoire?.danseur;   // (le vainqueur d'un meeting, qui n'est pas toujours le joueur)
  const voulu = v ? (v.danseT > 0 ? 1 : 0) : G?.sceneDanse && G.player && G.player.danseT > 0 ? 1 : 0;
  if (!base && !voulu) return;
  if (!base) {
    const e = envDesCorps();
    base = { lisere: uLisere.value, coul: uLisereCoul.value.clone(), force: uLisereForce.value, face: uLisereFace.value, env: e.env, envForce: e.force };
    if (renderer) piece = pieceBlanche(renderer);
  }
  w = Math.max(0, Math.min(1, w + (voulu ? dt : -dt) / FONDU));
  const k = doux(w), b = base;
  uLisere.value = b.lisere + (STUDIO.lisere - b.lisere) * k;
  uLisereCoul.value.copy(b.coul).lerp(STUDIO.coul, k);
  uLisereForce.value = b.force + (STUDIO.force - b.force) * k;
  uLisereFace.value = b.face + (STUDIO.face - b.face) * k;
  // (un stade sans lumiere d'environnement prend la piece blanche du studio, qui monte de zero)
  b.env = aJour(b.env); piece = aJour(piece);   // (le contexte graphique a pu se perdre pendant la danse)
  const env = b.env || piece, depart = b.env ? b.envForce : 0;
  eclairerLesCorps(k > 0 ? env : b.env, depart + (STUDIO.env - depart) * k);
  if (!voulu && w === 0) {
    uLisere.value = b.lisere; uLisereCoul.value.copy(b.coul); uLisereForce.value = b.force; uLisereFace.value = b.face;
    eclairerLesCorps(b.env, b.envForce);
    base = null;
  }
}
