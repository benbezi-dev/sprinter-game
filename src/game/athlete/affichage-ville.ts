import * as T from 'three';
import { SUPPORTS, type Support } from './rolival';

// Chaque emplacement possède son propre visuel. Le canal des courses vend
// des départs de course, il ne doit ni fournir ni comptabiliser ces affiches.
export type Visuels = Record<string, string>;
export function imageValide(src: unknown): src is string {
  return (
    typeof src === 'string' &&
    src.length < 1_500_000 &&
    (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(src) || /^[\w-]+\.(?:png|webp|jpg|jpeg)$/i.test(src))
  );
}
export function visuelsValides(obj: unknown): Visuels {
  const out: Visuels = {};
  if (obj && typeof obj === 'object')
    for (const s of SUPPORTS) {
      const v = (obj as Visuels)[s.id];
      if (imageValide(v)) out[s.id] = v;
    }
  return out;
}

export function ecran(
  g: T.Object3D,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  peindre: (c: CanvasRenderingContext2D, W: number, H: number) => void,
  res = 512,
) {
  const cv = document.createElement('canvas');
  cv.width = res;
  cv.height = Math.max(32, Math.round((res * h) / w));
  const c = cv.getContext('2d')!;
  peindre(c, cv.width, cv.height);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, toneMapped: false }));
  m.position.set(x, y, z);
  g.add(m);
  return { m, c, t };
}
export function lettrage(
  g: T.Object3D,
  v: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number,
  fond: string,
  teinte = '#fff',
) {
  return ecran(g, w, h, x, y, z, (c, W, H) => {
    c.fillStyle = fond;
    c.fillRect(0, 0, W, H);
    c.fillStyle = teinte;
    c.font = 'bold ' + H * 0.64 + 'px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(v, W / 2, H * 0.49, W * 0.91);
  });
}

function campagne(c: CanvasRenderingContext2D, W: number, H: number, s: Support) {
  const vertical = s.type === 'abribus',
    long = s.type === 'facade';
  const k = SUPPORTS.indexOf(s) % 3;
  const fond = ['#072953', '#162e26', '#3a134f'][k],
    ton = ['#7ff2fc', '#b2f462', '#ffb04e'][k];
  c.fillStyle = fond;
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W * (vertical ? 0.84 : 0.88), H * (vertical ? 0.85 : 0.78));
  c.rotate(-0.63);
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.arc(0, 0, (0.13 + i * 0.082) * H, 0, Math.PI * 2);
    c.strokeStyle = i === 3 ? ton : i === 4 ? '#ffffff' : ton + '88';
    c.lineWidth = (i === 3 ? 0.073 : 0.014) * H;
    c.stroke();
  }
  c.restore();
  const texte = (t: string, y: number, size: number, color: string, max: number) => {
    c.fillStyle = color;
    c.font = 'italic 1000 ' + H * size + 'px system-ui';
    c.fillText(t, W * 0.055, H * y, W * max);
  };
  texte('SPRINTER   /   27', vertical ? 0.09 : 0.21, vertical ? 0.04 : 0.115, ton, 0.52);
  if (vertical) {
    texte(['À VOS', 'TOUS EN', 'NOUVEAU'][k], 0.256, 0.117, 'white', 0.87);
    texte(['MARQUES', 'PISTE', 'CHRONO'][k], 0.375, 0.117, ton, 0.88);
  } else
    texte(long ? 'SPRINTER' : ['VAL-DE-REUIL', 'EN PISTE', 'SPRINTER'][k], 0.63, long ? 0.43 : 0.32, 'white', 0.755);
  texte(
    vertical ? 'VAL-DE-REUIL' : long ? 'ATHLÉTISME   /   VAL-DE-REUIL' : 'SPRINTER-GAME.COM',
    vertical ? 0.455 : 0.867,
    vertical ? 0.044 : 0.099,
    ton,
    0.53,
  );
}
type Bloc = (g: T.Group, x: number, y: number, z: number, w: number, h: number, d: number, c: string) => void;
type Ecran = ReturnType<typeof ecran>;
export class AffichageVille {
  private surfaces = new Map<string, Ecran>();
  private generation = 0;
  private controle = new AbortController();
  constructor(g: T.Group, bloc: Bloc, local = false) {
    const metal = '#233845',
      argent = '#b8c5c6';
    for (const s of SUPPORTS) {
      const b = new T.Group();
      b.position.set(s.x, 0.12, s.z);
      b.rotation.y = s.angle;
      g.add(b);
      const { largeur: w, hauteur: h, y } = s;
      const abri = s.type === 'abribus',
        x = abri ? 1.31 : 0;
      if (abri) {
        bloc(b, 0, -0.045, 0.23, 5.25, 0.1, 2.24, '#ccc9bb');
        for (const i of [-1.98, -0.75, 0.65, 1.98]) bloc(b, i, 1.24, -0.11, 0.075, 2.48, 0.085, metal);
        bloc(b, 0, 2.5, 0.51, 4.35, 0.15, 1.66, metal);
        bloc(b, 0, 2.38, 1.32, 4.32, 0.08, 0.04, '#45b4b1');
        bloc(b, -0.7, 0.45, 0.28, 2.3, 0.102, 0.41, '#cd905a');
        for (const i of [-1.62, 0.26]) bloc(b, i, 0.24, 0.25, 0.1, 0.48, 0.28, metal);
        const air = new T.Mesh(
          new T.BoxGeometry(4, 2.25, 0.04),
          new T.MeshPhysicalMaterial({ color: '#86c8dd', transparent: true, opacity: 0.27, depthWrite: false }),
        );
        air.position.set(0, 1.25, -0.08);
        b.add(air);
        for (const j of [1.32, 1.37]) bloc(b, -0.69, j, -0.045, 2.64, 0.018, 0.01, '#f1ffff');
        lettrage(b, 'BUS    ' + s.nom, 3.98, 0.31, 0, 2.36, 1.353, '#0e3c4c');
        ecran(
          b,
          0.54,
          0.73,
          -1.45,
          1.48,
          0.009,
          (c, W, H) => {
            c.fillStyle = '#f8fdff';
            c.fillRect(0, 0, W, H);
            c.fillStyle = '#145061';
            c.fillRect(0, 0, W, 108);
            c.fillStyle = '#fff';
            c.font = 'bold 54px system-ui';
            c.fillText('VAL-DE-REUIL', 35, 73, W - 70);
            for (let i = 0; i < 6; i++) {
              c.fillStyle = ['#09978e', '#e48e22', '#165a96'][i % 3];
              c.fillRect(28, 140 + i * 90, 80, 54);
              for (let j = 0; j < 4; j++) c.fillRect(132, 144 + i * 90 + 11 * j, 320, 4);
            }
          },
          384,
        );
      } else if (s.type === 'panneau') {
        const pied = y - h / 2 - 0.06;
        bloc(b, 0, pied / 2, 0, 0.32, pied, 0.3, metal);
        bloc(b, 0, 0.09, 0, 1.08, 0.18, 0.65, argent);
        bloc(b, 0, y, 0, w + 0.18, h + 0.18, 0.115, metal);
      }
      bloc(b, x, y, 0, w + 0.11, h + 0.11, 0.13, metal);
      const face = ecran(b, w, h, x, y, 0.071, (c, W, H) => campagne(c, W, H, s), abri ? 384 : 768);
      this.surfaces.set(s.id, face);
      if (s.type !== 'facade') {
        const dos = new T.Mesh(face.m.geometry, face.m.material);
        dos.position.set(x, y, -0.071);
        dos.rotation.y = Math.PI;
        b.add(dos);
      }
    }
    if (!local) this.charger();
  }
  private async charger() {
    try {
      if (
        import.meta.env.DEV &&
        location.hostname === '127.0.0.1' &&
        new URLSearchParams(location.search).has('maquette')
      ) {
        this.afficher(visuelsValides(JSON.parse(sessionStorage.getItem('sprinter.maquette.vdr') || '{}')));
        return;
      }
      const r = await fetch(import.meta.env.BASE_URL + 'athlete/affichage-ville.json', {
        signal: this.controle.signal,
        cache: 'no-cache',
      });
      if (r.ok) {
        const v = visuelsValides(await r.json());
        if (!this.controle.signal.aborted) this.afficher(v);
      }
    } catch {
      /* Les créations Sprinter restent visibles hors ligne. */
    }
  }
  afficher(visuels: Visuels) {
    const generation = ++this.generation;
    for (const s of SUPPORTS) {
      const face = this.surfaces.get(s.id);
      if (!face) continue;
      const { c, t } = face,
        { width: w, height: h } = c.canvas;
      campagne(c, w, h, s);
      t.needsUpdate = true;
      const src = visuels[s.id];
      if (!imageValide(src)) continue;
      const img = new Image();
      img.onload = () => {
        if (generation !== this.generation || !img.naturalWidth) return;
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        const W = k * img.naturalWidth,
          H = k * img.naturalHeight;
        c.fillStyle = '#0d1924';
        c.fillRect(0, 0, w, h);
        c.drawImage(img, (w - W) / 2, (h - H) / 2, W, H);
        t.needsUpdate = true;
      };
      img.src = src.startsWith('data:') ? src : import.meta.env.BASE_URL + 'athlete/partenaires/' + src;
    }
  }
  fermer() {
    this.generation++;
    this.controle.abort();
    this.surfaces.clear();
  }
}
