// UNE TEXTURE QUI N'EST JAMAIS NOIRE (27/10/2026).
//
// « La piste est noire a l'ouverture de la partie avant de prendre ses couleurs ; elle doit etre stable des
// l'ouverture » (l'auteur, 27/10). Une texture de TextureLoader.load() n'a pas d'image tant que le fichier
// n'est pas arrive : la matiere qui la lit sort NOIRE pendant ce temps (le tartan de 0,5 a 0,7 Mo de la salle
// et d'Amsalem), et la lumiere cuite de la salle n'arrivait qu'apres, en changeant la matiere en cours de route.
//
// Ici, des la premiere image, la texture lit une toile AUX DIMENSIONS DU FICHIER, peinte de sa teinte moyenne
// (mesuree sur le fichier, zones utiles seulement) ; quand le fichier arrive, il est peint dans cette meme toile.
// Meme taille : three garde son allocation (texStorage2D est a dimensions fixes — changer d'image pour une autre
// taille la casserait), aucune matiere ne change. Une toile par fichier, partagee (THREE.Source) par toutes les
// textures qui le lisent : la course suivante l'a deja.

import * as THREE from 'three';

type Fichier = { moy: [number, number, number]; l: number; h: number };
/** Les fichiers de piste et de lumiere : teinte moyenne (octets du fichier) et dimensions, mesurees le 27/10. */
export const FICHIERS = {
  'modeles/salle/textures/tartan.jpg': { moy: [208, 208, 208], l: 1024, h: 1024 },
  'modeles/salle/textures/tartan-relief.jpg': { moy: [127, 128, 239], l: 1024, h: 1024 },
  'modeles/salle/textures/tartan-rugosite.jpg': { moy: [194, 194, 194], l: 1024, h: 1024 },
  'modeles/salle/textures/bois-chene.jpg': { moy: [162, 117, 84], l: 1024, h: 1024 },
  'modeles/salle/textures/bois-chene-relief.jpg': { moy: [128, 127, 255], l: 1024, h: 1024 },
  'modeles/salle/textures/bardage.jpg': { moy: [142, 142, 142], l: 1024, h: 1024 },
  'modeles/salle/textures/bardage-relief.jpg': { moy: [128, 128, 244], l: 1024, h: 1024 },
  'modeles/salle/lumiere-coque.jpg': { moy: [124, 123, 125], l: 2048, h: 2048 },
  'modeles/salle/lumiere-sol.jpg': { moy: [166, 162, 156], l: 2048, h: 1316 },
  'modeles/salle/lumiere-coque-nuit.jpg': { moy: [110, 108, 110], l: 2048, h: 2048 },
  'modeles/salle/lumiere-sol-nuit.jpg': { moy: [152, 146, 141], l: 2048, h: 1316 },
  // les memes en 1024 px, pour un telephone a petite memoire (salle-3d.ts ; scripts/optimize-assets.mjs, 14/12/2026)
  'modeles/salle/lumiere-coque-1024.jpg': { moy: [124, 123, 125], l: 1024, h: 1024 },
  'modeles/salle/lumiere-sol-1024.jpg': { moy: [166, 162, 156], l: 1024, h: 658 },
  'modeles/salle/lumiere-coque-nuit-1024.jpg': { moy: [110, 108, 110], l: 1024, h: 1024 },
  'modeles/salle/lumiere-sol-nuit-1024.jpg': { moy: [152, 146, 141], l: 1024, h: 658 },
} satisfies Record<string, Fichier>;
export type NomStable = keyof typeof FICHIERS;

const sources = new Map<string, THREE.Source>();

/** La texture du fichier `nom` (sous `base`) : sa teinte moyenne tout de suite, son image des qu'elle arrive. */
export function textureStable(base: string, nom: NomStable): THREE.Texture {
  let source = sources.get(nom);
  if (!source) {
    const f: Fichier = FICHIERS[nom];
    const toile = document.createElement('canvas'); toile.width = f.l; toile.height = f.h;
    const c = toile.getContext('2d')!;
    const peindre = () => { c.fillStyle = `rgb(${f.moy[0]},${f.moy[1]},${f.moy[2]})`; c.fillRect(0, 0, f.l, f.h); };
    peindre();
    const s = new THREE.Source(toile);
    source = s;
    sources.set(nom, s);
    // LA PISTE NOIRE EN MODE FANTOME (« les couleurs de la piste disparaissent lors d'une course mode fantome
    // 60 m », l'auteur, 02/11) : au telephone, le navigateur peut VIDER une toile 2D pour reprendre de la memoire
    // (app en arriere-plan, partie longue — la « perte de contexte » des toiles 2D). Vide, elle est noire et
    // transparente : au premier renvoi vers la carte graphique (contexte WebGL restaure, nouveau reglage de
    // texture), le tartan sortait NOIR, tout le reste intact. La toile ne sert donc plus qu'en attendant : des
    // que le fichier arrive, la source lit l'image elle-meme, qu'aucun navigateur ne vide. Et si la toile est
    // videe avant, on la repeint.
    let image: HTMLImageElement | null = null;
    toile.addEventListener('contextrestored', () => { if (!image) { peindre(); s.needsUpdate = true; } });
    // (un fichier absent : la teinte moyenne reste, la course aussi)
    new THREE.ImageLoader().loadAsync(base + nom).then(img => {
      image = img;
      // meme taille que la toile : three garde son allocation (voir plus haut) ; sinon, on peint dans la toile
      if (img.naturalWidth === f.l && img.naturalHeight === f.h) s.data = img;
      else c.drawImage(img, 0, 0, f.l, f.h);
      s.needsUpdate = true;
    }, () => {});
  }
  const t = new THREE.Texture();
  t.source = source;
  t.needsUpdate = true;
  return t;
}

// LES TEXTURES PEINTES PAR LE JEU NE DEVIENNENT PLUS NOIRES (12/12/2026, « des zones deviennent noires sur la version
// web », l'auteur, deux captures de la salle : le plateau, les murs blancs et le tapis d'arrivee noirs, la piste et le
// bois intacts). La meme cause que la piste noire du 02/11 (plus haut), pour toutes les matieres DESSINEES : three
// relit la toile 2D a chaque renvoi vers la carte graphique (contexte WebGL restaure, texture liberee puis reprise),
// et un telephone a court de memoire peut l'avoir videe entre-temps. On ne garde donc pas la toile : ses pixels sont
// copies dans un ImageData, en memoire ordinaire, que le navigateur ne vide jamais ; la toile est rendue aussitot.
// Reserve aux dessins faits une fois. Une toile redessinee en continu (panneaux LED, ecran geant, chrono) se repare
// d'elle-meme au dessin suivant et reste une CanvasTexture.

/** Les pixels d'un dessin fait une fois, hors de portee du navigateur. `cv` est rendue : ne plus s'en servir. */
export function figerLaToile(cv: HTMLCanvasElement): ImageData {
  const px = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height);
  cv.width = cv.height = 0;
  return px;
}

/** Les pixels peints par `dessin`, figes. */
export function imagePeinte(dessin: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): ImageData {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  // (willReadFrequently : une toile en memoire ordinaire, relue sans attendre la carte graphique)
  dessin(cv.getContext('2d', { willReadFrequently: true })!, w, h);
  return figerLaToile(cv);
}

/** Une texture peinte une fois pour toutes. Pour la repeindre : `t.image = imagePeinte(...)`, aux memes dimensions. */
export function texturePeinte(dessin: (c: CanvasRenderingContext2D, w: number, h: number) => void, w: number, h: number): THREE.Texture {
  const t = new THREE.Texture();
  t.image = imagePeinte(dessin, w, h);
  t.needsUpdate = true;
  return t;
}
