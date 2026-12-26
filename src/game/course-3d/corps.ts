// LA COURSE EN VRAIE 3D — les coureurs en vrai maillage (decoupe de course-3d.ts, 11/11/2026).

import * as THREE from 'three';
import { extremes, semellesDuMaillage, type Semelle } from './semelles';
import { repartirTorsions, animerMeches } from './rig-secondaire';
import { verrouillerPieds } from './pieds-au-sol';
import { figerLaToile } from '../texture-stable';
import { chargeurGLTF, fichierEnRoute, rapprocherFichier } from '../chargeur-gltf';
import { clone as clonerSquelette } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { poser, type Modele } from '../vedette-3d';
import { appliquerGeste } from './gestes';
import { poserAppuisBoss } from './appuis-boss';
import { appliquerAttitudeBoss } from './attitude-boss';
import { soutenirDorsaux } from './epaules-boss';
import { zSol } from '../salle-3d';
import { OMBRES, Q } from './reglages';
import { ULTRA } from './paliers';
import { monde } from './scene';
import { salleActive } from './repere';
import { c3, refaireLeStade } from './stade';
import { premiumCle, tenueTripo, reglerTenueTripo, poserLeVisageDu } from '../athlete/corps-gens';
import { ATHLETES_PRO, FOULEES_RELEVEES } from '../athlete/athletes-pro';
import { athleteDuLook } from '../athlete/roster-course';
import { peauVolume } from './peau-volume';
import { poserLesMainsAuxBlocs } from './mains-blocs';

// --- LE CORPS EN VRAI MAILLAGE -------------------------------------------------
//
// Un seul corps generique (tools/blender/coureur_generique.py : Quaternius, CC0,
// passe par la chaine des vedettes), clone par coureur et teint a son look par
// zones. Il est pose par `poser` (vedette-3d.ts) sur r.squelette, que pose()
// releve des que r.squelette3D est vrai : memes angles que ses tubes. Tant qu'il
// n'est pas charge, ou si le chargement echoue, les tubes restent.
// shortcut: un corps d'homme pour tous, coureuses comprises — un corps de femme
// passe par le meme script le jour ou l'on va plus loin.
export const Qgl = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
// LES CORPS DU JEU (4/12) : les seize athletes pro, Meshy, convertis par tools/assets/tripo-vers-jeu.mjs (--complet
// --pieds-droits --torsions --cheveux). Peau, visage et cheveux sont CUITS dans leur texture. Le coureur prend son pro
// (`look.pro`) ou celui de son genre dont la peau est la plus proche (corps-gens.ts, premiumCle). Les anciens corps
// (Tripo h1v2..f4v2, Meshy h1v3, Rocketbox) sont ranges hors du jeu (l'auteur, 4/12 : « je ne veux pas que les anciens
// reapparaissent tant que je ne le demande pas ») : aucun repli vers eux, un corps pro qui ne charge pas en prend un
// autre de son genre. Charges a la demande (2 a 4 Mo chacun).
const premium = new Map<string, THREE.Object3D | null | false>();
/** Le fichier pro de ce corps (pro-nia...) : charge s'il l'est, null tant qu'il charge, faux s'il a echoue. */
function chargerPro(cle: string): THREE.Object3D | null | false {
  if (!premium.has(cle)) {
    premium.set(cle, null);
    chargeurGLTF().loadAsync(((import.meta as any).env?.BASE_URL || '/') + 'modeles/premium/' + cle + '.glb')
      .then((g) => { g.scene.userData.meshy = true; premium.set(cle, g.scene); })
      .catch(() => { premium.set(cle, false); });
  }
  return premium.get(cle)!;
}
/** Les corps charges une fois et reclones a chaque course : leurs textures restent sur le GPU (memoire.ts). */
export function sourcesEnCache(): THREE.Object3D[] {
  const l: THREE.Object3D[] = [];
  for (const c of [premium, maillages]) for (const o of c.values()) if (o) l.push(o);
  for (const o of [pointesTripo.homme, pointesTripo.femme]) if (o) l.push(o);
  return l;
}
/** Le corps du coureur : null tant qu'il charge, faux si aucun corps pro de son genre ne se charge. */
function premiumDe(look: any): THREE.Object3D | null | false {
  const ap = athleteDuLook(look);
  const voulu = chargerPro(ap ? String(ap.corps) : premiumCle(look));
  if (voulu !== false) return voulu;
  // (son fichier n'a pas pu venir : un autre athlete de son genre, jamais un ancien corps)
  const femme = look?.build === 'f';
  for (const a of ATHLETES_PRO) {
    if (!a.corps || (a.genre === 'female') !== femme) continue;
    const autre = chargerPro(a.corps);
    if (autre !== false) return autre;
  }
  return false;
}
/** La taille au repos du corps de reference du jeu (l'ancien coureur-homme.glb, mesuree le 4/12 : 1,6278 m) : chaque
 *  corps y est ramene, puis la taille du look decide (le squelette du jeu, sprinter-core.js, est regle dessus). */
export const HAUTEUR_REF = 1.6278;
/** Le corps du coureur et son echelle, pour en faire une copie (l'image remanente, effets.ts) ; null s'il n'est pas la. */
export function sourceDuCorps(r: any): { sc: THREE.Object3D; echelle: number } | null {
  const pr = r && r.look ? premiumDe(r.look) : null;
  return pr ? { sc: pr, echelle: HAUTEUR_REF / hauteurDe(pr) } : null;
}
let chargement: Promise<void> | null = null;
let pointesEnVol = 0;
// LES POINTES TRIPO (30/10, « genere des pointes d'athletisme sans la marque sur Tripo », puis « applique-les a tous les
// assets du jeu, tu peux varier les couleurs ») : le modele allege et cale sur chaque pied (scratchpad caler-pointes.py)
const pointesTripo: { homme: THREE.Object3D | null; femme: THREE.Object3D | null } = { homme: null, femme: null };
// echelle : un maillage Tripo n'a pas la taille du corps du jeu (Kouassi : 1,82 m au repos
// contre 1,54) — ramene a lui, il a la taille de son look comme les autres
export type Corps = { chausseEnSeance?: boolean; meshy?: boolean; m: Modele; mats: Record<string, THREE.MeshStandardMaterial>; echelle?: number; semelles?: Semelle[]; aChausser?: string; tissu?: Map<THREE.Bone, { a: number; w: number; p: number | null }>; tPrec?: number };
// LES POINTES SE POSENT SUR LA PISTE (14/11, « pieds coupes », « enfonces dans le sol ») : la pose vient du squelette
// du jeu, regle sur l'ancien corps ; sur les corps premium, la pointe Tripo (semelle plus epaisse) descendait de 4 a
// 7 cm SOUS la piste — il n'en restait que 2 a 4 cm au-dessus, la jambe semblait coupee a la cheville. Chaque pointe
// garde ses points extremes dans le repere de l'os du pied ; poserLeCorps remonte le corps de ce qui depasse.
const hauteurDe = (o: THREE.Object3D) => { const b = new THREE.Box3().setFromObject(o); return b.max.y - b.min.y; };
export const corps = new Map<any, Corps>();

// LE BLOC DE DEPART : la piece Blender des images 2D (pieces.blocs), exportee par
// tools/blender/bloc_depart_glb.py, fondue en un maillage par matiere : quatre
// appels de dessin pour les huit couloirs. Ses couleurs, perdues a l'export, sont
// celles de pieces.py. Tant qu'il n'est pas la, pas de blocs (jamais de bloc au trait).
export let blocLots: { geo: THREE.BufferGeometry; mat: THREE.Material }[] | null = null;
let blocDemande = false;
const BLOC_COULEURS: Record<string, number[]> = {
  aluminium: [190, 196, 208], fonte: [58, 62, 76], caoutchouc: [40, 42, 52], chariot: [204, 48, 54],
};
export function chargerLeBloc() {
  if (blocDemande) return;
  blocDemande = true;
  const base = (import.meta as any).env?.BASE_URL || '/';
  const l = chargeurGLTF();
  l.loadAsync(base + 'modeles/bloc-depart.glb').then(g => {
    g.scene.updateMatrixWorld(true);
    const parMat = new Map<string, THREE.BufferGeometry[]>();
    g.scene.traverse((o: any) => {
      if (!o.isMesh) return;
      const brut = o.geometry.clone().applyMatrix4(o.matrixWorld).toNonIndexed();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', brut.getAttribute('position'));
      geo.setAttribute('normal', brut.getAttribute('normal'));
      const n = o.material.name;
      if (!parMat.has(n)) parMat.set(n, []);
      parMat.get(n)!.push(geo);
    });
    blocLots = [...parMat].map(([n, gs]) => ({
      geo: mergeGeometries(gs)!,
      mat: new THREE.MeshLambertMaterial({ color: c3(BLOC_COULEURS[n], [128, 128, 128]) }),
    }));
    refaireLeStade();   // le stade se refait, avec ses blocs
  }).catch(() => { /* pas de blocs */ });
}

export function chargerLeCorps() {
  if (chargement) return;
  const base = (import.meta as any).env?.BASE_URL || '/';
  const l = chargeurGLTF();
  chargement = Promise.resolve();
  for (const genre of ['homme', 'femme'] as const) {
    pointesEnVol++;
    l.loadAsync(base + 'modeles/pointes-' + genre + '.glb').then(g => { pointesTripo[genre] = g.scene; }).catch(() => { /* les anciennes chaussures restent */ })
      .finally(() => { pointesEnVol--; });
  }
}

/** Son corps (ou ses pointes) charge encore : a cet instant, on ne verrait que ses tubes. Faux s'il est la, ou s'il ne viendra pas. */
export function corpsEnRoute(r: any): boolean {
  const c = corps.get(r);
  if (c) return !!c.aChausser && pointesEnVol > 0;
  if (!r || !r.look) return false;
  if (pointesEnVol > 0) return true;
  const m = r.look.maillage ? maillageDe(r.look.maillage) : false;
  return m === null || (m === false && premiumDe(r.look) === null);
}
/** A-t-il de quoi se montrer en 3D, tout de suite : son corps, ou celui d'un athlete pro ? */
export function aUnCorps(r: any): boolean {
  if (corps.get(r)) return true;
  if (!r || !r.look) return false;
  const m = r.look.maillage ? maillageDe(r.look.maillage) : false;
  return !!m || (m === false && !!premiumDe(r.look));
}
/** Est-il pret a se montrer ? Comme `corpsEnRoute`, mais sans rien demander au reseau. */
export function corpsPret(r: any): boolean {
  if (pointesEnVol > 0) return false;
  if (corps.get(r)) return true;
  if (!r || !r.look) return false;
  const m = r.look.maillage ? maillages.get(r.look.maillage) : false;
  if (m) return true;
  if (m !== false) return false;
  const ap = athleteDuLook(r.look), p = premium.get(ap ? String(ap.corps) : premiumCle(r.look));
  return p === false ? aUnCorps(r) : !!p;
}
/** UN CORPS DE SECOURS (`r.secours`, entree-boss.ts) : le sien n'est pas venu a temps. Il court toute la course dans celui
 *  d'un athlete deja charge, de son genre de preference : ni tubes, ni transformation en route. */
function corpsDeSecours(look: any): THREE.Object3D | null {
  let autre: THREE.Object3D | null = null;
  for (const a of ATHLETES_PRO) {
    const o = a.corps && premium.get(a.corps);
    if (!o) continue;
    if ((a.genre === 'female') === (look?.build === 'f')) return o;
    autre ??= o;
  }
  return autre;
}
/** Met ce corps dans le cache du navigateur, sans l'ouvrir : ses textures ne se decodent qu'une fois la course 3D creee
 *  (chargeur-gltf.ts, detectSupport). Il s'ouvre ensuite sans attendre le reseau. */
export function rapprocherLeCorps(chemin: string) {
  const base = ((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/');
  if (maillages.has(chemin)) return;
  const [prefere, repli] = fichiersDe(chemin);
  rapprocherFichier(base + prefere).then((ok) => { if (!ok && repli) return rapprocherFichier(base + repli); });
}

export function modeleDe(racineGltf: THREE.Object3D): Modele {
  const racine = new THREE.Group();
  racine.matrixAutoUpdate = false;
  racine.add(racineGltf);
  racineGltf.updateMatrixWorld(true);
  const os = new Map<string, THREE.Bone>();
  racineGltf.traverse((o: any) => {
    if (o.isBone) os.set(o.name, o);
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = OMBRES; }
  });
  const prof = (b: THREE.Object3D) => { let n = 0; while (b.parent) { b = b.parent; n++; } return n; };
  const ordre = [...os.values()].sort((a, b) => prof(a) - prof(b));
  const repos = new Map<THREE.Bone, THREE.Quaternion>(), reposLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const inv = new THREE.Matrix4().copy(racineGltf.matrixWorld).invert();
  for (const b of ordre) {
    repos.set(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld)));
    reposLocal.set(b, b.quaternion.clone());
  }
  const bassin = os.get('pelvis')!;
  const bassinParent = new THREE.Matrix4().multiplyMatrices(inv, bassin.parent!.matrixWorld);
  return { racine, os, ordre, repos, reposLocal, bassinParent } as Modele;
}

const SANS_CHEVEUX = new Set(['ras', 'shaved']);
// LE LISERE DES ATHLETES (Stade d'Or). Pour qu'on les voie au depart dans un stade
// volontairement sombre, ce sont EUX qu'on eclaire, pas le decor : un contre-jour dore
// sur leurs contours et un rien de lumiere propre. Des flaques et des faisceaux poses sur
// la piste « cassaient le style du stade » (l'auteur, 22/10). Eteint (0) ailleurs.
export const uLisere = { value: 0 }, uLisereCoul = { value: new THREE.Color(0xffc76b) }, uLisereForce = { value: 0.9 }, uLisereFace = { value: 0 };
// LES LED DE LA SALLE (« au moins 800 lux », « pas de spot directement sur eux, plusieurs LED dans le stade »,
// l'auteur, 29/10) : sous le toit, les corps baignent dans la lumiere d'une piece eclairee de partout
// (RoomEnvironment), la nuit dehors comme le jour. Le decor garde sa lumiere cuite. null ailleurs.
let envCorps: THREE.Texture | null = null, envForce = 0.5;
function eclairerCorps(m: THREE.MeshStandardMaterial) {
  const force = envForce * (m.userData.gainLumiere ?? 1);   // (les pointes : moins, voir lisere)
  if (m.envMap === envCorps && m.envMapIntensity === force) return;
  if (m.envMap !== envCorps) m.needsUpdate = true;
  m.envMap = envCorps; m.envMapIntensity = force;
}
// (les corps deja poses quand le stade change ; `force` : l'intensite de cette lumiere — 0,5 en salle, moins de jour,
// plus dans le studio de la danse, course-3d/eclairage-studio.ts)
export function eclairerLesCorps(env: THREE.Texture | null, force = 0.5) {
  envCorps = env; envForce = force;
  for (const c of corps.values()) c.m.racine.traverse((o: any) => { if (o.isMesh) for (const m of [].concat(o.material)) eclairerCorps(m); });
}
/** La lumiere d'environnement des corps en ce moment (texture, intensite). */
export const envDesCorps = () => ({ env: envCorps, force: envForce });
// LES VETEMENTS RESTENT SUR LE CORPS (« les vetements sur les assets ne restent pas », l'auteur, 08/11 soir : ils
// se decollaient, disparaissaient par moments, des taches noires). Les nouveaux corps Tripo (tripo_coureur.py) portent
// la tenue en coques a 3-10 mm de la peau, menees par des os de tissu un peu libres, sur un corps plus galbe que
// muscle encore le jeu (PHYSIQUES, jusqu'a 14 mm) : la peau passait au travers — un short disparu, une brassiere
// trouee —, et la ou peau et tissu se confondaient, la carte graphique ne savait plus lequel montrer (les taches).
// A l'image, chaque piece est donc poussee le long de sa normale APRES le squelette (metres, ci-dessous) et gagne les
// egalites de profondeur contre la peau. Le dossard un cran plus loin, pour rester devant le debardeur.
const EPAIS_TISSU: Record<string, number> = { brassiere: 0.007, debardeur: 0.009, shortlarge: 0.009, dossard: 0.012 };
function porterAuDessus(m: THREE.MeshStandardMaterial, e: number) {
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
transformed += normalize(objectNormal) * ${e.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => 'tissu' + e;
  m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
}

// LE CUISSARD MONTE SOUS LE NOMBRIL (« le cuissard est trop bas au niveau du haut du ventre », l'auteur, 08/11 soir) :
// sa zone peinte s'arrete aux hanches (0,92 m sur la coureuse), et sous une brassiere tout le ventre restait nu. Le
// bas du ventre prend la couleur du bas jusqu'a `haut` (metres, position de repos : la limite suit le corps).
function ceintureHaute(m: THREE.MeshStandardMaterial, couleur: THREE.Color, haut: number) {
  const avant = m.onBeforeCompile;
  const uBas = { value: couleur.clone() }, uHaut = { value: haut };
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.uniforms.uCeintureBas = uBas; sh.uniforms.uCeintureHaut = uHaut;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vHautRepos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHautRepos = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHautRepos; uniform vec3 uCeintureBas; uniform float uCeintureHaut;')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (vHautRepos < uCeintureHaut) diffuseColor.rgb = uCeintureBas;');
  };
  m.customProgramCacheKey = () => 'ceinture';
}

// LA VEDETTE DE L'ENTREE (course-3d/entree-boss.ts) : le corps qu'un projecteur eclaire seul, dans le stade eteint. Un
// uniforme par matiere (0 ailleurs) dit qui elle est ; sa lumiere est commune : ce qu'il garde de celle du stade
// (`uVedetteBase`), et la force et la couleur de son contre-jour. Le shader est le meme pour tous les corps.
export const uVedetteBase = { value: 1 }, uVedetteForce = { value: 0 }, uVedetteCoul = { value: new THREE.Color(0xffffff) };
const vedettes = new WeakMap<THREE.Material, { value: number }>();
export function eclairerLaVedette(m: THREE.Material, oui: number) { const u = vedettes.get(m); if (u) u.value = oui; }

// `gain` : la part de la lumiere propre des corps (contre-jour, lumiere de face, piece blanche) que prend cette matiere.
// (4/12 : les pointes blanches, petites et toutes en courbes, saturaient sous le studio de la danse et le halo les
// faisait rayonner comme du chrome : 0,35.) Un uniforme par matiere, pas une constante du shader : les matieres de
// gains differents partagent le meme programme.
export function lisere(m: THREE.MeshStandardMaterial, gain = 1) {
  peauVolume(m);   // (le genou plie garde son volume : skinning a quaternions duaux, course-3d/peau-volume.ts)
  if (gain !== 1) m.userData.gainLumiere = gain;
  eclairerCorps(m);
  const uGain = { value: gain }, uVedette = { value: 0 };
  vedettes.set(m, uVedette);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLisere = uLisere; sh.uniforms.uLisereCoul = uLisereCoul; sh.uniforms.uLisereForce = uLisereForce; sh.uniforms.uLisereFace = uLisereFace;
    sh.uniforms.uLisereGain = uGain;
    sh.uniforms.uVedette = uVedette; sh.uniforms.uVedetteBase = uVedetteBase; sh.uniforms.uVedetteForce = uVedetteForce; sh.uniforms.uVedetteCoul = uVedetteCoul;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uLisere, uLisereForce, uLisereFace, uLisereGain, uVedette, uVedetteBase, uVedetteForce; uniform vec3 uLisereCoul, uVedetteCoul;')
      .replace('#include <opaque_fragment>', `
// (normale GEOMETRIQUE : avec le relief cuit des corps Tripo, chaque pli — l'emmanchure — s'allumait en lisere)
float bord = pow(1.0 - clamp(dot(normalize(nonPerturbedNormal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
// une lumiere de face douce, venue d'en haut a gauche de la camera : le cote qu'on voit
float face = max(dot(normalize(normal), normalize(vec3(-0.35, 0.55, 0.75))), 0.0);
outgoingLight += uLisere * uLisereGain * (uLisereCoul * bord * uLisereForce + diffuseColor.rgb * (0.12 + 0.02 * uLisereFace + 0.5 * uLisereFace * face));
if (uVedette > 0.5) {
  // (la douche du projecteur, d'en haut, et son contre-jour des deux cotes)
  float douche = max(dot(normalize(normal), normalize(vec3(-0.15, 0.85, 0.45))), 0.0);
  // (sous les bras leves, la peau etiree garde une normale presque de profil : le bord y valait 1 sur toute l'aisselle
  //  d'Hermes. La vraie pente de la surface, lue a l'ecran, dit que ce n'est pas un contour)
  vec3 vers = normalize(vViewPosition);
  float pente = abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), vers)) - 0.25;
  float contour = pow(1.0 - clamp(max(dot(normalize(nonPerturbedNormal), vers), pente), 0.0, 1.0), 2.5);
  outgoingLight -= uLisere * uLisereGain * uLisereForce * uLisereCoul * (bord - contour);
  outgoingLight = outgoingLight * uVedetteBase + uVedetteForce * uLisereGain * (uVedetteCoul * contour * 0.9 + diffuseColor.rgb * 0.40 * douche);
  // (les clairs s'arrondissent sous le seuil du halo, 0,92 — rendu-final.ts : les epaules et la toge d'Hermes, bras leves,
  //  y passaient et rayonnaient en taches blanches ; la teinte est gardee)
  float fort = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
  if (fort > 0.5) outgoingLight *= mix(1.0, (0.5 + 0.36 * (1.0 - exp((0.5 - fort) / 0.36))) / fort, uVedetteForce);
}
#include <opaque_fragment>`);
  };
}

// LES ATHLETES EN VRAI MAILLAGE (look.maillage : les boss de la Legende, les vedettes) :
// leur GLB Tripo (vedette_tripo.py) a le squelette du coureur du jeu — il se pose pareil.
// Ses textures restent les siennes. Tant qu'il charge, les tubes tiennent sa place.
const maillages = new Map<string, THREE.Object3D | null | false>();
const PLEINS = 'anansi|chidi|damion|hermes|inti|jayden|kerem|kouassi|marc|oliver|sora|theo|wukong|yassine|zenith|meba|manga-corps';
/** Les fichiers de ce maillage, du prefere au repli. */
function fichiersDe(chemin: string): string[] {
  const leger = chemin.replace(/^\//, '');
  // EN ULTRA, LA PLEINE RESOLUTION (« les assets dans leur plein potentiel », 23/10) : la meme
  // vedette, texture Tripo a sa taille d'origine (4096 px, en KTX2 depuis le 10/11), sans meshopt
  // (boss_pleine_resolution.py) ; la legere si elle manque
  // (pas sur un appareil a moins de 2 Go : la texture 4096 en KTX2 pese ~22 Mo de memoire graphique,
  // contre ~90 Mo en PNG quand le seuil etait a 4 Go)
  const memoire = (navigator as any).deviceMemory;
  const nom = ULTRA && !(memoire && memoire < 2) &&(chemin.match(new RegExp('(?:^|/)(' + PLEINS + ')(?:[-.][^/]*)?\\.glb$')) || [])[1];
  // MEBA-MICKAEL ZEZE AU MAXIMUM, A TOUS LES PALIERS (« rends le skin de Mickael au maximum de sa
  // qualite », l'auteur, 24/10) : sa texture 2048 en PNG, ses sommets sans la compression qui les
  // arrondit, et une subdivision lissee (31 000 faces au lieu de 10 000, coutures ressoudees).
  // Hors de boss-plein, que test3d ne publie pas.
  const meba = /(?:^|\/)meba\.glb$/.test(chemin);
  return meba ? ['vedettes/meba-plein.glb', leger] : nom ? ['modeles/boss-plein/' + nom + '.glb', leger] : [leger];
}
function maillageDe(chemin: string): THREE.Object3D | null | false {
  if (!maillages.has(chemin)) {
    maillages.set(chemin, null);
    const base = ((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/');
    const l = chargeurGLTF(), [prefere, repli] = fichiersDe(chemin);
    fichierEnRoute(base + prefere).then(() => l.loadAsync(base + prefere)).catch((e) => { if (!repli) throw e; return l.loadAsync(base + repli); })
      .then((g) => { maillages.set(chemin, g.scene); })
      .catch(() => { maillages.set(chemin, false); });
  }
  return maillages.get(chemin)!;
}

function corpsDe(r: any): Corps | null {
  if ((import.meta as any).env?.DEV) (window as any).__corps = corps;   // (controle en developpement : tools/assets/demo-photo.js)
  let c = corps.get(r);
  if (c) return c;
  const chemin = r.look && r.look.maillage;
  const sc = chemin ? maillageDe(chemin) : false;
  if (sc === null && !r.secours) return null;  // il charge : les tubes en attendant
  if (sc) {
    try {
      const copie = clonerSquelette(sc);
      copie.traverse((o: any) => {
        if (!o.isMesh) return;
        const m = (o.material as THREE.MeshStandardMaterial).clone();
        lisere(m);
        o.material = m;
      });
      const hGabarit = HAUTEUR_REF, hMaillage = hauteurDe(sc);
      // (un look `piedsNus` reste pieds nus : Kouassi et Zenith, game/legende/stades.ts)
      const chausse = !!r.look?.piedsNus || chausserLeMaillage(copie, chemin, r.look?.build === 'f', r.look?.shoe);
      c = { m: modeleDe(copie), mats: {}, echelle: hMaillage > 0.5 ? hGabarit / hMaillage : 1, semelles: semellesDuMaillage(copie),
            aChausser: chausse ? undefined : chemin };
      monde.add(c.m.racine);
      corps.set(r, c);
      return c;
    } catch { maillages.set(chemin, false); }    // pas le squelette du jeu : le corps generique
  }
  const femme = r.look?.build === 'f';
  const tirage = Math.abs(hacher('corps' + String(r.name || r.lane || '')));
  // (la foulee relevee d'un athlete pro va a celui qui court dans SA peau : `look.pro`)
  const apr = athleteDuLook(r.look);
  const foulee = apr && FOULEES_RELEVEES.includes(apr.foulee) ? apr.foulee : undefined;
  if (foulee && r.look.gait !== foulee) r.look = { ...r.look, gait: foulee };
  const pr = premiumDe(r.look) || (r.secours ? corpsDeSecours(r.look) : null);
  if (!pr) return null;                        // il charge (ou rien n'a pu venir) : les tubes en attendant
  const source = pr;
  const copie = clonerSquelette(source);
  doserLePhysique(copie, r.look, tirage);
  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  copie.traverse((o: any) => {
    if (!o.isMesh) return;
    const liste = Array.isArray(o.material) ? o.material : [o.material];
    const neufs = liste.map((m: any) => {
      const zone = String(m.name || '').replace('Coureur_', '');
      // LE LOGO DES POINTES BENBEZI (tools/blender/chaussures_coureur.py) : sa texture, le logo du jeu, est gardee
      const n = new THREE.MeshStandardMaterial({ roughness: zone === 'peau' ? 0.55 : zone === 'semelle' || zone === 'plaque' ? 0.45 : 0.7, metalness: 0,
        normalMap: m.normalMap ?? null, ...(m.normalMap ? { normalScale: m.normalScale } : {}),   // (GLTFLoader inverse y sans tangentes : sans lui le relief est eclaire a l'envers)
          // le relief cuit des corps premium (athlete_premium.py) ; null sur les anciens
        ...(zone === 'tripo' ? { map: m.map } : {}),   // corps Tripo (tripo-vers-jeu.mjs) : sa couleur, pas de teinte
        ...(zone === 'logo' ? { map: m.map, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) });
      lisere(n);
      if (EPAIS_TISSU[zone]) porterAuDessus(n, EPAIS_TISSU[zone]);
      mats[zone] = n;
      return n;
    });
    o.material = Array.isArray(o.material) ? neufs : neufs[0];
  });
  const L = r.look, rgb = (v: number[], k = 1) => new THREE.Color().setRGB(v[0] / 255 * k, v[1] / 255 * k, v[2] / 255 * k, THREE.SRGBColorSpace);
  mats.peau?.color.copy(rgb(L.skin));
  mats.maillot?.color.copy(rgb(L.jersey || [200, 40, 50]));
  mats.short?.color.copy(rgb(L.shorts));
  // LES POINTES BENBEZI (« les assets du jeu sont pieds nus : cree-leur des chaussures avec la marque Benbezi, reprends le
  // logo du jeu », l'auteur, 27/10 ; tools/blender/chaussures_coureur.py) : la tige a la couleur de chaussure du look, la
  // semelle blanche, la plaque a pointes noire, le logo argent. L'ancienne zone « pointes » n'etait que le pied teint :
  // elle reste dans la chaussure, et au-dessus du col c'est la cheville — couleur de peau.
  mats.pointes?.color.copy(mats.chaussure ? rgb(L.skin) : rgb(L.shoe));
  mats.chaussure?.color.copy(rgb(L.shoe));
  // (le lacage : blanc sur une chaussure foncee, noir sur une claire)
  if (mats.lacets) { const c = rgb(L.shoe); mats.lacets.color.setRGB(...((c.r + c.g + c.b) / 3 > 0.45 ? [0.08, 0.08, 0.09] : [0.93, 0.93, 0.92]) as [number, number, number], THREE.SRGBColorSpace); }
  mats.semelle?.color.setRGB(0.93, 0.93, 0.91, THREE.SRGBColorSpace);
  // (28/10, d'apres les pointes de reference : la plaque et le contrefort du talon prennent la couleur du maillot,
  //  les clous sont en metal)
  if (mats.talon) mats.plaque?.color.copy(rgb(L.jersey || [200, 40, 50]));
  else mats.plaque?.color.setRGB(0.06, 0.06, 0.07, THREE.SRGBColorSpace);
  mats.talon?.color.copy(rgb(L.jersey || [200, 40, 50]));
  if (mats.clous) { mats.clous.color.setRGB(0.82, 0.82, 0.85, THREE.SRGBColorSpace); mats.clous.metalness = 0.9; mats.clous.roughness = 0.25; }
  mats.cheveux?.color.copy(SANS_CHEVEUX.has(L.hair) ? rgb(L.skin, 0.8) : rgb(L.hairCol || [20, 16, 14]));
  // LES VRAIS VETEMENTS (tools/blender/coureur_realiste.py, 28/10 : « des vrais vetements de sport ») : le debardeur
  // et le short fendu sont des pieces a part, teintes comme le maillot et le short du look ; chaque coureur tire sa
  // tenue (comme en finale : tout le monde n'a pas la meme), le dossard numerote par-dessus.
  const maillot = rgb(L.jersey || [200, 40, 50]);
  const liste = femme ? TENUES_FEMMES : TENUES;
  // (un maillot de club se porte en debardeur : c'est la piece qui flotte, LE TISSU)
  const tenue = L.kit ? (femme ? 'debardeur-culotte' : 'debardeur-short')
    : liste[Math.abs(hacher(String(r.name || r.lane || ''))) % liste.length];
  const brassiere = tenue.startsWith('brassiere'), culotte = tenue.endsWith('culotte');
  // (une piece : le debardeur reste, le bas prend sa couleur ; la zone peinte du corps avait un bord en dents de scie)
  // (SUR UN CORPS TRIPO, PAS D'UNE-PIECE : le bas y est peint dans la meme texture que le haut — de la meme couleur, le
  // coureur portait une combinaison collee a la peau, 08/12. Le bas garde la couleur du short du look.)
  const bas = tenue === 'une-piece' && !mats.tripo ? maillot : rgb(L.shorts);
  if (mats.tripo) {
    const U = tenueTripo(copie, mats.tripo);
    reglerTenueTripo(U, maillot, bas, femme, L.kit === 'vrac', dossardDe(r.dossard ?? ((r.lane ?? 0) as number) + 1));
    poserLeVisageDu(U, L);
  }
  mats.debardeur?.color.copy(maillot); mats.brassiere?.color.copy(maillot); mats.shortlarge?.color.copy(bas);
  if (mats.debardeur) mats.debardeur.visible = !brassiere;
  if (mats.brassiere) mats.brassiere.visible = brassiere;
  if (mats.shortlarge) mats.shortlarge.visible = tenue === 'debardeur-short';
  mats.short?.color.copy(bas);
  // sous la brassiere le ventre est nu. LA CULOTTE COUVRE LES FESSES (« les vetements de femme disparaissent et on voit
  // leurs fesses », l'auteur, 08/11 soir) : peinte sur le corps, elle s'arretait 11,5 cm sous la taille
  // (coureur_realiste.decouper_tenues), et les corps Tripo, plus galbes, descendent plus bas. Le bas de la zone prend
  // donc toujours la couleur du bas : une culotte se porte en cuissard court.
  void culotte;
  mats.ventre?.color.copy(brassiere ? rgb(L.skin) : maillot);
  mats.shortbas?.color.copy(bas);
  if (brassiere && mats.ventre) {
    // le haut actuel de la zone du short, sur ce corps (homme et femme n'ont pas la meme taille), plus cinq centimetres
    let hautShort = 0;
    copie.traverse((o: any) => { if (o.isMesh && o.material === mats.short) { o.geometry.computeBoundingBox(); hautShort = Math.max(hautShort, o.geometry.boundingBox.max.y); } });
    if (hautShort > 0) ceintureHaute(mats.ventre, bas, hautShort + 0.05);
  }
  if (mats.dossard) { mats.dossard.map = dossardDe(r.dossard ?? ((r.lane ?? 0) as number) + 1); mats.dossard.roughness = 0.9; mats.dossard.side = THREE.DoubleSide; dossardALEndroit(mats.dossard); }
  for (const z of ['debardeur', 'shortlarge', 'brassiere']) if (mats[z]) mats[z].side = THREE.DoubleSide;   // (l'ourlet se voit par-dessous)
  if (L.kit === 'vrac' && mats.debardeur) {
    maillotTripo(mats.debardeur, femme);
    if (mats.dossard) dossardSousLaBande(mats.dossard);
  }
  chausserTripo(copie, femme, L.shoe);
  const semelles: Semelle[] = [];
  copie.traverse((o: any) => { if (o.userData?.semelle) semelles.push(o.userData.semelle); });
  // (4/12, les athletes pro gardent les chaussures de leur maillage, l'auteur : « on garde ca » : sans tige du jeu, pas
  // de pointes ajoutees ; leurs semelles sont celles du maillage, pour les poser sur la piste)
  if (!semelles.length) semelles.push(...semellesDuMaillage(copie));
  // (le corps de femme est plus petit que celui d'homme : ramene a lui, la taille du look decide seule, comme avant)
  c = { m: modeleDe(copie), mats, echelle: HAUTEUR_REF / hauteurDe(source), semelles, meshy: true };
  if (L.pereNoel) habillerPereNoel(copie, c.m);
  monde.add(c.m.racine);
  corps.set(r, c);
  return c;
}

// LE PERE NOEL EST UN ATHLETE (l'auteur, 15/11, evenement de Noel) : sur le Village de l'Etoile, un des partants
// court en Pere Noel — tenue rouge (son look, sprinter-core.js VEDETTES), le bonnet a pompon et la barbe blanche ici.
// Les deux pieces sont construites dans le repere du MODELE (y en haut, z vers l'avant, en metres) puis accrochees a
// l'os de la tete par l'inverse de sa pose de repos : elles ne dependent ni de l'orientation ni de l'echelle de l'os.
function habillerPereNoel(racineGltf: THREE.Object3D, m: Modele) {
  const tete = m.os.get('head');
  if (!tete) return;
  racineGltf.updateMatrixWorld(true);
  const rel = new THREE.Matrix4().copy(racineGltf.matrixWorld).invert().multiply(tete.matrixWorld);
  const pos = new THREE.Vector3().setFromMatrixPosition(rel);
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.matrix.copy(rel).invert().multiply(new THREE.Matrix4().makeTranslation(pos.x, pos.y, pos.z));
  const rouge = new THREE.MeshStandardMaterial({ color: 0xc41e2a, roughness: 0.75 });
  const blanc = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.95 });
  lisere(rouge); lisere(blanc);
  const ajoute = (o: THREE.Mesh) => { o.castShadow = OMBRES; o.frustumCulled = false; g.add(o); return o; };
  // le bonnet : un cone rouge rabattu vers l'arriere, le revers blanc, le pompon
  const cone = ajoute(new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.26, 18).translate(0, 0.13, 0), rouge));
  cone.position.set(0, 0.14, -0.01); cone.rotation.x = -0.55;
  const revers = ajoute(new THREE.Mesh(new THREE.TorusGeometry(0.098, 0.03, 10, 24), blanc));
  revers.rotation.x = Math.PI / 2; revers.position.set(0, 0.14, -0.005);
  const pompon = ajoute(new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), blanc));
  pompon.position.set(0, 0.14 + Math.cos(0.55) * 0.26, -0.01 - Math.sin(0.55) * 0.26);
  // la barbe : une demi-coque blanche sous le menton, et la moustache
  const barbe = ajoute(new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), blanc));
  barbe.scale.set(1.0, 1.35, 0.75); barbe.position.set(0, 0.06, 0.06);
  const moustache = ajoute(new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.07, 4, 8).rotateZ(Math.PI / 2), blanc));
  moustache.position.set(0, 0.075, 0.105);
  tete.add(g);
}

// LE MAILLOT DU VAL-DE-REUIL ATHLETIQUE CLUB (29/10, game/vestiaire.ts MAILLOTS ; d'apres deux photos de l'auteur, sans
// les sponsors) : haut blanc, bas bleu roi, col en V et emmanchures bleus ; devant, le petit logo ; dans le dos, le grand
// logo, la bande verte et ses hachures ; sur les flancs, un panneau vert raye borde de blanc. Peint sur le DEBARDEUR, la piece qui flotte (LE TISSU) : il bouge en course comme les autres. Le motif
// se lit sur la pose de repos du maillage (`position`, avant le squelette) : il suit le tissu au lieu de glisser
// dessus. Reperes mesures sur coureur-homme/femme.glb : debardeur de 0,87 a 1,415 m, le devant vers +x.
// Un grain de maille, un rien de lumiere rasante : un maillot, pas une peinture.
// LE COL ET LES EMMANCHURES (« au niveau du col ca va pas », l'auteur, 29/10) : le liseré bleu du vrai maillot suit les
// bords du debardeur. Ils se trouvent une fois par maillage : les aretes qui n'ont qu'un triangle, une fois soudees les
// coutures des UV ; chaque sommet garde sa distance au bord le plus proche (`aBord`, en metres). L'ourlet du bas n'en
// est pas : il reste bleu comme le bas du maillot.
function bordsDuDebardeur(g: THREE.BufferGeometry) {
  if (g.getAttribute('aBord')) return;
  const pos = g.getAttribute('position'), n = pos.count;
  const ids = new Map<string, number>(), soude = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    let id = ids.get(k); if (id === undefined) { id = ids.size; ids.set(k, id); } soude[i] = id;
  }
  const tri = g.index ? g.index.array : Array.from({ length: n }, (_, i) => i);
  const aretes = new Map<string, number>();
  for (let t = 0; t + 2 < tri.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = soude[tri[t + e]], b = soude[tri[t + (e + 1) % 3]];
    const k = a < b ? `${a}_${b}` : `${b}_${a}`; aretes.set(k, (aretes.get(k) || 0) + 1);
  }
  const auBord = new Set<number>();
  for (const [k, c] of aretes) if (c === 1) for (const v of k.split('_')) auBord.add(+v);
  const bords: number[] = [];
  for (let i = 0; i < n; i++) if (auBord.has(soude[i]) && pos.getY(i) > 1.0) bords.push(pos.getX(i), pos.getY(i), pos.getZ(i));
  const d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    let m = 0.1;
    for (let j = 0; j < bords.length; j += 3) {
      const dx = x - bords[j], dy = y - bords[j + 1], dz = z - bords[j + 2], q = dx * dx + dy * dy + dz * dz;
      if (q < m * m) m = Math.sqrt(q);
    }
    d[i] = m;
  }
  g.setAttribute('aBord', new THREE.BufferAttribute(d, 1));
}
// LE DOSSARD DU DOS A L'ENDROIT : les deux dossards partagent une texture, ecrite a l'envers pour celui du devant
// (le maillage est en miroir) ; celui du dos se lisait donc en miroir (« SPRINTER » et le numero, 29/10)
function dossardALEndroit(m: THREE.MeshStandardMaterial) {
  if ((m as any).__aLEndroit) return;
  (m as any).__aLEndroit = true;
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nif (position.x < 0.0) vMapUv.x = 1.0 - vMapUv.x;\n#endif');
  };
  m.customProgramCacheKey = () => 'dossard';
  m.needsUpdate = true;
}
// LE DOSSARD SOUS LA BANDE (les photos du club : la bande verte et ses hachures se voient au-dessus du dossard) : avec
// ce maillot, le dossard descend de 6 cm, sur un devant presque plat a cet endroit (1,01 a 1,22 m, mesure).
function dossardSousLaBande(m: THREE.MeshStandardMaterial) {
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    // (celui du devant seulement : celui du dos, plus bas, ressortait sous l'ourlet)
    sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif (position.x > 0.0) transformed.y -= 0.06;');
  };
  m.customProgramCacheKey = () => 'dossard-vrac';
  m.needsUpdate = true;
}
// LE MAILLOT TRIPO (29-30/10 : « fait ce maillot via Tripo pour le jeu », d'apres la face et le dos dessines par l'auteur) :
// le modele Tripo, cale sur le debardeur, y est CUIT dans ses UV (scratchpad cuire-maillot.py, Blender) — une image par
// corps. Le debardeur garde ainsi son squelette, ses os de tissu et les physiques : le maillot bouge comme avant.
const textesTripo: Record<string, THREE.Texture> = {};
function maillotTripo(m: THREE.MeshStandardMaterial, femme: boolean) {
  const n = femme ? 'vrac-femme' : 'vrac-homme';
  if (!textesTripo[n]) {
    const base = (import.meta as any).env?.BASE_URL || '/';
    const t = new THREE.TextureLoader().load(base + 'modeles/maillots/' + n + '.jpg');
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;   // (les UV du glb : sans retournement)
    textesTripo[n] = t;
  }
  m.map = textesTripo[n]; m.color.setRGB(1, 1, 1); m.roughness = 0.82;
  // LE VRAI LOGO DU CLUB, devant : Tripo en avait deforme le texte. Un carre blanc l'efface, le fichier du club s'y pose
  // (repere de la pose de repos : z vers la droite du coureur vu de face, y la hauteur)
  const base = (import.meta as any).env?.BASE_URL || '/';
  for (const n of ['vrac-logo.png', 'vrac-ville.png']) if (!textesTripo[n]) {
    const t = new THREE.TextureLoader().load(base + 'modeles/maillots/' + n); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    textesTripo[n] = t;
  }
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.uniforms.uLogoVRAC = { value: textesTripo['vrac-logo.png'] }; sh.uniforms.uVilleVRAC = { value: textesTripo['vrac-ville.png'] };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKit; varying vec3 vKitN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = position; vKitN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vKit; varying vec3 vKitN; uniform sampler2D uLogoVRAC, uVilleVRAC;')
      .replace('#include <map_fragment>', `#include <map_fragment>
if (vKitN.x > 0.2) {
  vec2 q = vec2((vKit.z - ${LOGO_DEVANT.z}) / ${LOGO_DEVANT.l}, (vKit.y - ${LOGO_DEVANT.y}) / ${LOGO_DEVANT.h});
  if (all(greaterThan(q, vec2(-0.08, -0.25))) && all(lessThan(q, vec2(1.08, 1.25)))) diffuseColor.rgb = vec3(0.9);
  if (all(greaterThan(q, vec2(0.0))) && all(lessThan(q, vec2(1.0)))) { vec4 t = texture2D(uLogoVRAC, q); diffuseColor.rgb = mix(diffuseColor.rgb, t.rgb, t.a); }
  vec2 v = vec2((vKit.z - ${VILLE_DEVANT.z}) / ${VILLE_DEVANT.l}, (vKit.y - ${VILLE_DEVANT.y}) / ${VILLE_DEVANT.h});
  if (all(greaterThan(v, vec2(-0.06))) && all(lessThan(v, vec2(1.06)))) diffuseColor.rgb = vec3(0.9);
  if (all(greaterThan(v, vec2(0.0))) && all(lessThan(v, vec2(1.0)))) diffuseColor.rgb = texture2D(uVilleVRAC, v).rgb;
}`);
  };
  m.customProgramCacheKey = () => 'maillot-tripo';
  m.needsUpdate = true;
}
// LA TENUE DES CORPS TRIPO PREND LES COULEURS DU COUREUR. Leur texture porte une tenue GRISE (debardeur ou brassiere,
// cuissard) : entre les genoux et les epaules, ce qui est gris est du tissu, ce qui est colore est de la peau. Le gris
// garde ses ombres et prend la couleur du maillot au-dessus de la taille, celle du short en dessous. La hauteur est
// lue au REPOS (avant le squelette), pour que la limite ne bouge pas avec la foulee.

// Chaque pointe prend la place de la chaussure du jeu (tige, semelle, plaque, clous, logo, masques) : un maillage
// accroche au meme os du pied, avec le meme squelette. L'eclair et le talon vert-jaune du modele prennent la couleur de
// chaussure du coureur ; une couleur trop sombre garde le vert d'origine (sinon l'eclair disparait dans la tige noire).
/** La matiere d'une pointe Tripo : sa texture, l'eclair et le talon a la couleur de chaussure du coureur. */
function matierePointe(modele: any, couleur: number[] | undefined): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: modele.material.map, roughness: 0.6, metalness: 0 });
  const t = couleur ? new THREE.Color().setRGB(couleur[0] / 255, couleur[1] / 255, couleur[2] / 255, THREE.SRGBColorSpace) : null;
  const teinte = t && t.r * 0.3 + t.g * 0.59 + t.b * 0.11 > 0.04 ? t : null;
  lisere(m, 0.35);   // (avant la teinte : lisere remplace onBeforeCompile, la teinte s'y enchaine)
  if (teinte) {
    const avant = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      avant.call(m, sh, r);
      sh.uniforms.uTeinte = { value: teinte };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uTeinte;')
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
  float vif = smoothstep(0.35, 0.6, hi > 0.0 ? (hi - lo) / hi : 0.0) * step(c.b, c.g * 0.6) * step(c.r, c.g * 1.15);
  diffuseColor.rgb = mix(c, uTeinte * clamp(hi / 0.7, 0.4, 1.3), vif);
}`);
    };
    m.customProgramCacheKey = () => 'pointe-tripo';
  }
  return m;
}
const geoPointes = new Map<string, THREE.BufferGeometry>();
const osPointes = new Map<string, number>(), extremesPointes = new Map<string, THREE.Vector3[]>();
/** Les poids de peau d'une pointe : pour chaque sommet, ceux des 4 sommets de peau du pied les plus proches au repos,
 *  dans les indices d'os du squelette de la chaussure (`peau`). Null si le corps n'a pas de pied reconnaissable. */
function poidsDeLaPeau(geo: THREE.BufferGeometry, peau: any, corpsPeau: any, c: string): { idx: Uint16Array; w: Float32Array } | null {
  const osC: THREE.Bone[] = corpsPeau.skeleton.bones, osP: THREE.Bone[] = peau.skeleton.bones;
  const versP = new Map<string, number>(); osP.forEach((b, i) => versP.set(b.name, i));
  const si = corpsPeau.geometry.getAttribute('skinIndex'), sw = corpsPeau.geometry.getAttribute('skinWeight'), pos = corpsPeau.geometry.getAttribute('position');
  // les sommets du pied (portes a plus de 30 % par le pied, les orteils ou la torsion basse), au repos, repere du squelette
  const candidats: { p: THREE.Vector3; os: number[]; w: number[] }[] = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < si.count; i++) {
    let wp = 0;
    for (let k = 0; k < 4; k++) { const n = osC[si.getComponent(i, k)]?.name || ''; if (/^(foot|ball|calf_twist_01)_/.test(n) && n.endsWith('_' + c)) wp += sw.getComponent(i, k); }
    if (wp < 0.3) continue;
    const os: number[] = [], w: number[] = [];
    for (let k = 0; k < 4; k++) {
      const x = sw.getComponent(i, k); if (!(x > 0)) continue;
      const j = versP.get(osC[si.getComponent(i, k)]?.name || '');
      if (j == null) continue;
      os.push(j); w.push(x);
    }
    if (!os.length) continue;
    candidats.push({ p: v.fromBufferAttribute(pos, i).applyMatrix4(corpsPeau.bindMatrix).clone(), os, w });
  }
  if (candidats.length < 8) return null;
  const n = geo.getAttribute('position').count, gp = geo.getAttribute('position');
  const idx = new Uint16Array(n * 4), wt = new Float32Array(n * 4);
  const q = new THREE.Vector3();
  const meilleurs: { d: number; c: number }[] = [];
  for (let i = 0; i < n; i++) {
    q.fromBufferAttribute(gp, i).applyMatrix4(peau.bindMatrix);
    meilleurs.length = 0;
    for (let j = 0; j < candidats.length; j++) {
      const d = candidats[j].p.distanceToSquared(q);
      if (meilleurs.length < 4) { meilleurs.push({ d, c: j }); meilleurs.sort((a, b) => a.d - b.d); }
      else if (d < meilleurs[3].d) { meilleurs[3] = { d, c: j }; meilleurs.sort((a, b) => a.d - b.d); }
    }
    const somme = new Map<number, number>();
    for (const m of meilleurs) {
      const f = 1 / (Math.sqrt(m.d) + 0.005), cd = candidats[m.c];
      for (let k = 0; k < cd.os.length; k++) somme.set(cd.os[k], (somme.get(cd.os[k]) || 0) + cd.w[k] * f);
    }
    const tri = [...somme.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const tot = tri.reduce((a, e) => a + e[1], 0) || 1;
    tri.forEach((e, k) => { idx[i * 4 + k] = e[0]; wt[i * 4 + k] = e[1] / tot; });
  }
  return { idx, w: wt };
}
/** La pointe ajustee au pied d'une peau et pesee comme lui (voir chausserTripo) : posee a cote de la peau, ou null. */
function pointeSurLaPeau(corpsPeau: any, c: string, femme: boolean, modele: any, couleur: number[] | undefined, rehausse = false): THREE.SkinnedMesh | null {
  const ioPied = corpsPeau.skeleton.bones.findIndex((b: THREE.Bone) => b.name === 'foot_' + c);
  if (ioPied < 0) return null;
  const cleP = (femme ? 'f' : 'h') + c + ':' + corpsPeau.geometry.uuid;
  let gp = geoPointesBoss.get(cleP);
  if (gp === undefined) {
    const osC: THREE.Bone[] = corpsPeau.skeleton.bones;
    const si = corpsPeau.geometry.getAttribute('skinIndex'), sw = corpsPeau.geometry.getAttribute('skinWeight');
    const duPied = (i: number) => {
      let w = 0;
      for (let k = 0; k < 4; k++) { const n = osC[si.getComponent(i, k)]?.name || ''; if (n === 'foot_' + c || n === 'ball_' + c || n === 'calf_twist_01_' + c) w += sw.getComponent(i, k); }
      return w > 0.5;
    };
    gp = ajusterLaPointe(corpsPeau.geometry, ioPied, modele.geometry, duPied, rehausse) || false;
    if (gp) {
      const pw = poidsDeLaPeau(gp, corpsPeau, corpsPeau, c);
      if (pw) { (gp.getAttribute('skinIndex').array as Uint16Array).set(pw.idx); (gp.getAttribute('skinWeight').array as Float32Array).set(pw.w); }
      extremesPointes.set(cleP, extremes(gp));
    }
    geoPointesBoss.set(cleP, gp);
  }
  if (!gp) return null;
  const sm = new THREE.SkinnedMesh(gp, matierePointe(modele, couleur));
  sm.name = 'pointe_' + c;
  sm.bind(corpsPeau.skeleton, corpsPeau.bindMatrix);
  corpsPeau.parent!.add(sm);
  const versOs = new THREE.Matrix4().multiplyMatrices(corpsPeau.skeleton.boneInverses[ioPied], corpsPeau.bindMatrix);
  sm.userData.semelle = { peau: sm, os: corpsPeau.skeleton.bones[ioPied], pts: extremesPointes.get(cleP)!.map(q => q.clone().applyMatrix4(versOs)) } as Semelle;
  return sm;
}
/** LA DOUBLURE MESHY CHAUSSEE (l'auteur, 4/12 : « il est pieds nus, ou sont les pointes ? ») : les pointes du jeu
 *  ajustees a ses pieds et pesees comme sa peau. Faux tant que les pointes chargent. */
export function chausserLaDoublure(copie: THREE.Object3D, femme: boolean, couleur: number[] | undefined): boolean {
  const src = pointesTripo[femme ? 'femme' : 'homme'];
  if (!src) return false;
  let corpsPeau: any = null;
  copie.traverse((o: any) => {
    if (o.isSkinnedMesh && !String(o.name).startsWith('pointe_')
      && (!corpsPeau || o.geometry.getAttribute('position').count > corpsPeau.geometry.getAttribute('position').count)) corpsPeau = o;
  });
  if (!corpsPeau) return true;
  for (const c of ['l', 'r']) {
    let modele: any = null;
    src.getObjectByName('pointe_' + c)?.traverse((o: any) => { if (!modele && o.isMesh) modele = o; });
    if (modele) { const sm = pointeSurLaPeau(corpsPeau, c, femme, modele, couleur, true); if (sm) { sm.frustumCulled = false; sm.castShadow = true; } }
  }
  return true;
}
/** Les corps pro de la carrière n'ont pas de tige séparée. Même paire
 * en séance et sur le stade, attachée aux os de chaque pied. */
export function chausserEnSeance(copie: THREE.Object3D, look: any): Semelle[] | null {
  chargerLeCorps();
  if (!copie.getObjectByName('pointe_l') && !copie.getObjectByName('Tige_foot_l')) {
    if (!chausserLaDoublure(copie, look.build === 'f', look.tenue?.chaussures ?? look.shoe)) return null;
  }
  const semelles: Semelle[] = [];
  copie.traverse(o => { if (o.userData.semelle) semelles.push(o.userData.semelle); });
  return semelles.length ? semelles : semellesDuMaillage(copie);
}

function chausserTripo(copie: THREE.Object3D, femme: boolean, couleur: number[] | undefined) {
  const src = pointesTripo[femme ? 'femme' : 'homme'];
  if (!src) return;
  for (const c of ['l', 'r']) {
    const tige = copie.getObjectByName('Tige_foot_' + c);
    let peau: any = null;
    tige?.traverse((o: any) => { if (!peau && o.isSkinnedMesh) peau = o; });
    let modele: any = null;
    src.getObjectByName('pointe_' + c)?.traverse((o: any) => { if (!modele && o.isMesh) modele = o; });
    if (!peau || !modele) continue;
    // la peau du corps (le plus gros maillage skinne hors chaussures) : la pointe en prendra les poids
    let corpsPeau: any = null;
    copie.traverse((o: any) => {
      if (o.isSkinnedMesh && !/^(Tige|Semelle|Plaque|Clous|Logo|pointe)/.test(o.name)
        && (!corpsPeau || o.geometry.getAttribute('position').count > corpsPeau.geometry.getAttribute('position').count)) corpsPeau = o;
    });
    // LA POINTE AJUSTEE AU PIED PREMIUM (3/12) : calee sur l'ancien corps, elle restait 6 a 9 cm en arriere du pied des
    // corps premium (talon couvert, orteils dehors, mesure au repos). Sur un corps dont la peau porte un pied, elle est
    // mise a sa taille et centree sur lui (ajusterLaPointe, comme les boss), puis pesee comme lui (poidsDeLaPeau).
    const ajustee = corpsPeau ? pointeSurLaPeau(corpsPeau, c, femme, modele, couleur) : null;
    if (ajustee) {
      for (const nom of ['Tige', 'Semelle', 'Plaque', 'Clous', 'Logo']) { const o = copie.getObjectByName(nom + '_foot_' + c); if (o) o.visible = false; }
      continue;
    }
    const cle = (femme ? 'f' : 'h') + c + (corpsPeau ? ':' + corpsPeau.geometry.uuid : '');
    let geo = geoPointes.get(cle);
    if (!geo) {
      // l'os qui porte le plus la chaussure du jeu (les points de la semelle s'y rapportent)
      const si = peau.geometry.getAttribute('skinIndex'), sw = peau.geometry.getAttribute('skinWeight');
      const poids = new Map<number, number>();
      for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) poids.set(si.getComponent(i, k), (poids.get(si.getComponent(i, k)) || 0) + sw.getComponent(i, k));
      const os = [...poids.entries()].sort((a, b) => b[1] - a[1])[0][0];
      geo = modele.geometry.clone() as THREE.BufferGeometry;
      const n = geo.getAttribute('position').count;
      // LA POINTE SUIT LE PIED COMME LA PEAU (l'auteur, 3/12 : « il faut des chaussures qui suivent les mouvements du
      // corps »). Rigide sur l'os du pied, elle laissait sortir le pied : la peau du pied des corps premium est pesee
      // aussi sur le bas du tibia (calf_twist_01, 45 %) et les orteils (ball). Chaque sommet de la pointe prend donc les
      // poids des quatre sommets de peau du pied les plus proches (au repos), melanges a l'inverse de la distance.
      const pw = corpsPeau ? poidsDeLaPeau(geo, peau, corpsPeau, c) : null;
      const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
      if (pw) { idx.set(pw.idx); w.set(pw.w); }
      else for (let i = 0; i < n; i++) { idx[i * 4] = os; w[i * 4] = 1; }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
      geoPointes.set(cle, geo);
      osPointes.set(cle, os);
      extremesPointes.set(cle, extremes(geo));
    }
    const m = matierePointe(modele, couleur);
    const sm = new THREE.SkinnedMesh(geo, m);
    sm.name = 'pointe_' + c;
    sm.bind(peau.skeleton, peau.bindMatrix);
    tige!.parent!.add(sm);
    // (les points de la semelle, dans le repere de l'os qui la porte : voir Semelle)
    const io = osPointes.get(cle)!, versOs = new THREE.Matrix4().multiplyMatrices(peau.skeleton.boneInverses[io], peau.bindMatrix);
    sm.userData.semelle = { peau: sm, os: peau.skeleton.bones[io], pts: extremesPointes.get(cle)!.map(q => q.clone().applyMatrix4(versOs)) } as Semelle;
    for (const nom of ['Tige', 'Semelle', 'Plaque', 'Clous', 'Logo']) { const o = copie.getObjectByName(nom + '_foot_' + c); if (o) o.visible = false; }
  }
}
// LES BOSS CHAUSSES (14/11, « ils sont tous pieds nus ») : un maillage Tripo de boss a ses pieds nus dans sa
// texture, et rien ne lui mettait de pointes — au depart d'une finale, a cote de sept coureurs chausses. On lui pose
// les memes pointes Tripo, AJUSTEES A SON PIED : dans la pose de repos de son maillage, la pointe est mise a
// l'echelle de la longueur (ou de la largeur) du pied, centree sur lui, semelle sous sa plante ; elle suit ensuite
// l'os du pied, comme sur les autres corps. Le pied nu reste dedans.
const geoPointesBoss = new Map<string, THREE.BufferGeometry | false>();
export function chausserLeMaillage(copie: THREE.Object3D, chemin: string, femme: boolean, couleur: number[] | undefined): boolean {
  const src = pointesTripo[femme ? 'femme' : 'homme'];
  if (!src) return false;                      // les pointes chargent encore : on reessaiera (poserLeCorps)
  for (const c of ['l', 'r']) {
    let peau: any = null, io = -1, ioOrteils = -1;
    copie.traverse((o: any) => {
      if (peau || !o.isSkinnedMesh || String(o.name).startsWith('pointe_')) return;
      const k = o.skeleton.bones.findIndex((b: THREE.Bone) => b.name === 'foot_' + c);
      if (k >= 0) { peau = o; io = k; ioOrteils = o.skeleton.bones.findIndex((b: THREE.Bone) => b.name === 'ball_' + c); }
    });
    let modele: any = null;
    src.getObjectByName('pointe_' + c)?.traverse((o: any) => { if (!modele && o.isMesh) modele = o; });
    if (!peau || !modele) continue;
    const cle = chemin + '|' + c;
    let geo = geoPointesBoss.get(cle);
    if (geo === undefined) {
      // LES ORTEILS COMPTENT DANS LE PIED (6/12, les boss riggés sur Mixamo : « Anansi est pied nu ? ») : Mixamo
      // donne les orteils a leur propre os (ball_), le pied mesure sur foot_ seul s'arretait a la base des orteils,
      // et la pointe, a sa taille, laissait talon et orteils nus. Les anciens corps Tripo n'ont rien sur ball_ : inchanges.
      const sw = peau.geometry.getAttribute('skinWeight'), si = peau.geometry.getAttribute('skinIndex');
      const porte = ioOrteils < 0 || !sw || !si ? undefined : (i: number) => {
        let k0 = 0;
        for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k;
        const os = si.getComponent(i, k0);
        return (os === io || os === ioOrteils) && sw.getComponent(i, k0) > 0.5;
      };
      geo = ajusterLaPointe(peau.geometry, io, modele.geometry, porte) || false;
      geoPointesBoss.set(cle, geo);
    }
    if (!geo) continue;
    const sm = new THREE.SkinnedMesh(geo, matierePointe(modele, couleur));
    sm.name = 'pointe_' + c;
    sm.bind(peau.skeleton, peau.bindMatrix);
    peau.parent!.add(sm);
  }
  return true;
}
/** Le cote des orteils le long d'un axe (+1 ou -1) : le bout le plus bas (le talon monte vers la cheville). */
function sensDesOrteils(pts: THREE.Vector3[], ax: 'x' | 'y' | 'z', haut: 'x' | 'y' | 'z'): number {
  let mn = Infinity, mx = -Infinity;
  for (const q of pts) { mn = Math.min(mn, q[ax]); mx = Math.max(mx, q[ax]); }
  const L = mx - mn; let hPlus = -Infinity, hMoins = -Infinity;
  for (const q of pts) { if (q[ax] > mx - 0.3 * L) hPlus = Math.max(hPlus, q[haut]); if (q[ax] < mn + 0.3 * L) hMoins = Math.max(hMoins, q[haut]); }
  return hPlus < hMoins ? 1 : -1;
}
/** La geometrie d'une pointe mise au pied d'un maillage : echelle et place lues sur sa pose de repos. null si le pied est introuvable. */
function ajusterLaPointe(corpsGeo: THREE.BufferGeometry, io: number, pointe: THREE.BufferGeometry,
  porte?: (i: number) => boolean, rehausse = false): THREE.BufferGeometry | null {
  const pos = corpsGeo.getAttribute('position'), si = corpsGeo.getAttribute('skinIndex'), sw = corpsGeo.getAttribute('skinWeight');
  if (!pos || !si || !sw) return null;
  // le haut : l'axe le long duquel le corps debout est le plus grand ; les pieds sont du cote des petites valeurs
  corpsGeo.computeBoundingBox();
  const bc = corpsGeo.boundingBox!, tc = bc.getSize(new THREE.Vector3());
  const axes = ['x', 'y', 'z'] as const;
  // (un corps en T, bras ouverts — la doublure Meshy, 1,75 m de large pour 1,70 m — est presque aussi large que haut :
  //  le Y du glTF reste le haut tant qu'il n'est pas nettement plus court)
  const haut = tc.y >= 0.8 * Math.max(tc.x, tc.z) ? 'y' : axes.reduce((a, b) => (tc[b] > tc[a] ? b : a));
  const taille = tc[haut];
  // le pied : les sommets que son os porte le plus, a moins de 4,5 % de la taille au-dessus du plus bas (sans la cheville)
  const v = new THREE.Vector3(), siens: THREE.Vector3[] = [];
  let bas = Infinity;
  for (let i = 0; i < si.count; i++) {
    if (porte) { if (!porte(i)) continue; }
    else {
      let k0 = 0;
      for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, k0)) k0 = k;
      if (si.getComponent(i, k0) !== io || sw.getComponent(i, k0) <= 0.5) continue;
    }
    v.fromBufferAttribute(pos, i); siens.push(v.clone()); if (v[haut] < bas) bas = v[haut];
  }
  const pied = new THREE.Box3();
  for (const q of siens) if (q[haut] < bas + 0.045 * taille) pied.expandByPoint(q);
  if (pied.isEmpty()) return null;
  // LA POINTE DANS L'AXE DU PIED (4/12, la doublure Meshy : « ou sont les pointes ? » — posees en travers, elles
  // ressemblaient a des claquettes) : la pointe Tripo est allongee le long de l'axe du pied des corps du jeu ; un corps
  // dont le pied part dans l'autre axe la recoit tournee d'un quart de tour, orteils du cote de ses orteils (le bout
  // le plus bas ; le talon monte a la cheville).
  const tfP = pied.getSize(new THREE.Vector3()), platsP = axes.filter(a => a !== haut);
  const longPied = tfP[platsP[0]] >= tfP[platsP[1]] ? platsP[0] : platsP[1];
  pointe.computeBoundingBox();
  const tp0 = pointe.boundingBox!.getSize(new THREE.Vector3());
  const longPointe = tp0[platsP[0]] >= tp0[platsP[1]] ? platsP[0] : platsP[1];
  if (longPied !== longPointe) {
    const ptsP: THREE.Vector3[] = []; const pp = pointe.getAttribute('position');
    for (let i = 0; i < pp.count; i++) ptsP.push(new THREE.Vector3().fromBufferAttribute(pp, i));
    const sP = sensDesOrteils(ptsP, longPointe, haut), sF = sensDesOrteils(siens, longPied, haut);
    const axeH = new THREE.Vector3(); axeH[haut] = 1;
    const voulu = new THREE.Vector3(); voulu[longPied] = sF;
    let rot = new THREE.Matrix4();
    for (const ang of [Math.PI / 2, -Math.PI / 2]) {
      const m = new THREE.Matrix4().makeRotationAxis(axeH, ang), u = new THREE.Vector3(); u[longPointe] = sP;
      if (u.applyMatrix4(m).dot(voulu) > 0.5) { rot = m; break; }
    }
    pointe = pointe.clone(); pointe.applyMatrix4(rot); pointe.computeBoundingBox();
  }
  const bp = pointe.boundingBox!, tp = bp.getSize(new THREE.Vector3()), tf = pied.getSize(new THREE.Vector3());
  const plats = axes.filter(a => a !== haut);
  const long = tp[plats[0]] >= tp[plats[1]] ? plats[0] : plats[1], large = long === plats[0] ? plats[1] : plats[0];
  // assez grande pour contenir le pied nu, dans les deux sens ; bornee (un pied mal pese ne fait pas une barque)
  const k = Math.max(0.8, Math.min(1.5, Math.max(tf[long] / tp[long] * 1.08, tf[large] / tp[large] * 1.06)));
  const cp = bp.getCenter(new THREE.Vector3()), cf = pied.getCenter(new THREE.Vector3());
  const t = new THREE.Vector3();
  t[long] = cf[long] - cp[long] * k; t[large] = cf[large] - cp[large] * k;
  t[haut] = (bas - 0.006) - bp.min[haut] * k;               // la semelle juste sous la plante
  // REHAUSSEE (la doublure Meshy, 4/12 : « des claquettes », le dessus du pied sortait) : la tige monte aux deux tiers
  // de la hauteur du pied pese (plante -> cheville), plus haut que l'echelle de la longueur ne la mettait
  const sc = new THREE.Vector3(k, k, k);
  if (rehausse) {
    let hautPied = -Infinity; for (const q of siens) hautPied = Math.max(hautPied, q[haut]);
    const kh = Math.min(2.2 * k, Math.max(k, 0.68 * (hautPied - bas) / tp[haut]));
    sc[haut] = kh; t[haut] = (bas - 0.006) - bp.min[haut] * kh;
  }
  const geo = pointe.clone();
  geo.applyMatrix4(new THREE.Matrix4().makeScale(sc.x, sc.y, sc.z).setPosition(t));
  const n = geo.getAttribute('position').count;
  const idx = new Uint16Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { idx[i * 4] = io; w[i * 4] = 1; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(w, 4));
  return geo;
}
const LOGO_DEVANT = { z: '0.042', y: '1.222', l: '0.094', h: '0.0349' };
// (« VAL DE REUIL » et son triangle, decoupes dans le dessin de l'auteur : Tripo en avait abime le D)
const VILLE_DEVANT = { z: '-0.040', y: '1.212', l: '0.080', h: '0.0513' };
let logoVRAC: THREE.Texture | null = null;
const lin = (c: number) => new THREE.Color(c);   // (hex sRGB, range lineaire par three)
const uVRAC = { blanc: { value: lin(0xf4f6f8) }, vert: { value: lin(0x4cb248) }, bleu: { value: lin(0x1c40c4) } };
// LE COL EN V, MOINS PROFOND (« le col est trop bas », « le col est en V mais tu l'as fait trop bas », l'auteur, 29/10) :
// le debardeur du jeu est echancre jusqu'a 1,29 m ; le V du club a sa pointe a 1,312 m et remonte vers la base du cou
// (1,36 m chez l'homme, 1,35 chez la femme, mesure). Le haut de la poitrine se peint donc sur la PEAU, dans l'echancrure
// seulement (au-dessus de 1,28 m), sous la ligne du V, avec son liseré : `peau` ne garde que ce col.
// (« la partie entouree existe des deux cotes, supprime-les » : l'ancien V depassait sous la jonction des bretelles ;
//  le col se nettoie et se borde jusqu'a 9 cm du milieu, sur la bretelle comme sur la peau)
const COL_VRAC = 'float yCol = 1.312 + 0.62 * abs(vKit.z); bool dansLeCol = vKit.x > 0.02 && abs(vKit.z) < 0.09 && vKit.y > 1.25 && vKit.y < yCol;';
function maillotDuClub(m: THREE.MeshStandardMaterial, peau = false) {
  if (!logoVRAC) {
    const base = (import.meta as any).env?.BASE_URL || '/';
    logoVRAC = new THREE.TextureLoader().load(base + 'modeles/maillots/vrac-logo.png');
    logoVRAC.colorSpace = THREE.SRGBColorSpace; logoVRAC.anisotropy = 4;
  }
  if (!peau) { m.color.setRGB(1, 1, 1); m.roughness = 0.82; }
  const avant = m.onBeforeCompile;   // (le lisere s'y pose deja)
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    sh.uniforms.uLogoVRAC = { value: logoVRAC };
    sh.uniforms.uBlancVRAC = uVRAC.blanc; sh.uniforms.uVertVRAC = uVRAC.vert; sh.uniforms.uBleuVRAC = uVRAC.bleu;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBord; varying float vBord; varying vec3 vKit; varying vec3 vKitN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = position; vKitN = normal; vBord = aBord;');
    sh.fragmentShader = (peau ? '#define PEAU_VRAC\n' : '') + sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBord; varying vec3 vKit; varying vec3 vKitN;\nuniform sampler2D uLogoVRAC; uniform vec3 uBlancVRAC, uVertVRAC, uBleuVRAC;')
      .replace('#include <map_fragment>', `#include <map_fragment>
bool sansOmbreVRAC = false, enversVRAC = false;
{
  ${COL_VRAC}
#ifdef PEAU_VRAC
  // (et toute la peau de l'ancien V, jusqu'a la bande : celui des coureuses descendait jusque-la, et ses bords
  // percaient le tissu en lignes sombres, 29/10)
  if (dansLeCol || (vKit.x > 0.02 && abs(vKit.z) < 0.11 && vKit.y > 1.10 && vKit.y < yCol)) {
  sansOmbreVRAC = true;   // (dans la fente, l'ombre du tissu la noircissait : elle prend la lumiere du tissu)
#endif
  float y = vKit.y, z = vKit.z, nz = abs(vKitN.z);
  bool devant = vKitN.x > 0.15, dos = vKitN.x < -0.15;
  // le haut blanc, le bas bleu roi
  vec3 kc = y > 1.215 ? uBlancVRAC : uBleuVRAC;
  // DEVANT ET DANS LE DOS (les photos du club) : la bande verte, et ses hachures en biais sous elle, du cote droit du
  // coureur — a gauche quand on le regarde de face, a droite de dos
  float h = 1.185 - y;
  if (y > 1.185 && y <= 1.215) kc = uVertVRAC;
  if (dos && h > 0.0 && h < 0.075 && z > -0.02 && z < 0.11 && fract((h - z) * 34.0) < 0.42) kc = uVertVRAC;
  if (devant && h > 0.0 && h < 0.06 && z > -0.11 && z < 0.0 && fract((h + z) * 34.0) < 0.42) kc = uVertVRAC;
  if (dos) {
    vec2 uv = vec2((0.095 - z) / 0.19, (y - 1.252) / 0.070);
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec4 t = texture2D(uLogoVRAC, uv); kc = mix(kc, t.rgb, t.a); }
  }
  // LES FLANCS (les photos de profil) : un panneau vert uni sous la bande, de l'aisselle a l'ourlet, qui s'evase vers
  // le bas en mordant sur le devant et le dos, borde d'un filet blanc
  // (« la bande verte sur le cote est beaucoup trop importante », l'auteur, 29/10 : une bande etroite sur la couture)
  float evase = clamp((1.185 - y) * 0.35, 0.0, 0.05);
  if (y < 1.185 && nz > 0.935 - evase) kc = nz > 0.955 - evase ? uVertVRAC : uBlancVRAC;
  // LE DEVANT, comme sur la photo : le logo du club cote gauche du coureur (sans les logos des partenaires, l'auteur, 29/10)
  if (devant) {
    vec2 uv = vec2((z - 0.034) / 0.072, (y - 1.252) / 0.027);
    if (uv.x > 0.0 && uv.x < 1.0 && uv.y > 0.0 && uv.y < 1.0) { vec4 t = texture2D(uLogoVRAC, uv); kc = mix(kc, t.rgb, t.a); }
  }
  // le liseré bleu du col et des emmanchures (bordsDuDebardeur), un peu plus d'un centimetre
  // (le bord du V, recouvert par le col rond, n'a plus de liseré ; le col rond a le sien)
#ifndef PEAU_VRAC
  // (ni sur les bords de l'ancien V, qui chez les coureuses descend jusqu'a la bande : ils tracaient des lignes sur la poitrine)
  bool ancienV = vKit.x > 0.02 && abs(vKit.z) < 0.125 && vKit.y > 1.10 && vKit.y < yCol;
  if (vBord < 0.013 && !dansLeCol && !ancienV) kc = uBleuVRAC;
  // (l'envers du tissu, qui se retourne au bord de l'ancien V : sans lumiere il tracait des lignes noires)
  enversVRAC = !gl_FrontFacing && ancienV;
  sansOmbreVRAC = ancienV;
#endif
  // (sur la position, pas la normale : au bord du tissu elle tourne, et l'ancien V gardait son liseré)
  // (le V ne se trace que sur la peau, dans l'echancrure : il s'arrete au bord de la bretelle, dont le liseré prend le relais)
#ifdef PEAU_VRAC
  if (dansLeCol && yCol - y < 0.012) kc = uBleuVRAC;
#endif
  float maille = 0.96 + 0.04 * sin(vKit.y * 900.0) * sin(vKit.z * 900.0 + vKit.x * 600.0);
  diffuseColor.rgb = kc * maille;
#ifdef PEAU_VRAC
  }
#endif
}`);
    if (!peau) sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\nif (enversVRAC) totalEmissiveRadiance += diffuseColor.rgb * 0.75;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>',
      THREE.ShaderChunk.lights_fragment_begin.split('receiveShadow )').join('receiveShadow && !sansOmbreVRAC )'));
  };
  m.customProgramCacheKey = () => (peau ? 'maillot-vrac-col' : 'maillot-vrac');
  m.needsUpdate = true;
}

// LES PHYSIQUES (28/10, « fais des corpulences et des physiques differents d'athletes ») : quatre formes dans chaque
// corps (coureur_realiste.formes : muscle, sec, epaules, bassin). Une vedette a sa morphologie (look.morph : sh, hip,
// arm, leg) ; les autres tirent un physique d'athlete.
const PHYSIQUES: Record<string, number>[] = [
  { muscle: 1, epaules: 0.7, bassin: 0.2 },      // le sprinteur puissant
  { sec: 0.85, epaules: 0.1 },                  // le longiligne du 400
  { muscle: 0.6, bassin: 0.5 },                 // le compact
  { muscle: 0.35, epaules: 0.3 },               // l'athlete
  { sec: 0.4, muscle: 0.2 },                    // le sec
  { muscle: 1, epaules: 1, bassin: 0.6 },       // le massif
];
const borne = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
function doserLePhysique(o: THREE.Object3D, look: any, tirage: number) {
  const MO = look?.morph;
  const membres = MO ? ((MO.arm || 1) + (MO.leg || 1)) / 2 : 1;
  const dose = MO ? { muscle: borne((membres - 1) / 0.12, 0, 1), sec: borne((1 - membres) / 0.1, 0, 1),
    epaules: borne(((MO.sh || 1) - 1) / 0.14, -0.5, 1), bassin: borne(((MO.hip || 1) - 1) / 0.06, -0.5, 1) }
    : PHYSIQUES[(tirage >> 3) % PHYSIQUES.length];
  o.traverse((m: any) => {
    if (!m.morphTargetDictionary || !m.morphTargetInfluences) return;
    for (const [nom, i] of Object.entries(m.morphTargetDictionary as Record<string, number>)) m.morphTargetInfluences[i] = (dose as any)[nom] || 0;
  });
}

const TENUES = ['debardeur-short', 'debardeur-cuissard', 'debardeur-short', 'une-piece'];
// (les coureuses : brassiere et culotte, comme en finale, ou debardeur, cuissard, une piece)
const TENUES_FEMMES = ['brassiere-culotte', 'debardeur-culotte', 'brassiere-cuissard', 'brassiere-culotte', 'une-piece'];
const hacher = (t: string) => { let h = 7; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h; };
/** Le dossard : un carton blanc, le numero en noir, la marque du jeu en tete. */
function dossardDe(n: number): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 205;
  const x = c.getContext('2d', { willReadFrequently: true })!;
  x.translate(256, 0); x.scale(-1, 1);   // (le maillage est exporte en miroir : on ecrit a l'envers pour qu'il se lise a l'endroit)
  x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 256, 205);
  x.fillStyle = '#ff7a1a'; x.fillRect(0, 0, 256, 40);
  x.fillStyle = '#fff'; x.font = '700 28px Outfit, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SPRINTER', 128, 21);
  x.fillStyle = '#111'; x.font = '900 128px Outfit, sans-serif'; x.fillText(String(n), 128, 128);
  const t = new THREE.Texture(figerLaToile(c)); t.needsUpdate = true;   // (figee : jamais noire, texture-stable.ts)
  t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
  return t;
}

// LE TISSU (28/10 : « des vetements qui bougent lorsque la vitesse est importante ») : le bas du debardeur, des jambes
// du short et des dossards pend a des os de tissu (coureur_realiste.py). Chacun est un ressort autour de l'axe lateral
// du coureur : il garde son orientation quand son parent tourne (la cuisse qui balance, le buste qui se penche), le
// vent de la course le rabat vers l'arriere, et il claque un peu a haute vitesse. Quelques os par coureur : rien
// pour un petit telephone.
// (inertie : la part du mouvement du parent que le tissu refuse de suivre ; borne : son angle maximal)
// (08/11 soir, « les vetements ne restent pas » : jusqu'a 0,45-0,8 rad, le bas du short pivotait loin de la cuisse et
//  la jambe ressortait au travers, le debardeur s'ouvrait sur le ventre. Bornes et inertie reduites des deux tiers :
//  le tissu bouge encore a pleine vitesse, il ne quitte plus le corps.)
const TISSU: Record<string, { k: number; amort: number; vent: number; claque: number; inertie: number; borne: number }> = {
  tissu_avant: { k: 60, amort: 9, vent: -0.06, claque: 0.03, inertie: 0.2, borne: 0.14 },     // plaque contre le ventre par le vent
  tissu_dos: { k: 45, amort: 7, vent: 0.18, claque: 0.05, inertie: 0.25, borne: 0.24 },       // s'ecarte du dos
  tissu_short_l: { k: 90, amort: 10, vent: 0.06, claque: 0.03, inertie: 0.08, borne: 0.15 },  // suit la cuisse, en retard
  tissu_short_r: { k: 90, amort: 10, vent: 0.06, claque: 0.03, inertie: 0.08, borne: 0.15 },
  tissu_dossard: { k: 35, amort: 5, vent: -0.05, claque: 0.06, inertie: 0.3, borne: 0.2 },
  tissu_dossard_dos: { k: 35, amort: 5, vent: 0.22, claque: 0.08, inertie: 0.3, borne: 0.3 },
};
const _qw = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _ax = new THREE.Vector3(), _dir = new THREE.Vector3(), _bas = new THREE.Vector3();
const _crx = new THREE.Vector3(), _qt = new THREE.Quaternion();   // (de travail : plus d'objet neuf par pan de tissu et par image)
const LATERAL_MODELE = new THREE.Vector3(0, 0, -1);   // l'axe y du jeu (le cote), dans le repere du modele (Qi)
function faireFlotter(c: Corps, v: number, dt: number, t: number) {
  if (!c.tissu) { c.tissu = new Map(); for (const [n, b] of c.m.os) if (TISSU[n]) c.tissu.set(b, { a: 0, w: 0, p: null }); }
  if (!c.tissu.size) return;
  c.m.racine.updateMatrixWorld(true);
  const racine = c.m.racine.children[0];
  const lat = _ax.copy(LATERAL_MODELE).applyQuaternion(racine.getWorldQuaternion(_qw)).normalize();
  const vite = Math.min(1, Math.max(0, v / 11)), h = Math.min(0.05, dt || 0.016);
  for (const [b, e] of c.tissu) {
    const r = TISSU[b.name], parent = b.parent!;
    // l'angle du parent autour de l'axe lateral (sa direction, rapportee au bas)
    parent.getWorldQuaternion(_qp);
    _dir.set(0, 1, 0).applyQuaternion(_qp);
    _bas.set(0, -1, 0).applyQuaternion(_qw);
    const ap = Math.atan2(_crx.copy(_bas).cross(_dir).dot(lat), _bas.dot(_dir));
    if (e.p !== null) e.a -= (ap - e.p) * r.inertie;           // l'inertie : le tissu garde (en partie) son orientation
    e.p = ap;
    const cible = r.vent * vite * vite + r.claque * vite * Math.sin(t * 17 + b.id);
    e.w += (r.k * (cible - e.a) - r.amort * e.w) * h;
    e.a = Math.max(-r.borne, Math.min(r.borne, e.a + e.w * h));
    // la rotation, autour de l'axe lateral exprime dans le repere du parent
    const axe = _dir.copy(lat).applyQuaternion(_qp.invert()).normalize();
    b.quaternion.copy(c.m.reposLocal.get(b)!).premultiply(_qt.setFromAxisAngle(axe, e.a));
  }
}

export const _M = new THREE.Matrix4(), _S = new THREE.Matrix4(), _T = new THREE.Matrix4();
const _A = new THREE.Matrix4(), _pt = new THREE.Vector3();
/** Plus qu'une foulee ne creuse : au-dela, ce n'est pas une semelle sous la piste (un plongeon, une chute). */
const REMONTEE_MAX = 0.16;
/** Remonte le corps de ce que ses pointes depassent SOUS la piste (voir Semelle). Rien si elles sont au-dessus. */
/**
 * LE PIED D'APPUI, TEL QU'IL EST A L'IMAGE : l'emprise au sol de la chaussure la plus basse, dans un repere donne
 * (`vers` : du monde a ce repere). Chaque corps a sa pointure : la marque de l'appel se pose sous ce pied-la (planche-3d.ts).
 * TOUS les sommets que portent le pied ET SES ORTEILS : les semelles ci-dessous ne suivent que l'os du pied, et la pointe
 * y manquait de huit centimetres.
 */
const PIEDS_LUS = new WeakMap<THREE.Object3D, number[][]>();
export function sommetsDesPieds(o: any): number[][] {
  let lus = PIEDS_LUS.get(o);
  if (lus) return lus;
  lus = [[], []];
  const n = o.geometry.getAttribute('position').count, si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight');
  const pied = (b: THREE.Object3D | null) => { for (; b; b = b.parent) { if (b.name === 'foot_l') return 0; if (b.name === 'foot_r') return 1; } return -1; };
  if (o.isSkinnedMesh && si && sw) {
    const cotes = o.skeleton.bones.map(pied);
    for (let i = 0; i < n; i++) {
      const poids = [0, 0];
      for (let k = 0; k < 4; k++) { const q = cotes[si.getComponent(i, k)]; if (q >= 0) poids[q] += sw.getComponent(i, k); }
      if (poids[0] > 0.5) lus[0].push(i); else if (poids[1] > 0.5) lus[1].push(i);
    }
  } else { const q = pied(o); if (q >= 0) for (let i = 0; i < n; i++) lus[q].push(i); }
  PIEDS_LUS.set(o, lus);
  return lus;
}
export function empriseDuPied(r: any, vers: THREE.Matrix4): { x0: number; x1: number; y: number; z: number } | null {
  const c = corpsDe(r);
  if (!c) return null;
  c.m.racine.updateMatrixWorld(true);
  const B = [0, 1].map(() => ({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z: Infinity }));
  c.m.racine.traverseVisible((o: any) => {
    if (!o.isMesh) return;
    _A.multiplyMatrices(vers, o.matrixWorld);
    sommetsDesPieds(o).forEach((siens, q) => {
      const b = B[q];
      for (const i of siens) {
        o.getVertexPosition(i, _pt).applyMatrix4(_A);
        b.x0 = Math.min(b.x0, _pt.x); b.x1 = Math.max(b.x1, _pt.x); b.y0 = Math.min(b.y0, _pt.y); b.y1 = Math.max(b.y1, _pt.y); b.z = Math.min(b.z, _pt.z);
      }
    });
  });
  const b = B[0].z <= B[1].z ? B[0] : B[1];
  return isFinite(b.x1) ? { x0: b.x0, x1: b.x1, y: (b.y0 + b.y1) / 2, z: b.z } : null;
}

/** La racine du corps montre, ou null. */
export const racineDe = (r: any): THREE.Object3D | null => { const c = corpsDe(r); return c ? c.m.racine : null; };
/** Pas de corps sur cette image. */
export function cacherLeCorps(r: any) { const c = corpsDe(r); if (c) c.m.racine.visible = false; }

function poserLesSemelles(c: Corps, sol: number) {
  if (!c.semelles || !c.semelles.length) return;
  c.m.racine.updateMatrixWorld(true);
  let bas = Infinity;
  for (const s of c.semelles) {
    // (le meme chemin que la carte graphique : monde x lien inverse x os ; les points sont deja dans le repere de l'os)
    _A.multiplyMatrices(s.peau.matrixWorld, s.peau.bindMatrixInverse).multiply(s.os.matrixWorld);
    for (const q of s.pts) { const z = _pt.copy(q).applyMatrix4(_A).z; if (z < bas) bas = z; }
  }
  const manque = sol - bas;
  if (!(manque > 0.001)) return;
  c.m.racine.matrix.elements[14] += Math.min(REMONTEE_MAX, manque);
  c.m.racine.matrixWorldNeedsUpdate = true;
}
/** Le maillage du coureur, pose et place ; faux s'il n'est pas (encore) la. */
const _avant = new THREE.Vector3(), _ligne = new THREE.Vector3();
export function poserLeCorps(App: any, r: any, p: number[], cap: number, lean: number, k: number): boolean {
  const c = corpsDe(r);
  if (!c || !r.squelette) return false;
  // (un boss arrive avant ses pointes : on le chausse des qu'elles sont la)
  if (c.aChausser) {
    const copie = c.m.racine.children[0];
    if (chausserLeMaillage(copie, c.aChausser, r.look?.build === 'f', r.look?.shoe)) {
      c.aChausser = undefined;
      copie.traverse((o: any) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = OMBRES; } });
      c.semelles = semellesDuMaillage(copie);
    }
  }
  if (r.seanceAthlete) {
    if (!c.chausseEnSeance) {
      const semelles = chausserEnSeance(c.m.racine.children[0],r.look);
      if (semelles) { c.semelles = semelles; c.chausseEnSeance = true; }
    }
    if (r.squelette.mains === 'poing') r.squelette.mains = 'souple';
  }
  poser(c.m, r.squelette);
  // un geste anime (clip UE5) par-dessus la pose du jeu : course-3d/gestes.ts
  const attitude = r.attitudeBoss;
  if (Array.isArray(r.geste3D)) {
    for (const g of r.geste3D) appliquerGeste(c.m, g, !!attitude);
  } else if (r.geste3D) appliquerGeste(c.m, r.geste3D, !!attitude);
  if (attitude) appliquerAttitudeBoss(c.m, attitude.cle, attitude.t, attitude.phase, attitude.marche, attitude.duree);
  if (!c.meshy && r.look?.maillage) soutenirDorsaux(c.m, !!attitude);
  repartirTorsions(c.m);   // (os de torsion : course-3d/rig-secondaire.ts)
  const [ex, ey, ez] = App.repereDuCoureur(r, cap, lean, false, false);
  _M.set(ex[0], ey[0], ez[0], 0, ex[1], ey[1], ez[1], 0, ex[2], ey[2], ez[2], 0, 0, 0, 0, 1);
  const ke = k * (c.echelle || 1);
  c.m.racine.matrix.multiplyMatrices(_T.makeTranslation(p[0], p[1], salleActive ? zSol(p[0], p[1]) : 0), _S.makeScale(ke, ke, ke))
    .multiply(_M).multiply(Qgl);
  c.m.racine.matrixWorldNeedsUpdate = true;
  // (les semelles AVANT les mains : remonter le corps apres les avoir posees les decollait de la piste — Marcus, 2,3 cm)
  // (la danse au sautoir se joue debout sur le tapis, 70 cm plus haut — `danseSol`, hauteur-course.js : le clip
  //  baissait le bassin de 15 cm et, la piste prise pour sol, les pieds restaient enfonces dans le tapis, 8/12)
  const sol = (salleActive ? zSol(p[0], p[1]) : 0) + (r.danseFete && r.danseSol ? r.danseSol : 0);
  // (le pied d'appel tient le sol par lui-meme : appui-appel.ts — remonter tout le corps le soulevait de huit centimetres a la poussee)
  if (!attitude && !r.appuiMontre) poserLesSemelles(c, sol);
  // les mains a plat derriere la ligne, bras tendus (course-3d/mains-blocs.ts)
  if (r.enBloc > 0) {
    if (r.epauleBloc === undefined) r.epauleBloc = 0;   // (un corps 3D : l'epaule part de BLOC.epaule, pas de celle du rig 2D)
    c.m.racine.updateMatrixWorld(true);
    _avant.set(ex[0], ex[1], 0).normalize();
    _ligne.set(p[0], p[1], salleActive ? zSol(p[0], p[1]) : 0);
    const manque = poserLesMainsAuxBlocs(c.m.racine, _avant, _ligne, Math.min(1, r.enBloc));
    // L'EPAULE A LA LONGUEUR DU BRAS DE CE CORPS : chaque corps a ses bras (Marcus, bras longs : coude plie a 67 degres
    // sur une epaule commune). Immobile dans les blocs, l'epaule monte ou descend de la moitie de l'ecart a chaque image
    // (rig du jeu : / ke) ; pose() en tire le penche du buste.
    if (r.enBloc > 0.99 && Number.isFinite(manque)) r.epauleBloc = Math.max(-0.2, Math.min(0.2, (r.epauleBloc || 0) - 0.5 * manque / ke));
  }
  c.m.racine.visible = true;
  const maintenant = performance.now() / 1000;
  verrouillerPieds(c.m, r, c.tPrec ? maintenant - c.tPrec : 1 / 60);   // (appuis cloues pendant un clip a l'arret)
  if (attitude) poserAppuisBoss(c, sol, attitude.cle, attitude.t);
  animerMeches(c.m, c.tPrec ? maintenant - c.tPrec : 1 / 60);   // (cheveux : apres la place du corps, pour l'inertie)
  faireFlotter(c, r.v || 0, c.tPrec ? maintenant - c.tPrec : 1 / 60, maintenant);
  c.tPrec = maintenant;
  return true;
}
