// DE LA PHOTO AU VISAGE (22/12/2026, MON VISAGE) : chercher le visage sur l'image prise, la recadrer sur lui, et la
// rendre prete a garder. Tout se calcule ici, sur l'appareil : aucune requete ne porte la photo.
import { lireReseau, type Reseau } from './reseau';
import { affinerVisage, trouverVisage, type Image4 } from './reperes';
import { peauNaturelle } from './fondre';
import { imageDe, pixelsDe } from './texture';
import type { Fiche } from './etat';
import urlDet from '../../assets/visage/detecteur.bin?url';
import urlRep from '../../assets/visage/reperes.bin?url';

/** `rit` : la bouche est ouverte ; le corps a la bouche fermee, un grand sourire s'y ecrase. */
export type Essai = Pick<Fiche, 'photo' | 'pts'> & { peau: [number, number, number]; rit: boolean };
export type Raison = 'aucun' | 'tourne' | 'loin' | 'coupe' | 'illisible' | 'reseau';
export type Analyse = { ok: true; essai: Essai } | { ok: false; raison: Raison; toile: HTMLCanvasElement | null };

const MAX = 1280, GRANDE = 2560, GARDE = 960;
/** La meme image, plus fine que celle ou l'on cherche le visage : le visage gardee y est decoupe. */
const fines = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
let reseaux: Promise<[Reseau, Reseau]> | null = null;
/** Les deux petits reseaux (1,4 Mo), demandes des l'ouverture de l'ecran : ils sont la quand la photo arrive. */
export const preparerDetection = () => (reseaux ||= Promise.all([urlDet, urlRep].map(async (u) => {
  const r = await fetch(u); if (!r.ok) throw new Error('visage ' + r.status);
  return lireReseau(await r.arrayBuffer());
})).catch((e) => { reseaux = null; throw e; }) as Promise<[Reseau, Reseau]>);

/** L'image du fichier ou de la camera, ramenee a une taille raisonnable. */
export function toileDe(src: CanvasImageSource, l: number, h: number): HTMLCanvasElement {
  const c = reduire(src, l, h, MAX);
  if (Math.max(l, h) > MAX * 1.2) fines.set(c, reduire(src, l, h, GRANDE));
  return c;
}
function reduire(src: CanvasImageSource, l: number, h: number, max: number): HTMLCanvasElement {
  const k = Math.min(1, max / Math.max(l, h)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(l * k)); c.height = Math.max(1, Math.round(h * k));
  const x = c.getContext('2d')!; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}
export async function toileDuFichier(f: Blob): Promise<HTMLCanvasElement> {
  const i = await imageDe(f);
  if (!i.naturalWidth || !i.naturalHeight) throw new Error('image vide');
  return toileDe(i, i.naturalWidth, i.naturalHeight);
}

/** Recadrer sur le visage et garder les reperes dans ce cadre. */
async function recadrer(vue: HTMLCanvasElement, reperes: Float32Array): Promise<Essai> {
  const c = fines.get(vue) || vue, z = c.width / vue.width, pts = z === 1 ? reperes : reperes.map((v) => v * z);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < 468; i++) { x0 = Math.min(x0, pts[i * 3]); x1 = Math.max(x1, pts[i * 3]); y0 = Math.min(y0, pts[i * 3 + 1]); y1 = Math.max(y1, pts[i * 3 + 1]); }
  const m = Math.max(x1 - x0, y1 - y0) * 0.12, X = Math.max(0, Math.floor(x0 - m)), Y = Math.max(0, Math.floor(y0 - m));
  const L = Math.max(8, Math.min(c.width, Math.ceil(x1 + m)) - X), H = Math.max(8, Math.min(c.height, Math.ceil(y1 + m)) - Y), k = Math.min(1, GARDE / Math.max(L, H));
  const t = document.createElement('canvas'); t.width = Math.round(L * k); t.height = Math.round(H * k);
  const g = t.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(c, X, Y, L, H, 0, 0, t.width, t.height);
  const p = new Float32Array(468 * 3);
  for (let i = 0; i < 468; i++) { p[i * 3] = (pts[i * 3] - X) * k; p[i * 3 + 1] = (pts[i * 3 + 1] - Y) * k; p[i * 3 + 2] = pts[i * 3 + 2] * k; }
  const im: Image4 = pixelsDe(t, t.width, t.height);
  const photo = await new Promise<Blob | null>((ok) => t.toBlob(ok, 'image/jpeg', 0.92));
  if (!photo) throw new Error('photo illisible');
  return { photo, pts: p, peau: peauNaturelle(im, p), rit: Math.hypot(p[39] - p[42], p[40] - p[43]) > 0.07 * Math.hypot(p[30] - p[456], p[31] - p[457]) };
}

const image = () => new Promise<void>((ok) => { requestAnimationFrame(() => setTimeout(ok, 0)); setTimeout(ok, 120); });   // (onglet cache : rAF dort)
export async function analyser(c: HTMLCanvasElement): Promise<Analyse> {
  let r: [Reseau, Reseau];
  try { r = await preparerDetection(); } catch { return { ok: false, raison: 'reseau', toile: c }; }
  try {
    await image();
    const v = await trouverVisage(r[0], r[1], pixelsDe(c, c.width, c.height), image);
    if (!v) return { ok: false, raison: 'aucun', toile: c };
    if (v.tourne > 0.42) return { ok: false, raison: 'tourne', toile: c };
    if (v.taille < 90) return { ok: false, raison: 'loin', toile: c };
    let dehors = 0; for (let i = 0; i < 468; i++) { const x = v.pts[i * 3], y = v.pts[i * 3 + 1]; if (x < 0 || y < 0 || x > c.width || y > c.height) dehors++; }
    if (dehors > 12) return { ok: false, raison: 'coupe', toile: c };
    return { ok: true, essai: await recadrer(c, v.pts) };
  } catch (e) { console.warn('visage', e); return { ok: false, raison: 'illisible', toile: c }; }
}
/** Le placement a la main : les reperes exacts si le reseau lit un visage a cet endroit, ceux du joueur sinon. */
export async function placerVisage(c: HTMLCanvasElement, pts: Float32Array): Promise<Essai> {
  let p: Float32Array | null = null;
  try { p = affinerVisage((await preparerDetection())[1], pixelsDe(c, c.width, c.height), pts); } catch (e) { console.warn('visage', e); }
  return recadrer(c, p || pts);
}
