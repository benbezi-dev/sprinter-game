// LES GESTES ANIMES SUR L'ATHLETE 3D (2/12/2026, etape 2 du plan « niveau du jeu mobile ») : des clips
// animes sur un squelette UE5 (Tripo, Meshy : course, appel, reception, releve, sortie, celebration)
// poses sur le corps du jeu, qui porte les memes noms d'os. Le moteur garde la main : il decide de la
// position, du rythme et du resultat ; le clip ne donne que l'orientation des os, et se fond dans la
// pose du jeu avec un poids (0 : la pose du jeu, 1 : le clip).
//
// LE RECIBLAGE. Les deux squelettes n'ont pas la meme pose de repos : le jeu a les bras le long du corps
// (vedette-3d.ts), Tripo les a en A. Copier les rotations locales lèverait donc les bras de l'ecart des
// deux repos. Pour chaque os, on cherche la rotation constante K telle que
//     W_jeu(t) = G · W_clip(t) · K
// ou W est l'orientation de l'os dans le repere du modele, et G le quart de tour qui amene le repere du
// clip (regard, cote, haut) sur celui du jeu. K se calcule une fois : quand le clip met l'os dans la
// direction qu'il a au repos dans le jeu (rotation minimale A), le jeu doit etre au repos :
//     K = (A · G · R_clip)⁻¹ · R_jeu
// Un os sans enfant suivi (le pied, une torsion) prend le A de son parent ; la tete prend A = 1 (le regard du clip).
import * as THREE from 'three';
import { chargeurGLTF, fichierEnRoute } from '../chargeur-gltf';
import type { Modele } from '../vedette-3d';

/** Ce que l'athlete joue : `nom` du clip, `t` en secondes dans le clip, `w` son poids (0..1).
 * `bassin` : la part de la hauteur du bassin prise au clip (s'asseoir, se relever) ; 0 par defaut.
 * `doigts` : les doigts suivent le clip (une danse, une celebration) ; 'repos' : la main ouverte, doigts au repos du corps ;
 * sinon le jeu garde ses poings.
 * `lateral` : le bassin suit aussi le clip de cote et d'avant en arriere (le balancement d'une danse ; sans lui, le bassin
 * reste a l'aplomb du point de danse et ce sont les pieds qui glissent). */
export type Geste = { source: string; nom: string; t: number; w: number; bassin?: number; masque?: 'haut' | 'bas'; doigts?: boolean | 'repos'; lateral?: boolean };

/** Le haut du corps (masque 'haut') : un geste des bras par-dessus la marche que pose un autre clip ou le jeu.
 * (masque 'bas', 6/12 : l'inverse — les jambes d'un clip sous les bras de la posture : le crabe de Kouassi.) */
const HAUT_RE = /^(spine_0[1-5]|neck_0[12]|head|clavicle_|upperarm_|lowerarm_|hand_|index_|middle_|ring_|pinky_|thumb_)/;

/** Les os qui donnent la direction de chaque os (son enfant dans la chaine), dans l'ordre de preference : le
 * premier present dans les deux squelettes. Le rig complet (86 os, tripo-vers-jeu.mjs --complet) a cinq os de
 * colonne et deux de cou ; l'ancien corps, trois et un. */
const SUITE: Record<string, string[]> = {
  pelvis: ['spine_01'], spine_01: ['spine_02'], spine_02: ['spine_03'], spine_03: ['spine_04', 'neck_01'],
  spine_04: ['spine_05'], spine_05: ['neck_01'], neck_01: ['neck_02', 'head'], neck_02: ['head'],
  clavicle_l: ['upperarm_l'], upperarm_l: ['lowerarm_l'], lowerarm_l: ['hand_l'], hand_l: ['middle_01_l', 'middle_metacarpal_l'],
  clavicle_r: ['upperarm_r'], upperarm_r: ['lowerarm_r'], lowerarm_r: ['hand_r'], hand_r: ['middle_01_r', 'middle_metacarpal_r'],
  thigh_l: ['calf_l'], calf_l: ['foot_l'], foot_l: ['ball_l'],
  thigh_r: ['calf_r'], calf_r: ['foot_r'], foot_r: ['ball_r'],
};
// les doigts (3/12/2026, danses Meshy : 40 os de doigts) : metacarpe -> 1re phalange -> 2e -> 3e
for (const d of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (const c of ['l', 'r']) {
  SUITE[`${d}_metacarpal_${c}`] = [`${d}_01_${c}`];
  SUITE[`${d}_01_${c}`] = [`${d}_02_${c}`];
  SUITE[`${d}_02_${c}`] = [`${d}_03_${c}`];
}
/** Les os que le clip ne pilote jamais : la racine (le moteur place le corps), le tissu (il flotte tout seul).
 * (3/12 : le pied, les orteils et les torsions avaient ete bloques, la pointe rigide laissant sortir le pied ; la pointe
 * est maintenant pesee comme la peau du pied — corps.ts, poidsDeLaPeau — et suit le clip avec lui.) */
const LIBRE = /^(root$|tissu_)/;
/** Les doigts : le jeu ferme les poings, sauf si le geste demande `doigts`. */
const DOIGT = /^(index_|middle_|ring_|pinky_|thumb_)/;
/** LA POITRINE NE SE CREUSE PAS (l'auteur, 3/12 : « le torse rentre trop ») : bras croises devant, le clip roulait les
 * clavicules vers l'avant et la peau de la poitrine s'enfoncait. Les clavicules ne prennent qu'un tiers du clip ; le
 * bras, lui, le suit en entier. */
const RETENUE: Record<string, number> = { clavicle_l: 0.35, clavicle_r: 0.35 };

type Source = {
  clips: Map<string, THREE.AnimationClip>;
  /** les os de la source, parents avant enfants */
  ordre: string[];
  parent: Map<string, string | null>;
  reposLocal: Map<string, THREE.Quaternion>;
  /** orientation et position au repos, dans le repere de la scene du clip */
  R: Map<string, THREE.Quaternion>;
  P: Map<string, THREE.Vector3>;
  /** l'orientation, dans la scene, du parent (non os) du premier os */
  qHaut: THREE.Quaternion;
  hanche: number;
  /** les echantillonneurs : clip -> os -> rotation (et la translation du bassin) */
  interp: Map<string, Map<string, THREE.Interpolant>>;
  interpBassin: Map<string, THREE.Interpolant | null>;
};
const sources = new Map<string, Source | null | false>();

/** La source de gestes (un GLB : os + animations) ; null tant qu'elle charge, faux si elle manque. */
export function sourceDe(url: string): Source | null | false {
  if (!sources.has(url)) {
    sources.set(url, null);
    const base = ((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/');
    // (« chemin#lisse » : les clips du fichier, lisses dans le temps — voir lisserClip ; « chemin#sg » : filtre de
    // Savitzky-Golay, qui garde les coups secs des danses — voir filtrerClipSG)
    const [chemin, frag] = url.split('#');
    const adresse = base + chemin.replace(/^\//, '');
    fichierEnRoute(adresse).then(() => chargeurGLTF().loadAsync(adresse))
      .then((g) => sources.set(url, lireSource(g.scene, frag === 'lisse' ? g.animations.map((a) => lisserClip(a, 0.07))
        : frag === 'sg' ? g.animations.map((a) => filtrerClipSG(a, 4)) : g.animations)))
      .catch(() => sources.set(url, false));
  }
  return sources.get(url)!;
}

/** UN CLIP LISSE (4/12, l'auteur sur les perdants : « mouvements hasardeux et saccades ») : les clips Tripo tremblent,
 *  l'ecart d'une image a l'autre change de sens sans arret (la derivee seconde vaut la moitie de la premiere, mesure).
 *  Chaque cle devient la moyenne gaussienne (sigma en secondes) de ses voisines — quaternions ramenes du meme cote. */
export function lisserClip(clip: THREE.AnimationClip, sigma: number): THREE.AnimationClip {
  const c = clip.clone();
  for (const tr of c.tracks) {
    const n = tr.times.length, dim = tr.getValueSize();
    if (n < 3 || (dim !== 4 && dim !== 3)) continue;
    const v = tr.values, out = new Float32Array(v.length), T = tr.times;
    for (let i = 0; i < n; i++) {
      const acc = [0, 0, 0, 0]; let tot = 0;
      for (let j = i; j >= 0 && T[i] - T[j] <= 2.5 * sigma; j--) ajoute(j);
      for (let j = i + 1; j < n && T[j] - T[i] <= 2.5 * sigma; j++) ajoute(j);
      function ajoute(j: number) {
        const w = Math.exp(-((T[j] - T[i]) ** 2) / (2 * sigma * sigma));
        let sg = 1;
        if (dim === 4) { let d = 0; for (let k = 0; k < 4; k++) d += v[j * 4 + k] * v[i * 4 + k]; if (d < 0) sg = -1; }
        for (let k = 0; k < dim; k++) acc[k] += w * sg * v[j * dim + k];
        tot += w;
      }
      if (dim === 4) { const l = Math.hypot(acc[0], acc[1], acc[2], acc[3]) || 1; for (let k = 0; k < 4; k++) out[i * 4 + k] = acc[k] / l; }
      else for (let k = 0; k < 3; k++) out[i * 3 + k] = acc[k] / tot;
    }
    tr.values = out as any;
  }
  return c;
}

/** LE FILTRE DE SAVITZKY-GOLAY (4/12, l'auteur : « supprimer les micro-tremblements IA tout en conservant le dynamisme
 *  rythmique (snap) des pas »). Le flou gaussien de lisserClip arrondit aussi les coups secs d'une danse ; ce filtre
 *  ajuste un polynome de degre 3 sur 2m+1 cles autour de chacune : le tremblement (haute frequence) part, les pics
 *  et les arrets nets restent. Cles supposees regulieres (les clips Meshy : 30 i/s). Pres des bords la fenetre
 *  retrecit ; quaternions ramenes du meme cote puis renormalises. m = 4 : neuf cles, 0,3 s a 30 i/s. */
export function filtrerClipSG(clip: THREE.AnimationClip, m: number): THREE.AnimationClip {
  const c = clip.clone();
  // coefficients de lissage quadratique/cubique : c_j = (3(3M^2+3M-1) - 15 j^2) / ((2M-1)(2M+1)(2M+3))
  const coef = (M: number) => Array.from({ length: 2 * M + 1 }, (_, k) => {
    const j = k - M; return (3 * (3 * M * M + 3 * M - 1) - 15 * j * j) / ((2 * M - 1) * (2 * M + 1) * (2 * M + 3));
  });
  const tables = Array.from({ length: m + 1 }, (_, M) => (M < 2 ? null : coef(M)));
  for (const tr of c.tracks) {
    const n = tr.times.length, dim = tr.getValueSize();
    if (n < 5 || (dim !== 4 && dim !== 3)) continue;
    const v = Float32Array.from(tr.values as ArrayLike<number>), out = new Float32Array(v.length);
    if (dim === 4) for (let i = 1; i < n; i++) {           // (continuite des quaternions : q et -q sont la meme rotation)
      let d = 0; for (let k = 0; k < 4; k++) d += v[i * 4 + k] * v[(i - 1) * 4 + k];
      if (d < 0) for (let k = 0; k < 4; k++) v[i * 4 + k] = -v[i * 4 + k];
    }
    for (let i = 0; i < n; i++) {
      const M = Math.min(m, i, n - 1 - i), w = tables[M];
      for (let k = 0; k < dim; k++) {
        if (!w) { out[i * dim + k] = v[i * dim + k]; continue; }
        let a = 0; for (let j = -M; j <= M; j++) a += w[j + M] * v[(i + j) * dim + k];
        out[i * dim + k] = a;
      }
      if (dim === 4) { const l = Math.hypot(out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]) || 1; for (let k = 0; k < 4; k++) out[i * 4 + k] /= l; }
    }
    tr.values = out as any;
  }
  return c;
}

function lireSource(scene: THREE.Object3D, anims: THREE.AnimationClip[]): Source {
  scene.updateMatrixWorld(true);
  // (un GLB de gestes n'a que des os, sans peau : GLTFLoader n'en fait alors pas des Bone — on prend
  // tout l'arbre sous l'os `root`, ou sous `pelvis` s'il manque)
  const os = new Map<string, THREE.Object3D>();
  const tete = scene.getObjectByName('root') || scene.getObjectByName('pelvis');
  if (!tete) throw new Error('gestes : pas de squelette UE5');
  tete.traverse((o: any) => { if (!o.isMesh && o.name && !os.has(o.name)) os.set(o.name, o); });
  const prof = (b: THREE.Object3D) => { let n = 0; while (b.parent) { b = b.parent; n++; } return n; };
  const ordreOs = [...os.values()].sort((a, b) => prof(a) - prof(b));
  const s: Source = {
    clips: new Map(anims.map((a) => [a.name, a])), ordre: ordreOs.map((b) => b.name), parent: new Map(),
    reposLocal: new Map(), R: new Map(), P: new Map(), qHaut: new THREE.Quaternion(), hanche: 1,
    interp: new Map(), interpBassin: new Map(),
  };
  const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), e = new THREE.Vector3();
  for (const b of ordreOs) {
    s.parent.set(b.name, b !== tete && b.parent ? b.parent.name : null);
    s.reposLocal.set(b.name, b.quaternion.clone());
    m.multiplyMatrices(inv, b.matrixWorld).decompose(p, q, e);
    s.R.set(b.name, q.clone()); s.P.set(b.name, p.clone());
  }
  const haut = ordreOs[0].parent;
  if (haut) { m.multiplyMatrices(inv, haut.matrixWorld).decompose(p, q, e); s.qHaut.copy(q); }
  const pb = s.P.get('pelvis'), pf = s.P.get('foot_l');
  if (pb && pf) s.hanche = Math.max(0.05, pb.distanceTo(pf));
  return s;
}

function echantillonneurs(s: Source, nom: string): Map<string, THREE.Interpolant> | null {
  let t = s.interp.get(nom);
  if (t) return t;
  const clip = s.clips.get(nom);
  if (!clip) return null;
  t = new Map();
  let bassin: THREE.Interpolant | null = null;
  for (const piste of clip.tracks) {
    const [osNom, prop] = piste.name.split('.');
    if (prop === 'quaternion') t.set(osNom, (piste as any).createInterpolant());
    else if (prop === 'position' && osNom === 'pelvis') bassin = (piste as any).createInterpolant();
  }
  s.interp.set(nom, t);
  s.interpBassin.set(nom, bassin);
  return t;
}

/** Les rotations et la hauteur du bassin, une fois pour un couple (source, corps du jeu). */
type Lien = { G: THREE.Quaternion; K: Map<string, THREE.Quaternion>; hanche: number; haut: THREE.Vector3; bassin: THREE.Vector3 };
const liens = new WeakMap<Modele, Map<Source, Lien>>();

/** La position de chaque os au repos du corps du jeu, lue sur sa peau (bind) : la pose courante n'y entre pas. */
function reposDuJeu(m: Modele): Map<string, THREE.Vector3> {
  const P = new Map<string, THREE.Vector3>();
  const racine = m.racine.children[0];
  racine.traverse((o: any) => {
    if (!o.isSkinnedMesh || P.size) return;
    const sk = o.skeleton as THREE.Skeleton;
    // le repere de la peau au moment du lien, ramene a celui du modele
    racine.updateMatrixWorld(true);
    const versModele = new THREE.Matrix4().copy(racine.matrixWorld).invert().multiply(o.matrixWorld).multiply(o.bindMatrix);
    sk.bones.forEach((b, i) => {
      const w = new THREE.Matrix4().copy(sk.boneInverses[i]).invert();
      P.set(b.name, new THREE.Vector3().setFromMatrixPosition(w.premultiply(versModele)));
    });
  });
  return P;
}

function base(haut: THREE.Vector3, cote: THREE.Vector3): THREE.Matrix4 {
  const y = haut.clone().normalize();
  const x = cote.clone().addScaledVector(y, -cote.dot(y)).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

function lienDe(m: Modele, s: Source): Lien | null {
  let parSource = liens.get(m);
  if (!parSource) { parSource = new Map(); liens.set(m, parSource); }
  const deja = parSource.get(s);
  if (deja) return deja;
  const Pj = reposDuJeu(m);
  const need = ['pelvis', 'head', 'thigh_l', 'thigh_r', 'foot_l'];
  if (need.some((n) => !Pj.has(n) || !s.P.has(n))) return null;
  // G : le repere du clip (haut = bassin -> tete, cote = cuisse droite -> gauche) sur celui du jeu
  const Bs = base(s.P.get('head')!.clone().sub(s.P.get('pelvis')!), s.P.get('thigh_l')!.clone().sub(s.P.get('thigh_r')!));
  const hautJ = Pj.get('head')!.clone().sub(Pj.get('pelvis')!);
  const Bj = base(hautJ, Pj.get('thigh_l')!.clone().sub(Pj.get('thigh_r')!));
  const G = new THREE.Quaternion().setFromRotationMatrix(Bj.multiply(Bs.invert()));
  const K = new Map<string, THREE.Quaternion>();
  const A = new Map<string, THREE.Quaternion>();
  for (const b of m.ordre) {
    const n = b.name, Rs = s.R.get(n);
    if (LIBRE.test(n) || !Rs) continue;
    const suite = (SUITE[n] || []).find((c) => Pj.has(c) && s.P.has(c));
    let a: THREE.Quaternion | undefined;
    if (suite && Pj.has(n)) {
      const ds = s.P.get(suite)!.clone().sub(s.P.get(n)!).applyQuaternion(G);
      const dj = Pj.get(suite)!.clone().sub(Pj.get(n)!);
      if (ds.lengthSq() > 1e-6 && dj.lengthSq() > 1e-6) a = new THREE.Quaternion().setFromUnitVectors(ds.normalize(), dj.normalize());
    }
    // (sans enfant suivi — torsions, os en bout — l'os prend le A de son parent dans le jeu)
    // LA TETE GARDE LE REGARD DU CLIP (3/12/2026) : le A du cou redresse le cou du corps sur celui du clip ; herite par
    // la tete, il basculait le visage d'autant. Le corps Meshy (h1v2 regenere) porte la tete 20° plus en avant que le
    // clip au repos : il regardait le ciel en courant. La tete prend donc l'orientation de la tete du clip (a = 1).
    if (!a && n === 'head') a = new THREE.Quaternion();
    if (!a) { const pn = (b.parent as any)?.name; a = (pn && A.get(pn)) ? A.get(pn)!.clone() : new THREE.Quaternion(); }
    A.set(n, a);
    // K = (A · G · R_clip)⁻¹ · R_jeu
    K.set(n, a.clone().multiply(G).multiply(Rs).invert().multiply(m.repos.get(b)!));
  }
  const lien: Lien = { G, K, hanche: Math.max(0.05, Pj.get('pelvis')!.distanceTo(Pj.get('foot_l')!)), haut: hautJ.normalize(), bassin: Pj.get('pelvis')!.clone() };
  parSource.set(s, lien);
  return lien;
}

const _ql = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _buf = new Float32Array(4);
const mondeClip = new Map<string, THREE.Quaternion>();
const mondeJeu = new Map<THREE.Bone, THREE.Quaternion>();
const _M = new THREE.Matrix4(), _M3 = new THREE.Matrix3();

/**
 * Pose le geste sur le corps du jeu, par-dessus la pose que poser() vient de lui donner.
 * Rend faux si la source ou le clip manque (rien n'est touche).
 */
export function appliquerGeste(m: Modele, g: Geste, entreeBoss = false): boolean {
  const w = Math.max(0, Math.min(1, g.w));
  if (!(w > 0.001)) return false;
  const s = sourceDe(g.source);
  if (!s) return false;
  const ech = echantillonneurs(s, g.nom);
  const clip = s.clips.get(g.nom);
  if (!ech || !clip) return false;
  const lien = lienDe(m, s);
  if (!lien) return false;
  const t = Math.max(0, Math.min(clip.duration, g.t));
  // 1. l'orientation de chaque os de la source a l'instant t, dans le repere de sa scene
  mondeClip.clear();
  for (const n of s.ordre) {
    const it = ech.get(n);
    if (it) { const r = it.evaluate(t) as Float32Array; _ql.fromArray(r).normalize(); } else _ql.copy(s.reposLocal.get(n)!);
    const pn = s.parent.get(n);
    const qp = pn ? mondeClip.get(pn)! : s.qHaut;
    mondeClip.set(n, qp.clone().multiply(_ql));
  }
  // 2. le corps du jeu : sa pose (celle du jeu) dans le repere du modele, os par os, parents d'abord
  mondeJeu.clear();
  for (const b of m.ordre) {
    const parent = b.parent as THREE.Bone;
    const qp = mondeJeu.get(parent);
    // (doigts 'repos' : la main ouverte — chaque phalange reprend sa rotation de repos par rapport a son parent)
    if (g.doigts === 'repos' && DOIGT.test(b.name)) {
      const rb = m.repos.get(b), rp = m.repos.get(parent);
      if (rb && rp) b.quaternion.slerp(_qa.copy(rp).invert().multiply(rb), w);
    }
    const qm = (qp ? qp.clone() : new THREE.Quaternion()).multiply(b.quaternion);
    const K = lien.K.get(b.name);
    const qc = K && mondeClip.get(b.name);
    if (K && qc && (!g.masque || (g.masque === 'haut') === HAUT_RE.test(b.name)) && (g.doigts === true || !DOIGT.test(b.name))) {
      _qa.copy(lien.G).multiply(qc).multiply(K);
      if (qm.dot(_qa) < 0) _qa.set(-_qa.x, -_qa.y, -_qa.z, -_qa.w);
      // Les entrées Mixamo laissent les deux épaules suivre le pas. Limiter les
      // grands écarts (bras croisés) avant d'ajouter les accents de chaque boss.
      const epaule = RETENUE[b.name];
      const part = entreeBoss && epaule != null
        ? Math.min(0.78, 0.32 / Math.max(0.001, qm.angleTo(_qa)))
        : epaule ?? 1;
      qm.slerp(_qa, w * part);
      b.quaternion.copy(qp ? qp.clone().invert().multiply(qm) : qm);
    }
    mondeJeu.set(b, qm);
  }
  // 3. la hauteur du bassin (s'asseoir, se relever), a l'echelle des jambes du jeu
  const kb = g.masque === 'haut' ? 0 : Math.max(0, Math.min(1, g.bassin || 0)) * w;
  const ib = s.interpBassin.get(g.nom);
  if (kb > 0 && ib) {
    const bassin = m.os.get('pelvis');
    const Ps = s.P.get('pelvis')!;
    const r = ib.evaluate(t) as Float32Array;
    // la position du bassin du clip dans la scene : celle de son parent (os) au repos, plus sa translation
    const pn = s.parent.get('pelvis');
    _v.fromArray(r);
    if (pn) {
      const Rp = s.R.get(pn)!, Pp = s.P.get(pn)!;
      _v.applyQuaternion(Rp).add(Pp);
    }
    const haut = _v2.set(0, 1, 0).applyQuaternion(s.qHaut);   // (le haut de la scene du clip)
    const dh = (_v.dot(haut) - Ps.dot(haut)) / s.hanche * lien.hanche * kb;
    // LE BASSIN EN ENTIER (12/12, danses recalees sur leur video) : hauteur et balancement partent du corps debout au repos,
    // pas de la pose du jeu — celle-ci flechit les genoux, la danse s'enfoncait de 10 cm dans la piste, pieds coupes.
    if (bassin && bassin.parent && g.lateral) {
      const ech = lien.hanche / s.hanche;
      const cible = _v.clone().sub(Ps).applyQuaternion(lien.G).multiplyScalar(ech).add(lien.bassin);
      const racine = m.racine.children[0];
      racine.updateMatrixWorld(true);
      bassin.position.lerp(cible.applyMatrix4(_M.copy(bassin.parent.matrixWorld).invert().multiply(racine.matrixWorld)), kb);
      return true;
    }
    if (bassin && bassin.parent && Math.abs(dh) > 1e-4) {
      // de dh le long du haut du jeu (repere du modele), exprime dans le repere du parent du bassin
      const racine = m.racine.children[0];
      racine.updateMatrixWorld(true);
      _M.copy(bassin.parent.matrixWorld).invert().multiply(racine.matrixWorld);
      bassin.position.add(_v.copy(lien.haut).multiplyScalar(dh).applyMatrix3(_M3.setFromMatrix4(_M)));
    }
  }
  return true;
}

/** La duree d'un clip (0 s'il manque ou charge encore). */
export function dureeDuGeste(source: string, nom: string): number {
  const s = sourceDe(source);
  return s ? (s.clips.get(nom)?.duration || 0) : 0;
}
