import { materiel } from '../materiel-3d';
import { intemperies } from './meteo';
import { calendrier, type DateJeu } from './calendrier-visuel';
import { ambiance, teinterParc, saisonnier } from './ambiance';
import { profilGraphique, ratioRendu } from './graphismes';
import { QualiteSeance } from './rythme-seance';
import { batimentDuParc } from './parc-sports';
import { cielVivant } from './ciel';
/* ---------------------------------------------------------------------------
   LES SEANCES EN 3D (l'auteur, 15/11 : « Oui, en 3D »)
   ---------------------------------------------------------------------------
   Chaque seance de la carriere se joue dans un vrai lieu en trois dimensions :
   le stade (piste, tribune, public, blocs), le virage (un vrai arc de 200 m dans
   son anneau de gradins), la cote boisee, le parc, la salle de musculation, la
   chambre. L'athlete est le corps premium de la ville (corps3D, ville.ts), pose a
   chaque image sur le squelette du moteur (personCapsules -> poser), comme les
   habitants : les jeux (SeancesAthlete.tsx) pilotent le meme etat qu'en 2D.

   L'athlete reste a l'origine, face a +x, la camera fixe sur son flanc ; c'est le
   monde qui defile (ou tourne, au virage ; ou monte, a la cote). Un seul rendu
   WebGL, une seule ombre portee (celle du corps), des primitives et des toiles
   peintes une fois : leger pour les telephones faibles. Si le WebGL manque, la
   seance garde son dessin 2D (SeancesAthlete.tsx).
--------------------------------------------------------------------------- */
import * as THREE from 'three';
import { ramure, feuillage } from './vegetation';
import { SprinterApp } from '../engine';
import { chargeurGLTF, brancherKTX2 } from '../chargeur-gltf';
import { repartirTorsions, animerMeches } from '../course-3d/rig-secondaire';
import type { Semelle } from '../course-3d/semelles';
import { chargerLeCorps, chausserEnSeance } from '../course-3d/corps';
import { poser } from '../vedette-3d';
import { corps3D } from './ville';

export type Lieu3D = 'piste' | 'virage' | 'cote' | 'parc' | 'salle' | 'tapis';

/** Ce que la scene 2D pilote (EtatScene de SeancesAthlete.tsx), vu d'ici. */
export type Etat3D = {
  decor: Lieu3D; corps: any; cap: number; incline: number; defile: number; pente: number; vol: number;
  profilCote: boolean; couloir: number; barre: number | null; zone: [number, number] | null;
};

/** Les peintures 2D reutilisees comme textures (SeancesAthlete.tsx les possede). */
export type Pinceaux = {
  tribune: (c: CanvasRenderingContext2D, w: number, h: number) => void;
  ciel: (c: CanvasRenderingContext2D, w: number, h: number, lieu: Lieu3D) => void;
  affiche: (c: CanvasRenderingContext2D, w: number, h: number) => void;
};

/** Ou tombe l'athlete a l'ecran : la couche 2D y pose sa poussiere et ses traits. */
export type Projection = { ax: number; sol: number; ppm: number; corps: boolean };

// Parcours sportif des Damps, 49.2864485, 1.1739271. Pente de jeu en radians.
export const PENTE_BORD = .15;
const PROFIL = Math.PI / 2 + 0.2;
const COULOIR = 1.22;
/** Du centre de la barre au milieu d'un doigt qui l'entoure : rayon de la barre (1,4 cm) et demi-doigt. */
const RAYON_PRISE = 0.026;
/** Le couloir de l'athlete au virage : 36,5 m a la corde + 4,5 couloirs. */
const R_VIRAGE = 36.8 + COULOIR * 4.5;
const fixe = (i: number) => ((Math.sin(i * 127.1) * 43758.5453) % 1 + 1) % 1;

export function webglPossible(): boolean {
  // (16/11) le contexte d'essai est rendu aussitot : garde jusqu'au ramasse-miettes, chaque seance en laissait un de
  // plus, et un telephone n'en tient que quelques-uns a la fois
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch { return false; }
}

/**
 * LE LIEU EN 3D, OU POURQUOI IL MANQUE (16/11, l'auteur, capture d'une cote en 2D sur son telephone : « tu peux faire
 * beaucoup mieux pour les decors »). Le decor 3D existait ; un echec a sa creation retombait en silence sur la 2D de
 * secours. On retente une fois avec un rendu plus simple (sans lissage ni ombres, GPU par defaut), et l'erreur est
 * rendue a l'ecran de la seance, qui la montre au canal de test.
 */
export function creerSeance3D(lieu: Lieu3D, look: any, P: Pinceaux, date?:DateJeu): { s: Seance3D | null; erreur: string | null } {
  if (!webglPossible()) return { s: null, erreur: 'WebGL indisponible' };
  let erreur: string | null = null;
  for (const simple of [false, true]) {
    try { return { s: new Seance3D(lieu, look, P, simple, date), erreur: null }; }
    catch (e: any) { erreur = String((e && e.message) || e).slice(0, 160); console.warn('[seance 3D]', simple ? 'repli simple' : 'rendu', e); }
  }
  return { s: null, erreur };
}

/** Le repere (x = direction, y = axe orthogonalise, z = x^y) en matrice de rotation. */
function base(dir: THREE.Vector3, axe: THREE.Vector3) {
  const x = dir.clone().normalize(), y = axe.clone().addScaledVector(x, -axe.dot(x)).normalize(), z = x.clone().cross(y);
  return new THREE.Matrix4().makeBasis(x, y, z);
}

export class Seance3D {
  readonly toile: HTMLCanvasElement;
  private R: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  // grand angle et pres du corps : l'athlete reste grand, le decor lointain recule (la tribune a 1/6 de son echelle)
  private meteo?:ReturnType<typeof intemperies>;
  private clarte=1;
  private voute?: ReturnType<typeof cielVivant>;
  private cam = new THREE.PerspectiveCamera(46, 1, 0.1, 500);
  private vise = new THREE.Vector3(0.55, 0.92, 0);
  /** Ce qui defile sous l'athlete. */
  private monde = new THREE.Group();
  /** Au virage : le centre de l'arc, qui tourne. */
  private pivot: THREE.Group | null = null;
  private barriereAvant: THREE.Group | null = null;
  private bornesCote: THREE.Group[] = [];
  private profilCote = false;
  private qualite: QualiteSeance;
  private dernierRendu = 0;
  private m3: ReturnType<typeof corps3D> = null;
  private barre: THREE.Group | null = null;
  private zone: THREE.Mesh | null = null;
  private plots: THREE.Mesh[] = [];
  private jetables = new Set<{ dispose(): void }>();
  private os: THREE.Bone[] = [];
  private derniereImage = 0;
  private _v = new THREE.Vector3();
  private _m = new THREE.Matrix4();
  private _q = new THREE.Quaternion();

  constructor(private lieu: Lieu3D, private look: any, private P: Pinceaux, simple = false, date?:DateJeu) {
    const profil = profilGraphique(simple ? 'fluide' : undefined);
    const bas = !profil.lissage;
    this.R = new THREE.WebGLRenderer({ antialias: !bas, powerPreference: bas ? 'default' : 'high-performance' });
    this.qualite = new QualiteSeance(ratioRendu(profil, innerWidth, innerHeight, window.devicePixelRatio));
    this.R.setPixelRatio(this.qualite.ratio);
    this.R.outputColorSpace = THREE.SRGBColorSpace;
    this.R.toneMapping = THREE.ACESFilmicToneMapping;
    this.R.toneMappingExposure = 1.05;
    this.R.shadowMap.enabled = !simple;
    this.R.shadowMap.type = THREE.PCFSoftShadowMap;
    // les corps premium et les modeles ont des textures KTX2 : le decodeur se branche sur ce rendu (comme la ville)
    brancherKTX2(this.R);
    chargerLeCorps();
    this.toile = this.R.domElement;
    // ?sonde : les bancs d'essai approchent la camera (comme __interieur)
    if (/[?&]sonde\b/.test(location.search)) (window as any).__seance3d = this;
    this.toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
    this.scene.add(this.monde);
    const dedans = lieu === 'salle' || lieu === 'tapis';
    // la lumiere : le ciel et le sol, un soleil qui porte l'ombre du corps
    const hemi = new THREE.HemisphereLight(dedans ? 0xfff4e6 : 0xd8ecff, dedans ? 0x8a6a4a : 0x5e7a45, dedans ? 1.4 : 1.25);
    const soleil = new THREE.DirectionalLight(dedans ? 0xfff0dc : 0xfff3df, dedans ? 1.8 : 2.4);
    soleil.position.set(dedans ? -4 : 6, dedans ? 7 : 12, dedans ? 6 : 9);
    soleil.castShadow = !simple;
    const s = profil.interieur;
    soleil.shadow.mapSize.set(s, s);
    Object.assign(soleil.shadow.camera, { left: -2.5, right: 2.5, top: 2.8, bottom: -1, near: 1, far: 30 });
    soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.02;
    this.scene.add(hemi, soleil, soleil.target);
    if (!dedans) {
      this.voute = this.garder(cielVivant(this.scene));
      if(date){
        this.meteo=this.garder(intemperies(this.scene,profil.niveau));
        this.meteo.viser(date);
      }
      this.scene.fog = new THREE.Fog(0xd4e6f2, 45, lieu === 'virage' ? 180 : 260);
    }
    ({ piste: () => this.piste(), virage: () => this.virage(), cote: () => this.cote(), parc: () => this.parc(),
      salle: () => this.salle(), tapis: () => this.chambre() } as Record<Lieu3D, () => void>)[lieu]();
    this.garder(materiel(this.pivot ?? this.monde,lieu,R_VIRAGE));
    if(this.voute && date && this.scene.fog) {
      const ciel=calendrier(date);
      const l=ambiance(ciel,this.voute,this.scene.fog,soleil,hemi);
      this.clarte=l.jour;
      const couvert=this.meteo?.animer(this.vise,performance.now(),0,l.jour)??0;
      this.voute.couvrir(couvert);
      soleil.intensity*=1-.62*couvert;
      soleil.position.set(l.x,Math.max(.38,l.haut),l.z).setLength(14);
      // Éclairage de piste la nuit, pour garder les appuis visibles.
      soleil.intensity=Math.max(1.3,soleil.intensity);
      teinterParc(this.monde)(ciel);
    }
    if (lieu === 'tapis') { this.cam.position.set(-0.1, 1.0, 3.7); this.vise.set(-0.35, 0.45, 0); }
    // la salle de trois quarts face, comme le coach : la barre et ses disques se voient de cote, pas en bout
    else if (lieu === 'salle') { this.cam.position.set(2.6, 1.4, 3.2); this.vise.set(0.0, 0.95, 0); }
    else if (lieu === 'cote') { this.cam.fov = 49; this.cam.updateProjectionMatrix(); }
    else { this.cam.position.set(0.7, 1.1, 3.8); this.vise.set(0.5, 1.05, 0); }
  }

  /* ------------------------------------------------------------ outils */

  private garder<T extends { dispose(): void }>(x: T): T { this.jetables.add(x); return x; }
  private texture(w: number, h: number, peindre: (c: CanvasRenderingContext2D, w: number, h: number) => void, rep?: [number, number]) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    peindre(cv.getContext('2d')!, w, h);
    const t = this.garder(new THREE.CanvasTexture(cv));
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  private mat(o: THREE.MeshStandardMaterialParameters) { return this.garder(new THREE.MeshStandardMaterial({ roughness: 0.85, ...o })); }
  private geo<T extends THREE.BufferGeometry>(g: T): T { return this.garder(g); }
  private bloc(w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = this.monde, ombre = false) {
    const b = new THREE.Mesh(this.geo(new THREE.BoxGeometry(w, h, d)), m);
    b.position.set(x, y, z); b.castShadow = ombre; b.receiveShadow = true; parent.add(b); return b;
  }
  /** Un plan couche au sol, de x0 a x1, de z0 a z1. */
  private sol(x0: number, x1: number, z0: number, z1: number, m: THREE.Material, y = 0, parent: THREE.Object3D = this.monde) {
    if(this.meteo && m instanceof THREE.MeshStandardMaterial && m.map && z1-z0<13)
      this.meteo.surface(m,true);
    const p = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(x1 - x0, z1 - z0)), m);
    p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); p.receiveShadow = true; parent.add(p); return p;
  }
  private tartan(rep: [number, number]) {
    return this.texture(128, 128, (c, w, h) => {
      c.fillStyle = '#C24F37'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { c.fillStyle = fixe(i) < 0.55 ? 'rgba(90,20,10,0.35)' : 'rgba(255,190,160,0.25)'; c.fillRect(fixe(i * 2.1) * w, fixe(i * 3.7 + 1) * h, 1.2, 1.2); }
    }, rep);
  }
  private herbe(rep: [number, number], a = '#5E9C4E', b = '#6BAA5A') {
    return saisonnier(this.texture(128, 128, (c, w, h) => {
      c.fillStyle = a; c.fillRect(0, 0, w, h); c.fillStyle = b; c.fillRect(0, 0, w / 2, h);
      for (let i = 0; i < 700; i++) { c.fillStyle = fixe(i + 9) < 0.5 ? 'rgba(30,70,20,0.25)' : 'rgba(200,240,150,0.18)'; c.fillRect(fixe(i * 1.7) * w, fixe(i * 2.9) * h, 1, 2); }
    }, rep),'herbe');
  }
  private chargerBlocs(x: number) {
    const base = (import.meta as any).env?.BASE_URL || '/';
    chargeurGLTF().loadAsync(base + 'modeles/bloc-depart.glb').then(g => {
      if (!this.jetables.size) return;   // deja detruite
      const o = g.scene; const b = new THREE.Box3().setFromObject(o), t = b.getSize(new THREE.Vector3());
      const k = 0.85 / Math.max(t.x, t.z, 0.01);
      o.scale.setScalar(k); o.position.set(x, -b.min.y * k, 0);
      o.traverse((m: any) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; this.jetables.add(m.geometry); this.jetables.add(m.material); } });
      this.monde.add(o);
    }).catch(() => { /* pas de blocs : la piste reste */ });
  }

  /* ------------------------------------------------------------ les lieux */

  /** Le stade : 8 couloirs, l'athlete au 5e ; l'herbe, la barriere, la tribune et son toit au loin. */
  private piste() {
    const L0 = -120, L1 = 620, zi = -5.5, ze = zi + 8 * COULOIR;
    this.sol(L0, L1, zi, ze, this.mat({ map: this.tartan([(L1 - L0) / 3, 8 * COULOIR / 3]), roughness: 0.92 }));
    const blanc = this.mat({ color: 0xffffff, roughness: 0.6 });
    for (let i = 0; i <= 8; i++) this.sol(L0, L1, zi + i * COULOIR - 0.025, zi + i * COULOIR + 0.025, blanc, 0.004);
    // les reperes : un trait tous les 10 m dans le couloir, son chiffre au sol
    for (let m = 10; m <= 300; m += 10) {
      this.sol(m - 0.03, m + 0.03, -COULOIR / 2, COULOIR / 2, blanc, 0.005);
      const n = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.9, 0.45)), this.garder(new THREE.MeshBasicMaterial({
        map: this.texture(128, 64, (c, w, h) => { c.fillStyle = '#fff'; c.font = '900 52px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(m), w / 2, h / 2 + 3); }),
        transparent: true, depthWrite: false })));
      n.rotation.x = -Math.PI / 2; n.position.set(m - 0.55, 0.006, -COULOIR * 0.75); this.monde.add(n);
    }
    // la zone lancee (Lancee) : un tapis dore et ses plots, places a chaque image
    this.zone = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(1, COULOIR)), this.garder(new THREE.MeshBasicMaterial({ color: 0xffd65a, transparent: true, opacity: 0.38, depthWrite: false })));
    this.zone.rotation.x = -Math.PI / 2; this.zone.visible = false; this.monde.add(this.zone);
    const plot = this.geo(new THREE.ConeGeometry(0.11, 0.32, 14)), orange = this.mat({ color: 0xff8a00, roughness: 0.5 });
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(plot, orange); p.castShadow = true; p.visible = false; this.monde.add(p); this.plots.push(p); }
    this.chargerBlocs(-0.65);
    // les abords : le gazon cote camera, le terrain interieur au loin
    this.sol(L0, L1, ze, ze + 14, this.mat({ color: 0x8a9096, roughness: 0.95 }));
    // le terrain interieur, large : la tribune d'en face recule et laisse voir le toit et le ciel
    this.sol(L0, L1, zi - 34, zi, this.mat({ map: this.herbe([(L1 - L0) / 6, 5]) }));
    this.tribune(L0, L1, zi - 34);
  }

  private tribune(L0: number, L1: number, z0: number) {
    const long = L1 - L0;
    // la barriere et ses panneaux
    const pub = this.texture(512, 64, (c, w, h) => {
      c.fillStyle = '#14304D'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = '900 34px system-ui'; c.textAlign = 'center'; c.fillText('SPRINTER', w / 2, h * 0.68);
      c.fillStyle = '#FFD23F'; c.fillRect(0, h - 5, w, 5);
    }, [long / 8, 1]);
    this.bloc(long, 1.0, 0.15, this.mat({ map: pub, roughness: 0.6 }), (L0 + L1) / 2, 0.5, z0);
    this.garder(batimentDuParc(this.monde,'tribune',8,z0-9,Math.PI));
    this.garder(batimentDuParc(this.monde,'halle',-108,z0-36,Math.PI));
    const acier = this.mat({ color: 0x7e8794, metalness: 0.5, roughness: 0.4 }), prof=10;
    // les pylones d'eclairage
    const pyl = this.geo(new THREE.CylinderGeometry(0.25, 0.4, 34, 8)), feux = this.mat({ color: 0xfff7da, emissive: 0xfff2c0, emissiveIntensity: 1.2 });
    for (let x = L0 + 60; x < L1; x += 150) {
      const p = new THREE.Mesh(pyl, acier); p.position.set(x, 17, z0 - prof - 8); this.monde.add(p);
      this.bloc(5, 2.2, 0.5, acier, x, 34, z0 - prof - 8); this.bloc(4.4, 1.6, 0.1, feux, x, 34, z0 - prof - 7.7);
    }
  }

  /** Le virage : un arc de piste autour de son centre, dans un anneau de gradins. */
  private virage() {
    const piv = this.pivot = new THREE.Group();
    piv.position.set(0, 0, -R_VIRAGE); this.scene.add(piv);
    const ri = R_VIRAGE - 4.5 * COULOIR, re = ri + 8 * COULOIR;
    const anneau = (a: number, b: number, m: THREE.Material, y: number) => {
      const r = new THREE.Mesh(this.geo(new THREE.RingGeometry(a, b, 220, 1)), m);
      r.rotation.x = -Math.PI / 2; r.position.y = y; r.receiveShadow = true; piv.add(r); return r;
    };
    anneau(ri, re, this.mat({ map: this.tartan([24, 24]), roughness: 0.92 }), 0);
    const blanc = this.mat({ color: 0xffffff, roughness: 0.6 });
    for (let i = 0; i <= 8; i++) anneau(ri + i * COULOIR - 0.025, ri + i * COULOIR + 0.025, blanc, 0.004);
    const pelouse = new THREE.Mesh(this.geo(new THREE.CircleGeometry(ri, 160)), this.mat({ map: this.herbe([14, 14]) }));
    pelouse.rotation.x = -Math.PI / 2; pelouse.receiveShadow = true; piv.add(pelouse);
    anneau(re, re + 14, this.mat({ color: 0x8a9096, roughness: 0.95 }), 0);
    // les gradins tout autour, le public peint a l'interieur du cone
    const foule = this.texture(720, 192, (c, w, h) => { c.scale(2, 2); this.P.tribune(c, w / 2, h / 2); }, [Math.round(2 * Math.PI * (re + 20) / 24), 2.5]);
    const gr = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(re + 30, re + 14, 12, 96, 1, true)), this.mat({ map: foule, side: THREE.BackSide, roughness: 1 }));
    gr.position.y = 7; piv.add(gr);
    const toit = new THREE.Mesh(this.geo(new THREE.RingGeometry(re + 18, re + 34, 96, 1)), this.mat({ color: 0xc9d1da, side: THREE.DoubleSide, roughness: 0.5 }));
    toit.rotation.x = -Math.PI / 2; toit.position.y = 15; piv.add(toit);
  }

  /** Forêt de Bord, secteur de Val-de-Reuil. La pente porte le chemin,
   * les troncs et les panneaux sont redressés dans le repère du monde. */
  private cote() {
    this.scene.fog = new THREE.Fog(0xe4eccf, 18, 168);

    const terre = this.texture(512, 512, (c,w,h) => {
      const g = c.createLinearGradient(0,0,0,h);
      for (const [t,teinte] of [[0,'#607b35'],[.16,'#8e9b51'],[.19,'#b7ac91'],[.28,'#b0a994'],[.5,'#c3bca7'],
        [.74,'#b2ac98'],[.81,'#bdb196'],[.84,'#889443'],[1,'#658237']] as const) g.addColorStop(t,teinte);
      c.fillStyle=g; c.fillRect(0,0,w,h);
      for (let i=1;i<8200;i++) {
        const y=fixe(i*3.1)*h, feuille=Math.abs(y/h-.5)>.31;
        c.fillStyle=fixe(i*6)>.57 ? (feuille?'#e1ac5480':'#fff4bf54') : '#34281938';
        c.beginPath(); c.ellipse(fixe(i*2.7)*w,y,feuille?4:1.9,feuille?1.6:.8,fixe(i)*3,0,Math.PI*2); c.fill();
      }
      // Taches de lumière sous le couvert, raccordées aux bords de la tuile.
      for(let i=1;i<=95;i++){
        const x=fixe(i*5.2)*w, y=fixe(i*4.3)*h;
        c.fillStyle='#20311d1a';
        for(const decal of [-w,0,w]){
          c.beginPath();c.ellipse(x+decal,y,16+fixe(i)*48,6+fixe(i+5)*14,.55,0,Math.PI*2);c.fill();
        }
      }
    },[30,1]);
    this.sol(-26,274,-66,66,this.mat({map:this.herbe([24,18],'#486332','#516f34')}));
    this.sol(-26,274,-2.6,2.6,this.mat({map:terre,roughness:1}),.006);
    const lot=(geo:THREE.BufferGeometry,n:number)=>{
      const o=this.garder(new THREE.InstancedMesh(this.geo(geo),this.mat({color:0xffffff,flatShading:true}),n));
      this.monde.add(o);
      return o;
    };
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),-PENTE_BORD);
    const v=new THREE.Vector3(), s=new THREE.Vector3(), mat=new THREE.Matrix4(), teinte=new THREE.Color();
    const arbres=720, troncs=lot(new THREE.CylinderGeometry(.11,.23,7.6,8).translate(0,3.55,0),arbres);
    const branches=lot(new THREE.CylinderGeometry(.03,.105,2.7,5).translate(0,1.35,0).rotateZ(.83),arbres*2);
    const feuilles=lot(new THREE.IcosahedronGeometry(1,0),arbres*3);
    const coniferes=lot(new THREE.ConeGeometry(1.45,5.4,8).translate(0,4.9,0),Math.ceil(arbres/6));
    const azimut=new THREE.Quaternion();
    for(let i=0;i<arbres;i++){
      const x=-12+fixe(i+42)*256,z=(i%2 ? 1 : -1)*(11+22*fixe(i*1.6+3)**1.8),k=1.1+1.24*fixe(i+879);
      v.set(x,0,z);s.setScalar(k);
      troncs.setMatrixAt(i,mat.compose(v,q,s));
      troncs.setColorAt(i,teinte.setHSL(.075,.20,.085+.14*fixe(i+8)));
      if(i%6===0){
        coniferes.setMatrixAt(i/6,mat);coniferes.setColorAt(i/6,teinte.setHex(0x285235));
      }
      for(let j=0;j<3;j++){
        const a=i*2.6+j*2.1,h=(3.6+fixe(i*3+j)*2.1)*k;
        azimut.setFromAxisAngle(this._axeY,a).premultiply(q);
        if(j<2){
          v.set(0,h-2*k,0).applyQuaternion(q);v.x+=x;v.z+=z;
          branches.setMatrixAt(i*2+j,mat.compose(v,azimut,s.setScalar(k)));
          branches.setColorAt(i*2+j,teinte.setHex(0x514433));
        }
        v.set(-1.35*k,h,0).applyQuaternion(azimut);v.x+=x;v.z+=z;
        feuilles.setMatrixAt(i*3+j,mat.compose(v,azimut,s.set(1.95*k,1.55*k,2.12*k)));
        feuilles.setColorAt(i*3+j,teinte.setHSL(.21+.11*fixe(i+j),.53,.075+.115*fixe(i*7+j)));
      }
    }
    // Lisière peinte sur les deux côtés du chemin. Garder la caméra de
    // profil dans le couloir dégagé, même en haut de la montée.
    const bord = this.lisiere(108, 0, 7.5, 10.1);
    for (let i=0; i<108; i++) {
      const x = -10 + Math.floor(i/2)*3.45 + fixe(i)*1.8;
      const z = (i%2 ? 1 : -1)*(5.7 + 1.8*fixe(i+72));
      azimut.setFromAxisAngle(this._axeY, i*1.7).premultiply(q);
      bord.setMatrixAt(i, mat.compose(v.set(x,-.1,z), azimut, s.setScalar(.84+.4*fixe(i+16))));
    }
    // Fermer le sous-bois derrière le chemin, avec deux rangées décalées
    // de buissons et de houppiers dans le même lot que les taillis.
    const taillis=lot(new THREE.IcosahedronGeometry(1,0),980+160);
    for(let i=0;i<980;i++){
      const x=-9+fixe(i+123)*235,z=(i%2 ? 1 : -1)*(4.6+15*fixe(4+i*3.6)**2);
      const k=.09+fixe(i+78)*.44;
      taillis.setMatrixAt(i,mat.compose(v.set(x,.16*k,z),q,s.set(1.3*k,.86*k,k)));
      taillis.setColorAt(i,teinte.setHSL(.19+.115*fixe(i+72),.52,.08+.18*fixe(i*3.8)));
    }
    for (let i=0; i<160; i++) {
      const x = -26 + (i % 40) * 3 + fixe(i + 11) * 1.7;
      const z = -18 - 11 * (i % 80 >= 40 ? 1 : 0) - fixe(i) * 5;
      const haut = i >= 80;
      v.set(x, haut ? 6 + fixe(i)*4 : .6, z);
      s.set(2.6 + fixe(i+74)*2, haut ? 6 : 1.9 + fixe(i+4)*2, 3.2);
      taillis.setMatrixAt(980+i, mat.compose(v,q,s));
      taillis.setColorAt(980+i,teinte.setHSL(.23 + .1*fixe(i+5),.43,.09 + .12*fixe(i+41)));
    }
    // Deux lignes de craie sur le chemin, à la même abscisse que le compteur.
    const craie = this.mat({color:0xfff8d7, roughness:1});
    for (const x of [0,60]) {
      this.sol(x-.055,x+.055,-1.62,1.62,craie,.012);
      if (x===60) this.sol(x+.15,x+.19,-1.62,1.62,craie,.012);
    }
    const bois=this.mat({color:0x674225});
    const borne=this.mat({color:0xffcb38});
    // Les deux demi-barrières ouvertes et le large accotement de la vue du départ.
    for(const cote of [-1,1]){
      const g=new THREE.Group();
      if (cote > 0) this.barriereAvant = g;
      g.position.set(6,0,cote*1.98);g.quaternion.copy(q);this.monde.add(g);
      for(const z of [-.38,.38]) this.bloc(.135,.98,.15,bois,0,.49,z,g);
      this.bloc(.13,.135,1.67,bois,0,.73,cote*.23,g);
      this.bloc(.14,.08,.14,borne,0,.79,-cote*.4,g);
    }
    for(let m=0;m<=60;m+=10){
      const pied=new THREE.Group();
      pied.position.set(m || 6.8,0,-2.08);
      this.bornesCote.push(pied);
      this.monde.add(pied);
      const entree=m===0;
      const h=entree?1.40:.77, w=entree?1.45:.52;
      this.bloc(.105,h,.12,bois,0,h/2,0,pied);
      this.bloc(.11,.065,.13,borne,0,h*.48,0,pied);
      this.bloc(w,entree?.55:.26,.085,bois,0,h,.04,pied);
      const plaque=this.texture(512,192,(c,W,H)=>{
        c.fillStyle=entree?'#214731':'#493322';c.fillRect(0,0,W,H);
        c.strokeStyle='#ffdea0';c.lineWidth=5;c.strokeRect(6,6,W-12,H-12);
        c.textAlign='center';c.fillStyle='#fff9dc';
        if(entree){
          c.font='900 57px sans-serif';c.fillText('Forêt de Bord',256,86);
          c.fillStyle='#ffdb75';c.font='700 39px sans-serif';c.fillText('LES DAMPS',256,149);
        } else { c.font='900 130px sans-serif';c.fillText(m+' m',256,142); }
      });
      const panneau=new THREE.Mesh(this.geo(new THREE.PlaneGeometry(w,entree?.55:.26)),
        this.garder(new THREE.MeshBasicMaterial({map:plaque})));
      panneau.position.set(0,h,.086);pied.add(panneau);
    }
  }

  private lisiere(n: number, type: number, w: number, h: number) {
    const feuilles = feuillage();
    this.garder(feuilles.map);
    const arbres = this.garder(new THREE.InstancedMesh(this.geo(ramure(type, w, h)), this.mat(feuilles), n));
    this.monde.add(arbres);
    return arbres;
  }

  /** Le parc : la pelouse, l'allee de gravier, les arbres, les lampadaires et les bancs. */
  private parc() {
    this.sol(-80, 520, -90, 30, this.mat({ map: this.herbe([80, 16], '#7DB862', '#86C06A') }));
    this.sol(-80, 520, -1.1, 1.1, this.mat({ map: this.texture(64, 64, (c, w, h) => {
      c.fillStyle = '#D8C49C'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) { c.fillStyle = fixe(i) < 0.5 ? 'rgba(120,95,60,0.35)' : 'rgba(255,255,240,0.4)'; c.fillRect(fixe(i * 1.3) * w, fixe(i * 2.7) * h, 1, 1); }
    }, [300, 1]), roughness: 1 }), 0.006);
    const pos: [number, number, number][] = [];
    for (let i = 0; i < 900; i++) {
      const z = -4.5 - Math.pow(fixe(i * 2.3), 1.6) * 60, x = -80 + fixe(i * 1.1 + 3) * 600;
      pos.push([x, z, 0.8 + fixe(i + 5) * 0.6]);
    }
    const tronc = new THREE.InstancedMesh(this.geo(new THREE.CylinderGeometry(0.16, 0.24, 2.6, 6).translate(0, 1.3, 0)), this.mat({ color: 0x5a3e2a }), pos.length);
    const cime = this.lisiere(pos.length, 0, 5.2, 6);
    pos.forEach(([x, z, k], i) => {
      this._m.compose(this._v.set(x, 0, z), this._q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), fixe(i) * 6), new THREE.Vector3(k, k, k));
      tronc.setMatrixAt(i, this._m); cime.setMatrixAt(i, this._m);
    });
    this.monde.add(this.garder(tronc));
    // un lampadaire puis un banc tous les 8 m, juste derriere l'allee
    const fonte = this.mat({ color: 0x2f3b36, metalness: 0.3, roughness: 0.5 }), lat = this.mat({ color: 0x8a5a36 });
    const mat = this.geo(new THREE.CylinderGeometry(0.05, 0.07, 3.2, 8)), lan = this.mat({ color: 0xfff3c4, emissive: 0xffe9a8, emissiveIntensity: 0.6 });
    for (let x = -40, i = 0; x < 520; x += 8, i++) {
      if (i % 2 === 0) {
        const p = new THREE.Mesh(mat, fonte); p.position.set(x, 1.6, -1.6); p.castShadow = true; this.monde.add(p);
        this.bloc(0.3, 0.35, 0.3, lan, x, 3.3, -1.6);
      } else {
        this.bloc(1.5, 0.06, 0.45, lat, x, 0.45, -1.6, this.monde, true);
        this.bloc(1.5, 0.35, 0.05, lat, x, 0.72, -1.85, this.monde, true);
        this.bloc(0.06, 0.45, 0.45, fonte, x - 0.68, 0.22, -1.6); this.bloc(0.06, 0.45, 0.45, fonte, x + 0.68, 0.22, -1.6);
      }
    }
  }

  private parquet(w: number, d: number) {
    return this.mat({ map: this.texture(256, 256, (c, W, H) => {
      c.fillStyle = '#B98654'; c.fillRect(0, 0, W, H);
      for (let r = 0; r < 8; r++) {
        const y = r * H / 8, dec = fixe(r) * W;
        c.fillStyle = `hsl(28,${40 + fixe(r + 3) * 12}%,${44 + fixe(r + 5) * 8}%)`; c.fillRect(0, y, W, H / 8);
        c.fillStyle = 'rgba(60,35,15,0.4)'; c.fillRect(0, y, W, 1.5); c.fillRect((dec) % W, y, 1.5, H / 8); c.fillRect((dec + W / 2) % W, y, 1.5, H / 8);
      }
    }, [w / 2, d / 2]), roughness: 0.45 });
  }

  /** La salle de musculation : le parquet, le mur et son miroir, les fenetres hautes, le rack, les disques. */
  private salle() {
    const m = this.scene;
    this.sol(-7, 7, -4, 7, this.parquet(14, 11), 0, m);
    const mur = this.mat({ color: 0xe3d9ca, roughness: 0.95 });
    this.bloc(14, 6, 0.2, mur, 0, 3, -4.1, m); this.bloc(0.2, 6, 11, mur, -7, 3, 1.5, m);
    this.bloc(14, 0.15, 0.06, this.mat({ color: 0x7a5c3e }), 0, 0.075, -3.98, m);
    // le miroir : un reflet peint, des stries
    const miroir = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(9, 2.3)), this.mat({ roughness: 0.15, metalness: 0.1,
      map: this.texture(512, 128, (c, w, h) => {
        const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#D7E2EA'); g.addColorStop(0.5, '#B3C4D2'); g.addColorStop(1, '#9AAEC0');
        c.fillStyle = g; c.fillRect(0, 0, w, h);
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.moveTo(w * 0.18, 0); c.lineTo(w * 0.26, 0); c.lineTo(w * 0.14, h); c.lineTo(w * 0.06, h); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.moveTo(w * 0.3, 0); c.lineTo(w * 0.32, 0); c.lineTo(w * 0.2, h); c.lineTo(w * 0.18, h); c.fill();
      }) }));
    miroir.position.set(0.5, 1.55, -3.99); m.add(miroir);
    this.bloc(9.1, 0.06, 0.05, this.mat({ color: 0x2e3238 }), 0.5, 2.73, -3.97, m); this.bloc(9.1, 0.06, 0.05, this.mat({ color: 0x2e3238 }), 0.5, 0.37, -3.97, m);
    const vitre = this.mat({ color: 0xcfe7fb, emissive: 0xbfe0ff, emissiveIntensity: 0.9 });
    for (let i = 0; i < 5; i++) this.bloc(1.6, 0.8, 0.05, vitre, -5 + i * 2.6, 4.3, -3.98, m);
    // la plateforme, le rack, l'arbre a disques, les halteres
    // la plateforme d'haltero : caoutchouc noir, bois au centre sous les pieds
    this.bloc(2.6, 0.04, 2.6, this.mat({ color: 0x24272c, roughness: 0.95 }), 0, 0.02, 0, m);
    this.bloc(1.0, 0.045, 2.6, this.parquet(1, 2.6), 0, 0.023, 0, m);
    const acier = this.mat({ color: 0x1e2126, metalness: 0.25, roughness: 0.45 });
    // un demi-rack contre le dos de l'athlete : rien entre elle et la camera
    for (const z of [-0.85, 0.85]) this.bloc(0.08, 2.4, 0.08, acier, -0.6, 1.2, z, m, true);
    this.bloc(0.08, 0.08, 1.78, acier, -0.6, 2.4, 0, m);
    const rouge = this.mat({ color: 0xc0392b });
    for (const z of [-0.85, 0.85]) { this.bloc(0.7, 0.05, 0.06, rouge, -0.25, 0.75, z, m); this.bloc(0.12, 0.06, 0.06, rouge, -0.52, 1.45, z, m); }
    const disques = [[0xc0392b, 0.225], [0x2980b9, 0.2], [0x27ae60, 0.17], [0xf1c40f, 0.14]] as const;
    disques.forEach(([coul, r], i) => {
      const d = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(r, r, 0.05, 28)), this.mat({ color: coul, roughness: 0.5 }));
      d.rotation.x = Math.PI / 2; d.position.set(3.3, 0.5, -1.4 + i * 0.07); d.castShadow = true; m.add(d);
    });
    this.bloc(0.06, 0.9, 0.06, acier, 3.3, 0.45, -1.3, m);
    // le rateau d'halteres contre le mur de droite, un banc
    const fonte = this.mat({ color: 0x1c2026, roughness: 0.6 });
    this.bloc(0.5, 0.06, 1.6, acier, 4.2, 0.55, -2.2, m); this.bloc(0.06, 0.55, 1.6, acier, 4.0, 0.27, -2.2, m);
    for (let i = 0; i < 5; i++) { const z = -2.85 + i * 0.32; this.bloc(0.24, 0.13, 0.13, fonte, 4.2, 0.65, z, m); }
    this.bloc(1.2, 0.08, 0.32, this.mat({ color: 0x1f2933, roughness: 0.7 }), 2.4, 0.45, -2.6, m, true);
    this.bloc(0.06, 0.42, 0.06, acier, 1.95, 0.21, -2.6, m); this.bloc(0.06, 0.42, 0.06, acier, 2.85, 0.21, -2.6, m);
    // la barre, tenue sur la nuque (placee a chaque image)
    const b = this.barre = new THREE.Group();
    const tige = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.014, 0.014, 2.1, 10)), this.mat({ color: 0xb8bec6, metalness: 0.8, roughness: 0.3 }));
    tige.rotation.x = Math.PI / 2; tige.castShadow = true; b.add(tige);
    // de chaque cote : un disque rouge de 25, un bleu de 20, le collier
    const d25 = this.geo(new THREE.CylinderGeometry(0.225, 0.225, 0.055, 32)), d20 = this.geo(new THREE.CylinderGeometry(0.225, 0.225, 0.045, 32));
    const col = this.geo(new THREE.CylinderGeometry(0.035, 0.035, 0.04, 12)), bleu = this.mat({ color: 0x2471a3, roughness: 0.5 });
    const chrome = this.mat({ color: 0xd5d9de, metalness: 0.9, roughness: 0.25 });
    for (const sg of [-1, 1]) {
      ([[d25, rouge, 0.82], [d20, bleu, 0.875], [col, chrome, 0.92]] as const).forEach(([g, mt, z]) => {
        const d = new THREE.Mesh(g, mt); d.rotation.x = Math.PI / 2; d.position.z = sg * z; d.castShadow = true; b.add(d);
      });
    }
    b.visible = false; m.add(b);
  }

  /** La chambre : le parquet, le mur, la fenetre et ses rideaux, l'affiche, le lit, la plante, le tapis. */
  private chambre() {
    const m = this.scene;
    this.sol(-5, 5, -2.6, 6, this.parquet(10, 8.6), 0, m);
    const mur = this.mat({ color: 0xe6deee, roughness: 0.95 });
    this.bloc(10, 4, 0.2, mur, 0, 2, -2.7, m); this.bloc(0.2, 4, 8, mur, -4.4, 2, 1.3, m);
    this.bloc(10, 0.12, 0.05, this.mat({ color: 0xf2eee8 }), 0, 0.06, -2.58, m);
    const fen = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(1.8, 1.3)), this.garder(new THREE.MeshBasicMaterial({ map: this.texture(256, 192, (c, w, h) => this.P.ciel(c, w, h, 'parc')) })));
    fen.position.set(-1.4, 1.75, -2.58); m.add(fen);
    const cadre = this.mat({ color: 0xf5f1ea });
    this.bloc(1.9, 0.07, 0.06, cadre, -1.4, 2.42, -2.56, m); this.bloc(1.9, 0.07, 0.06, cadre, -1.4, 1.08, -2.56, m);
    this.bloc(0.06, 1.4, 0.06, cadre, -1.4, 1.75, -2.55, m); this.bloc(1.8, 0.05, 0.05, cadre, -1.4, 1.75, -2.55, m);
    const rideau = this.mat({ color: 0xc8576b, roughness: 1 });
    this.bloc(0.45, 1.9, 0.08, rideau, -2.55, 1.6, -2.5, m, true); this.bloc(0.45, 1.9, 0.08, rideau, -0.25, 1.6, -2.5, m, true);
    this.bloc(2.9, 0.04, 0.04, this.mat({ color: 0x5c5470 }), -1.4, 2.58, -2.48, m);
    const aff = new THREE.Mesh(this.geo(new THREE.PlaneGeometry(0.8, 1.05)), this.mat({ map: this.texture(256, 336, this.P.affiche), roughness: 0.7 }));
    aff.position.set(1.6, 1.7, -2.58); m.add(aff);
    // le lit, la plante
    this.bloc(2.1, 0.45, 1.5, this.mat({ color: 0xf0ece6 }), -3.2, 0.22, -1.6, m, true);
    this.bloc(2.1, 0.12, 1.5, this.mat({ color: 0x4a6fa5 }), -3.2, 0.5, -1.6, m, true);
    const pot = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.2, 0.15, 0.35, 16)), this.mat({ color: 0xc8794b }));
    pot.position.set(2.9, 0.175, -2.1); pot.castShadow = true; m.add(pot);
    const feuille = this.geo(new THREE.SphereGeometry(0.1, 8, 6).scale(1, 3.2, 0.5)), vert = this.mat({ color: 0x3e8e4e });
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(feuille, vert); f.position.set(2.9, 0.62, -2.1); f.rotation.set((fixe(i) - 0.5) * 0.9, i, (fixe(i + 2) - 0.5) * 0.9); m.add(f); }
    // le tapis de sol sous l'athlete
    this.bloc(2.35, 0.015, 0.93, this.mat({ color: 0x236999, roughness: 0.9 }), -0.44, 0.008, 0, m);
    const bord = this.mat({color:0x88c8cd});
    for (const z of [-.42,.42]) this.bloc(2.29,.001,.012,bord,-.44,.016,z,m);
  }

  /* ------------------------------------------------------------ chaque image */

  rendre(e: Etat3D, t: number, W: number, H: number): Projection {
    const w = Math.max(1, Math.round(W)), h = Math.max(1, Math.round(H));
    const ratio = this.qualite.image(this.dernierRendu ? t - this.dernierRendu : 0);
    this.dernierRendu = t;
    if (ratio !== this.R.getPixelRatio()) this.R.setPixelRatio(ratio);
    const sz = this.R.getSize(this._v2);
    const tailleChangee = sz.x !== w || sz.y !== h;
    if (tailleChangee || this.profilCote !== e.profilCote) {
      if (tailleChangee) this.R.setSize(w, h, false);
      this.cam.aspect = w / h;
      this.profilCote = e.profilCote;
      // Le cadrage doit tenir compte de la largeur effective du téléphone, y compris avant GO.
      const sol = this.lieu === 'tapis', salle = this.lieu === 'salle', cote = this.lieu === 'cote';
      const minLargeur = (sol ? 2.66 : salle ? 2.48 : 2.55) * Math.max(1,(this.look.h || 1.8)/1.8);
      const recul = Math.max(sol ? 2.25 : 3.86, minLargeur/(2*Math.tan(this.cam.fov*Math.PI/360)*this.cam.aspect));
      if(sol){this.vise.set(-.42,.48,0); this.cam.position.set(-.42+recul*.34,.48+recul*.21,recul*.92);}
      else if (cote) {
        // La caméra latérale reste devant les premiers arbres. La pente et
        // le demi-tour sont ceux du monde, sans rotation ajoutée au coureur.
        if (this.barriereAvant) this.barriereAvant.visible = !this.profilCote;
        for (const borne of this.bornesCote) {
          borne.rotation.set(0, this.profilCote ? 0 : -Math.PI / 2, -PENTE_BORD, 'ZYX');
        }
        const brume = this.scene.fog as THREE.Fog;
        brume.near = this.profilCote ? 8 : 18;
        brume.far = this.profilCote ? 53 : 168;
        if (this.profilCote) {
          const distance = 4;
          this.cam.fov = Math.max(49, 360 / Math.PI * Math.atan(minLargeur / (2 * distance * this.cam.aspect)));
          this.cam.position.set(.13, 1.34, distance);
          this.vise.set(.13, 1.18, 0);
        } else {
          this.cam.fov = 49;
          const distance = Math.max(4.05, minLargeur / (2 * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect));
          this.cam.position.set(-distance, 1.45, .42);
          this.vise.set(0, 1.23, -.14);
        }
      }
      else if(salle)this.cam.position.set(recul*.62,1.42,recul*.79);
      else {
        this.vise.x = .33;
        this.cam.position.set(.82,1.28,recul);
      }
      this.cam.updateProjectionMatrix(); }
    // le monde defile sous l'athlete
    const d = e.defile;
    if (this.pivot) this.pivot.rotation.y = -d / R_VIRAGE;
    else if (this.lieu === 'cote') {
      const p = e.pente;
      this.monde.rotation.z = p; this.monde.position.set(-d * Math.cos(p), -d * Math.sin(p), 0);
    } else if (this.lieu !== 'salle' && this.lieu !== 'tapis') this.monde.position.x = -d;
    if (this.zone) {
      const z = e.zone; this.zone.visible = !!z; this.plots.forEach(p => { p.visible = !!z; });
      if (z) {
        this.zone.scale.x = z[1] - z[0]; this.zone.position.set((z[0] + z[1]) / 2, 0.007, 0);
        [[z[0], -0.7], [z[0], 0.7], [z[1], -0.7], [z[1], 0.7]].forEach(([x, zz], i) => this.plots[i].position.set(x, 0.16, zz));
      }
    }
    // le corps : charge des que possible, pose sur le squelette du moteur
    const c = e.corps;
    if (!this.m3) {
      this.m3 = corps3D(this.look);
      if (this.m3) {
        c.squelette3D = true;
        this.m3.m.racine.traverse((o: any) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
        this.m3.m.racine.traverse((o: any) => { if (o.isBone && /foot|ball|toe|hand/i.test(o.name)) this.os.push(o); });
        this.scene.add(this.m3.m.racine);
      }
    }
    if (this.m3) {
      if (!this.chaussures) {
        this.chaussures = chausserEnSeance(this.m3.m.racine.children[0], this.look);
        if (this.chaussures) {
          for (const {peau} of this.chaussures) {
            if (peau.name.startsWith('pointe_') && !Array.isArray(peau.material)) this.garder(peau.material);
          }
        }
      }
      const A = SprinterApp as any;
      A.personCapsules(c, 0, e.incline, false, false, 0);
      if (c.squelette) {
        const sq = c.squelette;
        // Les omoplates se rapprochent sous la barre et avancent quand les bras
        // repoussent le tapis. La prise des mains est résolue après les épaules.
        sq.epaules = e.barre !== null ? {elevation:.075, avance:-.075}
          : c.posture?.appui ? {elevation:.022, avance:.095-.115*(c.posture.profondeur || 0)} : undefined;
        sq.mains = e.barre !== null ? 'prise' : c.posture?.appui ? 'plat' : 'souple';
        if (this.lieu === 'cote') {
          // L'avant-pied épouse la montée et la descente, sans retourner
          // le pied pendant le demi-tour de récupération.
          for (const j of sq.jambes) j.ft += e.pente * Math.cos(PROFIL-e.cap) * .85;
        }
        if (e.barre !== null) {
          // L’écartement latéral dépend de la projection verticale des deux segments.
          for(const j of sq.jambes)j.ouv = j.side * Math.asin(Math.min(.44,.33/(Math.cos(j.th)+Math.cos(j.sk))));
        }
        poser(this.m3.m, sq, !c.posture?.appui && e.barre === null && !c.celebrate);
      }
      const k = ((this.look && this.look.h) || this.m3.hauteur) / this.m3.hauteur;
      const z = this.pivot ? e.couloir * COULOIR * 0.5 : 0;
      const racine = this.m3.m.racine;
      racine.matrix.compose(this._v.set(0, e.vol, z), this._q.setFromAxisAngle(this._axeY, PROFIL - e.cap), this._s.set(k, k, k));
      if (e.incline) racine.matrix.multiply(this._m.makeRotationX(e.incline));
      racine.matrixWorldNeedsUpdate = true;
      // a terre (squat, planche) : le point le plus bas du corps pose sur le sol, comme la 2D
      if(c.posture?.appui){
        this.appuisTapis(c.posture.appui === 'coudes', c.posture.profondeur || 0, k);
      } else if (e.barre !== null) {
        racine.updateMatrixWorld(true);
        let bas = Infinity;
        // (24/11, l'auteur : les pieds entoures) l'os du pied est la CHEVILLE : pose a 5 cm, la chaussure entrait de 7 cm
        // dans l'estrade et le pied disparaissait. Debout sous la barre, on pose la vraie semelle (les sommets des chaussures).
        const semelle = this.basDesChaussures();
        if (isFinite(semelle)) bas = semelle;
        else for (const o of this.os) bas = Math.min(bas, o.getWorldPosition(this._v).y);
        const sol = isFinite(semelle) ? .047 : .06;
        const pied = this.m3.m.os.get('foot_r');
        if (pied) racine.matrix.elements[12] -= pied.getWorldPosition(this._v).x;
        if (isFinite(bas)) { racine.matrix.elements[13] += sol - bas; racine.matrixWorldNeedsUpdate = true; }
      } else {
        // La semelle doit rester au-dessus du terrain, y compris au contact
        // d'un bond. En phase aérienne on conserve la garde de la foulée.
        racine.updateMatrixWorld(true);
        const pente = Math.tan(e.pente);
        let bas = this.basDesChaussures(pente);
        if (!isFinite(bas)) {
          for (const o of this.os) {
            if (!/foot|ball|toe/i.test(o.name)) continue;
            const v = o.getWorldPosition(this._v);
            bas = Math.min(bas, v.y - pente*v.x - (/foot/i.test(o.name) ? .094 : .047)*k);
          }
        }
        const correction = e.vol + (this.lieu === 'cote' || this.lieu === 'parc' ? .009 : .004) - bas;
        if (correction > 0 || (c.debout===1 && c.v===0 && !c.marche && !e.vol && isFinite(bas))) {
          racine.matrix.elements[13] += correction;
          racine.matrixWorldNeedsUpdate = true;
        }
      }
      if (this.barre) {
        // la barre posee SUR LES EPAULES (16/11, l'auteur : « sur les épaules, pas derrière ») : au milieu des deux
        // epaules du squelette, a leur hauteur plus l'epaisseur du trapeze, a peine en arriere ; elle suit le corps
        this.barre.visible = e.barre !== null;
        const eg = this.m3.m.os.get('upperarm_l'), ed = this.m3.m.os.get('upperarm_r');
        if (eg && ed && this.barre.visible) {
          racine.updateMatrixWorld(true);
          eg.getWorldPosition(this._v); ed.getWorldPosition(this._v3);
          this._v.add(this._v3).multiplyScalar(0.5);
          const yaw = PROFIL - e.cap, k = this.m3 ? ((this.look && this.look.h) || this.m3.hauteur) / this.m3.hauteur : 1;
          this.barre.position.set(this._v.x - Math.cos(yaw) * 0.03 * k, this._v.y + 0.07 * k, this._v.z + Math.sin(yaw) * 0.03 * k);
          this.barre.rotation.y = yaw;
          this.tenirLaBarre();
        }
      }
      repartirTorsions(this.m3.m);
      racine.updateMatrixWorld(true);
      animerMeches(this.m3.m, Math.min(.05,Math.max(0,t-this.derniereImage)), this._axeY);
      this.derniereImage = t;
    }
    this.cam.lookAt(this.vise);
    this.meteo?.animer(this.vise,performance.now(),0,this.clarte);
    this.voute?.animer(performance.now());
    this.R.render(this.scene, this.cam);
    // ou tombe l'athlete a l'ecran
    const p0 = this._v.set(0, 0, 0).project(this.cam), ax = (p0.x + 1) / 2 * W, sol = (1 - p0.y) / 2 * H;
    const p1 = (this.lieu === 'cote' && !this.profilCote ? this._v.set(0,0,1) : this._v.set(1,0,0)).project(this.cam), ppm = Math.abs((p1.x + 1) / 2 * W - ax);
    return { ax, sol, ppm, corps: !!this.m3 };
  }

  // Les deux axes de la main sont mesurés sur le modèle. On conserve le côté
  // du pouce même quand l’avant-bras est vertical ou le poignet très fléchi.
  private orienterMain(c:string, main:THREE.Object3D, doigts:THREE.Vector3, largeur:THREE.Vector3) {
    const os=this.m3!.m.os;
    const i=os.get('index_01_'+c), p=os.get('pinky_01_'+c), d=os.get('middle_01_'+c);
    if(!i||!p||!d)return;
    const transversal=i.position.clone().sub(p.position);
    if(transversal.lengthSq()<1e-10 || d.position.lengthSq()<1e-10)return;
    const local=base(d.position,transversal);
    const cible=base(doigts,largeur.clone().multiplyScalar(c==='r'?-1:1));
    const q=new THREE.Quaternion().setFromRotationMatrix(cible.multiply(local.invert())).normalize();
    main.quaternion.copy(main.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
    main.updateMatrixWorld(true);
  }

  // La pointe des chaussures sert de pivot. La longueur des bras du modèle
  // détermine la hauteur des épaules. Les poignets visent deux appuis fixes.
  private ancrageMains?: number;
  private appuisTapis(planche:boolean, profondeur:number, k:number) {
    const {os,racine}=this.m3!.m;
    const point=(nom:string)=>os.get(nom)!.getWorldPosition(new THREE.Vector3());
    if(!['foot_r','upperarm_r','lowerarm_r','hand_r'].every(n=>os.has(n)))return;
    racine.updateMatrixWorld(true);
    const pied=point('foot_r'), epaule=point('upperarm_r'),coude=point('lowerarm_r');
    const a=epaule.distanceTo(coude),b=coude.distanceTo(point('hand_r'));
    const sol=.016, yMain=sol+.032*k;
    const semelle=this.basDesChaussures();
    const yPied=sol+(isFinite(semelle) ? pied.y-semelle : .19*k);
    const hauteur=planche ? sol+.047*k+a : yMain+(a+b)*(.976-.65*profondeur);
    const dx=epaule.x-pied.x,dy=epaule.y-pied.y, longueur=Math.hypot(dx,dy);
    const angle=Math.asin(THREE.MathUtils.clamp((hauteur-yPied)/longueur,-.9,.9))-Math.atan2(dy,dx);
    const pivot=new THREE.Matrix4().makeRotationZ(angle);
    const ancre=new THREE.Vector3(-1.16*k,yPied,0);
    pivot.setPosition(ancre.clone().sub(pied.clone().setZ(0).applyMatrix4(pivot)));
    racine.matrix.premultiply(pivot);
    racine.updateMatrixWorld(true);
    // Le pivot incline aussi la semelle. Recaler son point le plus bas après
    // rotation, sans déplacer la cible des poignets pendant la descente.
    const appui = this.basDesChaussures();
    if (isFinite(appui)) {
      racine.matrix.elements[13] += sol - appui;
      racine.updateMatrixWorld(true);
    }
    const xMain=this.ancrageMains ??= ancre.x+Math.sqrt(Math.max(0,longueur**2-(yMain+(a+b)*.976-yPied)**2));
    for(const c of ['l','r']){
      const bras=os.get('upperarm_'+c),avant=os.get('lowerarm_'+c),main=os.get('hand_'+c);
      if(!bras||!avant||!main) continue;
      const ep=point('upperarm_'+c);
      const sens=c==='r'?1:-1;
      const cible=new THREE.Vector3(planche?ep.x+b-.009*k:xMain,yMain,ep.z+sens*(planche?0:.044*k));
      const pole=new THREE.Vector3(-1,0,sens*(planche?0:.46));
      this.plierBras(bras,avant,main,cible,a,b,pole,c,planche?new THREE.Vector3(0,-1,0):pole);
      this.orienterMain(c,main,new THREE.Vector3(1,-.068,0),new THREE.Vector3(0,0,1));
      this.detordrePoignet(avant,main);
    }
  }

  /**
   * LES MAINS SUR LA BARRE (16/11, l'auteur : « les bras ça va pas », « les mains ça va toujours pas »). La pose du
   * moteur est celle de la 2D, vue de profil : en 3D les mains se croisaient devant la poitrine. Chaque bras est replie
   * par deux os (bras, avant-bras) vers une prise adaptée au gabarit, coude vers le bas. Puis la main :
   * la main que `poser` préforme (COURBE.prise) est tourne pour que son creux suive l'axe de la barre, doigts
   * par-dessus, et le bras est recale pour que la barre passe DANS le poing, pas a cote.
   */
  private demiPrise?: number;
  private tenirLaBarre() {
    if (!this.m3 || !this.barre) return;
    const os = this.m3.m.os as Map<string, THREE.Object3D>;
    this.barre.updateMatrixWorld(true);
    const axe = new THREE.Vector3(0, 0, 1).applyQuaternion(this.barre.quaternion).normalize();
    const yaw = this.barre.rotation.y, arriere = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
    const centre = this.barre.position;
    const P = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());
    for (const c of ['l', 'r']) {
      const bras = os.get('upperarm_' + c), avant = os.get('lowerarm_' + c), main = os.get('hand_' + c);
      const d1 = os.get('middle_01_' + c), d3 = os.get('middle_03_' + c);
      if (!bras || !avant || !main) continue;
      const S = P(bras);
      const a = S.distanceTo(P(avant)), b = P(avant).distanceTo(P(main));
      // Mesurer une fois le modèle. Une largeur fixe casse les poignets des
      // petits gabarits. Les deux mains restent ensuite au même endroit.
      const lateral = S.clone().sub(centre).dot(axe);
      const largeur = this.demiPrise ??= THREE.MathUtils.clamp(Math.abs(lateral) + .62*(a+b),.415,.56);
      const prise = centre.clone().addScaledVector(axe, Math.sign(lateral)*largeur);
      // (24/11, l'auteur : « la main est à l'envers et ne tient pas la barre ») la vraie prise de squat : la paume DERRIERE
      // la barre, tournee vers l'avant ; vue de face on voit le dos des doigts enroules par-dessus. Le poignet sous la barre,
      // un peu en arriere ; deux passes : la seconde corrige de l'ecart poing-barre
      const T0 = prise.clone().add(new THREE.Vector3(0, -0.06, 0)).addScaledVector(arriere, 0.03);
      // la jointure du majeur se pose DERRIERE la barre, contre elle : la paume la porte, les doigts l'entourent par-dessus
      const jointure = prise.clone().addScaledVector(arriere, RAYON_PRISE);
      {
        const T = T0.clone();
        for (let passe = 0; passe < 3; passe++) {
          this.plierBras(bras, avant, main, T, a, b, arriere, c);
          if (!d1 || !d3) break;
          this.orienterMain(c, main, new THREE.Vector3(0,1,0).addScaledVector(arriere,.1), axe);
          const ecart = jointure.clone().sub(P(d1));
          ecart.addScaledVector(axe, -ecart.dot(axe));   // le long de la barre, la main peut glisser
          T.add(ecart);
        }
      }
      this.detordrePoignet(avant, main);
      // (16/11, l'auteur : « les doigts… ») les doigts ENTOURENT la barre : chaque phalange tourne autour de son axe
      // en gardant la meme distance, par-dessus puis derriere, au lieu de pendre en griffe
      const haut = new THREE.Vector3(0, 1, 0);
      // de l'arriere vers le haut puis vers l'avant
      const sens = arriere.clone().applyAxisAngle(axe, Math.PI / 2).dot(haut) > 0 ? 1 : -1;
      // Le pouce reste en opposition, indépendant des quatre doigts.
      for (const f of ['index', 'middle', 'ring', 'pinky']) {
        for (const n of ['01', '02', '03']) {
          const o = os.get(`${f}_${n}_${c}`);
          const enfant = o?.children.find((x: any) => x.isBone);
          if (!o || !enfant) continue;
          o.updateMatrixWorld(true);
          const p = P(o), q = P(enfant), L = p.distanceTo(q);
          const r = p.clone().sub(prise); r.addScaledVector(axe, -r.dot(axe));
          // (24/11, « le doigt se lève toujours ») un doigt loin de la barre restait droit : on le ramene contre elle
          if (r.lengthSq() < 1e-10 || L < 1e-6) continue;
          const rho = Math.min(Math.max(r.length(), RAYON_PRISE * 0.8), RAYON_PRISE * 1.3);
          const theta = 2 * Math.asin(Math.min(1, L / (2 * rho)));
          const vers = p.clone().sub(r).add(r.clone().setLength(rho).applyAxisAngle(axe, sens * theta));
          // Ne jamais retourner une phalange pour rattraper une prise :
          // l’axe anatomique donne déjà la flexion, on ajuste de 20° au plus.
          const repos=o.quaternion.clone();
          this.viser(o, q, vers);
          repos.rotateTowards(o.quaternion,.35);
          o.quaternion.copy(repos);
          o.updateMatrixWorld(true);
        }
      }
    }
  }
  /**
   * Bras et avant-bras replies pour que le poignet atteigne T, coude vers le bas et un peu en arriere.
   * (24/11, l'auteur : « on ne dirait pas un bras », la pointe au coude) viser chaque os au plus court laissait au coude
   * une torsion de 90 a 100° : il pliait de travers. Le coude est maintenant une CHARNIERE : l'avant-bras tourne autour de
   * l'axe du coude du modele (vertical en pose de repos, bras en croix, paumes en bas), et le bras s'oriente pour que
   * ce plan de pliage passe par l'epaule, le coude et le poignet.
   */
  private plierBras(bras: THREE.Object3D, avant: THREE.Object3D, main: THREE.Object3D, T: THREE.Vector3, a: number, b: number, arriere: THREE.Vector3, cote: string, direction?: THREE.Vector3) {
    bras.updateMatrixWorld(true);
    const S = bras.getWorldPosition(new THREE.Vector3());
    const u = T.clone().sub(S); const D = Math.min(Math.max(u.length(), Math.abs(a - b) + 1e-3), a + b - 1e-3); u.normalize();
    const pole = direction?.clone() || new THREE.Vector3(0, -1, 0).addScaledVector(arriere, 0.5);
    pole.addScaledVector(u, -pole.dot(u)).normalize();
    const cosA = (a * a + D * D - b * b) / (2 * a * D), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const coude = S.clone().addScaledVector(u, a * cosA).addScaledVector(pole, a * sinA);
    const W = S.clone().addScaledVector(u, D);
    const ch = this.charniere(bras, avant, main, cote);
    if (!ch) {
      this.viser(bras, avant.getWorldPosition(new THREE.Vector3()), coude);
      avant.updateMatrixWorld(true);
      this.viser(avant, main.getWorldPosition(new THREE.Vector3()), W);
      return;
    }
    // le bras : son axe vers le coude, l'axe de la charniere perpendiculaire au plan epaule-coude-poignet
    const ub = coude.clone().sub(S).normalize();
    const wp = W.clone().sub(coude); const theta = ub.angleTo(wp);
    wp.addScaledVector(ub, -wp.dot(ub));
    if (wp.lengthSq() < 1e-10) wp.copy(pole);
    wp.normalize();
    const n = ub.clone().cross(wp).normalize().multiplyScalar(ch.signe);
    const qMonde = base(ub, n).multiply(base(ch.dirBras, ch.axeDansBras).invert());
    const qParent = bras.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    bras.quaternion.copy(qParent.multiply(new THREE.Quaternion().setFromRotationMatrix(qMonde)));
    bras.updateMatrixWorld(true);
    // l'avant-bras : repos + rotation autour de la charniere
    avant.quaternion.copy(ch.repos).multiply(new THREE.Quaternion().setFromAxisAngle(ch.axe, ch.signe * theta));
    avant.updateMatrixWorld(true);
  }
  /** L'axe du coude dans le repere de l'avant-bras, lu dans la pose de liaison du modele (une fois par cote). */
  private charniere(bras: THREE.Object3D, avant: THREE.Object3D, main: THREE.Object3D, cote: string) {
    if (cote in this.charnieres) return this.charnieres[cote];
    let sk: THREE.Skeleton | null = null;
    this.m3!.m.racine.traverse((o: any) => { if (!sk && o.isSkinnedMesh && o.skeleton.bones.includes(avant) && o.skeleton.bones.includes(bras)) sk = o.skeleton; });
    let r: typeof this.charnieres[string] = null;
    if (sk) {
      const K = sk as THREE.Skeleton;
      const lie = (o: THREE.Object3D) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().copy(K.boneInverses[K.bones.indexOf(o as THREE.Bone)]).invert());
      const qB = lie(bras), qA = lie(avant);
      const repos = qB.clone().invert().multiply(qA);
      // le coude plie l'avant-bras vers l'avant du modele (+z) : son axe est perpendiculaire a l'os et a l'avant
      // (le modele est lie bras le long du corps ; la formule vaut aussi bras en croix)
      const dirA = main.position.clone().normalize();
      const axeMonde = dirA.clone().applyQuaternion(qA).cross(new THREE.Vector3(0, 0, 1));
      if (axeMonde.lengthSq() < 1e-6) axeMonde.set(1, 0, 0);
      const axe = axeMonde.normalize().applyQuaternion(qA.clone().invert()).normalize();
      const essai = dirA.clone().applyAxisAngle(axe, 0.3).applyQuaternion(qA);
      const signe = essai.z > dirA.clone().applyQuaternion(qA).z ? 1 : -1;
      r = { repos, axe, signe, dirBras: avant.position.clone().normalize(), axeDansBras: axe.clone().applyQuaternion(repos).normalize() };
    }
    this.charnieres[cote] = r;
    return r;
  }
  private charnieres: Record<string, { repos: THREE.Quaternion; axe: THREE.Vector3; signe: number; dirBras: THREE.Vector3; axeDansBras: THREE.Vector3 } | null> = {};
  // Certains modèles ont des chaussures intégrées au corps. Leur enveloppe
  // est calculée une fois au chargement, comme pour les courses du stade.
  private chaussures: Semelle[] | null = null;
  private basDesChaussures(pente = 0) {
    if (!this.chaussures) return Infinity;
    let bas = Infinity;
    for (const {peau, os, pts} of this.chaussures) {
      this._m.multiplyMatrices(peau.matrixWorld, peau.bindMatrixInverse).multiply(os.matrixWorld);
      for (const q of pts) {
        this._v.copy(q).applyMatrix4(this._m);
        bas = Math.min(bas, this._v.y - pente * this._v.x);
      }
    }
    return bas;
  }

  /**
   * La main tournee sur elle-meme vrillait le poignet (la peau en papillote) : la moitie de cette torsion, prise autour
   * de l'axe de l'avant-bras, passe dans l'avant-bras (pronation), comme le fait le radius. La main ne bouge pas dans le monde.
   */
  private detordrePoignet(avant: THREE.Object3D, main: THREE.Object3D) {
    const ax = main.position.clone().normalize(), q = main.quaternion;
    const d = q.x * ax.x + q.y * ax.y + q.z * ax.z;
    const torsion = new THREE.Quaternion(ax.x * d, ax.y * d, ax.z * d, q.w);
    if (torsion.lengthSq() < 1e-9) return;
    torsion.normalize();
    const moitie = new THREE.Quaternion().slerp(torsion, 0.5);
    avant.quaternion.multiply(moitie);
    main.quaternion.premultiply(moitie.invert());
    avant.updateMatrixWorld(true);
  }
  /** Tourner l'os pour que son enfant, aujourd'hui en `de`, passe par `vers` (rotation en repere monde). */
  private viser(o: THREE.Object3D, de: THREE.Vector3, vers: THREE.Vector3) {
    const p = o.getWorldPosition(new THREE.Vector3());
    const q = new THREE.Quaternion().setFromUnitVectors(de.clone().sub(p).normalize(), vers.clone().sub(p).normalize());
    const monde = o.getWorldQuaternion(new THREE.Quaternion()).premultiply(q);
    const parent = o.parent!.getWorldQuaternion(new THREE.Quaternion()).invert();
    o.quaternion.copy(parent.multiply(monde));
    o.updateMatrixWorld(true);
  }
  private _v2 = new THREE.Vector2();
  private _v3 = new THREE.Vector3();
  private _s = new THREE.Vector3();
  private _axeY = new THREE.Vector3(0, 1, 0);

  detruire() {
    for (const j of this.jetables) j.dispose();
    this.jetables.clear();
    this.scene.clear();
    this.R.dispose();
    this.R.forceContextLoss();
  }
}
