// L'IMAGE DU VISAGE POUR UN CORPS : la photo gardee (etat.ts) deformee et fondue sur sa tete (fondre.ts), en texture.
import * as THREE from 'three';
import { lireVisage, type Fiche } from './etat';
import { fondre, CADRE_FORME, COURSE_FORME, type Tete } from './fondre';
import type { Image4 } from './reperes';
import type { Pose } from './poser';
import { barbeDe } from './barbe';
import urlCorps from '../../assets/visage/corps.bin?url';
const nues = import.meta.glob('../../assets/visage/corps/*.webp', { query: '?url', import: 'default', eager: true }) as Record<string, string>;

export const pixelsDe = (src: CanvasImageSource, l: number, h: number): Image4 => {
  const c = document.createElement('canvas'); c.width = l; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(src, 0, 0, l, h);
  const d = x.getImageData(0, 0, l, h); c.width = c.height = 0; return d;
};
/** Une image affichable (un Blob, une adresse). <img> applique l'orientation de la photo partout, dont iOS 15. */
export function imageDe(src: Blob | string): Promise<HTMLImageElement> {
  const u = typeof src === 'string' ? src : URL.createObjectURL(src);
  return new Promise<HTMLImageElement>((ok, ko) => {
    const i = new Image(); if (/^http/.test(u)) i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ko(new Error('image illisible')); i.src = u;
  }).finally(() => { if (typeof src !== 'string') URL.revokeObjectURL(u); });
}

let fichier: Promise<Map<string, Omit<Tete, 'nue'>>> | null = null;
const tetes = () => (fichier ||= fetch(urlCorps).then((r) => { if (!r.ok) throw new Error('corps.bin ' + r.status); return r.arrayBuffer(); }).then((b) => {
  const v = new DataView(b), L = v.getUint32(0, true), noms: string[] = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, L)));
  return new Map(noms.map((n, i) => {
    const o = 4 + L + i * (20 + 468 * 4), q = new Float32Array(468 * 2);
    for (let k = 0; k < q.length; k++) q[k] = v.getUint16(o + 20 + k * 2, true) / 65535;
    return [n, { cadre: [0, 4, 8, 12].map((k) => v.getFloat32(o + k, true)) as Tete['cadre'], peau: [16, 17, 18].map((k) => v.getUint8(o + k)) as Tete['peau'], bord: (v.getUint8(o + 19) - 100) / 1000, q }];
  }));
}).catch((e) => { fichier = null; throw e; }));
export async function teteDe(corps: string): Promise<Tete | null> {
  const t = (await tetes()).get(corps), u = nues[`../../assets/visage/corps/${corps}.webp`];
  if (!t || !u) return null;
  const i = await imageDe(u);
  return { ...t, nue: pixelsDe(i, i.naturalWidth, i.naturalHeight) };
}

const lineaire = (c: number) => { const v = c / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
/** La photo d'une fiche sur ce corps. `encore` : false arrete le calcul (le joueur a deja choisi un autre corps). */
export async function poseDe(f: Pick<Fiche, 'photo' | 'pts'>, corps: string, encore = () => true, cote = 512): Promise<Pose | null> {
  const [t, i] = await Promise.all([teteDe(corps), imageDe(f.photo)]);
  if (!t || !encore()) return null;
  const r = await fondre(pixelsDe(i, i.naturalWidth, i.naturalHeight), f.pts, t, cote, encore);
  if (!r) return null;
  const tex = new THREE.DataTexture(new Uint8Array(r.image.buffer), r.cote, r.cote, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4; tex.needsUpdate = true;
  const forme = new THREE.DataTexture(r.forme, 64, 64, THREE.RGBAFormat); forme.magFilter = forme.minFilter = THREE.LinearFilter; forme.needsUpdate = true;
  return { tex, forme, cadre: t.cadre, teinte: r.teinte, ref: t.peau.map(lineaire) as [number, number, number], bord: t.bord, barbe: corps === 'pro-tariq', poil: r.barbu, fond: r.poils ? r.poils.sombre.map((v) => v * 0.55) as [number, number, number] : [0, 0, 0], touffe: r.poils ? barbeDe(r.forme, forme, r.poils, t.cadre, t.bord) : null, ampleur: [1 / CADRE_FORME, COURSE_FORME] };
}
export async function preparer(corps: string): Promise<Pose | null> {
  const f = await lireVisage();
  return f && poseDe(f, corps);
}
