// LES CARTES DE LUMIERE, ET CE QUI LES REFAIT QUAND LE TELEPHONE LES PERD (13/12/2026, l'auteur, capture de son
// telephone : « les personnages sont sombres, l'estrade est sombre »).
//
// Les corps tirent l'essentiel de leur lumiere d'une carte d'environnement, calculee une fois par la carte graphique.
// Un telephone qui manque de memoire, ou qui passe en arriere-plan, peut perdre son contexte WebGL : three renvoie alors
// toutes les images qu'il a gardees, mais pas celles qu'il a calculees. La carte revenait vide, et les corps restaient
// noirs jusqu'a la fin de la partie (reproduit avec WEBGL_lose_context). On les recalcule donc au retour du contexte.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const cartes = new Map<string, { tex: THREE.Texture; faire: () => THREE.Texture }>();
/** L'ancienne carte → la neuve, pour ceux qui en gardent une sous la main. */
const remplacees = new Map<THREE.Texture, THREE.Texture>();
let perdu = false;

/** Une carte de lumiere, calculee a la premiere demande. */
export function carteDeLumiere(nom: string, faire: () => THREE.Texture): THREE.Texture {
  let c = cartes.get(nom);
  if (!c) cartes.set(nom, c = { tex: faire(), faire });
  return c.tex;
}

/** La piece blanche eclairee de partout (RoomEnvironment) : la lumiere des corps. */
export const pieceBlanche = (r: THREE.WebGLRenderer) =>
  carteDeLumiere('piece', () => new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture);

/** La carte d'aujourd'hui pour celle-ci (elle-meme tant que rien n'a ete perdu). */
export function aJour(t: THREE.Texture | null): THREE.Texture | null {
  while (t && remplacees.has(t)) t = remplacees.get(t)!;
  return t;
}

/** A brancher sur la toile APRES la creation du renderer (three remet d'abord son propre etat). */
export function surveillerLeContexte(toile: HTMLCanvasElement) {
  toile.addEventListener('webglcontextrestored', () => { perdu = true; });
}

/** A chaque image : vrai si le contexte vient de revenir. Les cartes sont alors refaites, et remplacees dans `racine`. */
export function refaireLesCartes(racine: THREE.Object3D): boolean {
  if (!perdu) return false;
  perdu = false;
  for (const c of cartes.values()) { const avant = c.tex; c.tex = c.faire(); remplacees.set(avant, c.tex); }
  racine.traverse((o: any) => {
    for (const m of [].concat(o.material || []) as any[]) {
      if (m.envMap) m.envMap = aJour(m.envMap);
      for (const k in m.uniforms || {}) if (m.uniforms[k]?.value?.isTexture) m.uniforms[k].value = aJour(m.uniforms[k].value);
    }
  });
  if ((racine as THREE.Scene).environment) (racine as THREE.Scene).environment = aJour((racine as THREE.Scene).environment);
  return true;
}
