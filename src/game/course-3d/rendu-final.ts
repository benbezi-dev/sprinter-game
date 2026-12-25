// LE RENDU FINAL DE LA COURSE 3D — halo lumineux (bloom) et rendu des couleurs (2/12/2026).
//
// LE HALO EST ACTIF PAR DEFAUT depuis le 2/12/2026 (« active le halo pour tout le monde », l'auteur) ;
// ?bloom=0 rend le dessin direct d'avant, pour comparer ou mesurer. AgX reste a l'essai.
//   halo      les LED, projecteurs, ciel de nuit et l'or debordent d'un halo doux. Seulement aux
//             palier 3 seulement (10/12 : le palier 2 gardait le rendu direct). Le tampon intermediaire
//             garde l'anticrenelage (4 echantillons), sinon les lignes de couloir s'escalieraient.
//   ?ton=agx  rendu des couleurs AgX au lieu d'ACES : les blancs brulent moins, les couleurs vives
//             tournent moins au jaune. Marche avec ou sans bloom.
// Le film d'apres course recopie la toile juste apres : la derniere passe dessine a l'ecran, la
// copie reste donc bonne.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Q } from './reglages';
import { palierProgrammes } from './paliers';
import { mondeCourant } from '../mondes';

export const BLOOM_DEMANDE = Q.get('bloom') !== '0';
export const TON_AGX = Q.get('ton') === 'agx';

let composeur: EffectComposer | null = null;
let passeRendu: RenderPass | null = null;
let passeHalo: UnrealBloomPass | null = null;
const taille = new THREE.Vector2();
let largeur = 0, hauteur = 0, ratio = 0, refuse = false;

/** Le rendu des couleurs choisi (appele une fois, a la creation du renderer). */
export function appliquerLeTon(r: THREE.WebGLRenderer) {
  if (TON_AGX && r.toneMapping !== THREE.NoToneMapping) r.toneMapping = THREE.AgXToneMapping;
}

function preparer(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  r.getSize(taille);
  const pr = r.getPixelRatio();
  if (!composeur) {
    const cible = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composeur = new EffectComposer(r, cible);
    passeRendu = new RenderPass(scene, camera);
    // force, rayon, seuil : un halo discret, seules les vraies sources (au-dela du blanc) debordent
    passeHalo = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.45, 0.92);
    composeur.addPass(passeRendu);
    composeur.addPass(passeHalo);
    // LA DERNIERE PASSE NE PERMUTE PAS LES TAMPONS (14/12/2026, perf mobile). OutputPass dessine a l'ecran, mais
    // garde needsSwap = true : a chaque image, le composeur echangeait ses deux tampons, et la passe de rendu
    // ecrivait une image dans l'un, l'image suivante dans l'autre. Les DEUX etaient donc alloues : deux fois
    // couleur flottante x 4 echantillons + profondeur x 4 + resolution, 61 Mo mesures au Pixel 5 (palier 2) au
    // lieu de 30. Sans permutation, la passe de rendu, le halo et la sortie lisent et ecrivent toujours le meme
    // tampon : image identique, le second n'est jamais cree.
    const sortie = new OutputPass();
    sortie.needsSwap = false;
    composeur.addPass(sortie);
  }
  passeRendu!.scene = scene;
  passeRendu!.camera = camera;
  if (taille.x !== largeur || taille.y !== hauteur || pr !== ratio) {
    largeur = taille.x; hauteur = taille.y; ratio = pr;
    composeur.setPixelRatio(pr);
    composeur.setSize(largeur, hauteur);
  }
}

/** Le halo est-il actif pour la scene ? Il suit le palier des programmes (paliers.ts), au palier 3 seulement (10/12). */
// PAS DE HALO DANS JUMPER (9/12/2026, l'auteur : « les assets ont des halos de lumiere, retire-les »)
function haloActif() { return BLOOM_DEMANDE && palierProgrammes >= 3 && !refuse && mondeCourant() !== 'jumper'; }

/** L'image est dessinee droit a l'ecran, sans tampon : ses couleurs sont deja celles de l'ecran (entree-boss.ts).
 * PAS DE HALO DANS JUMPER (9/12/2026, l'auteur : « les assets ont des halos de lumiere, retire-les ») */
export const renduDirect = () => !haloActif();

/** Dessine l'image de la course : avec halo si demande et si le palier le permet, sinon comme avant. */
export function dessinerLaCourse(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, noir = 0) {
  if (!haloActif()) { r.render(scene, camera); return; }
  try {
    preparer(r, scene, camera);
    // Les lignes ont déjà leur lueur. Dans le noir, les grands rayons se
    // superposent entre les couloirs et voilent le coureur. Suivre l'extinction
    // et restituer les réglages habituels dès la sortie de la salle.
    const halo = passeHalo!;
    halo.strength = THREE.MathUtils.lerp(0.38, 0.065, noir);
    halo.radius = THREE.MathUtils.lerp(0.45, 0.08, noir);
    halo.threshold = THREE.MathUtils.lerp(0.92, 1.15, noir);
    composeur!.render();
  } catch {
    // un appareil qui refuse le tampon flottant garde le rendu direct, pour toute la partie
    composeur = null; refuse = true;
    (globalThis as any).__bloomRefuse = true;
    r.render(scene, camera);
  }
}

/** Precompile les passes du halo quand il est actif (10/12) : son composeur a ses propres programmes, que
 *  compileAsync(scene) ne voit pas. Appele une fois le stade pret, jamais en course. Ne rejette pas. */
export function precompilerLeHalo(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  if (!haloActif()) return;
  try { preparer(r, scene, camera); composeur!.render(); }
  catch { composeur = null; refuse = true; (globalThis as any).__bloomRefuse = true; }
}
