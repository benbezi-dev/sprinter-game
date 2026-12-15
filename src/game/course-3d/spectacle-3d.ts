// LE SPECTACLE D'OUVERTURE D'UNE SERIE, EN 3D (13/12/2026) — la comete, le geant de lumiere, les faisceaux, les
// etincelles, l'ecran et la camera. Le calendrier et le son : game/spectacle-ouverture.ts.
//
// TOUT EST UNE FONCTION PURE DE LA SECONDE `s`, sauf les pas et les coupures (sons, vibrations), qui se comptent au
// passage. On peut donc entrer au milieu, sauter une seconde de chargement ou passer : l'image est toujours la bonne.
//
// QUATRE OUTILS QUE LE JEU N'AVAIT PAS, chacun en UN SEUL appel de dessin :
//   les faisceaux   des rubans qui font face a la camera, deux bouts et deux largeurs chacun (instances) ;
//   les flaques     des disques et des anneaux de lumiere poses au sol (instances) ;
//   les etincelles  des milliers de points dont la trajectoire se calcule sur la carte graphique (balistique) ;
//   l'hologramme    une matiere de lumiere passee sur le corps de l'athlete du joueur.
// Rien ne reste : hors du spectacle, tout est cache, et aucune lumiere n'est ajoutee a la scene (une lampe de plus
// ferait recompiler toutes les matieres du stade).
//
// LES ECLAIRS : jamais plus de deux ou trois par seconde, jamais en plein ecran au-dela d'un instant (epilepsie
// photosensible), et presque rien si le telephone demande moins d'animations.

import * as THREE from 'three';
import { ANNEAU_SALLE, ECRAN_SALLE, RS, uFrontA, uFrontX, uVague, uVagueCouleurs, uVagueFoyer, uVaguePhase, zSol } from '../salle-3d';
import { compteA, couleursDuPays, DUREE_SPECTACLE, fermerLeSpectacle, laSceneEstPrete, lesClasses, leSpectacle, QUALIFIES, secondeDuSpectacle, sur60, T_SPECTACLE as TS } from '../spectacle-ouverture';
import { CDF_OUVERT } from '../canal';
import { buzz } from '../engine';
import { camera, renderer } from './scene';
import { corps, poserLeCorps } from './corps';
import { palier } from './paliers';
import { uFoule } from './public';
import { capIci, ouCourt, salleActive } from './repere';
import { presente, sonDeSalle } from './salle-noire';

const { droite: S, demiLong: A, largeur: W } = ANNEAU_SALLE;
const DOUX = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
const borne = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const doux = (a: number, b: number, x: number) => { const u = borne((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const mele = (a: number, b: number, u: number) => a + (b - a) * u;
/** Un coup a l'instant `t`, qui retombe en `d` secondes. */
const coup = (s: number, t: number, d: number) => (s < t ? 0 : Math.exp(-(s - t) / d));

/* ------------------------------------------------------------- l'etat */

/** La seconde du spectacle a cette image (null : pas de spectacle). */
export let seconde: number | null = null;
/** Vrai tant que le spectacle tient la salle : la lumiere, la camera, l'ecran. */
export const spectacleEnScene = () => seconde !== null;
export const surLeSpectacle = () => seconde !== null && seconde < DUREE_SPECTACLE;

type Place = { r: any; x: number; y: number; z: number; moi: boolean; nait: number; col: [number, number, number][] };
let places: Place[] = [], plateau: unknown = null, pour: unknown = null;
let couleurs = couleursDuPays('FR');
const milieuBlocs = new THREE.Vector3(), axe = new THREE.Vector2(1, 0);
let envergure = 4;
let monture: Monture | null = null;

/**
 * LES GESTES D'ATTENTE, AU MEME PAS POUR TOUS (14/12, l'auteur : « le dernier athlete qui apparait bouge trop vite par
 * rapport aux autres »). Chacun tire au sort deux gestes (sprinter-core.js, ATTITUDES) ; le joueur montait les genoux a
 * la poitrine quand ses voisins sautillaient. Dans la salle eteinte, on ne garde que les trois qui respirent —
 * sautiller, balancer les bras, fixer la ligne — et l'horloge des gestes ralentit (G.attCalme, engine.ts).
 */
const GESTE_CALME = [0, 0, 2, 2, 5, 5], LENTEUR = 0.6;
let calmes: unknown = null;
function calmerLesGestes(G: any) {
  const calme = CDF_OUVERT && salleActive && G.champNoir === 'serie' && G.state === 'count';
  G.attCalme = calme ? LENTEUR : 0;
  if (!calme || calmes === G.runners) return;
  calmes = G.runners;
  for (const r of G.runners || []) if (r.attitudes) r.attitudes = r.attitudes.map((k: number) => GESTE_CALME[k % 6]);
}
/** Au debut de chaque image, avant les corps (course-3d.ts). */
export function avancerLeSpectacle(App: any, G: any, T: any) {
  calmerLesGestes(G);
  // (il s'acheve au premier nom, ou quand la piste n'attend plus le depart)
  if (leSpectacle() && (presente >= 0 || G.state !== 'count')) fermerLeSpectacle();
  seconde = salleActive ? secondeDuSpectacle() : null;
  const sp = leSpectacle();
  if (seconde === null || !sp) { seconde = null; return; }
  if (sp !== pour || G.runners !== plateau) {
    if (sp !== pour) { passes.clear(); fluides = 0; monture?.oublier(); }
    pour = sp; plateau = G.runners;
    couleurs = couleursDuPays(sp.pays);
    placer(G, T);
    monture?.semer(App, G);
  }
}
/** Ou sont les athletes, et quand chacun sort de la lumiere : les autres d'un demi-temps en demi-temps, le joueur le dernier. */
function placer(G: any, T: any) {
  const rs = (G.runners || []).slice().sort((a: any, b: any) => (a.lane | 0) - (b.lane | 0));
  const autres = rs.filter((r: any) => !(r === G.player && !G.spectateur));
  // du milieu vers les bords
  const m = (autres.length - 1) / 2, ordre = autres.slice().sort((a: any, b: any) => Math.abs(autres.indexOf(a) - m) - Math.abs(autres.indexOf(b) - m));
  const pas = Math.min(0.4, (TS.moi - TS.athletes - 0.4) / Math.max(1, ordre.length));
  places = rs.map((r: any) => {
    const p = ouCourt(T, r), moi = r === G.player && !G.spectateur;
    return { r, x: p[0], y: p[1], z: zSol(p[0], p[1]), moi, nait: moi ? TS.moi : TS.athletes + ordre.indexOf(r) * pas, col: moi ? [[1, 0.8, 0.28]] : [couleurs[ordre.indexOf(r) % 3]] };
  });
  if (!places.length) return;
  let x = 0, y = 0; for (const p of places) { x += p.x; y += p.y; }
  milieuBlocs.set(x / places.length, y / places.length, 0);
  envergure = Math.max(3, ...places.map(p => Math.hypot(p.x - milieuBlocs.x, p.y - milieuBlocs.y)));
  const q = places[places.length >> 1], a = capIci(T.heading(0, q.r.lane));
  axe.set(Math.cos(a), Math.sin(a));
}
/** Un athlete qui n'est pas encore sorti de la lumiere (course-3d.ts ne le dessine pas). Derriere le rideau, tous sont la : leurs matieres se compilent. */
export function pasEncoreNe(r: any): boolean {
  if (seconde === null || seconde < 0 || seconde >= DUREE_SPECTACLE || !leSpectacle()?.pret) return false;
  const p = places.find(q => q.r === r);
  return !!p && seconde < p.nait;
}

/* ------------------------------------------------------------ la comete */

/** Un point de l'anneau : w de 0 a 6 (le tour depuis le sommet du virage des blocs), a `d` metres de la corde. */
function pointAnneau(w: number, d: number): [number, number] {
  const a = A + d, b = RS + d, q = Math.PI / 2;
  if (w < 1) return [-S - a * Math.cos(w * q), -RS + b * Math.sin(w * q)];
  if (w < 2) return [-S + (w - 1) * S, d];
  if (w < 4) return [a * Math.sin((w - 2) * q), -RS + b * Math.cos((w - 2) * q)];
  if (w < 5) return [-(w - 4) * S, -2 * RS - d];
  return [-S - a * Math.sin((w - 5) * q), -RS - b * Math.cos((w - 5) * q)];
}
const TOUR = (() => {
  const t: [number, number][] = [[0, 0]]; let L = 0, v = pointAnneau(0, W / 2);
  for (let i = 1; i <= 480; i++) { const w = i / 80, p = pointAnneau(w, W / 2); L += Math.hypot(p[0] - v[0], p[1] - v[1]); v = p; t.push([L, w]); }
  return { t, L };
})();
function surLeTour(u: number, d = W / 2): [number, number] {
  const l = borne(u) * TOUR.L; let i = 1;
  while (i < TOUR.t.length - 1 && TOUR.t[i][0] < l) i++;
  const [l0, w0] = TOUR.t[i - 1], [l1, w1] = TOUR.t[i];
  return pointAnneau(Math.min(5.9999, mele(w0, w1, borne((l - l0) / (l1 - l0 || 1)))), d);
}
/** La part du tour faite a la seconde s : elle accelere. */
const tourA = (s: number) => borne((s - TS.comete) / (TS.droite - TS.comete)) ** 1.25;
const X_APEX = -S - A - W / 2, X_ECRAN = ECRAN_SALLE.x - 0.15, Z_ECRAN = ECRAN_SALLE.z + ECRAN_SALLE.h / 2;
function comete(s: number, out: THREE.Vector3): THREE.Vector3 {
  if (s < TS.droite) { const [x, y] = surLeTour(tourA(s)); return out.set(x, y, zSol(x, y) + 0.55); }
  const u = borne((s - TS.droite) / (TS.impact - TS.droite)), e = u ** 1.35, m = doux(0.72, 1, u);
  return out.set(mele(X_APEX, X_ECRAN, e), -RS, mele(zSol(X_APEX, -RS) * (1 - doux(0, 0.12, u)) + 0.55, Z_ECRAN, m));
}

/* ------------------------------------------------------------- le geant */

const TAILLE = 7, K_GEANT = TAILLE / 1.78;
const X_SOL = 13.5, X_SAUT = -43.2, X_ECLAT = -49.6;
/** Le pied touche la piste quand la foulee du moteur est a un multiple de PI (Runner, le compte des appuis). */
const APPUI = 0;
type Pose = { x: number; y: number; z: number; k: number; stride: number; v: number };
function geantA(s: number): Pose {
  const y = ECRAN_SALLE.y;
  if (s < TS.bond) {
    // (il se forme dans l'ecran, a sa taille, et la lumiere le pousse dehors)
    const u = borne((s - TS.geant) / (TS.bond - TS.geant));
    return { x: X_ECRAN + 1.1 - 1.7 * u * u, y, z: 5.35, k: K_GEANT * mele(0.66, 0.76, u), stride: APPUI + Math.PI * mele(-1.05, -0.62, u), v: 11 };
  }
  if (s < TS.sol) {
    const u = borne((s - TS.bond) / (TS.sol - TS.bond)), e = u * (1.35 - 0.35 * u);
    return { x: mele(X_ECRAN - 0.6, X_SOL, e), y, z: 5.35 * (1 - u * u) + 1.6 * 4 * u * (1 - u) * 0.35, k: K_GEANT * mele(0.76, 1, doux(0, 0.6, u)), stride: APPUI + Math.PI * (-0.62 + 0.62 * u * u), v: 11 };
  }
  if (s < TS.saut) {
    const p = (s - TS.sol) / TS.pas;
    return { x: mele(X_SOL, X_SAUT, (s - TS.sol) / (TS.saut - TS.sol)), y, z: 0, k: K_GEANT, stride: APPUI + Math.PI * p, v: 10.5 };
  }
  const u = borne((s - TS.saut) / (TS.eclat - TS.saut)), e = 1 - (1 - u) ** 2;
  return { x: mele(X_SAUT, X_ECLAT, e), y, z: 3 * (1 - (1 - u) ** 2.4), k: K_GEANT, stride: APPUI + Math.PI * (TS.nPas + 0.6 * e), v: 11.5 };
}
let geant: any = null, geantDe: any = null, geantPose = false;
/** Le geant est dans `corps` sans etre un coureur : course-3d.ts ne le range pas avec les partis. */
export const estLeGeant = (r: any) => r === geant && seconde !== null;
const uGeant = { uS: { value: 0 }, uDis: { value: 0 }, uSolG: { value: 0 }, uTaille: { value: TAILLE }, uForce: { value: 1 },
  uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() } };
/**
 * LA MATIERE DE LUMIERE : le maillot et le visage restent lisibles (c'est le joueur, il doit se reconnaitre), teintes aux
 * couleurs du pays de haut en bas, le contour brulant, des lignes qui montent, et un bord qui s'effrite (uDis).
 */
function hologramme(carte: THREE.Texture | null, teinte: THREE.Color) {
  const m = new THREE.MeshBasicMaterial({ map: carte, color: teinte, toneMapped: false, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uGeant);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vNg, vVp, vMg;')
      .replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_SKINNING
vNg = transformedNormal;
#else
vNg = normalMatrix * normal;
#endif
vVp = -mvPosition.xyz; vMg = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vNg, vVp, vMg; uniform float uS, uDis, uSolG, uTaille, uForce; uniform vec3 uC0, uC1, uC2;
float hg(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float ng(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hg(i),hg(i+vec3(1,0,0)),f.x),mix(hg(i+vec3(0,1,0)),hg(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hg(i+vec3(0,0,1)),hg(i+vec3(1,0,1)),f.x),mix(hg(i+vec3(0,1,1)),hg(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <opaque_fragment>', `
float hG = clamp((vMg.z - uSolG) / uTaille, 0.0, 1.0);
float nG = ng(vMg * 2.6) * 0.65 + ng(vMg * 7.0) * 0.35;
if (nG < uDis) discard;
float bG = pow(max(0.0, 1.0 - abs(dot(normalize(vNg), normalize(vVp)))), 1.7);
float lG = dot(outgoingLight, vec3(0.35, 0.5, 0.15));
// (un modele, pour que les muscles et le visage se lisent : une lumiere d'en haut, une de cote)
vec3 nN = normalize(vNg) * (gl_FrontFacing ? 1.0 : -1.0);
float mG = 0.22 + 0.62 * max(0.0, dot(nN, normalize(vec3(0.55, 0.75, 0.35)))) + 0.30 * max(0.0, dot(nN, normalize(vec3(-0.8, 0.1, 0.45))));
vec3 cG = hG < 0.5 ? mix(uC2, uC1, smoothstep(0.16, 0.46, hG)) : mix(uC1, uC0, smoothstep(0.54, 0.84, hG));
float tG = 0.86 + 0.14 * sin(vMg.z * 26.0 - uS * 14.0);
float ondeG = smoothstep(0.93, 1.0, sin(vMg.z * 1.1 - uS * 5.0));
vec3 oG = (cG * (0.07 + 0.62 * pow(max(0.0, lG), 0.7)) + outgoingLight * 0.22) * mG * tG + cG * pow(bG, 1.6) * 1.15 + vec3(1.0) * pow(bG, 4.0) * 0.7 + cG * ondeG * 0.35 * mG;
oG += (cG + 0.5) * smoothstep(0.12, 0.0, nG - uDis) * step(0.001, uDis) * 3.0;
outgoingLight = oG * uForce;
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'geant';
  return m;
}
/** Le corps du geant, apres ceux des coureurs (course-3d.ts) : celui du joueur, ou du coureur que suit le spectateur. */
export function poserLeGeant(App: any, G: any, C: any) {
  geantPose = false;
  if (seconde === null) return;
  const modele = G.player && !G.spectateur ? G.player : G.suivi && G.runners.includes(G.suivi) ? G.suivi : G.runners[0];
  if (!modele) return;
  if (geantDe !== modele.look || !geant) {
    // (une copie du coureur, sans passer par son constructeur : il tire au sort, et le tirage d'une course est partage)
    geant = Object.assign(Object.create(Object.getPrototypeOf(modele)), modele, { squelette: undefined, isPlayer: false, name: 'geant', lane: 0 });
    geantDe = modele.look;
  }
  const s = seconde, visible = s >= TS.geant && s < TS.eclat + 0.3, chauffe = s < 0 || !leSpectacle()?.pret;
  if (!visible && !chauffe) return;
  const q = geantA(chauffe ? TS.sol + 1 : s), r = geant;
  Object.assign(r, { d: 45, v: q.v, stride: q.stride, enBloc: 0, drivePitch: 0, posture: null, fallAnim: 0, celebrate: 0, fete: 0, debout: 0, attitudeW: 0, rituel: 0, marche: 0, prets: 0, pointe: 0, cri: 0, criHaut: 0, criBond: 0, casse: 0, coude: 0, bras: null, saut: null, fatigue: 0, effort: 1.1, freeze: 0, stumbleTimer: 0, finished: false, finishTime: null, geste3D: null, squelette3D: true, jumped: false, roulis: 0 });
  App.personCapsules(r, Math.PI, 0, false, false, 0);
  if (r.squelette) r.squelette.mains = 'souple';   // (la main ouverte du sprinteur : le poing, a 7 m de haut, montrait des griffes)
  const k = q.k * (r.look.h || C.MODEL_H) / C.MODEL_H;
  if (!poserLeCorps(App, r, [q.x, q.y], Math.PI, 0, k)) return;
  const c = corps.get(r);
  if (!c) return;
  const racine = c.m.racine;
  if (!racine.userData.geant) {
    racine.userData.geant = 1;
    racine.traverse((o: any) => {
      if (!o.isMesh) return;
      const l = Array.isArray(o.material) ? o.material : [o.material], n = l.map((m: any) => hologramme(m.map || null, m.color ? m.color.clone() : new THREE.Color(1, 1, 1)));
      o.material = Array.isArray(o.material) ? n : n[0];
      o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false;
    });
  }
  racine.matrix.elements[14] += q.z;
  racine.matrixWorldNeedsUpdate = true;
  geantPose = true;
  uGeant.uS.value = s; uGeant.uSolG.value = q.z; uGeant.uTaille.value = TAILLE * q.k / K_GEANT;
  // (il se forme en sortant de l'ecran, il s'effrite en eclatant)
  uGeant.uDis.value = chauffe ? 0 : Math.max(0.75 * (1 - doux(TS.geant + 0.05, TS.geant + 0.9, s)), 1.05 * doux(TS.eclat - 0.12, TS.eclat + 0.22, s));
  uGeant.uForce.value = 1 + 0.5 * coup(s, TS.geant, 0.3) + 0.3 * coup(s, dernierPas(s), 0.12) + 1.6 * doux(TS.eclat - 0.35, TS.eclat, s);
  [uGeant.uC0, uGeant.uC1, uGeant.uC2].forEach((u, i) => u.value.setRGB(...couleurs[i], THREE.SRGBColorSpace));
}
const dernierPas = (s: number) => (s < TS.sol ? -1 : TS.sol + Math.min(TS.nPas, Math.floor((s - TS.sol) / TS.pas + 1e-6)) * TS.pas);

/* --------------------------------------------------------- les outils */

const N_FAISCEAUX = 46, N_FLAQUES = 60, N_LYRES = 16, N_QUEUE = 18;
type Monture = { animer: (s: number) => void; semer: (App: any, G: any) => void; oublier: () => void; cacher: () => void };

function faisceaux(groupe: THREE.Group) {
  const geo = new THREE.InstancedBufferGeometry(), NS = 10, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= NS; i++) { pos.push(i / NS, -1, 0, i / NS, 1, 0); if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q, q - 1, q + 1); } }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(N_FAISCEAUX * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(N_FAISCEAUX * 4), 4),
    c = new THREE.InstancedBufferAttribute(new Float32Array(N_FAISCEAUX * 4), 4), f = new THREE.InstancedBufferAttribute(new Float32Array(N_FAISCEAUX), 1);
  for (const x of [a, b, c, f]) x.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aA', a); geo.setAttribute('aB', b); geo.setAttribute('aC', c); geo.setAttribute('aF', f);
  const u = { uT: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `attribute vec4 aA, aB, aC; attribute float aF; varying vec2 vU; varying vec4 vC; varying float vF, vB; varying vec3 vM;
void main() {
  vec3 p0 = (modelViewMatrix * vec4(aA.xyz, 1.0)).xyz, p1 = (modelViewMatrix * vec4(aB.xyz, 1.0)).xyz;
  vec3 p = mix(p0, p1, position.x), d = p1 - p0; d /= max(length(d), 1e-4);
  // (vB : vu par le bout, un faisceau n'a plus d'epaisseur — et vingt troncons l'un sur l'autre brulaient l'image)
  vec3 n = cross(d, p); float ln = length(n); vB = smoothstep(0.03, 0.45, ln / max(length(p), 1e-4)); n /= max(ln, 1e-4);
  vM = mix(aA.xyz, aB.xyz, position.x); vU = position.xy; vC = aC; vF = aF;
  gl_Position = projectionMatrix * vec4(p + n * position.y * mix(aA.w, aB.w, position.x), 1.0);
  if (aC.w < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: `uniform float uT; varying vec2 vU; varying vec4 vC; varying float vF, vB; varying vec3 vM;
void main() {
  // (borne : sur le bord d'un triangle, l'anticrenelage interpole hors de 0..1 — une puissance d'un nombre negatif rend
  // un pixel invalide, que le halo etale en une tache blanche)
  float e = clamp(1.0 - abs(vU.y), 0.0, 1.0); e = e * e * (3.0 - 2.0 * e);
  float brume = 0.82 + 0.18 * sin(vM.x * 1.7 + uT * 0.9) * sin(vM.y * 1.3 - uT * 0.7 + vM.z * 2.1);
  float l = mix(1.0, vF, pow(clamp(vU.x, 0.0, 1.0), 0.7));
  gl_FragColor = vec4((vC.rgb * e * e + vec3(0.6) * pow(e, 14.0)) * vC.w * l * brume * mix(0.12, 1.0, vB), 1.0);
  #include <colorspace_fragment>
}` });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 6; groupe.add(m);
  geo.instanceCount = N_FAISCEAUX;
  return {
    m, u,
    poser(i: number, x0: number, y0: number, z0: number, l0: number, x1: number, y1: number, z1: number, l1: number, col: readonly number[], force: number, bout = 0) {
      a.setXYZW(i, x0, y0, z0, l0); b.setXYZW(i, x1, y1, z1, l1); c.setXYZW(i, col[0], col[1], col[2], force); f.setX(i, bout);
    },
    vider() { for (let i = 0; i < N_FAISCEAUX; i++) c.setW(i, 0); },
    finir() { a.needsUpdate = b.needsUpdate = c.needsUpdate = f.needsUpdate = true; },
  };
}
function flaques(groupe: THREE.Group) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new THREE.InstancedBufferAttribute(new Float32Array(N_FLAQUES * 4), 4), c = new THREE.InstancedBufferAttribute(new Float32Array(N_FLAQUES * 4), 4), g = new THREE.InstancedBufferAttribute(new Float32Array(N_FLAQUES), 1);
  for (const x of [a, c, g]) x.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aA', a); geo.setAttribute('aC', c); geo.setAttribute('aG', g);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -9, polygonOffsetUnits: -18,
    vertexShader: `attribute vec4 aA, aC; attribute float aG; varying vec2 vU; varying vec4 vC; varying float vG;
void main() { vU = position.xy; vC = aC; vG = aG;
  // (aG < 0 : un halo, face a la camera)
  vec4 q = modelViewMatrix * vec4(aG < 0.0 ? aA.xyz : aA.xyz + vec3(position.xy * aA.w, 0.0), 1.0);
  if (aG < 0.0) q.xyz += vec3(position.xy * aA.w, aA.w * 0.4);
  gl_Position = projectionMatrix * q;
  if (aC.w < 0.003) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
    // (aG : 0 une flaque douce ; positif, un anneau de cette epaisseur ; negatif, un halo en etoile, son eclat)
    fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vG;
void main() { float r = length(vU); if (r > 1.0) discard;
  float f = vG > 0.0 ? smoothstep(1.0 - 2.0 * vG, 1.0 - vG, r) * smoothstep(1.0, 1.0 - 0.5 * vG, r) + 0.16 * smoothstep(0.2, 1.0, r) * (1.0 - smoothstep(0.96, 1.0, r))
    : vG < 0.0 ? pow(1.0 - r, 3.0) * 0.5 + smoothstep(0.16, 0.0, r) - vG * pow(1.0 - r, 2.0) * (exp(-abs(vU.y) * 60.0) + 0.6 * exp(-abs(vU.x) * 70.0))
    : pow(1.0 - r, 1.8);
  gl_FragColor = vec4(vC.rgb * f * vC.w, 1.0);
  #include <colorspace_fragment>
}` });
  const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 4; groupe.add(m);
  geo.instanceCount = N_FLAQUES;
  return {
    m,
    poser(i: number, x: number, y: number, z: number, r: number, col: readonly number[], force: number, anneau = 0) { a.setXYZW(i, x, y, z, r); c.setXYZW(i, col[0], col[1], col[2], force); g.setX(i, anneau); },
    vider() { for (let i = 0; i < N_FLAQUES; i++) c.setW(i, 0); },
    finir() { a.needsUpdate = c.needsUpdate = g.needsUpdate = true; },
  };
}
function etincelles(groupe: THREE.Group) {
  const N = palier >= 2 ? 7400 : 3500;
  const o = new Float32Array(N * 3), v = new Float32Array(N * 3), c = new Float32Array(N * 3), d = new Float32Array(N * 4);
  const geo = new THREE.BufferGeometry(), att = [[o, 3, 'position'], [v, 3, 'aV'], [c, 3, 'aC'], [d, 4, 'aD']] as const;
  for (const [t, n, nom] of att) geo.setAttribute(nom, new THREE.BufferAttribute(t as Float32Array, n));
  const u = { uS: { value: -1 }, uPx: { value: 800 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    // aD : naissance, duree, taille (m), pesanteur
    vertexShader: `attribute vec3 aV, aC; attribute vec4 aD; uniform float uS, uPx; varying vec3 vC;
void main() {
  float t = uS - aD.x, l = t / aD.y;
  vec3 p = position + aV * t; p.z -= 0.5 * aD.w * t * t; p.z = max(p.z, 0.05);
  vec4 q = modelViewMatrix * vec4(p, 1.0);
  float vie = step(0.0, t) * step(l, 1.0) * smoothstep(0.0, 0.06, l) * (1.0 - l) * (0.7 + 0.3 * sin(t * 31.0 + position.x * 57.0));
  gl_Position = projectionMatrix * q;
  float px = aD.z * uPx / max(0.4, -q.z);
  gl_PointSize = clamp(px, 1.5, 46.0);
  vC = aC * vie * min(1.0, px / 1.5) * smoothstep(0.4, 1.6, -q.z);
  if (vie <= 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`,
    fragmentShader: `varying vec3 vC;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
  float f = pow(1.0 - r, 2.2) + smoothstep(0.35, 0.0, r);
  gl_FragColor = vec4(vC * f + vec3(0.8) * dot(vC, vec3(0.33)) * smoothstep(0.22, 0.0, r), 1.0);
  #include <colorspace_fragment>
}` });
  const m = new THREE.Points(geo, mat); m.frustumCulled = false; m.renderOrder = 7; groupe.add(m);
  let n = 0;
  return {
    m, u, N,
    recommencer() { n = 0; },
    une(x: number, y: number, z: number, vx: number, vy: number, vz: number, col: readonly number[], force: number, nait: number, vie: number, taille: number, g: number) {
      if (n >= N) return;
      o.set([x, y, z], n * 3); v.set([vx, vy, vz], n * 3); c.set([col[0] * force, col[1] * force, col[2] * force], n * 3); d.set([nait, vie, taille, g], n * 4); n++;
    },
    finir() { for (const [, , nom] of att) geo.attributes[nom].needsUpdate = true; geo.setDrawRange(0, n); },
  };
}

/* -------------------------------------------------------- la mise en scene */

const passes = new Set<string>();
let fluides = 0, imagePrec = 0;
/** Une fois par spectacle, au passage de l'instant t (rien si l'on entre longtemps apres). */
function auPassage(nom: string, s: number, t: number, quoi: () => void) {
  if (s < t || passes.has(nom)) return;
  passes.add(nom);
  if (s < t + 0.25) quoi();
}
const _c = new THREE.Vector3(), _e = new THREE.Vector3();
const BLANC = [1, 1, 1] as const;
const lumineuse = (c: readonly number[]): [number, number, number] => {   // (en lineaire, et jamais terne)
  const l = c.map(v => v ** 2.2), m = Math.max(...l, 0.01);
  return [l[0] / m, l[1] / m, l[2] / m].map(v => 0.04 + 0.96 * v) as [number, number, number];
};

export function monterLeSpectacle(groupe: THREE.Group, eteindre: (lumiere: number, neons: number) => void, eclairer: (k: number) => void) {
  const F = faisceaux(groupe), P = flaques(groupe), E = etincelles(groupe);
  const cacher = () => { F.m.visible = P.m.visible = E.m.visible = false; };
  cacher();

  const semer = (App: any, G: any) => {
    // (un hasard a lui : celui du jeu est partage entre les telephones)
    let g = 7; const h = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    const boule = (n: number): [number, number, number] => { const a = h() * 6.283, z = h() * 2 - 1, q = Math.sqrt(1 - z * z); return [Math.cos(a) * q * n, Math.sin(a) * q * n, z * n]; };
    const C = couleurs.map(lumineuse), part = E.N / 7400;
    E.recommencer();
    // LA QUEUE DE LA COMETE : des braises semees tout le long de sa course
    for (let i = 0; i < 1500 * part; i++) {
      const s = TS.comete + (TS.impact - TS.comete) * h(), p = comete(s, _c), b = boule(0.5 + 1.6 * h());
      E.une(p.x, p.y, p.z, b[0], b[1], Math.abs(b[2]) * 1.4, h() < 0.6 ? [0.65, 0.85, 1] : C[(h() * 3) | 0], 1.1, s, 0.5 + 1.1 * h(), 0.05 + 0.07 * h(), 4);
    }
    // ELLE ENTRE DANS L'ECRAN : une gerbe qui retombe dans le silence
    for (let i = 0; i < 420 * part; i++) { const b = boule(3 + 8 * h()); E.une(X_ECRAN - 0.2, ECRAN_SALLE.y, Z_ECRAN, -Math.abs(b[0]), b[1], b[2], [0.8, 0.9, 1], 1.5, TS.impact, 0.5 + 1.0 * h(), 0.06 + 0.06 * h(), 7); }
    // LE GEANT CREVE L'ECRAN : des eclats de l'ecran entier
    for (let i = 0; i < 900 * part; i++) {
      const y = ECRAN_SALLE.y + (h() - 0.5) * ECRAN_SALLE.l, z = ECRAN_SALLE.z + h() * ECRAN_SALLE.h;
      E.une(X_ECRAN - 0.2, y, z, -(5 + 20 * h() * h()), (y - ECRAN_SALLE.y) * (0.6 + h()), (z - Z_ECRAN) * 1.4 + 3 * h(), C[(h() * 3) | 0], 1.6, TS.geant + 0.04 * h(), 0.9 + 1.5 * h(), 0.07 + 0.10 * h(), 6);
    }
    // SES PAS : la piste crache des etincelles a chaque appui
    for (let k = 0; k <= TS.nPas; k++) {
      const t = TS.sol + k * TS.pas, x = geantA(t).x, y = ECRAN_SALLE.y + (k % 2 ? 0.7 : -0.7);
      for (let i = 0; i < 90 * part; i++) { const a = h() * 6.283, f = 3 + 8 * h(); E.une(x, y, 0.1, Math.cos(a) * f - 4, Math.sin(a) * f, 2 + 7 * h(), h() < 0.4 ? BLANC : C[(h() * 3) | 0], 1.3, t, 0.4 + 0.7 * h(), 0.05 + 0.07 * h(), 14); }
    }
    // IL ECLATE : son corps entier en eclats. Une moitie file dans toute la salle et retombe comme une neige ; l'autre va
    // SE POSER SUR LES ATHLETES — chaque couloir recoit la sienne, a l'instant ou le sien sort de la lumiere.
    const q = geantA(TS.eclat), formes: { a: number[]; b: number[]; n: number }[] = [];
    let total = 0;
    if (geant || G.player) {
      const r = Object.assign(Object.create(Object.getPrototypeOf(G.player || G.runners[0])), G.player || G.runners[0], { d: 45, v: q.v, stride: q.stride, enBloc: 0, drivePitch: 0, posture: null, debout: 0, attitudeW: 0, rituel: 0, marche: 0, prets: 0, celebrate: 0, fete: 0, effort: 1.1, squelette: undefined });
      try { for (const [, e0, e1] of App.personCapsules(r, Math.PI, 0, false, false, 1)) { const n = Math.hypot(e1[0] - e0[0], e1[1] - e0[1], e1[2] - e0[2]) * 0.6 + e0[3] + e1[3]; total += n; formes.push({ a: e0, b: e1, n }); } } catch { /* sans sa forme : une boule */ }
    }
    const reste = Math.max(400, E.N - Math.round(5150 * part)) ;
    for (let i = 0; i < reste; i++) {
      let x = q.x, y = q.y, z = q.z + TAILLE / 2;
      if (total > 0) {
        let v = h() * total, f = formes[0]; for (const w of formes) { if (v < w.n) { f = w; break; } v -= w.n; }
        const u = h(), b = boule(mele(f.a[3], f.b[3], u));
        x = q.x + (mele(f.a[0], f.b[0], u) + b[0]) * q.k; y = q.y + (mele(f.a[1], f.b[1], u) + b[1]) * q.k; z = q.z + (mele(f.a[2], f.b[2], u) + b[2]) * q.k;
      }
      const hh = borne((z - q.z) / TAILLE), col = h() < 0.2 ? BLANC : C[hh > 0.66 ? 0 : hh > 0.33 ? 1 : 2], nait = TS.eclat + 0.08 * h();
      if (i % 2 && places.length) {
        const p = places[(h() * places.length) | 0], arr = p.nait - 0.1 + 0.35 * h(), d = Math.max(0.5, arr - nait), G0 = Math.min(5, 22 / (d * d));   // (plus le vol est long, plus elles flottent)
        const tx = p.x + (h() - 0.5) * 0.7, ty = p.y + (h() - 0.5) * 0.7, tz = p.z + 0.1 + 1.5 * h();
        E.une(x, y, z, (tx - x) / d, (ty - y) / d, (tz - z) / d + 0.5 * G0 * d, p.moi ? [1, 0.72, 0.2] : col, 1.5, nait, d * 1.12, 0.08 + 0.10 * h(), G0);
      } else {
        const b = boule(3 + 11 * Math.sqrt(h()));
        E.une(x, y, z, b[0] + (x - q.x) * 1.5, b[1] + (y - q.y) * 1.5, Math.abs(b[2]) * 0.7 + 1.5, col, 1.5, nait, 1.4 + 2.2 * h(), 0.08 + 0.16 * h() * h(), 4.5);
      }
    }
    // LES FONTAINES : deux rangs d'etincelles froides de part et d'autre des blocs, jusqu'au dernier coup
    for (let i = 0; i < 1700 * part; i++) {
      const cote = i % 2 ? 1 : -1, rang = ((i >> 1) % 3) * 3.2 + 1.5, l = Math.min(envergure + 2.2, 8.5);
      const x = milieuBlocs.x + axe.x * rang - axe.y * l * cote, y = milieuBlocs.y + axe.y * rang + axe.x * l * cote;
      E.une(x, y, 0.1, (h() - 0.5) * 1.4, (h() - 0.5) * 1.4, 7.5 + 2.5 * h(), h() < 0.5 ? [1, 0.82, 0.5] : BLANC, 1.1, TS.athletes + (TS.fin - TS.athletes - 0.15) * h(), 0.9 + 0.5 * h(), 0.04 + 0.05 * h(), 13);
    }
    E.finir();
  };

  const animer = (s: number) => {
    const C = couleurs.map(lumineuse), sp = leSpectacle();
    F.m.visible = P.m.visible = E.m.visible = true;
    F.vider(); P.vider();
    F.u.uT.value = performance.now() / 1000;
    E.u.uS.value = s;
    if (renderer) E.u.uPx.value = renderer.domElement.height * camera.projectionMatrix.elements[5] / 2;

    // DERRIERE LE RIDEAU : tout est a l'ecran une fois (les matieres se compilent), et l'on attend que l'image soit fluide
    const maintenant = performance.now(), dt = maintenant - imagePrec; imagePrec = maintenant;
    if (sp && !sp.pret) {
      F.poser(0, 0, -RS, 6, 0.1, 0, -RS, 0, 0.1, BLANC, 0.01); P.poser(0, 0, -RS, 0.1, 1, BLANC, 0.01);
      fluides = geantPose && places.length && dt < 90 ? fluides + 1 : 0;
      if ((fluides > 14 && Date.now() - sp.ouvertA > 1200) || Date.now() - sp.ouvertA > 7000) laSceneEstPrete();
    }

    /* ------------------------------------------------ la lumiere de la salle */
    let lumiere = 1, neons = 0, eclat = 0;
    for (let i = 0; i < 3; i++) { const t = TS.rangees[i]; if (s >= t) lumiere = 1 - (i + 1) / 3 + (1 / 3) * Math.exp(-(s - t) / 0.09); }
    if (s >= TS.rangees[2] + 0.5) lumiere = 0;
    // le coeur, dans le noir : la salle respire a peine
    for (const t of [...TS.coeur, ...TS.silence]) eclat += 0.05 * coup(s, t, 0.16) + 0.03 * coup(s, t + 0.2, 0.12);
    if (s >= TS.comete) neons = 1;
    if (s >= TS.impact) { neons = 0.08 + 1.5 * coup(s, TS.impact, 0.22); eclat += 0.5 * coup(s, TS.impact, 0.12); }
    if (s >= TS.geant) {
      neons = 1 + 0.9 * coup(s, TS.geant, 0.4); eclat += 0.55 * coup(s, TS.geant, 0.35);
      if (s < TS.saut) { neons += 0.35 * coup(s, dernierPas(s), 0.14); eclat += 0.10 * coup(s, dernierPas(s), 0.12); }
      if (s >= TS.saut) neons = mele(0.45, 1, doux(TS.eclat, TS.eclat + 0.2, s));
      if (s >= TS.eclat) { neons += 1.1 * coup(s, TS.eclat, 0.35); eclat += 0.6 * coup(s, TS.eclat, 0.4) + 0.16 * doux(TS.eclat, TS.athletes, s) * (1 - doux(TS.fin - 0.05, TS.fin + 0.05, s)); }
      if (s >= TS.fin) { neons = 1 + 1.2 * coup(s, TS.fin, 0.3); eclat += 0.3 * coup(s, TS.fin, 0.18); }
    }
    if (DOUX) eclat *= 0.3;
    eteindre(Math.max(lumiere, Math.min(0.16, eclat * 0.5)), neons); eclairer(Math.max(lumiere, Math.min(0.7, eclat)));
    // le public : dans le noir, des silhouettes et leurs telephones ; puis la lumiere du geant
    uFoule.uLum.value = s < TS.rangees[0] ? uFoule.uLum.value : s < TS.geant ? Math.max(lumiere, 0.035) : 0.12 + 0.5 * Math.min(1, eclat);
    // LA PISTE AUX COULEURS DU PAYS : des vagues partent de ses pieds a chaque pas, puis de l'eclat
    const qv = geantA(Math.min(Math.max(s, TS.geant), TS.eclat));
    uVague.value = s < TS.geant ? 0 : s < TS.sol ? 0.75 * doux(TS.geant, TS.geant + 0.2, s) : 0.75 * (1 - doux(TS.athletes, TS.fin, s));
    uVagueFoyer.value.set(qv.x, -qv.y); uVaguePhase.value = (s - TS.geant) * 1.6;
    for (let i = 0; i < 3; i++) { const c = C[i], m = 1.35; uVagueCouleurs.value[i].set(c[0] * m, c[1] * m, c[2] * m); }
    // la foule se leve avec le geant et reste debout
    if (s >= TS.geant && s < TS.fin + 1) uFoule.uLiesse.value = 1;

    /* --------------------------------------------------------- le front des neons */
    uFrontA.value = s < TS.comete ? -0.01 : s < TS.droite ? 0.5 - Math.atan2(comete(s, _c).y + RS, _c.x + S / 2) / 6.2831853 : 2;
    if (s >= TS.comete && s < TS.comete + 0.12) uFrontA.value = Math.min(uFrontA.value, 0.1);
    uFrontX.value = s < TS.droite ? -1e4 : s < TS.impact ? comete(s, _c).x : 1e4;

    /* ------------------------------------------------------------ les sons, les coups */
    TS.rangees.forEach((t, i) => auPassage('r' + i, s, t, () => { sonDeSalle.clonk(1); if (i === 2) sonDeSalle.rumeur(); buzz(i === 2 ? 60 : 30); }));
    TS.coeur.forEach((t, i) => auPassage('c' + i, s, t, () => buzz(14)));
    auPassage('impact', s, TS.impact, () => buzz(80));
    auPassage('geant', s, TS.geant, () => buzz(110));
    for (let k = 0; k <= TS.nPas; k++) auPassage('p' + k, s, TS.sol + k * TS.pas, () => { if (k === 0 || k === TS.nPas) buzz(45); else buzz(22); });
    auPassage('eclat', s, TS.eclat, () => buzz(120));   // (sans l'ovation de bruit blanc : salle-noire.ts)
    for (const p of places) if (p.moi) auPassage('moi', s, p.nait, () => buzz(40));
    auPassage('fin', s, TS.fin, () => buzz(80));

    let nf = 0, np = 0;
    /* -------------------------------------------------------------------- la comete */
    if (s >= TS.comete - 0.4 && s < TS.impact) {
      const nait = doux(TS.comete - 0.4, TS.comete, s), p = comete(Math.max(s, TS.comete), _c), bl = [0.62, 0.84, 1] as const;
      let x = p.x, y = p.y, z = p.z;
      P.poser(np++, x, y, z - 0.45, 1 + 3.2 * nait, bl, 0.55 * nait);
      P.poser(np++, x, y, z, 1.7 * nait, bl, 1.1 * nait, -1.6);
      for (let i = 0; i < N_QUEUE; i++) {
        const t = s - (i + 1) * 0.04 * (1 + i * 0.06); if (t < TS.comete) break;
        const q = comete(t, _e), u = i / N_QUEUE;
        F.poser(nf++, x, y, z, 0.5 * (1 - u) + 0.04, q.x, q.y, q.z, 0.5 * (1 - (i + 1) / N_QUEUE) + 0.04, u < 0.2 ? bl : C[Math.min(2, Math.floor((u - 0.2) * 3.8))], 1.7 * (1 - u) ** 1.1, 1);
        x = q.x; y = q.y; z = q.z;
      }
    }
    // l'onde ou elle quitte l'anneau, et celle de l'ecran
    if (s >= TS.droite && s < TS.droite + 0.7) { const u = (s - TS.droite) / 0.7; P.poser(np++, X_APEX + 2, -RS, 0.3, 1 + 12 * u, [0.7, 0.88, 1], 1.4 * (1 - u) ** 2, 0.16); }

    /* --------------------------------------------------------------- les projecteurs */
    if (s >= TS.geant && s < TS.fin) {
      const mes = (s - TS.geant) / 1.6, i0 = Math.floor(mes), v = doux(0, 0.55, mes - i0);
      const q = geantA(Math.min(s, TS.eclat)), ouvre = doux(TS.geant, TS.geant + 0.15, s) * (1 - 0.75 * doux(TS.saut, TS.saut + 0.2, s) * (1 - doux(TS.eclat - 0.05, TS.eclat, s)));
      const suit = 1 - doux(TS.saut, TS.saut + 0.3, s), vers = doux(TS.moi - 1.6, TS.moi + 0.6, s);
      for (let i = 0; i < N_LYRES; i++) {
        const c = i % 2 ? 1 : -1, j = i >> 1, x0 = mele(-60, 14, j / 7), y0 = -RS + c * 12.5, z0 = 9.9;
        // les figures : un balayage par mesure, en miroir ; puis toutes sur le geant ; puis toutes sur les blocs
        const fig = (n: number) => { const a = n * 2.399 + j * 0.9; return [x0 + 13 * Math.sin(a) * (n % 2 ? 1 : -1), -RS + c * (2 + 9 * Math.abs(Math.cos(a * 1.3)))]; };
        const f0 = fig(i0), f1 = fig(i0 + 1);
        let x = mele(f0[0], f1[0], v), y = mele(f0[1], f1[1], v), z = 0;
        const t = suit * (j % 2 ? 1 : 0.85);
        if (suit > 0) { x = mele(x, q.x + (j - 3.5) * 0.25, t); y = mele(y, q.y + c * 0.5, t); z = mele(0, q.z + 3.6, t); }
        if (vers > 0) { x = mele(x, milieuBlocs.x + axe.x * 1.5 + (j - 3.5) * 0.5 * -axe.y, vers); y = mele(y, milieuBlocs.y + axe.y * 1.5 + (j - 3.5) * 0.5 * axe.x, vers); }
        // (le faisceau traverse jusqu'au sol)
        const k = z > 0.2 ? z0 / Math.max(0.5, z0 - z) : 1, xs = x0 + (x - x0) * Math.min(k, 1.6), ys = y0 + (y - y0) * Math.min(k, 1.6), zs = Math.max(0, z0 + (z - z0) * Math.min(k, 1.6));
        const force = (0.34 + 0.4 * coup(s, TS.geant, 0.5) + 0.22 * coup(s, dernierPas(s), 0.15) + 0.4 * coup(s, TS.eclat, 0.5)) * ouvre, col = C[(j + (i % 2 ? 1 : 0) + (s >= TS.eclat ? i0 : 0)) % 3];
        F.poser(nf++, x0, y0, z0, 0.07, xs, ys, zs, 0.85, col, force, 0.18);
        if (zs < 0.05 && np < N_FLAQUES - 14) P.poser(np++, xs, ys, zSol(xs, ys) + 0.05, 1.5, col, 0.5 * force);
      }
    }
    /* -------------------------------------------------------------- le geant, au sol */
    if (s >= TS.sol && s < TS.saut + 1.6) for (let k = Math.max(0, Math.floor((s - TS.sol) / TS.pas) - 3); k <= TS.nPas; k++) {
      const t = TS.sol + k * TS.pas, u = (s - t) / 1.5; if (u < 0 || u > 1 || np >= N_FLAQUES - 10) continue;
      const fort = k === 0 || k === TS.nPas ? 1.7 : 1;
      P.poser(np++, geantA(t).x, ECRAN_SALLE.y + (k % 2 ? 0.7 : -0.7), 0.05, (1 + 7.5 * (1 - (1 - u) ** 2.2)) * Math.sqrt(fort), C[k % 3], 1.5 * fort * (1 - u) ** 2, 0.14);
    }
    if (s >= TS.geant && s < TS.eclat) { const q = geantA(s); P.poser(np++, q.x, q.y, 0.06, 5.5, C[1], 0.45 * (1 - borne(q.z / 8)), 0); }
    if (s >= TS.eclat - 0.3 && s < TS.eclat + 1.2) P.poser(np++, X_ECLAT, ECRAN_SALLE.y, geantA(TS.eclat).z + TAILLE / 2, 2.5 + 5 * doux(TS.eclat - 0.2, TS.eclat + 0.12, s), [1, 0.96, 0.9], s < TS.eclat ? 0.5 * doux(TS.eclat - 0.2, TS.eclat, s) : 1.15 * coup(s, TS.eclat, 0.13), -1.2);
    if (s >= TS.geant && s < TS.geant + 1) P.poser(np++, X_ECRAN - 1, ECRAN_SALLE.y, Z_ECRAN, 8, C[1], 0.7 * coup(s, TS.geant, 0.14), -0.8);
    if (s >= TS.eclat && s < TS.eclat + 1.4) for (let i = 0; i < 3; i++) { const u = (s - TS.eclat - i * 0.12) / 1.2; if (u > 0 && u < 1) P.poser(np++, X_ECLAT, ECRAN_SALLE.y, 0.07, 2 + 22 * (1 - (1 - u) ** 2), C[i], 1.5 * (1 - u) ** 2, 0.07); }
    /* ------------------------------------------------------------------ les athletes */
    for (const p of places) {
      const u = s - p.nait; if (u < -0.35 || s >= TS.fin + 0.5) continue;
      const col = lumineuse(p.col[0]), f = (doux(-0.35, 0, u) * 0.55 + 1.5 * coup(s, p.nait, 0.3)) * (1 - doux(TS.fin, TS.fin + 0.25, s));
      if (nf < N_FAISCEAUX) F.poser(nf++, p.x, p.y, 10, 0.3, p.x, p.y, p.z, p.moi ? 0.75 : 0.6, col, f * (p.moi ? 1.25 : 0.85), 0.12);
      if (np < N_FLAQUES && u > -0.1 && u < 1) P.poser(np++, p.x, p.y, p.z + 1, p.moi ? 3.2 : 2.2, col, 1.3 * coup(s, p.nait, 0.22), -0.8);
      if (np < N_FLAQUES) P.poser(np++, p.x, p.y, p.z + 0.05, p.moi ? 1.7 : 1.3, col, 1.1 * f);
      if (u > 0 && u < 0.6 && np < N_FLAQUES) P.poser(np++, p.x, p.y, p.z + 0.06, 0.4 + 3.4 * u, BLANC, 1.2 * (1 - u / 0.6) ** 2, 0.2);
    }
    F.finir(); P.finir();
  };

  monture = { animer, semer, oublier: () => { /* rien a garder d'un spectacle a l'autre */ }, cacher };
  let enScene = false;
  return () => {
    if (seconde === null) {
      if (enScene) { enScene = false; cacher(); uFrontA.value = 2; uFrontX.value = 1e4; uVague.value = 0; eteindre(0, 1); eclairer(0); }
      return;
    }
    enScene = true;
    animer(seconde);
  };
}

/* ------------------------------------------------------------- l'ecran geant */

/** L'ecran pendant le spectacle ; faux : il montre autre chose (le film, l'athlete presente). */
export function ecranDuSpectacle(c: CanvasRenderingContext2D, w: number, h: number): boolean {
  if (seconde === null || presente >= 0) return false;
  const s = seconde, sp = leSpectacle(), css = (k: number, a = 1) => { const q = couleurs[k]; return `rgba(${q.map(v => Math.round(v * 255)).join(',')},${a})`; };
  c.globalCompositeOperation = 'source-over'; c.shadowBlur = 0; c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const police = (px: number) => { c.font = `900 ${px}px Outfit, system-ui, sans-serif`; };
  if (s < TS.rangees[0]) {
    // le drapeau en lumiere, qui respire
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0.1, css(0)); g.addColorStop(0.5, css(1)); g.addColorStop(0.9, css(2));
    c.globalAlpha = 0.9; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,8,0.72)'; c.fillRect(0, h * 0.2, w, h * 0.6);
    const ep = String((globalThis as any).SprinterApp?.G?.raceKey || '').replace(/h$/, ' H').replace(/^(\d+)$/, '$1 M');
    c.fillStyle = '#fff'; police(210); c.fillText(ep, w / 2, h / 2 + 12, w * 0.8);
  } else if (s < TS.rangees[2] + 0.8) {
    // TROIS, DEUX, UN : le seul texte que tout le monde lit
    const i = s >= TS.rangees[2] ? 2 : s >= TS.rangees[1] ? 1 : 0, u = s - TS.rangees[i];
    c.globalAlpha = borne(1.15 - u / (i < 2 ? 2.2 : 0.8)); c.fillStyle = '#fff'; c.shadowColor = css(i); c.shadowBlur = 60;
    police(Math.round(430 + 120 * Math.exp(-u / 0.08))); c.fillText(String(3 - i), w / 2, h / 2 + 24); c.globalAlpha = 1;
  } else if (s < TS.comete) {
    // LE COEUR : une ligne, et un battement
    c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.shadowColor = css(2); c.shadowBlur = 40;
    const t0 = TS.rangees[2] + 0.8, dt = TS.comete - t0, tete = ((s - t0) / dt) * w;
    c.beginPath();
    for (let x = 0; x <= Math.min(w, tete); x += 6) {
      const t = t0 + (x / w) * dt; let y = 0;
      for (const b of TS.coeur) { const d = (t - b) / 0.06; y += -Math.exp(-((d - 0) ** 2)) * 190 + Math.exp(-((d - 1.8) ** 2)) * 110 - Math.exp(-(((t - b - 0.3) / 0.06) ** 2)) * 38; }
      if (x) c.lineTo(x, h / 2 + y); else c.moveTo(x, h / 2 + y);
    }
    c.stroke();
  } else if (s < TS.impact) {
    // la piste vue d'en haut, que la lumiere parcourt
    const R = 120, L = 180, tour = () => { c.beginPath(); c.arc(w / 2 - L, h / 2, R, Math.PI, Math.PI * 1.5); c.lineTo(w / 2 + L, h / 2 - R); c.arc(w / 2 + L, h / 2, R, -Math.PI / 2, Math.PI / 2); c.lineTo(w / 2 - L, h / 2 + R); c.arc(w / 2 - L, h / 2, R, Math.PI / 2, Math.PI); };
    const total = 2 * Math.PI * R + 4 * L; c.lineCap = 'round';
    c.lineWidth = 10; c.strokeStyle = 'rgba(255,255,255,0.10)'; tour(); c.stroke();
    c.lineWidth = 22; c.strokeStyle = '#fff'; c.shadowColor = css(0); c.shadowBlur = 50; c.setLineDash([total * tourA(s), total]); tour(); c.stroke(); c.setLineDash([]);
    // combien ils etaient, au milieu de l'anneau (avant la ligne droite, le nombre est en grand sur l'image : pas deux fois)
    const n = lesClasses();
    if (n && s >= TS.droite) { c.shadowBlur = 24; c.fillStyle = '#fff'; police(190); c.fillText(String(compteA(s, n)), w / 2, h / 2 + 12); }
    if (s > TS.droite) { const k = (s - TS.droite) / (TS.impact - TS.droite); c.fillStyle = `rgba(255,255,255,${k ** 4})`; c.beginPath(); c.arc(w / 2, h / 2, 30 + 700 * k ** 5, 0, 7); c.fill(); }
  } else if (s < TS.geant) {
    // LE SILENCE : le blanc s'eteint, une fente de lumiere bat, s'ouvre
    const b = coup(s, TS.impact, 0.16); c.fillStyle = `rgba(255,255,255,${b})`; c.fillRect(0, 0, w, h);
    const [b0, b1] = TS.silence, reste32 = sur60() && s >= TS.qualifies && s < TS.geant - 0.35;
    if (reste32) {
      // TRENTE-DEUX, qui bat avec le coeur (l'annonceur le dit entre les battements)
      const k = s < b0 ? coup(s, TS.qualifies, 0.1) : s < b1 ? coup(s, b0, 0.22) : coup(s, b1, 0.26), va = 1 - doux(TS.geant - 0.6, TS.geant - 0.35, s);
      c.globalAlpha = va * mele(0.78, 1, k); c.fillStyle = '#fff'; c.shadowColor = css(2); c.shadowBlur = 30 + 70 * k;
      police(Math.round(330 + 50 * k)); c.fillText(String(QUALIFIES), w / 2, h * 0.45);
      c.shadowBlur = 0; police(74); c.globalAlpha = va * 0.92 * doux(b0 - 0.1, b0 + 0.2, s); c.fillText(String((globalThis as any).SprinterApp?.N?.t('champ_spect_qualifies') || '').toUpperCase(), w / 2, h * 0.85);
      c.globalAlpha = 1; c.shadowBlur = 0;
    }
    const l = reste32 || (sur60() && s < TS.qualifies) ? 0 : s < b0 ? 0 : s < b1 ? 7 + 26 * coup(s, b0, 0.25) : 16 + 70 * coup(s, b1, 0.28) + 120 * doux(TS.geant - 0.5, TS.geant, s);
    if (l) { const g = c.createLinearGradient(w / 2 - l * 3, 0, w / 2 + l * 3, 0); g.addColorStop(0, css(0, 0)); g.addColorStop(0.3, css(0, 0.8)); g.addColorStop(0.5, '#fff'); g.addColorStop(0.7, css(2, 0.8)); g.addColorStop(1, css(2, 0)); c.fillStyle = g; c.fillRect(w / 2 - l * 3, 0, l * 6, h); }
  } else if (s < TS.sol) {
    // LE PORTAIL : des rayons qui en sortent
    const u = s - TS.geant;
    c.save(); c.translate(w / 2, h / 2);
    for (let i = 0; i < 30; i++) { c.rotate(Math.PI / 15); c.fillStyle = css(i % 3, 0.55 * mele(1, 0.42, doux(0.3, 1.1, u)) + 0.4 * coup(s, TS.geant, 0.4)); c.beginPath(); const a = 0.06 + 0.03 * Math.sin(i * 7 + u * 5); c.moveTo(0, 0); c.lineTo(700, -700 * a); c.lineTo(700, 700 * a); c.fill(); }
    const bl = mele(1, 0.22, doux(0.2, 1, u));   // (le blanc se retire : on voit qui est la)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 260); g.addColorStop(0, `rgba(255,255,255,${bl})`); g.addColorStop(0.5, `rgba(255,255,255,${0.75 * bl})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-w, -h, 2 * w, 2 * h);
    c.restore();
    c.fillStyle = `rgba(255,255,255,${coup(s, TS.geant, 0.25)})`; c.fillRect(0, 0, w, h);
  } else {
    // SON NOM, PUIS LA SERIE : le drapeau en toile de fond
    const nom = s < TS.eclat && sp?.nom ? sp.nom : sp?.serie || sp?.nom || '', u = s < TS.eclat ? (s - TS.sol) / TS.pas : (s - TS.eclat) / 1.6, f = Math.exp(-(u % 1) * 3.2);
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, css(0)); g.addColorStop(0.38, css(0)); g.addColorStop(0.42, css(1)); g.addColorStop(0.58, css(1)); g.addColorStop(0.62, css(2)); g.addColorStop(1, css(2));
    c.globalAlpha = 0.45 + 0.4 * f; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1;
    c.fillStyle = 'rgba(0,0,10,0.66)'; c.fillRect(0, h * 0.22, w, h * 0.56);
    c.fillStyle = '#fff'; c.shadowColor = '#fff'; c.shadowBlur = 20 + 26 * f; police(190); c.fillText(nom.toUpperCase(), w / 2, h / 2 + 10, w * 0.93);
  }
  return true;
}

/* -------------------------------------------------------------- les telephones */

/** La vague des lampes du public : de 0 a 1 pour un spectateur a l'abscisse x ; null : le spectacle n'en decide pas. */
export function vagueDesLampes(x: number): number | null {
  if (seconde === null || seconde >= DUREE_SPECTACLE) return null;
  const s = seconde, u = borne((x + 60) / 90);
  if (s < TS.rangees[2] + 0.4) return 0;
  const v = doux(0, 0.35, (s - TS.rangees[2] - 0.7) / 3.2 - u);
  return v * (s >= TS.impact && s < TS.geant ? 0.35 : 1) * (1 + 0.9 * (s >= TS.geant ? coup(s, dernierPas(s), 0.15) : 0));
}

/* ------------------------------------------------------------------- la camera */

/** La camera est au spectacle : le joueur se voit de l'exterieur, son corps se dessine (course-3d.ts). */
export let cameraTenue = false;
const _p = new THREE.Vector3(), _v = new THREE.Vector3();
/** La comete nous rattrape a partir d'ici ; le geant se montre de profil jusque-la. */
const DEVANT = TS.comete + 4.6, PROFIL = TS.sol + 3 * TS.pas;
/** Le champ vertical : `v` degres, et au moins `h` degres en largeur (un telephone tenu droit). */
const champ = (v: number, h: number) => Math.min(92, Math.max(v, 2 * Math.atan(Math.tan(h * Math.PI / 360) / camera.aspect) * 180 / Math.PI));
/**
 * Pose la camera du spectacle (repere de la scene : y retourne) et rend son champ ; 0 : elle n'a rien a dire. Apres le
 * dernier coup, elle tient son plan jusqu'au premier nom, ou jusqu'a ce que le depart se prepare.
 */
export function cameraDuSpectacle(G: any, pos: THREE.Vector3, vise: THREE.Vector3): number {
  cameraTenue = seconde !== null && presente < 0 && !(seconde >= DUREE_SPECTACLE && G.countT > -90);   // (-99 : le depart n'est pas encore pose)
  if (!cameraTenue || seconde === null) return 0;
  const s = Math.max(0, seconde), portrait = camera.aspect < 0.9, yE = ECRAN_SALLE.y;
  let f = 50, tremble = 0;
  if (s < TS.rangees[2] + 0.5) {
    // A — on avance vers l'ecran, sous la charpente : les rangees tombent une a une, l'ecran compte
    const u = s / (TS.rangees[2] + 0.5), e = u * u * (3 - 2 * u);
    _p.set(mele(-33, -2, e), yE + mele(5.5, 1.2, e), mele(3.4, 2, e)); _v.set(ECRAN_SALLE.x, yE, mele(6.2, 7.2, e)); f = champ(54, portrait ? 34 : 44);
    tremble = 0.05 * (coup(s, TS.rangees[0], 0.15) + coup(s, TS.rangees[1], 0.15) + 1.6 * coup(s, TS.rangees[2], 0.2));
  } else if (s < TS.comete) {
    // B — le noir, face a la tribune : les telephones s'allument, un a un
    const u = (s - TS.rangees[2] - 0.5) / (TS.comete - TS.rangees[2] - 0.5);
    _p.set(mele(-38, -33, u), mele(0.5, 1.6, u), mele(3.2, 3.7, u)); _v.set(mele(-20, -15, u), 9.5, mele(4.4, 4.2, u)); f = champ(40, portrait ? 34 : 56);
  } else if (s < DEVANT) {
    // C — derriere la comete : le virage releve, la ligne droite, l'autre virage
    const u = tourA(s), [x, y] = surLeTour(Math.max(0, u - 0.07), W / 2 - 1.6), [vx, vy] = surLeTour(u + 0.02);
    const q = doux(TS.comete, TS.comete + 1.3, s);
    _p.set(mele(X_APEX + 9, x, q), mele(-RS - 6, y, q), zSol(x, y) + mele(3, 2.5, q)); _v.set(vx, vy, zSol(vx, vy) + 0.7); f = champ(60, portrait ? 46 : 66); tremble = 0.025;
  } else if (s < TS.droite) {
    // D — devant elle, au ras du sol : elle nous rattrape, les neons s'allument dans son dos ; elle entre dans l'objectif
    const u = tourA(s), k = (s - DEVANT) / (TS.droite - DEVANT), c = comete(Math.min(s, TS.droite - 0.001), _c), [x, y] = surLeTour(Math.min(1, u + mele(0.075, 0.03, k)), W / 2 + mele(1.6, 0.5, k));
    _p.set(x, y, zSol(x, y) + mele(1.5, 1.1, k)); _v.set(c.x, c.y, c.z + 0.5); f = champ(54, portrait ? 40 : 62); tremble = 0.03 + 0.05 * k;
  } else if (s < TS.impact) {
    // D2 — d'en haut, derriere les blocs : elle passe sous nous et file vers l'ecran, les couloirs s'allument derriere elle
    const d = doux(TS.droite - 0.05, TS.impact, s);
    _p.set(-60 + 15 * d, yE + 0.4, 8.4 - 4 * d); _v.set(-38 + 60 * d, yE, 0.4 + 5.6 * d); f = mele(champ(60, portrait ? 46 : 70), champ(38, portrait ? 24 : 32), d);
    tremble = 0.06 * coup(s, TS.droite, 0.2);
  } else if (s < TS.geant) {
    // E — le silence, devant l'ecran
    const u = doux(TS.impact, TS.geant, s);
    _p.set(mele(10, 14, u), yE, mele(2.4, 2, u)); _v.set(ECRAN_SALLE.x, yE, mele(7.4, 8, u)); f = champ(40, 34); tremble = 0.16 * coup(s, TS.impact, 0.18);
  } else if (s < TS.bond) {
    // F — il se forme dans l'ecran, et l'on s'approche malgre soi
    const u = doux(TS.geant, TS.bond, s);
    _p.set(mele(14, 17, u), yE, mele(2, 2.4, u)); _v.set(ECRAN_SALLE.x, yE, mele(8, 7.9, u)); f = champ(40, 34); tremble = 0.22 * coup(s, TS.geant, 0.3);
  } else if (s < TS.sol) {
    // F2 — il creve l'ecran, au-dessus de nous (le meme plan, qui recule devant lui)
    const q = geantA(s), u = (s - TS.bond) / (TS.sol - TS.bond), e = doux(0, 0.35, u);
    _p.set(mele(17, 4.5, doux(0, 1, u)), yE - 3.6 * doux(0, 0.8, u), mele(2.4, 1.1, u)); _v.set(mele(ECRAN_SALLE.x, q.x, e), q.y, mele(7.9, q.z + mele(2.4, 3.5, u), e)); f = champ(mele(40, 54, e), portrait ? 34 : mele(34, 50, e));
  } else if (s < PROFIL) {
    // G — de profil, au ras du plateau, a pleine vitesse
    const q = geantA(s), u = (s - TS.sol) / (PROFIL - TS.sol);
    _p.set(q.x - mele(4, 1, u), yE + (portrait ? 12 : 10.5), 1.3); _v.set(q.x - 0.6, yE, 3.7); f = champ(portrait ? 46 : 40, portrait ? 27 : 40); tremble = 0.11 * coup(s, dernierPas(s), 0.12) * (s < TS.sol + TS.pas ? 2.4 : 1);
  } else if (s < TS.saut) {
    // H — de face, depuis les blocs : il vient sur nous
    const q = geantA(s), u = (s - PROFIL) / (TS.saut - PROFIL);
    _p.set(-57, yE + 1.1, mele(1.5, 0.9, u)); _v.set(q.x, yE, mele(3.6, 3.7, u)); f = champ(mele(17, portrait ? 42 : 35, u * u), mele(portrait ? 9 : 14, portrait ? 25 : 36, u * u)); tremble = mele(0.02, 0.13, u) * coup(s, dernierPas(s), 0.12);
  } else if (s < TS.eclat + 0.35) {
    // I — il saute par-dessus nous ; le temps ralentit ; il eclate
    const q = geantA(Math.min(s, TS.eclat)), u = borne((s - TS.saut) / (TS.eclat - TS.saut)), ec = doux(TS.eclat - 0.05, TS.eclat + 0.35, s);
    _p.set(mele(-57.5, -59.5, u), yE - mele(1.2, 4, u), 0.7); _v.set(q.x, q.y, q.z + mele(3.5, 3.6, u)); f = champ(portrait ? 58 : 43, portrait ? 33 : 48) + 8 * ec; tremble = 0.2 * coup(s, TS.eclat, 0.25) + 0.16 * coup(s, TS.saut, 0.15);
  } else {
    // J — les athletes sortent de la lumiere : la grue descend devant eux, puis avance sur le joueur quand il parait
    const u = doux(TS.eclat + 0.35, TS.moi - 0.2, s), moi = places.find(p => p.moi), z = moi ? doux(TS.moi - 0.4, TS.fin + 0.4, s) : 0, reste = Math.max(0, s - TS.fin);
    const d = Math.min(19, Math.max(8.5, envergure * 1.75)), cx = mele(milieuBlocs.x, moi?.x ?? 0, z * 0.75), cy = mele(milieuBlocs.y, moi?.y ?? 0, z * 0.75);
    const av = mele(mele(d * 1.3, d * 0.95, u), portrait ? 6.4 : 7.2, z) - 0.2 * Math.min(reste, 6), co = mele(3, 0.8, u);
    _p.set(cx + axe.x * av - axe.y * co, cy + axe.y * av + axe.x * co, mele(4.4, 1.5, u)); _p.z += zSol(_p.x, _p.y);
    // (en paysage, les athletes montent dans l'image : le nom de la serie est dessous)
    _v.set(cx, cy, portrait ? mele(mele(2.6, 1.7, u), 1.0, z) : mele(mele(2.2, 1.1, u), 0.45, z));
    f = champ(portrait ? 40 : 36, mele(Math.min(58, 2 * Math.atan((envergure + 0.7) / (d * 0.95)) * 180 / Math.PI), portrait ? 27 : 40, z));
    for (const p of places) tremble = Math.max(tremble, (p.moi ? 0.06 : 0.025) * coup(s, p.nait, 0.1));
    tremble = Math.max(tremble, 0.08 * coup(s, TS.fin, 0.2));
  }
  pos.set(_p.x, -_p.y, _p.z); vise.set(_v.x, -_v.y, _v.z);
  if (tremble > 0.002 && !DOUX) { pos.x += (Math.random() - 0.5) * tremble; pos.y += (Math.random() - 0.5) * tremble; pos.z += (Math.random() - 0.5) * tremble; }
  return f;
}
