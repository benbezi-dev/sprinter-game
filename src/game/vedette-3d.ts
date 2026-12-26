// UN ATHLETE EN VRAI MAILLAGE, dans un jeu de troncs de cone.
//
// Le moteur dessine ses coureurs en troncs, un par morceau de membre : c'est ce
// qui en fait courir huit dans un virage, et c'est aussi pourquoi, de pres, un
// corps s'y lit comme un assemblage. Les vedettes — Meba-Mickael Zeze, Aurel
// Manga — ont un corps d'un seul tenant (fait dans Tripo, rigge par
// tools/blender/vedette_tripo.py) : ce module le pose et le rend, et
// drawRunner (sprinter-app.js) colle l'image a sa place.
//
// RIEN N'EST ANIME ICI. Les gestes sont ceux de pose() : la foulee canon, la
// fatigue, le rituel dans les blocs, le clap. pose() releve au passage les
// angles qu'il vient de calculer (r.squelette) ; on les donne aux os du
// maillage avec la meme convention — un angle absolu dans le plan de course,
// 0 le membre vers le bas, positif vers l'avant ; puis le roulis autour de
// l'axe de course, puis le lacet —, verifiee dans Blender. Le maillage ne peut
// donc pas faire un geste que ses tubes ne font pas.
//
// LA MEME CAMERA QUE LES TUBES. Un point du monde (x vers l'avant, y a gauche,
// z en haut) tombe a l'ecran en ((y - x) cos, -(x + y) sin - z), exactement
// comme dans drawSegmentFacets ; la profondeur est celle du tri des facettes
// (VIEW). La projection est donc ecrite a la main plutot que tiree d'une
// camera orthographique : c'est une axonometrie, pas une vue orthonormee.
//
// SA DOUBLURE. Tant que le maillage n'est pas charge, que WebGL manque ou que
// le rendu echoue, drawRunner dessine les tubes : on ne voit jamais un trou.

import * as THREE from 'three';
import { aDessine } from './toile-endormie';
import { chargeurGLTF, brancherKTX2 } from './chargeur-gltf';
import { compilerEnFond } from './compiler-en-fond';
import { habiller, teindre, type Teinte } from './athlete/corps-gens';

type Squelette = {
  hip: number[]; angB: number; lean: number; yawHip: number; yawTop: number; tete: number;
  /** `ouv` : le roulis de la cuisse et de la jambe, qui les ecarte (look.ouverture). */
  jambes: { side: number; th: number; sk: number; ft: number; yT: number; yS: number; yF: number; ouv?: number }[];
  /** `lB`, `lAv` : le lacet du bras et de l'avant-bras ; `epaule` : de combien l'epaule monte ; `main` : l'angle de la main sur l'avant-bras (attitudes des sauts). */
  bras: { side: number; a: number; f: number; rB: number; rAv: number; lB?: number; lAv?: number; epaule?: number; main?: number }[];
  /** LE DOS SE COURBE (course-3d/attitude-saut.ts) : l'angle de chaque vertebre, du bas vers le haut ; sans lui, le buste est d'un bloc (`lean`). */
  dos?: number[];
  /** Les doigts, du poing (0) a la main ouverte (1), quand `mains` ne suffit pas : ils s'ouvrent sans a-coup. */
  doigts?: number;
  // Mouvement de la ceinture scapulaire, en radians, propre aux exercices en appui.
  epaules?: { elevation: number; avance: number };
  mains: 'poing' | 'plat' | 'sol' | 'souple' | 'prise';
};

type Modele = {
  racine: THREE.Group;
  os: Map<string, THREE.Bone>;
  ordre: THREE.Bone[];
  /** L'orientation de chaque os au repos, dans le repere du modele. */
  repos: Map<THREE.Bone, THREE.Quaternion>;
  reposLocal: Map<THREE.Bone, THREE.Quaternion>;
  /** Le parent du bassin, au repos : pour y poser la hanche. */
  bassinParent: THREE.Matrix4;
  /** Un corps des gens (athlete/corps-gens.ts) : ses zones a teindre au look de chaque dessin. */
  teinte?: Teinte;
};

// Le repere du modele (glTF, y en haut) vers celui du jeu (z en haut) :
// Blender exporte (x, y, z) en (x, z, -y).
const Q = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
const Qi = Q.clone().invert();
const qQ = new THREE.Quaternion().setFromRotationMatrix(Q);
const qQi = qQ.clone().invert();

/** De combien la peau remonte a l'ecran du jeu (lineaire : 1,9 = x1,33 en sRGB). */
const ECLAIRCIR_PEAU = 1.9;

/**
 * LE LISERET DES TRONCS (eclairer, sprinter-app.js) : les faces rasantes de la
 * silhouette s'allument, un peu plus quand elles regardent le ciel. Les troncs
 * l'ont, le maillage ne l'avait pas : a cote d'eux, l'athlete se fondait dans
 * la piste — un short marine sur une piste bleue. Meme forme que le leur :
 * le carre du bord, de 0,26 (vers le sol) a 1 (vers le ciel).
 */
const LISERET = 0.12;

/**
 * LES FACETTES DES TRONCS : une face, une teinte. Le jeu dessine ses coureurs
 * en facettes ; lisse, l'athlete detonnait a cote d'eux, plus mou et plus
 * sombre. Chaque triangle recoit sa normale (la geometrie est desindexee) :
 * elle suit les os comme les autres, sans dependre de la projection.
 */
const FACETTES = true;

/** Le haut du monde, dans le repere de la vue : pose a chaque dessin (dessiner). */
const HAUT = new THREE.Vector3(0, 1, 0);

/**
 * Le liseret, greffe dans le shader standard, juste avant la couleur finale.
 * LE BORD SE LIT SUR |N.z|, PAS SUR LA DIRECTION DU REGARD : la vue du jeu est
 * ecrite a la main (dessiner), et son axe z part a l'oppose de l'oeil — le
 * produit avec `geometryViewDir` changeait de signe, et tout le corps passait
 * pour un bord (un athlete gris). Le ciel se lit sur le haut du monde (HAUT).
 */
function liseret(m: any) {
  m.onBeforeCompile = (sh: any) => {
    sh.uniforms.uLiseret = { value: LISERET };
    sh.uniforms.uHaut = { value: HAUT };
    sh.fragmentShader = 'uniform float uLiseret;\nuniform vec3 uHaut;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', [
      'float bord = 1.0 - abs( geometryNormal.z );',
      'float ciel = 0.5 + 0.5 * dot( geometryNormal, uHaut );',
      'outgoingLight += uLiseret * bord * bord * ( 0.26 + 0.74 * ciel ) * vec3( 0.86, 0.92, 1.0 );',
      '#include <opaque_fragment>'].join('\n'));
  };
  m.needsUpdate = true;
}

const modeles = new Map<string, Modele>();
const enCours = new Map<string, Promise<Modele | null>>();
let rendu: THREE.WebGLRenderer | null = null;
let refuse = false;
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera();
camera.matrixAutoUpdate = false;

function moteur(): any { return (globalThis as any).SprinterCore; }

/** Le chemin d'un fichier de public/, sous la base du deploiement. */
function url(chemin: string): string {
  return import.meta.env.BASE_URL.replace(/\/?$/, '/') + chemin.replace(/^\//, '');
}

function renduWebGL(): THREE.WebGLRenderer | null {
  if (rendu || refuse) return rendu;
  try {
    const cv = document.createElement('canvas');
    rendu = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, premultipliedAlpha: true });
    brancherKTX2(rendu);
    rendu.setPixelRatio(1);
    rendu.outputColorSpace = THREE.SRGBColorSpace;
    rendu.toneMapping = THREE.NoToneMapping;
    rendu.setClearColor(0x000000, 0);
    lumieres();
  } catch {
    refuse = true; rendu = null;
  }
  return rendu;
}

/**
 * LA LUMIERE DU STADE : celle des facettes (LIGHT, sprinter-core.js) — un
 * soleil haut, et un ciel qui remplit les ombres. Les tubes melangent une part
 * fixe et une part tournee vers le soleil ; un soleil et un ciel font la meme
 * chose, sur une peau lisse.
 */
function lumieres() {
  const L = (moteur() && moteur().LIGHT) || [0.4, -0.3, 0.87];
  const soleil = new THREE.DirectionalLight(0xffffff, 3.0);
  soleil.position.set(L[0] * 10, L[1] * 10, L[2] * 10);
  scene.add(soleil); scene.add(soleil.target);
  const ciel = new THREE.HemisphereLight(0xdfe8ff, 0x6a5040, 1.5);
  ciel.position.set(0, 0, 1);
  scene.add(ciel);
}

/**
 * LA FINITION PREMIUM NE PAIE PAS CE CHARGEMENT. La couche de finition
 * (rendu-premium.js) se regle sur le temps des images : quand elles trainent,
 * elle descend d'un palier — et l'ultra, une fois perdu, l'est pour de bon.
 * Or three.js, le contexte WebGL, le fichier et le dessin d'essai se paient
 * une fois, sur le fil du jeu : un travail qui finit, pas ce que l'appareil
 * tient. Tant qu'un maillage arrive, ces images-la ne se jugent donc pas,
 * comme celles du public d'avance (chargement.ts) — ou qu'il ait ete
 * demande : l'accueil, la fiche d'un defi, ou la course elle-meme.
 *
 * Reposee a chaque image tant qu'il arrive, et APRES CHAQUE ETAPE LOURDE :
 * l'image qui suit un a-coup le mesure, et elle doit encore tomber dans la
 * fenetre, quelle que soit la longueur de l'a-coup.
 */
function nePasJuger() {
  const P = (globalThis as any).RenduPremium;
  if (P) P.composeDAvance = Math.max(P.composeDAvance || 0, performance.now() + 1000);
}

/** Ne rien juger tant que `p` n'est pas tenue. */
function sansJugement(p: Promise<unknown>) {
  let tenue = false;
  const tenir = () => { nePasJuger(); if (!tenue) requestAnimationFrame(tenir); };
  tenir();
  p.then(() => { tenue = true; nePasJuger(); });
}

/** Charger un maillage d'athlete. Rend null s'il ne peut pas l'etre. */
export function charger(chemin: string): Promise<Modele | null> {
  if (modeles.has(chemin)) return Promise.resolve(modeles.get(chemin)!);
  if (enCours.has(chemin)) return enCours.get(chemin)!;
  // (le module de three.js vient d'etre evalue, le contexte d'etre cree)
  const R = renduWebGL();
  nePasJuger();
  if (!R) return Promise.resolve(null);
  const p = new Promise<Modele | null>((ok) => {
    const chargeur = chargeurGLTF();
    chargeur.load(url(chemin), (gltf) => {
      nePasJuger();
      let m: Modele;
      try { m = preparer(gltf.scene); } catch { ok(null); return; } finally { nePasJuger(); }
      // pret() reste faux jusqu'ici : les tubes tiennent la place pendant
      // que ses shaders se compilent
      prechauffer(m).then(() => { modeles.set(chemin, m); ok(m); });
    }, undefined, () => ok(null));
  });
  enCours.set(chemin, p);
  sansJugement(p);
  // UN ECHEC NE CONDAMNE PAS LES DEMANDES SUIVANTES. Le maillage se demande
  // d'avance, a l'accueil (chargement.ts) : un reseau coupe a ce moment-la ne
  // doit pas laisser la course qui suit sans lui. Elle le redemandera.
  p.then((m) => { if (!m) enCours.delete(chemin); });
  return p;
}

/**
 * Le degrade de la barbe (teinte_barbe, meba_maillage.py) va de la peau, en
 * haut de la joue, a sa couleur pleine. Chaque sommet est donc sur la droite
 * barbe -> peau : on y lit sa part de peau, et cette part s'eclaircit comme la
 * peau. Les deux bouts sont ceux du degrade lui-meme, son sommet le plus
 * sombre et le plus clair.
 */
function fondreDansLaPeau(g: THREE.BufferGeometry) {
  const c = g.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!c || c.count < 2) return;
  const lum = (i: number) => c.getX(i) * 0.2126 + c.getY(i) * 0.7152 + c.getZ(i) * 0.0722;
  let iB = 0, iP = 0;
  for (let i = 1; i < c.count; i++) {
    if (lum(i) < lum(iB)) iB = i;
    if (lum(i) > lum(iP)) iP = i;
  }
  const b = [c.getX(iB), c.getY(iB), c.getZ(iB)], p = [c.getX(iP), c.getY(iP), c.getZ(iP)];
  const d = [p[0] - b[0], p[1] - b[1], p[2] - b[2]];
  const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
  if (dd < 1e-8) return;
  for (let i = 0; i < c.count; i++) {
    const v = [c.getX(i), c.getY(i), c.getZ(i)];
    const t = Math.max(0, Math.min(1, ((v[0] - b[0]) * d[0] + (v[1] - b[1]) * d[1] + (v[2] - b[2]) * d[2]) / dd));
    const k = t * (ECLAIRCIR_PEAU - 1);
    c.setXYZ(i, v[0] + p[0] * k, v[1] + p[1] * k, v[2] + p[2] * k);
  }
  c.needsUpdate = true;
}

function preparer(racineGltf: THREE.Object3D): Modele {
  const racine = new THREE.Group();
  racine.matrixAutoUpdate = false;
  racine.add(racineGltf);
  racineGltf.updateMatrixWorld(true);
  // UN CORPS DES GENS (la carte des zones dans sa deuxieme UV) : sa matiere teinte, ni facettes ni liseret
  let gens = false;
  racineGltf.traverse((o: any) => { if (o.isMesh && (o.geometry.getAttribute('uv1') || String(o.material?.name || '').startsWith('Coureur_'))) gens = true; });
  if (gens) {
    const teinte = habiller(racineGltf, null);
    // LES DEUX FACES (26/10) : le repere du coureur est un miroir, qui retourne le sens des faces.
    // Une vedette, d'une seule peau, n'en souffre pas ; sur un corps habille, seules les faces de
    // dos restaient : on voyait l'interieur du dos, et la peau sous les vetements par-dessus.
    racineGltf.traverse((o: any) => { if (o.isMesh) o.material.side = THREE.DoubleSide; });
    return finir(racine, racineGltf, teinte);
  }
  racineGltf.traverse((o: any) => {
    if (o.isMesh) {
      o.frustumCulled = false;
      if (FACETTES && o.geometry.index) {
        o.geometry = o.geometry.toNonIndexed();
        o.geometry.computeVertexNormals();
      }
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) liseret(m);
      // LA PEAU, ECLAIRCIE POUR LE STADE. Sa teinte est celle des portraits
      // (Cycles, un studio sombre) ; sous le soleil et le ciel de la piste
      // elle tombait presque au noir, bien plus sombre que sa doublure en
      // tubes. On la remonte ici, au chargement, sans toucher aux portraits.
      // (Les corps Tripo portent tout dans une seule texture : la meme
      // eclaircie y est cuite par vedette_tripo.py, et aucune de leurs
      // matieres ne porte ces noms.)
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        // et les levres avec elle : la levre du bas est plus claire que la
        // peau, celle du haut plus sombre — eclaircie seule, la peau passait
        // devant les deux
        if (m && (m.name === 'Meba_peau' || m.name.startsWith('Meba_levre')) && m.color) {
          m.color.multiplyScalar(ECLAIRCIR_PEAU);
        }
        // et la barbe la ou elle se fond dans la joue : son degrade part de la
        // peau des portraits, plus sombre que celle-ci — un aplat brun barrait
        // la joue entre l'oeil et la barbe
        // (et les cheveux : leur degrade des cotes et de la nuque part lui
        // aussi de la peau)
        if (m && (m.name === 'Meba_barbe' || m.name === 'Meba_cheveux')) fondreDansLaPeau(o.geometry);
      }
    }
  });
  return finir(racine, racineGltf);
}

function finir(racine: THREE.Group, racineGltf: THREE.Object3D, teinte?: Teinte): Modele {
  const os = new Map<string, THREE.Bone>();
  racineGltf.traverse((o: any) => { if (o.isBone) os.set(o.name, o); });
  const prof = (b: THREE.Object3D) => { let n = 0; while (b.parent) { b = b.parent; n++; } return n; };
  const ordre = [...os.values()].sort((a, b) => prof(a) - prof(b));
  const repos = new Map<THREE.Bone, THREE.Quaternion>();
  const reposLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const inv = new THREE.Matrix4().copy(racineGltf.matrixWorld).invert();
  for (const b of ordre) {
    const m = new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld);
    repos.set(b, new THREE.Quaternion().setFromRotationMatrix(m));
    reposLocal.set(b, b.quaternion.clone());
  }
  const bassin = os.get('pelvis')!;
  const bassinParent = new THREE.Matrix4().multiplyMatrices(inv, bassin.parent!.matrixWorld);
  scene.add(racine);
  racine.visible = false;
  return { racine, os, ordre, repos, reposLocal, bassinParent, teinte };
}

/**
 * SES SHADERS SONT COMPILES AVANT QU'IL N'APPARAISSE. Un maillage tout juste
 * charge n'a encore rien sur la carte graphique : son premier R.render()
 * compilait les programmes (le standard de three.js, avec les os et le
 * liseret), montait texture, geometrie et os, et la premiere copie vers la
 * toile du jeu preparait son chemin — d'un bloc, au milieu d'une image de la
 * course. Pres d'une demi-seconde de gel (480 ms mesurees dans Chromium,
 * 35 pour les images suivantes).
 *
 * C'est donc fait ici, au chargement, pendant que drawRunner dessine encore
 * les tubes (pret() reste faux jusqu'au bout) :
 *   1. compileAsync : la carte compile en arriere-plan
 *      (KHR_parallel_shader_compile), et le jeu continue de courir ;
 *   2. un dessin d'essai, jamais montre : il lie les programmes et monte
 *      texture, geometrie et os ;
 *   3. ON ATTEND QUE LA CARTE L'AIT FAIT POUR DE BON. WebGL ne fait que
 *      mettre le dessin en file, et le pilote acheve ses shaders au premier
 *      trace qu'il execute : sans cette attente, tout retombait sur le
 *      premier vrai dessin. Une barriere (fenceSync), sondee entre deux
 *      images : le jeu ne l'attend jamais ;
 *   4. une premiere copie de l'image vers une toile 2D de brouillon : celle
 *      de dessiner() ne paie plus la mise en route.
 * La meme scene, les memes lumieres, la meme sortie que dessiner() : les
 * programmes compiles ici sont ceux qu'il reprendra. Sans l'extension, la
 * compilation n'est que lancee en 1 et le dessin d'essai l'attend — mais
 * entre deux images, a l'arrivee du maillage, plus a son apparition.
 * Ne rejette jamais : si l'essai echoue, le premier vrai dessin fera le
 * reste, comme avant.
 */
async function prechauffer(m: Modele) {
  const R = rendu;
  if (!R) return;
  try {
    // (une carte qui ne repond plus — contexte perdu — ne finit jamais de
    // compiler : on n'attend pas le maillage pour toujours)
    const compile = compilerEnFond(R, m.racine, camera, scene);   // (et non compileAsync : voir compiler-en-fond.ts)
    nePasJuger();
    await Promise.race([compile, attendre(4000)]);
    await apresUneImage();
    m.racine.visible = true;
    R.render(scene, camera);
    m.racine.visible = false;
    nePasJuger();
    await carteAJour(R);
    await apresUneImage();
    const brouillon = document.createElement('canvas');
    brouillon.width = brouillon.height = 1;
    brouillon.getContext('2d')?.drawImage(R.domElement, 0, 0, 1, 1);
  } catch { /* voir plus haut */ }
  nePasJuger();
  m.racine.visible = false;
}

/** Quand la carte a execute tout ce qu'on lui a demande — sans jamais bloquer le jeu. */
function carteAJour(R: THREE.WebGLRenderer): Promise<void> {
  const gl = R.getContext() as WebGL2RenderingContext;
  const f = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
  if (!f) return Promise.resolve();
  gl.flush();
  const t0 = performance.now();
  return new Promise((ok) => {
    const voir = () => {
      // (l'etat d'une barriere ne change qu'entre deux taches : on repasse)
      if (gl.isContextLost() || performance.now() - t0 > 4000
          || gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.SIGNALED) {
        if (!gl.isContextLost()) gl.deleteSync(f);
        ok();
      } else setTimeout(voir, 16);
    };
    setTimeout(voir, 16);
  });
}

function attendre(ms: number): Promise<void> {
  return new Promise((ok) => setTimeout(ok, ms));
}

/** Juste apres une image : l'essai a tout le temps jusqu'a la suivante. */
function apresUneImage(): Promise<void> {
  return new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
}

export function pret(chemin: string): boolean { return modeles.has(chemin); }

// --- LA POSE -------------------------------------------------------------------
const _R = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qa = new THREE.Quaternion();
const _v = new THREE.Vector3();

const _Gz = new THREE.Matrix4(), _Gx = new THREE.Matrix4(), _Gy = new THREE.Matrix4();

/** L'orientation du jeu (lacet . roulis . angle), passee dans le repere du modele. */
function orientation(a: number, roule: number, lacet: number, out: THREE.Quaternion) {
  // (les memes produits qu'avant, dans des matrices de travail : plus trois matrices neuves par os et par image)
  const g = _Gz.makeRotationZ(lacet)
    .multiply(_Gx.makeRotationX(roule))
    .multiply(_Gy.makeRotationY(-a));
  _R.multiplyMatrices(Qi, g).multiply(Q);
  return out.setFromRotationMatrix(_R);
}

// Les doigts : un poing pour courir, la main plate pour frapper, ouverte au sol.
const PHALANGES = ['index', 'middle', 'ring', 'pinky'];
// (sol, 4/12 : le pont des blocs, doigts presque tendus sur la piste — repliees a 0,35 / 0,30, la main faisait un poing)
// (souple, 14/12 : la main d'un sprinteur, a peine repliee. Le poing ferme creuse des griffes dans certaines mains Meshy ;
//  a la taille du geant de l'ouverture, 7 m, l'auteur les voit : « l'asset geant a des doigts deformes »)
const COURBE = { prise: [0.65, 1.16, 0.75], souple: [0.28, 0.36, 0.24], poing: [1.25, 1.45, 1.05], plat: [0.08, 0.06, 0.04], sol: [0.12, 0.10, 0.08] };
const POUCE = { prise: [0.12, 0.28, 0.22], souple: [0.1, 0.12, 0.1], poing: [0.35, 0.55, 0.45], plat: [0.05, 0.05, 0.05], sol: [0.15, 0.2, 0.2] };
const _courbe = [0, 0, 0], _pouce = [0, 0, 0];
/**
 * LA CHARNIERE DES DOIGTS (6/12/2026, l'auteur : « fais attention aux rigs des doigts, je ne veux pas qu'ils soient
 * deformes »). Chaque phalange se pliait autour de SON axe X local : juste sur les corps faits pour le jeu, mais les
 * corps riggés sur Mixamo arrivent avec des phalanges tournees de 16 a 46° sur elles-memes — le poing tordait les
 * doigts en travers et etirait la peau jusqu'a dix fois (tools/assets/doigts-poing.mjs). L'axe se lit maintenant sur
 * la main au repos (pose de liaison de la peau) : perpendiculaire au doigt et a la paume, oriente pour que l'angle
 * replie vers la paume. Sur les anciens corps il retombe sur leur X. Le pouce garde son X (il ne se replie qu'a peine).
 */
const _qb = new THREE.Quaternion();
function charnieresDuModele(m: Modele): Map<THREE.Bone, THREE.Vector3> {
  const deja = (m as any).charnieres as Map<THREE.Bone, THREE.Vector3> | undefined;
  if (deja) return deja;
  const out = new Map<THREE.Bone, THREE.Vector3>();
  (m as any).charnieres = out;
  let sk: THREE.Skeleton | null = null;
  m.racine.traverse((o: any) => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.some((b: THREE.Bone) => b.name === 'hand_r')) sk = o.skeleton; });
  if (!sk) return out;
  const s = sk as THREE.Skeleton, liaison = new Map<string, THREE.Matrix4>();
  s.bones.forEach((b, i) => liaison.set(b.name, s.boneInverses[i].clone().invert()));
  const P = (n: string) => { const x = liaison.get(n); return x ? new THREE.Vector3().setFromMatrixPosition(x) : null; };
  for (const c of ['l', 'r']) {
    const h = P('hand_' + c), ix = P('index_01_' + c), pk = P('pinky_01_' + c);
    if (!h || !ix || !pk) continue;
    const paume = new THREE.Vector3().crossVectors(ix.sub(h), pk.sub(h)).normalize();
    if (c === 'l') paume.negate();
    for (const d of PHALANGES) for (const k of ['01', '02', '03']) {
      const nom = `${d}_${k}_${c}`, os = m.os.get(nom), x = liaison.get(nom);
      if (!os || !x) continue;
      const suite = k === '01' ? `${d}_02_${c}` : k === '02' ? `${d}_03_${c}` : `${d}_03_${c}_end`;
      let a = P(nom), b = P(suite);
      if (!b) { a = P(`${d}_02_${c}`); b = P(nom); }
      if (!a || !b) continue;
      const axe = new THREE.Vector3().crossVectors(b.sub(a).normalize(), paume).normalize();
      x.decompose(_v, _qb, new THREE.Vector3());
      if (axe.lengthSq() > 0.5) out.set(os, axe.applyQuaternion(_qb.invert()));
    }
  }
  return out;
}

/**
 * POSER SANS RIEN FABRIQUER (15/12/2026, fluidite). poser() tourne pour chaque corps a chaque image : il
 * fabriquait une table des cibles, une table des orientations, et pour chaque os deux ou trois quaternions
 * neufs et un decoupage de son nom — pres de 300 Ko par image a 9 coureurs, que le ramasse-miettes devait
 * reprendre en plein sprint. Les calculs sont les memes, operation pour operation ; ils se font dans des
 * objets gardes d'une image a l'autre :
 *  - les cibles dans une table qui reste, datee de l'appel (`_gen`) : un os sans cible a cet appel n'en a pas ;
 *  - pour chaque modele, une fois : l'indice du parent de chaque os dans `ordre` (le parent deja pose avant
 *    lui, comme la table le donnait), ce que son nom dit d'un doigt, et un quaternion par os pour sa pose.
 */
type Cible = { g: number; a: number; r: number; l: number };
const _cibles = new Map<string, Cible>();
let _gen = 0;
function viser(nom: string, a: number, r: number, l: number) {
  let c = _cibles.get(nom);
  if (!c) { c = { g: 0, a: 0, r: 0, l: 0 }; _cibles.set(nom, c); }
  c.g = _gen; c.a = a; c.r = r; c.l = l;
}
const JAMBE = { _l: ['thigh_l', 'calf_l', 'foot_l'], _r: ['thigh_r', 'calf_r', 'foot_r'] };
const BRAS = { _l: ['upperarm_l', 'lowerarm_l', 'hand_l'], _r: ['upperarm_r', 'lowerarm_r', 'hand_r'] };
type Gabarit = { ordre: THREE.Bone[]; n: number; parent: Int32Array; doigt: Int8Array; rang: Int8Array; monde: THREE.Quaternion[] };
const _qr = new THREE.Quaternion(), _qi = new THREE.Quaternion(), _Bi = new THREE.Matrix4();
function gabaritDe(m: Modele): Gabarit {
  const deja = (m as any).gabaritPose as Gabarit | undefined;
  if (deja && deja.ordre === m.ordre && deja.n === m.ordre.length) return deja;
  const n = m.ordre.length, parent = new Int32Array(n), doigt = new Int8Array(n), rang = new Int8Array(n);
  const vu = new Map<THREE.Bone, number>(), monde: THREE.Quaternion[] = [];
  for (let i = 0; i < n; i++) {
    const b = m.ordre[i];
    // (la table des orientations ne connaissait que les os deja poses a cet instant : le dernier pose s'il y en a deux)
    const ip = vu.get(b.parent as THREE.Bone);
    parent[i] = ip === undefined ? -1 : ip;
    vu.set(b, i);
    const d = b.name.split('_');
    doigt[i] = PHALANGES.includes(d[0]) ? 1 : d[0] === 'thumb' ? 2 : 0;
    rang[i] = Math.max(0, Math.min(2, (parseInt(d[1], 10) || 1) - 1));
    monde.push(new THREE.Quaternion());
  }
  const g = { ordre: m.ordre, n, parent, doigt, rang, monde };
  (m as any).gabaritPose = g;
  return g;
}

function poser(m: Modele, sq: Squelette, enVille = false) {
  _gen++;
  viser('pelvis', sq.angB, 0, sq.yawHip);
  // (la torsion du dos se partage entre les vertebres quand il se courbe)
  const dos = sq.dos, haut = dos ? dos[2] : sq.lean, tors = (k: number) => sq.yawHip + (sq.yawTop - sq.yawHip) * k;
  viser('spine_01', dos ? dos[0] : sq.lean, 0, dos ? tors(0.4) : sq.yawTop);
  viser('spine_02', dos ? dos[1] : sq.lean, 0, dos ? tors(0.75) : sq.yawTop);
  viser('spine_03', haut, 0, sq.yawTop);
  const elevation = sq.epaules?.elevation ?? 0, avance = sq.epaules?.avance ?? 0;
  viser('clavicle_l', haut, elevation, sq.yawTop - avance);
  viser('clavicle_r', haut, -elevation, sq.yawTop + avance);
  viser('neck_01', haut + sq.tete * 0.4, 0, sq.yawTop * 0.5);
  viser('head', haut + sq.tete, 0, sq.yawTop * 0.2);
  for (let i = 0; i < sq.jambes.length; i++) {
    const j = sq.jambes[i], noms = j.side > 0 ? JAMBE._l : JAMBE._r;
    // la cuisse et la jambe s'ecartent vers l'exterieur ; le pied reste a plat
    viser(noms[0], j.th, j.ouv || 0, j.yT);
    viser(noms[1], j.sk, j.ouv || 0, j.yS);
    viser(noms[2], j.ft, 0, j.yF);
  }
  for (let i = 0; i < sq.bras.length; i++) {
    const b = sq.bras[i], noms = b.side > 0 ? BRAS._l : BRAS._r;
    // Les corps Meshy ont le coude près du flanc au repos. Chaque clavicule
    // accompagne son bras, avec une légère élévation et une protraction
    // progressive. Les gestes imposés (exercices, siège) gardent leur pose.
    if (enVille) {
      const balancement = Math.sin(b.a - sq.lean);
      viser(b.side > 0 ? 'clavicle_l' : 'clavicle_r', sq.lean,
        b.side * (.035 + .065 * Math.abs(balancement)), sq.yawTop - .13 * b.side * balancement);
    }
    const bras = enVille ? b.side * (.265 + .045 * Math.abs(Math.sin(b.a))) : b.rB;
    const avantBras = enVille ? b.side * .04 : b.rAv;
    if (b.epaule) viser(b.side > 0 ? 'clavicle_l' : 'clavicle_r', haut, b.side * (elevation + b.epaule), sq.yawTop - b.side * avance);
    viser(noms[0], b.a, bras, sq.yawTop + (b.lB || 0));
    viser(noms[1], b.f, avantBras, sq.yawTop + (b.lAv || 0));
    viser(noms[2], b.f + (b.main || 0), avantBras, sq.yawTop + (b.lAv || 0));
  }
  let courbe = COURBE[sq.mains] || COURBE.poing, pouce = POUCE[sq.mains] || POUCE.poing;
  if (sq.doigts != null) {
    const k = sq.doigts;
    for (let i = 0; i < 3; i++) { _courbe[i] = COURBE.poing[i] + (COURBE.plat[i] - COURBE.poing[i]) * k; _pouce[i] = POUCE.poing[i] + (POUCE.plat[i] - POUCE.poing[i]) * k; }
    courbe = _courbe; pouce = _pouce;
  }
  const charnieres = charnieresDuModele(m);
  const G = gabaritDe(m), ordre = m.ordre;
  for (let i = 0; i < G.n; i++) {
    const b = ordre[i];
    const qp = G.parent[i] >= 0 ? G.monde[G.parent[i]] : null;
    const c = _cibles.get(b.name);
    const qm = G.monde[i];
    if (c && c.g === _gen) {
      orientation(c.a, c.r, c.l, qm).multiply(m.repos.get(b)!);
    } else {
      // l'os suit son parent, avec son orientation de repos sous lui
      const qr = _qr.copy(m.reposLocal.get(b)!);
      if (G.doigt[i]) {
        const a = (G.doigt[i] === 2 ? pouce : courbe)[G.rang[i]];
        qr.multiply(_qa.setFromAxisAngle(charnieres.get(b) || _v.set(1, 0, 0), a));
      }
      if (qp) qm.copy(qp); else qm.identity();
      qm.multiply(qr);
    }
    b.quaternion.copy(qp ? _qi.copy(qp).invert().multiply(qm) : qm);
  }
  // la hanche : ou pose() l'a mise, le pivot des cuisses deux centimetres dessous
  const bassin = m.os.get('pelvis')!;
  _v.set(sq.hip[0], sq.hip[1], sq.hip[2] - 0.02).applyMatrix4(Qi);
  bassin.position.copy(_v.applyMatrix4(_Bi.copy(m.bassinParent).invert()));
}

// --- LE RENDU ------------------------------------------------------------------

/**
 * LA TOILE NE CHANGE PLUS DE TAILLE A CHAQUE IMAGE. L'image de l'athlete fait
 * Sd pixels de cote, et Sd suit le cadrage : pendant la presentation d'avant
 * le depart, la camera zoome (G.zoomPres) et Sd changeait a chaque image. Or
 * redimensionner la toile WebGL, c'est la reallouer, son antialiasing avec :
 * un a-coup par image, tout le zoom durant.
 *
 * L'image se rend donc dans un coin de la toile (setViewport), A LA MEME
 * DENSITE qu'avant. Le coin du bas a gauche, l'origine de WebGL : sans
 * decalage, la trame et l'antialiasing tombent exactement comme sur une toile
 * a sa taille (dans un autre coin, des bords de la silhouette changeaient de
 * dix-huit niveaux sur 255). Reste, le temps d'un zoom, l'arrondi de la copie
 * vers la toile du jeu : un niveau sur 255, invisible. La toile
 * grandit avec de la marge quand l'image la deborde (une poignee de fois sur
 * tout un zoom), et se resserre sur elle des que le cadrage est pose
 * (TOILE_POSEE_MS), ou d'un coup si elle devient deux fois trop grande : en
 * course, ou le cadrage ne bouge plus, elle a exactement la taille de
 * l'image, comme avant — pas un pixel de trop a effacer ni a copier.
 */
const TOILE_MAX = 2048, TOILE_MARGE = 1.25, TOILE_POSEE_MS = 500;
/** Le cote de la toile, en pixels ; 0 avant le premier dessin. */
let toile = 0;
let dernierSd = 0, poseDepuis = 0;

/** Le cote que doit avoir la toile pour une image de `Sd` pixels. */
function coteDeToile(Sd: number): number {
  const t = performance.now();
  if (Sd !== dernierSd) { dernierSd = Sd; poseDepuis = t; }
  if (Sd > toile) return toile ? Math.min(TOILE_MAX, Math.ceil(Sd * TOILE_MARGE)) : Sd;
  if (Sd < toile && (Sd * 2 < toile || t - poseDepuis > TOILE_POSEE_MS)) return Sd;
  return toile;
}

/**
 * Dessiner l'athlete dans `ctx`, a la place de ses tubes.
 *
 * `repere` : les images des trois axes par repereDuCoureur (sprinter-app.js) ;
 * (ax, ay) : l'origine du coureur a l'ecran ; k : pixels par metre du rig.
 * Rend faux si le maillage n'est pas pret — drawRunner dessine alors les tubes.
 */
export function dessiner(ctx: CanvasRenderingContext2D, chemin: string, sq: Squelette | null,
                         repere: number[][], ax: number, ay: number, k: number, look?: any): boolean {
  const m = modeles.get(chemin);
  const R = rendu;
  const C = moteur() && moteur().C;
  if (!m || !R || !sq || !C) return false;
  try {
    const S = Math.max(48, Math.min(1600, Math.ceil(k * 2.5)));
    const oy = S * 0.80;
    // L'IMAGE A LA DENSITE DE LA TOILE. Rendue a un pixel par point, puis
    // posee dans une toile qui en compte deux (G.dpr), elle s'agrandissait du
    // double : a cote des troncs, nets, l'athlete sortait flou. Elle est donc
    // rendue a la densite que porte `ctx` — sa transformation, qui suit celle
    // que le jeu s'accorde —, puis posee a sa taille.
    const tr = ctx.getTransform ? ctx.getTransform() : null;
    const dens = tr ? Math.max(1, Math.min(3, Math.hypot(tr.a, tr.b))) : 1;
    const Sd = Math.min(TOILE_MAX, Math.ceil(S * dens));
    const cote = coteDeToile(Sd);
    if (cote !== toile || R.domElement.width !== cote || R.domElement.height !== cote) {
      R.setSize(cote, cote, false);
      toile = cote;
    }
    // le coin du bas a gauche (voir LA TOILE, plus haut)
    R.setViewport(0, 0, Sd, Sd);
    poser(m, sq);
    if (m.teinte && look) teindre(m.teinte, m.racine, look);
    // le repere du coureur (tourne, bascule, miroir), puis le passage glTF -> jeu
    const [ex, ey, ez] = repere;
    const M = new THREE.Matrix4().set(ex[0], ey[0], ez[0], 0, ex[1], ey[1], ez[1], 0,
                                      ex[2], ey[2], ez[2], 0, 0, 0, 0, 1);
    m.racine.matrix.multiplyMatrices(M, Q);
    m.racine.matrixWorldNeedsUpdate = true;
    // l'axonometrie du jeu, ecrite a la main : ecran = ((y-x) cos, -(x+y) sin - z)
    const cs = C.ISO_COS, sn = C.ISO_SIN;
    const VIEW = new THREE.Vector3(cs, cs, -2 * cs * sn).normalize();
    const P = new THREE.Matrix4().set(
      -cs * k * 2 / S, cs * k * 2 / S, 0, 0,
      sn * k * 2 / S, sn * k * 2 / S, k * 2 / S, 1 - 2 * oy / S,
      VIEW.x / 4, VIEW.y / 4, VIEW.z / 4, 0,
      0, 0, 0, 1);
    // une vue orthonormee pour l'eclairage (le regard est VIEW), le reste
    // dans la projection : projection x vue = P
    const zc = VIEW.clone().negate();
    const xc = new THREE.Vector3(-1, 1, 0).addScaledVector(zc, -new THREE.Vector3(-1, 1, 0).dot(zc)).normalize();
    const yc = new THREE.Vector3().crossVectors(zc, xc);
    const V = new THREE.Matrix4().makeBasis(xc, yc, zc).invert();
    HAUT.set(0, 0, 1).transformDirection(V);
    camera.matrixWorld.copy(V).invert();
    camera.matrixWorldInverse.copy(V);
    camera.projectionMatrix.multiplyMatrices(P, new THREE.Matrix4().copy(V).invert());
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    for (const o of modeles.values()) o.racine.visible = o === m;
    R.render(scene, camera);
    m.racine.visible = false;
    ctx.drawImage(R.domElement, 0, toile - Sd, Sd, Sd, ax - S / 2, ay - oy, S, S);
    // (deux secondes sans athlete a dessiner : la toile rend sa memoire, jusqu'a 2048 px de cote avec
    // l'anticrenelage — toile-endormie.ts ; le prochain dessin la remet a la taille de l'image)
    aDessine(R, 2000, () => { R.setSize(1, 1, false); toile = 0; dernierSd = 0; });
    return true;
  } catch {
    return false;
  }
}

// La course en 3D (game/course-3d.ts) pose ses coureurs generiques avec la meme fonction.
// La ville de la carriere (game/athlete/ville.ts) pose ses habitants avec la meme fonction.
export { poser, charnieresDuModele };
export type { Modele, Squelette };

// Le moteur (sprinter-app.js, du JavaScript sans import) le trouve ici.
(globalThis as any).SprinterVedette3D = { charger, pret, dessiner };
