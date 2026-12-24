// LE CHARGEUR GLB COMMUN : Meshopt (geometrie) + KTX2/Basis (textures compressees du GPU).
// Un seul KTX2Loader pour tout le jeu (ses workers de transcodage sont partages).
// Chaque moteur appelle brancherKTX2(rendu) des qu'il a son WebGLRenderer : le transcodeur
// doit savoir quels formats le GPU lit (ASTC, ETC, BC...) avant le premier GLB en KTX2.
// Les decodeurs Basis sont servis depuis public/basis/ (copies de three/examples/jsm/libs/basis).
import type { CompressedTexture, WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { stabiliserDos } from './course-3d/dorsaux';
import { separerLesJambes } from './athlete/entrejambe';
import { delierLesJambes } from './athlete/fourche';
import { EST_TEST } from './canal';

const ktx2 = new KTX2Loader().setTranscoderPath(((import.meta as any).env?.BASE_URL || '/') + 'basis/');
let detecte = false;
let pret!: () => void;
const detection = new Promise<void>(r => { pret = r; });

export function brancherKTX2(rendu: WebGLRenderer): void {
  if (detecte) return; // meme appareil, meme GPU : la premiere detection vaut pour tous les moteurs
  ktx2.detectSupport(rendu);
  detecte = true;
  pret();
}

/** Une texture .ktx2 seule (texture-stable.ts), par le meme transcodeur. Attend brancherKTX2 ; sans moteur
 *  au bout de 8 s, echoue (l'appelant lit alors son .jpg). */
export function chargerKTX2(url: string): Promise<CompressedTexture> {
  const delai = new Promise<never>((_, non) => setTimeout(() => { if (!detecte) non(new Error('KTX2 : pas de moteur')); }, 8000));
  return Promise.race([detection, delai]).then(() => ktx2.loadAsync(url) as Promise<CompressedTexture>);
}

export function chargeurGLTF(): GLTFLoader {
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
  // (chaque corps pro, ou qu'il soit charge — course, ville, avatar, carriere —, a ses deux jambes distinctes :
  //  athlete/entrejambe.ts. Les boss et les mascottes ont le meme squelette, pas le meme maillage : on ne les touche pas.)
  const charger = l.load.bind(l);
  l.load = (url, fini, ...reste) => charger(url, (g) => {
    if (/premium\/pro-[^/]*\.glb/.test(url)) {
      try { separerLesJambes(g.scene); } catch (e) { console.warn('entrejambe', url, e); }
      try { stabiliserDos(g.scene); } catch (e) { console.warn('dorsaux', url, e); }
    } else if (EST_TEST) {
      // les corps premium Tripo (athlete/fourche.ts, venu de main le 08/12 : canal de test seul) — pas les pros,
      // que separerLesJambes vient de traiter
      try { delierLesJambes(g.scene); } catch (e) { console.warn('fourche', url, e); }
    }
    fini(g);
  }, ...reste);
  return l;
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
