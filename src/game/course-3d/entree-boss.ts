// L'ENTREE DU BOSS SOUS LE PROJECTEUR (24/12/2026). L'auteur, sur les boss de la Carriere Legende : « pour leur donner
// plus d'impact et d'importance pour qu'ils apportent plus de pression et qu'ils soient plus beaux a regarder », puis
// « commence par ameliorer l'entree des boss ». Avant, la camera les filmait de la pelouse, a travers la ligne de
// depart : au 100 m, les coureurs des couloirs interieurs passaient devant, et Zenith se perdait dans la foule.
//
//   LA CAMERA  devant lui, au ras de la piste, un peu en contre-plongee ; elle tourne lentement autour de lui et se
//              resserre. Personne entre elle et lui (les voisins restent de part et d'autre). Celui qui descend du ciel
//              est suivi. En coupe franche a l'aller comme au retour.
//   LE NOIR    le stade s'eteint a la fin du plan du monument ; un projecteur s'allume sur lui. UN SEUL voile plein
//              ecran multiplie l'image deja dessinee (stade, foule, panneaux, coureurs), puis le boss est dessine
//              par-dessus. Aucune lumiere de three n'est ajoutee ni changee : ajouter une lampe refait tous les
//              shaders (l'image se figerait sur un telephone), et rien n'est a remettre en place dans le stade.
//   SA COULEUR un contre-jour a sa couleur sur ses contours (corps.ts, lisere : `eclairerLaVedette`).
//
// Seulement les boss dont l'entree est dans game/legende/entrees.ts (`cle`) ; Aurel Manga et Meba gardent la leur.
// Avec « reduire les animations », le moteur ne pose pas de camera d'entree : rien de tout ceci ne joue.
// ELLE NE JOUE PLUS : ?projecteur=1 la montre, pour comparer (voir ACTIF).
import * as THREE from 'three';
import { Q } from './reglages';
import { scene, camera, hemi } from './scene';
import { ouCourt, capIci } from './repere';
import { corps, corpsEnRoute, corpsPret, aUnCorps, rapprocherLeCorps, eclairerLaVedette, uVedetteBase, uVedetteForce, uVedetteCoul } from './corps';
import { sourceDe } from './gestes';
import { rapprocherFichier } from '../chargeur-gltf';
import { renduDirect } from './rendu-final';
import { stade } from './stade';
import { COLOSSE } from '../legende-3d';
import { sonDeSalle } from './salle-noire';
import { EST_TEST } from '../canal';

// ETEINT (24/12, l'auteur, apres l'avoir vu en ligne : « trop protocolaire, trop lisse, trop gentil [...] ceux d'avant, il
// y avait plus d'ame ») : la camera d'avant est revenue, sans projecteur. Reste seulement l'attente des corps 3D, plus
// bas : jamais un boss en tubes.
const ACTIF = EST_TEST && Q.get('projecteur') === '1';

/** La couleur de chacun : son contre-jour, la lueur derriere lui, un peu de son faisceau. */
const COULEURS: Record<string, number> = {
  crabe: 0xff8a2a,        // Kouassi : l'orange de Cote d'Ivoire
  reverence: 0xff4a32,    // Sora Kanzaki : le vermillon des torii
  dancehall: 0xffd21e,    // Damion Clarke : l'or jamaicain
  zeybek: 0xff3344,       // Kerem Aydin : le rouge turc
  enxaneta: 0x34c4f0,     // Marc Puig : le bleu du trencadis
  atlas: 0x2fdc86,        // Yassine Benali : le vert des zelliges
  legwork: 0x4ae05a,      // Chidi Okafor : le vert du Nigeria
  dandy: 0x5a86ff,        // Theo Garnier : le bleu nuit de Paris
  liberte: 0xffc24a,      // Jayden Brooks : l'or de New York
  montre: 0xff5478,       // Oliver Hart : le bordeaux
  descente: 0xffe6a0,     // Hermes : l'or pale
  nuage: 0xff7a1e,        // Sun Wukong : le feu
  fil: 0xffb01e,          // Anansi : l'or du kente
  soleil: 0xffa216,       // Inti : le soleil
  astre: 0xb08cff,        // Zenith : la nebuleuse
  rempart: 0xff5a3c,      // les sept de Dion : la braise
};
const NEUTRE = 0xfff1dc;

const LAMPE = 0.22;            // le projecteur s'allume (s apres la coupe)
const NOIR = 0.35, JOUR = 0.45; // le stade s'eteint, se rallume (s)
const doux = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

type Etat = {
  E: any; r: any;
  ligne: number[]; cap: number; decale: boolean;    // le point de sa ligne de depart, son cap, le depart en escalier
  arrive: number; leve: number; choc: number; ou: number[];
  noir: number; lampe: number; sonne: number;
};
let etat: Etat | null = null;
let vu = false;                                      // la camera d'entree joue sur cette image
let voile: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> | null = null;
let vedette: { o: any; ordre: number; mats: { m: any; t: boolean; f: boolean }[] }[] = [];
const plan = { pos: new THREE.Vector3(), vise: new THREE.Vector3(), champ: 40 };

/** Vrai tant que l'entree de ce boss-la se joue a l'image. */
const enCours = (G: any) => {
  const avD = G.avantDepart, E = avD && avD.entree;
  return G.state === 'count' && E && E.cle && avD.reste > 0 ? E : null;
};

/* ---------------------------------------------------------------------------
   TOUT LE MONDE EST LA AVANT QU'IL ENTRE
   ---------------------------------------------------------------------------
   L'auteur, le 24/12 : « lors de l'arrivee du crabe, il y a d'abord il est en 2D et apres il passe en 3D. Je veux pas
   la version 2D, je veux qu'il passe directement en 3D ». Tant que le corps d'un coureur charge, le jeu dessine des tubes
   a sa place. A la plage, sans plan de monument, Kouassi entrait un quart de seconde apres le debut : son corps (2 Mo)
   et sa demarche (2 Mo de clips) arrivaient pendant qu'il marchait. Le depart attend donc (engine.ts, `enPreparation`),
   devant une piste vide :
     - LUI D'ABORD : son corps et ses clips descendent seuls ; les sept autres (2 Mo chacun) ensuite, DEUX A LA FOIS :
       tous ensemble, sur un reseau lent, aucun n'arrivait entier avant le pistolet ;
     - les autres ont ATTENTE_AUTRES_S pour venir (AU_MOINS_UN_S pour le premier d'entre eux, qui peut depanner). Au-dela
       il entre sans eux : ils continuent de descendre, et chacun se montre quand il est en 3D ;
     - s'il n'est toujours pas la au plafond du moteur, IL N'Y A PAS DE PRESENTATION : le decompte part. Une etape doit
       toujours pouvoir se courir, mais jamais on ne le presente en tubes ;
     - au decompte, celui qui manque encore court dans un corps deja charge (`secours`, corps.ts), jusqu'a l'arrivee.
   --------------------------------------------------------------------------- */

const ATTENTE_AUTRES_S = 12, AU_MOINS_UN_S = 21, SEUL_S = 8, SANS_IMAGE_S = 6;

const entreeAVenir = (G: any) => {
  const E = G.avantDepart && G.avantDepart.entree;
  return E && E.cle && (G.state === 'count' || G.state === 'cut') ? E : null;
};
/** Ce coureur ne se montre pas encore : la piste est vide tant qu'on attend le boss, puis il manque seulement qui n'a
 *  pas son corps. Vrai aussi pour « TOI » au-dessus du joueur (course-3d.ts, ecranDe). */
export function pasEncoreLa(G: any, r: any): boolean {
  const E = entreeAVenir(G);
  if (!E) return false;
  if (G.avantDepart.reste > 0) return (r.pasLa = !(E.prete || E.images) || !corpsPret(r));   // (`pasLa` : legende/entrees.ts, entreeReunie, le passe)
  if (!r.secours) r.secours = true;                  // (le decompte est parti : avec ce qu'on a)
  return false;
}

/** Les corps des autres, deux a la fois (un seul tant que lui n'est pas la). En reste-t-il un en route ? */
function lesAutres(G: any, lui: any, a_la_fois: number): boolean {
  let enVol = 0;
  for (const r of G.runners || []) if (r !== lui && corpsEnRoute(r) && ++enVol >= a_la_fois) break;
  return enVol > 0;
}

/** Ou en est l'attente : 'attend', 'prete', ou 'sans' (il n'aura pas de corps : pas de presentation). `aLImage` : la
 *  course 3D se dessine. */
export function etatDeLEntree(G: any, aLImage: boolean): 'attend' | 'prete' | 'sans' {
  const E = entreeAVenir(G);
  if (!E || E.prete) return 'prete';
  const attendu = E.attendu || 0;
  if (!aLImage) return attendu > SANS_IMAGE_S ? 'sans' : 'attend';
  const runners: any[] = G.runners || [], lui = runners.find((r) => r.name === E.coureur);
  if (!lui) return 'prete';
  // (les demander en meme temps que lui ; TOUS les siens : sans le fichier de sa danse, Kouassi restait plante sur la ligne)
  const clips = (E.sourceGestes || []).map((s: string) => sourceDe(s));
  const sansLui = corpsEnRoute(lui) || clips.includes(null);
  const autres = (!sansLui || attendu > SEUL_S) && lesAutres(G, lui, sansLui ? 1 : 2);
  const manque = sansLui || autres && attendu < (runners.some((r) => r !== lui && corpsPret(r)) ? ATTENTE_AUTRES_S : AU_MOINS_UN_S);
  if (!sansLui && !aUnCorps(lui)) return 'sans';
  if (manque) return 'attend';
  // (trois images de plus, avec eux : la premiere fois qu'un corps se dessine, ses shaders se fabriquent et l'image saute)
  E.images = (E.images || 0) + 1;
  if (E.images < 4) return 'attend';
  E.prete = true;
  return 'prete';
}
/** Des l'affiche de l'etape : le corps du boss et les clips d'entree descendent pendant qu'on la lit. */
export function rapprocherLeBoss(chemin: string | null | undefined, clips: string[]) {
  if (chemin) rapprocherLeCorps(chemin);
  for (const c of clips) void rapprocherFichier(((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/') + c);
}

/**
 * LE PLAN DE CETTE IMAGE, en repere de la scene (y retourne) ; null hors de l'entree d'un boss, et pendant le plan du
 * monument. Appele a chaque image par camera.ts tant que le moteur tient une camera d'entree.
 */
export function planDuBoss(G: any, T: any, dt: number): typeof plan | null {
  // (l'image ou elle finit : le moteur tient encore sa camera d'entree, on garde le plan une image de plus)
  const E = ACTIF ? enCours(G) || (etat && G.state === 'count' && G.avantDepart && G.avantDepart.entree === etat.E ? etat.E : null) : null;
  if (!E || typeof E.t !== 'number') return null;
  if (!etat || etat.E !== E) {
    const r = (G.runners || []).find((x: any) => x.name === E.coureur);
    if (!r) return null;
    rendreLaVedette();
    const depart = (lane: number) => ouCourt(T, { lane, d: 0, demi: 0 });
    const ligne = depart(r.lane), cap = capIci(T.heading(0, r.lane));
    // le depart en escalier (200 et 400 m) : le voisin de l'interieur part derriere lui, celui de l'exterieur devant
    const v = r.lane > 0 ? depart(r.lane - 1) : ligne;
    const decale = (v[0] - ligne[0]) * Math.cos(cap) + (v[1] - ligne[1]) * Math.sin(cap) < -1.5;
    etat = { E, r, ligne, cap, decale, arrive: -1, leve: 0, choc: 0, ou: ligne, noir: 0, lampe: 0, sonne: 0 };
  }
  vu = true;
  const t: number = E.t, r = etat.r, duree: number = E.duree || 7;
  if (!(t >= 0)) return null;                        // (le monument est a l'image)

  // OU IL EST : il marche, il tombe du ciel. La hauteur est celle de sa posture ; la chute finie, l'image encaisse.
  const haut = Math.max(0, (r.posture && r.posture.leve) || 0), avant = etat.leve;
  etat.leve = haut;
  if (avant > 0.12 && haut <= 0.12 && t > 0.5) etat.choc = 1;
  etat.choc = Math.max(0, etat.choc - (dt || 0.016) / 0.45);
  const c = etat.ou = ouCourt(T, r);
  if (etat.arrive < 0 && r.d > -1) etat.arrive = t;

  // L'ARC : tant qu'il marche, la camera reste presque dans son couloir — la ou aucun voisin ne passe devant lui ;
  // arrive a la ligne, elle tourne vers la pelouse, d'ou ses gestes se lisent de trois quarts.
  // (Kouassi arrive en crabe, tourne vers la pelouse : elle est deja de ce cote-la)
  const crabe = E.cle === 'crabe';
  const a0 = crabe ? 0.20 : etat.decale ? 0.10 : -0.16, a1 = crabe ? 0.34 : 0.50;
  const u = etat.arrive < 0 ? 0 : doux((t - etat.arrive) / Math.max(1, duree - etat.arrive));
  const angle = a0 + (a1 - a0) * u + 0.012 * Math.sin(t * 1.3);
  const debout = camera.aspect < 1;
  const R = 5.4 - 0.5 * doux(t / duree);
  const ax = Math.cos(etat.cap), ay = Math.sin(etat.cap), ex = ay, ey = -ax;   // (dans l'axe ; vers la pelouse)
  const ca = Math.cos(angle) * R, sa = Math.sin(angle) * R, choc = etat.choc * etat.choc * 0.05;
  const x = etat.ligne[0] + ax * ca + ex * sa, y = etat.ligne[1] + ay * ca + ey * sa;
  plan.pos.set(x, -y, 0.72 + 0.02 * Math.sin(t * 0.9) + choc * Math.sin(t * 70));

  // LE CADRE : la hauteur d'image (m) a l'endroit ou il est ; la focale suit la distance, il garde donc sa taille en
  // s'approchant, et le stade grandit derriere lui. En pied, au-dessus du bandeau qui le presente (Legende.tsx) : en
  // portrait le bandeau tient le bas de l'image ; en paysage, la gauche.
  const H = (debout ? 4.75 - 0.6 * doux(t / duree) : 3.5 - 0.4 * doux(t / duree)) + 0.12 * haut;
  const zc = (debout ? 0.115 : 0.38) * H + 0.88 * haut;
  const dx = c[0] - x, dy = c[1] - y, plat = Math.hypot(dx, dy) || 1;
  const cote = debout ? 0 : 0.15 * H * camera.aspect;     // (paysage : il passe a droite du centre)
  // (la droite de l'image, dans la scene : dir x haut, y retourne)
  plan.vise.set(c[0] + cote * dy / plat, -(c[1] - cote * dx / plat), zc);
  plan.champ = 2 * Math.atan(H / 2 / Math.hypot(plat, zc - plan.pos.z)) * 180 / Math.PI;
  return plan;
}

/* ---------------------------------------------------------------------------
   LE VOILE
   --------------------------------------------------------------------------- */

/** Un triangle plein ecran : `gl_FragColor.a` multiplie l'image deja dessinee, `rgb` s'y ajoute (la lumiere du faisceau). */
function leVoile() {
  if (voile) return voile;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const m = new THREE.ShaderMaterial({
    name: 'voile-entree', depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
    uniforms: {
      uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uLui: { value: new THREE.Vector3() },
      uNoir: { value: 0 }, uLampe: { value: 0 }, uReste: { value: 0.1 }, uCoul: { value: new THREE.Color() }, uDirect: { value: 0 },
      uT: { value: 0 },
    },
    vertexShader: `
uniform mat4 uInv; uniform vec3 uCam; varying vec3 vRayon;
void main() { vec4 q = uInv * vec4(position.xy, 1.0, 1.0); vRayon = q.xyz / q.w - uCam; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
uniform vec3 uCam, uLui, uCoul; uniform float uNoir, uLampe, uReste, uDirect, uT; varying vec3 vRayon;
void main() {
  vec3 d = normalize(vRayon);
  // LE ROND DE LUMIERE, sur la piste a ses pieds
  float loin = 1e3;
  if (d.z < -1e-4) loin = length(uCam.xy - d.xy * uCam.z / d.z - uLui.xy);
  float rond = 1.0 - smoothstep(0.95, 1.9, loin);
  // LE FAISCEAU, tombe d'en haut : l'ecart du regard a la verticale qui passe par lui, et la hauteur ou il la croise
  vec2 b = uLui.xy - uCam.xy;
  float s = max(dot(b, d.xy) / max(dot(d.xy, d.xy), 1e-6), 0.0);
  float ecart = length(b - d.xy * s), z = uCam.z + d.z * s;
  float large = mix(0.98, 0.42, clamp(z / 11.0, 0.0, 1.0)), e = ecart / large;
  float cone = (1.0 - smoothstep(0.72, 1.0, e)) * 0.45 + exp(-e * e * 2.2) * 0.55;
  cone *= smoothstep(-0.1, 0.6, z) * mix(0.30, 1.0, clamp(z / 6.0, 0.0, 1.0));
  // SA LUEUR, derriere lui : elle le detache du noir
  float h = (z - uLui.z - 1.1) / 1.35, lueur = exp(-ecart * ecart / 0.9 - h * h);
  float lampe = uNoir * uLampe;
  vec3 c = (mix(vec3(1.0, 0.93, 0.82), uCoul, 0.5) * cone * 0.062 + uCoul * lueur * 0.05) * lampe;
  float reste = mix(1.0, mix(uReste, 1.05, rond * uLampe), uNoir);
  // (un grain d'un demi-niveau : sans lui, le fondu du noir se voyait en bandes)
  c += (fract(sin(dot(gl_FragCoord.xy + uT, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.006 * uNoir;
  c = max(c, 0.0);
  // (telephone modeste : pas de halo, l'image est deja en couleurs d'ecran)
  if (uDirect > 0.5) { reste = pow(reste, 0.56); c = pow(c, vec3(0.4545)) * 0.62; }
  gl_FragColor = vec4(c, reste);
}`,
  });
  voile = new THREE.Mesh(g, m);
  voile.frustumCulled = false; voile.renderOrder = 900; voile.visible = false;
  scene.add(voile);
  return voile;
}

/** LE BOSS PASSE APRES LE VOILE : range parmi les transparents, juste apres lui. Son shader ne change pas (three ne le
 *  refait qu'avec `needsUpdate`) : il reste opaque a l'image. Refait a chaque image : ses pointes arrivent apres lui. */
function prendreLaVedette(r: any): boolean {
  const c = corps.get(r);
  if (!c) return false;                              // (son maillage charge encore : on ne le noircit pas)
  c.m.racine.traverse((o: any) => {
    if (!o.isMesh || vedette.some((v) => v.o === o)) return;
    const mats = [].concat(o.material).map((m: any) => ({ m, t: m.transparent, f: m.forceSinglePass }));
    vedette.push({ o, ordre: o.renderOrder, mats });
    // (un transparent a deux faces se dessine en deux fois, et refait son shader a chaque fois : une seule)
    for (const { m } of mats) { m.transparent = true; m.forceSinglePass = true; eclairerLaVedette(m, 1); }
    o.renderOrder = 901 + (mats[0]?.t ? 1 : 0);
  });
  return vedette.length > 0;
}
function rendreLaVedette() {
  for (const v of vedette) {
    v.o.renderOrder = v.ordre;
    for (const { m, t, f } of v.mats) { m.transparent = t; m.forceSinglePass = f; eclairerLaVedette(m, 0); }
  }
  vedette = [];
}

/** A chaque image de la course 3D, une fois la camera posee : le noir, le projecteur, sa couleur. */
export function eclairerLEntree(G: any, dt: number) {
  const joue = vu; vu = false;
  const E0 = entreeAVenir(G);
  if (E0 && E0.prete && G.avantDepart.reste > 0) lesAutres(G, null, 2);
  if (!etat) return;
  const E = enCours(G) === etat.E ? etat.E : null;
  // (une autre course, un retour a l'accueil : tout s'eteint d'un coup)
  // (et quitter pendant l'entree : la course suivante s'ouvrait sous le voile)
  if (G.state !== 'count' || !(G.runners || []).includes(etat.r) || (!E && G.avantDepart && G.avantDepart.entree && G.avantDepart.entree !== etat.E)) { finir(); return; }
  const t = E ? E.t : Infinity, duree = E ? E.duree || 7 : 0, pas = dt || 0.016;
  const voulu = joue && E && t > -NOIR && t < duree - JOUR ? 1 : 0;
  if (!voulu && etat.noir === 0) { if (!E) finir(); return; }
  if (!prendreLaVedette(etat.r)) return;
  etat.noir = Math.max(0, Math.min(1, etat.noir + (voulu ? pas / NOIR : -pas / JOUR)));
  if (t >= 0 && etat.noir < 1 && voulu) etat.noir = 1;      // (la coupe se fait dans le noir)
  // la lampe claque : deux battements, puis pleine
  const l = t - LAMPE;
  etat.lampe = l < 0 ? 0 : l < 0.05 ? 0.8 : l < 0.1 ? 0.15 : 1;
  if (etat.sonne === 0 && voulu) { etat.sonne = 1; sonDeSalle.clonk(0.7); }
  if (etat.sonne === 1 && l >= 0) { etat.sonne = 2; sonDeSalle.clonk(1); }

  const k = doux(etat.noir), v = leVoile(), q = v.material.uniforms;
  q.uCoul.value.set(COULEURS[etat.E.cle] ?? NEUTRE);
  q.uNoir.value = k; q.uLampe.value = etat.lampe;
  // ce qu'il reste du stade dans le noir : moins en plein jour que la nuit, ou il est deja sombre
  q.uReste.value = hemi.intensity < 1 ? 0.13 : 0.06;
  q.uDirect.value = renduDirect() ? 1 : 0;
  q.uT.value = (performance.now() / 1000) % 7;
  camera.updateMatrixWorld();
  q.uInv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  q.uCam.value.copy(camera.position);
  q.uLui.value.set(etat.ou[0], -etat.ou[1], etat.leve);
  v.visible = k > 0;
  if (etat.noir > 0.5) lesColosses(false);

  uVedetteCoul.value.copy(q.uCoul.value);
  // (avant que la lampe s'allume, il n'est qu'une silhouette)
  uVedetteBase.value = 1 + (0.12 + 0.70 * etat.lampe - 1) * k;
  uVedetteForce.value = etat.lampe * k;
  if (!E && etat.noir === 0) finir();
}
/** Les dieux geants de l'Olympe (legende-3d.ts) s'effacent : au 200 m, ils se dressaient derriere celui qu'on presente. */
function lesColosses(la: boolean) { if (stade) for (const o of stade.children) if (o.name === COLOSSE) o.visible = la; }
function finir() {
  lesColosses(true);
  rendreLaVedette();
  if (voile) voile.visible = false;
  uVedetteBase.value = 1; uVedetteForce.value = 0;
  etat = null;
}
