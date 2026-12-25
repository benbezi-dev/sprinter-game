import { secteur, SECTEURS } from './secteurs';
import { toitAPans, type Devanture } from './rues-3d';
import { mobilier } from './mobilier-quartiers';
import { tourDuVoisin } from './vie-quartiers';
import { voieBlanche, type Facade } from './quartiers-3d';
import { intemperies } from './meteo';
import { ligneDroite } from './piste-express';
import { contourner, espaceDeDiscussion, laisserPasser, regardsCroises } from './discussion-ville';
import { HorlogeVisuelle } from './calendrier-visuel';
import { ambiance, particules, saisonnier, teinterParc } from './ambiance';
import { encrer, lumiereDessinee } from './rendu-athlete';
import { profilGraphique, ratioRendu } from './graphismes';
import { pointDuParc, bordEchauffement, cibleTribune, proximiteTribune, champVueParc, cibleParc, penteVueParc, reculVueParc } from '../dimensions-amsalem';
import { animerMeches, oublierMeches, repartirTorsions } from '../course-3d/rig-secondaire';
import { SolVille, PERRON, SEUIL } from './sol-ville';
import type { EntreeVille } from './plan-ville';
import { QUARTIER, VOISINS, type VoisinId } from './quartier';
import { amenagerParc } from './parc-sports';
import { cielVivant } from './ciel';
import { chausserEnSeance } from '../course-3d/corps';
import { BALADES, balade, trajetVers } from './balades';
// LA VILLE DE LA CARRIERE D'ATHLETE : VAL-DE-REUIL, en vraie 3D.
//
// L'auteur, 25/10 : « une vraie ville avec des clubs, des deplacements…
// comme les Sims », « le plus proche des Sims, le joueur doit etre
// pilotable », « tu peux faire beaucoup mieux », puis « re-creer la ville de
// Val-de-Reuil ».
//
// LA VILLE VIENT D'OPENSTREETMAP (tools/ville/osm-val-de-reuil.mjs ->
// public/athlete/val-de-reuil.json) : les vraies rues et allees pietonnes, les
// batiments a leur emprise reelle, l'eau, les pelouses, les bois, la voie
// ferree, la gare, les pistes d'athletisme. Les hauteurs que la carte ne donne
// pas sont ESTIMEES d'apres l'emprise (hauteurDe). Donnees © contributeurs
// OpenStreetMap, ODbL — la mention s'affiche a l'ecran.
//
// Le terrain est commun à la carte et à la 3D. La caméra suit le joueur
// de dos, à hauteur des yeux ou de haut. Les passants gardent leurs trottoirs.
// Les personnages chargent le même corps articulé que sur la piste.
// Sur les appareils lents, le rendu réduit les ombres, puis la résolution.
//
// Ce fichier ne sait rien de React ni des regles : il dit quand on arrive a
// la porte d'un lieu (`surLieu`), l'ecran decide de ce qui s'y passe.

import { architecture, edifice } from './architecture';
import { surDalle } from './rolival';
import type { AffichageVille } from './affichage-ville';
import type { Terrain } from './navigation';
import { type Lieu, type P2, type Donnees, Reseau, LIEUX, planVille, VOITURES, sansDoublons, aire, dansPoly, longueur } from './plan-ville';
export { type Lieu, type Donnees, LIEUX, APPARTEMENT, planVille } from './plan-ville';
import { facade, grain, planter, entrees } from './quartiers';
import * as THREE from 'three';
import { SprinterApp, SprinterCore } from '../engine';
import { chargeurGLTF, brancherKTX2 } from '../chargeur-gltf';
import { clone as clonerSquelette } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { poser, type Modele } from '../vedette-3d';
import { tenueDeVilleDe } from './garde-robe';
import { cheminDe, habiller, teindre, origineDe, type Teinte } from './corps-gens';
import { POSTURES } from './postures';
import { cadence60 } from '../cadence-ecran';
const DEBOUT = POSTURES.debout();

/** Les donnees de la ville, lues une fois et partagees (la ville 3D, la carte du telephone). */
let donnees: Promise<Donnees> | null = null;
export function chargerVille(): Promise<Donnees> {
  const base = (import.meta as any).env?.BASE_URL || '/';
  // un echec n'est pas garde : sinon une coupure reseau laissait la ville vide toute la visite
  return (donnees ||= fetch(base + 'athlete/val-de-reuil.json')
    .then(r => { if (!r.ok) throw new Error('ville ' + r.status); return r.json(); })
    .then(sansDoublons)
    .catch(e => { donnees = null; throw e; }));
}

/* ------------------------------------------------------------- les matieres */

function toile(l: number, h: number, peindre: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas');
  cv.width = l; cv.height = h;
  peindre(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
const mat = (couleur: string | number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.9, metalness: 0, ...o });

/** La meme travee, la nuit : seules certaines fenetres sont allumees. */
function traveeNuit() {
  return toile(512, 384, c => {
    c.fillStyle = '#000'; c.fillRect(0, 0, 512, 384);
    // quatre travees sur quatre etages dans une seule image : pas toutes les memes fenetres allumees
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (const x of [16, 76]) {
      if (((i * 7 + j * 3 + x) % 5) > 1) continue;
      c.fillStyle = ['#FFD9A0', '#FFE7B8', '#FFC97A'][(i + j) % 3];
      c.fillRect(i * 128 + x, j * 96 + 26, 36, 50);
    }
  });
}

const surface = (type: Parameters<typeof grain>[1]) => toile(512,512,c => grain(c,type));

/* ------------------------------------------------------------- les constructions */

/** Un tampon de triangles qu'on remplit puis qu'on fige en une geometrie. */
class Tampon {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = [];
  tri(a: number[], b: number[], c: number[], n: number[], uva: number[] = [0, 0], uvb: number[] = [0, 0], uvc: number[] = [0, 0], couleur?: THREE.Color) {
    this.pos.push(...a, ...b, ...c); this.nor.push(...n, ...n, ...n); this.uv.push(...uva, ...uvb, ...uvc);
    if (couleur) for (let i = 0; i < 3; i++) this.col.push(couleur.r, couleur.g, couleur.b);
  }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (this.col.length) g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

const HAUT: number[] = [0, 1, 0];

// LA VILLE EN TUILES (25/10, mesure sur Mac M1 : 1,1 million de triangles dessines a chaque
// image pour 34 a 60 m de rue a l'ecran). Chaque piece fusionnee et chaque lot d'objets repetes
// est coupe en tuiles de TUILE metres, chacune avec sa sphere englobante : three.js ne dessine
// que celles que la camera (ou la lumiere des ombres) voit.
const TUILE = 150;
const _E = new THREE.Vector3();
const cleTuile = (x: number, z: number) => `${Math.floor(x / TUILE)},${Math.floor(z / TUILE)}`;
/** Un tampon coupe en tuiles, triangle par triangle, selon son centre. */
function enTuiles(t: Tampon): Tampon[] {
  const parTuile = new Map<string, Tampon>(), couleur = t.col.length > 0;
  for (let i = 0, n = t.pos.length / 9; i < n; i++) {
    const p = t.pos, k = cleTuile((p[i * 9] + p[i * 9 + 3] + p[i * 9 + 6]) / 3, (p[i * 9 + 2] + p[i * 9 + 5] + p[i * 9 + 8]) / 3);
    let u = parTuile.get(k); if (!u) parTuile.set(k, (u = new Tampon()));
    u.pos.push(...p.slice(i * 9, i * 9 + 9)); u.nor.push(...t.nor.slice(i * 9, i * 9 + 9)); u.uv.push(...t.uv.slice(i * 6, i * 6 + 6));
    if (couleur) u.col.push(...t.col.slice(i * 9, i * 9 + 9));
  }
  return [...parTuile.values()];
}

/** Un polygone plat a la hauteur y. */
function aplat(t: Tampon, p: P2[], y: number, echelleUV = 0, couleur?: THREE.Color) {
  if (p.length < 3) return;
  const pts = p.map(([x, z]) => new THREE.Vector2(x, z));
  const faces = THREE.ShapeUtils.triangulateShape(pts, []);
  for (const [a, b, c] of faces) {
    const A = pts[a], B = pts[b], C = pts[c];
    // la face doit regarder vers le haut, quel que soit le sens du contour
    const croise = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
    const [P, Q] = croise > 0 ? [C, B] : [B, C];
    t.tri([A.x, y, A.y], [P.x, y, P.y], [Q.x, y, Q.y], HAUT,
      [A.x * echelleUV, A.y * echelleUV], [P.x * echelleUV, P.y * echelleUV], [Q.x * echelleUV, Q.y * echelleUV], couleur);
  }
}

/** Un ruban le long d'une ligne, de largeur w, joints arrondis. */
function ruban(t: Tampon, l: P2[], w: number, y: number, uvLong = 0, sol = false) {
  // Pour les revêtements continus, les jonctions et les tronçons ont
  // exactement les mêmes UV aux croisements, quelle que soit leur direction.
  const debut = t.uv.length;
  const r = w / 2;
  let s = 0;
  for (let i = 0; i < l.length - 1; i++) {
    const [ax, az] = l[i], [bx, bz] = l[i + 1];
    const d = Math.hypot(bx - ax, bz - az); if (d < 0.01) continue;
    const nx = -(bz - az) / d * r, nz = (bx - ax) / d * r;
    const u0 = s * uvLong, u1 = (s + d) * uvLong; s += d;
    const p1 = [ax + nx, y, az + nz], p2 = [ax - nx, y, az - nz], p3 = [bx - nx, y, bz - nz], p4 = [bx + nx, y, bz + nz];
    t.tri(p1, p3, p2, HAUT, [u0, 1], [u1, 0], [u0, 0]);
    t.tri(p1, p4, p3, HAUT, [u0, 1], [u1, 1], [u1, 0]);
  }
  // les joints : un petit disque a chaque sommet
  for (const [x, z] of l) for (let k = 0; k < 8; k++) {
    const a0 = k / 8 * Math.PI * 2, a1 = (k + 1) / 8 * Math.PI * 2;
    t.tri([x, y, z], [x + Math.cos(a1) * r, y, z + Math.sin(a1) * r], [x + Math.cos(a0) * r, y, z + Math.sin(a0) * r], HAUT);
  }
  if (sol) for (let i=debut; i<t.uv.length; i+=2) {
    t.uv[i] = t.pos[i*1.5]*uvLong;
    t.uv[i+1] = t.pos[i*1.5+2]*uvLong;
  }
}

/**
 * La hauteur d'un batiment. OSM la donne rarement ici : on l'estime d'apres
 * l'emprise — les grands volumes de la dalle (ville nouvelle des annees 1970)
 * montent de 3 a 5 etages, les pavillons d'un, les garages a peine.
 */
function hauteurDe(b: Donnees['batiments'][number], i: number): number {
  // mesuree par l'IGN : c'est la vraie
  if (b.u || b.e || b.mm || b.t === 'ign') return Math.max(2.5, b.h);
  if (b.t !== 'yes' || b.h !== 6) return b.h;
  const s = Math.abs(aire(b.p)), v = ((i * 2654435761) >>> 0) % 100 / 100;
  if (s < 40) return 3;
  if (s < 140) return 5.5 + v * 1.5;
  if (s < 450) return 7 + v * 5;
  if (s < 1500) return 10 + v * 6;
  return 8 + v * 8;
}

// Les facades de la ville nouvelle : enduits clairs et couleurs franches.
const ENDUITS = ['#F1E2C6', '#F2D3AE', '#E7C29C', '#F6EDDB', '#DCE5E9', '#EEC4AC', '#CFE0CF', '#F0DC9A', '#F5F3EE', '#E2CDB2', '#F0B79B', '#CADCEB'];
// LES MATERIAUX DE L'IGN (BD TOPO : premier chiffre du code) : les murs et le toit de chaque batiment.
// murs : 1 pierre, 2 meuliere, 3 beton, 4 brique, 5 agglomere, 6 bois, 7 verre, 8 metal ;
// toit : 1 tuiles, 2 ardoises, 3 zinc/aluminium, 4 beton, 5 verre, 6 bois, 7 metal.
const MURS: Record<string, string[]> = {
  '1': ['#E6D8BC', '#DDCCAA', '#EADFC8'], '2': ['#C9A27A', '#BF9670'], '4': ['#B5573E', '#A84E36', '#C0644A'],
  '6': ['#9B7350', '#A87E58'], '7': ['#9FC3D6', '#8DB4CA'], '8': ['#B9C0C8', '#A9B3BE', '#8FA3B6'],
};
const TOITS: Record<string, string> = { '1': '#B6553A', '2': '#4A4F58', '3': '#8E959C', '4': '#8D9096', '5': '#9FC3D6', '6': '#7A5A3E', '7': '#7E8790' };
/** Les couleurs d'un batiment : ses murs, son toit, et s'il se lit comme une maison (toit de tuiles). */
function habillageDe(b: Donnees['batiments'][number], i: number, h: number): { mur: string; toit: string; maison: boolean } {
  const osmMaison = b.t === 'house' || b.t === 'detached' || b.t === 'semidetached_house' || b.t === 'terrace';
  const maison = osmMaison || (b.u === 'Résidentiel' && h < 8 && Math.abs(aire(b.p)) < 220);
  const m = (b.mm || '')[0], t = (b.mt || '')[0];
  // le beton, l'agglomere ou l'inconnu : l'enduit colore de la ville nouvelle ; les autres, leur matiere
  const mur = MURS[m] ? MURS[m][i % MURS[m].length]
    : b.u === 'Industriel' || b.u === 'Commercial et services' ? ['#C3CAD2', '#B0BAC4', '#D7DCE0'][i % 3]
    : maison ? ['#F1E7D3', '#EADCC4', '#E4D2B8'][i % 3] : ENDUITS[(i * 7) % ENDUITS.length];
  const toit = TOITS[t] || (maison ? '#B6553A' : ['#8D9096', '#7E8188', '#9A9CA2'][i % 3]);
  return { mur, toit, maison };
}

/* ------------------------------------------------------------- les gens */

/**
 * Un personnage : son corps a facettes peint dans une affiche. L'affiche fait
 * face a la camera ; le corps est tourne vers la ou il marche.
 */
// --- LES CORPS EN VRAI MAILLAGE (25/10) --------------------------------------
//
// « Remplace les personnages plats de la ville par les vrais modeles 3D animes »
// (l'auteur, apres Lagos Life). Le corps generique de la course en 3D
// (public/modeles/coureur-homme.glb, Quaternius CC0 passe par
// tools/blender/coureur_generique.py), clone par habitant, teint a son look par
// zones, pose a chaque image par `poser` (vedette-3d.ts) sur le squelette que le
// moteur releve (r.squelette3D) : la marche et la course sont celles des tubes,
// donc celles du jeu. Tant qu'il n'est pas charge, l'affiche peinte reste.
// DEUX CORPS (« surtout pas un seul corps d'homme, fais femme et homme », l'auteur), et depuis
// le 26/10 (« pourquoi je ne peux pas avoir un personnage aussi abouti ? ») des corps MakeHuman :
// vrai visage, vraie coiffure, vrais vetements (tools/blender/corps_mpfb.py). Un fichier par corps
// et par SILHOUETTE (ce que couvre la tenue) ; la tenue de garde-robe.ts en donne les couleurs.
// La deuxieme carte UV range la zone de chaque sommet ; le shader multiplie la texture (grise pour
// les pieces teintes) par la couleur de sa zone.
const gabarits = new Map<string, THREE.Object3D | null>();
/** Le corps de ce look, s'il est charge ; sinon on le demande (l'affiche reste en attendant). */
function gabaritDe(look: any): THREE.Object3D | null {
  const chemin = cheminDe(look);
  if (!gabarits.has(chemin)) {
    gabarits.set(chemin, null);
    const l = chargeurGLTF();
    const base = (import.meta as any).env?.BASE_URL || '/';
    l.loadAsync(base + chemin).then(g => gabarits.set(chemin, g.scene)).catch(() => { /* l'affiche reste */ });
  }
  return gabarits.get(chemin) || null;
}
export function corps3D(look: any, illustration?: {value:number}): { m: Modele; teinte: Teinte; cle: string; hauteur: number } | null {
  const gabarit = gabaritDe(look);
  if (!gabarit) return null;
  const copie = clonerSquelette(gabarit);
  const teinte = habiller(copie, look);
  // Liseré sur les silhouettes sans doubler le maillage ni les appels de rendu.
  // Conserver les shaders qui teignent chaque tenue et chaque zone de peau.
  copie.traverse(obj => {
    if (!(obj instanceof THREE.Mesh) || !(obj.material instanceof THREE.MeshStandardMaterial)) return;
    const mat = obj.material, compiler = mat.onBeforeCompile, cle = mat.customProgramCacheKey();
    const peint = mat.name === 'Coureur_tripo';
    mat.customProgramCacheKey = () => cle + (peint ? '-peint' : '-illustration');
    mat.onBeforeCompile = (sh, moteur) => {
      compiler.call(mat, sh, moteur);
      if(peint) lumiereDessinee(sh,illustration ?? {value:.68});
      sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
        float incidence = abs(dot(normal, normalize(vViewPosition)));
        float bord = smoothstep(.14,.265,incidence);
        float reflet = (1.-smoothstep(.24,.56,incidence))*max(0.,dot(normal,vec3(-.84,.54,0.)));
        // Aplats et lumière de contour calculés sur la normale déformée.
        float face = dot(normal,normalize(vec3(-.74,.65,.22)));
        float lumiere = .69 + .29*smoothstep(-.21,-.15,face) + .28*smoothstep(.57,.61,face);
        float jour = smoothstep(.035,.38,max(outgoingLight.g,outgoingLight.r));
        vec3 encre = vec3(.022,.012,.02) + .08*outgoingLight;
        vec3 teint = outgoingLight * lumiere * vec3(1.11,1.,.98);
        teint += jour * vec3(.8,.45,.16) * smoothstep(.32,.68,reflet);
        outgoingLight = mix(encre,teint,bord);
        #include <opaque_fragment>`);
    };
  });
  const racine = new THREE.Group();
  racine.matrixAutoUpdate = false;
  racine.add(copie);
  copie.updateMatrixWorld(true);
  const os = new Map<string, THREE.Bone>();
  copie.traverse((o: any) => { if (o.isBone) os.set(o.name, o); });
  const prof = (b: THREE.Object3D) => { let n = 0; while (b.parent) { b = b.parent; n++; } return n; };
  const ordre = [...os.values()].sort((a, b) => prof(a) - prof(b));
  const repos = new Map<THREE.Bone, THREE.Quaternion>(), reposLocal = new Map<THREE.Bone, THREE.Quaternion>();
  const inv = new THREE.Matrix4().copy(copie.matrixWorld).invert();
  for (const b of ordre) {
    repos.set(b, new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld)));
    reposLocal.set(b, b.quaternion.clone());
  }
  const bassin = os.get('pelvis')!;
  const bassinParent = new THREE.Matrix4().multiplyMatrices(inv, bassin.parent!.matrixWorld);
  const boite = new THREE.Box3().setFromObject(copie);
  return { m: { racine, os, ordre, repos, reposLocal, bassinParent } as unknown as Modele, teinte, cle: cheminDe(look), hauteur: boite.max.y - boite.min.y };
}
/** La glTF a y en haut comme la ville ; le moteur pose son coureur face a +x. */
const _T = new THREE.Matrix4(), _R = new THREE.Matrix4(), _S = new THREE.Matrix4(), _vDos = new THREE.Vector3();
/** La foulee de course en ville, en metres (le moteur avance sa phase d'un demi-tour par appui). */
const FOULEE = 2.1;
const verticalVille = new THREE.Vector3(0,1,0);
const plaqueStade = pointDuParc(.15,61);
const seuilStade = pointDuParc(.15,62);
const planEntree = new THREE.Plane().setFromNormalAndCoplanarPoint(
  new THREE.Vector3(plaqueStade[0]-seuilStade[0],0,plaqueStade[1]-seuilStade[1]).normalize(),
  new THREE.Vector3(seuilStade[0],0,seuilStade[1]),
);

/** Un inconnu en tenue de ville (les passants, les figurants des interieurs), toujours le meme pour une meme cle. */
export function lookDePassant(cle: string) {
  const C = SprinterCore as any;
  const base = C.lookFor(cle, 'divers');
  const look = C.look({ ...base, civil: true, manches: base.jersey, pantalon: [50, 52, 70] });
  look.tenue = tenueDeVilleDe(cle, look.build === 'f' ? 'f' : 'm');
  look.origine = origineDe(cle, look.skin);
  return look;
}

export function lookDuVoisin(id:VoisinId) {
  const i=QUARTIER.indexOf(id);
  const v=VOISINS[id], look=lookDePassant(id);
  look.build=v.f?'f':'m'; look.h=v.taille; look.largeur=v.largeur;
  const haut:Record<string,number[]>={sami:[235,226,196],amel:[80,163,175],luis:[29,55,90],bilal:[36,94,58],salome:[159,68,46],lucie:[125,81,143],marc:[130,127,120]};
  const base=tenueDeVilleDe(id,look.build);
  look.tenue={...base,haut:haut[id]??base.haut, bas:i%3===0?[45,68,104]:[54,49,59],couvre:{...base.couvre,mollets:'bas',avantbras:i%3?'haut':'peau'}};
  return look;
}

export class Personne {
  sprite: THREE.Sprite;
  ombre: THREE.Mesh;
  private cv = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  corps: any;
  pos = new THREE.Vector3();
  route: P2[] = [];
  dir = new THREE.Vector3(0, 0, 1);
  retrait?:P2[];
  pauseRencontre = 0;
  private dernierAppui = 0;
  private hauteurOmbre = SOL+.02;
  private dernierePose = 0;
  private transition = 0;
  private allure = '';
  private anciennePose: THREE.Quaternion[] = [];
  private marcheT = Math.random() * 6;
  private readonly souffle = this.marcheT;
  marche = false;
  /** Il court (plus vite que la marche) : la phase de foulee avance avec la distance. */
  court = false;
  /** Sa posture a l'arret (assis : postures.ts) ; null : debout. */
  pose: any = null;
  /** Couche sur le dos, a cette hauteur au-dessus du sol (le matelas, la table de soins) ; 0 : debout ou assis. */
  couche = 0;
  private dejaPeint = '';
  private m3: ReturnType<typeof corps3D> = null;
  readonly illustration = {value:.74};
  private dessine = false;
  private semelles: ReturnType<typeof chausserEnSeance> = null;
  private matricePied = new THREE.Matrix4();
  private pointPied = new THREE.Vector3();
  private scene: THREE.Object3D;
  private badge?: THREE.Sprite;

  constructor(look: any, x: number, z: number, scene: THREE.Object3D, private px = 256, private joueur = false) {
    this.cv.width = px; this.cv.height = px;
    this.c = this.cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, alphaTest: 0.08 }));
    this.sprite.center.set(0.5, 0.06);
    const h = ((look && look.h) || 1.75) * 1.25 * GRANDI;
    this.sprite.scale.set(h, h, 1);
    this.corps = { look, stride: 0, v: 0, maxSpeed: 12, fallAnim: 0, celebrate: 0, drivePitch: 0, marche: 0, marcheT: 0 };
    this.pos.set(x, 0, z);
    this.ombre = new THREE.Mesh(new THREE.CircleGeometry(0.45 * GRANDI, 20),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
    this.ombre.rotation.x = -Math.PI / 2;
    scene.add(this.sprite, this.ombre);
    this.scene = scene;
    this.placer();
  }

  elementsVisibles():THREE.Object3D[] {
    return [...(this.m3 ? [this.sprite,this.ombre,this.m3.m.racine] : [this.sprite,this.ombre]), ...(this.badge ? [this.badge] : [])];
  }
  joueurBadge(nom:string) {
    if(this.badge){this.scene.remove(this.badge);this.badge.material.map?.dispose();this.badge.material.dispose()}
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
    const c=canvas.getContext('2d')!;c.font='900 44px Outfit, sans-serif';const label=nom.slice(0,28),w=Math.min(490,c.measureText(label).width+86);
    c.fillStyle='#FFFDF4';c.beginPath();c.roundRect((512-w)/2,12,w,100,24);c.fill();
    c.fillStyle='#10B981';c.beginPath();c.arc((512-w)/2+30,62,11,0,Math.PI*2);c.fill();
    c.fillStyle='#0B2250';c.textAlign='left';c.textBaseline='middle';c.fillText(label,(512-w)/2+52,64,w-64);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    this.badge=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:true,depthWrite:false,toneMapped:false,fog:false}));
    this.badge.scale.set(2.15,.54,1);this.scene.add(this.badge);this.badge.renderOrder=1;this.placer();
  }
  enVol(y:number) {
    if(!this.m3 || !y)return;
    const racine=this.m3.m.racine;
    racine.matrix.elements[13]+=y;
    racine.matrixWorldNeedsUpdate=true;
  }
  private retirerCorps() {
    if (!this.m3) return;
    this.scene.remove(this.m3.m.racine);
    this.m3.m.racine.traverse(o => {
      if (o instanceof THREE.SkinnedMesh) o.skeleton.dispose();
      if (o instanceof THREE.Mesh) o.material.dispose();
    });
    this.m3 = null; this.semelles = null; this.dessine = false;
    this.dernierAppui=0; this.hauteurOmbre=SOL+.02;
  }

  habiller(look: any) {
    const paire = (l: any) => (l.tenue?.chaussures ?? l.shoe)?.join(',');
    const autrePaire = this.joueur && paire(this.corps.look) !== paire(look);
    this.corps.look = look; this.dejaPeint = '';
    if (!this.m3) return;
    // un autre corps ou une autre silhouette (le miroir, l'heure) : on refait le maillage a la prochaine image
    if (autrePaire || cheminDe(look) !== this.m3.cle) { this.retirerCorps(); this.sprite.visible = true; return; }
    teindre(this.m3.teinte, this.m3.m.racine, look);
  }
  placer(recalculerAppui=false) {
    // Les déplacements tournent à la cadence de l'écran. Entre deux poses
    // du squelette, conserver la hauteur du dernier appui et de son ombre.
    const appui = recalculerAppui || this.couche || this.pose ? 0 : this.dernierAppui;
    this.sprite.position.set(this.pos.x, SOL, this.pos.z);
    this.ombre.position.set(this.pos.x, this.hauteurOmbre, this.pos.z);
    if(this.badge)this.badge.position.set(this.pos.x,SOL+2.35+this.couche,this.pos.z);
    if (!this.m3) return;
    // tourne vers ou il va : +x du corps sur la direction de marche
    // a sa taille choisie : le corps est construit a 1,68 m (femme) ou 1,78 m (homme)
    const k = GRANDI * (((this.corps.look && this.corps.look.h) || 0) / this.m3.hauteur || 1);
    this.m3.m.racine.matrix.multiplyMatrices(_T.makeTranslation(this.pos.x, SOL + this.couche + appui, this.pos.z), _R.makeRotationY(Math.atan2(-this.dir.z, this.dir.x)))
      .multiply(_S.makeScale(k, k, k*(this.corps.look.largeur ?? 1)));
    // couche sur le dos : le corps bascule d'un quart de tour, le regard vers le haut, la tete derriere ses pieds
    if (this.couche) this.m3.m.racine.matrix.multiply(_R.makeRotationZ(Math.PI / 2));
    this.m3.m.racine.matrixWorldNeedsUpdate = true;
  }
  /** Le retirer de la ville (affiche, ombre, corps). */
  retirer() {
    this.scene.remove(this.sprite, this.ombre);if(this.badge){this.scene.remove(this.badge);this.badge.material.map?.dispose();this.badge.material.dispose();this.badge=undefined} this.retirerCorps();
    // sa toile de 256 px et son ombre sont a lui seul : sans ca, chaque heure qui passe en laissait en memoire
    this.tex.dispose(); this.sprite.material.dispose();
    this.ombre.geometry.dispose(); (this.ombre.material as THREE.Material).dispose();
  }

  regarder(cible:THREE.Vector3,dt:number) {
    const angle=Math.atan2(this.dir.z,this.dir.x);
    const ecart=Math.atan2(cible.z-this.pos.z,cible.x-this.pos.x)-angle;
    const cap=angle+Math.atan2(Math.sin(ecart),Math.cos(ecart))*(1-Math.exp(-5*dt));
    this.dir.set(Math.cos(cap),0,Math.sin(cap));
    this.placer();
  }

  /** Avancer le long de la route. Rend vrai a l'arrivee du dernier point. */
  avancer(dt: number, vitesse: number, route: P2[] = this.route): boolean {
    if (!route.length) { this.marche = false; return false; }
    let pas = vitesse * dt;
    this.marche = true;
    this.marcheT += dt * 7.5 * Math.min(1.6, vitesse / 4.2);
    // en courant, la foulee du moteur : un demi-tour de phase par appui
    if (this.court) { this.corps.stride = (this.corps.stride || 0) + pas * Math.PI / FOULEE; this.corps.v = vitesse; }
    while (pas > 0 && route.length) {
      const [bx, bz] = route[0];
      const dx = bx - this.pos.x, dz = bz - this.pos.z, d = Math.hypot(dx, dz);
      if (d > 1e-4) {
        const angle = Math.atan2(this.dir.z, this.dir.x), delta = Math.atan2(dz, dx) - angle;
        const cap = angle + Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-(this.joueur ? 19 : 6) * dt));
        this.dir.set(Math.cos(cap), 0, Math.sin(cap));
      }
      if (d <= pas) { this.pos.set(bx, 0, bz); route.shift(); pas -= d; }
      else { this.pos.x += dx / d * pas; this.pos.z += dz / d * pas; pas = 0; }
    }
    this.placer();
    return !route.length;
  }

  /** Repeindre l'affiche si la pose ou l'angle de vue ont change. */
  private auSol(sol: SolVille) {
    if(!this.m3 || this.couche || this.pose) return;
    const racine=this.m3.m.racine, p=this.pointPied;
    if(this.semelles?.length)racine.updateMatrixWorld(true);
    let decalage=-Infinity;
    if(this.semelles?.length) {
      for(const {peau,os,pts} of this.semelles) {
        this.matricePied.multiplyMatrices(peau.matrixWorld,peau.bindMatrixInverse).multiply(os.matrixWorld);
        // La pointe et le talon peuvent se trouver sur deux marches différentes.
        for(const q of pts) {
          p.copy(q).applyMatrix4(this.matricePied);
          decalage=Math.max(decalage,sol.hauteur(p.x,p.z)-p.y);
        }
      }
    } else {
      for(const nom of ['foot_l','foot_r','ball_l','ball_r']){
        const os=this.m3.m.os.get(nom);
        if(!os)continue;
        os.getWorldPosition(p);
        decalage=Math.max(decalage,sol.hauteur(p.x,p.z)-p.y+(nom.startsWith('foot')?.098:.047));
      }
    }
    const haut=sol.hauteur(this.pos.x,this.pos.z);
    this.hauteurOmbre=haut+.006;
    this.ombre.position.y=this.hauteurOmbre;
    if(!Number.isFinite(decalage))return;
    // En course, conserver la phase aérienne au-dessus du support.
    this.dernierAppui=Math.max(this.marche && this.court ? haut-SOL : -Infinity,decalage+.003);
    racine.matrix.elements[13]+=this.dernierAppui;
    racine.matrixWorldNeedsUpdate=true;
  }

  peindre(camera: THREE.Camera, sol?: SolVille, bond?: ReturnType<typeof POSTURES.bond>) {
    // Les squelettes animés n'ont pas de boîte de visibilité fiable. Écarter
    // les promeneurs lointains avant le calcul des os et la passe d'ombres.
    if (!this.joueur) {
      const proche = !(camera instanceof THREE.PerspectiveCamera) || this.pos.distanceToSquared(camera.position) < 110**2;
      if (this.m3) this.m3.m.racine.visible = proche;
      this.ombre.visible = proche;
      this.sprite.visible = proche && !this.m3;
      if (!proche) return;
    }
    if (!this.m3 && gabaritDe(this.corps.look)) {
      this.m3 = corps3D(this.corps.look, this.illustration);
      if (this.m3) {
        this.scene.add(this.m3.m.racine); this.sprite.visible = false; this.corps.squelette3D = true;
        // le corps porte sa vraie ombre : la tache de l'affiche ne garde qu'un contact discret au sol
        (this.ombre.material as THREE.MeshBasicMaterial).opacity = 0.10; this.ombre.scale.setScalar(0.45);
        this.placer();
      }
    }
    if (this.m3) {
      // la marche, ou la course (le moteur sprinte quand marche = 0 et v > 0), ou l'arret
      const A = SprinterApp as any, c = this.corps;
      // Attendre le chargement des deux pointes sans bloquer le déplacement.
      if (this.joueur && !this.semelles && !c.look.piedsNus) {
        this.semelles = chausserEnSeance(this.m3.m.racine.children[0], c.look);
      }
      if(this.joueur && !this.dessine){
        const racine=this.m3.m.racine;
        encrer(racine);
        this.dessine=true;
      }
      c.marche = this.marche && !this.court ? 1 : 0;
      c.marcheT = this.marcheT;
      if (!this.marche || !this.court) c.v = 0;
      c.posture = bond ?? (this.marche ? null : (this.pose || DEBOUT));   // a l'arret, debout ou assis (pas une foulee figee)
      A.personCapsules(c, 0, 0, false, false, 0);
      if (c.squelette) {
        c.squelette.mains = 'souple';
        if (!this.marche && !this.pose && !this.couche) {
          // Légère respiration, bras décalés l'un par rapport à l'autre.
          const phase=performance.now()*.00185+this.souffle;
          c.squelette.bras=c.squelette.bras.map((b:{a:number; f:number},i:number)=>{
            const amplitude=Math.sin(phase+.38*i);
            return {...b,a:b.a+.028*amplitude,f:b.f+.044*amplitude};
          });
        }
        if (this.marche && this.court) {
          // Dans l'allée, garder le coude souple au retour du bras.
          // L'angle relatif suit le balancier et évite la main sur la cuisse.
          for (const b of c.squelette.bras) {
            const flexion = 1.49 + .19*Math.sin(b.a);
            b.f = b.a + .25*(b.f-b.a) + .75*flexion;
          }
        }
        const m = this.m3.m, maintenant = performance.now();
        const allure = this.marche ? (this.court ? 'course' : 'marche') : 'arret';
        if (allure !== this.allure && this.allure && !this.pose && !this.couche) this.transition = 150;
        this.allure = allure;
        this.transition = Math.max(0, this.transition - (maintenant - this.dernierePose));
        const deltaPose = (maintenant-this.dernierePose)*.001;
        this.dernierePose = maintenant;
        if (this.transition) m.ordre.forEach((b, i) => (this.anciennePose[i] ||= new THREE.Quaternion()).copy(b.quaternion));
        poser(m, c.squelette, (!this.pose && !this.couche) || this.marche);
        if (this.transition) m.ordre.forEach((b, i) => b.quaternion.slerp(this.anciennePose[i], this.transition / 150));
        if (this.joueur || this.pos.distanceToSquared(camera.position)<18**2) repartirTorsions(m);
        if(sol) {
          this.placer(true);
          this.auSol(sol);
          if(this.joueur) {
            if(deltaPose>.25) oublierMeches(m);
            animerMeches(m, deltaPose, verticalVille);
          }
        }
      }
      return;
    }
    const a = this.pos.clone().project(camera), b = this.pos.clone().add(this.dir).project(camera);
    // LE CAP DU MOTEUR N'EST PAS UN ANGLE D'ECRAN (« le joueur marche a l'envers », l'auteur) :
    // personCapsules tourne le corps au sol puis le projette en isometrie, x du sol vers le haut
    // a gauche (-ISO_COS, -ISO_SIN), y vers le haut a droite (ISO_COS, -ISO_SIN). On inverse
    // cette projection pour que le corps regarde la ou il va a l'ecran.
    const C = (SprinterApp as any).C, p = (b.x - a.x) / C.ISO_COS, q = (b.y - a.y) / C.ISO_SIN;
    const cap = Math.atan2(p + q, q - p);
    this.corps.marche = this.marche ? 1 : 0;
    this.corps.marcheT = this.marcheT;
    const cle = `${cap.toFixed(2)}|${this.marche ? this.marcheT.toFixed(2) : 'arret'}|${this.corps.look && this.corps.look.skin}`;
    if (cle === this.dejaPeint) return;
    this.dejaPeint = cle;
    const c = this.c, px = this.px, A = SprinterApp as any;
    c.clearRect(0, 0, px, px);
    const k = px * 0.56;
    A.drawFacetFigure(c, A.personCapsules(this.corps, cap, 0, false, false, A.niveauDetail(k)), px / 2, px * 0.94, k);
    this.tex.needsUpdate = true;
  }
}

function voiture(couleur: string) {
  const g = new THREE.Group();
  const caisse = mat(couleur, { roughness: 0.35, metalness: 0.3 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 3.9), caisse); b1.position.y = 0.65;
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 2), mat('#2B3A4A', { roughness: 0.1, metalness: 0.4 })); b2.position.set(0, 1.25, -0.2);
  g.add(b1, b2);
  const roue = new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12); roue.rotateZ(Math.PI / 2);
  const mr = mat('#1A1A1A');
  for (const [x, z] of [[-0.8, -1.2], [0.8, -1.2], [-0.8, 1.2], [0.8, 1.2]]) { const r = new THREE.Mesh(roue, mr); r.position.set(x, 0.33, z); g.add(r); }
  g.traverse(o => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

/* ------------------------------------------------------------ la scene */

/** Les gens a leur taille reelle (« les proportions joueurs / decors ne sont pas bonnes », l'auteur, 25/10 :
 *  ils etaient grandis de 1,55 et mesuraient pres de 3 m a cote des voitures). La camera s'approche a la place. */
const GRANDI = 1;
/** Le niveau des trottoirs et dalles, sur lequel on marche. */
export const SOL = 0.12;
// « les deplacements sont trop lents, c'est plus rapide dans les Sims » (l'auteur, 25/10) : on presse le pas ;
// et « le personnage peut aussi courir pour aller plus vite » : la course double la vitesse
// (a taille reelle et camera rapprochee : la meme vitesse a l'ecran qu'avant, en metres d'un vrai pas)
const VITESSE = 4, VITESSE_COURSE = 8.5;
const COULEURS_AUTO = ['#C0392B', '#2E86C1', '#F4F6F7', '#1C2833', '#F1C40F', '#7D8C8E', '#27AE60', '#8E44AD', '#D35400'];
export type OptionsVille = Options;
type Options = {
  regieLocale?: boolean;
  /** Les pixels que l'ecran couvre en bas (« A faire », les boutons) : l'image remonte de la moitie, l'athlete reste au-dessus. */
  bas?: () => number;
  look: any;
  /** Ou l'on se tient (metres), ou null : devant la maison. */
  depart: P2 | null;
  ancienPlan?: boolean;
  nom: (l: Lieu) => string;
  surLieu: (l: Lieu) => void;
  surBlocage?: (l: Lieu) => void;
  surPosition?: (p: P2) => void;
  /** La ville est prete (le fichier lu, la scene construite). */
  surPret?: () => void;
  /** Le fichier de la ville n'a pas pu etre lu (reseau) : proposer de reessayer. */
  surErreur?: () => void;
  /** Un adulte : son appartement a la place de la maison, ses parents chez eux. */
  adulte?: boolean;
  /** On a touche quelqu'un (gens.ts). */
  surPersonne?: (id: string) => void;
  /** La personne la plus proche, a portee de voix (ou null) : le bouton « Parler » de l'ecran. */
  surProche?: (id: string | null) => void;
  surRegard?: (id: VoisinId | null) => void;
  surCap?: (angle: number, metres: number, x?: number, y?: number, largeur?: number) => boolean;
};

/** Une personne du jeu dans la ville : ou elle est, a quoi elle ressemble. */
export type Habitant = { id: string; nom: string; lieu: Lieu; look: any };

/** Ce que l'ecran de la carriere demande a une ville, en 3D (Ville) ou sans (ville-legere.ts, VilleLegere). */
export type VueVille = Pick<Ville, 'position' | 'porte' | 'distance' | 'filerA' | 'allerA' | 'enMarche' | 'metresCourus' | 'metresParcourus' | 'heure' | 'gens'
  | 'metresTrajet' | 'itineraire' | 'guider' | 'habiller' | 'pause' | 'courir' | 'changerDeVue' | 'tourner' | 'joystick' | 'suivreCamera' | 'detruire'>;

export class Ville {
  private rendu: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 0.1, 800);
  // LA CAMERA DERRIERE LE JOUEUR (« Eyes » de Lagos Life, l'auteur, 25/10) : en perspective,
  // a hauteur d'epaule, elle suit la direction de marche en douceur. `vue` choisit la camera.
  private dos = new THREE.PerspectiveCamera(58, 1, 0.1, 375);
  private vue: 'dessus' | 'derriere' = 'dessus';
  private auSol = false;
  private capDos = 0;
  private regard = 0;
  /** Le joystick de l'ecran : direction (x a droite, y vers le haut de l'ecran), force 0..1. */
  private joy: { x: number; y: number } | null = null;
  private profil = profilGraphique();
  private voute = cielVivant(this.scene);
  private meteo=intemperies(this.scene,this.profil.niveau);
  private soleil = new THREE.DirectionalLight('#FFF1D6', 2.4);
  private ciel = new THREE.HemisphereLight('#E4F0FF', '#6E8A5A', 1.25);
  private lampe = mat('#FFF4D2', { emissive: '#FFE6A0', emissiveIntensity: 0.7 });
  private horloge=new HorlogeVisuelle();
  private grisPluie=new THREE.Color(0x91a7bc);
  private saisons?:ReturnType<typeof teinterParc>;
  private air?:ReturnType<typeof particules>;
  private lumiereParvis = new THREE.PointLight(0xffc475,0,18,1.6);
  private directionSoleil=new THREE.Vector3(63,81,98);
  private halos?: ReturnType<typeof mobilier>;
  private vitresQuartiers?: THREE.MeshStandardMaterial;
  private murs: THREE.MeshStandardMaterial | null = null;
  private monde = new THREE.Group();
  private pietons!: Reseau;
  private terrain!: Terrain;
  private manuel = false;
  affichage?: AffichageVille;
  private initialiserDos = true;
  /** LA CAMERA SUIT LE JOYSTICK (24/12/2026), sauf si le joueur la prefere libre ; le doigt sur l'ecran passe toujours devant. */
  private suivi = true;
  private repriseSuivi = 0;      // le doigt vient de tourner la camera : elle attend avant de suivre a nouveau (secondes)
  private lacet = 0;             // vitesse de rotation, lissee (radians par seconde)
  private allure = 0;            // vitesse du joueur au joystick, lissee (metres par seconde)
  private devantPorte: Lieu | null = null;
  suivreCamera(oui: boolean) { this.suivi = oui; this.lacet = 0; }
  private rues:Donnees['routes']=[];
  private distants=new Map<string,{p:Personne;x:number;z:number;cap:number}>();
  etatRue(){const p=this.moi;return p?{x:p.pos.x,z:p.pos.z,cap:Math.atan2(p.dir.z,p.dir.x)}:null}
  joueursRue(liste:ReadonlyArray<{nom:string;x:number;z:number;cap:number;style:number;look?:any}>){
    const moi=this.moi;if(!moi)return;
    const proches=[...liste].sort((a,b)=>Math.hypot(a.x-moi.pos.x,a.z-moi.pos.z)-Math.hypot(b.x-moi.pos.x,b.z-moi.pos.z)).slice(0,8);
    const gardes=new Set<string>();
    for(const j of proches){const cle='live'+j.style;gardes.add(j.nom);let d=this.distants.get(j.nom);
      if(!d){const p=new Personne(j.look??lookDePassant(cle),j.x,j.z,this.scene,192);p.joueurBadge(j.nom);d={p,x:j.x,z:j.z,cap:j.cap};this.distants.set(j.nom,d)}
      d.x=j.x;d.z=j.z;d.cap=j.cap;
    }
    for(const [nom,d] of this.distants)if(!gardes.has(nom)){d.p.retirer();this.distants.delete(nom)}
  }
  ouvrirRue(id:VoisinId | {nom:string;style:number}) {
    const moi=this.moi, rival=typeof id==='string'?this.passants[QUARTIER.indexOf(id)]:undefined;
    const look=typeof id==='string'?rival?.corps.look:lookDePassant('live'+id.style);
    if(!moi || !look)throw new Error('Duel indisponible');
    const axe=ligneDroite(this.rues,[moi.pos.x,moi.pos.z]);
    if(!axe)throw new Error('Aucune ligne droite');
    // La ville conserve ses positions, ses modèles et son contexte WebGL.
    // Les deux instances de course empruntent les mêmes gabarits déjà chargés.
    const personnes=[moi,rival].map((p,i)=>{
      const copie=new Personne(i?look!:p!.corps.look,axe.x,axe.z,this.scene,192,!i);
      if(p)copie.illustration.value=p.illustration.value;
      Object.assign(copie.corps,{allure:1,d:0,maxSpeed:10,cadenceLancee:i===0});
      return copie;
    });
    const caches:THREE.Object3D[]=[this.chevrons,...this.roulent.map(r=>r.v)];
    for(const p of [moi,...this.passants,...Array.from(this.habitants.values(),h=>h.p),...Array.from(this.distants.values(),d=>d.p)])caches.push(...p.elementsVisibles());
    const visibles=caches.filter(o=>o.visible);
    visibles.forEach(o=>o.visible=false);
    this.fenetre.set(-1e3,-1e3,0,0);
    let dernier=performance.now();
    return {
      axe,personnes,scene:this.scene,sol:this.solVille,
      aspect:()=>this.rendu.domElement.width/Math.max(1,this.rendu.domElement.height),
      afficher:(cam:THREE.Camera,centre:THREE.Vector3)=>{
        const t=performance.now();
        this.eclairer(Math.min(.05,(t-dernier)*.001),t,centre);
        dernier=t;
        this.soleil.position.copy(centre).add(this.directionSoleil);
        this.soleil.target.position.copy(centre);
        this.voute.animer(t,true);
        this.rendu.render(this.scene,cam);
      },
      fermer:()=>{
        personnes.forEach(p=>p.retirer());
        visibles.forEach(o=>o.visible=true);
        if(!this.arrete)this.dessinerVille(moi,0,performance.now());
      }
    };
  }
  private chaussee!: Reseau;
  private portes = {} as Record<Lieu, P2>;
  private moi: Personne | null = null;
  private passants: Personne[] = [];
  private tours = new Map<Personne,NonNullable<ReturnType<typeof tourDuVoisin>>>();
  private compagnon?: VoisinId;
  accompagner(id?: VoisinId) { this.compagnon = id; }
  private suivrePassant(p:Personne, moi:Personne, dt:number) {
    const {x,z}=moi.pos, d=p.pos.distanceTo(moi.pos);
    const cible=this.terrain.proche([x-1.24*moi.dir.z-.35*moi.dir.x,z+1.24*moi.dir.x-.35*moi.dir.z],2);
    if(!cible)return;
    const dx=cible[0]-p.pos.x,dz=cible[1]-p.pos.z;
    const distance=Math.hypot(dx,dz);
    p.court=moi.court&&moi.marche;
    p.route=[];
    if(d>7){p.pos.set(cible[0],0,cible[1]);p.placer()}
    else if(distance>.14){
      const k=Math.min(1,(p.court?9.5:5)*dt/distance);
      p.route=[this.terrain.pas(p.pos.x,p.pos.z,dx*k,dz*k)];
    }
    p.avancer(dt,p.court?9.5:5);
  }
  private rencontre(p:Personne, moi:Personne, rang:number, dt:number) {
    const d=p.pos.distanceTo(moi.pos);
    // Anticiper d'environ une seconde, y compris au sprint.
    const approche=moi.marche ? (moi.court ? VITESSE_COURSE : VITESSE) : 3.35;
    if(d>approche+.35) {
      p.retrait=undefined;
      p.pauseRencontre=0;
      return false;
    }
    if(moi.marche && p.pauseRencontre!==0) {
      p.retrait=undefined;
      p.pauseRencontre=0;
    }
    if(moi.marche && !p.retrait && d<approche) {
      p.retrait=laisserPasser(p.pos,moi.pos,moi.dir,this.terrain,rang);
    }
    if(!moi.marche && !p.retrait && !p.pauseRencontre && d<3.35) {
      const voisins=[...this.passants,...Array.from(this.habitants.values(),h=>h.p)];
      p.retrait=espaceDeDiscussion(p,moi.pos,this.capDos,voisins,this.terrain,rang);
      // Une courte pause si la personne s'écarte ou croise le regard du joueur.
      if(p.retrait)p.pauseRencontre=1.6+.15*(rang%4);
      else if(this.vue==='derriere' && regardsCroises(moi.pos,this.capDos,p.pos,p.dir) &&
        this.terrain.direct([moi.pos.x,moi.pos.z],[p.pos.x,p.pos.z]))p.pauseRencontre=3.5;
    }
    if(!p.retrait && p.pauseRencontre<=0 && d<2.6 && p.route.length) {
      // Sauter un point de passage occupé sans effacer le reste du trajet.
      const [x,z]=p.route[0];
      if(Math.hypot(x-moi.pos.x,z-moi.pos.z)<1.15) {
        p.route.shift();
        p.marche=false;
        return true;
      }
      const detour=contourner(p.pos,p.route[0],moi.pos,this.terrain);
      if(!detour) { p.marche=false; return true; }
      if(detour.length)p.retrait=detour;
    }
    if(p.retrait) {
      const [x,z]=p.retrait[p.retrait.length-1];
      const reste=Math.hypot(x-p.pos.x,z-p.pos.z);
      const urgence=moi.marche && moi.court && p.pauseRencontre===0;
      const vitesse=urgence ? Math.max(1.45,Math.min(2.45,reste*VITESSE_COURSE/Math.max(.5,d))) :
        p.pauseRencontre>0 ? Math.min(1.45,.35+reste*2.7) : 1.45;
      if(p.avancer(dt,vitesse,p.retrait))p.retrait=undefined;
      return true;
    }
    if(p.pauseRencontre<=0)return false;
    p.pauseRencontre-=dt;
    if(p.pauseRencontre<=0)p.pauseRencontre=-1;
    p.marche=false;
    p.regarder(moi.pos,dt);
    return true;
  }
  /** Les gens du jeu (gens.ts) presents en ce moment, et leur etiquette. */
  private habitants = new Map<string, { p: Personne; lieu: Lieu; el: HTMLDivElement; flane: number }>();
  private roulent: { v: THREE.Group; route: P2[]; dir: THREE.Vector3 }[] = [];
  private solVille = new SolVille();
  private entreesVille: Partial<Record<Lieu,EntreeVille>> = {};
  private facePorte(l:Lieu) {
    const e=this.entreesVille[l];
    const cible = l === 'stade' ? cibleTribune : e?.mur;
    if (!this.moi || !cible) return;
    const dx = cible[0] - this.moi.pos.x, dz = cible[1] - this.moi.pos.z;
    this.moi.dir.set(dx,0,dz).normalize();
    this.capDos=Math.atan2(dz,dx);
    this.initialiserDos=true;
    this.devantPorte=l;
  }
  /** En sortant d'un lieu, regarder la rue : face a la porte, pousser le joystick vers le haut ne menait nulle part. */
  private dosALaPorte() {
    const l=this.devantPorte;
    this.devantPorte=null;
    if (!this.moi || !l || !this.portes[l] || this.distance(l)>1.5) return;
    this.facePorte(l);
    this.devantPorte=null;
    this.moi.dir.negate();
    this.capDos=Math.atan2(this.moi.dir.z,this.moi.dir.x);
    this.moi.placer();
  }
  private cible = new THREE.Vector3();
  private fenetre = new THREE.Vector4();
  private lieuVise: Lieu | null = null;
  /**
   * LE LIEU DU GUIDE (24/11, l'auteur : « en ville on se perd, on ne sait pas quoi faire, où ni comment ») : son
   * enseigne passe en or, et une fleche au bord de l'ecran montre ou il est quand il sort du cadre.
   */
  private guideLieu: Lieu | null = null;
  private fleche: HTMLDivElement | null = null;
  private azimut = Math.PI / 4;
  private azimutVise = Math.PI / 4;
  private zoom = 1;
  private etiquettes: { l: Lieu; el: HTMLButtonElement; p: THREE.Vector3 }[] = [];
  private marque: THREE.Mesh;
  private chevrons: THREE.InstancedMesh;
  private id = 0;
  private dernier = 0;
  private touches = new Set<string>();
  private plafond = 2;
  /** Courir par defaut (le bouton du tableau de bord), et les metres courus depuis la derniere lecture. */
  private enCourse = false; private metres = 0; private distanceParcourue = 0;
  private dernierAppui = 0;
  private libererParc?: () => void;
  private arrete = false;
  private enPause = false;
  private construite = false;
  private lent = 0;
  private pointeurs = new Map<number, { x: number; y: number }>();
  private pince = 0;
  private bouge = false;
  private glisse0: { x: number; y: number } | null = null;

  constructor(private hote: HTMLElement, private o: Options) {
    const cv = document.createElement('canvas');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none;display:block';
    this.rendu = new THREE.WebGLRenderer({ canvas: cv, antialias: this.profil.lissage, powerPreference: this.profil.lissage ? 'high-performance' : 'default' });
    hote.appendChild(cv);
    brancherKTX2(this.rendu);
    this.rendu.outputColorSpace = THREE.SRGBColorSpace;
    this.rendu.toneMapping = THREE.ACESFilmicToneMapping;
    this.rendu.toneMappingExposure = 1.05;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.background = new THREE.Color('#A9D3F0');
    this.scene.fog = new THREE.Fog('#BFDDF3', 270, 480);
    this.scene.add(this.ciel);
    this.soleil.castShadow = true;
    const carte = this.profil.ombres;
    this.soleil.shadow.mapSize.set(carte, carte);
    const sc = this.soleil.shadow.camera;
    sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 1; sc.far = 300;
    this.soleil.shadow.bias = -0.0004; this.soleil.shadow.normalBias = 0.04;
    this.scene.add(this.soleil, this.soleil.target, this.monde);

    this.marque = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 32),
      new THREE.MeshBasicMaterial({ color: '#ffcb36', transparent: true, opacity: 0.85, depthWrite: false }));
    this.marque.rotation.x = -Math.PI / 2; this.marque.visible = false;
    this.scene.add(this.marque);
    // Trois chevrons au sol suivent les segments du trajet réellement calculé.
    const forme = new THREE.Shape();
    forme.moveTo(-.47,-.22);
    for (const [x,y] of [[0,.09],[.47,-.22],[.47,-.02],[0,.32],[-.47,-.02]]) forme.lineTo(x,y);
    this.chevrons = new THREE.InstancedMesh(new THREE.ShapeGeometry(forme).rotateX(-Math.PI/2),
      new THREE.MeshBasicMaterial({ color: '#ffce32', transparent: true, opacity: .94, toneMapped: false, depthWrite: false }), 3);
    this.chevrons.frustumCulled = false;
    this.chevrons.visible = false;
    this.scene.add(this.chevrons);

    const credit = document.createElement('div');
    credit.textContent = '© contributeurs OpenStreetMap · IGN BD TOPO';
    credit.style.cssText = 'position:absolute;right:6px;bottom:calc(var(--bas-ville,0px) + 4px);font:10px system-ui;color:#0B2250;text-shadow:0 0 3px #fff,0 0 3px #fff;pointer-events:none;z-index:2';
    hote.appendChild(credit);

    this.redimensionner();
    cv.addEventListener('pointerdown', this.appui);
    cv.addEventListener('pointermove', this.glisse);
    cv.addEventListener('pointerup', this.lache);
    cv.addEventListener('pointercancel', this.lache);
    cv.addEventListener('wheel', this.molette, { passive: false });
    window.addEventListener('keydown', this.clavier);
    window.addEventListener('blur', this.stop);
    window.addEventListener('keyup', this.relache);
    window.addEventListener('resize', this.redimensionner);

    chargerVille().then((d: Donnees) => {
      if (this.arrete) return;
      this.construire(d);
      this.saisons=teinterParc(this.monde);
      this.air=particules(this.scene);
      this.lumiereParvis.position.set(plaqueStade[0],3.7,plaqueStade[1]);
      this.scene.add(this.lumiereParvis);
      this.construite = true;
      this.guider(this.guideLieu);
      this.o.surPret?.();
      if (!this.enPause) this.id = requestAnimationFrame(this.boucle);
    }).catch(e => { if (!this.arrete) { console.error(e); this.o.surErreur?.(); } });
  }

  detruire() {
    this.arrete = true;
    this.affichage?.fermer();
    this.libererParc?.();
    this.air?.dispose();
    this.meteo.dispose();
    this.voute.dispose();
    cancelAnimationFrame(this.id);
    window.removeEventListener('keydown', this.clavier);
    window.removeEventListener('blur', this.stop);
    window.removeEventListener('keyup', this.relache);
    window.removeEventListener('resize', this.redimensionner);
    this.scene.traverse(o => {
      const m = o as THREE.Mesh;
      if (m instanceof THREE.InstancedMesh) m.dispose();
      if (m instanceof THREE.SkinnedMesh) m.skeleton.dispose();
      if (m.geometry) m.geometry.dispose();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      for (const x of Array.isArray(mm) ? mm : mm ? [mm] : []) { const t = (x as THREE.MeshStandardMaterial).map; if (t) t.dispose(); x.dispose(); }
    });
    this.soleil.shadow.dispose();
    this.rendu.dispose();
    // (le contexte rendu tout de suite, pas au ramasse-miettes : sur un telephone de moins de 2 Go, la ville et les
    // pieces s'ajoutaient sinon aux autres contextes vivants — la toile est neuve a chaque Ville, rien ne la reprend)
    this.rendu.forceContextLoss();
    this.hote.innerHTML = '';
  }

  habiller(look: any) { this.moi?.habiller(look); }

  // Copier les seules données de déplacement, jamais les ressources du contexte WebGL.
  memoriserVue() {
    const cap = this.capDos, regard = this.regard, azimut = this.azimut, zoom = this.zoom;
    const route = this.moi?.route.slice() ?? [], vise = this.lieuVise;
    const direction = this.moi?.dir.clone();
    return (v: Ville) => {
      if (!v.moi) return;
      if (direction) v.moi.dir.copy(direction);
      v.capDos = cap; v.regard = regard; v.azimut = v.azimutVise = azimut; v.zoom = zoom;
      v.initialiserDos = true;
      v.redimensionner();
      if (route.length) {
        v.moi.route = route; v.lieuVise = vise;
        v.montrerMarque(route[route.length - 1]);
      }
    };
  }
  /**
   * Figer la ville (un lieu, une piece, le telephone, une seance par-dessus) :
   * plus d'entrees, et plus de rendu — la boucle s'arrete, sinon une piece
   * ouverte faisait deux rendus 3D par image. La derniere image reste a l'ecran.
   */
  pause(oui: boolean) {
    this.enPause = oui;
    if (oui) this.stop();
    if (oui) { cancelAnimationFrame(this.id); this.id = 0; }
    else if (!this.id && this.construite && !this.arrete) { this.dosALaPorte(); this.dernier = 0; this.id = requestAnimationFrame(this.boucle); }
  }
  private stop = () => {
    this.touches.clear(); this.pointeurs.clear(); this.joy = null; this.lacet = 0; this.allure = 0;
    this.manuel = false; this.lieuVise = null; this.marque.visible = false;
    if (this.moi) {
      this.moi.route = []; this.moi.court = this.enCourse; this.moi.marche = false;
      this.o.surPosition?.([this.moi.pos.x, this.moi.pos.z]);
    }
  };
  /** Vue du parc depuis l'est de Val-de-Reuil. La position de l'athlète reste inchangée. */
  panoramaParc(angle:number) {
    // Depuis la ville, garder le terrain annexe et les courts dans le cadre
    // même en portrait. Un plan proche adapté évite le scintillement des tracés.
    // En portrait, suivre davantage la longueur du complexe depuis le sud-est.
    angle += 1.04 * THREE.MathUtils.smoothstep(1 - this.dos.aspect, 0, .54);
    const r = reculVueParc(this.dos.aspect, angle);
    const cam = new THREE.PerspectiveCamera(champVueParc, this.dos.aspect, 12, Math.max(1800, r * 2.8));
    cam.position.set(cibleParc[0] + r*Math.cos(angle), penteVueParc*r, cibleParc[2] + r*Math.sin(angle));
    cam.lookAt(...cibleParc);
    const fog=this.scene.fog;
    this.scene.fog=new THREE.Fog((fog as THREE.Fog).color, r*1.28+104, r*1.58+284);
    this.fenetre.set(-1e3,-1e3,0,0);
    this.voute.animer(performance.now(), false);
    this.rendu.render(this.scene,cam);
    this.scene.fog=fog;
  }

  private pivoter(angle: number) {
    if (this.vue === 'derriere') this.capDos += angle;
    else this.azimutVise += angle;
    this.repriseSuivi = 1.2; this.lacet = 0;
  }
  tourner(sens: 1 | -1) { this.pivoter(sens * Math.PI / 2); }
  /** La camera active : la vue de dessus, ou derriere le joueur. */
  private get cam(): THREE.Camera { return this.vue === 'derriere' ? this.dos : this.camera; }
  /** Les deux vues à hauteur de rue partagent orientation et commandes. */
  changerDeVue(mode: 'dessus' | 'derriere' | 'rue') {
    this.auSol = mode === 'rue';
    const v = mode === 'dessus' ? mode : 'derriere';
    const brume = this.scene.fog as THREE.Fog;
    brume.near = v === 'dessus' ? 270 : 18; brume.far = v === 'dessus' ? 480 : 250;
    this.vue = v; this.lacet = 0; this.initialiserDos = true;
    if (v === 'derriere' && this.moi && mode !== 'rue') this.capDos = Math.atan2(this.moi.dir.z, this.moi.dir.x);
  }
  /** Le joystick : x a droite, y vers le haut de l'ecran, dans [-1, 1]. On marche, puis on court en poussant plus loin. */
  joystick(x: number, y: number) {
    const f = Math.hypot(x, y);
    if (this.enPause) return;
    if (f < 0.1) { if (this.joy && !this.touches.size) this.stop(); this.joy = null; return; }
    this.joy = { x, y };
    this.lieuVise = null; this.marque.visible = false;
    if (!this.moi) return;
    this.moi.route = [];
    // (deux seuils : au bord de la course, le pouce qui tremble ne fait pas alterner marche et course)
    this.moi.court = this.enCourse || f > (this.moi.court ? 0.72 : 0.82);
  }
  zoomer(f: number) { this.zoom = Math.min(2.4, Math.max(0.35, this.zoom * f)); this.redimensionner(); }

  /**
   * L'heure qu'il est (minutes depuis minuit) : le soleil se leve et se
   * couche, le ciel passe du bleu au rose puis a la nuit, les lampadaires
   * s'allument.
   */
  heure(heure:number,semaine=34,jour=0) {
    this.horloge.viser({heure,semaine,jour});
    this.meteo.viser({heure,semaine,jour});
  }

  private eclairer(dt:number,t:number,point:THREE.Vector3) {
    const date=this.horloge.avancer(dt);
    if(!date)return;
    const brume=this.scene.fog as THREE.Fog;
    const l=ambiance(date,this.voute,brume,this.soleil,this.ciel);
    const couvert=this.meteo.animer(point,t,dt,l.jour,this.vue==='derriere');
    this.voute.couvrir(couvert);
    this.soleil.intensity*=1-.62*couvert;
    this.ciel.intensity*=1-.12*couvert;
    brume.color.lerp(this.grisPluie,couvert*l.jour*.52);
    if(this.vue==='derriere')brume.far=250-140*couvert;
    (this.scene.background as THREE.Color).copy(brume.color);
    this.saisons?.(date);
    this.air?.animer(date,point,t,dt,this.vue==='derriere');
    this.directionSoleil.set(l.x,Math.max(.26,l.haut),l.z).setLength(144);
    this.lampe.emissiveIntensity=.15+l.nuit*2.35;
    this.halos?.(l.nuit);
    this.lumiereParvis.intensity=46*l.nuit;
    if(this.vitresQuartiers)this.vitresQuartiers.emissiveIntensity=2.85*l.nuit;
    if(this.murs)this.murs.emissiveIntensity=l.nuit*.86;
    this.rendu.toneMappingExposure=.92+.13*l.jour;
  }

  /**
   * Qui est ou, maintenant (gens.ts, ouEst). Les absents s'effacent ; un
   * nouveau venu apparait pres de la porte de son lieu ; celui qui change de
   * lieu y est deja (on ne le suit pas a travers la ville).
   */
  gens(liste: Habitant[]) {
    if (!this.moi) return;
    const vus = new Set(liste.map(h => h.id));
    for (const [id, h] of this.habitants) {
      if (vus.has(id)) continue;
      h.p.retirer(); h.el.remove(); this.habitants.delete(id);
    }
    liste.forEach((h, i) => {
      // shortcut: une ville batie pour un mineur n'a pas de porte « parents » ; si l'athlete
      // passe adulte en cours de visite, ses parents n'apparaissent qu'a la reouverture
      if (!this.portes[h.lieu]) return;
      const [x, z] = this.portes[h.lieu];
      const ici = this.habitants.get(h.id);
      if (ici && ici.lieu === h.lieu) return;
      // autour de la porte, chacun a sa place : on ne s'empile pas
      const a = (i * 2.4) % (Math.PI * 2), r = 2.6 + (i % 3) * 0.9;
      const [px,pz] = this.terrain.proche([x + Math.cos(a)*r, z + Math.sin(a)*r],5) || [x,z];
      if (ici) { ici.p.pos.set(px, 0, pz); ici.p.route = []; ici.p.placer(); ici.lieu = h.lieu; return; }
      const p = new Personne(h.look, px, pz, this.scene, 200);
      const el = document.createElement('div');
      el.textContent = h.nom;
      el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;white-space:nowrap;z-index:1;'
        + 'padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.92);color:#0F2A1E;font:800 10px system-ui,sans-serif;'
        + 'box-shadow:0 2px 6px rgba(0,0,0,.25)';
      el.addEventListener('click', ev => { ev.stopPropagation(); if (!this.enPause) this.o.surPersonne?.(h.id); });
      this.hote.appendChild(el);
      this.habitants.set(h.id, { p, lieu: h.lieu, el, flane: Math.random() * 4 });
    });
  }

  metresTrajet(l: Lieu, route = this.itineraire(l)) {
    return longueur(this.position(), route, this.distance(l));
  }

  itineraire(l: Lieu): P2[] {
    const p = this.position();
    return p && this.portes[l] ? trajetVers(this.terrain, p, l, this.portes[l]) : [];
  }

  /** Marcher jusqu'a un lieu (le chemin par les rues). */
  allerA(l: Lieu) {
    if (!this.moi || !this.portes[l]) return;
    const courir = this.moi.court;
    this.stop(); this.moi.court = courir;
    // deja devant la porte : on entre, sans marcher sur place
    if (!balade(l) && this.portes[l] && Math.hypot(this.portes[l][0] - this.moi.pos.x, this.portes[l][1] - this.moi.pos.z) < 4) {
      this.moi.route = []; this.lieuVise = null; this.marque.visible = false; this.o.surLieu(l); return;
    }
    const r = this.itineraire(l);
    if (!r.length) { this.o.surBlocage?.(l); return; }
    this.moi.route = r;
    this.lieuVise = l;
    this.montrerMarque(this.portes[l]);
  }

  /** Arrivée en bus ou à vélo, sans survol ni interaction différée. */
  filerA(l: Lieu) {
    if (!this.moi) return;
    if (!this.portes[l]) return;
    this.stop(); this.initialiserDos = true;
    const [x, z] = this.portes[l];
    this.cible.set(x, 0, z);
    this.moi.route = []; this.moi.pos.set(x, 0, z); this.facePorte(l); this.moi.placer();
    this.marque.visible = false; this.lieuVise = null;
    this.o.surPosition?.([x, z]);
    // Le panneau d'arrivée met en pause la boucle. Montrer d'abord la destination.
    this.dessinerVille(this.moi, 0, performance.now());
    this.o.surLieu(l);
  }

  /** Visite de repérage, sans gérer une carrière ni sauvegarder une position. */
  reperer(x:number,z:number,versX:number,versZ:number,regard=0) {
    if(!this.o.regieLocale || !this.moi)return;
    const pos=this.terrain.proche([x,z]); if(!pos)return;
    this.stop();
    this.regard=regard;
    this.moi.pos.set(pos[0],0,pos[1]);
    this.moi.dir.set(versX-pos[0],0,versZ-pos[1]).normalize();
    this.moi.placer();this.cible.copy(this.moi.pos);
    this.changerDeVue('derriere');
  }

  /** Ou se tient le joueur (metres), ou null avant que la ville soit prete. */
  position(): P2 | null { return this.moi ? [this.moi.pos.x, this.moi.pos.z] : null; }

  /** Le joueur est-il en chemin ? (l'horloge ralentit pendant les trajets) */
  enMarche() { return !!this.moi && (this.manuel || this.moi.route.length > 0); }
  /** LA SONDE DE FLUIDITE (?mesure=1) : les temps d'image en millisecondes, tant qu'elle ecoute. */
  private sonde: number[] | null = null;
  ecouter(oui: boolean) { this.sonde = oui ? [] : null; }
  temps() { return this.sonde ? this.sonde.slice() : []; }
  /** Ce que l'appareil dit de lui : puce graphique, resolution, ombres, corps 3D charges. */
  appareil() {
    const gl = this.rendu.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      gpu: ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : 'inconnu',
      pixels: `${this.rendu.domElement.width}×${this.rendu.domElement.height}`,
      profil: this.profil.niveau, dpr: this.rendu.getPixelRatio(), ombres: this.rendu.shadowMap.enabled,
      corps3d: [this.moi, ...this.passants].filter(p => p && (p as any).m3).length,
    };
  }
  /** Le bouton « Courir » : tous les trajets a pied se font en courant. */
  courir(oui: boolean) { this.enCourse = oui; if (this.moi) this.moi.court = oui; }
  /** Les metres courus depuis la derniere lecture (ils coutent de l'energie, CarriereAthlete). */
  metresParcourus() { const m = this.distanceParcourue; this.distanceParcourue = 0; return m; }
  metresCourus() { const m = this.metres; this.metres = 0; return m; }
  porte(l: Lieu): P2 | null { return this.portes[l] || null; }
  /** Le lieu que le guide conseille (ou aucun) : enseigne en or, fleche au bord de l'ecran s'il est hors du cadre. */
  guider(l: Lieu | null) {
    // pas de sortie anticipee : appele avant la construction, il doit repeindre les enseignes une fois pretes
    this.guideLieu = l;
    this.etiquettes.sort((a, b) => Number(b.l === l) - Number(a.l === l));
    for (const e of this.etiquettes) {
      const vise = e.l === l;
      e.el.style.background = vise ? '#FFCE3D' : 'rgba(16,35,69,.9)';
      e.el.style.borderColor = vise ? '#fff2ae' : 'rgba(255,255,255,.48)';
      e.el.style.color = vise ? '#111' : '#fff';
      e.el.style.zIndex = vise ? '2' : '1';
      e.el.style.fontSize = vise ? '13px' : '11px';
    }
  }

  /** La distance a pied jusqu'a un lieu, a vol d'oiseau, en metres. */
  distance(l: Lieu): number {
    if (!this.moi || !this.portes[l]) return 0;
    return Math.hypot(this.portes[l][0] - this.moi.pos.x, this.portes[l][1] - this.moi.pos.z);
  }

  /* --------------------------------------------------------- la construction */

  private construire(d: Donnees) {
    const [lat0, lon0] = d.origine;
    const KX = Math.cos(lat0 * Math.PI / 180) * 111320, KZ = 110540;
    const xz = (ll: P2): P2 => [(ll[1] - lon0) * KX, -(ll[0] - lat0) * KZ];
    const g = this.monde;
    const { terrain, positionInitiale, pietons, portes, entreesVille, arbres, bancs, lampes, garees, reperes } = planVille(d, !!this.o.adulte);
    this.entreesVille=entreesVille;
    this.terrain = terrain;
    this.donneesEau = d.eau;

    // la terre, les champs et les pelouses
    const gazon = saisonnier(surface('pelouse'),'herbe'), herbe = gazon.clone();
    herbe.repeat.set(800,840); herbe.needsUpdate = true;
    const fond = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4200), mat('#82b960', {map:herbe}));
    fond.rotation.x = -Math.PI / 2; fond.position.y = -0.05; fond.receiveShadow = true; g.add(fond);
    // Parvis minéraux et continuité de la dalle piétonne.
    const dalle = new Tampon();
    for(const r of d.routes){
      if(r.n==='Rue Grande' && r.l[0][0]<560) ruban(dalle,r.l,13,0,.22,true);
    }
    for (const {mur:[x,z],angle} of Object.values(entreesVille)) {
      const nx=Math.sin(angle),nz=Math.cos(angle);
      ruban(dalle,[[x,z],[x+nx*5,z+nz*5]],3.8,0,.22,true);
    }
    // Stabilisé clair au pied des bancs et devant le portail de l'école.
    for(const place of [
      [[-243,-208.8],[-208,-214.6],[-206,-212],[-239,-206.3]],
      [[-225,-250.5],[-214,-256],[-211,-248.7],[-221,-245.4]],
      [[-151,70],[-116,49],[-97,79],[-124,94],[-148,84]],
      [[390,-114],[429,-135],[435,-121],[397,-101]],
      [[256,-76],[312,-101],[342,-91],[315,-65],[268,-57]],
      [[941,-398],[978,-419],[997,-381],[959,-361]],
      [[-152,-44],[-157,-43],[-167,-40],[-158,-22],[-144,-33]],
      [[-64,354],[28,307],[45,334],[-46,378]],
    ] as P2[][])aplat(dalle,place,0,.22);
    this.poser(dalle,this.meteo.surface(mat('#d6cbb9',{map:surface('pavage')})),false,true,.052);
    const COUL: Record<string, string> = { herbe: '#7CB866', bois: '#4F8A45', terrain: '#5FA65A', jeux: '#D9C49B', champ: '#C9C27A', ecole: '#B9C9A4', dalle: '#CFC9BD' };
    const verts: Record<string, Tampon> = {};
    // Sillons suffisamment larges pour rester visibles dans la vue d'ensemble.
    const moisson = toile(512,512,c=>{
      c.fillStyle='#b9a67d'; c.fillRect(0,0,512,512);
      for(let j=0;j<512;j+=4){
        c.fillStyle=j%64<8?'#76694850':'#f1dea038';
        c.fillRect(0,j,512,1.8);
        for(let i=0;i<512;i+=8){
          c.fillStyle=((i*3+j*5)%37<19)?'#91703422':'#f5dfb024';
          c.fillRect(i,j,8,4);
        }
      }
    });
    moisson.rotation = Math.PI / 3;
    for (const v of d.vert) aplat(verts[v.k] ||= new Tampon(), v.p, 0, v.k==='champ' ? 1/184 : .2);
    for (const [k, t] of Object.entries(verts)) this.poser(t, k==='champ'?mat('#ffffff',{map:moisson}):mat(COUL[k] || '#7CB866',{map:gazon}), false, true, k === 'terrain' || k === 'jeux' ? 0.025 : 0.01);
    const parking = new Tampon(); for (const p of d.parkings) aplat(parking, p, 0);
    this.poser(parking, mat('#8A8F96'), false, true, 0.04);
    const eau = new Tampon(); for (const p of d.eau) aplat(eau, p, 0,.19);
    const rides=toile(512,512,c=>{
      c.fillStyle='#387e89'; c.fillRect(0,0,512,512);
      for(let i=0;i<1650;i++){
        c.fillStyle=['#7ddedc58','#c7f5e357','#113e5757'][i%3];
        c.fillRect((i*137)%512,(i*97+Math.sin(i)*17)%512,3+(i%21),1+i%3);
      }
    });
    this.rides = rides;
    this.poser(eau, mat('#ffffff', { map:rides, roughness: 0.31, metalness: 0.06 }), false, true, 0.05);

    // les rues : un trottoir clair, puis la chaussee ; les allees pietonnes en dalles
    const zebres = new Tampon(), trottoir = new Tampon(), chaussee = new Tampon(), allee = new Tampon(), ligne = new Tampon();
    for (const r of d.routes) {
      if (VOITURES.has(r.t)) {
        ruban(trottoir, r.l, r.w + 3.2, 0, .25, true);
        ruban(chaussee, r.l, r.w, 0, .15, true);
        if (r.t !== 'service' && r.l.length >= 2) {
          const [x,z] = r.l[0], dx = r.l[1][0]-x, dz=r.l[1][1]-z, d=Math.hypot(dx,dz);
          if (d > 22) {
            const P = (a:number,b:number):P2 => [x+(a*dx-b*dz)/d,z+(a*dz+b*dx)/d];
            for(let u=-r.w/2+.38; u<r.w/2-.5; u+=.88)
              aplat(zebres,[P(6,u),P(6,u+.44),P(9,u+.44),P(9,u)],0);
          }
        }
        if (r.t === 'primary' || r.t === 'secondary' || r.t === 'tertiary') ruban(ligne, r.l, 0.15, 0, 0.25);
      } else ruban(allee, r.l, r.w, 0, 0.25, true);
    }
    const tirets = toile(32, 8, c => { c.clearRect(0, 0, 32, 8); c.fillStyle = '#F2F2EE'; c.fillRect(0, 0, 18, 8); });
    const dalles = surface('pavage');
    this.poser(trottoir, this.meteo.surface(mat('#e0d9c8', {map:dalles})), false, true, .07);
    this.poser(allee, this.meteo.surface(mat('#efc79f', {map:dalles})), false, true, .09);
    this.poser(chaussee, this.meteo.surface(mat('#515862', {map:surface('bitume')})), false, true, .1);
    this.poser(zebres, mat('#fff8e4'), false, true, .115);
    this.poser(ligne, mat('#ffffff', { map: tirets, transparent: true, alphaTest: 0.5 }), false, true, 0.11);

    // la voie ferree : ballast et rails
    const ballast = new Tampon(), rail = new Tampon();
    for (const r of d.rails) {
      if (r.t === 'platform') { ruban(ballast, r.l, 3, 0); continue; }
      ruban(ballast, r.l, 3.2, 0);
      for (const o of [-0.72, 0.72]) {
        const dec = r.l.map((p, i) => {
          const q = r.l[Math.min(i + 1, r.l.length - 1)], s = r.l[Math.max(i - 1, 0)];
          const dx = q[0] - s[0], dz = q[1] - s[1], n = Math.hypot(dx, dz) || 1;
          return [p[0] - dz / n * o, p[1] + dx / n * o] as P2;
        });
        ruban(rail, dec, 0.12, 0);
      }
    }
    this.poser(ballast, mat('#8C8378'), false, true, 0.06);
    this.poser(rail, mat('#B5B8BD', { metalness: 0.7, roughness: 0.35 }), false, true, 0.2);

    // les pistes : le tartan et son liseré
    for (const p of d.pistes) {
      if (!p.ferme || p.p.length < 4) continue;
      const tartan = new Tampon(); aplat(tartan, p.p, 0);
      this.poser(tartan, mat('#C8553D', { roughness: 0.8 }), false, true, 0.13);
      const bord = new Tampon(); ruban(bord, [...p.p, p.p[0]], 0.12, 0);
      this.poser(bord, mat('#F5F5F0'), false, true, 0.14);
    }

    // LA PISTE DU STADE BERNARD AMSALEM (« piste exterieure Bernard Amsalem : ses couleurs », l'auteur,
    // 26/10). OpenStreetMap n'en a que le terrain d'honneur (105 x 68 m) : la piste est posee autour, d'apres
    // la vue aerienne de Polytan apres la renovation (assets-sources/stade-bernard-amsalem-polytan, img-4).
    // Huit couloirs de 1,22 m (« 87654321 » a l'arrivee), corde de 36,50 m, lignes droites de 84,39 m ; un
    // tartan rouge rgb(195, 70, 70) ; une bordure beige rgb(229, 201, 160) tout autour, et la grande aire
    // beige des sauts le long de la ligne droite qui ne longe pas la tribune ; au bout oppose a la halle,
    // la demi-lune rouge, son coin droit en gazon (les lancers). La tribune et la halle sont du meme cote.
    {
      const ici = xz(LIEUX.stade.ll!);
      const t = d.vert.find(v => v.k === 'terrain' && dansPoly(v.p, ici[0], ici[1]));
      const hall = d.batiments.find(b => (b as any).n === 'Stade couvert Jesse Owens');
      if (t && t.p.length >= 4) {
        // le terrain : son centre et son grand axe
        const q = t.p.slice(0, 4);
        const cx = q.reduce((s, p) => s + p[0], 0) / 4, cz = q.reduce((s, p) => s + p[1], 0) / 4;
        let ax = 1, az = 0, lg = 0;
        for (let i = 0; i < 4; i++) { const [x0, z0] = q[i], [x1, z1] = q[(i + 1) % 4], l = Math.hypot(x1 - x0, z1 - z0); if (l > lg) { lg = l; ax = (x1 - x0) / l; az = (z1 - z0) / l; } }
        let nx = -az, nz = ax;
        // le cote de la tribune (+n) est celui de la halle ; la demi-lune est au bout oppose a la halle (+a)
        let sa = 1;
        if (hall) {
          const hx = hall.p.reduce((s, p) => s + p[0], 0) / hall.p.length - cx, hz = hall.p.reduce((s, p) => s + p[1], 0) / hall.p.length - cz;
          if (hx * nx + hz * nz < 0) { nx = -nx; nz = -nz; }
          if (hx * ax + hz * az > 0) sa = -1;
        }
        const P = (a: number, n: number): P2 => [cx + (ax * a * sa) + nx * n, cz + (az * a * sa) + nz * n];
        this.libererParc = amenagerParc(g, P);
        const DEMI = 84.39 / 2, R0 = 36.5, CW = 1.22, NC = 8, R1 = R0 + NC * CW;
        /** L'ovale au rayon r, en points (sens trigonometrique). */
        const ovale = (r: number) => {
          const pts: P2[] = [];
          for (let i = 0; i <= 24; i++) { const u = Math.PI / 2 - (i / 24) * Math.PI; pts.push(P(DEMI + r * Math.cos(u), r * Math.sin(u))); }
          for (let i = 0; i <= 24; i++) { const u = 1.5 * Math.PI - (i / 24) * Math.PI; pts.push(P(-DEMI + r * Math.cos(u), r * Math.sin(u))); }
          pts.push(pts[0]);   // (refermee : la ligne droite de la tribune)
          return pts;
        };
        // Talus engazonné et chemin foncé autour du virage sud, côté ville.
        const talus = new Tampon(), tour = new Tampon(), parvis = new Tampon();
        const perimetre = d.routes.find(r=>r.t==='footway' && r.l.some(([x,z])=>Math.hypot(x+958.8,z-236.3)<1));
        if(perimetre){
          const chemin=perimetre.l.slice(8,23);
          ruban(talus,chemin,9,0);
          ruban(tour,chemin,3,0);
        }
        ruban(parvis,[P(-95,53),P(-101,15),P(-100,-23),P(-79,-52),P(-66,-58),P(-59,-64),P(-44,-69)],5,0,.24,true);
        ruban(parvis,[P(-99,-22),P(-87,-14),P(-84,0)],4,0,.24,true);
        // Pelouse et parvis suivent la même altitude dans le rendu et sous les semelles.
        const clair = new Tampon(), fonce = new Tampon();
        for (let i = 0; i < 16; i++) {
          const a = -52.5 + i * 105 / 16, b = a + 105 / 16;
          aplat(i % 2 ? clair : fonce, [P(a,-34),P(b,-34),P(b,34),P(a,34)], 0, .22);
        }
        this.poser(clair, mat('#579655',{map:gazon}), false, true, .106);
        this.poser(fonce, mat('#4c8c4c',{map:gazon}), false, true, .106);
        ruban(parvis,[P(-66,54),P(-32,51.4),P(-17,52.2),P(.15,59.45),P(20,59),P(57,54)],3.8,0,.24,true);
        ruban(parvis,[P(.15,59),P(.15,62.2)],3.6,0,.24,true);
        ruban(parvis,[P(-104,34),P(-95,53),P(-66,54)],3.5,0,.24,true);
        ruban(parvis,[P(-111,76),P(-105,70),P(-95,53)],3.8,0,.24,true);
        ruban(parvis,[P(-42,73),P(-37,61),P(-26,51.7)],3,0,.24,true);
        ruban(parvis,[P(57,54),P(66,63),P(66,81),P(54,91)],3,0,.24,true);
        ruban(parvis,[P(54,91),P(135,91),P(138,162),P(20,168),P(18,96),P(54,91)],2.5,0,.24,true);
        this.poser(talus,saisonnier(mat('#628842'),'herbe'),false,true,.077);
        this.poser(tour,this.meteo.surface(mat('#656962')),false,true,.097);
        this.poser(parvis,this.meteo.surface(mat('#e9a874',{map:surface('bitume')})),false,true,.093);
        const beigeT = new Tampon(), rouge = new Tampon(), lignes = new Tampon(), sable = new Tampon(), bleu = new Tampon();
        ruban(beigeT, ovale(R1 + 0.6), 1.2, 0);                    // la bordure exterieure
        // l'aire des sauts : 15 m de large, cote oppose a la tribune
        aplat(beigeT, [P(-DEMI - 6, -R1), P(DEMI + 6, -R1), P(DEMI + 6, -R1 - 15), P(-DEMI - 6, -R1 - 15)], 0);
        for(const s of [-1,1]){
          aplat(beigeT,[P(s*42,35.9),P(s*68,35.9),P(s*68,47.1),P(s*42,47.1)],0);
          aplat(rouge,[P(s*42,36.5),P(s*67.5,36.5),P(s*67.5,46.26),P(s*42,46.26)],0);
          for(let i=0;i<=NC;i++)ruban(lignes,[P(s*42.2,R0+i*CW),P(s*67.5,R0+i*CW)],.08,0);
        }
        // Aire rouge d’échauffement au bord du chemin. Les repères suivent
        // le virage de la main courante, en dehors des huit couloirs mesurés.
        const coude = Array.from({length:25}, (_,i)=> -16+i*.5);
        aplat(rouge,[P(-16,46.26), ...coude.map(a=>P(a,bordEchauffement(a)-.14)), P(-4,46.26)],0);
        for (const n of [.42,1.64,2.86]) ruban(lignes,coude.filter(a=>bordEchauffement(a)-n>46.3).map(a=>P(a,bordEchauffement(a)-n)),.068,0);
        const mil = ovale(R0 + NC * CW / 2);
        ruban(rouge, mil, NC * CW, 0);
        for (let k = 0; k <= NC; k++) ruban(lignes, ovale(R0 + k * CW), 0.08, 0);
        // la demi-lune au bout oppose a la halle, au-dela du terrain (52,5 m), son coin des lancers en gazon
        const dl: P2[] = [];
        for (let i = 0; i <= 24; i++) { const u = Math.PI / 2 - (i / 24) * Math.PI, a = DEMI + R0 * Math.cos(u), n = R0 * Math.sin(u); if (a >= 53.5 && n > -14) dl.push(P(a, n)); }
        dl.push(P(53.5, -14));
        dl.unshift(P(53.5, Math.sqrt(Math.max(0, R0 * R0 - (53.5 - DEMI) ** 2))));
        aplat(rouge, dl, 0);
        // les deux couloirs d'elan rouges de l'aire des sauts, leurs bacs, les deux tapis bleus
        for (const n of [-R1 - 4.5, -R1 - 9]) aplat(rouge, [P(-DEMI, n - 0.61), P(DEMI - 4, n - 0.61), P(DEMI - 4, n + 0.61), P(-DEMI, n + 0.61)], 0);
        for (const [a, n] of [[-DEMI + 6, -R1 - 4.5], [DEMI - 18, -R1 - 9]] as const) aplat(sable, [P(a - 4.5, n - 1.4), P(a + 4.5, n - 1.4), P(a + 4.5, n + 1.4), P(a - 4.5, n + 1.4)], 0);
        for (const [a, n] of [[DEMI - 6, -R1 - 12.5], [-DEMI + 22, -R1 - 12.5], [DEMI + 14, 4]] as const) aplat(bleu, [P(a - 3, n - 2.5), P(a + 3, n - 2.5), P(a + 3, n + 2.5), P(a - 3, n + 2.5)], 0);
        // Ligne médiane, limites et surfaces du terrain de football à la corde.
        ruban(lignes,[P(-52.5,-34),P(-52.5,34),P(52.5,34),P(52.5,-34),P(-52.5,-34)],.13,0);
        ruban(lignes,[P(0,-34),P(0,34)],.13,0);
        ruban(lignes,Array.from({length:49},(_,i)=>P(9.15*Math.sin(i*Math.PI/24),9.15*Math.cos(i*Math.PI/24))),.13,0);
        for(const s of [-1,1]) {
          ruban(lignes,[P(52.5*s,-20.16),P(36*s,-20.16),P(36*s,20.16),P(52.5*s,20.16)],.13,0);
          ruban(lignes,[P(52.5*s,-9.16),P(47*s,-9.16),P(47*s,9.16),P(52.5*s,9.16)],.13,0);
        }
        this.poser(beigeT, mat('#E5C9A0', { roughness: 0.9 }), false, true, 0.12);
        this.poser(rouge, mat('#C34646', { roughness: 0.8 }), false, true, 0.13);
        this.poser(lignes, mat('#F5F5F0'), false, true, 0.14);
        this.poser(sable, mat('#D9C08A', { roughness: 1 }), false, true, 0.145);
        this.poser(bleu, mat('#55C3EF', { roughness: 0.7 }), false, true, 0.16);
      }
    }

    // les batiments : murs a fenetres teintes, toits plats ou de tuiles
    const bardages = new Tampon(), murs = new Tampon(), vitrines = new Tampon(), toits = new Tampon(), tuiles = new Tampon(), acroteres = new Tampon();
    const facades: Facade[] = [];
    const devantures: Devanture[]=[];
    const places:P2[]=[...Object.values(portes),...SECTEURS.map(({x,z}):P2=>[x,z])];
    const promenades=Object.values(BALADES).flatMap(({via})=>via as P2[]);
    const acces = Object.values(entreesVille);
    const crepi = new Tampon();
    const pavillon = voieBlanche(d, crepi, tuiles, facades);
    const seuils: [number,number,number,number][] = [];
    const couleur = new THREE.Color(), gris = new THREE.Color();
    d.batiments.forEach((b, i) => {
      const p = b.p; if (p.length < 3) return;
      if (pavillon(b)) return;
      const h = hauteurDe(b, i);
      const hab = habillageDe(b, i, h), maison = hab.maison;
      const specifique=edifice(b);
      if (specifique==='arsenal' || specifique==='tribune' || specifique==='halle') return; // Coques et couvertures construites ensemble.
      if (specifique) {
        gris.set(specifique === 'annexe' ? '#f5f4ed' : specifique === 'gymnique' ? '#525865' : '#86929c');
        aplat(toits,p,b.h,.25,gris);
        return;
      }
      if(b.u==='Résidentiel' && (surDalle(...p[0]) || Math.hypot(p[0][0]+155,p[0][1]+48)<128))
        hab.mur=['#fdfbf4','#ece7dd','#f8f2e5','#dedfdc'][i%4];
      const zone=secteur(...p[0]);
      const habitation=maison || (!b.u && b.t==='yes' && h<9 && Math.abs(aire(p))<230) || b.u==='Résidentiel' || b.t==='apartments' ||
        (b.u==='Indifférencié' && h<11 && Math.abs(aire(p))<295);
      if(zone && habitation){hab.mur=zone.mur;hab.toit=zone.toit;}
      couleur.set(hab.mur);
      const commerce = b.u === 'Commercial et services' || b.t === 'retail' || b.t==='commercial';
      const niveaux = Math.max(1, Math.round(h / 3.1));
      let entree = false;
      // la normale vers l'exterieur : le sens du contour decide de quel cote
      const sens = aire(p) > 0 ? 1 : -1;
      for (let k = 0; k < p.length; k++) {
        const [ax, az] = p[k], [bx, bz] = p[(k + 1) % p.length];
        const lg = Math.hypot(bx - ax, bz - az); if (lg < 0.05) continue;
        const n = [(bz - az) / lg * sens, 0, -(bx - ax) / lg * sens];
        let porteIci=false;
        const maisonDepart = Math.hypot((ax+bx)/2+155.7, (az+bz)/2+35.1) < 1;
        if (!commerce && (maisonDepart || !entree) && lg > 5 && h >= 3) {
          const x = (ax+bx)/2, z = (az+bz)/2;
          if (terrain.libre(x+n[0],z+n[2])) {
            seuils.push([x,z,Math.atan2(n[0],n[2]),1]);
            entree = porteIci = true;
          }
        }
        const pan = (t: Tampon, bas: number, haut: number, etages: number) => {
          const u = lg < 1.8 ? .02 : Math.max(1,Math.round(lg/(t === vitrines ? 6 : 4)));
          const A = [ax, bas, az], B = [bx, bas, bz], Bh = [bx, haut, bz], Ah = [ax, haut, az];
          if (sens > 0) {
            t.tri(A, Bh, B, n, [u, 0], [0, etages], [0, 0], couleur);
            t.tri(A, Ah, Bh, n, [u, 0], [u, etages], [0, etages], couleur);
          } else {
            t.tri(A, B, Bh, n, [0, 0], [u, 0], [u, etages], couleur);
            t.tri(A, Bh, Ah, n, [0, 0], [u, etages], [0, etages], couleur);
          }
        };
        const x=(ax+bx)/2,z=(az+bz)/2;
        // Réserver la géométrie fine aux fronts visibles depuis les places et parcours.
        if(zone && (habitation || commerce) && lg>3.32 && lg<54 && h>=2.5 && h<=19 &&
           (places.some(([u,v])=>(x-u)**2+(z-v)**2<45**2) ||
            promenades.some(([u,v])=>(x-u)**2+(z-v)**2<21**2)) &&
           terrain.libre(x+2*n[0],z+2*n[2]) &&
           !acces.some(({mur})=>Math.hypot(mur[0]-x,mur[1]-z)<4)) {
          pan(crepi,0,h,1);
          devantures.push({x,z,angle:Math.atan2(n[0],n[2]),largeur:lg,hauteur:h,porte:porteIci,commerce,zone});
          continue;
        }
        const logement = b.u==='Résidentiel' && h>8 && (surDalle(ax,az) || Math.hypot(ax+155,az+48)<125);
        if(zone && habitation && (lg<3.33 || h<3 || b.u==='Annexe')){
          pan(crepi,0,h,1);
        } else if(logement && (lg<7 || k%3===0)) {
          pan(bardages,0,h,niveaux);
        } else if (commerce && lg >= 5) {
          pan(vitrines,0,h/niveaux,1);
          if(niveaux>1) pan(murs,h/niveaux,h,niveaux-1);
        } else pan(murs,0,h,niveaux);
      }
      gris.set(hab.toit);
      // Croupes sur les pavillons convexes, toits-terrasses ailleurs.
      const centre = p.reduce((c,q)=>[c[0]+q[0]/p.length,c[1]+q[1]/p.length] as P2,[0,0] as P2);
      if(zone && habitation && h<=8.4 && p.length===4 && Math.abs(aire(p))<250 && dansPoly(p,...centre)){
        toitAPans(p,h,couleur,gris,crepi,tuiles);
      } else if (maison && p.length === 4 && dansPoly(p,...centre)) {
        const sommet = [centre[0],h+Math.min(2.5,Math.sqrt(Math.abs(aire(p)))*.21),centre[1]];
        for(let k=0;k<4;k++) {
          const a=p[k], b=p[(k+1)%4], A=[a[0],h,a[1]], B=[b[0],h,b[1]];
          const points=sens>0 ? [B,A,sommet] : [A,B,sommet];
          const n=THREE.Triangle.getNormal(new THREE.Vector3(...points[0]),new THREE.Vector3(...points[1]),new THREE.Vector3(...sommet),new THREE.Vector3());
          tuiles.tri(points[0],points[1],sommet,n.toArray(),[0,0],[Math.hypot(a[0]-b[0],a[1]-b[1])*.25,0],[1,1],gris);
        }
      } else aplat(maison ? tuiles : toits, p, h, .25, gris);
      // l'acrotere : un liseré net qui dessine le haut des murs
      if (!maison && h >= 4) ruban(acroteres, [...p, p[0]], 0.45, h + 0.03);
    });
    const secondaires = seuils.filter(([x,z])=>!acces.some(({mur})=>Math.hypot(mur[0]-x,mur[1]-z)<3));
    entrees(g, secondaires);
    for (const [x,z,angle] of secondaires) this.solVille.marche(x,z,angle,SEUIL);
    for (const {mur,angle} of acces) this.solVille.marche(...mur,angle,PERRON);
    const nuit = traveeNuit(); nuit.repeat.set(0.25, 0.25);
    this.murs = mat('#ffffff', { map: toile(512,384,c => facade(c,false)), vertexColors: true, emissiveMap: nuit, emissive: '#FFFFFF', emissiveIntensity: 0 });
    this.poser(murs, this.murs, true, true);
    this.poser(bardages,mat('#fff',{map:toile(512,384,c=>{
      c.fillStyle='#434550';c.fillRect(0,0,512,384);
      for(let j=0;j<384;j+=10){c.fillStyle='#30333a';c.fillRect(0,j,512,2)}
      c.fillStyle='#f9f5e7';c.fillRect(94,74,324,215);
      c.fillStyle='#243a49';c.fillRect(103,85,306,194);
      c.fillStyle='#648899';c.fillRect(107,90,298,140);
      c.fillStyle='#e6e1d5';c.fillRect(252,87,9,192);c.fillRect(85,282,342,12);
    })}),true,true);
    this.poser(vitrines, mat('#ffffff', { map: toile(512,384,c => facade(c,true)) }), true, true);
    const enduit=toile(256,256,c=>{
      const g=c.createLinearGradient(0,0,0,256);
      for(const [h,ton] of [[0,'#aaa9a8'],[.065,'#f3ede5'],[.42,'#fffdf9'],[.88,'#f7f5f1'],[1,'#afa89b']] as const)
        g.addColorStop(h,ton);
      c.fillStyle=g;c.fillRect(0,0,256,256);
      for(let i=0;i<9500;i++){
        c.fillStyle=i%2?'#eedcc649':'#34455721';
        c.fillRect((i*71.37)%256,128+127*Math.sin(i*31.64),1.6,1.4);
      }
    });
    enduit.wrapT=THREE.ClampToEdgeWrapping;
    this.poser(crepi,mat('#ffffff',{map:enduit,vertexColors:true}),true,true);
    this.poser(toits, mat('#ffffff', { vertexColors: true, roughness: 0.95 }), true, true);
    this.poser(tuiles, mat('#ffffff', { vertexColors: true, roughness: 0.8, map:surface('ardoise') }), true, true);
    this.poser(acroteres, mat('#5F636B', { roughness: 0.9 }), false, false);

    // les arbres : ceux de la carte, et les bois semes
    const parvis = new Tampon();
    aplat(parvis,[[-156.45,-47.6],[-154.3,-48.5],[-154.45,-34.9],[-156.5,-34]],0,.22);
    this.poser(parvis,mat('#fce4c7',{map:dalles}),false,true,.055);
    this.instancier(new THREE.CylinderGeometry(0.07, 0.09, 5, 6), mat('#3A3F46', { metalness: 0.5 }), lampes, 2.5);
    this.instancier(new THREE.SphereGeometry(0.22, 10, 6), this.lampe, lampes, 5.1);

    this.halos=mobilier(g,this.lampe);
    this.garer(garees);
    const massifs: [number,number,number,number][] = [];
    this.affichage=architecture(g,d,!!this.o.regieLocale,entreesVille,portes,facades,massifs,devantures,reperes);
    planter(g,arbres,bancs,massifs);

    this.pietons = pietons;
    this.pietons.relier(9);
    this.pietons.souder(40);
    this.rues=d.routes;
    this.chaussee = new Reseau(d.routes.filter(r => VOITURES.has(r.t) && r.t !== 'service').map(r => r.l));

    // les lieux du jeu : leur porte (le point du reseau le plus proche), une enseigne
    for (const l of Object.keys(LIEUX) as Lieu[]) {
      // la maison des parents n'est un lieu a part que pour un adulte
      if (l === 'parents' && !this.o.adulte) continue;
      this.portes[l] = portes[l];
      const el = document.createElement('button');
      el.textContent = this.o.nom(l);
      el.style.cssText = 'position:absolute;left:0;top:0;pointer-events:auto;cursor:pointer;white-space:nowrap;z-index:1;'
        + 'padding:4px 10px;border-radius:999px;background:rgba(8,18,14,0.82);color:#fff;font:800 11px system-ui,sans-serif;'
        + 'letter-spacing:.05em;box-shadow:0 2px 8px rgba(0,0,0,.3);border:1px solid rgba(61,220,132,.55)';
      el.addEventListener('click', e => { e.stopPropagation(); if (!this.enPause) this.allerA(l); });
      this.hote.appendChild(el);
      const entree=entreesVille[l];
      const [x,z]=entree?.mur ?? portes[l];
      this.etiquettes.push({ l, el, p: new THREE.Vector3(x, entree ? 3.65 : 4.2, z) });
    }

    // le joueur, les passants, les voitures qui roulent
    // Ne jamais masquer le personnage derrière un toit ou une couronne
    // d'arbre. Le trou ne concerne que les fragments devant lui.
    const traites = new Set<THREE.Material>();
    g.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      // Les talus de la tribune sont instanciés et ne projettent pas d'ombre.
      if (!o.castShadow && !(o instanceof THREE.InstancedMesh && o.material instanceof THREE.MeshStandardMaterial)) return;
      for (const materiau of Array.isArray(o.material) ? o.material : [o.material]) {
        if (traites.has(materiau)) continue;
        traites.add(materiau);
        if(materiau.name==='fenetres-quartiers')this.vitresQuartiers=materiau;
        materiau.onBeforeCompile = (sh: THREE.WebGLProgramParametersWithUniforms) => {
          sh.uniforms.fenetre = {value:this.fenetre};
          sh.fragmentShader = 'uniform vec4 fenetre;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `
            #include <clipping_planes_fragment>
            if (vViewPosition.z < fenetre.z && length(gl_FragCoord.xy - fenetre.xy) < fenetre.w) discard;
          `);
        };
      }
    });
    const [dx, dz] = positionInitiale(this.o.depart, this.o.ancienPlan);
    this.o.surPosition?.([dx, dz]);
    this.moi = new Personne(this.o.look, dx, dz, this.scene, 320, true);
    for (const l of ['stade', ...Object.keys(entreesVille)] as Lieu[]) {
      if(Math.hypot(dx-portes[l][0],dz-portes[l][1])<1) {this.facePorte(l);if(l!=='stade')this.dosALaPorte();break;}
    }
    // En reprenant la partie sur l’allée, regarder l’entrée.
    const dStade = this.distance('stade');
    if(dStade>4 && dStade<32 && terrain.direct([dx,dz],portes.stade)) {
      this.moi.dir.set(portes.stade[0]-dx,0,portes.stade[1]-dz).normalize();
      this.capDos=Math.atan2(this.moi.dir.z,this.moi.dir.x);
    }
    this.cible.copy(this.moi.pos);
    QUARTIER.forEach((id,i)=>{
      const look=lookDuVoisin(id);
      const k = this.pietons.auHasard([dx, dz], 115);
      const pres=i<2?terrain.proche([dx+(i?6:-6),dz+5],3):null;
      const tour=tourDuVoisin(terrain,id);
      const [x,z]=tour?.depart||pres||(k<0?[dx,dz]:[this.pietons.xs[k], this.pietons.zs[k]]);
      const p=new Personne(look,x,z,this.scene,160);
      if(tour)this.tours.set(p,tour);
      this.passants.push(p);
    });
    for (let i = 0; i < 10; i++) {
      const k = this.chaussee.auHasard([dx, dz], 300);
      if (k < 0) continue;
      const v = voiture(COULEURS_AUTO[(i * 3) % COULEURS_AUTO.length]);
      v.position.set(this.chaussee.xs[k], SOL - 0.02, this.chaussee.zs[k]);
      this.scene.add(v);
      this.roulent.push({ v, route: [], dir: new THREE.Vector3(0, 0, 1) });
    }
  }

  /** Fige un tampon en une piece de la scene. */
  private poser(t: Tampon, m: THREE.MeshStandardMaterial, ombre: boolean, recoit: boolean, y = 0) {
    if (!t.pos.length) return;
    if(y>0 && recoit && !ombre)this.solVille.ajouter(t.pos,y);
    for (const u of enTuiles(t)) {
      const mesh = new THREE.Mesh(u.geometrie(), m);
      mesh.position.y = y; mesh.castShadow = ombre; mesh.receiveShadow = recoit;
      this.monde.add(mesh);
    }
  }

  private instancier(geo: THREE.BufferGeometry, m: THREE.Material, pts: P2[], dy: number, varie = 0) {
    if (!pts.length) return;
    const q = new THREE.Quaternion();
    // un lot par tuile (voir TUILE) : la sphere englobante de chacun permet d'ecarter ceux hors champ
    const parTuile = new Map<string, number[]>();
    pts.forEach(([x, z], i) => { const k = cleTuile(x, z); (parTuile.get(k) || parTuile.set(k, []).get(k)!).push(i); });
    for (const idx of parTuile.values()) {
      const im = new THREE.InstancedMesh(geo, m, idx.length);
      idx.forEach((i, j) => {
        const [x, z] = pts[i], s = 1 + varie * ((((i * 37) % 10) / 10) - 0.5);
        im.setMatrixAt(j, new THREE.Matrix4().compose(new THREE.Vector3(x, SOL + dy * s, z), q, new THREE.Vector3(s, s, s)));
      });
      im.computeBoundingSphere();
      im.castShadow = true; im.receiveShadow = true;
      this.monde.add(im);
    }
  }

  /**
   * LES VOITURES GAREES, EN LOTS : 260 voitures de 7 maillages chacune faisaient ~1 800 appels de
   * dessin, plus autant dans la passe d'ombre. Meme forme que `voiture()`, mais trois InstancedMesh
   * par tuile (caisse teinte voiture par voiture, vitres, roues) ; seule la caisse porte une ombre.
   */
  private garer(garees: { x: number; z: number; a: number }[]) {
    if (!garees.length) return;
    const caisse=mergeGeometries([
      new THREE.BoxGeometry(1.7,.63,3.9).translate(0,.64,0),
      new THREE.BoxGeometry(1.4,.08,1.72).translate(0,1.49,-.27),
      ...[-1,1].map(s=>new THREE.BoxGeometry(.12,.59,.107).rotateZ(s*.17).translate(s*.76,1.2,-.37)),
    ])!;
    const vitres = new THREE.BoxGeometry(1.64,.55,2.72);
    const points=vitres.attributes.position;
    for(let i=0;i<points.count;i++)if(points.getY(i)>0)
      points.setXYZ(i,points.getX(i)*.83,points.getY(i),points.getZ(i)*.62-.16);
    vitres.computeVertexNormals();vitres.translate(0,1.19,-.11);
    const accessoires:THREE.BufferGeometry[]=[];
    const peindre=(g:THREE.BufferGeometry,hex:number)=>{
      const teinte=new THREE.Color(hex),n=g.attributes.position.count;
      const tons=new Float32Array(3*n);
      for(let i=0;i<n;i++)teinte.toArray(tons,i*3);
      g.setAttribute('color',new THREE.BufferAttribute(tons,3));accessoires.push(g);
    };
    for(const s of [-1,1]){
      peindre(new THREE.BoxGeometry(1.73,.12,.12).translate(0,.395,1.93*s),0x293344);
      peindre(new THREE.BoxGeometry(.5,.12,.025).translate(0,.582,1.955*s),0xf9f4db);
      for(const t of [-1,1]){
        peindre(new THREE.BoxGeometry(.423,.158,.08).translate(.6*t,.78,1.94*s),s>0?0xffffe2:0xde3b32);
        peindre(new THREE.CylinderGeometry(.187,.187,.041,10).rotateZ(Math.PI/2).translate(.923*t,.33,s*1.2),0x9ca9b3);
      }
    }
    const roues = mergeGeometries([[-0.8, -1.2], [0.8, -1.2], [-0.8, 1.2], [0.8, 1.2]].map(([x, z]) =>
      new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12).rotateZ(Math.PI / 2).translate(x, 0.33, z)))!;
    const lots: [THREE.BufferGeometry, THREE.Material, boolean][] = [
      [caisse, mat('#FFFFFF', { roughness: 0.35, metalness: 0.3 }), true],
      [vitres, mat('#2B3A4A', { roughness: 0.1, metalness: 0.4 }), false],
      [roues, mat('#1A1A1A'), false],
      [mergeGeometries(accessoires)!,mat('#FFFFFF',{vertexColors:true}),false],
    ];
    const parTuile = new Map<string, number[]>();
    garees.forEach((c, i) => { const k = cleTuile(c.x, c.z); (parTuile.get(k) || parTuile.set(k, []).get(k)!).push(i); });
    const m = new THREE.Matrix4(), r = new THREE.Matrix4(), teinte = new THREE.Color();
    for (const idx of parTuile.values()) {
      lots.forEach(([geo, mt, ombre], n) => {
        const im = new THREE.InstancedMesh(geo, mt, idx.length);
        idx.forEach((i, j) => {
          const c = garees[i];
          im.setMatrixAt(j, m.makeTranslation(c.x, SOL - 0.02, c.z).multiply(r.makeRotationY(c.a)));
          if (n === 0) im.setColorAt(j, teinte.set(COULEURS_AUTO[i % COULEURS_AUTO.length]));
        });
        im.computeBoundingSphere();
        im.castShadow = ombre;
        this.monde.add(im);
      });
    }
  }

  private matriceGuide = new THREE.Matrix4();
  private tracerTrajet(moi: Personne) {
    const fleches = this.chevrons;
    fleches.visible = false;
    if (this.vue !== 'derriere' || !this.marque.visible || !moi.route.length) return;
    let x = moi.pos.x, z = moi.pos.z, prochain = 3.7;
    fleches.count = 0;
    for (const [u,v] of moi.route) {
      const dx = u-x, dz = v-z, longueur = Math.hypot(dx,dz);
      while (prochain <= longueur && fleches.count < 3) {
        const a = x + dx * prochain / longueur, b = z + dz * prochain / longueur;
        this.matriceGuide.makeRotationY(Math.atan2(-dx,-dz)).setPosition(a,this.solVille.hauteur(a,b)+.045,b);
        fleches.setMatrixAt(fleches.count++, this.matriceGuide);
        prochain += 1.65;
      }
      if (fleches.count === 3) break;
      prochain -= longueur; x = u; z = v;
    }
    fleches.visible = fleches.count > 0;
    fleches.instanceMatrix.needsUpdate = true;
  }

  private montrerMarque([x, z]: P2) { this.marque.position.set(x, SOL + 0.05, z); this.marque.visible = true; }

  /* --------------------------------------------------------- l'ecran */

  private redimensionner = () => {
    const l = this.hote.clientWidth || 1, h = this.hote.clientHeight || 1;
    this.rendu.setPixelRatio(Math.min(this.plafond, ratioRendu(this.profil, l, h, window.devicePixelRatio)));
    this.rendu.setSize(l, h, false);
    // la LARGEUR vue, en metres : un telephone en portrait voit une rue et ses deux trottoirs
    // a taille reelle, un athlete se lit sur une rue et demie de large en portrait
    const vue = (l < h ? 18 : 34) / this.zoom, asp = l / h;
    this.camera.left = -vue / 2; this.camera.right = vue / 2;
    this.camera.top = vue / asp / 2; this.camera.bottom = -vue / asp / 2;
    this.camera.updateProjectionMatrix();
    this.dos.aspect = asp;
    const bas = this.o.bas?.() || 0;
    if (bas) for (const c of [this.camera, this.dos]) c.setViewOffset(l, h, 0, bas / 2, l, h);   // recalcule la projection
    else this.dos.updateProjectionMatrix();
    // figee, la boucle ne tourne pas : redessiner une fois a la nouvelle taille
    if (this.enPause && this.construite && this.moi) this.dessinerVille(this.moi,0,performance.now());
  };

  private rayonSous(e: { clientX: number; clientY: number }) {
    const r = this.rendu.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(v, this.cam);
    return ray.ray;
  }

  private appui = (e: PointerEvent) => {
    if (this.enPause) return;
    this.rendu.domElement.setPointerCapture(e.pointerId);
    this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.bouge = this.pointeurs.size > 1; this.glisse0 = { x: e.clientX, y: e.clientY };
    if (this.pointeurs.size === 2) { const [a, b] = [...this.pointeurs.values()]; this.pince = Math.hypot(a.x - b.x, a.y - b.y); }
  };
  private glisse = (e: PointerEvent) => {
    const avant = this.pointeurs.get(e.pointerId);
    if (!avant) return;
    if (this.glisse0 && Math.hypot(e.clientX - this.glisse0.x, e.clientY - this.glisse0.y) > 8) this.bouge = true;
    if (this.bouge && this.pointeurs.size === 1) {
      this.pivoter((avant.x - e.clientX) * .008);
      if(this.vue==='derriere') this.regard=Math.min(1,Math.max(-1,this.regard+(e.clientY-avant.y)*.005));
    }
    this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointeurs.size === 2) {
      const [a, b] = [...this.pointeurs.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (this.pince) this.zoomer(d / this.pince);
      this.pince = d;
    }
  };
  private lache = (e: PointerEvent) => {
    const seul = this.pointeurs.size === 1;
    this.pointeurs.delete(e.pointerId); this.pince = 0;
    if (e.type === 'pointercancel' || !seul || this.bouge || this.enPause || !this.moi) return;
    const rayon=this.rayonSous(e);
    const p=new THREE.Vector3();
    // Le seuil se projette au même endroit que la porte, même en vue de côté.
    if(this.vue==='derriere' && this.distance('stade')<27 && planEntree.distanceToPoint(rayon.origin)>0
      && rayon.intersectPlane(planEntree,p) && p.y>=.08 && p.y<=2.47
      && Math.hypot(p.x-seuilStade[0],p.z-seuilStade[1])<1.78
      && this.terrain.direct([this.moi.pos.x,this.moi.pos.z],this.portes.stade)){
      this.allerA('stade');
      return;
    }
    if(!rayon.intersectPlane(new THREE.Plane(verticalVille,-SOL),p))return;
    // DEUX APPUIS RAPPROCHES : on y va en courant (comme le double clic des Sims)
    const t = performance.now();
    this.moi.court = this.enCourse || t - this.dernierAppui < 350;
    this.dernierAppui = t;
    for (const [id, h] of this.habitants) {
      if (Math.hypot(h.p.pos.x - p.x, h.p.pos.z - p.z) < 2.2) { this.o.surPersonne?.(id); return; }
    }
    for(const [i,v] of this.passants.entries()) {
      if(Math.hypot(v.pos.x-p.x,v.pos.z-p.z)<1.25 && this.moi.pos.distanceTo(v.pos)<5) {
        this.o.surPersonne?.(QUARTIER[i]);return;
      }
    }
    // pres de la porte d'un lieu : c'est lui qu'on vise
    for (const l of Object.keys(this.portes) as Lieu[]) {
      if (Math.hypot(this.portes[l][0] - p.x, this.portes[l][1] - p.z) < 1.8) {
        if (!balade(l) && Math.hypot(this.portes[l][0] - this.moi.pos.x, this.portes[l][1] - this.moi.pos.z) < 2) this.o.surLieu(l);
        else this.allerA(l);
        return;
      }
    }
    if (this.joy) return;   // l'autre pouce conduit deja
    const but = this.terrain.proche([p.x, p.z], 5);
    if (!but) return;
    const route = this.terrain.chemin(this.position()!, but);
    if (!route.length) return;
    this.moi.route = route; this.lieuVise = null;
    this.montrerMarque(but);
  };
  private molette = (e: WheelEvent) => { e.preventDefault(); this.zoomer(e.deltaY > 0 ? 0.9 : 1.1); };

  private clavier = (e: KeyboardEvent) => {
    if (this.enPause || (e.target instanceof HTMLElement && e.target.matches('input,select,textarea'))) return;
    if (e.key === 'q' || e.key === 'Q') { this.tourner(-1); return; }
    if (e.key === 'e' || e.key === 'E') { this.tourner(1); return; }
    if (e.key === 'Shift') { if (this.moi) this.moi.court = true; return; }
    if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    if (this.moi) this.moi.court = e.shiftKey || this.enCourse;
    this.touches.add(e.key); this.lieuVise = null; this.marque.visible = false;
    if (this.moi) this.moi.route = [];
  };
  private relache = (e: KeyboardEvent) => { if (this.touches.delete(e.key) && !this.touches.size && !this.joy) this.stop(); if (e.key === 'Shift' && this.moi) this.moi.court = this.enCourse; };

  /** Le joystick se lit depuis la camera : « haut » est toujours devant elle. Elle tourne d'autant plus vite que le pouce
   * part sur le cote ; tout droit et en arriere, elle ne tourne pas, sinon le joueur tournerait en rond.
   * LE POUCE LEVE, ELLE NE REVIENT PLUS DERRIERE LE DOS (l'auteur, 25/12/2026 : « la camera est pas agreable ») : chaque
   * petite poussee de cote faisait pivoter toute la rue d'un quart de tour, le joueur a l'arret. Elle finit son elan. */
  private pasLibre(dt: number, moi: Personne) {
    const sx = +this.touches.has('ArrowRight') - +this.touches.has('ArrowLeft') + (this.joy?.x || 0);
    const sy = +this.touches.has('ArrowUp') - +this.touches.has('ArrowDown') + (this.joy?.y || 0);
    const force = Math.hypot(sx, sy);
    this.manuel = false;
    if (!force) { moi.marche = false; this.allure = 0; return; }
    if (this.vue === 'derriere') {
      // (presque droit, elle ne bouge pas : un pouce n'est jamais parfaitement vertical)
      const cote = sx / force, biais = Math.sign(cote) * Math.max(0, Math.abs(cote) - .2) / .8;
      const vise = this.suivi && !this.repriseSuivi ? biais * Math.min(1, force) * 1.05 : 0;
      this.lacet += (vise - this.lacet) * (1 - Math.exp(-3.5 * dt));
      this.capDos += this.lacet * dt;
    }
    const cap = this.vue === 'derriere' ? this.capDos : this.azimut + Math.PI;
    const c = Math.cos(cap), s = Math.sin(cap);
    // du pas lent a la course, sans palier : la vitesse suit le pouce
    const f = Math.min(1, force);
    const visee = moi.court ? (this.enCourse || !this.joy ? VITESSE_COURSE * Math.min(1, f / .75) : 5.5 + (VITESSE_COURSE - 5.5) * Math.min(1, Math.max(0, (f - .72) / .24)))
      : VITESSE * Math.min(1, f / .75);
    this.allure += (visee - this.allure) * (1 - Math.exp(-9 * dt));
    const pas = dt * this.allure / force;
    const [x, z] = this.terrain.pas(moi.pos.x, moi.pos.z, (sy * c - sx * s) * pas, (sy * s + sx * c) * pas);
    const distance = Math.hypot(x - moi.pos.x, z - moi.pos.z);
    if (distance < .00001) { moi.marche = false; this.allure = 0; return; }
    this.manuel = true; this.devantPorte = null;
    moi.route = [[x, z]];
    moi.avancer(dt, distance / dt + 1e-6);
    this.o.surPosition?.([x, z]);
  }

  private cadence = cadence60();   // (60 images par seconde sur un ecran a 120 Hz : game/cadence-ecran.ts)
  private boucle = (t: number) => {
    if (this.arrete) return;
    if (!this.cadence(t)) { this.id = this.enPause ? 0 : requestAnimationFrame(this.boucle); return; }
    if (this.sonde && this.dernier) this.sonde.push(t - this.dernier);
    const dt = Math.min(0.05, this.dernier ? (t - this.dernier) / 1000 : 0);
    this.dernier = t;
    const moi = this.moi!;

    if (this.enPause) return;
    const avait = moi.route.length > 0;
    const x0 = moi.pos.x, z0 = moi.pos.z;
    let arrive = false;
    if (this.touches.size || this.joy) this.pasLibre(dt, moi);
    else {
      this.manuel = false;
      arrive = moi.avancer(dt, moi.court ? VITESSE_COURSE : VITESSE);
      if (avait) this.o.surPosition?.([moi.pos.x, moi.pos.z]);
    }
    const avance = Math.hypot(moi.pos.x - x0, moi.pos.z - z0);
    this.distanceParcourue += avance;
    if (moi.court) this.metres += avance;
    if (arrive && avait) {
      this.marque.visible = false;
      this.o.surPosition?.([moi.pos.x, moi.pos.z]);
      if (this.lieuVise) { const l = this.lieuVise; this.lieuVise = null; this.facePorte(l); this.o.surLieu(l); }
    }
    for (const [i,p] of this.passants.entries()) {
      if(this.compagnon===QUARTIER[i]){p.retrait=undefined;p.pauseRencontre=0;this.suivrePassant(p,moi,dt);continue}
      p.court=false;
      if(this.rencontre(p,moi,i,dt))continue;
      p.avancer(dt, VOISINS[QUARTIER[i]].age>=65?1.1:1.55);
      const tour=this.tours.get(p);
      if(tour) {
        if(!p.route.length) p.route=tour.etape([p.pos.x,p.pos.z],dt);
        continue;
      }
      if (!p.route.length && Math.random() < 0.02) p.route = this.pietons.chemin(this.pietons.proche(p.pos.x, p.pos.z), this.pietons.auHasard([moi.pos.x, moi.pos.z], 90));
      // trop loin du joueur : il revient pres de lui, la ou on le verra
      if (Math.hypot(p.pos.x - moi.pos.x, p.pos.z - moi.pos.z) > 160) {
        const k = this.pietons.auHasard([moi.pos.x, moi.pos.z], 80);
        if (k >= 0) { p.pos.set(this.pietons.xs[k], 0, this.pietons.zs[k]); p.route = []; p.placer(); }
      }
    }
    for (const r of this.roulent) {
      if (!r.route.length) r.route = this.chaussee.chemin(this.chaussee.proche(r.v.position.x, r.v.position.z), this.chaussee.auHasard([moi.pos.x, moi.pos.z], 250));
      let pas = 8 * dt;
      while (pas > 0 && r.route.length) {
        const [bx, bz] = r.route[0], dx = bx - r.v.position.x, dz = bz - r.v.position.z, d = Math.hypot(dx, dz);
        if (d > 1e-3) r.dir.set(dx / d, 0, dz / d);
        // Une voiture s'arrête pour laisser traverser, puis repart quand
        // le joueur a dégagé la voie. Garder le trajet et le sens de marche.
        const x = moi.pos.x - r.v.position.x, z = moi.pos.z - r.v.position.z;
        const devant = x * r.dir.x + z * r.dir.z;
        if (devant > 0 && devant < 4.5 && Math.abs(x * r.dir.z - z * r.dir.x) < 1.6) break;
        if (d <= pas) { r.v.position.x = bx; r.v.position.z = bz; r.route.shift(); pas -= d; }
        else { r.v.position.x += dx / d * pas; r.v.position.z += dz / d * pas; pas = 0; }
      }
      r.v.rotation.y = Math.atan2(r.dir.x, r.dir.z);
    }
    // les gens du jeu flanent pres de leur lieu, et se tournent vers toi quand tu approches
    for (const [, h] of this.habitants) {
      if(this.rencontre(h.p,moi,this.passants.length,dt))continue;
      h.p.avancer(dt, 1.2);
      h.flane -= dt;
      if (h.flane <= 0 && !h.p.route.length) {
        h.flane = 3 + Math.random() * 5;
        const [x, z] = this.portes[h.lieu];
        const k = this.pietons.proche(x + (Math.random() - 0.5) * 10, z + (Math.random() - 0.5) * 10, 12);
        if (k >= 0) h.p.route = this.pietons.chemin(this.pietons.proche(h.p.pos.x, h.p.pos.z), k).slice(0, 4);
      }
      if (!h.p.route.length && Math.hypot(moi.pos.x - h.p.pos.x, moi.pos.z - h.p.pos.z) < 8) h.p.regarder(moi.pos,dt);
    }
    // LES AUTRES JOUEURS (ebauche de Codex, 23/12) : chacun rejoint sa derniere position recue, au pas ou en courant, puis
    // regarde le joueur s'il est tout pres.
    for (const { p, x, z, cap } of this.distants.values()) {
      const d = Math.hypot(x - p.pos.x, z - p.pos.z);
      if (d > 14) { p.pos.set(x, 0, z); p.route = []; p.placer(); }
      else if (d > 0.12) { p.court = d > 1.6; p.route = [[x, z]]; p.avancer(dt, p.court ? Math.min(11, 3 + d * 2.2) : 1.5); }
      else { p.marche = false; if (Math.hypot(moi.pos.x - x, moi.pos.z - z) < 4) p.regarder(moi.pos, dt); else p.dir.set(Math.cos(cap), 0, Math.sin(cap)); }
    }
    if (this.marque.visible) this.marque.rotation.z += dt * 1.5;

    this.dessinerVille(moi, dt, t);

    if (dt > 0.045) this.lent++; else this.lent = Math.max(0, this.lent - 1);
    if (this.lent > 90) {
      this.lent = 0;
      // Réduire les tampons, en conservant la même lumière et les mêmes ombres.
      const ombre = this.soleil.shadow;
      if (ombre.mapSize.x > 512) {
        ombre.dispose();
        ombre.map = null;
        ombre.mapSize.multiplyScalar(.5);
      } else if (this.rendu.getPixelRatio() > .85) {
        this.plafond = Math.max(.85, this.rendu.getPixelRatio() - .25);
        this.redimensionner();
      }
    }
    this.id = this.enPause ? 0 : requestAnimationFrame(this.boucle);
  };

  private dessinerVille(moi: Personne, dt: number, t: number) {
    // la camera suit, tourne en douceur ; le soleil suit pour garder l'ombre nette
    this.azimut += (this.azimutVise - this.azimut) * (1 - Math.exp(-8 * dt));
    this.cible.lerp(moi.pos, 1 - Math.exp(-6 * dt));
    const elev = 0.62, dist = 260;
    this.camera.position.set(this.cible.x + Math.cos(this.azimut) * Math.cos(elev) * dist, Math.sin(elev) * dist,
      this.cible.z + Math.sin(this.azimut) * Math.cos(elev) * dist);
    this.camera.lookAt(this.cible);
    if (this.vue === 'derriere') {
      // derriere le joueur : la camera rattrape sa direction (le plus court chemin d'angle)
      // (au joystick, elle tourne deja dans pasLibre ; le doigt pose ou tout juste leve garde la main)
      if (this.pointeurs.size && this.bouge) this.repriseSuivi = 1.2;
      const libre = this.repriseSuivi > 0;
      this.repriseSuivi = Math.max(0, this.repriseSuivi - dt);
      if (!this.touches.size && !this.joy) {
        // sur un trajet, elle prend le virage en douceur, sans jamais fouetter ; a l'arret, son elan s'eteint
        let vise = 0;
        if (moi.marche && !libre) {
          const d = Math.atan2(moi.dir.z, moi.dir.x) - this.capDos;
          vise = THREE.MathUtils.clamp(2.2 * Math.atan2(Math.sin(d), Math.cos(d)), -1.7, 1.7);
        }
        this.lacet += (vise - this.lacet) * (1 - Math.exp(-7 * dt));
        if (!vise && Math.abs(this.lacet) < .004) this.lacet = 0;
        this.capDos += this.lacet * dt;
      }
      const cx = Math.cos(this.capDos), cz = Math.sin(this.capDos);
      if (this.auSol) {
        const {x,z} = moi.pos;
        const y = this.solVille.hauteur(x,z) + 1.62;
        this.dos.position.set(x,y,z);
        this.dos.lookAt(x+cx,y+Math.tan(this.regard*.95),z+cz);
        const fov = THREE.MathUtils.clamp(80 - 20*this.dos.aspect, 48, 72);
        if (this.dos.near !== .06 || this.dos.fov !== fov) {
          this.dos.near = .06;
          this.dos.fov = fov;
          this.dos.updateProjectionMatrix();
        }
      } else {
        const maison=this.entreesVille.maison;
        const loin=maison ? Math.max(0,Math.min(1,(10-Math.hypot(moi.pos.x-maison.mur[0],moi.pos.z-maison.mur[1]))/6)) : 0;
        // Un recul plus long et une focale moins large limitent le grossissement
        // du premier plan par rapport aux sièges. La collision reste prioritaire.
        const stade = proximiteTribune(moi.pos.x, moi.pos.z);
        const souhait = 4.4 + loin * 2.7 + stade * .22;
        const libre = this.terrain.reculCamera(moi.pos.x, moi.pos.z, cx, cz, souhait);
        // Ne jamais passer à la verticale de la tête, même dos au mur.
        const recul = Math.max(3.4, libre);
        const haut = 2.3 - .76*stade + .42*loin - this.regard*.74;
        const vx = moi.pos.x - cx * recul, vz = moi.pos.z - cz * recul;
        _vDos.set(vx, SOL + haut, vz);
        this.dos.position.lerp(_vDos, this.initialiserDos ? 1 : 1 - Math.exp(-14 * dt));
        this.initialiserDos = false;
        // Un demi-tour rapide peut faire passer l'interpolation par le joueur.
        const dx = moi.pos.x - this.dos.position.x, dz = moi.pos.z - this.dos.position.z;
        let distance = Math.hypot(dx, dz);
        if (distance < 3.35 || dx*cx + dz*cz < distance*.85) {
          this.dos.position.copy(_vDos);
          distance = recul;
        }
        const devant = Math.min(3, recul * .7);
        const angle=Math.atan2(this.dos.position.y-this.solVille.hauteur(moi.pos.x,moi.pos.z),distance);
        // Garder aussi la porte dans le champ lorsqu'un arbre réduit le recul.
        const cadre = stade * Math.max(0, Math.min(1, (distance - 4.15) / .47));
        const fov = 58 - 5 * cadre + Math.max(0, Math.min(1, (4.4 - recul) / 2)) * 20;
        // Couper les obstacles derrière le dos sur l'axe réellement affiché,
        // y compris pendant une rotation. Garder la silhouette et ses appuis.
        const axeX = (moi.pos.x - this.dos.position.x) / distance;
        const axeZ = (moi.pos.z - this.dos.position.z) / distance;
        const passage = this.terrain.reculCamera(moi.pos.x, moi.pos.z, axeX, axeZ, distance);
        const near = passage < distance ? Math.max(.1, distance - Math.max(.85, passage)) : .1;
        if(Math.abs(this.dos.fov-fov)>.05 || Math.abs(this.dos.near-near)>.015){
          this.dos.near=near;
          this.dos.fov=fov;
          this.dos.updateProjectionMatrix();
        }
        const maxY=this.dos.position.y-(distance+devant)*Math.tan(angle-this.dos.fov*Math.PI/360*.83);
        const regard = SOL + 1.25 + .59*loin + .4*cadre + this.regard*(.92 + .62*cadre)*Math.min(1,recul/4);
        // Viser dans l'axe du joueur pendant le rattrapage du mouvement tactile.
        this.dos.lookAt(moi.pos.x + axeX * devant, Math.min(regard,maxY), moi.pos.z + axeZ * devant);
      }
      this.cible.copy(moi.pos);
    }
    this.eclairer(dt,t,moi.pos);
    this.soleil.position.copy(this.cible).add(this.directionSoleil);
    this.soleil.target.position.copy(this.cible);
    if (this.rides) this.rides.offset.y = (t / 82000) % 1;
    moi.illustration.value = Math.min(.93,this.soleil.intensity*.27);
    moi.peindre(this.cam,this.solVille);

    const actualiserLoin=Math.floor(t/66)!==Math.floor((t-dt*1000)/66);
    for(const p of this.passants) {
      if(!actualiserLoin && p.pos.distanceToSquared(moi.pos)>36)continue;
      p.illustration.value=moi.illustration.value;
      p.peindre(this.cam,this.solVille);
    }
    for(const {p} of [...this.habitants.values(),...this.distants.values()]) {
      if(!actualiserLoin && p.pos.distanceToSquared(moi.pos)>36)continue;
      p.illustration.value=moi.illustration.value;
      p.peindre(this.cam,this.solVille);
    }

    this.cam.updateMatrixWorld();
    _E.copy(moi.pos); _E.y = 1;
    _E.applyMatrix4(this.cam.matrixWorldInverse);
    const profondeur = -_E.z;
    _E.applyMatrix4(this.cam.projectionMatrix);
    const cv = this.rendu.domElement;
    const rayon = this.vue === 'dessus' ? cv.width / this.camera.right : .27 * cv.height;
    this.fenetre.set((_E.x+1)*cv.width/2,(_E.y+1)*cv.height/2,profondeur-(this.vue === 'derriere' ? .4 : 1),rayon);
    this.tracerTrajet(moi);
    this.voute.animer(t, this.vue === 'derriere');
    if (this.auSol) {
      // Pas de découpe des façades ni de modèle devant les yeux. Restaurer
      // l'état exact pour les défis de rue, les cinématiques et le retour dos.
      this.fenetre.set(-1e3,-1e3,0,0);
      const visibles = moi.elementsVisibles().filter(o => o.visible);
      visibles.forEach(o => o.visible = false);
      try { this.rendu.render(this.scene, this.cam); }
      finally { visibles.forEach(o => o.visible = true); }
    } else this.rendu.render(this.scene, this.cam);
    this.lesEtiquettes();

  }

  private lesEtiquettes() {
    const l = this.hote.clientWidth, h = this.hote.clientHeight;
    // un vecteur pour toutes (plus de clone par habitant et par image), et le style n'est ecrit que s'il change
    const noms: [number, number, number][] = [];
    const placer = (el: HTMLElement, p: THREE.Vector3, y0: number, marge: number, demiLargeur = 0) => {
      _E.copy(p); if (y0) _E.y = y0; _E.project(this.cam);
      const x = (_E.x + 1) / 2 * l, y = (1 - _E.y) / 2 * h;
      const dehors = _E.z < -1 || _E.z > 1 || (this.vue === 'derriere' && p.distanceToSquared(this.dos.position) > 85 ** 2) || x < -marge || x > l + marge || y < -20 || y > h + 40;
      const masque = dehors || (demiLargeur && noms.some(([u, v, r]) => Math.abs(u - x) < r + demiLargeur && Math.abs(v - y) < 29));
      if (!masque && demiLargeur) noms.push([x, y, demiLargeur]);
      const d = masque ? 'none' : '';
      if (el.style.display !== d) el.style.display = d;
      if (!masque) el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%,-100%)`;
    };
    // Remplacer l’étiquette de destination par l’objectif seulement quand
    // son bouton est visible et que la porte tient dans le champ.
    let ancre = false;
    if (this.o.surCap && this.guideLieu && this.moi) {
      const [x,z] = this.portes[this.guideLieu];
      const dx = x - this.moi.pos.x, dz = z - this.moi.pos.z;
      const cap = this.vue === 'dessus' ? this.azimut + Math.PI : this.capDos;
      const d = Math.hypot(dx, dz);
      const cible = this.guideLieu === 'stade' ? plaqueStade : this.portes[this.guideLieu];
      _E.set(cible[0], 3.8, cible[1]).project(this.cam);
      const px = (1 + _E.x) * l / 2, py = (1 - _E.y) * h / 2;
      const visible = this.vue === 'derriere' && d > 4 && d < 85 && Math.abs(_E.z) <= 1
        && px > 0 && px < l && py > 125 && py < h*.65;
      ancre = this.o.surCap(Math.atan2(dz, dx) - cap, d, visible ? px : undefined, visible ? py : undefined, l);
      if (ancre) noms.push([px,py,115]);
    } else if (!this.o.surCap) this.laFleche(l, h);
    for (const [, g] of this.habitants) {
      if (this.vue === 'derriere' && this.moi && g.p.pos.distanceToSquared(this.moi.pos) > 10 ** 2) {
        g.el.style.display = 'none';
      } else placer(g.el, g.p.pos, 2.5, 60, 12 + (g.el.textContent?.length ?? 0)*3.5);
    }
    for (const { el, p, l:lieu } of this.etiquettes) {
      if (ancre && lieu === this.guideLieu) {
        el.style.display = 'none';
        continue;
      }
      if (this.vue === 'derriere' && this.moi && this.guideLieu !== lieu && p.distanceToSquared(this.moi.pos) > 24 ** 2) {
        if (el.style.display !== 'none') el.style.display = 'none';
        continue;
      }
      // Les autres adresses ne doivent pas apparaître à travers la façade.
      // Garder accessibles la destination guidée et les portes à proximité.
      if (this.vue === 'derriere' && this.moi && this.entreesVille[lieu] && this.guideLieu !== lieu) {
        const d2 = p.distanceToSquared(this.moi.pos);
        if (d2 > 15 ** 2 && d2 <= 85 ** 2 && !this.terrain.direct([this.moi.pos.x, this.moi.pos.z], this.portes[lieu])) {
          if (el.style.display !== 'none') el.style.display = 'none';
          continue;
        }
      }
      if (this.vue === 'derriere' && this.moi && Math.hypot(this.moi.pos.x-p.x,this.moi.pos.z-p.z)<4) {
        el.style.display = '';
        el.style.transform = `translate(${l/2}px, ${h*.43}px) translate(-50%,-100%)`;
        noms.push([l / 2, h * .43, 115]);
      } else if(this.vue==='derriere' && this.entreesVille[lieu] && this.moi && p.distanceToSquared(this.moi.pos)<225) {
        // À courte distance le linteau peut sortir du cadre. Ancrer le
        // bouton au vitrage, sous le nom peint, sans perdre la cible tactile.
        placer(el,p,2.1,80,14+(el.textContent?.length??0)*3.9);
      } else placer(el, p, this.vue === 'derriere' ? 3 : 0, 80, 14 + (el.textContent?.length ?? 0) * 3.9);
    }
    // la mini-carte et la personne a portee : une image sur six suffit
    if (!this.o.regieLocale && ++this.compteMini % 6 === 0) {
      if (this.vue === 'dessus') this.laMiniCarte();
      if (this.mini) this.mini.hidden = this.vue !== 'dessus';
      this.aPortee();
    }
  }

  /* ------------------------------------------------------------ la mini-carte, a portee de voix */

  private compteMini = 0;
  private mini: HTMLCanvasElement | null = null;
  private donneesEau: P2[][] = [];
  private rides?: THREE.Texture;
  private fondMini: HTMLCanvasElement | null = null;
  private boiteMini = { x0: 0, z0: 0, k: 1 };
  private proche: string | null = null;
  private regardCroise: VoisinId | null = null;
  /** Le rayon montre autour du joueur, en metres ; le rayon de la mini-carte a l'ecran, en pixels. */
  private static RAYON_MINI = 220;
  private static TAILLE_MINI = 112;

  /** Les rues dessinees une fois pour toutes (1 px = 2 m), la mini-carte n'en decoupe qu'un disque. */
  private leFondMini() {
    const r = this.pietons; if (!r || !r.xs.length) return null;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.xs.length; i++) { x0 = Math.min(x0, r.xs[i]); x1 = Math.max(x1, r.xs[i]); z0 = Math.min(z0, r.zs[i]); z1 = Math.max(z1, r.zs[i]); }
    const k = 0.5, c = document.createElement('canvas');
    c.width = Math.ceil((x1 - x0) * k) + 4; c.height = Math.ceil((z1 - z0) * k) + 4;
    const g = c.getContext('2d')!;
    g.fillStyle = '#7CC6F5';
    for (const polygone of this.donneesEau) {
      g.beginPath();
      for (const [x,z] of polygone) g.lineTo((x-x0)*k+2,(z-z0)*k+2);
      g.closePath(); g.fill();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < r.xs.length; i++) for (const j of r.adj[i]) if (j > i) {
      g.moveTo((r.xs[i] - x0) * k + 2, (r.zs[i] - z0) * k + 2); g.lineTo((r.xs[j] - x0) * k + 2, (r.zs[j] - z0) * k + 2);
    }
    g.stroke();
    this.boiteMini = { x0: x0 - 2 / k, z0: z0 - 2 / k, k };
    return c;
  }

  /**
   * LA MINI-CARTE (docs/carriere-athlete.md, tranche 5, point 3) : un disque en bas a gauche, tourne comme
   * l'ecran (le haut de la carte = le haut de l'ecran, en vue de dessus comme derriere le joueur), le joueur
   * au centre, les lieux, les gens, et le lieu du guide en or (au bord du disque s'il est loin).
   */
  private laMiniCarte() {
    if (!this.moi) return;
    if (!this.mini) {
      const c = this.mini = document.createElement('canvas');
      const T = Ville.TAILLE_MINI, dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = c.height = T * dpr;
      // au-dessus de « A faire », qui donne sa hauteur (--bas-ville, carriere-clair.css)
      c.style.cssText = `position:absolute;left:max(env(safe-area-inset-left),0.5rem);bottom:calc(var(--bas-ville,0px) + 1.4rem);width:${T}px;height:${T}px;`
        + 'border-radius:999px;pointer-events:none;z-index:2;box-shadow:0 4px 14px #0b225055;border:3px solid #FFFDF4';
      c.setAttribute('aria-hidden', 'true');
      this.hote.appendChild(c);
    }
    this.fondMini ||= this.leFondMini();
    const c = this.mini, g = c.getContext('2d')!, T = c.width, R = T / 2, m = R / Ville.RAYON_MINI;
    // le haut de l'ecran, au sol : la direction ou regarde la camera
    // (camera a la verticale : son « haut » fait le cap)
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion).setY(0);
    if (f.lengthSq() < 1e-6) f.set(0, 1, 0).applyQuaternion(this.cam.quaternion).setY(0);
    f.normalize();
    const angle = Math.atan2(f.x, -f.z);   // tourner le monde pour que `f` pointe vers le haut
    const px = this.moi.pos.x, pz = this.moi.pos.z;
    const ecran = (x: number, z: number): [number, number] => {
      const dx = x - px, dz = z - pz, c_ = Math.cos(-angle), s_ = Math.sin(-angle);
      return [R + (dx * c_ - dz * s_) * m, R + (dx * s_ + dz * c_) * m];
    };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, T, T);
    g.save(); g.beginPath(); g.arc(R, R, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#B9DFA4'; g.fillRect(0, 0, T, T);
    if (this.fondMini) {
      const b = this.boiteMini, e = m / b.k;
      g.translate(R, R); g.rotate(-angle); g.scale(e, e);
      g.drawImage(this.fondMini, -(px - b.x0) * b.k, -(pz - b.z0) * b.k);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    for (const l of Object.keys(this.portes) as Lieu[]) {
      const [x, y] = ecran(this.portes[l][0], this.portes[l][1]);
      if ((x - R) ** 2 + (y - R) ** 2 > R * R || l === this.guideLieu) continue;
      g.fillStyle = '#0B2250'; g.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    if (this.lieuVise && balade(this.lieuVise)) {
      g.strokeStyle = '#67e8f9'; g.lineWidth = 3; g.beginPath(); g.moveTo(R,R);
      for (const p of this.moi.route) g.lineTo(...ecran(...p));
      g.stroke();
    }
    g.fillStyle = '#7FC8FF';
    for (const [, h] of this.habitants) {
      const [x, y] = ecran(h.p.pos.x, h.p.pos.z);
      g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
    }
    // le lieu du guide : en or, ramene au bord s'il sort du disque
    const vise = this.guideLieu && this.portes[this.guideLieu];
    if (vise) {
      let [x, y] = ecran(vise[0], vise[1]);
      const d = Math.hypot(x - R, y - R), bord = R - 7;
      if (d > bord) { x = R + (x - R) * bord / d; y = R + (y - R) * bord / d; }
      g.fillStyle = '#F5C542'; g.strokeStyle = '#111'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.restore();
    // le joueur : une pointe verte tournee vers sa marche
    const dir = this.moi.dir, a = Math.atan2(dir.x, -dir.z) - angle;
    g.save(); g.translate(R, R); g.rotate(a);
    g.fillStyle = '#3DDC84'; g.strokeStyle = '#04120B'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.5); g.lineTo(-6.5, 7); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }

  /** La personne la plus proche a moins de 4 m (ou personne) : prevenir l'ecran quand elle change. */
  private aPortee() {
    if (!this.moi || this.enPause) return;
    let id: string | null = null, best = 4;
    // celle a qui l'on allait parler le reste jusqu'a 5 m : le bouton ne saute pas d'une personne a l'autre
    const dej = this.proche && this.habitants.get(this.proche);
    if (dej && Math.hypot(dej.p.pos.x - this.moi.pos.x, dej.p.pos.z - this.moi.pos.z) < 5) return;
    for (const [k, h] of this.habitants) {
      const d = Math.hypot(h.p.pos.x - this.moi.pos.x, h.p.pos.z - this.moi.pos.z);
      if (d < best) { best = d; id = k; }
    }
    for (const [i,p] of this.passants.entries()) {
      const d=p.pos.distanceTo(this.moi.pos);
      if(QUARTIER[i]===this.compagnon)continue;
      // Éviter que deux personnes côte à côte échangent le bouton à chaque pas.
      const priorite=d-(this.proche===QUARTIER[i] ? .45 : 0);
      if(d<4 && priorite<best){id=QUARTIER[i];best=priorite}
    }
    if (id !== this.proche) { this.proche = id; this.o.surProche?.(id); }
    // Ne jamais déclencher une invitation de dos, à travers un mur ou depuis la carte.
    const i=QUARTIER.findIndex(cle=>cle===id);
    const p=this.passants[i], moi=this.moi;
    const rival=this.vue==='derriere' && p && !p.retrait && gabaritDe(p.corps.look) && gabaritDe(moi.corps.look) &&
      regardsCroises(moi.pos,this.capDos,p.pos,p.dir) &&
      this.terrain.direct([moi.pos.x,moi.pos.z],[p.pos.x,p.pos.z]) ? QUARTIER[i] : null;
    if(rival!==this.regardCroise) { this.regardCroise=rival; this.o.surRegard?.(rival); }
  }

  /** La fleche du guide : au bord de l'ecran, tournee vers le lieu conseille, avec la distance. */
  private laFleche(l: number, h: number) {
    const lieu = this.guideLieu, porte = lieu && this.portes[lieu];
    if (!this.fleche) {
      const f = this.fleche = document.createElement('div');
      f.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:3;display:none;'
        + 'width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:999px;background:#F5C542;color:#111;'
        + 'box-shadow:0 4px 14px rgba(0,0,0,.4);font:900 10px system-ui,sans-serif;'
        + 'display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1';
      f.innerHTML = '<span style="font-size:22px;display:block">➜</span><span></span>';
      this.hote.appendChild(f);
    }
    const f = this.fleche;
    if (!porte || !this.moi) { if (f.style.display !== 'none') f.style.display = 'none'; return; }
    _E.set(porte[0], 3, porte[1]).project(this.cam);
    let x = (_E.x + 1) / 2 * l, y = (1 - _E.y) / 2 * h;
    if (_E.z > 1) { x = l - x; y = h - y; }   // derriere la camera : la projection est inversee
    const dans = _E.z <= 1 && x > 30 && x < l - 30 && y > 30 && y < h - 30;
    if (dans) { if (f.style.display !== 'none') f.style.display = 'none'; return; }
    // le bord de l'ecran, sur la droite qui va du centre au lieu (hors des bandeaux du haut et du bas)
    const cx = l / 2, cy = h / 2, dx = x - cx, dy = y - cy;
    const k = Math.min((l / 2 - 92) / Math.max(1e-3, Math.abs(dx)), (h / 2 - 140) / Math.max(1e-3, Math.abs(dy)));
    if (f.style.display !== 'flex') f.style.display = 'flex';
    f.style.transform = `translate(${(cx + dx * k).toFixed(0)}px, ${(cy + dy * k).toFixed(0)}px)`;
    (f.firstChild as HTMLElement).style.transform = `rotate(${Math.atan2(dy, dx).toFixed(2)}rad)`;
    const m = Math.round(Math.hypot(porte[0] - this.moi.pos.x, porte[1] - this.moi.pos.z) / 10) * 10;
    (f.lastChild as HTMLElement).textContent = m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`;

  }
}
