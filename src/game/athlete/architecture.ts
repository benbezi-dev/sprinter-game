import { jalonner, type RepereRue, plateaux, type Devanture } from './rues-3d';
import { quartiers, type Facade } from './quartiers-3d';
import { PERRON } from './sol-ville';
import { RAME, AXE_RAIL, RETENUES } from './balades';
import { jardinSportif } from './jardin-3d';
import * as T from 'three';
import {
  ASTROLABE,
  PASSERELLE,
  PROJECTEURS,
  surDalle,
  AXE_LOUVIERS,
  PORCHE,
  parvis,
  ANGLE_ARSENAL,
  COQUES,
  BANCS_ARSENAL,
  SCULPTURE,
} from './rolival';
import { type Donnees, type P2, type EntreeVille, type Lieu, aire } from './plan-ville';
import { AffichageVille, ecran, lettrage } from './affichage-ville';

const blanc = '#faf7ec',
  acier = '#3a4651',
  alu = '#b7c8d1',
  vitre = '#396178',
  bleu = '#295489',
  bois = '#ba804e';
type Batiment = Donnees['batiments'][number];
export function edifice(b: Batiment) {
  if (b.a === 'townhall') return 'mairie';
  if (b.t === 'train_station') return 'gare';
  if (b.n === 'Complexe Bernard Lacoste') return 'lacoste';
  if (b.n === 'Salle de gymnastique sportive') return 'gymnique';
  if (b.t === 'sports_hall' && b.p[0][0] < -1000) return 'annexe';
  if (b.n?.includes('Jesse Owens')) return 'halle';
  if (b.n?.includes('Alice Milliat')) return 'piscine';
  if (b.n?.includes('Arsenal')) return 'arsenal';
  if (b.n?.includes('Chalands')) return 'chalands';
  if (b.na === 'Tribune' && b.p[0][0] < -1000) return 'tribune';
  return null;
}
// Un lot de volumes par secteur. Seules les inscriptions et les surfaces
// vitrées transparentes ont besoin de matériaux individuels.
export function architecture(monde: T.Group, d: Donnees, local: boolean, entrees: Partial<Record<Lieu,EntreeVille>>, portes: Record<Lieu,P2>, facades: Facade[], massifs:[number,number,number,number][],devantures:Devanture[],reperes:RepereRue[]) {
  const lots = new Map<string, [T.Matrix4, string][]>();
  function bloc(g: T.Group, x: number, y: number, z: number, w: number, h: number, p: number, c: string) {
    const m = new T.Matrix4().makeScale(w, h, p).setPosition(x, y, z);
    g.updateMatrix();
    m.premultiply(g.matrix);
    ajouter(m, c);
  }
  function ajouter(m: T.Matrix4, c: string) {
    const k = Math.floor(m.elements[12] / 95) + ',' + Math.floor(m.elements[14] / 95);
    if (!lots.has(k)) lots.set(k, []);
    lots.get(k)!.push([m, c]);
  }
  // Appliquer les inclinaisons avant le regroupement par secteur.
  function poutre(g: T.Group, a: T.Vector3, b: T.Vector3, section: number, c: string) {
    const dir = b.clone().sub(a);
    const m = new T.Matrix4().compose(
      a.clone().lerp(b, 0.5),
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize()),
      new T.Vector3(section, dir.length() + 0.018, section),
    );
    g.updateMatrix();
    m.premultiply(g.matrix);
    ajouter(m, c);
  }
  function repere(x: number, z: number, a = 0) {
    const g = new T.Group();
    g.position.set(x, 0, z);
    g.rotation.y = a;
    monde.add(g);
    return g;
  }
  function cadre(g: T.Group, x: number, y: number, w: number, h: number, n: number, lignes: number, decalage = 0) {
    bloc(g, x, y, decalage + 0.045, w, h, 0.11, vitre);
    for (let i = 0; i <= n; i++) bloc(g, x - w / 2 + (w * i) / n, y, decalage + 0.13, 0.077, h, 0.095, alu);
    for (let i = 0; i <= lignes; i++) bloc(g, x, y - h / 2 + (h * i) / lignes, decalage + 0.14, w, 0.088, 0.12, blanc);
    for (let i = 0; i < n; i += 3)
      bloc(g, x - w / 2 + ((i + 0.5) * w) / n, y, decalage + 0.109, w / n - 0.1, h, 0.013, '#52778c');
  }

  plateaux(monde,bloc);
  jalonner(monde,bloc,reperes);
  quartiers(monde,d,facades,bloc,repere,massifs,devantures);
  // Entrées du jeu sur les murs du bâti cartographié. Les volumes partagent
  // les lots de la rue, y compris les garde-corps et les boîtes aux lettres.
  for (const [lieu, {mur,angle,nom,residence}] of Object.entries(entrees)) {
    const g=repere(...mur,angle);
    const ton=residence ? '#18565b' : lieu==='kine' ? '#15796c' : lieu==='livraison' ? '#a34032' : '#234960';
    bloc(g,0,1.42,.09,3.55,2.77,.25,ton);
    cadre(g,0,1.34,2.32,2.38,4,1,.21);
    for(const s of [-1,1]) {
      bloc(g,s*.1,1.21,.406,.042,.65,.056,'#ffc471');
      bloc(g,s*1.52,1.41,.22,.33,2.7,.26,bois);
      bloc(g,s*1.52,2.06,.39,.11,.44,.085,'#fff2bc');
    }
    bloc(g,0,2.9,.61,3.86,.19,1.48,ton);
    bloc(g,0,2.78,.74,3.66,.08,1.15,'#edc68d');
    bloc(g,...PERRON,'#cebfaa');
    lettrage(g,nom,3.6,.48,0,2.97,1.365,ton);
    bloc(g,1.24,1.34,.38,.2,.34,.06,acier);
    for(let i=0;i<4;i++)bloc(g,1.24,1.24+i*.055,.417,.105,.021,.01,blanc);
    if (!residence) continue;
    for (const s of [-1,1]) {
      for(let etage=0;etage<3;etage++) {
        const x=s*5, y=3.22+etage*3.04;
        cadre(g,x,y+1.16,4.24,2.21,4,1,.045);
        bloc(g,x,y,.68,5.25,.19,1.53,blanc);
        bloc(g,x,y+1.08,1.38,5.26,.08,.09,ton);
        for(let i=-9;i<=9;i++) bloc(g,x+i*.28,y+.57,1.38,.038,1,.038,ton);
        for(const c of [-1,1]) bloc(g,x+c*2.59,y+.59,.69,.085,1.05,1.47,ton);
        bloc(g,x+s*1.3,y+.32,1,1.42,.42,.48,'#bb5d42');
        for(let i=-2;i<=2;i++)bloc(g,x+s*1.3+i*.28,y+.58,1,.29,.45+.18*Math.cos(i+etage),.38,'#486f38');
      }
      bloc(g,s*2.72,.35,.64,1.4,.52,.76,'#aa654c');
      bloc(g,s*2.72,.82,.64,1.32,.55,.69,'#527947');
    }
    for (let i=0;i<13;i++)bloc(g,(i-6)*.24,7.61,.14,.12,8.94,.26,bois);
    for (let i=0;i<3;i++)cadre(g,0,4.5+3*i,1.69,1.98,2,1,.25);
    bloc(g,0,12.49,.21,18.9,.25,.55,ton);
  }
  // Pour les départs de sentiers, conserver le paysage et matérialiser le départ.
  for(const [lieu,texte] of [['cote','Forêt de Bord'],['parc','Parc de Sztum'],['jardin','Jardin sportif'],['sentiers','Sentiers']] as const){
    const [x,z]=portes[lieu], g=repere(x+1.6,z-1.6,.15);
    for(const dx of [-.84,.84])bloc(g,dx,.97,0,.13,1.94,.13,'#815637');
    bloc(g,0,1.64,0,2.08,.72,.15,'#805435');
    lettrage(g,texte,1.99,.6,0,1.64,.09,'#144d3e','#fbefce');
    bloc(g,0,2.05,0,2.22,.11,.41,'#533627');
  }

  // Les coques de l’Arsenal montent du foyer vers la grande salle.
  // Références de volume : dUCKS scéno et vues depuis la chaussée de Léry.
  function arsenal() {
    const g = repere(...parvis(0, 0), ANGLE_ARSENAL),
      rouge = '#b72a35',
      fonce = '#373237';

    // Les lames suivent la courbure du toit côté nord, les tympans
    // translucides font face à la chaussée.
    for (const [a, b, z, h, profondeur] of COQUES) {
      const bord = (y: number) => a + 3.1 * Math.pow(Math.max(0, y / h - 0.42) / 0.58, 2);
      const forme = new T.Shape();
      forme.moveTo(b, 0);
      forme.lineTo(a, 0);
      for (let j = 1; j <= 18; j++) forme.lineTo(bord((h * j) / 18), (h * j) / 18);
      forme.lineTo(b, h);
      forme.closePath();
      const mesh = new T.Mesh(new T.ExtrudeGeometry(forme, { depth: z - profondeur, bevelEnabled: false }), [
        new T.MeshStandardMaterial({ color: '#e4e6df' }),
        new T.MeshStandardMaterial({ color: fonce }),
      ]);
      mesh.position.z = profondeur;
      mesh.castShadow = mesh.receiveShadow = true;
      g.add(mesh);
      for (let j = 0; j < h; j += 0.145)
        bloc(
          g,
          bord(j) - 0.092,
          j + 0.06,
          (z + profondeur) / 2,
          0.15,
          0.088,
          z - profondeur,
          j % 1 < 0.5 ? '#846c5b' : '#705c4e',
        );
      for (const depth of [z, profondeur])
        for (let n = 0; n < 12; n++) {
          const point = (i: number) => new T.Vector3(bord((h * i) / 12) - 0.19, (h * i) / 12, depth);
          poutre(g, point(n), point(n + 1), 0.23, '#4e4b46');
        }
      for (const y of [2.65, 6, 11, h - 0.22])
        if (y < h) {
          const debut = bord(y) + 0.02;
          bloc(g, (debut + b) / 2, y, z, b - debut, 0.132, 0.12, acier);
        }
    }
    // Angle vitré surmonté du volume rouge en porte-à-faux.
    const cote = repere(...parvis(5.5, 2), ANGLE_ARSENAL);
    cadre(cote, 0, 1.37, 10.8, 2.55, 7, 1);
    bloc(g, 7, 8.75, 2.24, 7.98, 12.15, 1.38, rouge);
    for (let i = 0; i < 24; i++) bloc(g, 3.15 + i * 0.335, 8.75, 2.96, 0.053, 12.15, 0.048, '#812a32');
    bloc(g, 8.16, 6.6, -40, 1.1, 13.2, 28, '#90212e');
    for (const [x, z] of [
      [-16.8, -6.2],
      [-3.4, 0.74],
    ]) {
      bloc(g, x, 1.88, z, 4.4, 3.76, 1.64, rouge);
      cadre(g, x, 1.53, 3.25, 2.96, 4, 1, z + 0.84);
      bloc(g, x, 3.35, z + 1, 4.4, 0.64, 0.56, rouge);
    }
    const signal = repere(...parvis(-9.45, -1.45), ANGLE_ARSENAL - Math.PI / 2);
    const banderole = ecran(
      signal,
      1.96,
      5.2,
      0,
      5.82,
      0.01,
      (c, w, h) => {
        c.fillStyle = rouge;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#fff';
        c.translate(w / 2, h / 2);
        c.rotate(-Math.PI / 2);
        c.textAlign = 'center';
        c.font = 'bold 106px system-ui';
        c.fillText('L’ARSENAL', 0, 38, h * 0.88);
      },
      256,
    );
    banderole.m.castShadow = false;
    bloc(g, 1, 6.51, -40, 13, 13, 31, '#862a33');
    // Bois ajouré sur les pignons, dégagement des deux portes.
    for (const [a, b, z, h] of [
      [-26, -20, -14, 5.1],
      [-14, -9, -3, 9],
      [-9, -5.7, 0, 12],
      [0, 2.95, 2, 15],
    ]) {
      for (let y = 0.12; y < h - 0.25; y += 0.154) {
        const bord = a + 3.1 * Math.pow(Math.max(0, y / h - 0.42) / 0.58, 2);
        if (b - bord > 0.1) bloc(g, (bord + b) / 2, y, z + 0.13, b - bord, 0.109, 0.13, '#665244');
      }
    }
    bloc(g, -7, 0.025, -4, 42, 0.066, 32, '#c7b498');
    for (let i = -27; i <= 13; i += 1.95) bloc(g, i, 0.063, -4, 0.54, 0.008, 32, '#e1dbcd');
    for (const x of BANCS_ARSENAL) {
      bloc(g, x, 0.32, 6, 0.64, 0.55, 3, '#c6c2bf');
      for (let k = 0; k < 4; k++) bloc(g, x, 0.23 + k * 0.105, 6, 0.68, 0.093, 2.78, '#826755');
    }
    // Structure rouge à facettes sur l’esplanade.
    const sculpture = repere(...SCULPTURE, ANGLE_ARSENAL);
    for (let i = 0; i < 4; i++) {
      const point = (n: number) => {
        const angle = ((n + 0.5) * Math.PI) / 3,
          r = 1.44 * Math.cos(angle),
          t = i * 0.78;
        return new T.Vector3(
          r * Math.cos(t) + 0.24 * Math.sin(angle * 2),
          1.6 + 1.43 * Math.sin(angle),
          r * Math.sin(t) + 0.27 * Math.sin(angle),
        );
      };
      for (let j = 0; j < 6; j++) poutre(sculpture, point(j), point(j + 1), 0.119, i % 2 ? '#ee4830' : '#b0221b');
    }
    for (const x of [-23, 8]) {
      bloc(g, x, 4.5, 10, 0.12, 9, 0.12, acier);
      for (let i = 0; i < 5; i++) {
        const dx = (i % 2 ? 1 : -1) * 0.52,
          y = 7 + i * 0.47;
        poutre(g, new T.Vector3(x, y - 0.5, 10), new T.Vector3(x + dx, y, 10), 0.075, acier);
        bloc(g, x + dx, y, 10, 0.32, 0.15, 0.4, acier);
      }
    }
    for (let x = -15; x < 10; x += 0.32) {
      bloc(g, x, 0.21, 11.7, 0.35, 0.37, 0.57, '#486f28');
      bloc(g, x, 0.42 + 0.09 * Math.sin(x * 5), 11.7 + 0.17 * Math.sin(x * 13), 0.16, 0.19, 0.15, '#ed3d48');
    }
  }
  jardinSportif(repere, bloc, poutre);

  // Rame régionale à quai. Les vitrages, portes et bogies sont regroupés
  // avec les bâtiments du secteur pour limiter le coût sur mobile.
  const rame = repere(...RAME, AXE_RAIL);
  for (let i = -1; i <= 1; i++) {
    const x = 20 * i;
    bloc(rame, x, 2.25, 0, 19.72, 2.95, 2.9, '#e1e7eb');
    bloc(rame, x, 3.78, 0, 19.6, 0.26, 2.53, acier);
    bloc(rame, x, 2.65, 0, 19.79, 1.35, 2.93, '#132832');
    for (const sens of [-1, 1]) {
      bloc(rame, x + sens * 6.7, 0.57, 0, 3.1, 0.69, 2.2, '#212634');
      bloc(rame, x, 1.24, sens * 1.47, 19.7, 0.81, 0.06, '#2367a5');
      for (let j = -4; j <= 4; j++) {
        const porte = Math.abs(j) === 3;
        bloc(rame, x + j * 2.08, porte ? 2.05 : 2.63, sens * 1.5, 1.73, porte ? 2.55 : 1, 0.06, porte ? '#c13943' : '#375a70');
        if (porte) for (const d of [-0.38, 0.38]) bloc(rame, x + j * 2.08 + d, 2.6, sens * 1.55, 0.55, 1.04, 0.055, '#153447');
      }
    }
    if (i) {
      bloc(rame, x + i * 9.95, 1.67, 0, 0.65, 1.94, 2.76, '#205791');
      bloc(rame, x + i * 9.99, 2.85, 0, 0.55, 1.32, 2.43, '#152936');
      for (const z of [-0.91, 0.91]) bloc(rame, x + 10.3 * i, 1.9, z, 0.09, 0.21, 0.41, blanc);
    }
  }
  // Quai latéral, bande de vigilance et abri le long de la rame.
  bloc(rame, -8, .075, -3.72, 81, .11, 4.12, '#a9a69e');
  bloc(rame, -8, .139, -2.29, 81, .016, .24, '#f2d879');
  for (const x of [-23,-17,-11,-5,1]) {
    bloc(rame,x,1.66,-5.22,.13,3.18,.16,acier);
    bloc(rame,x,3.14,-4,.12,.19,3.27,acier);
  }
  bloc(rame,-11,3.31,-4,25,.18,3.44,'#8399a2');
  bloc(rame,-8,2.38,-5.22,5.84,.85,.14,bleu);
  lettrage(rame,'Val-de-Reuil',5.81,.81,-8,2.38,-5.13,'#152c50');
  // Roseaux et touffes en bordure des retenues, hors du chemin praticable.
  for (const rive of RETENUES) for (let i = 0; i < rive.length; i += 2) {
    const touffe = repere(...rive[i], i);
    for (let j = -4; j <= 4; j++) {
      const h = 0.48 + 0.24 * Math.sin(i + j * 17);
      bloc(touffe, j * 0.11, h / 2, Math.sin(j) * 0.17, 0.053, h, 0.055, j % 3 ? '#577241' : '#ac943b');
    }
  }
  for (const b of d.batiments) {
    const type = edifice(b),
      p = b.p,
      sg = aire(p) > 0 ? 1 : -1;
    if (type === 'tribune' || type === 'halle') continue; // parc-sports.ts
    if (type === 'arsenal') {
      arsenal();
      continue;
    }
    const logement =
      (b.u === 'Résidentiel' || b.t === 'apartments') &&
      (surDalle(...p[0]) || Math.hypot(p[0][0] + 155, p[0][1] + 48) < 128);
    if (!type && !logement) continue;
    const h = b.h;
    // Verrière longitudinale et bandes claires sur les couvertures du complexe.
    if (type === 'gymnique') {
      const toit = repere(-1033.48, -76.03, Math.PI / 6);
      for (let j=-2;j<=2;j++) {
        bloc(toit, 10.1*j,h+.22,0,9.85,.44,3.8,'#e1ddc2');
        for (const z of [-10,10]) bloc(toit,10.1*j,h+.2,z,.86,.4,.86,blanc);
      }
    }
    if (type === 'lacoste') {
      const toit = repere(-1010.4,-140.6,Math.PI/6);
      bloc(toit,0,h+.1,0,35,.2,36,'#374055');
      for (let j=-2;j<=2;j++) bloc(toit,0,h+.24,j*7.2,34.8,.18,2.4,'#a1bdd0');
    }
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i],
        [u, v] = p[(i + 1) % p.length],
        L = Math.hypot(u - x, v - z);
      if (L < 0.25) continue;
      const a = Math.atan2((v - z) * sg, (x - u) * sg);
      if (!type) {
        if (L < 9 || h < 5.5) continue;
        const g = repere((x + u) / 2, (z + v) / 2, a),
          n = Math.max(1, Math.round(h / 3.1)),
          bay = Math.max(1, Math.round(L / 4)),
          w = L / bay;
        const accent =
          Math.hypot(p[0][0] + 116, p[0][1] - 70) < 52
            ? '#493f40'
            : ['#a7bac3', '#93aab7', '#c2cacc', '#a5b6b1'][Math.floor(Math.abs(p[0][0])) % 4];
        for (let j = 0; j < bay; j += 3) {
          const X = -L / 2 + (j + 0.5) * w;
          for (let k = 1; k < n; k++) {
            const y = (k * h) / n;
            bloc(g, X, y, 0.43, w * 0.94, 0.19, 1, blanc);
            bloc(g, X, y + 0.49, 0.883, w * 0.93, 0.76, 0.078, accent);
            bloc(g, X, y + 0.98, 0.89, w * 0.95, 0.055, 0.085, acier);
            for (const t of [-1, 1]) bloc(g, X + t * w * 0.457, y + 0.52, 0.45, 0.065, 1, 0.92, accent);
          }
        }
        if (h > 9) bloc(g, 0, h - 0.19, 0.06, L, 0.3, 0.28, accent);
        continue;
      }
      const g = repere((x + u) / 2, (z + v) / 2, a);
      bloc(g, 0, h / 2, -0.08, L, h, 0.16, alu);
      if (type === 'gymnique' || type === 'lacoste' || type === 'annexe') {
        bloc(g,0,h-.19,.06,L,.46,.38,acier);
        bloc(g,0,1.52,.04,L,3,.18,'#8a9498');
        if (L>8) {
          cadre(g,0,h-1.6,L-.55,1.62,Math.ceil(L/2.5),1,.1);
          for(let j=2;j<L;j+=4) bloc(g,j-L/2,h/2,.22,.21,h,.23,blanc);
          cadre(g,0,1.45,4.6,2.9,4,1,.26);
          bloc(g,0,3.1,.95,6,.22,2.1,acier);
        }
      } else if (type === 'mairie') {
        cadre(g, 0, h / 2, L, h, Math.max(1, Math.round(L / 2.1)), 8);
        if (L > 20) {
          bloc(g, 0, 5.1, 0.19, 10.2, 9.3, 0.28, '#a5a9ac');
          for (const x of [-8, -5.7, 5.7, 8]) {
            const z = Math.abs(x) === 8 ? 6 : 3;
            bloc(g, x, 2.42, z, 0.088, 4.8, 0.088, acier);
            bloc(g, x, 4.94, z, 0.96, 0.111, 0.96, acier);
            bloc(g, x, 4.84, z, 0.58, 0.15, 0.58, '#f3d9ac');
            for (const t of [-1, 1])
              poutre(g, new T.Vector3(x, 4.05, z), new T.Vector3(x + t * 0.42, 4.96, z), 0.048, acier);
          }
          lettrage(g, 'M A I R I E', 6.9, 1.32, -0.8, 8.35, 0.35, '#9b9fa3', '#deffff');
          for (let j = -1; j < 2; j++) cadre(g, 2.95 * j, 6.12, 2.22, 1.04, 2, 1, 0.34);
          cadre(g, 0, 2.18, 7.8, 4.24, 6, 3, 0.34);
          bloc(g, 0, 3.8, 0.76, 9.1, 1.1, 1.5, blanc);
          for (const q of [-1, 1]) bloc(g, q * 4.38, 1.73, 0.92, 0.35, 3.44, 1.3, blanc);
          lettrage(g, 'VAL-DE-REUIL', 4.6, 0.59, 0, 3.77, 1.53, '#f3f5f2', '#295972');
          for (const x of [-3.6, 3.6]) {
            bloc(g, x, 2.84, 0.49, 0.09, 4.76, 0.11, blanc);
            for (let k = 0; k < 3; k++)
              bloc(g, x - 0.39 + 0.39 * k, 4.93, 0.51, 0.39, 1.03, 0.05, [bleu, blanc, '#d33946'][k]);
          }
          for (const t of [-1, 1]) {
            const r = new T.Mesh(
              new T.BoxGeometry(0.37, 1.57, 0.14),
              new T.MeshStandardMaterial({ color: t === 1 ? '#83c83e' : '#27adbf' }),
            );
            r.position.set(3.96 + 0.38 * t, 8.33, 0.45);
            r.rotation.z = -t * 0.59;
            g.add(r);
          }
        }
      } else if (type === 'gare' && i === 0 && p[0][0] < 970) {
        // Galerie vitrée, brise-soleil bois et cage extérieure de l’ascenseur.
        cadre(g, -3.35, 5.06, 18.55, 10, 12, 4, 0.1);
        for (let x = -12.34; x < 5.9; x += 1.55) bloc(g, x, 6.44, 0.55, 0.137, 7.86, 0.42, '#9b633a');
        for (let y = 2.66; y < 10.4; y += 0.35) bloc(g, -3.28, y, 0.71, 18.73, 0.091, 0.18, '#c18a56');
        bloc(g, 4.27, 5.39, 0.69, 2.94, 10.78, 1.55, acier);
        cadre(g, 4.27, 5.34, 2.68, 10.6, 2, 7, 1.47);
        for (const x of [2.9, 5.64]) bloc(g, x, 5.37, 1.62, 0.16, 10.8, 0.24, alu);
        bloc(g, 9.17, 5.03, 0.14, 6.83, 10.02, 0.52, '#a25d46');
        for (let i = 0; i < 25; i++)
          bloc(g, 12.42 - i * 0.226, 0.086 * i, 0.97, 0.245, 0.172 * (i + 1), 1.36, '#dcd7ca');
        poutre(g, new T.Vector3(12.54, 0.79, 1.68), new T.Vector3(6.88, 5.02, 1.68), 0.98, blanc);
        bloc(g, 6.44, 4.78, 1.05, 1.8, 1.11, 1.89, blanc);
        const lettres = ecran(
          g,
          13.4,
          1.13,
          -5,
          9,
          1,
          (c, w, h) => {
            c.fillStyle = '#fff';
            c.font = 'bold 43px system-ui';
            c.textAlign = 'center';
            c.fillText('G A R E   D E   V A L - D E - R E U I L', w / 2, h * 0.75, w - 4);
          },
          768,
        );
        lettres.m.material.transparent = true;
      } else if (type === 'gare') {
        bloc(g, 0, h - 0.65, 0.1, L, 1.4, 0.51, '#445868');
        if (L > 4) cadre(g, 0, h * 0.4, L - 0.42, h * 0.77, Math.ceil(L / 2), 3);
        if (L > 12) {
          bloc(g, 0, 3.21, 0.68, L, 0.19, 1.52, blanc);
          lettrage(g, 'Val-de-Reuil', Math.min(9, L * 0.74), 1.35, 0, 3.9, 1.42, '#122c5a');
        }
      } else if (type === 'chalands' && i === 0) {
        // La marquise du cinéma, côté place des Chalands, sur la galerie basse.
        const facade = repere(92,30,a);
        bloc(facade,0,2.04,0,17.4,4.08,1.8,'#202831');
        cadre(facade,0,1.57,6,3,6,1,.92);
        bloc(facade,0,3.46,1.3,18,.3,2.4,'#de423b');
        bloc(facade,0,4.28,.6,17.7,1.5,1.5,'#182633');
        lettrage(facade,'CINÉMA    LES ARCADES',15,1.3,0,4.31,1.37,'#182633','#fff6da');
        for (let x=-8.5;x<=8.5;x+=.5) bloc(facade,x,3.48,2.52,.092,.092,.05,'#fff2a1');
        for(const [x,titre,couleur] of [[-6,'COULOIR  8','#be403a'],[-4.15,'L’EURE','#0c7390'],[4.15,'LE RELAIS','#7764b2'],[6,'NORMANDIE','#128964']] as const){
          bloc(facade,x,1.72,.97,1.67,2.39,.14,alu);
          ecran(facade,1.55,2.26,x,1.72,1.055,(c,w,h)=>{
            c.fillStyle=couleur; c.fillRect(0,0,w,h);
            c.fillStyle='#ffe9ae';c.beginPath();c.arc(w*.55,h*.34,w*.29,0,Math.PI*2);c.fill();
            c.fillStyle='#122333';c.beginPath();c.moveTo(0,h*.36);c.lineTo(w,h*.54);c.lineTo(w,h);c.lineTo(0,h);c.fill();
            c.fillStyle='white';c.font='bold 62px system-ui';c.textAlign='center';c.fillText(titre,w/2,h*.73,w*.9);
          });
        }
      } else if (type === 'piscine') {
        bloc(g, 0, h - 0.54, 0.08, L, 1.1, 0.25, '#197b9e');
        if (L > 4) cadre(g, 0, 2.65, L - 0.42, 4.96, Math.ceil(L / 2), 3);
        if (i === 0 || i === 22 || i === 23)
          lettrage(g, 'PISCINE   ALICE MILLIAT', Math.min(14, L - 0.4), 1.14, 0, h - 0.58, 0.24, '#0c617c');
      } else {
        bloc(g, 0, 1.95, 0.02, L, 3.9, 0.13, acier);
        if (L > 7) cadre(g, 0, 1.8, L - 0.7, 3.38, Math.round(L / 2), 1);
        if (L > 12) {
          for (let j = -L / 2; j < L / 2; j += 0.62) bloc(g, j, h * 0.5 + 2, 0.06, 0.12, h - 4, 0.18, '#7b392f');

          lettrage(g, 'LES CHALANDS', Math.min(14, L - 1), 1.43, 0, 5, 0.25, '#25272c');
        }
      }
    }
  }
  // Le passage couvert de la route de Louviers se traverse à pied.
  const passage = repere(...PORCHE, AXE_LOUVIERS);
  bloc(passage, 0, 4.27, 0, 16.4, 1.23, 14, '#686d62');
  for (const i of [-1, 1]) {
    bloc(passage, 0, 5.22, i * 6.8, 16.4, 0.74, 0.28, blanc);
    bloc(passage, 8 * i, 5.18, 0, 0.2, 0.86, 13.7, '#c7c7bc');
    for (let x = -8; x <= 8; x += 4) bloc(passage, x, 1.85, i * 6.25, 0.4, 3.7, 0.58, acier);
    // Ouvertures réellement évidées dans le voile béton.
    for (const x of [-6, -2, 2, 6]) {
      const mur = new T.Shape();
      mur.moveTo(-1.88, 0);
      mur.lineTo(1.88, 0);
      mur.lineTo(1.88, 3.72);
      mur.lineTo(-1.88, 3.72);
      mur.closePath();
      const vide = new T.Path();
      vide.absarc(0, 1.86, 1.5, 0, Math.PI * 2, true);
      mur.holes.push(vide);
      const voile = new T.Mesh(
        new T.ExtrudeGeometry(mur, { depth: 0.38, bevelEnabled: false }),
        new T.MeshStandardMaterial({ color: '#efe9db' }),
      );
      voile.position.set(x, 0, i * 6.25 - 0.19);
      voile.castShadow = voile.receiveShadow = true;
      passage.add(voile);
    }
    for (let n = -6; n <= 6; n += 3) bloc(passage, n, 3.62, i * 3, 1.4, 0.09, 0.2, '#fff2bf');
  }
  for (const x of [-7.93, 7.93]) bloc(passage, x, 3.59, 0, 0.33, 0.31, 13.6, acier);
  // Massifs bas à la sortie du passage.
  for (const z of [-8, 7.36])
    for (let i = 0; i < 14; i++) {
      const x = 8.6 + 0.47 * i;
      bloc(passage, x, 0.36, z, 0.54, 0.75 + 0.15 * Math.sin(i), 1.2, i % 3 ? '#3e672c' : '#527536');
    }
  for (const [x, z] of PROJECTEURS) {
    const g = repere(x, z, Math.atan2(-972.4 - x, 131.2 - z));
    bloc(g, 0, 9, 0, 0.26, 18, 0.26, alu);
    bloc(g, 0, 18, 0, 4.35, 1.88, 0.28, acier);
    for (let i = -3; i <= 3; i++)
      for (let j = -1; j <= 1; j++) bloc(g, i * 0.6, 18 + j * 0.59, 0.15, 0.49, 0.45, 0.25, '#f2f7f7');
  }
  // L'Astrolabe de la place, d'après le magazine municipal n°13, p.36.
  const astro = repere(...ASTROLABE);
  bloc(astro, 0, 0.17, 0, 4, 0.34, 4, '#aea191');
  bloc(astro, 0, 0.35, 0, 3.85, 0.08, 3.85, '#708e46');
  const metal = new T.MeshStandardMaterial({ color: '#d9c39b', metalness: 0.43, roughness: 0.36 });
  for (const [a, b] of [
    [0, 0],
    [1.22, 0.15],
    [0.77, -0.98],
    [2.12, 0.84],
  ]) {
    const anneau = new T.Mesh(new T.TorusGeometry(1.63, 0.077, 8, 64), metal);
    anneau.rotation.set(b, a, 0.22);
    anneau.position.y = 2.06;
    anneau.castShadow = true;
    astro.add(anneau);
  }
  const axe = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 4.94, 10), metal);
  axe.position.y = 2.12;
  axe.rotation.z = -0.78;
  astro.add(axe);
  // La rue Grande se prolonge sur l'Eure entre la dalle et la gare.
  const [[x, z], [u, v]] = PASSERELLE,
    angle = Math.atan2(z - v, u - x);
  const pont = repere((x + u) / 2, (z + v) / 2, angle);
  bloc(pont, 0, 0.072, 0, 52, 0.065, 4.25, '#d9c6a9');
  for (const cote of [-2, 2]) {
    bloc(pont, 0, 0.32, cote, 50, 0.39, 0.2, bois);
    bloc(pont, 0, 1.29, cote, 50, 0.096, 0.18, acier);
    for (let i = -25; i <= 25; i += 0.42) bloc(pont, i, 0.87, cote, 0.047, 0.9, 0.085, acier);
  }
  // Plaques à l'échelle piétonne. Un seul nom par axe.
  for (const [x, z, a, rue] of [
    [-151.1, -43.1, -2.83, 'ROUTE DE LOUVIERS'],
    [-172, -40, 0.97, 'RUE SEPTENTRION'],
    [-122, 81, 2.7, 'PLACE DE L’ASTROLABE'],
    [396, -108, 2.11, 'RUE GRANDE'],
    [271, -83, 1.1, 'RUE GRANDE'],
    [-7, 342, 3.6, 'PROMENADE DU MARCHÉ'],
    [-651, 609, 1, 'AVENUE DES FALAISES'],
    [610, -401, Math.PI, 'PARC DE SZTUM'],
    [743, -286, 2.02, 'L’EURE'],
    [814, -132, 0.12, 'VOIE VERTE'],
    [947, -383, -1.1, 'PARVIS DE LA GARE'],
    [-65, -132, 0.46, 'JARDIN SPORTIF'],
    [-1054, 52, 1.64, 'PARC DES SPORTS'],
  ] as [number, number, number, string][]) {
    const g = repere(x, z, a);
    bloc(g, 0, 1.33, 0, 0.065, 2.66, 0.065, acier);
    bloc(g, 0, 2.41, 0, 1.72, 0.48, 0.051, blanc);
    lettrage(g, rue, 1.67, 0.43, 0, 2.41, 0.06, '#165478');
  }
  // Les panneaux des arrêts sont adossés à un quai minéral.
  const affichage = new AffichageVille(monde, bloc, local);
  const boite = new T.BoxGeometry(1, 1, 1),
    mat = new T.MeshStandardMaterial({ roughness: 0.7 });
  for (const pieces of lots.values()) {
    const inst = new T.InstancedMesh(boite, mat, pieces.length);
    pieces.forEach(([m, c], i) => {
      inst.setMatrixAt(i, m);
      inst.setColorAt(i, new T.Color(c));
    });
    inst.castShadow = inst.receiveShadow = true;
    monde.add(inst);
  }
  return affichage;
}
