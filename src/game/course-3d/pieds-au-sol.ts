// LES PIEDS VERROUILLES AU SOL (4/12/2026, l'auteur : « verrouiller les appuis au sol via Foot Locking IK pendant chaque
// contact pied/sol pour supprimer 100 % du glissement »). Pendant un clip joue a l'arret (danse, gestes des perdants,
// course-3d/gestes.ts), un pied qui touche le sol et ne bouge presque plus est cloue a l'endroit ou il s'est pose (en
// coordonnees du monde) ; la jambe le rejoint par une IK a deux os (cuisse, mollet), le pied garde l'orientation du clip.
// Il se libere des que le clip le leve ou l'emmene franchement (un glisse voulu, un pas) : fondu d'entree 0,1 s, de
// sortie 0,15 s. En course, rien : la foulee du jeu (sprinter-core.js) pose ses appuis elle-meme. ?pieds=0 coupe tout.
import * as THREE from 'three';
import { Q } from './reglages';
import { reglagesDuClip } from './plans-danse';

const ACTIF = Q.get('pieds') !== '0';
const MARGE_SOL = 0.05;      // m du modele au-dessus du plus bas qu'il ait touche : encore au sol (pour se poser)
const MARGE_LEVE = 0.075;    // ... et pour se lever : l'ecart des deux evite que le clou saute d'une image a l'autre
const VITESSE_MAX = 0.35;    // m/s du modele : au-dela, le pied se deplace (pas, glisse)
const DECROCHE = 0.07;       // m : le clip emmene le pied plus loin que cela du clou, on le lache
const ENTREE = 0.1, SORTIE = 0.15;

type Pied = { cuisse: THREE.Bone; mollet: THREE.Bone; pied: THREE.Bone; bout: THREE.Bone;
  clou: THREE.Vector3 | null; lache?: boolean; w: number; prec: THREE.Vector3 | null };
type Etat = { pieds: Pied[]; sol: number };
const etats = new WeakMap<object, Etat | null>();

function etatDe(m: { os: Map<string, THREE.Bone> }): Etat | null {
  let e = etats.get(m);
  if (e !== undefined) return e;
  const pieds: Pied[] = [];
  for (const c of ['_l', '_r']) {
    const cuisse = m.os.get('thigh' + c), mollet = m.os.get('calf' + c), pied = m.os.get('foot' + c);
    if (!cuisse || !mollet || !pied || pied.parent !== mollet) continue;
    pieds.push({ cuisse, mollet, pied, bout: m.os.get('ball' + c) || pied, clou: null, w: 0, prec: null });
  }
  e = pieds.length === 2 ? { pieds, sol: Infinity } : null;
  etats.set(m, e);
  return e;
}

const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _t = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), cible = new THREE.Vector3(), k = new THREE.Vector3(),
  u = new THREE.Vector3(), v = new THREE.Vector3(), p = new THREE.Vector3();
const qRot = new THREE.Quaternion(), qPied = new THREE.Quaternion(), qOs = new THREE.Quaternion(), qPar = new THREE.Quaternion();
/** Position de l'os dans le repere du modele. */
const ici = (o: THREE.Object3D, out: THREE.Vector3) => out.setFromMatrixPosition(o.matrixWorld).applyMatrix4(_inv);
/** Orientation de l'os dans le repere du modele. */
const orient = (o: THREE.Object3D, out: THREE.Quaternion) => { _m.multiplyMatrices(_inv, o.matrixWorld).decompose(_t, out, _s); return out; };
/** Tourne l'os de `q` (rotation exprimee dans le repere du modele). */
function tourner(o: THREE.Bone, q: THREE.Quaternion) {
  orient(o, qOs); orient(o.parent!, qPar);
  o.quaternion.copy(qPar.invert().multiply(qRot.copy(q).multiply(qOs)));
  o.updateMatrixWorld(true);
}

/** Apres la pose, les clips et la place du corps dans le monde (matrice de la racine a jour). */
export function verrouillerPieds(m: any, r: any, dt: number) {
  if (!ACTIF) return;
  const e = etatDe(m);
  if (!e) return;
  // (une danse recalee sur sa video a deja ses appuis, poses au calcul : la clouer donnait un a-coup a chaque pas — jusqu'a
  // 114 m/s2 a la cheville contre 15 sans clou, mesure le 12/12, l'auteur : « les gestes manquent de fluidite »)
  // Un salut du haut du corps ne doit pas clouer les jambes de la posture
  // au sol pendant la remontée du genou. Le boss qui avance a aussi r.v = 0.
  const libre = r.attitudeBoss && (r.attitudeBoss.marche > 0 || r.attitudeBoss.danse || r.geste3D?.masque === 'haut');
  const actif = !!r.geste3D && !libre && (r.v || 0) < 0.3 && !reglagesDuClip(r.danseFete);
  const h = Math.min(0.05, Math.max(1 / 240, dt || 1 / 60));
  m.racine.updateMatrixWorld(true);
  const modele: THREE.Object3D = m.racine.children[0];
  _inv.copy(modele.matrixWorld).invert();
  for (const f of e.pieds) {
    const bas = ici(f.bout, p).y;
    if (bas < e.sol) e.sol = bas;
    const vitesse = f.prec ? p.distanceTo(f.prec) / h : 0;
    (f.prec ||= new THREE.Vector3()).copy(p);
    if (!actif) { f.clou = null; f.w = 0; continue; }
    const auSol = bas < e.sol + MARGE_SOL && vitesse < VITESSE_MAX;
    // le clou, en coordonnees du monde : le corps qui pivote (la danse se tourne vers la camera) ne l'emporte pas
    if (auSol && !f.clou) { f.clou = new THREE.Vector3().setFromMatrixPosition(f.pied.matrixWorld); f.lache = false; }
    // TENIR LE CLOU (hysteresis) : pour se poser, il faut etre bas ET presque immobile ; pour rester, il suffit de ne
    // pas se lever (MARGE_LEVE) ni d'etre emmene loin du clou par le clip (DECROCHE) — le tremblement du clip et un pivot
    // sur l'avant-pied ne le decrochent plus. (le clou reste pendant le fondu de sortie : la jambe le quitte en douceur)
    const tenir = !!f.clou && !f.lache && bas < e.sol + MARGE_LEVE && ici(f.pied, a).distanceTo(cible.copy(f.clou).applyMatrix4(_inv)) <= DECROCHE;
    if (f.clou && !tenir) f.lache = true;   // (lache une fois : il ne se reprend pas en plein fondu de sortie)
    f.w = Math.max(0, Math.min(1, f.w + (tenir ? h / ENTREE : -h / SORTIE)));
    if (f.w <= 0) { f.clou = null; continue; }
    // la cible : entre le pied du clip et le clou
    ici(f.pied, c);
    cible.copy(f.clou!).applyMatrix4(_inv).sub(c).multiplyScalar(f.w).add(c);
    if (cible.distanceToSquared(c) < 1e-8) continue;
    deuxOs(f, cible);
  }
}

/** IK analytique cuisse-mollet : le genou plie dans son plan actuel, puis la cuisse vise la cible ; le pied garde son orientation. */
function deuxOs(f: Pied, t: THREE.Vector3) {
  orient(f.pied, qPied);                                  // (l'orientation du pied selon le clip, a garder)
  ici(f.cuisse, a); ici(f.mollet, b); ici(f.pied, c);
  const lab = a.distanceTo(b), lbc = b.distanceTo(c);
  const lat = Math.max(Math.abs(lab - lbc) + 1e-4, Math.min(lab + lbc - 1e-4, a.distanceTo(t)));
  // 1. le genou : l'angle en B passe de theta0 a theta1 (loi des cosinus), autour de la normale du plan de la jambe
  u.copy(a).sub(b).normalize(); v.copy(c).sub(b).normalize();
  const theta0 = Math.acos(Math.max(-1, Math.min(1, u.dot(v))));
  const theta1 = Math.acos(Math.max(-1, Math.min(1, (lab * lab + lbc * lbc - lat * lat) / (2 * lab * lbc))));
  k.crossVectors(v, u);
  if (k.lengthSq() < 1e-10) k.set(0, 0, 1); else k.normalize();   // (jambe tendue : plier vers l'avant du modele)
  tourner(f.mollet, qRot.setFromAxisAngle(k, theta0 - theta1).clone());
  // 2. la cuisse : la cheville vise la cible
  ici(f.pied, c);
  u.copy(c).sub(a).normalize(); v.copy(t).sub(a).normalize();
  tourner(f.cuisse, new THREE.Quaternion().setFromUnitVectors(u, v));
  // 3. le pied reprend l'orientation du clip
  orient(f.mollet, qPar);
  f.pied.quaternion.copy(qPar.invert().multiply(qPied));
  f.pied.updateMatrixWorld(true);
}
/** (essai a la console) l'etat des deux pieds d'un modele : clou, poids, sol. */
export const etatDesPieds = (m: object) => etats.get(m);
