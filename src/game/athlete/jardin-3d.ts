import * as T from 'three';

import { AXE_JARDIN, AGRÈS, BANCS, BARRES, COURTS, jardin } from './jardin';

type Bloc = (g: T.Group, x: number, y: number, z: number, w: number, h: number, p: number, c: string) => void;
type Poutre = (g: T.Group, a: T.Vector3, b: T.Vector3, section: number, c: string) => void;
type Repere = (x: number, z: number, angle: number) => T.Group;
const blanc = '#f8f6e8',
  vert = '#00674f',
  bleu = '#0075cc',
  anthracite = '#20272d';

// Les tracés sont peints en mètres et les sols reçoivent les ombres des arbres.
function sol(g: T.Group, w: number, h: number, dessin: (c: CanvasRenderingContext2D) => void, res = 1024, y = 0.112) {
  const cv = document.createElement('canvas');
  cv.width = res;
  cv.height = Math.round((res * h) / w);
  const c = cv.getContext('2d')!;
  c.translate(cv.width / 2, cv.height / 2);
  c.scale(cv.width / w, cv.height / h);
  dessin(c);
  const t = new T.CanvasTexture(cv);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  const dalle = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.96 }),
  );
  dalle.position.y = y;
  dalle.rotation.x = -Math.PI / 2;
  dalle.receiveShadow = true;
  g.add(dalle);
}
function tracerBasket(c: CanvasRenderingContext2D) {
  c.fillStyle = '#755f5c';
  c.fillRect(-16, -10, 32, 20);
  c.lineWidth = 0.092;
  c.strokeStyle = '#f8f6e8';
  c.strokeRect(-12.8, -6.8, 25.6, 13.6);
  c.beginPath();
  c.arc(0, 0, 1.72, 0, 2 * Math.PI);
  c.stroke();

  for (const sens of [-1, 1]) {
    c.save();
    c.scale(sens, 1);
    c.translate(-12.8, 0);
    c.beginPath();
    c.moveTo(0, -6.45);
    c.lineTo(1.6, -6.45);
    c.arc(1.6, 0, 6.45, -Math.PI / 2, Math.PI / 2);
    c.lineTo(0, 6.45);
    c.stroke();
    c.strokeRect(0, -2.36, 5.75, 4.72);
    c.beginPath();
    c.arc(5.75, 0, 1.8, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.beginPath();
    c.arc(1.6, 0, 1.22, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    c.restore();
  }
  c.fillStyle = blanc;
  c.fillRect(-0.04, -6.8, 0.08, 13.6);
}

export function jardinSportif(repere: Repere, bloc: Bloc, poutre: Poutre) {
  const cercle = new T.TorusGeometry(0.23, 0.023, 6, 24);
  const orange = new T.MeshStandardMaterial({ color: '#e24d28' });
  for (const { x, z, travers } of COURTS) {
    const g = repere(...jardin(x, z), AXE_JARDIN + (travers ? Math.PI / 2 : 0));
    sol(g, travers ? 32 : 30, travers ? 19 : 18.2, tracerBasket);
    for (const s of [-1, 1]) {
      const X = s * 14;
      bloc(g, X, 1.76, 0, 0.14, 3.35, 0.14, vert);
      for (const a of [-1, 1]) {
        bloc(g, 12.95 * s, 3.51, a * 0.45, 2.25, 0.09, 0.09, vert);
        poutre(g, new T.Vector3(X, 2.65, 0), new T.Vector3(12.4 * s, 3.51, a * 0.45), 0.072, vert);
      }
      bloc(g, 11.86 * s, 3.62, 0, 0.1, 1.26, 1.92, vert);
      bloc(g, 11.79 * s, 3.62, 0, 0.05, 1.12, 1.78, blanc);
      bloc(g, 11.75 * s, 3.42, 0, 0.04, 0.5, 0.69, vert);
      bloc(g, 11.72 * s, 3.42, 0, 0.03, 0.43, 0.61, blanc);
      const panier = new T.Mesh(cercle, orange);
      panier.rotation.x = Math.PI / 2;
      panier.position.set(s * 11.46, 3.16, 0);
      g.add(panier);
      for (let j = 0; j < 10; j++) {
        const a = (2 * Math.PI * j) / 10;
        poutre(
          g,
          new T.Vector3(11.46 * s + 0.22 * Math.cos(a), 3.16, 0.22 * Math.sin(a)),
          new T.Vector3(11.46 * s + 0.14 * Math.cos(a + 0.3), 2.82, 0.14 * Math.sin(a + 0.3)),
          0.013,
          blanc,
        );
      }
      if (travers) {
        for (const i of [-1, 1]) {
          bloc(g, 13.24 * s, 1.14, 1.54 * i, 0.09, 2.07, 0.09, blanc);
          bloc(g, 14.18 * s, 2.14, 1.54 * i, 1.9, 0.08, 0.08, blanc);
          bloc(g, 15.1 * s, 1.14, 1.54 * i, 0.08, 2.07, 0.08, blanc);
        }
        bloc(g, 13.24 * s, 2.14, 0, 0.09, 0.09, 3.16, blanc);
        for (let i = -1.5; i < 1.6; i += 0.2) bloc(g, s * 15.1, 1.14, i, 0.026, 2.07, 0.026, '#aec1bd');
        for (let h = 0.2; h < 2.2; h += 0.2) bloc(g, s * 15.1, h, 0, 0.026, 0.026, 3.12, '#aec1bd');
      }
    }
  }
  // Quatre couloirs et un dégagement après la ligne du 100 m.
  const piste = repere(...jardin(3.4, -20.8), AXE_JARDIN);
  sol(
    piste,
    109,
    6,
    (c) => {
      c.fillStyle = '#ae5344';
      c.fillRect(-55, -3, 110, 6);
      c.fillStyle = blanc;
      for (let i = -2; i <= 2; i++) c.fillRect(-54.5, 1.36 * i - 0.045, 109, 0.09);
      for (const x of [-52, 48]) c.fillRect(x, -2.72, 0.13, 5.44);
      for (let i = 1; i < 10; i++) for (let j = -2; j < 2; j++) c.fillRect(i * 10 - 52, 1.36 * j, 0.1, 0.25);
      c.font = 'bold 1px sans-serif';
      c.textAlign = 'center';
      for (let j = 0; j < 4; j++) c.fillText(String(j + 1), -53, -1.7 + j * 1.36);
    },
    2048,
    0.15,
  );

  // Station à huit faces et îlots de sol amortissant du côté du square.
  const g = repere(...jardin(...AGRÈS), AXE_JARDIN);
  sol(g, 27, 27, (c) => {
    c.beginPath();
    c.arc(0, 0, 13.45, 0, 2 * Math.PI);
    c.clip();
    c.fillStyle = '#42434a';
    c.fillRect(-14, -14, 28, 28);
    c.fillStyle = '#83b95b';
    c.fillRect(-4, -4, 8, 8);
    for (const [x, z] of [...BANCS, ...BARRES, [6, -6]]) {
      const banc = BANCS.some(([a, b]) => x === a && b === z);
      c.beginPath();
      c.ellipse(x, z, banc ? 1.35 : x === 6 && z === -6 ? 3.2 : 2.2, banc ? 0.97 : 2.25, 0, 0, Math.PI * 2);
      c.fill();
    }
  });
  const point = (i: number, h: number, r = 1.55) =>
    new T.Vector3(Math.cos((i * Math.PI) / 4) * r, h, Math.sin((i * Math.PI) / 4) * r);
  for (let i = 0; i < 8; i++) {
    poutre(g, point(i, 0.11), point(i, 2.62), 0.135, anthracite);
    poutre(g, point(i, 2.45), point(i + 1, 2.45), 0.096, bleu);
    if (i % 2 === 0)
      for (let y = 0.32; y < 2.3; y += 0.29)
        poutre(g, point(i, y), point(i + 1, y), 0.043, i === 2 ? bleu : anthracite);
  }
  bloc(g, 0.48, 0.31, 1.93, 1, 0.4, 0.7, bleu);
  bloc(g, 0.48, 0.5, 1.34, 1, 0.78, 0.62, bleu);
  bloc(g, -0.7, 0.6, 1.7, 0.8, 0.09, 1.8, bleu);
  bloc(g, -1.47, 2.47, 0.85, 0.085, 0.09, 1.87, bleu);
  const sac = new T.Mesh(
    new T.CylinderGeometry(0.215, 0.215, 1.51, 16),
    new T.MeshStandardMaterial({ color: anthracite }),
  );
  sac.position.set(-1.47, 1.38, 1.75);
  sac.castShadow = true;
  g.add(sac);
  bloc(g, -1.47, 2.25, 1.75, 0.04, 0.42, 0.04, anthracite);
  for (const [x, z] of BANCS) {
    for (const s of [-1, 1]) bloc(g, x + s * 0.54, 0.36, z, 0.056, 0.52, 0.06, bleu);
    for (let i = -2; i <= 2; i++) bloc(g, x, 0.63, z + i * 0.097, 1.56, 0.047, 0.056, bleu);
  }
  for (const [x, z] of BARRES)
    for (const d of [-0.32, 0.32]) {
      for (const s of [-1, 1]) bloc(g, x + d, 0.68, z + s * 0.82, 0.061, 1.13, 0.061, bleu);
      bloc(g, x + d, 1.26, z, 0.064, 0.06, 1.7, bleu);
    }
  for (let i = -1; i <= 1; i++) {
    bloc(g, 6 + i * 1.6, 1.36, -6, 0.104, 2.51, 0.104, bleu);
    if (i !== 1) bloc(g, 6 + i * 1.6 + 0.8, 2.36 + i * 0.33, -6, 1.61, 0.055, 0.055, anthracite);
  }
}
