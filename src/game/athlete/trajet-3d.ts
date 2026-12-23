import { calendrier, type DateJeu } from './calendrier-visuel';
import { ambiance } from './ambiance';
import { profilGraphique, ratioRendu } from './graphismes';
import { batimentDuParc } from './parc-sports';
import { brancherKTX2 } from '../chargeur-gltf';
import { cielVivant } from './ciel';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TransportCompetition } from './regles';

export type Vehicule = Exclude<TransportCompetition, 'train'>;
export const DUREE_TRAJET = 8400;
export const planDuTrajet = (t: number) => (t < 0.34 ? 0 : t < 0.68 ? 1 : 2);

/** Trois plans de travelling. Le véhicule reste à l'origine, la chaussée défile sous ses roues. */
export function filmer(canvas: HTMLCanvasElement, mode: Vehicule, club: string, entree: string, date?:DateJeu) {
  const profil = profilGraphique();
  const rendu = new T.WebGLRenderer({ canvas, antialias: profil.lissage, alpha: false });
  brancherKTX2(rendu);
  rendu.setPixelRatio(ratioRendu(profil, innerWidth, innerHeight, window.devicePixelRatio));
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(42, 1, 0.12, 240);
  const voute = cielVivant(scene);
  scene.fog = new T.FogExp2(0xffeed9, 0.014);
  const soleil = new T.DirectionalLight(0xffe6c6, 2.1);
  soleil.position.set(6, 9, 3);
  const hemi=new T.HemisphereLight(0xfffaff,0xcecec4,1.9);
  scene.add(soleil,hemi);
  const instant=calendrier(date??{semaine:34,heure:870});
  const l=ambiance(instant,voute,scene.fog,soleil,hemi);
  soleil.position.set(l.x,Math.max(.3,l.haut),l.z);
  const nature=(vert:number)=>{
    const ton=new T.Color(0);
    for(const [i,c] of [0xc07528,0xbecfdb,0x93c952,vert].entries())
      ton.add(new T.Color(c).multiplyScalar(instant.poids[i]));
    return ton.getHex();
  };
  const cube = new T.BoxGeometry(),
    boule = new T.DodecahedronGeometry(0.5, 0),
    rond = new T.CylinderGeometry(0.5, 0.5, 1, 28).rotateX(Math.PI / 2);
  const mat = new T.MeshStandardMaterial({ roughness: 0.65 });
  const plans = [new T.Group(), new T.Group(), new T.Group()];
  const halle = batimentDuParc(plans[0], 'halle', -48, -62, Math.PI * 0.83);
  const tribune = batimentDuParc(plans[0], 'tribune', 37, -93, Math.PI);
  const auto = new T.Group();
  scene.add(auto, ...plans);
  // Une seule commande de dessin par forme et par groupe pour les éléments fixes.
  const lots = new Map<T.Group, Map<T.BufferGeometry, { matrice: T.Matrix4; couleur: number }[]>>();
  const objet = new T.Object3D();
  function bloc(
    parent: T.Group,
    couleur: number,
    x: number,
    y: number,
    z: number,
    l: number,
    h: number,
    p: number,
    forme: T.BufferGeometry = cube,
    rotation = 0,
  ) {
    if (!lots.has(parent)) lots.set(parent, new Map());
    const groupe = lots.get(parent)!;
    if (!groupe.has(forme)) groupe.set(forme, []);
    objet.position.set(x, y, z);
    objet.scale.set(l, h, p);
    objet.rotation.z = rotation;
    objet.updateMatrix();
    groupe.get(forme)!.push({ matrice: objet.matrix.clone(), couleur });
  }
  function panneau(
    parent: T.Group,
    texte: string,
    x: number,
    y: number,
    z: number,
    l: number,
    h: number,
    fond: string,
    encre: string,
  ) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = Math.round((1024 * h) / l);
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = encre;
    ctx.font = '900 ' + Math.round(c.height * 0.72) + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (texte === 'BB') {
      ctx.font = '1000 355px Arial';
      for (const sens of [-1, 1]) {
        ctx.save();
        ctx.translate(512, c.height / 2);
        ctx.scale(sens, 1);
        ctx.fillText('B', 128, 16);
        ctx.beginPath();
        ctx.arc(331, 0, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else ctx.fillText(texte === 'BenbeVoyage' ? texte : texte.toUpperCase(), 512, c.height * 0.54, 948);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    const m = new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map }));
    m.position.set(x, y, z);
    parent.add(m);
  }
  const bus = mode === 'bus',
    rayon = bus ? 0.51 : 0.336,
    longueur = bus ? 10.6 : 4.55,
    largeur = bus ? 2.45 : 1.88;
  const noir = 0x141d2a,
    vitre = 0x183553,
    acier = 0xb3cad5,
    blanc = 0xf5f2e6,
    menthe = 0x00c5a1,
    bleu = 0x00335c,
    jaune = 0xffbb33,
    rouge = 0xd82727;
  const roues: T.Group[] = [];
  const coque = (c: number, x: number, y: number, z: number, l: number, h: number, p: number, r: number) => {
    bloc(auto, c, x, y, z, 1, 1, 1, new RoundedBoxGeometry(l, h, p, 3, r));
  };
  if (bus) {
    coque(blanc, 0, 1.9, 0, longueur, 3.14, largeur, 0.26);
    coque(bleu, 0, 0.72, 0, longueur + 0.04, 0.86, largeur + 0.04, 0.15);
    coque(vitre, 0, 2.49, 0, longueur + 0.06, 1.55, largeur + 0.06, 0.2);
    coque(acier, -0.65, 3.51, 0, 3.7, 0.26, 1.62, 0.12);
    for (let i = 0; i < 6; i++) bloc(auto, noir, -2 + i * 0.38, 3.64, 0, 0.16, 0.02, 1.17);
    for (const s of [-1, 1]) {
      const z = s * 1.26;
      for (let i = 0; i < 8; i++) {
        bloc(auto, noir, -4.88 + i * 1.24, 2.48, z, 0.076, 1.46, 0.035);
        bloc(auto, 0x325774, -4.27 + i * 1.24, 2.89, z, 1.15, 0.42, 0.02);
      }
      bloc(auto, menthe, 0, 1.12, z, 10.32, 0.16, 0.03);
      bloc(auto, jaune, -4.36, 1.42, z, 1.77, 0.16, 0.032, cube, 0.55);
      for (let i = 0; i < 3; i++) bloc(auto, menthe, -4.77 + i * 0.33, 1.41, z, 1.12, 0.18, 0.04, cube, 1.03);
      for (let i = 0; i < 3; i++) bloc(auto, acier, -1.7 + i * 1.45, 0.71, z, 0.018, 0.56, 0.02);
      bloc(auto, noir, 4.27, 1.46, z, 1.08, 2.19, 0.055);
      for (const dx of [-0.24, 0.24]) bloc(auto, vitre, 4.27 + dx, 1.44, z, 0.41, 1.95, 0.058);
      bloc(auto, noir, 5.08, 2.93, s * 1.38, 0.13, 0.09, 0.63);
      coque(bleu, 5.15, 2.72, s * 1.66, 0.25, 0.52, 0.17, 0.08);
    }
    panneau(auto, 'BenbeVoyage', 0, 0.73, 1.286, 2.85, 0.43, '#00335c', '#ffffff');
    panneau(auto, club, -0.22, 1.46, 1.263, 6.42, 0.51, '#fffdf4', '#003858');
    bloc(auto, vitre, 5.3, 1.93, 0, 0.09, 1.31, 2.23);
    bloc(auto, 0x396581, 5.335, 2.72, 0, 0.028, 0.75, 2.2);
    bloc(auto, noir, 5.32, 0.69, 0, 0.04, 0.5, 1.18);
    for (let i = 0; i < 4; i++) bloc(auto, acier, 5.35, 0.54 + i * 0.1, 0, 0.03, 0.021, 1.11);
    bloc(auto, noir, -5.31, 1.09, 0, 0.024, 0.4, 1.57);
  } else {
    const peinture = 0xea4b1f;
    coque(peinture, 0, 0.62, 0, longueur, 0.76, largeur, 0.2);
    coque(noir, 0, 0.305, 0, longueur - 0.05, 0.18, largeur - 0.04, 0.085);
    // Profil de la verrière et montants inclinés.
    const contour = new T.Shape();
    contour.moveTo(-1.85, 0.94);
    contour.lineTo(-1.07, 1.52);
    contour.lineTo(0.48, 1.52);
    contour.lineTo(1.34, 0.94);
    const cabine = new T.ExtrudeGeometry(contour, {
      depth: 1.56,
      bevelThickness: 0.062,
      bevelSize: 0.05,
      bevelSegments: 3,
    }).translate(0, 0, -0.78);
    bloc(auto, vitre, 0, 0, 0, 1, 1, 1, cabine);
    coque(peinture, -0.29, 1.56, 0, 1.78, 0.11, 1.69, 0.048);
    for (const s of [-1, 1]) {
      bloc(auto, noir, -0.31, 1.25, s * 0.84, 0.117, 0.59, 0.03);
      bloc(auto, peinture, -1.47, 1.26, s * 0.835, 0.99, 0.1, 0.049, cube, 0.64);
      bloc(auto, peinture, 0.96, 1.25, s * 0.835, 1.04, 0.082, 0.043, cube, -0.59);
      bloc(auto, acier, -0.23, 0.99, s * 0.88, 3.27, 0.033, 0.036);
      bloc(auto, noir, -0.32, 0.65, s * 0.941, 0.014, 0.56, 0.01);
      for (const dx of [-0.98, -0.12]) bloc(auto, acier, dx, 0.83, s * 0.947, 0.192, 0.032, 0.024);
      coque(peinture, 0.91, 1.075, s * 0.958, 0.295, 0.154, 0.318, 0.07);
    }
    panneau(auto, 'BB', 0.39, 0.64, 0.952, 0.78, 0.32, '#11253a', '#ffffff');
    panneau(auto, 'Benbezi', -0.75, 0.64, 0.952, 0.62, 0.18, '#11253a', '#ffffff');
    bloc(auto, noir, 2.282, 0.52, 0, 0.028, 0.26, 1.12);
    bloc(auto, noir, -2.262, 0.69, 0, 0.035, 0.15, 1.52);
  }
  for (const s of [-1, 1]) {
    const z = s * largeur * 0.337;
    bloc(auto, 0xfff3be, longueur / 2 + 0.013, bus ? 0.93 : 0.79, z, 0.088, 0.145, 0.38);
    bloc(auto, rouge, -longueur / 2 - 0.011, bus ? 1.27 : 0.741, z, 0.084, bus ? 0.58 : 0.171, 0.36);
    bloc(auto, blanc, s * (longueur / 2 + 0.048), bus ? 0.49 : 0.52, 0, 0.037, 0.121, 0.49);
  }
  for (const x of bus ? [-3.29, 3.04] : [-1.42, 1.42]) {
    const roue = new T.Group();
    roue.position.set(x, rayon, 0);
    roues.push(roue);
    auto.add(roue);
    for (const s of [-1, 1]) {
      const z = (s * largeur) / 2;
      bloc(roue, 0x11151e, 0, 0, z, 2 * rayon, 2 * rayon, 0.185, rond);
      bloc(roue, acier, 0, 0, z + s * 0.096, 1.33 * rayon, 1.33 * rayon, 0.034, rond);
      bloc(roue, noir, 0, 0, z + s * 0.117, 1.11 * rayon, 1.11 * rayon, 0.02, rond);
      for (let i = 0; i < 4; i++)
        bloc(roue, acier, 0, 0, z + s * 0.131, 1.17 * rayon, 0.052, 0.016, cube, (i * Math.PI) / 4);
      bloc(roue, blanc, 0, 0, z + s * 0.147, 0.42 * rayon, 0.42 * rayon, 0.02, rond);
    }
  }
  bloc(auto, 0x28313a, 0, 0.019, 0, longueur * 1.09, 0.025, largeur * 1.38, rond.clone().rotateX(Math.PI / 2));
  function arbre(g: T.Group, x: number, z: number, h: number, i: number) {
    bloc(g, 0x6a5246, x, h * 0.26, z, 0.29, h * 0.52, 0.31);
    const c = nature([0x649652, 0x80ad4f, 0x308460, 0x428956][i % 4]);
    bloc(g, c, x, h * 0.76, z, h * 0.67, h * 0.8, h * 0.68, boule);
    bloc(g, c, x + h * 0.21, h * 0.59, z + 0.12, h * 0.58, h * 0.55, h * 0.52, boule);
  }
  for (const [index, g] of plans.entries()) {
    const pont = index === 1;
    bloc(g, 0x464e59, 12, -0.14, 0, 220, 0.28, 10);
    for (let i = -16; i < 24; i++) bloc(g, blanc, i * 6, 0.006, 2.1, 3, 0.01, 0.115);
    for (const z of [-3.65, 4.7]) bloc(g, blanc, 10, 0.006, z, 210, 0.012, 0.12);
    for (let i = 0; i < 27; i++) {
      const x = -124 + i * 11;
      bloc(g, nature(i % 2 ? 0x4f976c : 0x538764), x, -1, -64 - 9 * (i % 3), 54, 16 + 10 * Math.sin(i * 4), 44, boule);
    }
    if (pont) {
      bloc(g, 0x49a8bd, 0, -2.16, -24, 320, 0.1, 78);
      for (let i = 0; i < 100; i++)
        bloc(g, 0x91d9d4, -60 + 1.6 * i, -2.09, -7 - ((i * 17) % 29), 1.2 + (i % 4), 0.02, 0.23);
      for (let i = 0; i < 42; i++) arbre(g, -70 + i * 5, -39, 6 + (i % 5), i);
      // Berge opposée et petites coques sur l'eau, derrière le garde-corps.
      bloc(g, nature(0x779549), 0, -1.34, -42, 212, 2.2, 15);
      for (let j = 0; j < 46; j++) {
        const x = 3.8 * j - 76;
        bloc(g, nature(0x6d9049), x, -1.92, -34, 5, 1.45 + Math.sin(j), 3.6, boule);
      }
      for (const [x, z, ton] of [[-5, -24, menthe], [3, -26, jaune], [28, -21, rouge], [34, -23, blanc]]) {
        bloc(g, ton, x, -2.02, z, 4.7, 0.62, 1.04, boule);
        bloc(g, noir, x, -1.79, z, 1.18, 0.09, 0.6, boule);
        bloc(g, bleu, x, -1.52, z, 0.45, 0.58, 0.46, boule);
        bloc(g, 0xb7764e, x, -1.13, z, 0.26, 0.3, 0.25, boule);
        bloc(g, blanc, x, -1.52, z + 0.3, 2.2, 0.063, 0.055, cube, 0.55);
      }
      for (const y of [0.35, 1.08]) bloc(g, acier, 0, y, -4.55, 210, 0.12, 0.16);
      for (let i = -18; i < 26; i++) bloc(g, bleu, i * 4.5, 0.51, -4.55, 0.14, 1.12, 0.14);
      for (let i = -4; i < 8; i++) {
        const x = i * 15;
        bloc(g, bleu, x, 3.37, -4.59, 0.16, 6.74, 0.19);
        bloc(g, acier, x, 6.68, -3.69, 0.2, 0.11, 1.8);
        bloc(g, blanc, x, 6.62, -2.89, 0.32, 0.12, 1);
      }
      continue;
    }
    bloc(g, nature(0x82b866), 0, -0.17, -10, 220, 0.3, 106);
    bloc(g, 0xcac7b7, 0, 0.063, -6.14, 210, 0.13, 4.27);
    if (index === 0) {
      // Abribus en retrait du trottoir, à droite du panneau du parc.
      bloc(g, acier, 7, 0.16, -4.1, 26, 0.1, 0.22);
      bloc(g, bleu, 6, 2.94, -6.21, 5.35, 0.18, 2.17);
      bloc(g, menthe, 6, 2.91, -5.11, 5.38, 0.09, 0.05);
      for (const x of [3.6, 6, 8.4]) bloc(g, bleu, x, 1.5, -7, 0.1, 2.76, 0.1);
      for (const x of [4.8, 7.2]) {
        bloc(g, 0x7ca5b5, x, 1.58, -7, 2.29, 2.28, 0.045);
        bloc(g, blanc, x, 1.43, -6.97, 2.29, 0.06, 0.02);
        bloc(g, bleu, x, 0.37, -6.42, 0.13, 0.48, 0.49);
      }
      for (let i = 0; i < 3; i++) bloc(g, 0xc98b4d, 6, 0.64, -6.6 + i * 0.18, 3.4, 0.08, 0.15);
      // Depuis le parking au nord de l'anneau, hall à droite de la chaussée de desserte.
      bloc(g, 0x78797e, 0, 0.03, -16, 104, 0.09, 15.8);
      for (let j = -18; j < 19; j++) {
        const x = 2.6 * j;
        bloc(g, blanc, x, 0.08, -12.3, 0.09, 0.01, 5);
        if (j % 4 === 0) {
          bloc(g, [0xafb3b8, 0x4a6584, 0xa63026, blanc][Math.abs(j / 4) % 4], x + 1.3, 0.62, -12.3, 1.8, 0.78, 4);
          bloc(g, vitre, x + 1.3, 1.2, -12.5, 1.54, 0.56, 2.1);
          for (const k of [-1, 1]) bloc(g, noir, x + 1.3 + k * 0.68, 0.39, -10.65, 0.3, 0.62, 0.56);
        }
      }
      for (let j = -15; j <= 16; j++) if (j < -7 || j > 0) arbre(g, 4 * j, -25.5, 5.6 + Math.sin(j) * 1.8, Math.abs(j));
      for (const x of [-14, 12, 25]) {
        bloc(g, acier, x, 4, -7, 0.14, 8, 0.14);
        bloc(g, noir, x, 8, -7, 1.4, 0.16, 0.54);
      }
      for (const x of [-8, -2]) bloc(g, acier, x, 2.2, -8, 0.14, 4.4, 0.13);
      panneau(g, 'Parc des sports', -5, 4.13, -7.91, 7, 1.13, '#153f68', '#ffffff');
      panneau(g, 'Val-de-Reuil', -5, 3.22, -7.91, 7, 0.66, '#fffdfa', '#153f68');
      bloc(g, 0xc44840, 10, 0.065, -77, 96, 0.07, 10);
      for (let i = 0; i < 9; i++) bloc(g, blanc, 10, 0.105, -72 - i * 1.22, 96, 0.01, 0.05);
      continue;
    }
    for (let i = 0; i < 33; i++) arbre(g, -74 + i * 5, -22, 5 + Math.sin(i * 5) * 2, i);
    for (let i = 0; i < 28; i++) {
      const x = -72 + i * 5.7;
      if (Math.abs(x) > 14) arbre(g, x, -6.62, 5.9 + Math.sin(i * 3) * 1.3, i);
    }
    // Portique, tribunes couvertes et projecteurs.
    const couleur = 0xa51c38;
    bloc(g, 0xbb4a36, 0, 0.08, -13, 82, 0.08, 9);
    for (let i = 0; i < 8; i++) bloc(g, blanc, 0, 0.128, -9 - i * 1.1, 81, 0.012, 0.058);
    for (let i = 0; i < 8; i++) {
      bloc(g, 0x8a9da0, 0, 0.41 + i * 0.52, -18 - i * 0.93, 48, 0.67, 1);
      const y = 0.92 + i * 0.52, z = -18 - i * 0.93;
      for (let j = 0; j < 57; j++) {
        const x = (j - 28) * 0.82;
        if (j % 14 === 0) {
          bloc(g, acier, x, y - 0.29, z + 0.23, 0.82, 0.26, 0.46);
          continue;
        }
        bloc(g, (i + j) % 12 === 1 ? blanc : couleur, x, y, z, 0.69, 0.4, 0.47);
        // Groupes assis, déterministes pour conserver les mêmes tribunes au retour.
        if ((i * 13 + Math.floor(j / 3) * 7) % 11 > 4) continue;
        const maillot = [bleu, menthe, jaune, blanc, rouge][(i * 7 + j) % 5];
        bloc(g, maillot, x, y + 0.39, z + 0.11, 0.52, 0.61, 0.38, boule);
        bloc(g, (i + j) % 3 ? 0xb47750 : 0x72432d, x, y + 0.8, z + 0.13, 0.29, 0.32, 0.29, boule);
        bloc(g, noir, x, y + 0.91, z + 0.1, 0.31, 0.19, 0.32, boule);
      }
    }
    bloc(g, blanc, 0, 7.36, -20, 50, 0.28, 11);
    bloc(g, couleur, 0, 7.16, -14.55, 50, 0.32, 0.18);
    for (let x = -24; x <= 24; x += 4) bloc(g, acier, x, 7.04, -20, 0.16, 0.36, 10.9);
    for (const s of [-1, 1]) {
      bloc(g, acier, 14 * s, 6, -14, 0.21, 12, 0.21);
      bloc(g, noir, 14 * s, 12, -14, 3.2, 1.55, 0.34);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++) bloc(g, blanc, 14 * s - 1.21 + i * 0.61, 11.67 + j * 0.67, -13.81, 0.49, 0.5, 0.1);
      bloc(g, couleur, 8 * s, 2.87, -8, 1.04, 5.74, 1.28);
      for (let i = 0; i < 3; i++) {
        const x = s * (9.6 + i * 1.54);
        bloc(g, acier, x, 3.5, -7, 0.06, 7, 0.06);
        bloc(g, [menthe, jaune, couleur][i], x + 0.42, 5.16, -7, 0.81, 3.59, 0.072);
      }
      for (let i = 0; i < 5; i++) bloc(g, acier, (i * 5 + 2) * s, 3.63, -24, 0.24, 7.26, 0.24);
    }
    bloc(g, couleur, 0, 5.74, -8, 17.1, 1.69, 1.39);
    bloc(g, jaune, 0, 4.85, -8, 17.1, 0.145, 1.37);
    panneau(g, entree, 0, 5.74, -7.29, 16.3, 1.57, '#a51c38', '#fff8e9');
  }
  for (const [parent, formes] of lots)
    for (const [geo, pieces] of formes) {
      const lot = new T.InstancedMesh(geo, mat, pieces.length);
      pieces.forEach(({ matrice, couleur }, i) => {
        lot.setMatrixAt(i, matrice);
        lot.setColorAt(i, new T.Color(couleur));
      });
      parent.add(lot);
    }
  lots.clear();
  let w = 0,
    h = 0;
  function dessiner(t: number) {
    const i = planDuTrajet(t);
    const u = (t - [0, 0.34, 0.68][i]) / (i === 2 ? 0.32 : 0.34);
    plans.forEach((g, j) => {
      g.visible = j === i;
    });
    const d = i === 0 ? 9 * u * u : i === 1 ? 42 * u : -12 * (1 - u) ** 2;
    plans[i].position.x = -d;
    for (const roue of roues) roue.rotation.z = -d / rayon;
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      rendu.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.fov = (2 * Math.atan(Math.max(0.37, 0.61 / camera.aspect)) * 180) / Math.PI;
      camera.updateProjectionMatrix();
    }
    const angle = i === 0 ? 0.98 - 0.86 * u : i === 1 ? -0.51 + 0.91 * u : -0.82 + 0.64 * u;
    const recul = (bus ? 12 : 5.8) * (i === 0 ? 1.27 - 0.05 * u : i === 1 ? 1.38 - 0.17 * u : 1.22 + 0.57 * u);
    const hauteur = i === 0 ? 1.65 + 0.42 * u : i === 1 ? 5.55 - 4.7 * u : 1.6 + 1.6 * u;
    camera.position.set(Math.sin(angle) * recul, hauteur * (bus ? 1 : 0.72), Math.cos(angle) * recul);
    camera.lookAt(i === 1 ? 0.4 : 0, (bus ? 1.95 : 1.08) + (i === 2 ? u * 0.99 : 0), 0);
    voute.animer(t * DUREE_TRAJET);
    rendu.render(scene, camera);
  }
  function detruire() {
    voute.dispose();
    halle.dispose();
    tribune.dispose();
    scene.traverse((m) => {
      if (m instanceof T.InstancedMesh) m.dispose();
      if (m instanceof T.Mesh) {
        m.geometry.dispose();
        if (m.material !== mat) {
          m.material.map?.dispose();
          m.material.dispose();
        }
      }
    });
    mat.dispose();
    rendu.dispose();
  }
  return { dessiner, detruire };
}
