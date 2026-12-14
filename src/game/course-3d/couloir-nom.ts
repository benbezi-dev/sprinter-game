// LE COULOIR ENTIER PORTE SON NOM (14/12/2026, l'auteur : « tout le couloir doit donner le nom de la personne, ecrit en
// gros dans le couloir entier. La, c'est encore un peu trop timide. […] il faut qu'il y ait des motifs, des dessins, des
// trucs qui fassent vivant dans le couloir »). Pendant la presentation des athletes seulement, dans la salle noire.
//
// TOUT EST DE LA LUMIERE (meme jour, l'auteur, devant une premiere version aux lettres peintes, etirees, cernees de noir,
// sur des aplats bleus et rouges : « la fonte et les couleurs cassent tout le charme de notre presentation »). Le nom
// garde le neon rouge du 15/11, sa fonte droite a ses vraies proportions et son filet bleu, blanc, rouge ; le joueur, son
// or. Les dessins sont de fins traits de lumiere, du bleu des lignes : un par couloir, ils filent vers l'arrivee.
//
// UN SEUL JEU D'OBJETS pour les huit couloirs : un athlete est presente a la fois, il se pose dans le sien.
import * as THREE from 'three';
import { texturePeinte } from '../texture-stable';
import { zSol } from '../salle-3d';
import { milieu, ici, capIci } from './repere';

type C2 = CanvasRenderingContext2D;
/**
 * Le nom : ou il commence, et sa longueur. Ecran tenu droit, il est plus court : la camera serre d'autant, et les
 * lettres, hautes comme le couloir, grossissent a l'ecran. camera.ts cadre sur les memes nombres.
 */
export const NOM_DEBUT = 0.8, nomLong = (aspect: number) => aspect < 1 ? 8 : 11;
const ENTRE = 2.4, MOTIF_LONG = 4;   // (un dessin se repete tous les 4 m)
/** Ce que le dessin garde sous les lettres : assez pour vivre, pas assez pour les brouiller. */
const SOUS_LE_NOM = 0.22;

const trace = (c: C2, pts: [number, number][], ferme = false) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (ferme) c.closePath(); c.stroke(); };
const etoile = (c: C2, x: number, y: number, r: number) =>
  trace(c, Array.from({ length: 10 }, (_, i): [number, number] => { const a = i * Math.PI / 5, q = i % 2 ? r * 0.42 : r; return [x + q * Math.cos(a), y + q * Math.sin(a)]; }), true);
/** LES HUIT DESSINS, un par couloir, au trait. (w = 4 m, raccordes bord a bord) */
const DESSINS: ((c: C2, w: number, h: number) => void)[] = [
  // les chevrons
  (c, w, h) => { const p = w / 8; for (let i = -1; i < 9; i++) trace(c, [[i * p, h * 0.08], [(i + 0.75) * p, h / 2], [i * p, h * 0.92]]); },
  // les eclairs
  (c, w, h) => { const p = w / 4; for (let i = -1; i < 5; i++) { const x = i * p; trace(c, [[x, h * 0.42], [x + p * 0.5, h * 0.1], [x + p * 0.42, h * 0.42], [x + p * 0.95, h * 0.36], [x + p * 0.42, h * 0.9], [x + p * 0.5, h * 0.58]], true); } },
  // les etoiles
  (c, w, h) => { const p = w / 6; for (let i = 0; i <= 6; i++) { etoile(c, i * p, i % 2 ? h * 0.34 : h * 0.66, h * 0.24); etoile(c, (i + 0.5) * p, i % 2 ? h * 0.82 : h * 0.18, h * 0.09); } },
  // les vagues
  (c, w, h) => { for (let l = 0; l < 5; l++) { const pts: [number, number][] = []; for (let x = 0; x <= w; x += 8) pts.push([x, h * (0.14 + l * 0.18) + h * 0.08 * Math.sin(x / w * Math.PI * 4 + l * 0.8)]); trace(c, pts); } },
  // les losanges
  (c, w, h) => { const p = w / 6; for (let i = 0; i <= 6; i++) for (const k of [1, 0.5]) trace(c, [[(i - 0.5 * k) * p, h / 2], [i * p, h / 2 - h * 0.42 * k], [(i + 0.5 * k) * p, h / 2], [i * p, h / 2 + h * 0.42 * k]], true); },
  // les lames de vitesse
  (c, w, h) => { const p = w / 12; for (let i = -2; i < 13; i++) trace(c, [[i * p, h * 0.92], [(i + 1.1) * p, h * 0.08]]); },
  // les ondes
  (c, w, h) => { const p = w / 4; for (let i = -1; i < 5; i++) for (const r of [0.14, 0.28, 0.42]) { c.beginPath(); c.arc(i * p, h / 2, h * r, 0, 7); c.stroke(); } },
  // les filets de vitesse
  (c, w, h) => { for (let l = 0; l < 7; l++) for (let i = -1; i < 4; i++) { const x = (i + (l * 0.37) % 1) * w / 3, long = w * (0.1 + 0.05 * ((l * 3) % 4)); trace(c, [[x, h * (0.14 + l * 0.12)], [x + long, h * (0.14 + l * 0.12)]]); } },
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
      t = texturePeinte((c, w, h) => {
        c.lineCap = c.lineJoin = 'round'; c.lineWidth = 7;
        c.strokeStyle = or ? '#ffc040' : '#3f6dff'; c.shadowColor = or ? 'rgba(255,170,40,0.9)' : 'rgba(50,100,255,0.95)'; c.shadowBlur = 16;
        DESSINS[k % DESSINS.length](c, w, h);
      }, 1024, 256);
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; textures.set(cle, t);
    }
    return t;
  };
  const fondMat = auSol({ color: 0x02040c }, 0), motifMat = auSol({ vertexColors: true, blending: THREE.AdditiveBlending }, 1);
  const nomMat = auSol({ vertexColors: true, blending: THREE.AdditiveBlending }, 2);
  // la trainee : un degrade (la tete a x = 1) ; le fantome de l'athlete file devant son nom, a sa vitesse
  const traineeMat = auSol({ blending: THREE.AdditiveBlending, map: texturePeinte((c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(90,210,255,0)'); g.addColorStop(0.85, 'rgba(120,225,255,0.55)'); g.addColorStop(1, 'rgba(235,252,255,1)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }, 256, 16) }, 3);
  const faire = (n: number, m: THREE.Material, rang: number) => {
    const o = new THREE.Mesh(bande(n), m); o.renderOrder = 3 + rang; o.visible = false; o.frustumCulled = false; groupe.add(o); return o;
  };
  const fond = faire(60, fondMat, 0), motif = faire(120, motifMat, 1), trainee = faire(12, traineeMat, 3);
  const noms = Array.from({ length: copies }, () => faire(40, nomMat, 2));
  const tous = [fond, motif, trainee, ...noms];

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
    const cle = nom + (moi ? '*' : '') + long; if (cle === ecrit) return;
    ecrit = cle; nomMat.map?.dispose();
    nomMat.map = texturePeinte((x, w, h) => {
      x.font = '900 200px Outfit, system-ui, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      const m = x.measureText(nom), cap = Math.max(1, x.measureText('H').actualBoundingBoxAscent), dia = Math.max(cap, m.actualBoundingBoxAscent), bas = Math.max(0, m.actualBoundingBoxDescent);
      // LA LETTRE GARDE SES PROPORTIONS. Elle prend la hauteur du couloir (moins l'air de son halo et le filet) ; un nom
      // trop long se resserre un peu, puis rapetisse ; un nom court s'aere entre ses lettres, il ne s'etale pas.
      const halo = 26, filet = 12, parY = (h / cw) / (w / long), libre = w - 2 * halo;   // (parY : un pixel en hauteur vaut 1/parY en longueur)
      let sy = (h - 2 * halo - filet - 8) / (dia + bas), sx = sy / parY;
      const trop = m.width * sx / libre; if (trop > 1) { const serre = Math.min(trop, 1.15); sx /= trop; sy /= trop / serre; }
      const lettres = [...nom], air = Math.min(cap * sx * 0.32, Math.max(0, libre - m.width * sx) / Math.max(1, lettres.length - 1));
      const large = m.width * sx + air * (lettres.length - 1), x0 = (w - large) / 2, y0 = (h - (dia + bas) * sy - filet - 8) / 2 + dia * sy;
      x.shadowColor = moi ? 'rgba(255,200,60,0.9)' : 'rgba(255,30,50,0.95)'; x.shadowBlur = halo;
      x.fillStyle = moi ? '#ffcf3e' : '#ff2433';
      let vu = 0;
      lettres.forEach((l, i) => {
        const fin = x.measureText(lettres.slice(0, i + 1).join('')).width, px = x0 + vu * sx + air * i; vu = fin;
        x.save(); x.translate(px, y0); x.scale(sx, sy); x.fillText(l, 0, 0); x.restore();
      });
      // LE CHAMPIONNAT DE FRANCE SOUS CHAQUE NOM : un filet bleu, blanc, rouge, de la largeur du nom
      const y = y0 + bas * sy + 10, tiers = large / 3;
      x.shadowBlur = 12;
      ([['#2a5bff', 'rgba(40,90,255,0.9)'], ['#ffffff', 'rgba(220,230,255,0.9)'], ['#ff2a3a', 'rgba(255,30,50,0.9)']] as const)
        .forEach(([coul, lueur], i) => { x.shadowColor = lueur; x.fillStyle = coul; x.fillRect(x0 + i * tiers, y, tiers, filet); });
    }, 2048, 256);
    nomMat.map.colorSpace = THREE.SRGBColorSpace; nomMat.map.anisotropy = 8; nomMat.needsUpdate = true;
  };
  const cacher = () => { if (pose >= 0) { pose = -1; for (const o of tous) o.visible = false; } };

  /** `dans` : les secondes depuis l'appel du nom ; `fondu` : 0 a 1, l'entree et la sortie. */
  const montrer = (k: number, texte: string, moi: boolean, dans: number, fondu: number, aspect: number, vitesse: number) => {
    const long = nomLong(aspect), pas = long + ENTRE, vus = combien(long);
    ecrire(texte, moi, long);
    if (pose !== k) { pose = k; motifMat.map = dessin(k, moi); motifMat.needsUpdate = true; for (const o of tous) o.visible = true; }
    const f = borne(fondu), tete = bout * (1 - Math.pow(1 - borne(dans / 0.95), 2.2));   // la vague part des blocs
    const souffle = 0.5 + 0.5 * Math.sin(dans * 2.6);                                         // et le dessin respire
    const front = (d: number) => borne((tete - d) / 1.6 + (dans > 0.95 ? 1 : 0));
    etendre(fond, k, 0, bout, cw, () => 0);
    fondMat.opacity = 0.6 * f * borne(dans / 0.2);
    const sous = (d: number) => { const x = (d - NOM_DEBUT) % pas; return d < NOM_DEBUT || x > long ? 1 : SOUS_LE_NOM; };
    etendre(motif, k, 0, bout, cw * 0.97, d => (d - dans * 2.4) / MOTIF_LONG, d => sous(d) * front(d) * (1 + 0.9 * Math.exp(-Math.pow((tete - d) / 2, 2)) * (dans < 1 ? 1 : 0)), 0.024);
    motifMat.opacity = f * (0.72 + 0.28 * souffle);
    noms.forEach((o, i) => {
      o.visible = i < vus; if (!o.visible) return;
      const a = NOM_DEBUT + i * pas;
      etendre(o, k, a, a + long, cw, d => 1 - (d - a) / long, d => borne((tete - d) / 0.8 + (dans > 0.95 ? 1 : 0)), 0.028);
    });
    nomMat.opacity = f;
    // (elle nait au bout du premier nom : additive et blanche, elle fondrait les lettres qu'elle traverse)
    const tr = (dans - 0.4) * vitesse, queue = Math.max(NOM_DEBUT + long, tr - 7);
    trainee.visible = tr > queue && queue < bout;
    if (trainee.visible) { etendre(trainee, k, queue, Math.min(bout, tr), cw * 0.5, d => (d - queue) / Math.max(0.01, tr - queue), undefined, 0.03); traineeMat.opacity = 0.8 * f; }
  };
  return { montrer, cacher };
}
