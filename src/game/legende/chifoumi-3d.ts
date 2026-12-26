// LE PIERRE-FEUILLE-CISEAUX DE DION, EN TROIS DIMENSIONS (26/12/2026).
//
// L'auteur : « il y a une animation ou chaque boss font pierre, feuille, ciseaux, et celui qui perd ne court pas », et :
// « des animations professionnelles, pour jeux video, carre, pas des trucs bizarres ».
//
// LE LIEU est celui de la course qui suit : la piste noire de Dion, l'Olympe dans l'orage, les vasques (dion-3d.ts). LES
// CORPS sont ceux de la course, au detail pres. Trois ronds se succedent (chifoumi.ts), chacun en trois plans :
//   1. LE ROND, en pied : le poing tombe trois fois — pierre, feuille, ciseaux — puis une quatrieme ;
//   2. LES MAINS, de pres : c'est la, au quatrieme coup, qu'elles s'ouvrent, et qu'on lit qui a perdu ;
//   3. LE PERDANT, devant ; ceux qui courent explosent de joie derriere lui.
// Un plan large sur la montagne ouvre et ferme la scene.
//
// TOUT SE LIT DANS LE TEMPS `t` : une image ne depend que de lui (film image par image, banc d'essai). Un trou de cadence ne
// saute rien : l'horloge n'avance jamais de plus d'un vingtieme de seconde par image.
//
// LA MEMOIRE : un rond charge pendant que le precedent joue, et se libere apres lui — jamais plus de huit corps.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { brancherKTX2, chargeurGLTF } from '../chargeur-gltf';
import { chargerLeCorps, chausserLeMaillage, modeleDe } from '../course-3d/corps';
import { peauVolume } from '../course-3d/peau-volume';
import { soutenirDorsaux } from '../course-3d/epaules-boss';
import { appliquerGeste, dureeDuGeste, sourceDe } from '../course-3d/gestes';
import { repartirTorsions } from '../course-3d/rig-secondaire';
import { construireDion, OLYMPE_URL } from '../dion-3d';
import type { Modele } from '../vedette-3d';
import type { Rond } from './chifoumi';
import { fermerLaMain, orienterLaMain, tournerDansLeMonde, viserAvecLeMembre } from './chifoumi-gestes';

const CLIPS = 'modeles/legende/chifoumi.glb';

// ---------------------------------------------------------------- L'HORAIRE (s)
/** Le plan d'ouverture, avant le premier rond. */
const OUVERTURE = 2.3;
/** Dans un rond : les trois coups (un mot chacun) puis celui ou les mains s'ouvrent, le gros plan, le plan du perdant. */
export type Horaire = { debut: number; coups: number[]; revele: number; mains: number; perdant: number; fin: number };
const PAS = 0.47, PLAN_MAINS = 1.35, PLAN_PERDANT = 2.15, ENTREE_MAINS = 0.13;
/** Le dernier plan : la montagne, les sept. */
export const FINALE = 3.2;

export function horaires(n: number): Horaire[] {
  let t = OUVERTURE;
  return Array.from({ length: n }, (_, i) => {
    const debut = t, c1 = debut + (i ? 0.8 : 0.95), revele = c1 + 3 * PAS + 0.08;
    const mains = revele - ENTREE_MAINS, perdant = revele + PLAN_MAINS, fin = perdant + PLAN_PERDANT;
    t = fin;
    return { debut, coups: [c1, c1 + PAS, c1 + 2 * PAS, revele], revele, mains, perdant, fin };
  });
}

// ---------------------------------------------------------------- LE JEU D'ACTEUR
type Extrait = { nom: string; de: number; a: number; boucle?: boolean; vit?: number };
/** L'attente : deux respirations differentes, decalees d'un boss a l'autre. */
const ATTENTES = ['attente', 'attente2'];
/** La deception, une par rond ; la joie, une par gagnant. Les bornes sont lues image par image sur les corps
 *  des boss (`defaite` renverse la tete a la fin, on ne voyait plus que le cou : `reagir` la garde droite). */
const DEFAITES: Extrait[] = [{ nom: 'defaite', de: 1.15, a: 2.75, vit: 0.72 }, { nom: 'rage', de: 0.2, a: 1.9, vit: 0.78 }, { nom: 'triste', de: 0.35, a: 2.8, vit: 0.9 }];
const JOIES: Extrait[] = [{ nom: 'victoire', de: 0.42, a: 4.3 }, { nom: 'victoire2', de: 1.5, a: 6.2 }, { nom: 'applaudit', de: 0, a: 1.16, boucle: true }];

// ---------------------------------------------------------------- LE LIEU (repere du monde : x vers la montagne, z en haut)
const W = 9.76, D0 = -8, D1 = 108, R1 = 36.5;
/** Le milieu du rond, sur la ligne droite, face a la montagne. */
const O = new THREE.Vector3(D1 - 14, -W / 2, 0);
/** La hauteur ou les mains se rencontrent, et l'ecart de chacun au milieu. */
const H_MAINS = 1.0, RAYON_CORPS = 0.76;

const lin = (u: number) => Math.max(0, Math.min(1, u));
const doux = (u: number) => { const x = lin(u); return x * x * (3 - 2 * x); };
const entre = (a: number, b: number, u: number) => a + (b - a) * u;
/** Un choc : monte en `d` secondes, puis s'eteint. */
const choc = (s: number, d: number) => (s <= 0 ? 0 : (s / d) * Math.exp(1 - s / d));
const HAUT = new THREE.Vector3(0, 0, 1);
const c3 = (r: number, g: number, b: number) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);

type Acteur = {
  boss: string; m: Modele; taille: number; echelle: number; vers: THREE.Matrix4; bassin: THREE.Bone; bassin0: THREE.Vector3;
  pieds: { os: THREE.Bone; h: number }[]; regard: THREE.Vector3;
  attente: string; phase: number; joie: Extrait; defaite: Extrait; jetables: { dispose(): void }[];
};
type Groupe = { rond: Rond; acteurs: Acteur[]; pret: boolean; rate: boolean };

/** Le rayon d'une cuisse habillee, plus l'epaisseur d'une main, en part de la longueur de la cuisse. */
const CUISSE = 0.36, MOU = 0.35;

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3(), _g = new THREE.Vector3(), _f = new THREE.Vector3(), _n = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Matrix4();

/** Ou est chaque main a l'ecran, pour y poser son nom (px) ; vide hors du gros plan. */
export type Etiquette = { boss: string; x: number; y: number; perdu: boolean };

export class Chifoumi3D {
  readonly toile: HTMLCanvasElement;
  readonly horaires: Horaire[];
  readonly duree: number;
  /** Le temps de la scene (s) ; le banc d'essai le fige. */
  t = 0;
  private R: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.05, 2400);
  private groupes: Groupe[];
  private jetables: { dispose(): void }[] = [];
  private animer: ((t: number, x: number, y: number, eclair?: number) => void) | null = null;
  private lumieres!: { cle: THREE.DirectionalLight; ciel: THREE.HemisphereLight; froid: THREE.DirectionalLight; braise: THREE.DirectionalLight };
  private gerbe!: { pts: THREE.Points; pos: Float32Array; v: Float32Array; mat: THREE.PointsMaterial };
  private vue = { W: 1, H: 1 };
  private raf = 0;
  private detruit = false;
  private charge = -1;

  constructor(ronds: Rond[], private faible: boolean) {
    this.horaires = horaires(ronds.length);
    this.duree = this.horaires[ronds.length - 1].fin + FINALE;
    this.groupes = ronds.map((rond) => ({ rond, acteurs: [], pret: false, rate: false }));
    this.R = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, faible ? 1.25 : 2));
    this.R.outputColorSpace = THREE.SRGBColorSpace;
    this.R.toneMapping = THREE.ACESFilmicToneMapping;
    this.R.toneMappingExposure = 1.12;
    this.R.shadowMap.enabled = true;
    this.R.shadowMap.type = THREE.PCFSoftShadowMap;
    brancherKTX2(this.R);
    this.toile = this.R.domElement;
    this.toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    this.cam.up.copy(HAUT);
    this.eclairage();
    this.sol();
    this.lesEtincelles();
    chargerLeCorps();   // (les pointes)
    sourceDe(CLIPS);
    if ((import.meta as any).env?.DEV) (window as any).__chifoumi = this;   // (le film et les mesures, en developpement)
  }

  // ------------------------------------------------------------ le lieu
  private eclairage() {
    const pm = new THREE.PMREMGenerator(this.R), env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.jetables.push(env);
    this.scene.environment = env;
    (this.scene as any).environmentIntensity = 0.3;
    this.scene.background = c3(58, 44, 62);
    // LES VISAGES SE VOIENT : une grande lumiere de face, chaude (les vasques) ; l'orage bleu et la braise les decoupent de dos.
    const ciel = new THREE.HemisphereLight(0x8d98d8, 0x4a2a1c, 0.7); ciel.position.set(0, 0, 1);
    const cle = new THREE.DirectionalLight(0xffe6cc, 2.7);
    cle.position.copy(O).add(_v.set(-5.5, 3.2, 5.2)); cle.target.position.copy(O).add(_v.set(0.4, 0, 0.8));
    cle.castShadow = true;
    const n = this.faible ? 512 : 1024, c = cle.shadow.camera;
    cle.shadow.mapSize.set(n, n); cle.shadow.bias = -0.0006; cle.shadow.normalBias = 0.02;
    c.left = -2.6; c.right = 2.6; c.top = 2.6; c.bottom = -2.6; c.near = 1; c.far = 16;
    const froid = new THREE.DirectionalLight(0x9db4ff, 2.4); froid.position.copy(O).add(_v.set(6, 4.5, 1.9)); froid.target.position.copy(O);
    const braise = new THREE.DirectionalLight(0xff7a3c, 2.2); braise.position.copy(O).add(_v.set(5, -5, 1.5)); braise.target.position.copy(O);
    this.scene.add(ciel, cle, cle.target, froid, froid.target, braise, braise.target);
    this.lumieres = { cle, ciel, froid, braise };
  }

  /** La piste de marbre noir aux lignes d'or (les couleurs du stade : stades.ts, `dion`). */
  private sol() {
    const plan = (x0: number, x1: number, y0: number, y1: number, z: number, mat: THREE.Material) => {
      const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0), m = new THREE.Mesh(g, mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, z); m.receiveShadow = true;
      this.scene.add(m); this.jetables.push(g);
      return m;
    };
    const mat = (c: THREE.Color, r = 0.9, me = 0) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }); this.jetables.push(m); return m; };
    plan(-60, 260, -90, 90, -0.02, mat(c3(30, 25, 30), 1));
    const a = mat(c3(44, 37, 47), 0.8), b = mat(c3(35, 30, 39), 0.8), or = mat(c3(150, 118, 62), 0.5, 0.2), sang = mat(c3(168, 34, 40), 0.7);
    const L = W / 8;
    for (let k = 0; k < 8; k++) plan(D0 - 10, D1 + 20, -W + k * L, -W + (k + 1) * L, 0, k % 2 ? a : b);
    for (let k = 1; k < 8; k++) plan(D0 - 10, D1 + 20, -W + k * L - 0.022, -W + k * L + 0.022, 0.004, or);
    plan(D0 - 10, D1 + 20, 0, 0.12, 0.006, sang); plan(D0 - 10, D1 + 20, -W - 0.12, -W, 0.006, sang);
    // LE CERCLE DU JEU : un medaillon de marbre noir, borde d'une frise grecque en or. Les mains se rencontrent en son centre.
    const N = this.faible ? 1024 : 2048, cv = document.createElement('canvas');
    cv.width = cv.height = N;
    const x = cv.getContext('2d')!, m = N / 2, RG = 2.3, px = (r: number) => (r / RG) * m;
    x.translate(m, m);
    const fond = x.createRadialGradient(0, 0, 0, 0, 0, px(2.24));
    fond.addColorStop(0, '#3d3344'); fond.addColorStop(0.55, '#2a2330'); fond.addColorStop(1, '#211b27');
    x.fillStyle = fond; x.beginPath(); x.arc(0, 0, px(2.24), 0, 7); x.fill();
    // l'etoile du centre, dans le marbre : seize rayons a peine plus clairs
    x.fillStyle = 'rgba(255,214,150,0.075)';
    for (let i = 0; i < 16; i++) { const g = i * Math.PI / 8, l = px(i % 2 ? 1.05 : 1.5), e = 0.1; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(g - e) * l * 0.4, Math.sin(g - e) * l * 0.4); x.lineTo(Math.cos(g) * l, Math.sin(g) * l); x.lineTo(Math.cos(g + e) * l * 0.4, Math.sin(g + e) * l * 0.4); x.fill(); }
    x.strokeStyle = '#c79a4a'; x.lineCap = x.lineJoin = 'miter' as any;
    for (const [r, e] of [[2.2, 0.035], [1.68, 0.02]] as const) { x.lineWidth = px(e); x.beginPath(); x.arc(0, 0, px(r), 0, 7); x.stroke(); }
    // la grecque : un motif repete quarante-huit fois
    x.lineWidth = px(0.026);
    const motif: [number, number][] = [[0, 0], [0, 1], [0.8, 1], [0.8, 0.3], [0.4, 0.3], [0.4, 0.62]];
    const nb = 48, P = (u: number, v: number): [number, number] => { const g = u / nb * 2 * Math.PI, r = px(1.78 + 0.3 * v); return [Math.cos(g) * r, Math.sin(g) * r]; };
    for (let i = 0; i < nb; i++) {
      x.beginPath();
      motif.forEach(([u, v], k) => (k ? x.lineTo(...P(i + u, v)) : x.moveTo(...P(i + u, v)))); x.stroke();
      x.beginPath(); x.moveTo(...P(i, 0)); x.lineTo(...P(i + 0.5, 0)); x.lineTo(...P(i + 1, 0)); x.stroke();
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const mm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const rond = new THREE.Mesh(new THREE.PlaneGeometry(2 * RG, 2 * RG), mm);
    rond.position.set(O.x, O.y, 0.012); rond.receiveShadow = true;
    this.scene.add(rond);
    this.jetables.push(tex, mm, rond.geometry);
  }

  /** L'Olympe (l'image de la course, resserree pour que le sommet et sa lumiere passent au-dessus des tetes), la colonnade,
   *  les vasques, les braises (dion-3d.ts ; dans son repere, y retourne : course-3d/scene.ts). */
  private async decor() {
    const im = await new Promise<HTMLImageElement | null>((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = OLYMPE_URL; });
    if (this.detruit) return;
    const stade = new THREE.Group();
    stade.scale.y = -1;
    let g = 7;
    const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    this.animer = construireDion({
      stade, W, D0, D1, R: R1, hasard, olympe: null, dieux: [], pres: true,
      vasques: [[O.x + 3.1, W / 2 - 1.5, 0, 0.75, 0.95], [O.x + 3.1, W / 2 + 1.5, 0, 0.75, 0.95]],
    });
    this.scene.add(stade);
    for (const y of [-1.5, 1.5]) {
      const p = new THREE.PointLight(0xff8a3a, 9, 9, 1.8);
      p.position.set(O.x + 3.0, O.y + y, 1.8);
      this.scene.add(p);
    }
    if (!im) return;
    // L'HORIZON : nette quand on regarde la montagne, douce derriere les visages (l'arriere-plan d'une longue focale)
    const tex = (douce: boolean) => {
      let src: CanvasImageSource = im;
      if (douce) {
        // (reduite puis agrandie : le meme flou partout ; `filter` manque au Safari des iPhone)
        const w = 512, h = 96, petit = document.createElement('canvas'); petit.width = w; petit.height = h;
        const c = petit.getContext('2d')!; c.imageSmoothingQuality = 'high'; c.drawImage(im, 0, 0, w, h);
        const grand = document.createElement('canvas'); grand.width = w * 4; grand.height = h * 4;
        const d = grand.getContext('2d')!; d.imageSmoothingQuality = 'high'; d.globalAlpha = 0.25;
        for (const [ox, oy] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [2, -2], [-2, 2]]) d.drawImage(petit, ox, oy, grand.width, grand.height);
        src = grand;
      }
      const t = src instanceof HTMLCanvasElement ? new THREE.CanvasTexture(src) : new THREE.Texture(src as HTMLImageElement);
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
      this.jetables.push(t);
      return t;
    };
    const nette = tex(false), douce = tex(true), RH = 420, SERRE = 0.6, pos: number[] = [], uv: number[] = [], idx: number[] = [], NA = 96, NE = 10;
    for (let j = 0; j <= NE; j++) for (let i = 0; i <= NA; i++) {
      const s = 2 * i / NA - 1, a = Math.PI * (0.45 * s + 0.55 * s * s * s) * entre(SERRE, 1, Math.abs(s) ** 3), el = THREE.MathUtils.degToRad((-2 + 45 * j / NE) * SERRE);
      pos.push(Math.cos(a) * RH, -Math.sin(a) * RH, Math.tan(el) * RH); uv.push(i / NA, j / NE);
      if (i < NA && j < NE) { const k = j * (NA + 1) + i; idx.push(k, k + 1, k + NA + 1, k + 1, k + NA + 2, k + NA + 1); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ map: douce, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
    const tour = new THREE.Mesh(geo, mat);
    tour.position.set(O.x, O.y, 0.6); tour.renderOrder = -30; tour.frustumCulled = false;
    this.scene.add(tour);
    this.jetables.push(geo, mat);
    this.horizon = { mat, nette, douce };
  }
  /** Les corps arrives, pas encore montres : la carte graphique les recoit un par image, sur un seul pixel, avant l'image
   *  du moment qui l'efface. Sans cela, le rond entier montait d'un coup a sa premiere image (180 ms de gel). */
  private aChauffer: Acteur[] = [];
  private chauffer() {
    const a = this.aChauffer.shift();
    if (!a || !a.m.racine.parent) return;
    for (const g of this.groupes) for (const b of g.acteurs) b.m.racine.visible = b === a;
    this.R.setViewport(0, 0, 1, 1); this.R.setScissor(0, 0, 1, 1); this.R.setScissorTest(true);
    this.R.render(this.scene, this.cam);
    this.R.setScissorTest(false); this.R.setViewport(0, 0, this.vue.W, this.vue.H);
  }

  private horizon: { mat: THREE.MeshBasicMaterial; nette: THREE.Texture; douce: THREE.Texture } | null = null;

  /** Les etincelles du choc, quand les mains tombent sur leur signe. */
  private lesEtincelles() {
    const N = this.faible ? 36 : 70, pos = new Float32Array(N * 3), v = new Float32Array(N * 3), geo = new THREE.BufferGeometry();
    for (let i = 0; i < N; i++) {
      const a = i * 2.399963, k = ((i * 0.618034) % 1), f = 0.7 + 1.5 * ((i * 0.754877) % 1);
      v[i * 3] = Math.cos(a) * f; v[i * 3 + 1] = Math.sin(a) * f; v[i * 3 + 2] = 0.4 + 1.9 * k;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32;
    const x = cv.getContext('2d')!, g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,244,214,1)'); g.addColorStop(0.3, 'rgba(255,190,90,0.9)'); g.addColorStop(1, 'rgba(255,110,20,0)');
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.PointsMaterial({ map: tex, size: 0.02, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.renderOrder = 9; pts.visible = false;
    this.scene.add(pts);
    this.jetables.push(geo, tex, mat);
    this.gerbe = { pts, pos, v, mat };
  }

  // ------------------------------------------------------------ les corps
  private async chargerLeRond(k: number) {
    const G = this.groupes[k];
    const V = (globalThis as any).SprinterCore.VEDETTES, base = (import.meta.env.BASE_URL || '/').replace(/\/?$/, '/');
    try {
      const recus = await Promise.all(G.rond.boss.map((l) => chargeurGLTF().loadAsync(base + String(V[l.boss].maillage).replace(/^\//, ''))));
      if (this.detruit) return;
      let gagnant = 0;
      for (let i = 0; i < recus.length; i++) {
        const b = G.rond.boss[i].boss;
        G.acteurs.push(this.monter(b, recus[i].scene, V[b], k, i, i === G.rond.perdant ? 0 : gagnant++));
        if (k) await new Promise((ok) => setTimeout(ok, 40));   // (un corps par image, pas trois)
        if (this.detruit) { this.liberer(k); return; }
      }
      // SES TEXTURES MONTENT SUR LA CARTE AVANT QU'IL PARAISSE, une par image : tout d'un bloc, la coupe gelait.
      for (const a of G.acteurs) {
        const tex: THREE.Texture[] = [];
        a.m.racine.traverse((o: any) => { if (o.isMesh) for (const m of [].concat(o.material) as any[]) for (const c of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m[c]) tex.push(m[c]); });
        for (const x of tex) { if (this.detruit) return; this.R.initTexture(x); if (k) await new Promise((ok) => setTimeout(ok, 24)); }
      }
      if (this.detruit) return;
      if (k) this.aChauffer.push(...G.acteurs);
      G.pret = true;
    } catch { G.rate = true; }
  }

  private monter(boss: string, sc: THREE.Object3D, look: any, k: number, i: number, gagnant: number): Acteur {
    const jetables: { dispose(): void }[] = [];
    if (!look.piedsNus) chausserLeMaillage(sc, look.maillage, look.build === 'f', look.shoe);
    const m = modeleDe(sc), racine = m.racine;
    racine.traverse((o: any) => {
      if (!o.isMesh) return;
      o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true;
      if (!String(o.name).startsWith('pointe_')) jetables.push(o.geometry);
      for (const x of [].concat(o.material) as any[]) {
        peauVolume(x);
        jetables.push(x);
        if (!String(o.name).startsWith('pointe_')) for (const c of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (x[c]) jetables.push(x[c]);
      }
    });
    racine.matrix.identity(); racine.updateMatrixWorld(true);
    const p = (n: string) => new THREE.Vector3().setFromMatrixPosition(m.os.get(n)!.matrixWorld);
    const haut = p('head').sub(p('pelvis')).normalize(), gauche = p('thigh_l').sub(p('thigh_r'));
    gauche.addScaledVector(haut, -gauche.dot(haut)).normalize();
    const devant = new THREE.Vector3().crossVectors(gauche, haut).normalize();
    const vers = new THREE.Matrix4().makeBasis(gauche, haut, devant).transpose();   // (repere debout : gauche x, haut y, devant z)
    // sa taille, et ce qui separe chaque os du pied de la semelle
    racine.matrix.copy(vers); racine.matrixWorldNeedsUpdate = true; racine.updateMatrixWorld(true);
    const boite = new THREE.Box3().setFromObject(racine, true);
    const pieds = ['foot_l', 'foot_r', 'ball_l', 'ball_r'].filter((n) => m.os.has(n)).map((n) => ({ os: m.os.get(n)!, h: p(n).y - boite.min.y }));
    const tete = m.os.get('head')!;
    const regard = devant.clone().applyQuaternion(m.repos.get(tete)!.clone().invert());
    const bassin = m.os.get('pelvis')!;
    racine.visible = false;
    this.scene.add(racine);
    return {
      boss, m, taille: look.h || 1.8, vers, pieds, regard, bassin, bassin0: bassin.position.clone(), jetables,
      echelle: (look.h || 1.8) / Math.max(0.5, boite.max.y - boite.min.y),
      attente: ATTENTES[(i + k) % 2], phase: i * 1.37 + k * 0.6,
      joie: JOIES[gagnant % JOIES.length], defaite: DEFAITES[k % DEFAITES.length],
    };
  }

  private liberer(k: number) {
    const G = this.groupes[k];
    for (const a of G.acteurs) { this.scene.remove(a.m.racine); for (const j of a.jetables) { try { j.dispose(); } catch { /* deja */ } } }
    G.acteurs = [];
  }

  // ------------------------------------------------------------ la marche
  /** Tout est la pour lever le rideau : le lieu, les clips, le premier rond. Rejette si rien ne pourra se jouer. */
  async preparer(): Promise<void> {
    this.charge = 0;
    await Promise.all([this.decor(), this.chargerLeRond(0), new Promise<void>((ok, non) => {
      const voir = () => { const s = sourceDe(CLIPS); if (s) ok(); else if (s === false) non(new Error('clips')); else setTimeout(voir, 40); };
      voir();
    })]);
    if (this.detruit) return;
    if (!this.groupes[0].pret) throw new Error('corps');
    // LES SHADERS SE COMPILENT AVANT : une image du rond, une du gros plan, jamais montrees
    for (const t of [this.horaires[0].debut + 0.5, this.horaires[0].revele + 0.2]) this.dessiner(t);
    this.suivant(1);
  }
  private suivant(k: number) { if (k < this.groupes.length && this.charge < k) { this.charge = k; void this.chargerLeRond(k); } }

  /** Lance l'horloge. `surImage` recoit le temps a chaque image ; `surFin`, la fin. */
  demarrer(surImage: (t: number) => void, surFin: () => void) {
    let avant = performance.now(), attente = 0;
    const boucle = () => {
      if (this.detruit) return;
      this.raf = requestAnimationFrame(boucle);
      const ici = performance.now(), dt = Math.min(0.05, (ici - avant) / 1000);
      avant = ici;
      // (le rond suivant n'est pas encore la : le temps attend a sa porte, il ne montre pas une piste vide)
      const k = this.rondA(this.t + dt), G = k >= 0 ? this.groupes[k] : null;
      if (G && G.rate) { surFin(); return; }
      if (!G || G.pret) { this.t += dt; attente = 0; } else if ((attente += dt) > 6) { surFin(); return; }   // (un reseau qui cale)
      this.dessiner(this.t); surImage(this.t);
      if (this.t >= this.duree) surFin();
    };
    this.raf = requestAnimationFrame(boucle);
  }

  /** Le rond qui joue a l'instant t. */
  rondA(t: number): number {
    for (let k = 0; k < this.horaires.length; k++) if (t < this.horaires[k].fin) return k;
    return this.horaires.length - 1;
  }

  taille(W: number, H: number) {
    this.vue = { W: Math.max(1, W), H: Math.max(1, H) };
    this.R.setSize(this.vue.W, this.vue.H, false);
    this.cam.aspect = this.vue.W / this.vue.H;
  }

  // ------------------------------------------------------------ une image
  dessiner(t: number) {
    this.chauffer();
    const k = this.rondA(t), H = this.horaires[k], G = this.groupes[k];
    if (k > 0 && this.groupes[k - 1].acteurs.length) this.liberer(k - 1);
    if (t > H.debut) this.suivant(k + 1);
    const s = t - H.revele, plan = t < H.mains ? 'rond' : t < H.perdant ? 'mains' : t < H.fin ? 'perdant' : 'fin';
    // l'eclair : a la revelation, et a chaque changement de rond
    const flash = Math.max(s > -0.01 ? Math.exp(-Math.max(0, s) / 0.16) : 0, 0.55 * Math.exp(-Math.max(0, t - H.perdant) / 0.1) * (t >= H.perdant ? 1 : 0), t >= H.fin ? Math.exp(-(t - H.fin) / 0.3) : 0);
    this.groupes.forEach((g) => { if (g !== G) for (const a of g.acteurs) a.m.racine.visible = false; });
    G.acteurs.forEach((a, i) => {
      if (plan === 'rond' || plan === 'mains') this.jouer(a, G, i, t, H);
      else this.reagir(a, G, i, t, H);
    });
    this.filmer(t, k, plan);
    const L = this.lumieres;
    const vacille = 1 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 17.3);
    L.cle.intensity = 3.1 * vacille; L.froid.intensity = 3.2 + 6 * flash; L.ciel.intensity = 0.7 + 1.3 * flash; L.braise.intensity = 3 * vacille;
    if (this.horizon) {
      const h = this.horizon;
      h.mat.map = plan === 'fin' || t < 1.2 ? h.nette : h.douce;
      h.mat.color.setRGB(1 + 0.8 * flash, 1 + 0.85 * flash, 1 + 1.2 * flash);
    }
    if (this.animer) this.animer(t + 3, this.cam.position.x, -this.cam.position.y, flash);
    this.etinceler(s);
    this.R.render(this.scene, this.cam);
  }

  private etinceler(s: number) {
    const g = this.gerbe, vit = s > 0 && s < 0.9;
    g.pts.visible = vit;
    if (!vit) return;
    for (let i = 0; i < g.pos.length; i += 3) {
      const f = 1 - Math.exp(-s * 3.2);
      g.pos[i] = O.x + g.v[i] * 0.24 * f; g.pos[i + 1] = O.y + g.v[i + 1] * 0.24 * f;
      g.pos[i + 2] = H_MAINS - 0.02 + g.v[i + 2] * 0.22 * f - 0.9 * s * s;
    }
    g.pts.geometry.attributes.position.needsUpdate = true;
    g.mat.opacity = Math.pow(1 - s / 0.9, 1.5);
  }

  /** Le corps a l'instant t : le clip, la place, le pied qui porte au sol. */
  private placer(a: Acteur, x: number, y: number, cap: number, nom: string, tc: number, lateral: boolean) {
    const m = a.m;
    m.racine.visible = true;
    for (const [b, q] of m.reposLocal) b.quaternion.copy(q);
    a.bassin.position.copy(a.bassin0);
    appliquerGeste(m, { source: CLIPS, nom, t: tc, w: 1, bassin: 1, doigts: true, lateral }, true);
    // debout dans le monde, z en haut : gauche, haut, devant
    const c = Math.cos(cap), s = Math.sin(cap), e = a.echelle;
    _m.set(-s * e, 0, c * e, x, c * e, 0, s * e, y, 0, e, 0, 0, 0, 0, 0, 1);
    m.racine.matrix.multiplyMatrices(_m, a.vers);
    m.racine.matrixWorldNeedsUpdate = true; m.racine.updateMatrixWorld(true);
    let ecart = -Infinity;
    for (const pd of a.pieds) ecart = Math.max(ecart, pd.h * e - _v.setFromMatrixPosition(pd.os.matrixWorld).z);
    if (Number.isFinite(ecart)) { m.racine.matrix.elements[14] += ecart; m.racine.matrixWorldNeedsUpdate = true; m.racine.updateMatrixWorld(true); }
  }

  private finir(a: Acteur) {
    soutenirDorsaux(a.m, true);
    repartirTorsions(a.m);
    a.m.racine.updateMatrixWorld(true);
  }

  /** L'angle de chacun autour du rond : 0 au fond, face a la camera. L'arc reste ouvert vers elle. */
  private angle(i: number, n: number) { return n <= 1 ? 0 : (i / (n - 1) - 0.5) * (n === 3 ? 2.0 : 2.9); }

  /** LE JEU : le poing monte, tient, s'abat, trois fois ; au troisieme il s'ouvre sur son signe. */
  private jouer(a: Acteur, G: Groupe, i: number, t: number, H: Horaire) {
    const n = G.rond.boss.length, ang = this.angle(i, n), perdu = i === G.rond.perdant;
    // du milieu vers lui : au fond (+x, vers la montagne), tourne de `ang`
    const dx = Math.cos(ang), dy = Math.sin(ang), cap = Math.atan2(-dy, -dx);
    const u = _u.set(-dx, -dy, 0), droite = _g.set(u.y, -u.x, 0);   // (`u` : devant lui ; sa droite)
    // (son epaule droite est dans l'axe du rond : le corps se decale a sa gauche)
    const x = O.x + dx * RAYON_CORPS - droite.x * 0.11, y = O.y + dy * RAYON_CORPS - droite.y * 0.11;
    const d = dureeDuGeste(CLIPS, a.attente) || 1;
    this.placer(a, x, y, cap, a.attente, (t * 0.9 + a.phase) % d, false);
    const m = a.m, os = (k: string) => m.os.get(k)!;

    // LE RYTHME : ou en est la main entre deux coups (0 : en bas, 1 : en haut)
    const C = H.coups, dec = (i - (n - 1) / 2) * 0.012;   // (personne n'est exactement synchrone)
    const T = t - dec;
    const N = C.length, j = C.filter((c) => T >= c).length;
    const de = j === 0 ? C[0] - 0.62 : C[j - 1], a_ = j < N ? C[j] : Infinity;
    const p = j < N ? lin((T - de) / (a_ - de)) : 0;
    const chute = 0.74;
    const h = j === N ? 0 : p < 0.08 ? 0 : p < 0.6 ? doux((p - 0.08) / 0.52) : p < chute ? 1 + 0.05 * Math.sin((p - 0.6) / (chute - 0.6) * Math.PI) : 1 - Math.pow((p - chute) / (1 - chute), 2.1);
    const s = T - H.revele, impact = Math.max(...C.slice(0, -1).map((c) => choc(T - c, 0.07)), 1.35 * choc(s, 0.08));
    const ouvre = doux((s + 0.10) / 0.12);
    const pret = doux((t - H.debut + (H === this.horaires[0] ? 0 : 0.4)) / 0.42);   // (le bras se leve de l'attente ; les ronds suivants y sont deja)

    // LE CORPS SUIT LA MAIN : les genoux encaissent, le buste plonge, l'epaule droite passe devant. Les pieds sont cloues.
    const piedG = _w.setFromMatrixPosition(os('foot_l').matrixWorld).clone(), piedD = _w.setFromMatrixPosition(os('foot_r').matrixWorld).clone();
    const qG = new THREE.Quaternion().setFromRotationMatrix(_s.extractRotation(os('foot_l').matrixWorld)), qD = new THREE.Quaternion().setFromRotationMatrix(_s.extractRotation(os('foot_r').matrixWorld));
    const descente = pret * (0.045 + 0.05 * impact - 0.018 * h);
    _v.setFromMatrixPosition(a.bassin.matrixWorld).addScaledVector(HAUT, -descente).addScaledVector(u, -0.02 * pret);
    a.bassin.position.copy(a.bassin.parent!.worldToLocal(_v)); a.bassin.updateMatrixWorld(true);
    const gauche = _n.copy(droite).negate(), penche = pret * (0.17 + 0.11 * impact - 0.07 * h), vrille = pret * (0.24 + 0.08 * impact - 0.10 * h);
    for (const [v, k] of [['spine_01', 0.3], ['spine_02', 0.35], ['spine_03', 0.35]] as const) {
      tournerDansLeMonde(os(v), _q.setFromAxisAngle(gauche, penche * k));
      tournerDansLeMonde(os(v), _q.setFromAxisAngle(HAUT, vrille * k));
    }
    for (const [c, pied, q] of [['l', piedG, qG], ['r', piedD, qD]] as const) {
      const f = os('foot_' + c);
      viserAvecLeMembre(os('thigh_' + c), os('calf_' + c), f, pied, _f.copy(u).addScaledVector(droite, c === 'r' ? 0.25 : -0.25));
      f.quaternion.copy(_q2.setFromRotationMatrix(_s.extractRotation(f.parent!.matrixWorld)).invert().multiply(q)); f.updateMatrixWorld(true);
    }
    // LE REGARD : les autres d'abord, puis la main qui tombe
    const versMains = doux((T - C[0] + 0.3) / 0.4);
    _v.copy(O).addScaledVector(droite, 0.5 * Math.sin(a.phase * 2.1) * (1 - versMains)); _v.z = entre(1.55, H_MAINS + 0.12, 0.75 * versMains);
    this.regarder(a, _v, 0.85);

    // LE BRAS : du bas (les mains se touchent presque) au haut (le poing a l'epaule)
    const signe = G.rond.signes[i], large = n === 4 ? 0.02 : 0;
    // (une main ouverte est longue : elle s'arrete plus tot, les doigts de deux voisins ne se touchent jamais)
    const rayon = large + entre(0.24, signe === 'pierre' ? 0.21 : signe === 'feuille' ? 0.345 : 0.31, ouvre);
    // (le perdant a compris : sa main retombe un peu)
    const tombe = perdu ? doux((s - 0.62) / 0.5) : 0;
    const bras = ['clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r'].map((k) => ({ o: os(k), q: os(k).quaternion.clone() }));
    const cible = new THREE.Vector3(O.x + dx * rayon, O.y + dy * rayon, H_MAINS - 0.05 * tombe + 0.018 * Math.exp(-Math.max(0, s) * 7) * Math.sin(Math.max(0, s) * 34) * (s > 0 ? 1 : 0));
    cible.addScaledVector(HAUT, 0.30 * h).addScaledVector(u, -0.13 * h).addScaledVector(droite, 0.05 * h);
    tournerDansLeMonde(os('clavicle_r'), _q.setFromAxisAngle(u, -0.10 * h));
    viserAvecLeMembre(os('upperarm_r'), os('lowerarm_r'), os('hand_r'), cible, _f.set(0, 0, -1).addScaledVector(droite, 0.55).addScaledVector(u, -0.35));
    // la main : pouce en haut pour frapper, le dos en haut pour montrer ; elle se casse vers l'arriere quand elle monte
    const casse = 0.75 * h - 0.10 - 0.18 * tombe, F = _f.copy(u).multiplyScalar(Math.cos(casse)).addScaledVector(HAUT, Math.sin(casse));
    _n.copy(droite).multiplyScalar(1 - 0.86 * ouvre).addScaledVector(HAUT, ouvre);
    orienterLaMain(m, F, _n);
    fermerLaMain(m, signe, ouvre * (1 - 0.25 * tombe));
    if (pret < 1) for (const { o, q } of bras) o.quaternion.slerpQuaternions(q, o.quaternion.clone(), pret);
    this.finir(a);
  }

  /** La tete (et un peu le cou) se tourne vers un point, sans jamais forcer. */
  private regarder(a: Acteur, vers: THREE.Vector3, part: number) {
    const tete = a.m.os.get('head')!, cou = a.m.os.get('neck_01')!;
    for (const [o, k] of [[cou, 0.4], [tete, 1]] as const) {
      _q2.setFromRotationMatrix(_s.extractRotation(tete.matrixWorld));
      const ou = _f.copy(a.regard).applyQuaternion(_q2), la = _w.copy(vers).sub(_n.setFromMatrixPosition(tete.matrixWorld)).normalize();
      _q.setFromUnitVectors(ou, la);
      const ang = 2 * Math.acos(Math.min(1, Math.abs(_q.w))), max = 0.6;
      tournerDansLeMonde(o, _q2.identity().slerp(_q, part * k * Math.min(1, max / Math.max(1e-3, ang))));
    }
  }

  /** Les mains ne traversent pas les cuisses : dans un corps plus large que celui du clip, elles entraient dans le short.
   *  Chacune contourne sa cuisse par le dehors, juste assez pour passer (rien ne bouge tant qu'elle est a cote). */
  private degagerLesMains(a: Acteur) {
    const os = (k: string) => a.m.os.get(k)!, lieu = (k: string) => new THREE.Vector3().setFromMatrixPosition(os(k).matrixWorld);
    for (const c of ['l', 'r'] as const) {
      const hanche = lieu('thigh_' + c), axe = lieu('calf_' + c).sub(hanche), R = axe.length() * CUISSE;
      axe.normalize();
      const dehors = hanche.clone().sub(lieu(c === 'l' ? 'thigh_r' : 'thigh_l')); dehors.addScaledVector(axe, -dehors.dot(axe)).normalize();
      for (const point of ['hand_', 'middle_01_', 'middle_03_', 'middle_01_']) {
        if (!a.m.os.get(point + c)) continue;
        const e = lieu(point + c).sub(hanche); e.addScaledVector(axe, -e.dot(axe));
        // (un contact mou : la main ralentit en approchant, elle ne bute pas)
        const r = e.length(), mou = R * MOU, voulu = 0.5 * (r + R + Math.sqrt((r - R) * (r - R) + mou * mou)) - mou * mou / (4 * R);
        if (r > 2 * R || voulu <= r) continue;
        const vers = e.clone().addScaledVector(dehors, R).normalize(), b = e.dot(vers), pousse = -b + Math.sqrt(b * b - r * r + voulu * voulu);
        const epaule = lieu('upperarm_' + c), main = lieu('hand_' + c), pli = lieu('lowerarm_' + c).sub(epaule.add(main).multiplyScalar(0.5));
        viserAvecLeMembre(os('upperarm_' + c), os('lowerarm_' + c), os('hand_' + c), main.addScaledVector(vers, pousse), pli.addScaledVector(dehors, 0.03));
      }
    }
  }

  /** LE PERDANT ET LES AUTRES : une coupe franche les a remis en place — lui devant, eux derriere, tous face a la camera. */
  private reagir(a: Acteur, G: Groupe, i: number, t: number, H: Horaire) {
    const perdu = i === G.rond.perdant, n = G.rond.boss.length;
    const E = perdu ? a.defaite : a.joie, L = E.a - E.de, s = (t - H.perdant) * (E.vit || 1);
    if (perdu) {
      const tc = E.de + Math.min(s, L);
      this.placer(a, O.x - 0.55, O.y, Math.PI, E.nom, tc, true);
      if (E.nom === 'defaite') { _v.set(O.x - 4, O.y + 0.4, 0.9); this.regarder(a, _v, doux((tc - 1.9) / 0.35)); }
      this.degagerLesMains(a);
    } else {
      const r = i > G.rond.perdant ? i - 1 : i, nb = n - 1;
      const cote = nb === 2 ? [-0.7, 0.7][r] : [-0.72, 0.62, 0.92][r], fond = nb === 3 && r === 1 ? 2.4 : 1.15;
      const y = O.y + cote, x = O.x + fond;
      this.placer(a, x, y, Math.PI + 0.22 * Math.sign(cote), E.nom, E.boucle ? E.de + ((s + a.phase) % L) : E.de + Math.min(s, L), true);
    }
    this.finir(a);
  }

  // ------------------------------------------------------------ la camera
  /** La camera dans la direction `dir` (du sujet vers elle), juste assez loin pour que `large` x `haut` metres tiennent. */
  private cadrer(cible: THREE.Vector3, dir: THREE.Vector3, large: number, haut: number, fov: number, decale = 0) {
    this.cam.fov = fov;
    const tV = Math.tan(THREE.MathUtils.degToRad(fov / 2)), tH = tV * this.cam.aspect;
    const D = Math.max(large / 2 / tH, haut / 2 / tV);
    this.cam.position.copy(cible).addScaledVector(dir.normalize(), D);
    this.cam.position.z = Math.max(0.25, this.cam.position.z);
    this.cam.lookAt(cible);
    // (`decale` : le sujet monte ou descend dans l'image, sans changer la perspective)
    this.cam.setViewOffset(this.vue.W, this.vue.H, 0, decale * this.vue.H, this.vue.W, this.vue.H);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld(true);
  }

  private filmer(t: number, k: number, plan: string) {
    const H = this.horaires[k], debout = this.cam.aspect < 1, n = this.groupes[k].rond.boss.length;
    const c = _v, d = _w;
    // le tremblement des coups
    let sec = 0;
    for (const x of H.coups) if (t > x && t < x + 0.3) sec += Math.exp(-(t - x) * 14) * (x === H.revele ? 1 : 0.35);
    if (plan === 'rond') {
      // d'un cote, puis de l'autre : les trois ronds ne se ressemblent pas ; la camera avance tout du long
      const u = lin((t - H.debut) / (H.mains - H.debut)), cote = [0.14, -0.2, 0.08][k % 3];
      const ouv = k === 0 ? 1 - doux(t / (OUVERTURE + 0.35)) : 0;     // (la premiere descend de la montagne)
      c.copy(O).add(_u.set(0.1, 0, entre(debout ? 1.02 : 1.2, 3.4, ouv)));
      d.set(-1, cote, entre(0.02, -0.1, ouv));
      const f = entre(1.06, 0.95, u) * entre(1, 1.7, ouv);
      this.cadrer(c, d, (n === 4 ? 2.3 : 1.95) * f, (debout ? 2.1 : 1.5) * f, debout ? 34 : 28, debout ? -0.10 : -0.05);
    } else if (plan === 'mains') {
      // les mains et les visages dans la meme image : on lit le signe, et qui l'a fait
      const u = doux((t - H.mains) / (H.perdant - H.mains));
      c.copy(O).add(_u.set(0.06, 0, debout ? 1.13 : 1.1));
      d.set(-1, [0.1, -0.12, 0.05][k % 3], 0.62);
      this.cadrer(c, d, entre(0.80, 0.68, u) * (n === 4 ? 1.3 : 1), debout ? entre(0.82, 0.74, u) : entre(0.98, 0.9, u), debout ? 32 : 28, debout ? 0 : 0.05);
    } else if (plan === 'perdant') {
      const u = (t - H.perdant) / (H.fin - H.perdant), G = this.groupes[k], h = G.acteurs[G.rond.perdant]?.taille || 1.8;
      // (a sa taille : Kouassi fait 1 m 60, Yassine 1 m 92 — la tete ne sort jamais du cadre)
      c.copy(O).add(_u.set(-0.3, 0, debout ? h * 0.63 : h - 0.52));
      d.set(-1, [-0.10, 0.12, -0.08][k % 3], 0.0);
      this.cadrer(c, d, (debout ? 1.32 : 1.9) * entre(1.05, 0.95, u), debout ? 1.5 : 1.32 * entre(1.05, 0.96, u), debout ? 36 : 30, debout ? -0.05 : 0);
    } else {
      // la montagne : la camera quitte les hommes et monte vers ce qui les attend
      const u = doux((t - H.fin) / (FINALE * 0.95));
      c.copy(O).add(_u.set(20, 0, entre(4.2, 6.0, u)));
      d.set(-1, 0.02, entre(-0.10, -0.12, u));
      this.cadrer(c, d, debout ? 9 : 22, debout ? 18 : 11, debout ? 44 : 34);
      for (const a of this.groupes[k].acteurs) a.m.racine.visible = false;
    }
    if (sec) {
      this.cam.position.x += 0.006 * sec * Math.sin(t * 91); this.cam.position.z += 0.012 * sec * Math.sin(t * 77);
      this.cam.updateMatrixWorld(true);
    }
  }

  /** Le nom de chacun pres de sa main, dans le gros plan. */
  etiquettes(t: number): Etiquette[] {
    const k = this.rondA(t), H = this.horaires[k], G = this.groupes[k];
    if (t < H.mains || t >= H.perdant) return [];
    return G.acteurs.map((a, i) => {
      const ang = this.angle(i, G.rond.boss.length), r = G.rond.boss.length === 4 ? 0.47 : 0.45;
      _v.set(O.x + Math.cos(ang) * r, O.y + Math.sin(ang) * r, H_MAINS + 0.05).project(this.cam);
      return { boss: a.boss, x: (_v.x + 1) / 2 * this.vue.W, y: (1 - _v.y) / 2 * this.vue.H, perdu: i === G.rond.perdant };
    });
  }

  detruire() {
    this.detruit = true;
    cancelAnimationFrame(this.raf);
    this.groupes.forEach((_, k) => this.liberer(k));
    for (const j of this.jetables) { try { j.dispose(); } catch { /* deja */ } }
    this.scene.traverse((o: any) => { try { o.geometry?.dispose?.(); for (const m of [].concat(o.material || []) as any[]) { m.map?.dispose?.(); m.dispose?.(); } } catch { /* deja */ } });
    this.R.dispose();
    try { this.R.forceContextLoss(); } catch { /* deja */ }
    this.toile.remove();
  }
}

/** Null si le telephone n'a pas de WebGL : la scene se passe, la liste des sept la remplace. */
export function creerChifoumi3D(ronds: Rond[]): Chifoumi3D | null {
  if (!ronds.length) return null;
  const n = navigator as any;
  const faible = (n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4);
  try { return new Chifoumi3D(ronds, !!faible); } catch { return null; }
}
