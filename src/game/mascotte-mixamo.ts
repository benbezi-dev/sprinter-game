// LES MASCOTTES RIGGEES PAR MIXAMO — Zuka (le heros) et Kyro (le rival)
//
// « Il faut qu'il soit rigue completement, anime avec des mouvements fluides via Mixamo [...] et pas de
// mouvement parasite comme c'est deja le cas » (l'auteur, 09/12/2026).
//
// Les mascottes de mascotte-3d.ts jouent les clips Tripo, que le code rattrape image par image : bassin
// ramene sous le corps, mains replies, pieds remontes au-dessus du sol (corrections.json, 560 Ko). Ces
// rattrapages sont les mouvements parasites. Ici, rien de tout cela : chaque fichier
// (public/modeles/mascotte/mixamo/<zuka|kyro>.glb, tools/mixamo/, docs/MASCOTTES_MIXAMO.md) porte le
// squelette Mixamo du personnage et des animations faites POUR ce squelette. Le mixeur de three.js les
// joue telles quelles, avec des fondus entre deux gestes. Aucune retouche des os.
//
// Meme interface que vueMascotte (Vue) : components/Mascotte.tsx prend l'un ou l'autre.
import * as THREE from 'three';
import { chargeurGLTF, brancherKTX2 } from './chargeur-gltf';
import type { Options, Personnage, Repos, Vue } from './mascotte-3d';

/**
 * LES FICHIERS MIXAMO SONT-ILS LA ? Faux tant que public/modeles/mascotte/mixamo/ n'a pas zuka.glb et
 * kyro.glb : les ecrans gardent alors les mascottes Tripo (mascotte-3d.ts). A passer a vrai dans le
 * meme commit que les fichiers.
 */
export const MIXAMO_PRET = false;

/** Le fichier de chaque personnage. Les visages (heros-furieux...) prennent le corps de leur mascotte. */
function fichier(p: Personnage): 'zuka' | 'kyro' {
  return p.startsWith('rival') ? 'kyro' : 'zuka';
}

/**
 * Les gestes demandes par les ecrans (noms de mascotte-3d.ts) -> le clip Mixamo qui les joue.
 * Un geste absent de la table se cherche sous son propre nom ; introuvable, la mascotte reste au repos.
 * Les noms de droite sont ceux de la liste de docs/MASCOTTES_MIXAMO.md.
 */
const EQUIVALENTS: Record<string, string> = {
  attente: 'idle', repos: 'idle', echauffement: 'etirements', gammes: 'echauffement', montees: 'echauffement',
  frime: 'provoc', defi: 'provoc', toise: 'bras_croises', nargue: 'moquerie', doigt: 'pointe', numero1: 'victoire',
  celebration: 'victoire', joie: 'victoire', fourire: 'rire', applaudit: 'applaudit', encourage: 'applaudit',
  trepigne: 'rageur', rage: 'rageur', colere: 'rageur', fache: 'rageur', frustre: 'rageur', rage_muette: 'rageur',
  arbitre: 'rageur', controle: 'bras_croises', pleure: 'triste', sanglot: 'triste', genoux: 'defaite', abattu: 'triste',
  ecrase: 'defaite', boude: 'triste', doubletake: 'surpris', stupeur: 'surpris', silence: 'surpris',
  epaules: 'provoc', depoussiere: 'provoc', lunettes: 'provoc', glissade: 'danse', rituel: 'echauffement',
  installation: 'echauffement', course100: 'course', course200: 'course', demarche: 'marche',
};

/** Les gestes qui tournent en boucle (les autres jouent une fois, puis la suite). */
const BOUCLES = new Set(['idle', 'course', 'marche', 'danse']);

const FONDU = 0.35;
const BASE = () => ((import.meta as any).env?.BASE_URL || '/').replace(/\/?$/, '/');

type Modele = { scene: THREE.Object3D; clips: Map<string, THREE.AnimationClip>; haut: number };
const modeles = new Map<string, Promise<Modele | null>>();

function charger(nom: 'zuka' | 'kyro'): Promise<Modele | null> {
  let m = modeles.get(nom);
  if (!m) {
    m = chargeurGLTF().loadAsync(BASE() + 'modeles/mascotte/mixamo/' + nom + '.glb').then((g) => {
      const clips = new Map(g.animations.map((c) => [c.name, c] as const));
      g.scene.traverse((o: any) => { if (o.isMesh) o.frustumCulled = false; });   // (bras leves hors de la boite de repos)
      const boite = new THREE.Box3().setFromObject(g.scene);
      // a la taille de la mascotte Tripo (1 unite) : les cadrages des ecrans restent les memes
      const h = boite.max.y - boite.min.y || 1;
      g.scene.scale.setScalar(1 / h);
      g.scene.position.y = -boite.min.y / h;
      return { scene: g.scene, clips, haut: 1 };
    }).catch(() => { modeles.delete(nom); return null; });
    modeles.set(nom, m);
  }
  return m;
}

/** Le clip d'un geste, ou null. */
function clipDe(m: Modele, geste: string | null): THREE.AnimationClip | null {
  if (!geste) return null;
  return m.clips.get(geste) || m.clips.get(EQUIVALENTS[geste] || '') || null;
}

export function vueMascotteMixamo(o: Options): Vue {
  let rendu: THREE.WebGLRenderer | null = null;
  try {
    rendu = new THREE.WebGLRenderer({ canvas: o.toile, alpha: true, antialias: true, premultipliedAlpha: true,
      preserveDrawingBuffer: !!o.manuelle });
    brancherKTX2(rendu);
    rendu.setPixelRatio(o.pixels ?? Math.min(2, window.devicePixelRatio || 1));
    rendu.outputColorSpace = THREE.SRGBColorSpace;
    rendu.toneMapping = THREE.ACESFilmicToneMapping;
    rendu.toneMappingExposure = 1.12;
    rendu.setClearColor(0x000000, 0);
  } catch { rendu = null; }

  // (la meme lumiere de plateau que mascotte-3d.ts)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 50);
  scene.add(new THREE.HemisphereLight(0xeef3ff, 0x9a8676, 1.9));
  const cle = new THREE.DirectionalLight(0xfff1e0, 2.2); cle.position.set(1.6, 2.6, 3.0); scene.add(cle);
  const face = new THREE.DirectionalLight(0xfff8f0, 1.1); face.position.set(-0.4, 1.0, 4.0); scene.add(face);
  const contre = new THREE.DirectionalLight(0xbfd8ff, 2.0); contre.position.set(-2.2, 2.0, -2.6); scene.add(contre);
  const pivot = new THREE.Group();
  pivot.rotation.y = o.lacet ?? 0.32;
  scene.add(pivot);

  let actuel: { nom: string; corps: THREE.Object3D; mel: THREE.AnimationMixer; m: Modele } | null = null;
  let action: THREE.AnimationAction | null = null;
  let file: string[] = [];          // les gestes a jouer ensuite
  let repos: string[] = [];         // les poses du repos, tirees au sort
  let avantPose = 0;
  let demande = 0, anim = 0, prec = 0, largeur = 0, hauteur = 0;

  function cadrer() {
    if (!rendu) return;
    const r = o.toile.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w !== largeur || h !== hauteur) { largeur = w; hauteur = h; rendu.setSize(w, h, false); }
    camera.aspect = w / h;
    const haut = actuel?.m.haut ?? 1;
    const vise = o.cadrage === 'buste' ? haut * 0.55 : haut * 1.18;
    const cy = o.cadrage === 'buste' ? haut * 0.72 : haut * 0.5;
    let d = (vise / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    if (camera.aspect < 0.62) d *= 0.62 / camera.aspect;
    camera.position.set(0, cy + haut * 0.08, d);
    camera.lookAt(0, cy, 0);
    camera.updateProjectionMatrix();
  }
  function dessiner() { if (rendu) { cadrer(); rendu.render(scene, camera); } }

  /** Passer au geste `nom` en fondu (la meme mascotte). */
  function passer(nom: string): boolean {
    if (!actuel) return false;
    const c = clipDe(actuel.m, nom) || clipDe(actuel.m, 'idle');
    if (!c) return false;
    const a = actuel.mel.clipAction(c);
    const boucle = BOUCLES.has(c.name);
    a.reset();
    a.setLoop(boucle ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = true;
    a.play();
    if (action && action !== a) action.crossFadeTo(a, FONDU, false);
    action = a;
    if (c.name === 'idle') avantPose = 5 + Math.random() * 4;
    return true;
  }

  function suivant() {
    const n = file.shift();
    passer(n ?? 'idle');
  }

  function avancer(dt: number) {
    if (actuel) {
      actuel.mel.update(dt);
      // le geste unique touche a sa fin : le suivant part pendant les derniers instants (fondu)
      if (action && action.loop === THREE.LoopOnce && action.time >= action.getClip().duration - FONDU) suivant();
      // au repos, une pose de temps en temps
      if (action && action.getClip().name === 'idle' && repos.length && (avantPose -= dt) <= 0) {
        passer(repos[Math.floor(Math.random() * repos.length)]);
      }
    }
    dessiner();
  }

  function boucle(t: number) {
    anim = requestAnimationFrame(boucle);
    if (document.hidden) { prec = t; return; }
    const dt = prec ? Math.min(0.1, (t - prec) / 1000) : 0;
    prec = t;
    avancer(dt);
  }

  async function montrer(p: Personnage): Promise<boolean> {
    const nom = fichier(p);
    if (actuel?.nom === nom) return true;
    const n = ++demande;
    const m = await charger(nom);
    if (!m || n !== demande || !rendu) return false;
    // un clone par vue : le fichier, lui, ne se charge qu'une fois
    const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js');
    if (n !== demande) return false;
    if (actuel) { actuel.mel.stopAllAction(); pivot.remove(actuel.corps); }
    const corps = clone(m.scene);
    pivot.add(corps);
    actuel = { nom, corps, mel: new THREE.AnimationMixer(corps), m };
    action = null;
    if (!o.manuelle && !anim) anim = requestAnimationFrame(boucle);
    return true;
  }

  async function jouer(p: Personnage, geste: string, ensuite: string | null = 'idle') {
    if (!(await montrer(p))) return false;
    file = ensuite ? [ensuite] : [];
    repos = [];
    passer(geste);
    if (o.manuelle) dessiner();
    return true;
  }

  async function enchainer(etapes: [Personnage, string][], r?: Repos) {
    if (!etapes.length || !(await montrer(etapes[0][0]))) return false;
    // un seul corps par mascotte : les visages de la suite restent sur ce corps, seuls les gestes changent
    file = etapes.slice(1).map(([, g]) => g);
    repos = r?.gestes.filter((g) => g !== 'idle') ?? [];
    passer(etapes[0][1]);
    if (o.manuelle) dessiner();
    return true;
  }

  return {
    jouer,
    enchainer,
    avancer,
    duree: () => action?.getClip().duration || 0,
    ok: !!rendu,
    inspecter: () => actuel && { corps: actuel.corps, bassin: null, temps: action?.time || 0, haut: actuel.m.haut },
    plier: () => {},       // (aucune retouche des os : les animations Mixamo sont faites pour ce squelette)
    leverTete: () => {},
    liberer() {
      cancelAnimationFrame(anim); anim = 0; demande++;
      actuel?.mel.stopAllAction();
      rendu?.dispose();
      rendu?.forceContextLoss();
      rendu = null;
    },
  };
}
