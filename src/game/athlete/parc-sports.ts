import { lettrage } from './affichage-ville';
import { illustrerParvis } from './parvis-illustre';
import { TRIBUNE_AMSALEM, bordTribune } from '../dimensions-amsalem';
import * as T from 'three';
import { chargeurGLTF } from '../chargeur-gltf';
import type { P2 } from './plan-ville';

// Les modèles de la course sont en Z vertical, la ville est en Y vertical.
export function batimentDuParc(parent: T.Object3D, type: 'halle' | 'tribune', x: number, z: number, angle: number) {
  const tribune = type === 'tribune';
  const g = new T.Group();
  g.position.set(x, 0.12, z);
  g.rotation.y = angle;
  parent.add(g);
  const h = tribune ? 9.5 : 10.2;
  const provisoire = new T.Mesh(
    new T.BoxGeometry(tribune ? TRIBUNE_AMSALEM.long : 105, h, tribune ? TRIBUNE_AMSALEM.prof : 58),
    new T.MeshStandardMaterial({ color: 0xc2cbd2 }),
  );
  provisoire.position.y = h / 2;
  g.add(provisoire);
  let actif = true;
  chargeurGLTF().load(
    import.meta.env.BASE_URL + 'modeles/' + (tribune ? 'amsalem/tribune.glb' : 'salle/exterieur.glb'),
    (gl) => {
      if (!actif) {
        liberer(gl.scene);
        return;
      }
      g.remove(provisoire);
      liberer(provisoire);
      gl.scene.rotation.x = -Math.PI / 2;
      if (tribune) gl.scene.scale.set(...TRIBUNE_AMSALEM.echelle);
      else gl.scene.scale.set(1.05, 1, 0.84);
      gl.scene.traverse((m) => {
        if (m instanceof T.Mesh) {
          m.receiveShadow = true;
          const mat = m.material;
          mat.roughness = 0.85;
          mat.metalness = 0.05;
          if (mat.emissive && mat.map) {
            mat.emissiveMap = mat.map;
            mat.emissive.setRGB(0.22, 0.22, 0.22);
          }
        }
      });
      g.add(gl.scene);
    },
    undefined,
    () => {
      /* conserver le volume à son emprise en cas d'échec du GLB */
    },
  );
  return {
    dispose() {
      actif = false;
      g.removeFromParent();
      liberer(g);
    },
  };
}

function liberer(g: T.Object3D) {
  g.traverse((o) => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
        m.dispose();
      }
    }
  });
}

export function amenagerParc(parent: T.Group, P: (a: number, n: number) => P2) {
  const [x, z] = P(0, 0),
    [x1, z1] = P(1, 0);
  const parc = new T.Group();
  parc.position.set(x, 0, z);
  parc.rotation.y = -Math.atan2(z1 - z, x1 - x);
  parent.add(parc);
  // Côtes en mètres, relevées sur le grand axe des deux terrains de la carte.
  const halle = batimentDuParc(parc, 'halle', -146, 87.5, 0);
  const pieces: { x: number; y: number; z: number; l: number; h: number; p: number; c: number }[] = [];
  const bloc = (x: number, y: number, z: number, l: number, h: number, p: number, c: number) =>
    pieces.push({ x, y, z, l, h, p, c });
  const blanc = 0xfaf8ee,
    gris = 0x65727a;
  // Un rez-de-chaussée à hauteur d'homme remplace le petit porche déformé
  // du maillage photographique. Le vitrage suit les deux côtés du sas.
  const metal = 0x233d61;
  // Deux ailes et un sas ouvert. Les parois masquent le fond du hall en vue oblique.
  for (const s of [-1,1]) {
    bloc(.15 + s*7.6,1.36,67.1,11.4,2.64,10.06,blanc);
    bloc(.15 + s*1.93,1.34,65,.09,2.55,5.9,0xc19063);
    // Bancs à l'intérieur et panneaux du couloir.
    bloc(.15+s*1.54,.56,65.2,.53,.085,3.8,0xa66534);
    for(const z of [63.6,65.2,66.8]) {
      bloc(.15+s*1.54,.34,z,.35,.47,.06,metal);
      bloc(.15+s*1.86,1.64,z,.06,1.02,1.1,metal);
      bloc(.15+s*1.81,1.64,z,.05,.92,1,0x498caa);
    }
    // Portes vitrées ouvertes à 64°, groom et poignées.
    const a=1.69*s+.15;
    for(const j of [0,1]) bloc(a-.5*s*j,1.27,62+j*1.14,.095,2.29,.095,metal);
    bloc(a-.55*s,1.14,62.94,.04,.48,.04,0xffdba8);
  }
  bloc(.15,1.37,70.15,3.82,2.65,4.14,0x26374a);
  bloc(.15,.077,64.57,3.82,.08,7.15,0xd7ae7a);
  for(let i=0;i<8;i++) bloc(.15,.119,61.25+i*.88,3.8,.005,.014,0x816552);
  bloc(.15,2.69,67.24,27.23,.26,10.36,blanc);
  for(const z of [62.46,64.1,65.74,67.38]) bloc(.15,2.52,z,1.28,.13,.31,0xfff0bd);
  // Dalle sous les gradins, contremarches et mur arrière.
  for(let r=0;r<8;r++) {
    const h=.369*r;
    bloc(.15,2.81+h/2,64.9+r*.677,27.12,h+.08,.69,0xb9b4a3);
    for(const j of [0,1]) bloc(.15,2.86+h+.1845*j,64.73+r*.677+.339*j,3.85,.19,.35,0xdbd6c6);
  }
  bloc(.15,4.1,71,27.12,2.85,2.6,0xc9c1ae);
  bloc(.15,5.92,72.1,27.2,.95,.16,metal);
  for(let j=-6;j<=6;j++) {
    bloc(.15+j*2.15,1.46,72.21,1.91,1.57,.11,metal);
    bloc(.15+j*2.15,1.46,72.28,1.78,1.45,.07,0x567b8d);
  }
  bloc(.15, 2.73, 63.72, 26.95, .19, 3.56, 0xd1d7d6);
  illustrerParvis(parc);
  // Poste de chronométrage vitré à côté des gradins, sur le talus.
  const tour=15.45;
  bloc(tour,4.14,67.25,3.8,2.76,3.54,blanc);
  bloc(tour,5.51,67.25,4.22,.25,3.93,metal);
  bloc(tour,6.58,67.25,3.76,2,3.55,0x294969);
  for (let j=-2;j<=2;j++) {
    bloc(tour+j*.74,6.73,65.45,.685,1.44,.09,0x60849d);
    bloc(tour+j*.74,7.31,65.393,.67,.085,.03,0x8db6ce);
  }
  bloc(tour,7.66,67.25,4.58,.26,4.09,blanc);
  for (let j=0;j<14;j++) {
    bloc(tour+1.94,3.11+.17*j,69.64-.26*j,.85,.11,.265,gris);
    bloc(tour+2.35,3.65+.17*j,69.64-.26*j,.043,1.09,.043,metal);
  }
  for(const s of [-1,1]) {
    const panneau=lettrage(parc,'VAL-DE-REUIL',6.9,.61,.15+9.16*s,2.77,61.78,'#165366','#fffbea');
    panneau.m.rotation.y=Math.PI;
    bloc(.15+9.16*s,2.77,61.88,6.98,.68,.18,metal);
  }
  // Le nom du stade reste distinct du panneau de partenaire suspendu au toit.
  const plaque = document.createElement('canvas');
  plaque.width = 1536; plaque.height = 96;
  const ctx = plaque.getContext('2d')!;
  ctx.fillStyle = '#132b50'; ctx.fillRect(0, 0, 1536, 96);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 68px Arial, sans-serif'; ctx.fillStyle = '#ffffff';
  ctx.fillText('STADE  BERNARD  AMSALEM', 768, 51);
  ctx.fillStyle = '#ee5252';
  for (const x of [38, 1253]) {
    for (let i = 0; i < 3; i++) ctx.fillRect(x, 32 + 14 * i, 245, 5);
  }
  const face = new T.CanvasTexture(plaque);
  face.colorSpace = T.SRGBColorSpace;
  face.anisotropy = 4;
  const enseigne = new T.Mesh(new T.PlaneGeometry(9.4,.75), new T.MeshBasicMaterial({map:face}));
  enseigne.rotation.y = Math.PI;
  enseigne.position.set(.15, 2.79, 60.99);
  parc.add(enseigne);
  bloc(.15, 2.79, 61.04, 9.42, .76, .09, metal);
  for (let i = -4; i <= 4; i++) bloc(.15 + i, 2.61, 61.54, .06, .08, 1.15, metal);
  // Huit rangées de coques, séparées par les escaliers du modèle.
  // Les assises, les dossiers et les marches partagent un lot instancié.
  for (let r = 0; r < 8; r++) {
    const n = 64.9 + r * .677, y = 2.84 + r * .369;
    for (const s of [-1, 1]) {
      for (const [debut, nombre] of [[2.2, 14], [11.18, 3]]) {
        const largeur = .51 * nombre;
        bloc(.15 + s * (debut + largeur / 2), y - .22, n, largeur, .44, .7, 0x858985);
        for (let i = 0; i < nombre; i++) {
          const a = .15 + s * (debut + (i + .5) * .51);
          bloc(a, y + .17, n, .34, .34, .24, 0x8e2229);
          bloc(a, y + .35, n, .46, .08, .39, 0xd22738);
          bloc(a, y + .544, n + .165, .452, .355, .07, (i + 2 * r) % 4 ? 0xe32334 : 0xf0434c);
        }
      }
      for (let j = 0; j < 2; j++) {
        bloc(.15 + s * 10.245, y - .23 + j * .1845, n - .17 + j * .339, 1.78, .45, .352, 0xc8cac5);
      }
    }
  }
  // Remplissage ajouré du garde-corps, des deux côtés de l'allée centrale.
  for (const s of [-1, 1]) {
    bloc(s * 7.72 + .15, 3.60, 64.39, 11.6, .052, .06, gris);
    bloc(s * 7.72 + .15, 3.23, 64.39, 11.6, .028, .04, gris);
    for (let i = 0; i <= 8; i++) bloc(s * (1.92 + i * 1.45) + .15, 3.19, 64.39, .05, .86, .05, gris);
  }
  // Deux buts, garde-corps et lignes de projecteurs aux extrémités des lignes droites.
  for (const s of [-1, 1]) {
    for (const cote of [-1, 1]) {
      bloc(52.5 * s, 1.34, 3.66 * cote, 0.13, 2.44, 0.13, blanc);
      const a = s * 43,
        n = cote > 0 ? 51 : -64;
      bloc(a, 11, n, 0.34, 22, 0.34, gris);
      bloc(a, 22, n, 4, 2, 0.52, gris);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 2; j++) bloc(a - 1.6 + i * 0.8, 21.53 + j * 0.96, n - 0.31 * cote, 0.67, 0.82, 0.16, blanc);
    }
    bloc(52.5 * s, 2.56, 0, 0.13, 0.13, 7.44, blanc);
    // Les deux accès engazonnés à la tribune.
    for (let i = 0; i < 36; i++) {
      const h = 3.1 * (1 - i / 36);
      bloc(0.15 + s * (bordTribune - 3.1 + i * 0.51), h / 2, 68, 0.53, h, 9, 0x78a657);
      bloc(0.15 + s * (bordTribune - 3.1 + i * 0.51), h + 0.08, 69, 0.53, 0.16, 1.8, 0xbeb9ac);
    }
    bloc(s * 25, 1.04, 48, 44, 0.08, 0.08, 0x26373e);
    bloc(s * 3, .58, 48, .07, .99, .07, 0x26373e);
    if (s < 0) bloc(0, 1.04, -62, 94, 0.08, 0.08, 0x26373e);
    for (let i = -46; i <= 46; i += 2) if (s < 0 || Math.abs(i) > 2) bloc(i, 0.58, s > 0 ? 48 : -62, 0.064, 0.99, 0.064, 0x26373e);
  }
  // Filets des deux terrains, piquets et fanions de corner.
  for(const [centre,n,longueur] of [[0,0,52.5],[78,132,53]])for(const s of [-1,1]){
    const a=centre+s*longueur;
    for(const t of [-1,1]){
      bloc(a,.91,n+t*34,.046,1.56,.046,blanc);
      bloc(a+.18*s,1.56,n+t*34,.36,.25,.034,0xffa429);
      bloc(a+1.72*s,1.31,n+t*3.66,.054,2.38,.054,gris);
      for(let j=0;j<=12;j++)bloc(a+.86*s,.14+j*.2,n+t*3.66,1.72,.016,.018,blanc);
    }
    for(let j=0;j<=36;j++){
      const v=n+(j-18)*7.32/36;
      bloc(a+1.72*s,1.34,v,.016,2.4,.016,blanc);
      bloc(a+.86*s,2.54,v,1.72,.016,.016,blanc);
    }
    for(let j=0;j<=12;j++)bloc(a+1.72*s,.14+j*.2,n,.017,.017,7.32,blanc);
  }
  // Terrain annexe, derrière la tribune.
  const annexe = 132;
  bloc(78, 0.115, annexe, 115, 0.04, 71, 0x457a58);

  for (const s of [-1, 1]) {
    bloc(78, 0.16, annexe + s * 34, 106, 0.035, 0.15, blanc);
    bloc(78 + s * 53, 0.16, annexe, 0.15, 0.035, 68, blanc);
    for (const t of [-1, 1]) {
      bloc(78 + s * 53, 1.34, annexe + 3.66 * t, 0.13, 2.44, 0.13, blanc);
      bloc(78 + s * 44.75, 0.16, annexe + 20.16 * t, 16.5, 0.035, 0.15, blanc);
    }
    bloc(78 + s * 53, 2.56, annexe, 0.14, 0.14, 7.44, blanc);
    bloc(78 + s * 36.5, 0.16, annexe, 0.16, 0.035, 40.32, blanc);
  }
  bloc(78, 0.16, annexe, 0.15, 0.035, 68, blanc);
  const cercle = new T.Mesh(new T.RingGeometry(9.07, 9.23, 64), new T.MeshBasicMaterial({ color: blanc }));
  cercle.rotation.x = -Math.PI / 2;
  cercle.position.set(78, 0.17, annexe);
  parc.add(cercle);
  // Les deux courts de la Voie Lactée et le skatepark derrière la tribune.
  const local = (u: number, v: number): P2 => [
    (u - x) * Math.cos(parc.rotation.y) - (v - z) * Math.sin(parc.rotation.y),
    (v - z) * Math.cos(parc.rotation.y) + (u - x) * Math.sin(parc.rotation.y),
  ];
  const [a0, n0] = local(-1056, -115);
  for (const k of [-1, 1]) {
    const n = n0 + 8.8 * k;
    bloc(a0, 0.115, n, 34, 0.08, 17, 0xbe6544);
    bloc(a0,.159,n,23.77,.006,10.97,0xd4754b);
    bloc(a0,.171,n,12.8,.01,.068,blanc);
    for(let j=0;j<9;j++)bloc(a0,.22+j*.1,n,.02,.018,13,0x273446);
    for(let j=-54;j<=54;j++)bloc(a0,.65,n+j*.12,.02,.94,.014,0x273446);
    bloc(a0,1.11,n,.054,.067,13.07,blanc);
    for(const t of [-1,1]){
      bloc(a0,.7,n+6.49*t,.11,1.13,.11,0x21403c);
      bloc(a0,.17,n+t*4.115,23.77,.019,.062,blanc);
    }
    for (const t of [-1, 1]) {
      bloc(a0, 0.17, n + t * 5.49, 23.77, 0.02, 0.1, blanc);
      bloc(a0 + t * 11.88, 0.17, n, 0.1, 0.02, 11, blanc);
      bloc(a0 + t * 6.4, 0.17, n, 0.1, 0.02, 8.23, blanc);
    }
  }
  const [sk, nk] = local(-1078, 161);
  const piste = new T.Mesh(new T.CylinderGeometry(1, 1, 0.22, 18), new T.MeshStandardMaterial({ color: 0xd9d5c9 }));
  piste.scale.set(15, 1, 23);
  piste.position.set(sk, 0.03, nk);
  parc.add(piste);
  for (const u of [-1, 1]) {
    const rampe = new T.Mesh(new T.BoxGeometry(6, 0.4, 10), new T.MeshStandardMaterial({ color: 0xbbc5c6 }));
    rampe.position.set(sk + 9 * u, 0.94, nk);
    rampe.rotation.z = u * 0.29;
    parc.add(rampe);
    bloc(sk+11.85*u,1.98,nk,.16,.12,10.08,0x345169);
    bloc(sk+11.84*u,1.05,nk,.19,1.73,9.98,0x227f85);
    for(let j=0;j<12;j++) {
      const h=.14+j*.148;
      bloc(sk+(6.36+j*.476)*u,.14+h/2,nk,.49,h,9.98,j%3?0x345169:0x50c4ad);
    }
  }
  for(const z of [-3,0,3])bloc(sk,.41,nk+z,.09,.55,.09,gris);
  bloc(sk, 0.67, nk, 0.1, 0.1, 7, gris);
  // Accès du Parc des sports et parking nord, relevé sur l'orthophoto IGN.
  const parking = new T.Group();
  parking.position.set(-963, 0.1, -26);
  parking.rotation.y = -0.17;
  parent.add(parking);
  const sol = new T.Mesh(new T.BoxGeometry(83, 0.055, 26), new T.MeshStandardMaterial({ color: 0x78797e }));
  parking.add(sol);
  const lignes = new T.InstancedMesh(
    new T.BoxGeometry(0.09, 0.02, 5),
    new T.MeshStandardMaterial({ color: blanc }),
    96,
  );
  for (let i = 0; i < 96; i++)
    lignes.setMatrixAt(
      i,
      new T.Matrix4().makeTranslation(((i % 32) - 15.5) * 2.52, 0.045, [-9, -3.6, 9][Math.floor(i / 32)]),
    );
  parking.add(lignes);
  // Haie basse derrière les sautoirs, tapis et montants.
  bloc(0, 0.82, -66, 104, 1.6, 1.8, 0x39744b);
  for (const a of [-20, 36]) {
    bloc(a, 0.5, -58.76, 5.8, 0.72, 4.5, 0x398bd6);
    for (const t of [-1, 1]) bloc(a, 2.7, -58.76 + t * 2.35, 0.105, 5.4, 0.105, blanc);
  }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshStandardMaterial(), pieces.length);
  pieces.forEach(({ x, y, z, l, h, p, c }, i) => {
    mesh.setMatrixAt(i, new T.Matrix4().makeScale(l, h, p).setPosition(x, y, z));
    mesh.setColorAt(i, new T.Color(c));
  });
  mesh.receiveShadow = true;
  parc.add(mesh);
  return () => {
    halle.dispose();
  };
}
