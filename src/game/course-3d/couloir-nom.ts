// LE COULOIR ENTIER PORTE SON NOM (14/12/2026, l'auteur : « tout le couloir doit donner le nom de la personne, ecrit en
// gros dans le couloir entier. La, c'est encore un peu trop timide. […] il faut qu'il y ait des motifs, des dessins, des
// trucs qui fassent vivant dans le couloir »). Pendant la presentation des athletes seulement, dans la salle noire.
//
// Le nom prend toute la largeur du couloir, des blocs jusqu'ou porte la camera, et se repete jusqu'au bout de la ligne
// droite. Derriere lui court un dessin, un par couloir, aux couleurs du drapeau (en or pour le joueur). Il deferle des
// blocs vers l'arrivee quand l'athlete est appele, defile sous les lettres, bat, puis se retire.
//
// UN SEUL JEU D'OBJETS pour les huit couloirs : un athlete est presente a la fois, il se pose dans le sien.
import * as THREE from 'three';
import { texturePeinte } from '../texture-stable';
import { zSol } from '../salle-3d';
import { milieu, ici, capIci } from './repere';

type C2 = CanvasRenderingContext2D;
const BLEU = '#2456ff', ROUGE = '#ff2238', OR = '#ffc62e', AMBRE = '#ff8a00';
/**
 * Le nom : ou il commence, et sa longueur. Ecran tenu droit, il est plus court : la camera serre d'autant, et les
 * lettres, hautes comme le couloir, grossissent a l'ecran. camera.ts cadre sur les memes nombres.
 */
export const NOM_DEBUT = 0.8, nomLong = (aspect: number) => aspect < 1 ? 8 : 11;
const ENTRE = 2.4, MOTIF_LONG = 4;   // (un dessin se repete tous les 4 m)
/** Ce que le dessin garde sous les lettres : assez pour vivre, pas assez pour les brouiller. */
const SOUS_LE_NOM = 0.8;

const poly = (c: C2, pts: [number, number][]) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
function etoile(c: C2, x: number, y: number, r: number) {
  poly(c, Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }));
}
/** LES HUIT DESSINS, un par couloir. (w = 4 m, raccordes bord a bord ; `t` : les trois couleurs) */
const DESSINS: ((c: C2, w: number, h: number, t: string[]) => void)[] = [
  // les chevrons
  (c, w, h, t) => { const p = w / 6; for (let i = -1; i < 7; i++) { c.fillStyle = t[(i + 6) % 3]; const x = i * p; poly(c, [[x, 0], [x + p * 0.62, 0], [x + p * 1.3, h / 2], [x + p * 0.62, h], [x, h], [x + p * 0.68, h / 2]]); } },
  // les eclairs
  (c, w, h, t) => { const p = w / 3; for (let i = -1; i < 4; i++) { c.fillStyle = t[(i + 3) % 3]; const x = i * p; poly(c, [[x, h * 0.40], [x + p * 0.52, h * 0.02], [x + p * 0.44, h * 0.38], [x + p * 1.02, h * 0.30], [x + p * 0.42, h * 0.98], [x + p * 0.52, h * 0.60]]); } },
  // les etoiles
  (c, w, h, t) => { const p = w / 6; for (let i = 0; i <= 6; i++) { c.fillStyle = t[i % 3]; etoile(c, i * p, i % 2 ? h * 0.3 : h * 0.7, h * 0.3); c.fillStyle = t[(i + 1) % 3]; etoile(c, (i + 0.5) * p, i % 2 ? h * 0.85 : h * 0.15, h * 0.12); } },
  // les vagues
  (c, w, h, t) => { c.lineWidth = h * 0.15; for (let l = 0; l < 4; l++) { c.strokeStyle = t[l % 3]; c.beginPath(); for (let x = 0; x <= w; x += 8) { const y = h * (0.14 + l * 0.24) + h * 0.11 * Math.sin(x / w * Math.PI * 6 + l * 0.9); if (x) c.lineTo(x, y); else c.moveTo(x, y); } c.stroke(); } },
  // les losanges
  (c, w, h, t) => { const p = w / 6; for (let i = 0; i <= 6; i++) for (const [k, q] of [[1, 0], [0.66, -1], [0.36, 1]] as const) { if (q < 0) c.globalCompositeOperation = 'destination-out'; c.fillStyle = t[(i + (q > 0 ? 1 : 0)) % 3]; poly(c, [[(i - 0.5 * k) * p, h / 2], [i * p, h / 2 - h * 0.48 * k], [(i + 0.5 * k) * p, h / 2], [i * p, h / 2 + h * 0.48 * k]]); c.globalCompositeOperation = 'source-over'; } },
  // les lames de vitesse
  (c, w, h, t) => { const p = w / 9; for (let i = -2; i < 10; i++) { c.fillStyle = t[(i + 9) % 3]; const x = i * p, l = p * 0.6; poly(c, [[x, h], [x + l, h], [x + l + p * 1.1, 0], [x + p * 1.1, 0]]); } },
  // les eclats
  (c, w, h, t) => { const p = w / 3; for (let i = 0; i <= 3; i++) for (let k = 0; k < 12; k++) { c.fillStyle = t[(k + i * 0) % 3]; const a = k * Math.PI / 6, r = p * 0.5, x = i * p, y = h / 2; poly(c, [[x + r * 0.16 * Math.cos(a - 0.5), y + r * 0.16 * Math.sin(a - 0.5)], [x + r * Math.cos(a), y + r * 0.95 * Math.sin(a)], [x + r * 0.16 * Math.cos(a + 0.5), y + r * 0.16 * Math.sin(a + 0.5)]]); } },
  // la trame
  (c, w, h, t) => { const n = 18, p = w / n; for (let i = 0; i <= n; i++) for (let j = -1; j < 5; j++) { const r = p * (0.16 + 0.34 * (0.5 + 0.5 * Math.cos(i / n * Math.PI * 6))); c.fillStyle = t[Math.floor(((i % n) / n) * 3) % 3]; c.beginPath(); c.arc(i * p, (j + (i % 2 ? 0.5 : 0)) * h / 4 + h / 8, r, 0, 7); c.fill(); } },
];

/** Une matiere posee au sol, tiree vers la camera : le tartan et les lignes le sont deja. */
function auSol(m: THREE.MeshBasicMaterialParameters, rang: number) {
  const x = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, ...m });
  x.polygonOffset = true; x.polygonOffsetFactor = -8 - rang * 2; x.polygonOffsetUnits = -16 - rang * 4;
  return x;
}
const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => { const u = borne(x); return u * u * (3 - 2 * u); };

export function leCouloirDuNom(T: any, groupe: THREE.Group, cw: number) {
  const bout = Math.max(20, Math.min(T.total || 60, 60));   // (au 200 et au 400 m, la ligne droite du depart suffit)
  const combien = (long: number) => Math.max(1, Math.floor((bout - NOM_DEBUT - long) / (long + ENTRE)) + 1), copies = combien(nomLong(0));
  // le monde est en miroir (monde.scale.y = -1) et le nom se lit depuis la tribune : `u` court de l'arrivee vers les blocs
  const bande = (n: number) => {
    const g = new THREE.PlaneGeometry(1, 1, n, 1);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4).fill(1), 4));
    return g;
  };
  const textures = new Map<string, THREE.Texture>();
  const dessin = (k: number, or: boolean) => {
    const cle = k % DESSINS.length + (or ? 'or' : ''); let t = textures.get(cle);
    if (!t) {
      t = texturePeinte((c, w, h) => DESSINS[k % DESSINS.length](c, w, h, or ? [OR, '#7a3c00', AMBRE] : [BLEU, ROUGE, k % 2 ? BLEU : '#c9d6ff']), 1024, 256);
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; textures.set(cle, t);
    }
    return t;
  };
  const fondMat = auSol({ color: 0x02040c }, 0), motifMat = auSol({ vertexColors: true, blending: THREE.AdditiveBlending }, 1);
  const nomMat = auSol({ vertexColors: true }, 2);
  // l'eclat : une barre de lumiere qui balaie les lettres
  const eclatMat = auSol({ blending: THREE.AdditiveBlending, map: texturePeinte((c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; poly(c, [[w * 0.25, 0], [w, 0], [w * 0.75, h], [0, h]]);
  }, 128, 64) }, 3);
  const faire = (n: number, m: THREE.Material, rang: number) => {
    const o = new THREE.Mesh(bande(n), m); o.renderOrder = 3 + rang; o.visible = false; o.frustumCulled = false; groupe.add(o); return o;
  };
  const fond = faire(60, fondMat, 0), motif = faire(120, motifMat, 1), eclat = faire(4, eclatMat, 3);
  const noms = Array.from({ length: copies }, () => faire(40, nomMat, 2));
  const tous = [fond, motif, eclat, ...noms];

  /** Etendre une bande de d0 a d1 metres dans le couloir k. `u` et `a` : la texture et l'opacite a chaque distance. */
  const etendre = (o: THREE.Mesh, k: number, d0: number, d1: number, large: number, u: (d: number) => number, a?: (d: number) => number, hausse = 0.02) => {
    const pos = o.geometry.attributes.position as THREE.BufferAttribute, uv = o.geometry.attributes.uv as THREE.BufferAttribute, col = o.geometry.attributes.color as THREE.BufferAttribute;
    const n = pos.count / 2, mil = milieu(T, k);
    for (let i = 0; i < n; i++) {
      const d = d0 + (d1 - d0) * i / (n - 1), p = ici(T.posDemi(d, k, mil)), h = capIci(T.heading(d, k)), q = u(d), al = a ? a(d) : 1;
      for (const j of [0, 1]) {
        const lat = (j - 0.5) * large, x = p[0] - Math.sin(h) * lat, y = p[1] + Math.cos(h) * lat, v = i + j * n;
        pos.setXYZ(v, x, y, zSol(x, y) + hausse); uv.setXY(v, q, j); if (a) col.setXYZW(v, 1, 1, 1, al);
      }
    }
    pos.needsUpdate = uv.needsUpdate = true; if (a) col.needsUpdate = true;
  };

  let ecrit = '', pose = -1;
  const ecrire = (nom: string, moi: boolean, long: number) => {
    const texte = [...nom].length <= (long > 9 ? 5 : 3) ? nom + ' ★ ' + nom : nom, cle = nom + (moi ? '*' : '') + long; if (cle === ecrit) return;
    ecrit = cle; nomMat.map?.dispose();
    nomMat.map = texturePeinte((x, w, h) => {
      // (un nom court se dit deux fois : etire sur toute sa place, il ne se lirait plus)
      const FONTE = '900 200px Outfit, system-ui, sans-serif';
      x.font = FONTE; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
      const m = x.measureText(texte), haut = Math.max(1, x.measureText('H').actualBoundingBoxAscent), dia = Math.max(haut, m.actualBoundingBoxAscent), bas = Math.max(0, m.actualBoundingBoxDescent);
      // LA CAPITALE PREND LE COULOIR : toute la hauteur, accents compris ; en longueur, la lettre s'etire jusqu'a 1,9 fois
      // (comme un marquage au sol), et le reste se donne entre les lettres.
      const marge = 20, sy = (h - 2 * marge) / (dia + bas), metre = w / long, parY = (h / cw) / metre;   // (pixels par metre : h sur la largeur, w sur la longueur)
      const libre = w - 2 * marge, net = m.width * sy / parY, etire = Math.min(1.9, libre / net), sx = sy / parY * etire;
      const lettres = [...texte], jeu = Math.min(70, Math.max(0, libre - m.width * sx) / Math.max(1, lettres.length - 1));
      let px = (w - m.width * sx - jeu * (lettres.length - 1)) / 2, vu = 0;
      const places = lettres.map((l, i) => { const x0 = px; const fin = x.measureText(lettres.slice(0, i + 1).join('')).width; px += (fin - vu) * sx + jeu; vu = fin; return [l, x0] as const; });
      // (d'abord tous les contours, puis toutes les lettres : un contour ne mord pas sur sa voisine)
      for (const plein of [false, true]) for (const [l, x0] of places) {
        x.save(); x.translate(x0, marge + dia * sy); x.scale(sx, sy);
        if (plein) { x.fillStyle = moi ? '#ffd23c' : '#e6ebf7'; x.fillText(l, 0, 0); }
        else { x.strokeStyle = '#02030a'; x.lineWidth = 34; x.strokeText(l, 0, 0); }
        x.restore();
      }
    }, 2048, 256);
    nomMat.map.colorSpace = THREE.SRGBColorSpace; nomMat.map.anisotropy = 8; nomMat.needsUpdate = true;
  };
  const cacher = () => { if (pose >= 0) { pose = -1; for (const o of tous) o.visible = false; } };

  /** `dans` : les secondes depuis l'appel du nom ; `fondu` : 0 a 1, l'entree et la sortie. */
  const montrer = (k: number, texte: string, moi: boolean, dans: number, fondu: number, aspect: number) => {
    const long = nomLong(aspect), pas = long + ENTRE, vus = combien(long);
    ecrire(texte, moi, long);
    if (pose !== k) { pose = k; motifMat.map = dessin(k, moi); motifMat.needsUpdate = true; for (const o of tous) o.visible = true; }
    const f = borne(fondu), tete = bout * (1 - Math.pow(1 - borne(dans / 0.95), 2.2));   // la vague part des blocs
    const bat = Math.pow(1 - (dans * 2) % 1, 2);                                              // et le dessin bat, deux fois par seconde
    const front = (d: number) => borne((tete - d) / 1.6 + (dans > 0.95 ? 1 : 0));
    etendre(fond, k, 0, bout, cw, () => 0);
    fondMat.opacity = 0.82 * f * borne(dans / 0.2);
    const sous = (d: number) => { const x = (d - NOM_DEBUT) % pas; return d < NOM_DEBUT || x > long ? 1 : SOUS_LE_NOM; };
    etendre(motif, k, 0, bout, cw * 0.97, d => (d - dans * 3.2) / MOTIF_LONG, d => sous(d) * front(d) * (1 + 0.9 * Math.exp(-Math.pow((tete - d) / 2, 2)) * (dans < 1 ? 1 : 0)), 0.024);
    motifMat.opacity = f * (0.62 + 0.38 * bat);
    noms.forEach((o, i) => {
      o.visible = i < vus; if (!o.visible) return;
      const a = NOM_DEBUT + i * pas;
      etendre(o, k, a, a + long, cw, d => 1 - (d - a) / long, d => borne((tete - d) / 0.8 + (dans > 0.95 ? 1 : 0)), 0.028);
    });
    nomMat.opacity = f;
    const s = (dans - 0.9) / 1.1, c = NOM_DEBUT - 1.5 + s * (long + 3);
    eclat.visible = s > 0 && s < 1;
    if (eclat.visible) { etendre(eclat, k, Math.max(0, c - 0.9), Math.max(0.05, c + 0.9), cw, d => (d - c + 0.9) / 1.8, undefined, 0.03); eclatMat.opacity = 0.75 * f * Math.sin(Math.PI * s); }
  };
  return { montrer, cacher };
}
