// LE CHARGEUR GLB COMMUN : Meshopt (geometrie) + KTX2/Basis (textures compressees du GPU).
// Un seul KTX2Loader pour tout le jeu (ses workers de transcodage sont partages).
// Chaque moteur appelle brancherKTX2(rendu) des qu'il a son WebGLRenderer : le transcodeur
// doit savoir quels formats le GPU lit (ASTC, ETC, BC...) avant le premier GLB en KTX2.
// Les decodeurs Basis sont servis depuis public/basis/ (copies de three/examples/jsm/libs/basis).
import type { WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { delierLesJambes } from './athlete/fourche';
import { EST_TEST } from './canal';

const ktx2 = new KTX2Loader().setTranscoderPath(((import.meta as any).env?.BASE_URL || '/') + 'basis/');
let detecte = false;

export function brancherKTX2(rendu: WebGLRenderer): void {
  if (detecte) return; // meme appareil, meme GPU : la premiere detection vaut pour tous les moteurs
  ktx2.detectSupport(rendu);
  detecte = true;
}

export function chargeurGLTF(): GLTFLoader {
  // (chaque corps premium charge, ou qu'il le soit — course, avatar, carriere, ville —, rend ses cuisses a leur
  //  jambe : athlete/fourche.ts. Sans effet sur un modele qui n'a pas leur squelette. SUR LE CANAL DE TEST SEUL pour
  //  l'instant, 08/12/2026 : « pousse sur test ».)
  const chargeur = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
  if (EST_TEST) chargeur.register(() => ({ name: 'sprinter_jambes', afterRoot: async (g: any) => { delierLesJambes(g.scene); } }) as any);
  return chargeur;
}

/** UN FICHIER DEMANDE D'AVANCE, sans l'ouvrir : il attend dans le cache du navigateur (l'entree des boss de la Legende,
 *  course-3d/entree-boss.ts). Lu jusqu'au bout — un corps de reponse que personne ne lit s'arrete en route — et en priorite. */
const enRoute = new Map<string, Promise<boolean>>();
export function rapprocherFichier(url: string): Promise<boolean> {
  let p = enRoute.get(url);
  if (!p) {
    p = fetch(url, { priority: 'high' } as RequestInit).then(async (r) => { await r.arrayBuffer(); return r.ok; }).catch(() => false);
    enRoute.set(url, p);
  }
  return p;
}
/** Ce fichier descend deja : l'ouvrir apres, pour ne pas le telecharger deux fois. */
export const fichierEnRoute = (url: string): Promise<unknown> => enRoute.get(url) ?? Promise.resolve();
