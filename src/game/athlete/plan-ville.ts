import { surTerrainSport, contraintesSport, PLATEAUX, pointLocal } from './secteurs';
import { mobilierSurPlan } from './vie-quartiers';
import { pointDuParc, bordTribune, bordEchauffement } from '../dimensions-amsalem';
import { BALADES, RETENUES, train } from './balades';
import { aireDeJeu, jardin, obstaclesJardin } from './jardin';
import { SORTIES, sortie, type Sortie } from './sorties';
import {
  EURE,
  SUPPORTS,
  ASTROLABE,
  PASSERELLE,
  PROJECTEURS,
  SCULPTURE,
  sousDalle,
  parvis,
  BANCS_ARSENAL,
  COQUES,
} from './rolival';
export { SUPPORTS } from './rolival';
import { Terrain } from './navigation';
export const VOITURES = new Set([
  'primary',
  'secondary',
  'tertiary',
  'residential',
  'unclassified',
  'living_street',
  'service',
  'primary_link',
  'secondary_link',
  'tertiary_link',
]);

export const aire = (p: P2[]) => {
  let a = 0;
  for (let i = 0; i < p.length; i++) {
    const [x1, z1] = p[i],
      [x2, z2] = p[(i + 1) % p.length];
    a += x1 * z2 - x2 * z1;
  }
  return a / 2;
};

export type Lieu =
  | 'maison'
  | 'college'
  | 'stade'
  | 'club_quartier'
  | 'club_horizon'
  | 'kine'
  | 'boutique'
  | 'marche'
  | 'livraison'
  | 'babysitting'
  | 'gare'
  | 'cote'
  | 'parc'
  | 'piscine'
  | 'mairie'
  | 'lycee'
  | 'travail'
  | 'parents'
  | Sortie;

export type P2 = [number, number];
export const BANCS_BORNE: P2[] = [[-232,-210.1],[-223,-211.6],[-214,-213.1]];
export type Donnees = {
  origine: [number, number];
  /** h : hauteur ; IGN BD TOPO (tools/ville/ign-batiments.mjs) : e etages, u usage, mm/mt materiaux des murs / du toit, an annee. */
  batiments: {
    p: P2[];
    h: number;
    t: string;
    n?: string;
    a?: string;
    e?: number;
    u?: string;
    mm?: string;
    mt?: string;
    an?: number;
    na?: string;
  }[];
  routes: { l: P2[]; w: number; t: string; n?: string }[];
  rails: { l: P2[]; t: string }[];
  eau: P2[][];
  vert: { k: string; p: P2[]; n?: string }[];
  arbres: P2[];
  pistes: { p: P2[]; sport: string; ferme: boolean; lanes?: number }[];
  parkings: P2[][];
};

// Quelques bâtiments ont été importés deux fois, avec un décalage d'un
// mètre. Conserver la fiche IGN seulement si les deux contours concordent.
export function sansDoublons(d: Donnees): Donnees {
  const centre = (p: P2[]): P2 => [
    p.reduce((x, q) => x + q[0], 0) / p.length,
    p.reduce((z, q) => z + q[1], 0) / p.length,
  ];
  const ign = d.batiments.filter((b) => b.t === 'ign').map((b) => ({ p: b.p, c: centre(b.p), a: Math.abs(aire(b.p)) }));
  const batiments = d.batiments.filter((b) => {
    // Cette empreinte représente le volume suspendu sur la route de Louviers.
    if (b.t === 'yes' && b.p[0][0] === -182.8 && b.p[0][1] === -28.4) return false;
    if (b.t !== 'yes' || b.n) return true;
    const [x, z] = centre(b.p),
      a = Math.abs(aire(b.p));
    return !ign.some(
      (q) =>
        Math.abs(q.c[0] - x) < 3 &&
        Math.abs(q.c[1] - z) < 3 &&
        Math.abs(q.a - a) < a * 0.12 &&
        b.p.every(([u, v]) => q.p.some(([w, t]) => (w - u) ** 2 + (t - v) ** 2 < 4)),
    );
  });
  return {
    ...d,
    batiments,
    eau: [...d.eau, ...EURE, ...RETENUES],
    routes: d.routes.map((r) =>
      r.l[0][0] === PASSERELLE[0][0] && r.l[0][1] === PASSERELLE[0][1] ? { ...r, w: 4.2 } : r,
    ),
  };
}

export const MONUMENTS: P2[] = [ASTROLABE, SCULPTURE];
/** Une ligne decalee de `d` metres sur sa gauche (negatif : sa droite), joints en onglet bornes. */
function decaler(l: P2[], d: number): P2[] {
  return l.map((p, i) => {
    const a = l[Math.max(0, i - 1)],
      b = l[Math.min(l.length - 1, i + 1)];
    let nx = -(b[1] - a[1]),
      nz = b[0] - a[0];
    const n = Math.hypot(nx, nz) || 1;
    nx /= n;
    nz /= n;
    return [p[0] + nx * d, p[1] + nz * d] as P2;
  });
}

/* ----------------------------------------------------------------- les lieux */

// Ou se trouve chaque lieu du jeu dans la vraie ville. Les lieux publics
// portent leur vrai nom ; les clubs, le kine, la boutique et la pizzeria sont
// des lieux de jeu (pas de vrai commerce ni de vrai club sans leur accord).
// `ll` : latitude, longitude (OSM, releve du 25/10) ; `xz` : metres sur la carte.
export const LIEUX: Record<Lieu, { ll?: P2; xz?: P2; vrai?: string }> = {
  maison: { ll: [49.2722, 1.2088] },
  college: { ll: [49.27397, 1.21297], vrai: 'Collège Alphonse Allais' },
  lycee: { ll: [49.26902, 1.20265], vrai: 'Lycée Marc Bloch' },
  stade: { ll: [49.27051, 1.19753], vrai: 'Stade Bernard Amsalem' },
  club_quartier: { ll: [49.27125, 1.1964] },
  club_horizon: { ll: [49.26749, 1.21765] },
  kine: { ll: [49.27205, 1.2142] },
  boutique: { xz: [-204, 169] },
  marche: { xz: [-7, 336.9], vrai: 'Promenade du Marché' },
  livraison: { ll: [49.26679, 1.20413] },
  babysitting: { ll: [49.2762, 1.2168] },
  gare: { xz: [959,-387], vrai: 'Gare de Val-de-Reuil' },
  // Accès côté route de la Lisière. La montée se joue dans la scène forestière.
  cote: { xz: [-1235.2, -424.9], vrai: 'Accès au parcours sportif des Damps' },
  parc: { xz: [608, -428], vrai: 'Parc de Sztum' },
  piscine: { ll: [49.27233, 1.21526], vrai: 'Piscine Alice Milliat' },
  mairie: { ll: [49.27293, 1.21662], vrai: 'Mairie' },
  travail: { xz: [-96, -580], vrai: 'Zone d’activité des Lacs' },
  // chez les parents : la maison de l'enfance ; un adulte habite son appartement sur la rive résidentielle
  parents: { ll: [49.2722, 1.2088] },
  ...SORTIES,
};
/** L'appartement d'un athlete adulte (Options.adulte) dans un immeuble résidentiel de la carte. */
export const APPARTEMENT: P2 = [49.2759566, 1.2173607];

/* ------------------------------------------------------------- le reseau */

/**
 * Les rues et allees comme un graphe : on marche le long des vraies voies.
 * Les segments longs sont recoupes tous les 8 m, pour qu'un doigt pose
 * n'importe ou trouve un point proche.
 */
export class Reseau {
  xs: number[] = [];
  zs: number[] = [];
  adj: number[][] = [];
  private cles = new Map<string, number>();
  private seaux = new Map<string, number[]>();

  /** Les traces auxquels appartient chaque noeud (pour raccorder un bout a une AUTRE rue). */
  private traces: number[][] = [];
  constructor(lignes: P2[][]) {
    lignes.forEach((l, li) => {
      let avant = this.noeud(l[0][0], l[0][1], li);
      for (let i = 1; i < l.length; i++) {
        const [ax, az] = l[i - 1],
          [bx, bz] = l[i];
        const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8));
        for (let k = 1; k <= n; k++) {
          const j = this.noeud(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, li);
          if (j !== avant) {
            this.adj[avant].push(j);
            this.adj[j].push(avant);
          }
          avant = j;
        }
      }
    });
  }

  /**
   * Raccorder les bouts de tracés (un noeud qui n'a qu'un voisin) aux noeuds les plus proches
   * d'un autre tracé, a moins de `rayon` metres : les trottoirs se rejoignent aux carrefours.
   */
  relier(rayon: number) {
    const bouts = this.adj.map((a, i) => (a.length <= 1 ? i : -1)).filter((i) => i >= 0);
    for (const i of bouts) {
      const voisins: [number, number][] = [];
      const cx = Math.floor(this.xs[i] / 20),
        cz = Math.floor(this.zs[i] / 20);
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          for (const j of this.seaux.get(`${cx + dx},${cz + dz}`) || []) {
            if (j === i || this.adj[i].includes(j) || this.traces[j].some((t) => this.traces[i].includes(t))) continue;
            const d = Math.hypot(this.xs[j] - this.xs[i], this.zs[j] - this.zs[i]);
            if (d < rayon) voisins.push([d, j]);
          }
        }
      voisins.sort((a, b) => a[0] - b[0]);
      for (const [, j] of voisins.slice(0, 3)) {
        this.adj[i].push(j);
        this.adj[j].push(i);
      }
    }
  }

  /**
   * Souder les morceaux isoles : la carte (OpenStreetMap) a des chemins qui ne se touchent pas — le
   * lycee et la gare etaient injoignables a pied. Chaque morceau est relie, par son noeud le plus
   * proche, au noeud d'un autre morceau a moins de `max` metres ; on recommence tant que ca soude.
   */
  souder(max: number) {
    for (let passe = 0; passe < 6; passe++) {
      const comp = new Int32Array(this.xs.length).fill(-1);
      const tailles: number[] = [];
      for (let i = 0; i < this.xs.length; i++) {
        if (comp[i] >= 0) continue;
        const c = tailles.length;
        let n = 0;
        const pile = [i];
        comp[i] = c;
        while (pile.length) {
          const a = pile.pop()!;
          n++;
          for (const b of this.adj[a])
            if (comp[b] < 0) {
              comp[b] = c;
              pile.push(b);
            }
        }
        tailles.push(n);
      }
      if (tailles.length <= 1) return;
      const r = Math.ceil(max / 20);
      const meilleur = new Map<number, [number, number, number]>();
      for (let i = 0; i < this.xs.length; i++) {
        // le grand morceau (plus de la moitie des noeuds) ne cherche pas : ce sont les autres qu'on y soude
        const ci = comp[i];
        if (tailles[ci] >= this.xs.length / 2) continue;
        const cx = Math.floor(this.xs[i] / 20),
          cz = Math.floor(this.zs[i] / 20);
        for (let dx = -r; dx <= r; dx++)
          for (let dz = -r; dz <= r; dz++) {
            for (const j of this.seaux.get(`${cx + dx},${cz + dz}`) || []) {
              if (comp[j] === ci) continue;
              const d = Math.hypot(this.xs[j] - this.xs[i], this.zs[j] - this.zs[i]);
              const m = meilleur.get(ci);
              if (d < max && (!m || d < m[0])) meilleur.set(ci, [d, i, j]);
            }
          }
      }
      if (!meilleur.size) return;
      for (const [, [, i, j]] of meilleur) {
        this.adj[i].push(j);
        this.adj[j].push(i);
      }
    }
  }

  private noeud(x: number, z: number, trace = -1): number {
    const c = Math.round(x * 2) + ',' + Math.round(z * 2);
    let i = this.cles.get(c);
    if (i !== undefined) {
      if (!this.traces[i].includes(trace)) this.traces[i].push(trace);
      return i;
    }
    i = this.xs.length;
    this.xs.push(x);
    this.zs.push(z);
    this.adj.push([]);
    this.traces.push([trace]);
    this.cles.set(c, i);
    const s = Math.floor(x / 20) + ',' + Math.floor(z / 20);
    (this.seaux.get(s) || this.seaux.set(s, []).get(s)!).push(i);
    return i;
  }

  /** Le point du reseau le plus proche, a moins de `max` metres. */
  proche(x: number, z: number, max = 60): number {
    let best = -1,
      bd = max * max;
    const r = Math.ceil(max / 20),
      cx = Math.floor(x / 20),
      cz = Math.floor(z / 20);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        for (const k of this.seaux.get(cx + i + ',' + (cz + j)) || []) {
          const d = (this.xs[k] - x) ** 2 + (this.zs[k] - z) ** 2;
          if (d < bd) {
            bd = d;
            best = k;
          }
        }
      }
    return best;
  }

  /** Le plus court chemin (Dijkstra, tas binaire). Rend la suite des points, sans le depart. */
  chemin(a: number, b: number): P2[] {
    if (a < 0 || b < 0) return [];
    const n = this.xs.length,
      dist = new Float64Array(n).fill(Infinity),
      venu = new Int32Array(n).fill(-1);
    const tas: [number, number][] = [[0, a]];
    dist[a] = 0;
    const pousser = (e: [number, number]) => {
      tas.push(e);
      let i = tas.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (tas[p][0] <= tas[i][0]) break;
        [tas[p], tas[i]] = [tas[i], tas[p]];
        i = p;
      }
    };
    const tirer = () => {
      const h = tas[0],
        f = tas.pop()!;
      if (tas.length) {
        tas[0] = f;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1,
            r = l + 1;
          let m = i;
          if (l < tas.length && tas[l][0] < tas[m][0]) m = l;
          if (r < tas.length && tas[r][0] < tas[m][0]) m = r;
          if (m === i) break;
          [tas[m], tas[i]] = [tas[i], tas[m]];
          i = m;
        }
      }
      return h;
    };
    while (tas.length) {
      const [d, u] = tirer();
      if (u === b) break;
      if (d > dist[u]) continue;
      for (const v of this.adj[u]) {
        const nd = d + Math.hypot(this.xs[u] - this.xs[v], this.zs[u] - this.zs[v]);
        if (nd < dist[v]) {
          dist[v] = nd;
          venu[v] = u;
          pousser([nd, v]);
        }
      }
    }
    if (a !== b && venu[b] < 0) return [];
    const out: P2[] = [];
    for (let k = b; k !== a; k = venu[k]) out.unshift([this.xs[k], this.zs[k]]);
    return out;
  }

  auHasard(pres: P2, rayon: number): number {
    for (let essai = 0; essai < 30; essai++) {
      const k = this.proche(
        pres[0] + (Math.random() - 0.5) * 2 * rayon,
        pres[1] + (Math.random() - 0.5) * 2 * rayon,
        40,
      );
      if (k >= 0 && this.adj[k].length) return k;
    }
    return -1;
  }
}

export type EntreeVille = { mur: P2; angle: number; nom: string; residence: boolean };
const FACADES: Partial<Record<Lieu, [P2,string]>> = {
  parents: [[-155.2,-35.15], 'Les Tilleuls'],
  boutique: [[-204.3,167.7], 'Sport'],
  college: [[162,-209.6], 'Collège Alphonse Allais'],
  lycee: [[-586,343], 'Lycée Marc Bloch'],
  travail: [[-85,-586], 'Les Lacs'],
  livraison: [[-503,548], 'Pizzeria'],
  babysitting: [[431,-487], 'Résidence'],
  kine: [[225,-46.5], 'Espace santé'],
  club_horizon: [[469,489], 'Club Horizon'],
  club_quartier: [[-1079,62], 'Club du quartier'],
  marche: [[-14,350], 'Marché'],
  fitness: [[-436,541], 'Fitness'],
};

// Les points désignent un pan de façade et non le centre d'un trottoir.
// Utiliser sa vraie normale pour partager l'entrée entre le guidage et le décor.
function entreeSurMur(d: Donnees, terrain: Terrain, lieu: Lieu, adulte: boolean) {
  const residence = lieu === 'maison' && adulte;
  const cible = residence ? [[461.7,-465.45] as P2,'Résidence des Rives'] as const
    : FACADES[lieu === 'maison' ? 'parents' : lieu];
  if (!cible) return;
  const [[x,z], nom] = cible;
  let meilleur = 6, resultat: {porte:P2; entree:EntreeVille} | undefined;
  for (const {p} of d.batiments) {
    for (let i=0; i<p.length; i++) {
      const [a,b]=p[i], [u,v]=p[(i+1)%p.length];
      if (x<Math.min(a,u)-6 || x>Math.max(a,u)+6 || z<Math.min(b,v)-6 || z>Math.max(b,v)+6) continue;
      const dx=u-a, dz=v-b, l=Math.hypot(dx,dz);
      if (l<4) continue;
      const t=Math.max(1.8/l,Math.min(1-1.8/l,((x-a)*dx+(z-b)*dz)/(l*l)));
      const m=a+t*dx,n=b+t*dz, ecart=Math.hypot(m-x,n-z);
      if (ecart>=meilleur) continue;
      const k=(aire(p)>0?1:-1)/l, nx=dz*k,nz=-dx*k;
      for(const recul of [3.4,2.7,2.1]) {
        const porte:P2=[m+nx*recul,n+nz*recul];
        if(!terrain.praticable(...porte) || !terrain.direct(porte,[m+nx*1.85,n+nz*1.85])) continue;
        resultat={porte,entree:{mur:[m,n],angle:Math.atan2(nx,nz),nom,residence}};
        meilleur=ecart;
        break;
      }
    }
  }
  return resultat;
}

// Même point d'arrivée et même itinéraire en vue légère et en 3D.
// Les sauvegardes d'avant les façades ne contiennent que des coordonnées.
// Ces positions sont les points d'arrivée du plan f2d5421, arrondis au cm.
const ANCIENNES_PORTES: Partial<Record<Lieu, P2>> = {
  maison: [840.90, -334.05], parents: [-155.37, -47.95], college: [163.93, -196.66],
  lycee: [-583.72, 343.55], club_quartier: [-1058.57, 57.90], club_horizon: [467.40, 488.80],
  kine: [221.44, -51.14], boutique: [-233.97, 237.87], marche: [-10.30, 338.78],
  livraison: [-502.63, 550.03], babysitting: [422.33, -491.62], travail: [-98.56, -577.61],
  fitness: [-436, 541],
};

export function planVille(d: Donnees, adulte: boolean) {
  const [lat0, lon0] = d.origine;
  const xz = (ll: P2): P2 => [(ll[1] - lon0) * Math.cos((lat0 * Math.PI) / 180) * 111320, -(ll[0] - lat0) * 110540];
  const portes = {} as Record<Lieu, P2>;
  const entreesVille: Partial<Record<Lieu,EntreeVille>> = {};
  const terrain = new Terrain(d);
  // Façade de la galerie des Chalands.
  for(let i=-9;i<=9;i+=.45) terrain.obstacle(92 + .456*i,30+.89*i,1);
  obstaclesJardin(terrain);
  contraintesSport(terrain);
  for (let x = -30; x <= 30; x += 0.6) terrain.obstacle(...train(x, 0), 1.65);
  for (const x of [-23, -17, -11, -5, 1]) terrain.obstacle(...train(x, -5.22), 0.78);
  for (const [x, z] of PROJECTEURS) terrain.obstacle(Math.round(x), Math.round(z), 0.5);
  // Pierre et bancs en retrait du platelage, dans le jardin de la Grosse Borne.
  mobilierSurPlan(terrain);
  terrain.obstacle(-232, -213, 1.65);
  for (const [x,z] of BANCS_BORNE) {
    for (const a of [-1,0,1]) terrain.obstacle(x+a,z-a*.17,.73);
  }
  for (const [x, z] of MONUMENTS) terrain.obstacle(x, z, 2.15);
  // Ajouter uniquement les débords sur le parvis, devant les volumes IGN.
  for (const [a, b, z, , fond] of COQUES)
    for (let x = a; x <= b; x += 0.5) for (let y = fond; y <= z; y += 0.5) terrain.obstacle(...parvis(x, y), 0.72);
  for (const x of [-23, 8]) terrain.obstacle(...parvis(x, 10), 0.8);
  for (const x of [-16.8, -3.4])
    for (let i = -2; i <= 2; i += 0.4) terrain.obstacle(...parvis(x + i, x < -10 ? -5.4 : 1.75), 0.83);
  for (const x of [-1, 1])
    for (const u of [5.7, 8]) {
      const z = u === 8 ? 6 : 3;
      terrain.obstacle(411.6 + 0.889 * x * u + 0.458 * z, -123.45 - 0.458 * x * u + 0.889 * z, 0.75);
    }
  for (const z of [-8, 7.36]) for (let x = 8.6; x <= 14.7; x += 0.4) terrain.obstacle(...sousDalle(x, z), 0.73);
  for (const x of BANCS_ARSENAL)
    for (let z = 4.5; z <= 7.5; z += 0.4) {
      const [a, b] = parvis(x, z);
      terrain.obstacle(Math.round(a), Math.round(b), 0.5);
    }
  for (const z of [-6.25, 6.25]) for (let x = -8; x <= 8; x += 0.3) terrain.obstacle(...sousDalle(x, z), 0.76);
  // Laisser le parvis accessible jusqu'au soubassement. La toiture
  // déborde des murs et les talus rejoignent les deux escaliers latéraux.
  for (let a = -32; a <= 32; a += .5) {
    const talus = Math.abs(a) > bordTribune - 3;
    for (let n = talus ? 63.5 : 62; n <= 72; n += .5)
      terrain.obstacle(...pointDuParc(a + .15, n), .75);
  }
  for (const a of [-1.74, 2.04]) terrain.obstacle(...pointDuParc(a, 61.29), .7);
  // les reseaux : a pied partout, en voiture sur les rues
  // LES PIETONS SUR LES TROTTOIRS (« le personnage est sur la route au lieu du trottoir », l'auteur,
  // 25/10) : le long d'une rue, deux traces au milieu de chaque trottoir (la bande de 1,6 m dessinee
  // plus haut), des passages pour traverser tous les ~50 m et aux bouts ; les allees gardent leur axe.
  // Les garde-corps de la passerelle sont solides, la voie centrale reste dégagée.
  for (let i = 0; i < 50; i += 0.3)
    for (const sens of [-1, 1]) {
      terrain.obstacle(
        Math.round(776 + (i - 25) * 0.893 + sens * 0.9),
        Math.round(-298.5 - (i - 25) * 0.45 + sens * 1.79),
        0.5,
      );
    }
  for (const { x, z, type, largeur, angle } of SUPPORTS) {
    if (type === 'facade') continue;
    const r = type === 'abribus' ? 2 : largeur / 2;
    for (let i = -r; i <= r; i += 0.3)
      terrain.obstacle(Math.round(x + i * Math.cos(angle)), Math.round(z - i * Math.sin(angle)), 0.5);
  }
  const lignesPietons: P2[][] = [];
  for (const r of d.routes) {
    if (!VOITURES.has(r.t) || r.l.length < 2) {
      lignesPietons.push(r.l);
      continue;
    }
    const ecart = r.w / 2 + 0.8,
      g = decaler(r.l, ecart),
      dr = decaler(r.l, -ecart);
    lignesPietons.push(g, dr);
    let parcouru = 0;
    for (let i = 0; i < r.l.length; i++) {
      if (i > 0) parcouru += Math.hypot(r.l[i][0] - r.l[i - 1][0], r.l[i][1] - r.l[i - 1][1]);
      if (i === 0 || i === r.l.length - 1 || parcouru > 50) {
        lignesPietons.push([g[i], dr[i]]);
        parcouru = 0;
      }
    }
  }
  const pietons = new Reseau(lignesPietons);
  for (const l of Object.keys(LIEUX) as Lieu[]) {
    if (l === 'parents' && !adulte) continue;
    const acces = entreeSurMur(d,terrain,l,adulte);
    if(acces) {
      portes[l]=acces.porte;
      entreesVille[l]=acces.entree;
      continue;
    }
    const L = l === 'maison' && adulte ? { ll: APPARTEMENT } : LIEUX[l],
      [x, z] = L.xz || xz(L.ll!);
    const k = pietons.proche(x, z, 200);
    if (l === 'stade') {
      // Accueil sur le parvis, devant la porte centrale. Le point ll reste le repère du terrain.
      const cible = terrain.proche(pointDuParc(.15, 59.45), 3);
      if (cible) { portes[l] = cible; continue; }
    }
    if (sortie(l) || l === 'gare') {
      // Un terrain ou un parvis peut être loin des sommets de la voirie.
      const cible = terrain.proche([x,z], 32);
      if (cible) { portes[l] = cible; continue; }
    }
    portes[l] = k >= 0 ? [pietons.xs[k], pietons.zs[k]] : [x, z];
    portes[l] = terrain.proche(portes[l]) || portes[l];
  }
  const rand = hasardLocal(457);
  const arbres: P2[] = [...d.arbres, [-166, -39], [-143, -44], [-142, -34], [-153, -60], [-163, -30], [-167, -36]];
  // Deux rangées d'arbres encadrent la pelouse du jardin de la Grosse Borne.
  for (let i=0; i<8; i++) {
    arbres.push([-246+6*i,-218-1.02*i],[-241+6*i,-239-1.02*i]);
  }
  arbres.push([-482.7,-293.3],[-461.75,-290.1],[-489.5,-294.1],[-472,-301.6],[-457,-302.5],
    [-241.7,-210.4],[-237.4,-214.2],[-227.7,-213.1],[-219.6,-215.7],[-211,-217.4],
    [-231.5,-202.5],[-221.3,-204.1],[-212,-205.7],[-211,-246.7],[-227,-249.1]);
  // Deux bosquets de part et d'autre de la promenade du parc de Sztum.
  // Le filtre commun laisse libres le chemin, le parvis et les entrées.
  for (const cote of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      arbres.push([612 + cote * (7 + k * 3.8), -400 + (k % 3) * 4]);
      arbres.push([612 + cote * (4 + k * 4.1), -389 + (k % 2) * 5]);
    }
  }
  const bancs: [number, number, number, number][] = [
    [-151, -41, 2.7, 1],
    [757, -279, 1.9, 1],
    [847, -186, -1.2, 1],
    [869, 226, 1.4, 1],
    [1037, -612, -1.4, 1],
    [-160, -37, 2.5, 1],
    [616, -402, 3.8, 1],
    [609, -395, 2.7, 1],
    [621, -396, 3.7, 1],
  ];
  for (const v of d.vert) {
    if (v.k !== 'bois' && !(v.k === 'herbe' && Math.abs(aire(v.p)) > 2500)) continue;
    const xs = v.p.map((q) => q[0]),
      zs = v.p.map((q) => q[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const n = Math.min(160, Math.floor(Math.abs(aire(v.p)) / (v.k === 'bois' ? 60 : 400)));
    for (let k = 0, essais = 0; k < n && essais < n * 4; essais++) {
      const x = x0 + rand() * (x1 - x0),
        z = z0 + rand() * (z1 - z0);
      if (dansPoly(v.p, x, z)) {
        arbres.push([x, z]);
        k++;
      }
    }
  }
  // les lampadaires le long des rues, des voitures garees le long des rues de quartier
  const lampes: P2[] = [],
    garees: { x: number; z: number; a: number }[] = [];
  for (const r of d.routes) {
    if (!VOITURES.has(r.t)) continue;
    let acc = 0;
    for (let i = 0; i < r.l.length - 1; i++) {
      const [ax, az] = r.l[i],
        [bx, bz] = r.l[i + 1],
        lg = Math.hypot(bx - ax, bz - az);
      if (lg < 0.1) continue;
      const nx = -(bz - az) / lg,
        nz = (bx - ax) / lg;
      for (let s = 30 - acc; s < lg; s += 30) {
        const x = ax + ((bx - ax) * s) / lg,
          z = az + ((bz - az) * s) / lg;
        if (r.t !== 'service') {
          const u = x + nx * (r.w / 2 + 3.5),
            v = z + nz * (r.w / 2 + 3.5);
          if (rand() < 0.72) arbres.push([u, v]);
          else if (terrain.praticable(u, v) && !terrain.voie(u, v)) bancs.push([u, v, Math.atan2(-nx, -nz), 1]);
        }
        if (r.t !== 'service') lampes.push([x + nx * (r.w / 2 + 1.2), z + nz * (r.w / 2 + 1.2)]);
        if ((r.t === 'residential' || r.t === 'service') && ((Math.floor(x) * 31 + Math.floor(z) * 17) & 3) === 0)
          garees.push({ x: x - nx * (r.w / 2 - 1.1), z: z - nz * (r.w / 2 - 1.1), a: Math.atan2(bx - ax, bz - az) });
      }
      acc = (acc + lg) % 30;
    }
  }

  // Les éléments solides et les points d'arrivée sont identiques dans
  // les deux vues. Toujours laisser un passage libre devant les portes.
  const libre = (x: number, z: number) =>
    !aireDeJeu(x, z) && !surTerrainSport(x,z) &&
    Object.values(entreesVille).every(({mur:[u,v]})=>Math.hypot(x-u,z-v)>3.2) &&
    terrain.praticable(x, z) &&
    SUPPORTS.every((s) => Math.hypot(s.x - x, s.z - z) > 4) &&
    Object.values(portes).every(([u, v]) => Math.hypot(u - x, v - z) > 2.5);
  // Alignement le long de la piste et bosquets entre les plateaux du Jardin sportif.
  for (let x = -52; x < 58; x += 7) arbres.push(jardin(x, -26));
  for (const x of [-47, -38, -30, -22, 12, 20, 32, 41, 52]) arbres.push(jardin(x, -13));
  for (const x of [-37, -30, -20, -8, 6, 12, 19, 30, 42]) arbres.push(jardin(x, 30));
  for (const z of [-4, 3, 17, 24]) arbres.push(jardin(-18, z), jardin(45, z));
  // Les plantations et bancs partagent les mêmes exclusions que le mobilier existant.
  for(const p of PLATEAUX)for(const s of [-1,1]){
    for(const i of [-1,0,1])arbres.push(pointLocal(p,i*p.l*.48,s*(p.w/2+5.6)));
    bancs.push([...pointLocal(p,3,s*(p.w/2+2.7)),p.a+(s>0?Math.PI:0),1]);
    lampes.push(pointLocal(p,-5,s*(p.w/2+3.1)));
  }
  for(const q of [BALADES.noes,BALADES.coteaux,BALADES.centre,BALADES.tresorerie,BALADES.rivesSud,BALADES.moulinBachelet]){
    q.via.forEach(([x,z],i)=>{
      const [u,v]=q.via[(i+1)%q.via.length],a=Math.atan2(x-u,v-z),s=i%2?-1:1;
      const cote=(m:number):P2=>[x+s*Math.cos(a)*m,z-s*Math.sin(a)*m];
      arbres.push(cote(6.7));
      if(i%3===0)bancs.push([...cote(4.6),a-s*Math.PI/2,1]);
      else lampes.push(cote(4.1));
    });
  }
  const plantes = arbres.filter(([x, z]) => {
    // Garder le dégagement entre la pierre, le banc et le chemin.
    if (Math.hypot(x+232,z+212)<4.4 || Math.hypot(x+474,z+290)<4 || !libre(x, z) || terrain.voie(x, z)) return false;
    terrain.obstacle(Math.round(x), Math.round(z), 0.45);
    return true;
  });
  // L'allée du stade reste libre sur ses deux côtés et devant les portes.
  for (const [a, n] of [[-32, 55], [-24, 56], [-19, 57.3], [19, 53], [29, 54]]) {
    const [x, z] = pointDuParc(a, n);
    if (!terrain.libre(x, z)) continue;
    terrain.obstacle(x, z, .6);
    plantes.push([x, z]);
  }
  for (const [a,n] of [[-18,49.3],[9,51],[16,54],[2.4,55.8]]) terrain.obstacle(...pointDuParc(a,n),.61);
  for (let a=-16; a<=-4; a+=.25) terrain.obstacle(...pointDuParc(a,bordEchauffement(a)),.63);
  // Bosquets le long de la chaussée de Léry et route de Louviers.
  for (const [x, z] of [
    ...[-37, -43, -49, -55, -61].map((n) => parvis(-31, n)),
    sousDalle(9, 7),
    sousDalle(12, 7),
    sousDalle(15, 8),
    sousDalle(10, -7),
  ]) {
    if (!libre(x, z) || terrain.voie(x, z)) continue;
    terrain.obstacle(x, z, 0.8);
    plantes.push([x, z]);
  }
  // Saules et alignements le long des deux rives, sans empiéter sur les ponts.
  for (const [i, p] of EURE[0].entries()) {
    const [x, z] = p;
    const dx = i < EURE[0].length / 2 ? 4 : -4;
    if (!libre(x + dx, z) || terrain.voie(x + dx, z) || plantes.some(([u, v]) => Math.hypot(u - x - dx, v - z) < 5))
      continue;
    terrain.obstacle(Math.round(x + dx), Math.round(z), 0.45);
    plantes.push([x + dx, z]);
  }
  // Lisière des berges et alignements du centre. Laisser dégagées les
  // fenêtres sur l'eau près des trois franchissements.
  for (let i = 1; i < EURE[0].length; i++) {
    const [x, z] = EURE[0][i - 1],
      [u, v] = EURE[0][i],
      l = Math.hypot(x - u, z - v);
    for (let k = 4; k < l; k += 7 + rand() * 5) {
      const a = x + ((u - x) * k) / l + Math.sign(v - z) * (5 + rand() * 9),
        b = z + ((v - z) * k) / l;
      if (!libre(a, b) || terrain.voie(a, b) || plantes.some(([m, n]) => Math.hypot(m - a, n - b) < 4)) continue;
      terrain.obstacle(Math.round(a), Math.round(b), 0.45);
      plantes.push([a, b]);
    }
  }
  // Alignements du parc autour du stabilisé, derrière la tribune et le long de la chaussée de Ritterhude.
  for(const [x,z,u,v] of [[-1116,223,-1048,344],[-1048,344,-974,301],[-974,301,-1032,190],
    [-1116,223,-1047,184],[-1187,14,-1105,148],[-1187,14,-1114,-30],[-1033,-17,-873,11],
    [-1085,121,-1061,155],[-1033,183,-986,254],[-1068,-90,-1090,-130],[-1038,-152,-1065,-136]]) {
    const n=Math.floor(Math.hypot(u-x,v-z)/4.3);
    for(let i=0;i<=n;i++){
      const m=x+(u-x)*i/n+rand()-.5,b=z+(v-z)*i/n+rand()-.5;
      if(!libre(m,b)||terrain.voie(m,b))continue;
      terrain.obstacle(m,b,.65);plantes.push([m,b]);
    }
  }
  // Jardins des pavillons qui font face au complexe de l'autre côté de la chaussée.
  for(const b of d.batiments){
    const [x,z]=b.p[0];
    if(b.u!=='Résidentiel'||x < -950 || x > -620 || z < -190 || z > 335 || x < -834 + .57*z) continue;
    for(let i=0;i<4;i++){
      const m=x+11*Math.cos(i*1.57+x), n=z+11*Math.sin(i*1.57+x);
      if(!libre(m,n)||terrain.voie(m,n)||plantes.some(([u,v])=>Math.hypot(u-m,v-n)<4)) continue;
      terrain.obstacle(Math.round(m),Math.round(n),.5); plantes.push([m,n]);
    }
  }
  for(const i of [1,3,7,9,13,19,21,26,29]){
    const u=(i-15)*2.52, v=i%3===0?-9:9;
    garees.unshift({x:-963+u*Math.cos(.17)-v*Math.sin(.17), z:-26+u*Math.sin(.17)+v*Math.cos(.17),a:-.17});
  }
  const sieges = bancs.filter(([x, z, a]) => {
    if (!libre(x, z) || terrain.voie(x, z)) return false;
    for (const u of [-0.8, 0, 0.8, 1.5]) terrain.obstacle(x + u * Math.cos(a), z - u * Math.sin(a), 0.73);
    return true;
  });
  const autos = garees.slice(0, 260).filter(({ x, z, a }) => {
    if (!libre(x, z)) return false;
    for (const u of [-1, 0, 1]) terrain.obstacle(x + u * Math.sin(a), z + u * Math.cos(a), 1);
    return true;
  });
  const reperes:{x:number;z:number;a:number;nom:string;famille:string}[]=[];
  for(const id of Object.keys(SORTIES) as Sortie[]){
    const [u,v]=portes[id];
    for(let i=0;i<24;i++){
      const a=i*Math.PI/6,r=i<12?4.8:7.6,x=u-r*Math.sin(a),z=v-r*Math.cos(a);
      if(!libre(x,z)||terrain.voie(x,z)||!terrain.direct([u,v],[x,z])||
        reperes.some(p=>Math.hypot(p.x-x,p.z-z)<9))continue;
      if(![-.8,.8].every(b=>libre(x+b*Math.cos(a),z-b*Math.sin(a))))continue;
      const {nom,famille}=SORTIES[id];
      reperes.push({x,z,a,nom,famille});
      for(const b of [-.65,0,.65])terrain.obstacle(Math.round(x+b*Math.cos(a)),Math.round(z-b*Math.sin(a)),.45);
      break;
    }
  }
  function positionInitiale(depart: P2 | null, ancienPlan = false): P2 {
    if (!Array.isArray(depart) || !Number.isFinite(depart[0]) || !Number.isFinite(depart[1])) return portes.maison;
    if (ancienPlan) {
      // Ne déplacer que les arrivées précises. Une promenade près du lieu reste intacte.
      for (const lieu of Object.keys(ANCIENNES_PORTES) as Lieu[]) {
        if (lieu === 'maison' && !adulte) continue;
        const [x, z] = ANCIENNES_PORTES[lieu]!;
        if (Math.hypot(depart[0] - x, depart[1] - z) < .1) {
          const cible = lieu === 'parents' && !adulte ? 'maison' : lieu;
          if (portes[cible]) return portes[cible];
        }
      }
    }
    return terrain.proche(depart) || portes.maison;
  }
  return {
    terrain,
    positionInitiale,
    portes,
    entreesVille,
    pietons,
    reperes,
    arbres: plantes,
    bancs: sieges,
    lampes: lampes.filter(([x, z]) => libre(x, z)),
    garees: autos,
  };
}

export function hasardLocal(graine: number) {
  return () => {
    graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0;
    return graine / 4294967296;
  };
}

export function dansPoly(poly: P2[], x: number, z: number) {
  let dedans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i],
      [bx, bz] = poly[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dedans = !dedans;
  }
  return dedans;
}

export function longueur(de: P2 | null, route: P2[], distance: number) {
  let total = 0;
  for (const q of route) {
    if (de) total += Math.hypot(de[0] - q[0], de[1] - q[1]);
    de = q;
  }
  return Math.round(route.length ? total : distance * 1.3);
}
