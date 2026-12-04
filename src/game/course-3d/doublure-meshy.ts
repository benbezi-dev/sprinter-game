// L'ESSAI MESHY (3/12/2026, l'auteur : « Si tu me garantis que Meshy m'apporte de meilleurs resultats, alors on passe
// sur cette voie ») : pendant la danse du joueur, son corps premium s'efface et le corps h1 de Meshy prend sa place,
// au meme endroit, a la meme taille, et joue SON PROPRE clip — sans transfert d'un squelette a l'autre (gestes.ts).
// C'est la comparaison : memes danses, meme camera, l'une transferee, l'autre native.
// Serveur de dev seulement, par l'adresse : ?doublure=meshy. Le fichier (50 Mo) n'est pas fait pour etre publie.
import * as THREE from 'three';
import { chargeurGLTF } from '../chargeur-gltf';
import { corps, chausserLaDoublure } from './corps';
import { Q } from './reglages';
import { tempsDeDanse } from './danse-victoire';

const URL_DOUBLURE = 'modeles/danses/h1-meshy-essai.glb';
const actif = !!(import.meta as any).env?.DEV && Q.get('doublure') === 'meshy';

type Doublure = { racine: THREE.Group; chausse?: boolean; mixer: THREE.AnimationMixer; clips: Map<string, THREE.AnimationClip>; nom: string; k: number };
let d: Doublure | null = null, demande = false;
const _S = new THREE.Matrix4(), _b = new THREE.Box3();

function charger() {
  if (demande) return;
  demande = true;
  chargeurGLTF().loadAsync(((import.meta as any).env?.BASE_URL || '/') + URL_DOUBLURE).then((g) => {
    const racine = new THREE.Group(); racine.matrixAutoUpdate = false; racine.add(g.scene);
    g.scene.traverse((o: any) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; } });
    d = { racine, mixer: new THREE.AnimationMixer(g.scene), clips: new Map(g.animations.map((a) => [a.name, a])), nom: '', k: 0 };
    (window as any).__doublure = d;   // (essai : a la console)
  }).catch((e) => console.warn('doublure meshy', e));
}

/** Cache la doublure (au debut de chaque image, comme les corps). */
export function cacherDoublure() { if (d) d.racine.visible = false; }

/** Apres poserLeCorps du joueur : s'il danse, la doublure Meshy prend la place de son corps. */
export function poserDoublure(r: any) {
  if (!actif) return;
  charger();
  if ((window as any).__sansDoublure) return;   // (la comparaison, a la console : le corps du jeu, meme image)
  const c = corps.get(r);
  if (!d || !c || !r.danseFete || !(r.danseT > 0)) return;
  if (!d.chausse) d.chausse = chausserLaDoublure(d.racine, r.look?.build === 'f', r.look?.shoe);   // (corps Meshy pieds nus)
  const clip = d.clips.get(r.danseFete);
  if (!clip) return;
  const parent = c.m.racine.parent;
  if (!parent) return;
  if (d.racine.parent !== parent) parent.add(d.racine);
  if (d.nom !== r.danseFete) {
    d.mixer.stopAllAction();
    const a = d.mixer.clipAction(clip); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play();
    d.nom = r.danseFete;
  }
  d.mixer.setTime(Math.min(tempsDeDanse(r), clip.duration - 1e-3));
  // LA TAILLE : mesuree une fois, au debut de la danse (debout), celle du corps du jeu a cet instant
  if (!d.k) {
    c.m.racine.updateMatrixWorld(true);
    const hJeu = _b.setFromObject(c.m.racine).max.z - _b.min.z;
    d.racine.matrix.copy(c.m.racine.matrix); d.racine.matrixWorldNeedsUpdate = true; d.racine.updateMatrixWorld(true);
    const hM = _b.setFromObject(d.racine).max.z - _b.min.z;
    d.k = hM > 0.1 ? hJeu / hM : 1;
  }
  d.racine.matrix.copy(c.m.racine.matrix).multiply(_S.makeScale(d.k, d.k, d.k));
  d.racine.matrixWorldNeedsUpdate = true;
  d.racine.visible = true;
  c.m.racine.visible = false;
}
