// L'ATHLETE EN SCENE (23/12/2026, l'auteur sur les menus de la carriere : « trop sombre, manque de vie et de force »,
// puis « il faut un effet wow »). Le vrai corps du joueur, en volume, encre comme en ville, sur une toile transparente
// posee devant un decor peint : il court, s'arrete, bombe le torse, et c'est la camera qui se deplace d'un menu a l'autre.
//
// Une seule toile et un seul corps pour tous les menus. Les gestes sont les clips deja charges par les danses
// (course-3d/gestes.ts). Rien ne tourne quand la toile est cachee.
import * as THREE from 'three';
import { brancherKTX2 } from '../chargeur-gltf';
import { appliquerGeste, sourceDe, dureeDuGeste, type Geste } from '../course-3d/gestes';
import { repartirTorsions } from '../course-3d/rig-secondaire';
import type { Modele } from '../vedette-3d';
import { corps3D } from './ville';
import { encrer } from './rendu-athlete';

const SOURCE = 'modeles/danses/meshy-danses.glb';

/** Un geste : son clip, le morceau joue (s), en boucle ou tenu a la fin, et sa vitesse. `respire` : une fois la pose
 *  atteinte, elle revient un peu en arriere et repart (part du morceau), pour qu'une pose tenue ne soit jamais une statue. */
export type Jeu = { nom: string; de?: number; a?: number; boucle?: boolean; vitesse?: number; respire?: number };
/** Ce que voit la camera : elle tourne autour du point `vise` (m), a `dist`, tournee de `angle` (rad), levee de `plongee`. */
export type Plan = { vise: [number, number, number]; dist: number; angle: number; plongee: number; champ: number };

export const PLANS = {
  /** Au ras de la piste, l'horizon a hauteur de genou : le plan des decors de stade peints. */
  piste: { vise: [0, 0.5, 0], dist: 6.8, angle: 0, plongee: 0, champ: 25 },
  pied: { vise: [0, 0.98, 0], dist: 6.2, angle: 0.18, plongee: -0.04, champ: 24 },
  buste: { vise: [0, 1.32, 0], dist: 3.1, angle: -0.3, plongee: 0.02, champ: 26 },
  heros: { vise: [0, 1.0, 0], dist: 4.6, angle: -0.35, plongee: -0.17, champ: 30 },
} satisfies Record<string, Plan>;

const doux = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const _v = new THREE.Vector3(), _t = new THREE.Matrix4(), _s = new THREE.Matrix4(), _r = new THREE.Matrix4();

type Corps = { m: Modele; echelle: number; vers: THREE.Matrix4; bassin: THREE.Bone; bassin0: THREE.Vector3; pieds: { os: THREE.Bone; h: number }[] };
type Grain = { p: THREE.Vector3; v: THREE.Vector3; vie: number; duree: number; taille: number };

export class SceneAthlete {
  readonly toile: HTMLCanvasElement;
  private R: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 120);
  private corps: Corps | null = null;
  private ombre: THREE.Mesh;
  private poussiere: THREE.Points;
  private grains: Grain[] = [];
  private plan: Plan = structuredClone(PLANS.pied) as Plan;
  private depart: Plan = structuredClone(PLANS.pied) as Plan;
  private cible: Plan = structuredClone(PLANS.pied) as Plan;
  private trajet = { t0: -1, duree: 1 };
  private jeu: { j: Jeu; t0: number } | null = null;
  private avant: { j: Jeu; t0: number; fin: number } | null = null;
  private fondu = 0.28;
  private raf = 0;
  private dernier = 0;
  /** L'heure de la scene, en secondes ; un film la conduit image par image. */
  temps = 0;
  /** Ou est l'athlete (m), et vers ou il regarde (rad, 0 : la camera). */
  place = new THREE.Vector3();
  cap = 0;
  /** L'image se decale (en part de la largeur et de la hauteur) pour laisser la place aux cartes. */
  decalage = { x: 0, y: 0 };
  private decalageVu = { x: 0, y: 0 };
  surImage?: (t: number, s: SceneAthlete) => void;

  constructor(private hote: HTMLElement, private look: any, private faible = false) {
    this.R = new THREE.WebGLRenderer({ antialias: !faible, alpha: true, powerPreference: 'high-performance' });
    this.R.setClearColor(0x000000, 0);
    this.R.outputColorSpace = THREE.SRGBColorSpace;
    brancherKTX2(this.R);
    this.toile = this.R.domElement;
    this.toile.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    hote.append(this.toile);
    // le soleil de la ville, en contre-jour doux : lumiereDessinee lit la premiere lumiere directionnelle
    const soleil = new THREE.DirectionalLight(0xfff0d2, 2.4); soleil.position.set(-3.2, 4.6, 4.4);
    const bord = new THREE.DirectionalLight(0xffb765, 1.4); bord.position.set(4, 3, -4);
    this.scene.add(soleil, bord, new THREE.HemisphereLight(0xe4f0ff, 0xd8a878, 1.35));
    this.ombre = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.8), new THREE.MeshBasicMaterial({ map: tache('20,12,40'), transparent: true, opacity: 0.55, depthWrite: false }));
    this.ombre.rotation.x = -Math.PI / 2;
    this.scene.add(this.ombre);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
    g.setAttribute('force', new THREE.BufferAttribute(new Float32Array(90 * 2), 2));
    this.poussiere = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { carte: { value: tache('255,226,170') }, echelle: { value: 600 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec2 force; varying float vF; uniform float echelle; void main(){ vF=force.x; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=force.y*echelle/-p.z; gl_Position=projectionMatrix*p; }',
      fragmentShader: 'uniform sampler2D carte; varying float vF; void main(){ vec4 c=texture2D(carte,gl_PointCoord); gl_FragColor=vec4(c.rgb,c.a*vF); }',
    }));
    this.poussiere.frustumCulled = false;
    this.scene.add(this.poussiere);
    this.tailler();
  }

  /** Le corps et les gestes sont-ils la ? */
  pret(): boolean {
    if (!this.corps) {
      const c = corps3D(this.look, { value: 1 });
      if (c) this.monter(c.m, c.hauteur);
    }
    return !!this.corps && !!sourceDe(SOURCE);
  }

  /** Changer de corps, de couleurs ou de tenue. L'ancien reste jusqu'a ce que le nouveau soit charge. */
  habiller(look: any) {
    this.look = look;
    const c = corps3D(look, { value: 1 });
    if (!c) { setTimeout(() => { if (this.look === look) this.habiller(look); }, 60); return; }
    if (this.corps) this.scene.remove(this.corps.m.racine);
    this.monter(c.m, c.hauteur);
  }

  private monter(m: Modele, hauteur: number) {
    const racine = m.racine;
    racine.matrix.identity(); racine.updateMatrixWorld(true);
    encrer(racine);
    racine.traverse((o: any) => { if (o.isMesh) o.frustumCulled = false; });
    const p = (n: string) => new THREE.Vector3().setFromMatrixPosition(m.os.get(n)!.matrixWorld);
    // devant = gauche x haut, ramene sur +z : face a la camera
    const haut = p('head').sub(p('pelvis')).normalize(), gauche = p('thigh_l').sub(p('thigh_r'));
    gauche.addScaledVector(haut, -gauche.dot(haut)).normalize();
    const vers = new THREE.Matrix4().makeBasis(gauche, haut, new THREE.Vector3().crossVectors(gauche, haut).normalize()).transpose();
    racine.matrix.copy(vers); racine.updateMatrixWorld(true);
    const boite = new THREE.Box3().setFromObject(racine), pieds: Corps['pieds'] = [];
    for (const n of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) {
      const os = m.os.get(n);
      if (os) pieds.push({ os, h: new THREE.Vector3().setFromMatrixPosition(os.matrixWorld).y - boite.min.y });
    }
    const echelle = 1.8 / Math.max(0.5, boite.max.y - boite.min.y || hauteur), bassin = m.os.get('pelvis')!;
    this.corps = { m, echelle, vers, bassin, bassin0: bassin.position.clone(), pieds };
    this.scene.add(racine);
  }

  jouer(j: Jeu, fondu = 0.28) {
    if (this.jeu) this.avant = { ...this.jeu, fin: this.temps };
    this.jeu = { j, t0: this.temps };
    this.fondu = fondu;
  }

  /** Deplacer la toile dans un autre cadre (une carte, un medaillon). */
  loger(hote: HTMLElement) { this.hote = hote; hote.append(this.toile); this.tailler(); }

  /** La camera va jusqu'au plan, en douceur. */
  viser(plan: Plan, duree = 0.9) {
    this.depart = structuredClone(this.plan); this.cible = structuredClone(plan);
    this.trajet = { t0: this.temps, duree: Math.max(0.001, duree) };
  }

  private geste(j: Jeu, s: number, w: number): Geste {
    const total = dureeDuGeste(SOURCE, j.nom) || 1, de = j.de ?? 0, a = Math.min(total, j.a ?? total), d = Math.max(0.05, a - de);
    const u = Math.max(0, s) * (j.vitesse ?? 1);
    const tenu = u > d ? d - d * (j.respire ?? 0) * (1 - Math.cos((u - d) * 2.4)) / 2 : u;
    return { source: SOURCE, nom: j.nom, t: de + (j.boucle ? u % d : tenu), w, doigts: true, bassin: 1 };
  }

  /** La poussiere d'un appui, au sol, a l'endroit `x, z`. */
  souffler(x: number, z: number, n = 5, force = 1) {
    for (let i = 0; i < n && this.grains.length < 90; i++) this.grains.push({
      p: new THREE.Vector3(x + (Math.random() - 0.5) * 0.25, 0.04, z), vie: 0, duree: 0.5 + Math.random() * 0.6, taille: 0.16 + Math.random() * 0.3 * force,
      v: new THREE.Vector3((Math.random() - 0.5) * 1.5 * force, 0.35 + Math.random() * 0.9 * force, -0.6 - Math.random() * 1.4 * force),
    });
  }

  /** Une image : `dt` secondes de plus. */
  avancer(dt: number) {
    this.temps += dt;
    const t = this.temps, c = this.corps;
    this.surImage?.(t, this);
    const u = doux((t - this.trajet.t0) / this.trajet.duree), D = this.depart, C = this.cible, P = this.plan;
    for (let i = 0; i < 3; i++) P.vise[i] = D.vise[i] + (C.vise[i] - D.vise[i]) * u;
    for (const k of ['dist', 'angle', 'plongee', 'champ'] as const) P[k] = D[k] + (C[k] - D[k]) * u;
    const k = 1 - Math.exp(-dt * 7);
    this.decalageVu.x += (this.decalage.x - this.decalageVu.x) * k;
    this.decalageVu.y += (this.decalage.y - this.decalageVu.y) * k;
    this.placerLaCamera();

    if (c) {
      for (const [b, q] of c.m.reposLocal) b.quaternion.copy(q);
      c.bassin.position.copy(c.bassin0);
      if (this.jeu) {
        const w = this.avant ? doux((t - this.avant.fin) / this.fondu) : 1;
        if (this.avant && w < 1) appliquerGeste(c.m, this.geste(this.avant.j, t - this.avant.t0, 1)); else this.avant = null;
        appliquerGeste(c.m, this.geste(this.jeu.j, t - this.jeu.t0, w));
      }
      repartirTorsions(c.m);
      const e = c.echelle, racine = c.m.racine;
      racine.matrix.multiplyMatrices(_t.makeTranslation(this.place.x, this.place.y, this.place.z), _r.makeRotationY(this.cap)).multiply(_s.makeScale(e, e, e)).multiply(c.vers);
      racine.matrixWorldNeedsUpdate = true; racine.updateMatrixWorld(true);
      // le pied qui porte touche le sol
      let ecart = -Infinity;
      for (const pd of c.pieds) ecart = Math.max(ecart, this.place.y + pd.h * e - _v.setFromMatrixPosition(pd.os.matrixWorld).y);
      if (Number.isFinite(ecart)) { racine.matrix.elements[13] += ecart; racine.matrixWorldNeedsUpdate = true; }
    }
    this.ombre.position.set(this.place.x, 0.004, this.place.z);
    this.ombre.visible = !!c;
    this.faireVolerLaPoussiere(dt);
    this.R.render(this.scene, this.cam);
  }

  private faireVolerLaPoussiere(dt: number) {
    const pos = this.poussiere.geometry.attributes.position as THREE.BufferAttribute, f = this.poussiere.geometry.attributes.force as THREE.BufferAttribute;
    this.grains = this.grains.filter(g => (g.vie += dt) < g.duree);
    for (let i = 0; i < 90; i++) {
      const g = this.grains[i];
      if (!g) { f.setXY(i, 0, 0); continue; }
      g.v.multiplyScalar(Math.exp(-dt * 2.2)); g.p.addScaledVector(g.v, dt);
      const v = g.vie / g.duree;
      pos.setXYZ(i, g.p.x, g.p.y, g.p.z); f.setXY(i, 0.75 * (1 - v) * Math.min(1, v * 9), g.taille * (0.6 + v * 1.5));
    }
    pos.needsUpdate = f.needsUpdate = true;
  }

  private placerLaCamera() {
    const { vise: [x, y, z], dist, angle, plongee, champ } = this.plan, l = this.toile.width || 1, h = this.toile.height || 1;
    this.cam.fov = champ; this.cam.aspect = l / h;
    this.cam.position.set(x + Math.sin(angle) * Math.cos(plongee) * dist, Math.max(0.12, y + Math.sin(plongee) * dist), z + Math.cos(angle) * Math.cos(plongee) * dist);
    this.cam.lookAt(x, y, z);
    this.cam.setViewOffset(l, h, -this.decalageVu.x * l, -this.decalageVu.y * h, l, h);
    this.cam.updateMatrixWorld(true);
    (this.poussiere.material as THREE.ShaderMaterial).uniforms.echelle.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(champ / 2)));
  }

  /** Ou tombe a l'ecran (px CSS) un point de la scene. */
  ecran(x: number, y: number, z: number) {
    const p = _v.set(x, y, z).project(this.cam);
    return { x: (p.x + 1) / 2 * this.hote.clientWidth, y: (1 - p.y) / 2 * this.hote.clientHeight };
  }

  tailler() {
    this.R.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.faible ? 1.25 : 2));
    this.R.setSize(this.hote.clientWidth || 1, this.hote.clientHeight || 1, false);
  }

  demarrer() {
    const boucle = (ms: number) => {
      this.raf = requestAnimationFrame(boucle);
      const dt = Math.min(0.05, (ms - (this.dernier || ms)) / 1000);
      this.dernier = ms;
      if (!document.hidden) this.avancer(dt);
    };
    this.raf = requestAnimationFrame(boucle);
  }
  arreter() { cancelAnimationFrame(this.raf); this.raf = 0; this.dernier = 0; }

  detruire() {
    this.arreter();
    if (this.corps) this.scene.remove(this.corps.m.racine);
    for (const o of [this.ombre, this.poussiere]) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.R.dispose();
    try { this.R.forceContextLoss(); } catch { /* deja */ }
    this.toile.remove();
  }
}

function tache(rvb: string) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const c = cv.getContext('2d')!, g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rvb},1)`); g.addColorStop(0.5, `rgba(${rvb},.45)`); g.addColorStop(1, `rgba(${rvb},0)`);
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
