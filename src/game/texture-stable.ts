// UNE TEXTURE QUI N'EST JAMAIS NOIRE (27/10/2026).
//
// « La piste est noire a l'ouverture de la partie avant de prendre ses couleurs ; elle doit etre stable des
// l'ouverture » (l'auteur, 27/10). Une texture de TextureLoader.load() n'a pas d'image tant que le fichier
// n'est pas arrive : la matiere qui la lit sort NOIRE pendant ce temps (le tartan de 0,5 a 0,7 Mo de la salle
// et d'Amsalem), et la lumiere cuite de la salle n'arrivait qu'apres, en changeant la matiere en cours de route.
//
// Ici, des la premiere image, la texture lit la teinte moyenne du fichier (mesuree sur le fichier, zones utiles
// seulement) ; quand le fichier arrive, elle le lit, sans qu'aucune matiere change. Une source par fichier, partagee
// (THREE.Source) par toutes les textures qui le lisent : la course suivante l'a deja.
//
// LA SALLE EN KTX2 (14/12/2026, « faire fonctionner le jeu sur les telephones avec tres peu de memoire, sans perte de
// qualite », l'auteur). Les fichiers de la liste KTX2 sont lus en .ktx2 UASTC, A LEUR TAILLE (scripts/optimize-assets.mjs,
// PSNR controle >= 46 dB : l'ecart ne se voit pas) : la carte graphique les garde compresses, 1 octet par pixel au lieu
// de 4 — 25 Mo au lieu de 102 pour la salle de jour et de nuit. Le .jpg reste le repli (GPU ou fichier absent).
// L'attente n'est plus une toile aux dimensions du fichier (16 Mo de memoire pour une lumiere de 2048 px) : un pixel
// de la teinte moyenne. A l'arrivee du fichier, la texture est liberee puis lit une NOUVELLE source : three refait son
// allocation a la bonne taille et au bon format, et les matieres qui la lisent ne changent pas.

import * as THREE from 'three';
import { chargerKTX2 } from './chargeur-gltf';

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
} satisfies Record<string, Fichier>;
export type NomStable = keyof typeof FICHIERS;

/** Les fichiers qui ont leur .ktx2 (tous sauf tartan-relief : 32,7 dB en UASTC, son bruit de granules s'y perd).
 *  Ceux de textures/ y sont retournes de haut en bas (une texture compressee ne se retourne pas au chargement). */
const KTX2 = new Set<NomStable>([
  'modeles/salle/textures/tartan.jpg', 'modeles/salle/textures/tartan-rugosite.jpg',
  'modeles/salle/textures/bois-chene.jpg', 'modeles/salle/textures/bois-chene-relief.jpg',
  'modeles/salle/textures/bardage.jpg', 'modeles/salle/textures/bardage-relief.jpg',
  'modeles/salle/lumiere-coque.jpg', 'modeles/salle/lumiere-sol.jpg',
  'modeles/salle/lumiere-coque-nuit.jpg', 'modeles/salle/lumiere-sol-nuit.jpg',
]);

type Arrivee = { source: THREE.Source; comprime?: THREE.CompressedTexture };
const attentes = new Map<string, THREE.Source>();      // le pixel de teinte moyenne, par fichier
const arrivees = new Map<string, Arrivee>();           // le fichier arrive (compresse ou image), par fichier
const enAttente = new Map<string, THREE.Texture[]>();  // les textures qui lisent encore le pixel

/** `t` lit desormais le fichier arrive. */
function brancher(t: THREE.Texture, a: Arrivee) {
  t.dispose();   // (three libere l'attente ; au prochain dessin, nouvelle allocation, a la taille et au format du fichier)
  if (a.comprime) {
    const c = a.comprime as any, x = t as any;
    x.isCompressedTexture = true; x.mipmaps = c.mipmaps;
    t.format = c.format; t.type = c.type; t.generateMipmaps = false; t.flipY = false;
    // (l'espace de couleur reste celui de l'appelant : sRGB ou donnees, comme pour le .jpg)
  }
  t.source = a.source;
  t.needsUpdate = true;
}

function arriver(nom: string, a: Arrivee) {
  arrivees.set(nom, a);
  for (const t of enAttente.get(nom) || []) brancher(t, a);
  enAttente.delete(nom);
}

/** La texture du fichier `nom` (sous `base`) : sa teinte moyenne tout de suite, son image des qu'elle arrive. */
export function textureStable(base: string, nom: NomStable): THREE.Texture {
  const t = new THREE.Texture();
  const deja = arrivees.get(nom);
  if (deja) { brancher(t, deja); return t; }
  let attente = attentes.get(nom);
  if (!attente) {
    const f: Fichier = FICHIERS[nom];
    // (ImageData : de la memoire ordinaire, qu'aucun navigateur ne vide — voir plus bas)
    const px = new ImageData(1, 1); px.data.set([f.moy[0], f.moy[1], f.moy[2], 255]);
    attente = new THREE.Source(px);
    attentes.set(nom, attente);
    enAttente.set(nom, []);
    // LA PISTE NOIRE EN MODE FANTOME (02/11) : une toile 2D peut etre videe par le navigateur d'un telephone a
    // court de memoire ; l'image, les octets compresses et l'ImageData, jamais. (un fichier absent : la teinte
    // moyenne reste, la course aussi)
    const image = () => new THREE.ImageLoader().loadAsync(base + nom).then(img => arriver(nom, { source: new THREE.Source(img) }), () => {});
    if (KTX2.has(nom)) {
      chargerKTX2(base + nom.replace(/\.jpg$/, '.ktx2')).then(c => arriver(nom, { source: c.source, comprime: c }), image);
    } else image();
  }
  t.source = attente;
  t.needsUpdate = true;
  enAttente.get(nom)!.push(t);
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
