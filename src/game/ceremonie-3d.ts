// LE PODIUM EN TROIS DIMENSIONS (15/12/2026, canal de test).
//
// L'auteur, devant le sacre en lumiere : « Est-ce qu'il y a du motion design sur la ceremonie ? Les assets doivent
// monter sur le podium et lever les bras. » Le sacre n'avait que des noms. Ici les trois medailles ont leur vrai corps
// (le corps premium du jeu, habille comme en course : athlete/ville.ts, corps3D) : chacun sort du noir derriere le
// podium, marche jusqu'a sa marche, y monte face au public, et leve les bras quand sa lumiere s'allume — le bronze,
// l'argent, puis, apres un silence, l'or.
//
// Le podium reste de la lumiere, comme le reste du sacre (CeremonieNeon.tsx) : des tubes de neon qui se tracent, le
// chiffre en neon sur la face, le filet tricolore au sol, un projecteur et son faisceau sur chaque marche, deux faisceaux
// croises sur l'or. Les gestes sont des clips captures (modeles/danses/meshy-danses.glb), poses sur le corps par
// course-3d/gestes.ts, comme les danses d'apres-course.
//
// Le rendu est a part — son propre WebGL, detruit a la fermeture — parce que le sacre se joue sur l'accueil, hors course.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { brancherKTX2 } from './chargeur-gltf';
import { corps3D } from './athlete/ville';
import { athleteDuLook } from './athlete/roster-course';
import { appliquerGeste, sourceDe, dureeDuGeste, type Geste } from './course-3d/gestes';
import { repartirTorsions } from './course-3d/rig-secondaire';
import type { Modele } from './vedette-3d';

export type Rang = 1 | 2 | 3;
/** Les instants d'un medaille (s) : il sort du noir, il monte, sa lumiere s'allume et il leve les bras. */
export type Passage = { entree: number; monte: number; revele: number };
export type Horaire = { trace: number; filet: number; silence: number; passages: Record<Rang, Passage> };
export type Medaille = { rang: Rang; look: any };
/** Ou tombent, a l'ecran (px), le pied de chaque marche et le dessus de sa marche. */
export type Reperes = Record<Rang, { pied: { x: number; y: number }; sommet: { x: number; y: number }; large: number }>;

/** Les clips : ceux des danses d'apres-course (meme fichier, meme cache). */
export const SOURCE_GESTES = 'modeles/danses/meshy-danses.glb';
const MARCHE = 'Walking';
/**
 * LA JOIE DE CHACUN, DES QUE SA LUMIERE S'ALLUME : des morceaux de clips (s), enchaines par des fondus, puis la suite
 * reprend a `boucle` tant que l'ecran reste ouvert. Choisis image par image (15/12) pour que les bras montent :
 * Victory_Cheer leve les deux bras en V de 0,6 a 1,5 s puis salue d'un bras jusqu'a 5,8 s ; Cheer_with_Both_Hands_Up
 * fait le V de 0,6 a 0,9 s ; victory montre les biceps, bras leves, de 1,5 a 5,6 s. Les trois ne font pas la meme
 * chose en meme temps : ils montent a 1,2 s d'ecart, et l'argent et le bronze n'ont pas la suite de l'or.
 */
type Morceau = { nom: string; de: number; a: number };
const JOIE: Record<Rang, { suite: Morceau[]; boucle: number; pose: number }> = {
  1: { suite: [{ nom: 'Victory_Cheer', de: 0, a: 5.8 }], boucle: 0, pose: 0.9 },
  2: { suite: [{ nom: 'Cheer_with_Both_Hands_Up', de: 0, a: 1.4 }, { nom: 'Victory_Cheer', de: 1.7, a: 5.8 }], boucle: 1, pose: 0.75 },
  3: { suite: [{ nom: 'Cheer_with_Both_Hands_Up', de: 0, a: 1.4 }, { nom: 'victory', de: 1.3, a: 5.6 }], boucle: 1, pose: 0.75 },
};
/** Le fondu d'un morceau au suivant (s). */
const FONDU = 0.35;
/** La part de la montee ou ses deux pieds sont sur la marche. */
const ARRIVEE = 0.72;

const OR = 0xF8CD4A;
const COULEUR: Record<Rang, number> = { 1: OR, 2: 0xd9e6ff, 3: 0xff9a52 };
/** Les marches (m) : un podium de stade, a l'echelle des corps (l'or a 62 cm). */
const HAUT: Record<Rang, number> = { 1: 0.62, 2: 0.44, 3: 0.30 };
const LARGE = 0.8, PROFOND = 0.8, ECART = 0.05;
const X: Record<Rang, number> = { 2: -(LARGE + ECART), 1: 0, 3: LARGE + ECART };
/** Le chemin de chacun : du noir derriere le podium (Z_DEPART) au dos de sa marche (Z_DOS), puis dessus (Z_HAUT). */
const Z_DEPART = -2.45, Z_DOS = -PROFOND / 2 - 0.24, Z_HAUT = -0.04;
/** La boite que la camera doit tenir : le podium, et l'or bras leves. */
const CADRE = { x: 1.5 * LARGE + ECART + 0.12, bas: -0.03, haut: HAUT[1] + 2.3, z0: -0.5, z1: PROFOND / 2 + 0.1 };

const doux = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
const lin = (u: number) => Math.max(0, Math.min(1, u));
/** Le hoquet du neon (le meme que couloir-nom.ts et CeremonieNeon.tsx) : allume, coupe, presque, faible, allume. */
function hoquet(s: number, d = 0.25): number {
  if (s <= 0) return 0;
  if (s >= d) return 1;
  const u = s / d, T = [0, 0.2, 0.4, 0.62, 0.8, 1], V = [0, 1, 0.15, 0.85, 0.35, 1];
  for (let i = 1; i < T.length; i++) if (u <= T[i]) return V[i - 1] + (V[i] - V[i - 1]) * (u - T[i - 1]) / (T[i] - T[i - 1]);
  return 1;
}
const blanchi = (c: number, k = 0.62) => new THREE.Color(c).lerp(new THREE.Color(0xffffff), k);

/** Un chiffre en neon, dessine une fois dans une toile (la fonte Outfit, a ses proportions). */
function chiffreNeon(txt: string, c: number): THREE.CanvasTexture {
  const n = 256, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const x = cv.getContext('2d')!;
  x.font = `900 ${Math.round(n * 0.74)}px Outfit, system-ui, sans-serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  const col = '#' + new THREE.Color(c).getHexString(), coeur = '#' + blanchi(c).getHexString();
  for (const [flou, teinte, a] of [[34, col, 0.85], [14, col, 1], [4, '#ffffff', 1]] as const) {
    x.shadowBlur = flou; x.shadowColor = teinte; x.globalAlpha = a; x.fillStyle = coeur;
    x.fillText(txt, n / 2, n * 0.55);
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
/** Une tache de lumiere ronde (le sol sous l'or, les reflets). */
function tache(): THREE.CanvasTexture {
  const n = 128, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const x = cv.getContext('2d')!, g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(cv);
}
/** La meme, opaque et en gris (un alphaMap lit le vert : une toile transparente y vaudrait 1 partout). */
function tacheGrise(): THREE.CanvasTexture {
  const n = 128, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const x = cv.getContext('2d')!, g = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#bbb'); g.addColorStop(1, '#000');
  x.fillStyle = '#000'; x.fillRect(0, 0, n, n);
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  return new THREE.CanvasTexture(cv);
}
/** La lumiere qui monte dans le verre d'une marche : forte en haut, nulle en bas — un degrade, jamais un aplat. */
function verre(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 4; cv.height = 128;
  const x = cv.getContext('2d')!, g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(cv);
}

/** Le faisceau d'un projecteur : un cone ouvert, lumineux pres de la source et sur ses bords, eteint au sol. */
function faisceau(c: number, de: THREE.Vector3, vers: THREE.Vector3, ouverture: number) {
  const L = de.distanceTo(vers);
  const geo = new THREE.ConeGeometry(Math.tan(ouverture) * L, L, 40, 1, true);
  const mat = new THREE.ShaderMaterial({
    uniforms: { couleur: { value: new THREE.Color(c) }, force: { value: 0 } },
    vertexShader: `varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz); vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 couleur; uniform float force; varying float vH; varying vec3 vN; varying vec3 vV;
      void main(){ float face = abs(dot(normalize(vN), normalize(vV)));
        float le = smoothstep(0.0, 0.4, vH) * (0.3 + 0.7 * vH);
        gl_FragColor = vec4(couleur, face * face * le * force); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(de).add(vers).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), de.clone().sub(vers).normalize());
  m.renderOrder = 5;
  return { m, mat };
}

/** Le contour de la face avant d'une marche (pied gauche, haut, pied droit), et celui du dessus (vers l'arriere). */
function contours(h: number) {
  const w = LARGE / 2, zf = PROFOND / 2 + 0.006, zb = -PROFOND / 2, r = 0.06;
  const v = (x: number, y: number, z = zf) => new THREE.Vector3(x, y, z);
  const face = new THREE.CurvePath<THREE.Vector3>();
  face.add(new THREE.LineCurve3(v(-w, 0), v(-w, h - r)));
  face.add(new THREE.QuadraticBezierCurve3(v(-w, h - r), v(-w, h), v(-w + r, h)));
  face.add(new THREE.LineCurve3(v(-w + r, h), v(w - r, h)));
  face.add(new THREE.QuadraticBezierCurve3(v(w - r, h), v(w, h), v(w, h - r)));
  face.add(new THREE.LineCurve3(v(w, h - r), v(w, 0)));
  const dessus = new THREE.CurvePath<THREE.Vector3>();
  dessus.add(new THREE.LineCurve3(v(-w, h, zf), v(-w, h, zb)));
  dessus.add(new THREE.LineCurve3(v(-w, h, zb), v(w, h, zb)));
  dessus.add(new THREE.LineCurve3(v(w, h, zb), v(w, h, zf)));
  return { face, dessus };
}

type Tube = { geos: THREE.TubeGeometry[]; mats: THREE.MeshBasicMaterial[]; par: number };
type MarcheNeon = {
  rang: Rang; tubes: Tube[]; chiffre: THREE.MeshBasicMaterial; lueur: THREE.MeshBasicMaterial; reflet: THREE.MeshBasicMaterial;
  spot: THREE.SpotLight; faisceaux: { mat: THREE.ShaderMaterial }[]; trace: number;
};
type Athlete = {
  rang: Rang; m: Modele; echelle: number; vers: THREE.Matrix4;
  bassin: THREE.Bone; bassin0: THREE.Vector3; pieds: { os: THREE.Bone; h: number }[];
};

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Matrix4(), _t = new THREE.Matrix4();

export class Podium3D {
  readonly toile: HTMLCanvasElement;
  private R: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80);
  private marches: MarcheNeon[] = [];
  private athletes: Athlete[] = [];
  private filet: { m: THREE.Mesh; mat: THREE.MeshBasicMaterial }[] = [];
  private solOr: THREE.MeshBasicMaterial | null = null;
  private jetables: { dispose(): void }[] = [];
  private t0 = -1;
  private raf = 0;
  private vue = { W: 1, H: 1, rx: 0, ry: 0, rw: 1, rh: 1 };
  private reperesFaits: Reperes | null = null;
  /** ?sonde : le banc d'essai fige l'instant (s), ou pose un clip a un instant sur les trois marches. */
  fige: number | null = null;
  essai: { nom: string; s: number } | null = null;

  constructor(private medailles: Medaille[], private H: Horaire, private immobile: boolean, private faible: boolean) {
    this.R = new THREE.WebGLRenderer({ antialias: !faible, alpha: true, powerPreference: 'high-performance' });
    this.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, faible ? 1.25 : 2));
    this.R.setClearColor(0x000000, 0);
    this.R.outputColorSpace = THREE.SRGBColorSpace;
    this.R.toneMapping = THREE.ACESFilmicToneMapping;
    this.R.toneMappingExposure = 1.0;
    this.R.shadowMap.enabled = true;
    this.R.shadowMap.type = THREE.PCFSoftShadowMap;
    brancherKTX2(this.R);   // (les corps premium ont des textures KTX2)
    this.toile = this.R.domElement;
    this.toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    if (/[?&]sonde\b/.test(location.search)) (window as any).__podium3d = this;

    // LA LUMIERE. Une piece blanche tres basse (les corps ne sont jamais des trous noirs), deux contre-jours bleu et
    // rouge qui decoupent les silhouettes quand elles sortent du noir, et un projecteur par marche, eteint jusqu'a sa
    // revelation.
    const pm = new THREE.PMREMGenerator(this.R);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.jetables.push(env);
    this.scene.environment = env;
    (this.scene as any).environmentIntensity = 0.3;
    this.scene.add(new THREE.HemisphereLight(0x2b3d78, 0x05060a, 0.55));
    const bleu = new THREE.DirectionalLight(0x4d78ff, 2.6); bleu.position.set(-4, 3.6, -5);
    const rouge = new THREE.DirectionalLight(0xff3a4a, 2.3); rouge.position.set(4, 3.6, -5);
    const face = new THREE.DirectionalLight(0xfff0e0, 0.35); face.position.set(0, 3, 7);
    this.scene.add(bleu, rouge, face);
    // LE NOIR D'OU ILS SORTENT : un brouillard de la couleur du fond, cale sur la distance de la camera (placerLaCamera).
    // Au depart, derriere le podium, un athlete n'est qu'une silhouette decoupee par les contre-jours ; il prend corps
    // en approchant de sa marche.
    this.scene.fog = new THREE.Fog(0x05070f, 10, 13);

    // LE SOL : sombre, un peu de reflet, fondu dans le noir de l'ecran sur ses bords (pas de ligne d'horizon).
    const bord = tache(), fondu = tacheGrise();
    this.jetables.push(bord, fondu);
    const solGeo = new THREE.PlaneGeometry(12, 9);
    const sol = new THREE.Mesh(solGeo, new THREE.MeshStandardMaterial({ color: 0x0a0e1c, roughness: 0.32, metalness: 0.55, alphaMap: fondu, transparent: true, depthWrite: true }));
    sol.rotation.x = -Math.PI / 2; sol.position.z = -0.6; sol.receiveShadow = true;
    this.scene.add(sol);
    this.jetables.push(solGeo, sol.material as THREE.Material);
    const orGeo = new THREE.PlaneGeometry(3.4, 2.2);
    this.solOr = new THREE.MeshBasicMaterial({ color: OR, map: bord, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const solOr = new THREE.Mesh(orGeo, this.solOr);
    solOr.rotation.x = -Math.PI / 2; solOr.position.set(0, 0.003, PROFOND / 2 + 0.55);
    this.scene.add(solOr);
    this.jetables.push(orGeo, this.solOr);

    for (const rang of [3, 2, 1] as Rang[]) this.marches.push(this.construireLaMarche(rang));

    // LE FILET TRICOLORE au pied du podium, qui file de gauche a droite.
    const W = 3 * LARGE + 2 * ECART + 0.3, tiers = W / 3;
    ([0x2a5bff, 0xffffff, 0xff2a3a] as const).forEach((c, i) => {
      const g = new THREE.BoxGeometry(tiers, 0.018, 0.025);
      g.translate(tiers / 2, 0, 0);
      const mat = new THREE.MeshBasicMaterial({ color: blanchi(c, 0.15), toneMapped: false, transparent: true, opacity: 0 });
      const m = new THREE.Mesh(g, mat);
      m.position.set(-W / 2 + i * tiers, 0.01, PROFOND / 2 + 0.07);
      m.scale.x = 0.0001;
      this.scene.add(m);
      const hg = new THREE.PlaneGeometry(1, 1);
      const hm = new THREE.MeshBasicMaterial({ color: c, map: bord, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
      const h = new THREE.Mesh(hg, hm);
      h.rotation.x = -Math.PI / 2; h.scale.set(tiers * 1.25, 0.5, 1); h.position.set(tiers / 2, 0.004 - 0.01, 0);
      m.add(h);
      this.filet.push({ m, mat }, { m: h, mat: hm });
      this.jetables.push(g, mat, hg, hm);
    });
  }

  private construireLaMarche(rang: Rang): MarcheNeon {
    const c = COULEUR[rang], h = HAUT[rang], x = X[rang];
    const groupe = new THREE.Group();
    groupe.position.x = x;
    this.scene.add(groupe);
    // le bloc : un verre sombre, qui recoit les ombres
    const bg = new THREE.BoxGeometry(LARGE, h, PROFOND);
    bg.translate(0, h / 2, 0);
    const bm = new THREE.MeshStandardMaterial({ color: 0x060914, roughness: 0.2, metalness: 0.7 });
    const bloc = new THREE.Mesh(bg, bm);
    bloc.receiveShadow = true; bloc.castShadow = true;
    groupe.add(bloc);
    this.jetables.push(bg, bm);
    // la lumiere dans le verre, sur la face
    const lt = verre();
    const lg = new THREE.PlaneGeometry(LARGE - 0.04, h - 0.02);
    lg.translate(0, h / 2, PROFOND / 2 + 0.003);
    const lueur = new THREE.MeshBasicMaterial({ color: c, map: lt, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    groupe.add(new THREE.Mesh(lg, lueur));
    this.jetables.push(lt, lg, lueur);
    // les tubes : le coeur presque blanc, puis deux halos de sa couleur, de plus en plus larges
    const { face, dessus } = contours(h);
    const tubes: Tube[] = [];
    for (const [chemin, r, k] of [[face, 0.011, 1], [dessus, 0.006, 0.55]] as const) {
      const t: Tube = { geos: [], mats: [], par: 0 };
      for (const [ray, col, op, add] of [[r, blanchi(c), 1, false], [r * 3.2, new THREE.Color(c), 0.32 * k, true], [r * 8, new THREE.Color(c), 0.1 * k, true]] as const) {
        const g = new THREE.TubeGeometry(chemin, 180, ray, 8, false);
        const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false, transparent: true, opacity: 0,
          blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !add });
        (mat.userData as any).plein = op;
        g.setDrawRange(0, 0);
        const tube = new THREE.Mesh(g, mat);
        tube.renderOrder = add ? 4 : 3;
        groupe.add(tube);
        t.geos.push(g); t.mats.push(mat);
        this.jetables.push(g, mat);
      }
      t.par = 180 * 8 * 6;
      tubes.push(t);
    }
    // le chiffre en neon, au coeur de la face
    const ct = chiffreNeon(String(rang), c);
    const s = Math.min(h * 0.92, 0.46);
    const cg = new THREE.PlaneGeometry(s, s);
    cg.translate(0, h * 0.5, PROFOND / 2 + 0.008);
    const chiffre = new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    groupe.add(new THREE.Mesh(cg, chiffre));
    this.jetables.push(ct, cg, chiffre);
    // le reflet de la marche au sol, devant elle
    const rt = tache();
    const rg = new THREE.PlaneGeometry(LARGE * 1.5, 0.7);
    const reflet = new THREE.MeshBasicMaterial({ color: c, map: rt, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rm = new THREE.Mesh(rg, reflet);
    rm.rotation.x = -Math.PI / 2; rm.position.set(0, 0.002, PROFOND / 2 + 0.3);
    groupe.add(rm);
    this.jetables.push(rt, rg, reflet);
    // le projecteur, de face et d'en haut, et son faisceau ; l'or en a deux de plus, croises
    const sommet = new THREE.Vector3(x, h + 1.0, 0);
    const spot = new THREE.SpotLight(0xfff2dc, 0, 0, rang === 1 ? 0.2 : 0.23, 0.55, 2);
    spot.position.set(x * 0.6, 6.2, 4.2);
    spot.target.position.copy(sommet);
    spot.castShadow = rang === 1 || !this.faible;
    spot.shadow.mapSize.set(rang === 1 ? 1024 : 512, rang === 1 ? 1024 : 512);
    spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.02;
    this.scene.add(spot, spot.target);
    const faisceaux: { mat: THREE.ShaderMaterial }[] = [];
    const sources = rang === 1 ? [new THREE.Vector3(-3.1, 7.4, 0.6), new THREE.Vector3(3.1, 7.4, 0.6)] : [new THREE.Vector3(x * 1.9, 7.4, 0.4)];
    for (const de of sources) {
      const f = faisceau(c, de, new THREE.Vector3(x, h, 0), rang === 1 ? 0.075 : 0.085);
      this.scene.add(f.m);
      faisceaux.push(f);
      this.jetables.push(f.m.geometry, f.mat);
    }
    return { rang, tubes, chiffre, lueur, reflet, spot, faisceaux, trace: this.H.trace + (rang === 2 ? 0 : rang === 1 ? 0.18 : 0.36) };
  }

  /** Les corps et les clips sont-ils la ? Les corps se font ici, une fois (corps3D rend null tant que le fichier charge). */
  pret(): boolean {
    const src = sourceDe(SOURCE_GESTES);
    if (src === false) throw new Error('gestes');
    for (const md of this.medailles) {
      if (this.athletes.some((a) => a.rang === md.rang)) continue;
      const c = corps3D(md.look);
      if (!c) continue;
      this.athletes.push(this.monter(md, c.m, c.hauteur));
    }
    const ok = !!src && this.athletes.length === this.medailles.length && dureeDuGeste(SOURCE_GESTES, MARCHE) > 0;
    // LES SHADERS SE COMPILENT AVANT LE LEVER DE RIDEAU : une premiere image, hors de l'ecran, avec tout le monde visible.
    // Sans elle, la premiere image du sacre gelait le temps de compiler (corps, ombres) et la ceremonie sautait.
    if (ok && !this.compile) {
      this.compile = true;
      for (const a of this.athletes) { a.m.racine.visible = true; a.m.racine.matrix.makeTranslation(X[a.rang], HAUT[a.rang], Z_HAUT); a.m.racine.matrixWorldNeedsUpdate = true; }
      for (const mn of this.marches) mn.spot.intensity = 1;
      try { this.R.render(this.scene, this.cam); } catch { /* l'image suivante le dira */ }
      for (const a of this.athletes) a.m.racine.visible = false;
    }
    return ok;
  }
  private compile = false;

  private monter(md: Medaille, m: Modele, hauteur: number): Athlete {
    const racine = m.racine;
    racine.matrix.identity();
    racine.updateMatrixWorld(true);
    racine.traverse((o: any) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
    const p = (n: string) => new THREE.Vector3().setFromMatrixPosition(m.os.get(n)!.matrixWorld);
    // LE REGARD DU CORPS : la gauche (cuisse droite -> gauche), le haut (bassin -> tete), et devant = gauche x haut.
    // On le ramene sur le monde (gauche = +x, haut = +y, devant = +z : vers la camera).
    const haut = p('head').sub(p('pelvis')).normalize();
    const gauche = p('thigh_l').sub(p('thigh_r'));
    gauche.addScaledVector(haut, -gauche.dot(haut)).normalize();
    const devant = new THREE.Vector3().crossVectors(gauche, haut).normalize();
    const vers = new THREE.Matrix4().makeBasis(gauche, haut, devant).transpose();
    // debout dans le monde : sa hauteur, et ce qui separe chaque os du pied de la semelle (pour poser le pied qui porte)
    racine.matrix.copy(vers);
    racine.updateMatrixWorld(true);
    const boite = new THREE.Box3().setFromObject(racine);
    const pieds: { os: THREE.Bone; h: number }[] = [];
    for (const n of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) {
      const os = m.os.get(n);
      if (os) pieds.push({ os, h: new THREE.Vector3().setFromMatrixPosition(os.matrixWorld).y - boite.min.y });
    }
    racine.matrix.identity();
    // la taille : celle de l'athlete pro, sinon une taille d'athlete de son genre
    const ap = athleteDuLook(md.look);
    const voulu = ap?.tailleCm ? ap.tailleCm / 100 : (md.look?.build === 'f' ? 1.72 : 1.83);
    const echelle = voulu / Math.max(0.5, boite.max.y - boite.min.y || hauteur);
    const bassin = m.os.get('pelvis')!;
    racine.visible = false;
    this.scene.add(racine);
    return { rang: md.rang, m, echelle, vers, bassin, bassin0: bassin.position.clone(), pieds };
  }

  demarrer() {
    this.t0 = performance.now();
    const boucle = () => { this.raf = requestAnimationFrame(boucle); this.image(); };
    this.raf = requestAnimationFrame(boucle);
  }

  /** Ou se trouve la zone du podium (px, dans l'ecran entier W x H). */
  cadrer(W: number, H: number, rx: number, ry: number, rw: number, rh: number) {
    this.vue = { W, H, rx, ry, rw: Math.max(1, rw), rh: Math.max(1, rh) };
    this.R.setSize(W, H, false);
    this.placerLaCamera(1);
    this.reperesFaits = null;
    if (this.t0 < 0 || this.immobile) this.image();
  }

  /**
   * LA CAMERA TIENT LE PODIUM DANS SA ZONE. Elle regarde un peu d'en haut (on voit le dessus des marches), recule
   * juste assez pour que la boite du podium et de l'or bras leves tienne dans la zone, puis on ouvre son cadre sur
   * l'ecran entier (une projection decentree) : les faisceaux descendent du haut de l'ecran, derriere le titre.
   * `recul` : le lent rapprochement de la ceremonie (1 = le cadre juste).
   */
  private placerLaCamera(recul: number) {
    const { W, H, rx, ry, rw, rh } = this.vue;
    const tanV = Math.tan(THREE.MathUtils.degToRad(15)), tanH = tanV * rw / rh;
    const tang = -0.1;
    const dir = new THREE.Vector3(0, Math.sin(tang), -Math.cos(tang));
    const droite = new THREE.Vector3(1, 0, 0), dessus = new THREE.Vector3().crossVectors(droite, dir).normalize();
    const C = new THREE.Vector3(0, (CADRE.bas + CADRE.haut) / 2, 0);
    let D = 0;
    for (const x of [-CADRE.x, CADRE.x]) for (const y of [CADRE.bas, CADRE.haut]) for (const z of [CADRE.z0, CADRE.z1]) {
      const q = _v.set(x, y, z).sub(C);
      const xc = q.dot(droite), yc = q.dot(dessus), prof = q.dot(dir);
      D = Math.max(D, Math.abs(xc) / tanH - prof, Math.abs(yc) / tanV - prof);
    }
    D *= recul;
    const f = this.scene.fog as THREE.Fog;
    f.near = D + 0.25; f.far = D + 3.1;
    this.cam.position.copy(C).addScaledVector(dir, -D);
    this.cam.quaternion.setFromRotationMatrix(_m.makeBasis(droite, dessus, dir.clone().negate()));
    this.cam.updateMatrixWorld(true);
    const n = 0.1, top = n * tanV, right = n * tanH, s = (2 * top) / rh;
    this.cam.projectionMatrix.makePerspective(-right - rx * s, right + (W - rx - rw) * s, top + ry * s, -top - (H - ry - rh) * s, n, 80);
    this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert();
  }

  private ecran(x: number, y: number, z: number) {
    const p = _v.set(x, y, z).project(this.cam);
    return { x: (p.x + 1) / 2 * this.vue.W, y: (1 - p.y) / 2 * this.vue.H };
  }

  /** Le pied et le dessus de chaque marche, a l'ecran (au cadre juste, sans le rapprochement). */
  reperes(): Reperes {
    if (this.reperesFaits) return this.reperesFaits;
    this.placerLaCamera(1);
    const r = {} as Reperes;
    for (const rang of [1, 2, 3] as Rang[]) {
      const pied = this.ecran(X[rang], 0, PROFOND / 2), sommet = this.ecran(X[rang], HAUT[rang], 0);
      const g = this.ecran(X[rang] - LARGE / 2, 0, PROFOND / 2), d = this.ecran(X[rang] + LARGE / 2, 0, PROFOND / 2);
      r[rang] = { pied, sommet, large: d.x - g.x };
    }
    return (this.reperesFaits = r);
  }

  private temps(): number {
    if (this.fige != null) return this.fige;
    if (this.immobile) return 1e4;
    return this.t0 < 0 ? 0 : (performance.now() - this.t0) / 1000;
  }

  /** ?sonde : le nombre d'images rendues (la cadence se mesure sans capture d'ecran). */
  images = 0;
  private image() {
    this.images++;
    const t = this.temps();
    const H = this.H, P = H.passages;
    // le lent rapprochement : 6 % en tout, du debut a la fin de l'or
    this.placerLaCamera(this.immobile ? 1 : 1.05 - 0.06 * doux(t / (P[1].revele + 2.5)));
    // le silence avant l'or : les deux premieres marches baissent d'un cran
    const tait = this.immobile ? 0 : lin((t - H.silence) / 0.3) * (1 - lin((t - P[1].revele) / 0.4));
    for (const mn of this.marches) {
      const a = P[mn.rang].revele;
      // les tubes se tracent, pales (25 %), puis s'allument avec le hoquet a la revelation
      const trace = this.immobile ? 1 : doux((t - mn.trace) / 0.8);
      const allume = this.immobile ? 1 : (t < a ? 0.25 * lin((t - mn.trace) / 0.1) : 0.25 + 0.75 * hoquet(t - a));
      const baisse = mn.rang === 1 ? 1 : 1 - 0.45 * tait;
      mn.tubes.forEach((tb, i) => {
        const part = this.immobile ? 1 : i === 0 ? trace : doux((t - mn.trace - 0.5) / 0.6);
        for (const g of tb.geos) g.setDrawRange(0, Math.floor(part * tb.par / 48) * 48);
        tb.mats.forEach((m) => { m.opacity = (m.userData as any).plein * allume * baisse; });
      });
      const vu = this.immobile ? 1 : hoquet(t - a - 0.05);
      mn.chiffre.opacity = vu * baisse;
      mn.lueur.opacity = (this.immobile ? 1 : doux((t - a) / 0.5)) * 0.55 * baisse;
      mn.reflet.opacity = (this.immobile ? 1 : doux((t - a) / 0.6)) * 0.35 * baisse;
      const sp = this.immobile ? 1 : doux((t - a) / 0.18);
      mn.spot.intensity = (mn.rang === 1 ? 230 : 150) * sp * baisse;
      for (const f of mn.faisceaux) f.mat.uniforms.force.value = (this.immobile ? 0.55 : (t < a ? 0 : 0.55 + 0.45 * Math.max(0, 1 - (t - a) / 0.6))) * baisse;
    }
    if (this.solOr) this.solOr.opacity = (this.immobile ? 1 : doux((t - P[1].revele - 0.15) / 0.8)) * 0.5;
    this.filet.forEach((f, i) => {
      const k = Math.floor(i / 2), u = this.immobile ? 1 : lin((t - H.filet - k * 0.12) / 0.18);
      if (i % 2 === 0) { f.m.scale.x = Math.max(0.0001, u); f.mat.opacity = u; } else f.mat.opacity = 0.55 * u;
    });
    for (const a of this.athletes) this.poserAthlete(a, t);
    this.R.render(this.scene, this.cam);
  }

  /** Un clip, au temps `s` (s) depuis son debut, en boucle ou tenu a sa fin. */
  private geste(nom: string, s: number, w: number, boucle: boolean): Geste {
    const d = dureeDuGeste(SOURCE_GESTES, nom) || 1;
    const t = boucle ? ((s % d) + d) % d : Math.min(d, Math.max(0, s));
    return { source: SOURCE_GESTES, nom, t, w, doigts: true, bassin: 1 };
  }

  /** La joie apres la revelation, `s` secondes apres : le morceau en cours, fondu depuis la fin du precedent. */
  private joie(rang: Rang, s: number): Geste[] {
    const { suite, boucle } = JOIE[rang];
    const duree = (m: Morceau) => Math.max(0.1, m.a - m.de);
    let i = 0, u = Math.max(0, s), avant: Morceau | null = null;
    for (;;) {
      const m = suite[i];
      if (u < duree(m)) break;
      u -= duree(m); avant = m;
      i = i + 1 < suite.length ? i + 1 : boucle;
    }
    const m = suite[i];
    const ici = this.geste(m.nom, m.de + u, 1, false);
    if (!avant || u >= FONDU) return [ici];
    return [this.geste(avant.nom, avant.a, 1, false), { ...ici, w: doux(u / FONDU) }];
  }

  private poserAthlete(a: Athlete, t: number) {
    const p = this.H.passages[a.rang];
    const m = a.m;
    if (!this.immobile && t < p.entree) { m.racine.visible = false; return; }
    m.racine.visible = true;
    for (const [b, q] of m.reposLocal) b.quaternion.copy(q);
    a.bassin.position.copy(a.bassin0);
    const h = HAUT[a.rang];
    let z: number, sol: number, gestes: Geste[];
    if (this.essai) {
      z = Z_HAUT; sol = h;
      gestes = [this.geste(this.essai.nom, this.essai.s, 1, false)];
    } else if (this.immobile) {
      z = Z_HAUT; sol = h;
      gestes = [this.geste(JOIE[a.rang].suite[0].nom, JOIE[a.rang].pose, 1, false)];
    } else if (t < p.monte) {
      // il sort du noir et marche droit vers sa marche
      z = Z_DEPART + (Z_DOS - Z_DEPART) * lin((t - p.entree) / (p.monte - p.entree)); sol = 0;
      gestes = [this.geste(MARCHE, t - p.entree, 1, true)];
    } else if (t < p.revele) {
      // il monte : en avant sur la marche, et le pied qui porte s'eleve jusqu'a son dessus
      // ARRIVE EN HAUT, IL S'ARRETE (15/12, image par image : il marchait sur place jusqu'a sa lumiere) : des que ses
      // deux pieds sont sur la marche, la marche se fond dans la pose debout de sa joie, et il attend sa lumiere.
      const u = (t - p.monte) / (p.revele - p.monte), pose = ARRIVEE * (p.revele - p.monte) + p.monte;
      z = Z_DOS + (Z_HAUT - Z_DOS) * doux(u); sol = h * doux(u / ARRIVEE);
      const debout = doux((u - ARRIVEE) / (1 - ARRIVEE));
      gestes = [this.geste(MARCHE, Math.min(t, pose) - p.entree, 1, true)];
      if (debout > 0) gestes.push({ ...this.joie(a.rang, 0)[0], w: debout });
    } else {
      z = Z_HAUT; sol = h;
      gestes = this.joie(a.rang, t - p.revele);
    }
    for (const g of gestes) appliquerGeste(m, g);
    repartirTorsions(m);
    // la place : sur sa marche, face au public, a sa taille
    const ech = a.echelle;
    m.racine.matrix.multiplyMatrices(_t.makeTranslation(X[a.rang], sol, z), _s.makeScale(ech, ech, ech)).multiply(a.vers);
    m.racine.matrixWorldNeedsUpdate = true;
    m.racine.updateMatrixWorld(true);
    // LE PIED QUI PORTE TOUCHE LE SOL : l'os du pied le plus enfonce (par rapport a sa hauteur au repos) remet le corps
    // a niveau — ni pieds sous le sol, ni corps qui flotte.
    let ecart = -Infinity;
    for (const pd of a.pieds) ecart = Math.max(ecart, sol + pd.h * ech - _v.setFromMatrixPosition(pd.os.matrixWorld).y);
    if (Number.isFinite(ecart)) {
      m.racine.matrix.elements[13] += ecart;
      m.racine.matrixWorldNeedsUpdate = true;
    }
  }

  detruire() {
    cancelAnimationFrame(this.raf);
    for (const a of this.athletes) this.scene.remove(a.m.racine);
    for (const j of this.jetables) { try { j.dispose(); } catch { /* deja */ } }
    this.jetables = [];
    this.R.dispose();
    try { this.R.forceContextLoss(); } catch { /* deja */ }
    this.toile.remove();
    if ((window as any).__podium3d === this) (window as any).__podium3d = null;
  }
}

/** Le WebGL manque, ou le telephone est faible : null et le sacre garde son podium dessine. */
export function creerPodium3D(medailles: Medaille[], H: Horaire, immobile: boolean): Podium3D | null {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    if (!gl) return null;
  } catch { return null; }
  const n = navigator as any;
  const faible = (n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4);
  try { return new Podium3D(medailles, H, immobile, !!faible); } catch { return null; }
}

/** A l'ouverture du panneau d'une edition terminee : les corps et les clips commencent a venir avant le sacre. */
export function prechargerPodium3D(looks: any[]) {
  try {
    sourceDe(SOURCE_GESTES);
    for (const l of looks) corps3D(l);
  } catch { /* le sacre attendra */ }
}
