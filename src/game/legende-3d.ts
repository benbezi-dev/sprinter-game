// LES LIEUX DE LA CARRIERE LEGENDE EN 3D (23/10/2026, « fais pareil pour le mode
// carriere des legendes » — apres la nuit du molosse en 3D complete).
//
// La Legende court ses six etapes dans des stades du jeu aux couleurs du lieu ; ce
// qui dit OU l'on court, c'est le decor de legende/decors.ts : un monument au loin
// (le Pavillon d'or, Big Ben, la tour Eiffel...), des objets typiques dans la pelouse
// (torii, cabines, taxis...), une guirlande aux couleurs du pays, et a l'Olympe les
// dieux qui regardent. La 3D reprend LES MEMES IMAGES — des rendus Blender des
// modeles Tripo, a l'angle du jeu, avec leur pied et leur taille reelle (manifeste) —
// en decoupes tournees vers la camera, chacune a sa vraie place et a sa vraie taille :
// pas un credit Tripo de plus, et le lieu se reconnait du premier coup d'oeil.
//
// course-3d.ts l'appelle quand la cle du stade commence par `legende-` ; le module
// des decors est charge a la demande (le canal de test seul le sert). Une image
// pas encore chargee manque a la premiere construction : `manque` le dit, et la
// course 3D reconstruit un peu plus tard.

import * as THREE from 'three';
import { construireDion, sommetDeDion, OLYMPE_URL } from './dion-3d';
import { chargeurGLTF } from './chargeur-gltf';

// LES VRAIS MODELES 3D (06/12/2026, l'auteur : « les decors sont mal installes ou mal mis en
// scene ») : les decoupes ci-dessous sont des images plates qui pivotent pour toujours faire
// face a la camera. On pose a leur place les modeles Tripo dont elles etaient tirees,
// allegees par tools/assets/decor-vers-jeu.mjs (12 000 triangles et texture 512 px pour un
// objet, 40 000 et 1024 px pour un monument). Chaque piece est debout sur son origine, a sa
// taille Tripo (un metre environ), Y en haut : on la redresse (le stade a Z en haut), on la
// tourne face a la camera et on la met a sa taille reelle. Tant qu'un modele n'est pas
// charge, sa decoupe tient la place et la course reconstruit un peu plus tard (`manque`).
const FICHIERS_3D = import.meta.glob('../assets/legende/decors3d/*.glb', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
const modeles = new Map<string, { scene: THREE.Object3D; haut: number; large: number } | 'charge' | 'echec'>();

/** Le modele 3D d'une piece : `null` s'il n'y en a pas (la decoupe reste), 'charge' s'il arrive. */
function modele(cle: string): { scene: THREE.Object3D; haut: number; large: number } | 'charge' | null {
  const url = FICHIERS_3D[`../assets/legende/decors3d/${cle}.glb`];
  if (!url) return null;
  const m = modeles.get(cle);
  if (m === undefined) {
    modeles.set(cle, 'charge');
    chargeurGLTF().loadAsync(url).then(g => {
      const b = new THREE.Box3().setFromObject(g.scene);
      modeles.set(cle, { scene: g.scene, haut: Math.max(1e-3, b.max.y - b.min.y), large: Math.max(1e-3, b.max.x - b.min.x, b.max.z - b.min.z) });
    }).catch(() => modeles.set(cle, 'echec'));
    return 'charge';
  }
  return m === 'echec' ? null : m;
}

// LA FACE DE CHAQUE PIECE (planche tools/voir-decors3d.html) : la plupart des modeles Tripo
// regardent +Z ; ceux-ci regardent +X — vus de +Z, le torii n'etait qu'un poteau.
const FACE_X = new Set(['torii', 'zellige', 'garde', 'izmir', 'kingston']);

/** Une piece 3D posee : redressee, tournee (`cap`, en radians, 0 = face a la camera de course,
 *  qui regarde depuis la pelouse vers la tribune), a la hauteur `hautM` ou a la largeur `largeM`. */
function piece3D(M: { scene: THREE.Object3D; haut: number; large: number }, cle: string, taille: { hautM?: number; largeM?: number },
                 x: number, y: number, z: number, cap: number, brume = true): THREE.Object3D {
  const dedans = M.scene.clone(true);
  dedans.rotation.x = Math.PI / 2;                      // Y en haut -> Z en haut ; la face +Z regarde alors -Y, la camera
  const s = taille.hautM ? taille.hautM / M.haut : (taille.largeM || 1) / M.large;
  dedans.scale.setScalar(s);
  if (!brume) dedans.traverse((o: any) => { if (o.isMesh) { o.material.fog = false; o.material.needsUpdate = true; } });
  const g = new THREE.Group();
  g.add(dedans);
  g.rotation.z = cap + (FACE_X.has(cle) ? -Math.PI / 2 : 0);
  g.position.set(x, y, z);
  return g;
}

type Decors = typeof import('./legende/decors');
type Nuages = typeof import('./legende/nuages');

export type ContexteLegende = {
  stade: THREE.Group;
  /** Le lieu (kyoto, paris, karman-wukong...), sans le prefixe `legende-`. */
  lieu: string;
  W: number; D0: number; D1: number; R1: number;
  hasard: () => number;
  decors: Decors;
  /** La piste a des virages (200 et 400 m) : rien du decor ne doit deborder dessus. */
  virages: boolean;
  nuages: Nuages | null;
  /** Une fonction rejouee a chaque image (stade.ts, pubAnim). */
  animer?: (f: (t: number, camX: number, camY: number) => void) => void;
};

/** LE MONUMENT, VISIBLE ET A UNE TAILLE QUI SE TIENT (06/12/2026, l'auteur : « rends-les
 *  visibles et coherents, l'angle de vue doit etre meilleur »). Les hauteurs de 200 a 330 m
 *  venaient des decoupes 2D, cachees derriere la tribune ; en 3D, a 320 m du bout de la ligne
 *  droite, la Sagrada Familia remplissait la moitie de l'ecran et le Pavillon d'or flottait
 *  au-dessus des gradins. Chaque monument a desormais une hauteur proche de la vraie (un peu
 *  forcee pour les petits : le Pavillon d'or fait 12,5 m) et une distance a sa mesure : il
 *  se leve a une quinzaine de degres au-dessus de l'horizon, vu de la camera de depart —
 *  au-dessus des gradins du virage, entier, ni ecrasant ni perdu. `recul` : derriere la ligne
 *  d'arrivee ; `cote` : vers la pelouse (negatif) ou la tribune, en metres. */
const MONUMENT: Record<string, { h: number; recul: number; cote: number }> = {
  menole:     { h: 0,   recul: 0,   cote: 0 },
  kyoto:      { h: 38,  recul: 150, cote: -12 },   // le Pavillon d'or (12,5 m), force pour se voir
  kingston:   { h: 50,  recul: 150, cote: -12 },   // le sound system, en tour (de face : il etait de profil, FACE_X ; 34 m, la tribune en cachait la moitie)
  izmir:      { h: 48,  recul: 170, cote: -12 },   // la tour de l'horloge (25 m)
  barcelone:  { h: 150, recul: 470, cote: -30 },   // la Sagrada Familia (172 m)
  casablanca: { h: 170, recul: 520, cote: -25 },   // le minaret Hassan II (210 m)
  abuja:      { h: 110, recul: 520, cote: -40 },   // Zuma Rock, large : plus loin
  paris:      { h: 300, recul: 950, cote: -40 },   // la Tour Eiffel (330 m), image
  newyork:    { h: 93,  recul: 300, cote: -20 },   // la statue de la Liberte, socle compris
  londres:    { h: 96,  recul: 300, cote: -20 },   // Big Ben
  karman:     { h: 200, recul: 650, cote: -30 },   // la cite celeste, image
  apotheose:  { h: 150, recul: 470, cote: -30 },   // la couronne de cristal
};

/** La couleur du pays autour du stade, jusqu'a l'horizon (prairie, garrigue, sable, savane ;
 *  la baie de New York pour la statue de la Liberte). */
const SOL: Record<string, number> = {
  kyoto: 0x55703f, kingston: 0x5f7f3c, izmir: 0x8d8660, barcelone: 0x8a8562, casablanca: 0xb9a57c,
  abuja: 0x9a7b4c, paris: 0x5d7448, newyork: 0x3d5d74, londres: 0x5a7448,
};

function texture(im: CanvasImageSource): THREE.Texture {
  const t = im instanceof HTMLCanvasElement ? new THREE.CanvasTexture(im) : new THREE.Texture(im as HTMLImageElement);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  t.needsUpdate = true;
  return t;
}

export const COLOSSE = 'colosse';
/** Une decoupe debout, tournee vers la camera, le pied (ax, ay) au point donne. */
function decoupe(im: { im: CanvasImageSource; w: number; h: number; ax: number; ay: number }, largeur: number,
                 x: number, y: number, z: number, voile = 1, brume = true) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(im.im), transparent: true, alphaTest: 0.25, fog: brume, opacity: voile }));
  s.center.set(im.ax / im.w, 1 - im.ay / im.h);
  s.scale.set(largeur, largeur * im.h / im.w, 1);
  s.position.set(x, y, z);
  return s;
}

/** LE PLAN D'OUVERTURE (06/12/2026) : ou se tient le monument du stade en cours, dans le
 *  repere du monde (y retourne), pour que la camera l'y aille chercher au debut de l'etape
 *  (course-3d/camera.ts). `xCam` : la ligne d'arrivee, d'ou part le plan. Remis a null a
 *  chaque stade (stade.ts), pour qu'aucun autre stade n'en herite. */
export let monumentDuStade: { x: number; y: number; h: number; xCam: number; axe?: number } | null = null;
export function oublierLeMonument() { monumentDuStade = null; }

/** Construit le decor du lieu dans `stade`. Rend le nombre d'images qui manquaient. */
export function construireLegende(o: ContexteLegende): number {
  const { stade, lieu, W, D0, D1, R1, hasard, decors } = o;
  const D = decors.decorDuLieu3D(lieu);
  let manque = 0;
  const ajoute = <M extends THREE.Object3D>(m: M) => { stade.add(m); return m; };
  const xMil = (D0 + D1) / 2 + 10;

  // --- LE MONUMENT, au bout de la ligne droite, au-dela de l'arrivee ---------------------
  // Derriere la tribune (sa place en 2D), la camera de profil ne le voyait jamais : elle
  // ne cadre presque pas de ciel. Au bout de la piste, la camera de depart l'a droit
  // devant elle — la ou l'on court —, et le survol d'avant-course le montre en entier.
  const PM = MONUMENT[D.monument] || { h: 90, recul: 300, cote: -20 };
  if (PM.h > 0) {
    const xM = D1 + PM.recul, yM = PM.cote;
    // de face pour la camera de depart (qui regarde le long de la ligne droite, vers lui),
    // tourne d'un huitieme de tour vers la pelouse : on devine son volume
    // LE SOL JUSQU'A L'HORIZON : au-dela des tribunes, le stade n'avait rien — vu de la grue,
    // le monument flottait sur le ciel, son socle au-dessus du vide. Un grand disque mat, a la
    // couleur du pays, file sous le stade jusqu'au monument et au-dela, jusqu'a l'horizon. (Pas a
    // l'Olympe ni a l'apotheose, ou l'on court au-dessus des nuages et dans le vide.)
    const teinte = SOL[D.monument];
    if (teinte !== undefined) {
      const sol = new THREE.Mesh(new THREE.CircleGeometry(2600, 72),
        new THREE.MeshLambertMaterial({ color: teinte, fog: false }));   // comme le monument : la brume du stade l'effacait des 300 m
      sol.position.set(xMil, W / 2, -0.6);
      sol.userData.sansReflet = true;
      ajoute(sol);
    }
    const M3 = modele(D.monument);
    if (M3 === 'charge') manque++;
    // (le plan d'ouverture n'est annonce qu'une fois le monument definitif en place : le modele
    // 3D, ou l'image pour ceux qui n'en ont pas — jamais la decoupe d'attente)
    if (M3 && M3 !== 'charge') {
      ajoute(piece3D(M3, D.monument, { hautM: PM.h }, xM, yM, 0, -Math.PI * 3 / 8, false));
      monumentDuStade = { x: xM, y: -yM, h: PM.h, xCam: D1 };
    } else {
      const M = decors.imageDuDecor(D.monument === 'karman' ? 'karman' : D.monument);
      if (!M) manque++;
      else {
        ajoute(decoupe(M, PM.h * M.w / M.h, xM, yM, 0, 1, false));   // hors brume : si loin, le brouillard du stade l'effacait
        if (!M3) monumentDuStade = { x: xM, y: -yM, h: PM.h, xCam: D1 };
      }
    }
  }
  // l'arene-asteroide de l'apotheose, qui flotte au-dessus de l'horizon. Elle reste une
  // decoupe : son modele (arene-trellis.glb), essaye le 06/12, n'etait qu'un rocher gris
  // grossier a cote du rendu peint.
  if (D.monument === 'apotheose') {
    const A = decors.imageDuDecor('arene');
    if (!A) manque++;
    // (06/12 : plus loin et plus a gauche que la couronne, qui recule elle aussi a 470 m ; a
    // 420 m elle bouchait le haut du plan d'ouverture)
    else ajoute(decoupe(A, 260, D1 + 760, -330, 170, 1, false));
  }
  // les dieux de l'Olympe qui ne courent pas : des colosses voiles, de part et d'autre
  if (D.dieux.length) {
    const imgs = (globalThis as any).SprinterImages;
    const places = [[300, -170], [300, 230], [420, -320]];
    D.dieux.forEach((d, i) => {
      const im = imgs && imgs.image(d.url);
      if (!im) { manque++; return; }
      const [dx, y] = places[i % places.length];
      // (`name` : ils s'effacent pendant que le projecteur est sur un autre — course-3d/entree-boss.ts)
      ajoute(decoupe({ im, w: d.p.w, h: d.p.h, ax: d.p.ax, ay: d.p.ay }, 210, D1 + dx, W / 2 + y, 0, 0.82, false)).name = COLOSSE;
    });
  }

  // --- LES OBJETS TYPIQUES, dans la pelouse interieure ----------------------------------
  // Le 2D les posait au premier plan, en deca du couloir 1. La camera 3D se tient de ce
  // cote-la et regarde la course de profil : un objet haut (torii, cerisier, bus) y
  // passerait entre elle et les coureurs — les hauts reculent donc au-dela de la camera,
  // les bas restent a leur place, sous son regard.
  const C = D.culture;
  if (C) {
    const total = C.objets.reduce((a, b) => a + b.poids, 0);
    for (let x = D0 - 6; x <= D1 + 24; x += C.pas * 4) {
      let t = hasard() * total, ob = C.objets[0];
      for (const c of C.objets) { if ((t -= c.poids) <= 0) { ob = c; break; } }
      // le modele 3D d'abord ; sa decoupe en attendant (ou s'il n'y en a pas). Les tirages
      // `hasard` restent les memes dans les deux cas : chaque piece garde sa place.
      const M3 = modele(ob.img), T = decors.tailleDuDecor(ob.img);
      const im = M3 && M3 !== 'charge' && T ? null : decors.imageDuDecor(ob.img);
      if (M3 === 'charge') manque++;
      if (!(M3 && M3 !== 'charge' && T) && !im) { manque++; continue; }
      const haut = T ? T.hauteurM : im!.largeurM * im!.h / im!.w;
      let recul = ob.recul[0] + hasard() * (ob.recul[1] - ob.recul[0]);
      if (haut > 2.8) recul += 16;
      const xo = x + hasard() * 3;
      if (M3 && M3 !== 'charge' && T) {
        // de face, a quelques degres pres (une rangee au cordeau ferait decor de theatre)
        const cap = Math.sin(xo * 12.9898) * 0.35;
        ajoute(piece3D(M3, ob.img, { hautM: T.hauteurM }, xo, -0.9 - recul, 0, cap));
      } else ajoute(decoupe(im!, im!.largeurM, xo, -0.9 - recul, 0));
    }
    // LA GUIRLANDE, tendue devant la tribune : des fanions aux couleurs du pays (a Kyoto,
    // des lanternes de papier rouges), entre des mats tous les douze metres
    const mats: number[] = [], fanions: number[] = [], teintes: number[] = [];
    const yG = W + 2.6, haut = 4.2;
    const couleurs = C.guirlande === 'chochin' ? [[214, 40, 30], [240, 232, 214]] : C.guirlande;
    for (let x = D0 - 10; x <= D1 + 20; x += 12) {
      mats.push(x);
      for (let k = 0; k < 12; k++) {
        const u = k / 12, z = haut - Math.sin(u * Math.PI) * 0.9;
        fanions.push(x + u * 12, yG, z);
        const c = couleurs[k % couleurs.length];
        const col = new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
        teintes.push(col.r, col.g, col.b);
      }
    }
    const fut = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, haut, 6).rotateX(Math.PI / 2).translate(0, 0, haut / 2),
      new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.6, metalness: 0.4 }), mats.length);
    mats.forEach((x, i) => fut.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, yG, 0)));
    ajoute(fut);
    // un fanion = un triangle pointe en bas ; une lanterne = une petite sphere qui luit
    const chochin = C.guirlande === 'chochin';
    const forme = chochin ? new THREE.SphereGeometry(0.22, 10, 8).scale(1, 1, 1.3)
      : new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.22, 0, 0, 0.22, 0, 0, 0, 0, -0.45], 3));
    if (!chochin) forme.computeVertexNormals();
    const mat = chochin ? new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: 0x401008 })
      : new THREE.MeshStandardMaterial({ roughness: 0.8, side: THREE.DoubleSide });
    const lot = new THREE.InstancedMesh(forme, mat, fanions.length / 3);
    for (let i = 0; i < fanions.length / 3; i++) {
      lot.setMatrixAt(i, new THREE.Matrix4().makeTranslation(fanions[i * 3], fanions[i * 3 + 1], fanions[i * 3 + 2]));
      lot.setColorAt(i, new THREE.Color(teintes[i * 3], teintes[i * 3 + 1], teintes[i * 3 + 2]));
    }
    ajoute(lot);
  }

  // (Menole n'a plus ses barques peintes ici : menole-3d.ts pose de vraies pirogues)

  // --- L'OLYMPE : une mer de nuages autour du stade, sous la piste -----------------------
  if (D.monument === 'karman' && o.nuages) {
    const N = o.nuages;
    N.chargerLesCumulus();
    let n = 0;
    for (let i = 0; i < 70; i++) {
      const im = N.cumulus(i % N.NB_CUMULUS);
      if (!im) { n++; continue; }
      const a = hasard() * Math.PI * 2, r = R1 + W + 30 + hasard() * 220;
      const larg = 40 + hasard() * 50;
      // une decoupe fait jusqu'a 90 m de large : au 200 et au 400 m, ou l'on court dans les virages, elle debordait
      // sur la piste, entre la camera et les coureurs (23/12/2026). Celles-la seulement reculent, derriere les tribunes.
      const rr = o.virages ? Math.max(r, R1 + W + 30 + larg / 2) : r;
      const x = (D0 + D1) / 2 + Math.cos(a) * rr * 1.3, y = -R1 + Math.sin(a) * rr;
      const s = decoupe({ im, w: im.naturalWidth, h: im.naturalHeight, ax: im.naturalWidth / 2, ay: im.naturalHeight * 0.75 }, larg, x, y, -6 - hasard() * 8, 0.95);
      ajoute(s);
    }
    if (n) manque++;
  }
  return manque;
}

/** DION (dion-3d.ts) : ses images — le tour d'horizon, les quatre dieux, la cite celeste —, puis son decor. Meme retour que
 *  construireLegende : combien d'images manquent encore. */
export function construireLeRempart(o: ContexteLegende): number {
  const imgs = (globalThis as any).SprinterImages, D = o.decors;
  const olympe = imgs ? imgs.image(OLYMPE_URL) : null;
  const dieux = D.dieuxSpectateurs('dion').map(d => { const im = imgs && imgs.image(d.url); return im ? { im, w: d.p.w, h: d.p.h, ax: d.p.ax, ay: d.p.ay } : null; });
  const animer = construireDion({ stade: o.stade, W: o.W, D0: o.D0, D1: o.D1, R: o.R1, hasard: o.hasard, dieux, olympe });
  if (o.animer) o.animer(animer);
  if (olympe) monumentDuStade = sommetDeDion(o.D1, o.W);
  return (olympe ? 0 : 1) + dieux.filter(d => !d).length;
}
