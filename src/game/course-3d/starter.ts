// LE STARTER DU CHAMPIONNAT DE FRANCE, EN 3D (12/12/2026, l'auteur : « on ajoute le starter […] avec un charisme et un
// chara design bien prononce », « rigge et anime pour des gestes fluides », « habille comme un starter »).
//
// 13/12 : nouveau corps (Meshy, rigge chez Mixamo, cinq doigts), et toute une entree. « Fais-lui retirer le pistolet de sa
// ceinture, il le tourne dans la main, puis il leve le bras, il tourne le bras en l'air » ; « prevoit une estrade sur
// laquelle il monte marche par marche, il y aura 3 marches, comme en competition officielle ».
//
// Il se tient cote pelouse, quatre metres devant la ligne, face aux blocs, au pied de son estrade. Ses gestes sont cales
// sur l'horloge du depart et non sur celle des images : un telephone qui saute des images retombe sur le bon geste.
//   repos      au pied des marches, pendant la presentation
//   montee     les trois marches, puis  ouverture : il degaine, fait tourner le pistolet, leve le bras, le moulinet
//   marques, prets  a l'instant ou sa voix les dit (G.depart, sprinter-app.js) ;  feu  au coup ;  attente  arme haute
// L'ENTREE SE COMPTE A REBOURS depuis « a vos marques ». La salle laisse 4 s entre la presentation et le coup
// (AVANT_DEPART_MS) : sans plus de temps, la coupe le montre deja en haut, arme levee. Elle se joue en entier des que le
// decompte lui laisse ENTREE secondes de plus.
// Le corps : src/assets/starter/starter.glb (fabrique par assets-sources/starter-cdf/gestes), canal de test seulement.
import * as THREE from 'three';
import { chargeurGLTF } from '../chargeur-gltf';
import { auStarter } from '../depart-starter';
import { zSol } from '../salle-3d';
import { monde } from './scene';
import { ici, capIci, salleActive } from './repere';
import { OMBRES, tourDuChamp } from './reglages';
import { Qgl, lisere, envDesCorps } from './corps';

const DEVANT = 4, COULOIR = -1.7;
const GESTES = ['repos', 'montee', 'ouverture', 'attente', 'marques', 'prets', 'feu'] as const;
/** La duree des deux clips de l'entree, et la hauteur du plateau (trois marches de 27 cm, a l'echelle du modele). */
const MONTEE = 3.65, OUVERTURE = 5.2, PLATEAU = 0.77;
export const ENTREE = MONTEE + OUVERTURE;
type Nom = typeof GESTES[number];

let etat: 'rien' | 'charge' | 'pret' | 'absent' = 'rien';
let racine: THREE.Group | null = null, mixer: THREE.AnimationMixer, bout: THREE.Object3D | null = null;
const actions = {} as Record<Nom, THREE.AnimationAction>;
const matieres: THREE.MeshStandardMaterial[] = [];
let eclair: THREE.Sprite, fumees: THREE.Sprite[] = [], faisceau: THREE.Mesh, flaque: THREE.Mesh;
const ouTir = new THREE.Vector3(), _M = new THREE.Matrix4(), _p = new THREE.Vector3();
let tirVu = false;
const doux = (x: number) => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

/** Une tache ronde, peinte une fois (l'eclair, la fumee, la flaque de lumiere). */
function tache(arrets: [number, string][]): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [a, v] of arrets) g.addColorStop(a, v);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

async function charger() {
  etat = 'charge';
  try {
    // (par `glob` : tant que le modele n'est pas livre, la liste est vide et le depart se donne sans lui, a la voix)
    const trouve = Object.values(import.meta.glob('../../assets/starter/starter.glb', { query: '?url', import: 'default' }))[0];
    if (!trouve) { etat = 'absent'; return; }
    const url = await trouve() as string;
    const g = await chargeurGLTF().loadAsync(url);
    racine = new THREE.Group(); racine.matrixAutoUpdate = false;
    racine.add(g.scene);
    g.scene.traverse((o: any) => {
      if (o.name === 'pistolet_bout') bout = o;
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = OMBRES;
      for (const m of [].concat(o.material) as THREE.MeshStandardMaterial[]) if (!matieres.includes(m)) { matieres.push(m); if (m.name !== 'estrade') lisere(m); }
    });
    mixer = new THREE.AnimationMixer(g.scene);
    for (const n of GESTES) {
      const clip = g.animations.find(a => a.name === n);
      if (!clip) throw new Error('geste absent : ' + n);
      const a = actions[n] = mixer.clipAction(clip); a.play(); a.paused = true; a.setEffectiveWeight(0);
    }
    const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false } as const;
    eclair = new THREE.Sprite(new THREE.SpriteMaterial({ map: tache([[0, 'rgba(255,255,255,1)'], [0.18, 'rgba(255,236,170,1)'], [0.45, 'rgba(255,150,40,0.45)'], [1, 'rgba(255,90,0,0)']]), ...add }));
    const fum = tache([[0, 'rgba(225,228,235,0.75)'], [0.5, 'rgba(200,204,214,0.3)'], [1, 'rgba(190,195,205,0)']]);
    fumees = [0, 1, 2, 3].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: fum, transparent: true, depthWrite: false, opacity: 0 })));
    // DANS LE NOIR, UN PROJECTEUR SUR LUI : un faisceau et sa flaque au sol, deux maillages additifs (aucune vraie
    // lampe de plus : elle ferait recompiler toutes les matieres de la salle au moment du depart)
    const H = 8.5, cone = new THREE.CylinderGeometry(0.22, 1.7, H, 40, 1, true); cone.rotateX(Math.PI / 2); cone.translate(0, 0, H / 2);
    const coul = new Float32Array(cone.attributes.position.count * 3);
    for (let i = 0; i < coul.length / 3; i++) { const z = cone.attributes.position.getZ(i) / H; coul.fill(0.05 + 0.4 * z * z, i * 3, i * 3 + 3); }
    cone.setAttribute('color', new THREE.BufferAttribute(coul, 3));
    faisceau = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: 0xdfe9ff, vertexColors: true, opacity: 0.07, side: THREE.DoubleSide, ...add }));
    flaque = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: tache([[0, 'rgba(225,235,255,0.75)'], [0.6, 'rgba(205,220,255,0.35)'], [1, 'rgba(190,210,255,0)']]), opacity: 0.5, side: THREE.DoubleSide, ...add }));
    for (const o of [racine, eclair, ...fumees, faisceau, flaque]) { o.visible = false; monde.add(o); }
    etat = 'pret';
  } catch (e) { console.warn('starter 3D', e); etat = 'absent'; }
}

function cacher() {
  if (etat !== 'pret') return;
  for (const o of [racine!, eclair, ...fumees, faisceau, flaque]) o.visible = false;
}

const ou = (T: any) => ici(T.pos(DEVANT, COULOIR));
/** Vers ou il regarde : les blocs du milieu. */
function regard(T: any, G: any): number {
  const p = ou(T), n = (G.runners || []).length || 8, q = ici(T.pos(0, (n - 1) / 2));
  return Math.atan2(q[1] - p[1], q[0] - p[0]);
}

/** Les secondes qui restent avant « a vos marques » ; null tant que la salle n'a pas lance le decompte (presentation). */
function avantMarques(G: any): number | null {
  return G.state === 'count' && G.depart && G.countT > -90 ? 3 - G.depart.duree - G.countT : null;
}

/** A chaque image de la course 3D, apres les coureurs. */
export function poserLeStarter(G: any, T: any) {
  const avantCourse = G.state === 'count' || (G.state === 'cut' && G.cut && G.cut.kind === 'intro');
  const enCourse = G.state === 'race' || G.state === 'falseout';
  if (!auStarter(G) || !T || !(avantCourse || (enCourse && (G.elapsed || 0) < 9))) { cacher(); return; }
  if (etat === 'rien') void charger();
  if (etat !== 'pret') return;
  // (le stade se rebatit entre l'echauffement et la course : il revient dans le monde s'il en est sorti)
  if (racine!.parent !== monde) for (const o of [racine!, eclair, ...fumees, faisceau, flaque]) monde.add(o);

  // SA PLACE. Le monde est en miroir (scene.ts, y retourne) : un modele pose tel quel tiendrait son pistolet de la main
  // gauche et porterait STARTER a l'envers. On le remet a l'endroit par un second miroir, dans son propre repere.
  const p = ou(T), z = salleActive ? zSol(p[0], p[1]) : 0, cap = regard(T, G);
  racine!.matrix.makeTranslation(p[0], p[1], z)
    .multiply(_M.makeRotationZ(cap + Math.PI / 2)).multiply(Qgl).multiply(_M.makeScale(-1, 1, 1));
  racine!.matrixWorldNeedsUpdate = true;
  racine!.visible = true;

  // SES GESTES, A L'HEURE DU DEPART. Les poids se croisent en douceur : 0,22 s vers un ordre, presque rien vers le coup.
  const d = G.depart, u = G.countT, maintenant = performance.now() / 1000;
  const w = {} as Record<Nom, number>, t = {} as Record<Nom, number>;
  for (const n of GESTES) w[n] = t[n] = 0;
  t.attente = maintenant % actions.attente.getClip().duration; t.repos = maintenant % actions.repos.getClip().duration;
  const tir = G.state === 'race' ? G.elapsed || 0 : -1, vers = avantMarques(G);
  if (G.state === 'falseout') w.attente = 1;
  else if (!enCourse && (vers === null || vers >= ENTREE)) w.repos = 1;
  else if (!enCourse && vers! > 0) {
    t.montee = ENTREE - vers!; t.ouverture = OUVERTURE - vers!;
    const o = doux(t.ouverture / 0.1), m = doux(t.montee / 0.3);
    w.ouverture = o; w.montee = m * (1 - o); w.repos = (1 - m) * (1 - o);
  } else if (d) {
    const ecoule = enCourse ? 3 + Math.max(0, tir) : u;
    t.ouverture = OUVERTURE; t.marques = ecoule - (3 - d.duree); t.prets = ecoule - (3 - d.tenue); t.feu = tir;
    const m = doux(t.marques / 0.22), q = doux(t.prets / 0.16), f = tir >= 0 ? 1 : 0;
    w.feu = f; w.prets = q * (1 - f); w.marques = m * (1 - q) * (1 - f); w.ouverture = 1 - w.feu - w.prets - w.marques;
    // le coup parti, il abaisse le bras et garde l'arme haute
    if (tir > 2.2) { const r = doux((tir - 2.2) / 0.8); w.feu = 1 - r; w.attente = r; }
  } else w.attente = 1;
  for (const n of GESTES) {
    const a = actions[n]; a.setEffectiveWeight(w[n]);
    a.time = Math.max(0, Math.min(t[n], a.getClip().duration - 1e-3));
  }
  mixer.update(0);

  const env = envDesCorps();
  for (const m of matieres) {
    if (m.envMap !== env.env) { m.envMap = env.env; m.needsUpdate = true; }
    m.envMapIntensity = env.force;
    // dans le noir, la visiere lui mangeait le visage : sa propre couleur l'eclaire un peu, comme une face basse
    const face = m.name !== 'estrade' && m.map && tourDuChamp() !== null ? 0.5 : 0;
    if (m.emissiveIntensity !== face || (face && m.emissiveMap !== m.map)) { m.emissiveMap = m.map; m.emissive.setRGB(1, 1, 1); m.emissiveIntensity = face; m.needsUpdate = true; }
  }

  const noir = tourDuChamp() !== null;
  faisceau.visible = flaque.visible = noir;
  if (noir) { faisceau.position.set(p[0], p[1], z); flaque.position.set(p[0], p[1], z + 0.02); }

  // LE COUP : l'eclair au bout du canon, 90 ms, puis la fumee qui monte et s'ouvre.
  if (tir < 0) tirVu = false;
  if (tir >= 0 && !tirVu) {
    tirVu = true; monde.updateMatrixWorld(true);
    if (bout) monde.worldToLocal(bout.getWorldPosition(ouTir)); else ouTir.set(p[0], p[1], z + 2.5);
  }
  eclair.visible = tir >= 0 && tir < 0.09;
  if (eclair.visible) { eclair.position.copy(ouTir); eclair.scale.setScalar(1.5 - 6 * tir); }
  fumees.forEach((s, i) => {
    const a = (tir - 0.03 - i * 0.05) / 1.6;
    s.visible = a > 0 && a < 1;
    if (!s.visible) return;
    _p.set(0.16 * Math.sin(i * 2.1) * a, 0.16 * Math.cos(i * 1.7) * a, (0.12 + 0.5 * a) + i * 0.05);
    s.position.copy(ouTir).add(_p); s.scale.setScalar(0.16 + 0.75 * Math.sqrt(a));
    (s.material as THREE.SpriteMaterial).opacity = 0.5 * (1 - a) * (1 - a);
  });
}

/**
 * SES PLANS. D'abord son entree, d'un seul mouvement de camera : de trois quarts et de loin pour voir les marches, puis
 * la camera glisse vers lui pendant qu'il degaine, et descend en contre-plongee quand son bras monte. Puis « a vos
 * marques » face camera, en contre-plongee, un lent rapprochement ; la camera rend la main avant « prets » quand la tenue
 * est courte, ou juste apres, le bras leve, quand elle est longue : le joueur a toujours au moins 1,2 s dans ses blocs.
 * Rend faux hors de ces plans. (camera : y retourne, comme dans camera.ts)
 */
const ENTREE_CAM: [number, number[], number[], number][] = [ // seconde de l'entree, camera, visee (repere du starter : x sa gauche, y haut, z devant), champ
  [0.0, [-3.7, 1.55, 1.9], [0, 1.05, -0.55], 40],
  [2.6, [-3.3, 1.75, 2.3], [0, 1.45, -0.25], 38],
  [MONTEE + 0.5, [-2.3, 1.95, 2.3], [-0.08, 1.9, 0.05], 36],
  [MONTEE + 2.3, [-1.75, 1.95, 2.2], [-0.1, 2.06, 0.12], 34],
  [MONTEE + 3.3, [-1.15, 1.4, 2.9], [-0.1, 2.42, 0], 46],
  [ENTREE, [-0.75, 1.35, 3.0], [-0.08, 2.38, 0], 45],
];
export function planDuStarter(G: any, T: any, pos: THREE.Vector3, vise: THREE.Vector3, portrait: boolean): number {
  const d = G.depart;
  if (etat !== 'pret' || !racine!.visible || !d || !d.seul || G.state !== 'count' || d.duree < 3) return 0;
  const vers = avantMarques(G)!;
  if (vers !== null && vers > 0.45 && vers <= ENTREE) {
    // (moins de 0,45 s avant l'ordre : la salle n'a pas laisse de temps, on attend « a vos marques » pour couper sur lui)
    const e = ENTREE - vers; let i = 0;
    while (i < ENTREE_CAM.length - 2 && e > ENTREE_CAM[i + 1][0]) i++;
    const A = ENTREE_CAM[i], B = ENTREE_CAM[i + 1], k = doux((e - A[0]) / (B[0] - A[0])), m = (a: number, b: number) => a + (b - a) * k;
    const recul = portrait ? 1.22 : 1;
    const poser = (v: THREE.Vector3, a: number[], b: number[], r: number) => {
      v.set(m(a[0], b[0]) * r, m(a[1], b[1]), m(a[2], b[2]) * r).applyMatrix4(racine!.matrix); v.y = -v.y;
    };
    poser(pos, A[1], B[1], recul); poser(vise, A[2], B[2], 1);
    return m(A[3], B[3]) * (portrait ? 1.18 : 1);
  }
  const u = G.countT - (3 - d.duree), fin = d.duree - d.tenue + (d.tenue > 1.7 ? 0.5 : -0.4);
  if (u < 0 && vers > ENTREE || u < -0.45 || u > fin) return 0;
  const p = ou(T), z = (salleActive ? zSol(p[0], p[1]) : 0) + PLATEAU, v = Math.max(0, u) / fin, cap = regard(T, G) + 0.30 - 0.12 * v;
  const D = (portrait ? 4.5 : 3.3) - 0.5 * doux(v), g = portrait ? -0.2 : 0; // (en portrait, plus loin, et decale vers son bras droit : l'arme reste dans l'image)
  pos.set(p[0] + Math.cos(cap) * D, -(p[1] + Math.sin(cap) * D), z + 0.62);
  vise.set(p[0] + Math.sin(cap) * g, -(p[1] - Math.cos(cap) * g), z + (portrait ? 1.5 : 1.6));
  return 44;
}
