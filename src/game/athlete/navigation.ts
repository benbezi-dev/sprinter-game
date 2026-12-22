// Grille commune au pilotage libre et aux itinéraires. Une cellule d'un mètre,
// un octet par cellule. Les chemins traversent l'eau uniquement sur les ponts.
import { EURE } from './rolival';
import type { Donnees } from './plan-ville';

type Point = [number, number];
const LARGEUR = 3600,
  HAUTEUR = 4000;
const MUR = 1,
  VOIE = 2,
  EAU = 3;
const index = (x: number, z: number) => (Math.round(z) + HAUTEUR / 2) * LARGEUR + Math.round(x) + LARGEUR / 2;
const X = (i: number) => (i % LARGEUR) - LARGEUR / 2;
const Z = (i: number) => Math.floor(i / LARGEUR) - HAUTEUR / 2;

export class Terrain {
  private sol = new Uint8Array(LARGEUR * HAUTEUR);

  constructor(d: Pick<Donnees, 'routes' | 'batiments' | 'eau'>) {
    for (const p of d.eau) this.emprise(p, EAU);
    for (const { l, w } of d.routes) {
      for (let i = 1; i < l.length; i++) {
        const [x, z] = l[i - 1],
          dx = l[i][0] - x,
          dz = l[i][1] - z;
        const n = Math.ceil(Math.hypot(dx, dz));
        const r = Math.max(1, w / 2);
        for (let j = 0; j < n; j++) {
          const u = x + (j * dx) / n,
            v = z + (j * dz) / n;
          for (let a = Math.ceil(u - r); a <= u + r; a++)
            for (let b = Math.ceil(v - r); b <= v + r; b++)
              if ((a - u) ** 2 + (b - v) ** 2 <= r * r) this.sol[index(a, b)] = VOIE;
        }
      }
    }
    for (const { p } of d.batiments) this.emprise(p, MUR);
  }

  // Le remplissage seul ignore les cellules dont le centre tombe juste
  // dehors. Réserver aussi le bord des façades et des berges avant les ponts.
  private emprise(p: Point[], valeur: number) {
    this.remplir(p, valeur);
    for (let i = 0; i < p.length; i++) {
      const [x, z] = p[i], [u, v] = p[(i + 1) % p.length];
      const n = Math.ceil(Math.hypot(u - x, v - z) / 0.4);
      for (let k = 0; k < n; k++) this.obstacle(x + (u - x) * k / n, z + (v - z) * k / n, 0.74, valeur);
    }
  }

  private remplir(p: Point[], valeur: number) {
    const zs = p.map((q) => q[1]);
    for (let z = Math.max(-1999, Math.ceil(Math.min(...zs))); z <= Math.min(1999, Math.max(...zs)); z++) {
      const xs: number[] = [];
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [x, y] = p[i],
          [u, v] = p[j];
        if (y > z !== v > z) xs.push(x + ((z - y) * (u - x)) / (v - y));
      }
      xs.sort((a, b) => a - b);
      for (let i = 1; i < xs.length; i += 2)
        this.sol.fill(
          valeur,
          index(Math.max(-1799, Math.ceil(xs[i - 1])), z),
          index(Math.min(1799, Math.floor(xs[i])), z) + 1,
        );
    }
  }

  obstacle(x: number, z: number, r: number, valeur = MUR) {
    for (let i = Math.floor(x - r); i <= x + r; i++)
      for (let j = Math.floor(z - r); j <= z + r; j++) if (Math.hypot(i - x, j - z) <= r) this.sol[index(i, j)] = valeur;
  }

  libre(x: number, z: number) {
    return Math.abs(x) < LARGEUR / 2 - 2 && Math.abs(z) < HAUTEUR / 2 - 2 && !(this.sol[index(x, z)] & 1);
  }

  // Le regard peut survoler une rivière, même si le joueur ne peut pas la traverser.
  reculCamera(x: number, z: number, cx: number, cz: number, max: number) {
    for (let r = 0.2; r <= max + 0.2; r += 0.2) {
      if (this.sol[index(x - cx * r, z - cz * r)] === MUR) return Math.max(0, r - 0.4);
    }
    return max;
  }

  voie(x: number, z: number) {
    return this.sol[index(x, z)] === VOIE;
  }

  // Empreinte du joueur et glissement le long d'une façade. Les petits pas
  // évitent de couper les coins même pendant une image lente.
  praticable(x: number, z: number) {
    return (
      this.libre(x - 0.32, z - 0.32) &&
      this.libre(x + 0.32, z - 0.32) &&
      this.libre(x - 0.32, z + 0.32) &&
      this.libre(x + 0.32, z + 0.32)
    );
  }

  pas(x: number, z: number, dx: number, dz: number): Point {
    const n = Math.ceil(Math.hypot(dx, dz) / 0.2);
    for (let k = 0; k < n; k++) {
      const u = x + dx / n,
        v = z + dz / n;
      if (this.praticable(u, v)) {
        x = u;
        z = v;
      } else if (this.praticable(u, z)) x = u;
      else if (this.praticable(x, v)) z = v;
    }
    return [x, z];
  }

  proche([x, z]: Point, max = 24): Point | null {
    if (this.praticable(x, z)) return [x, z];
    for (let r = 1; r <= max; r++) {
      for (let j = -r; j <= r; j++)
        for (const s of [-r, r]) {
          if (this.praticable(x + j, z + s)) return [x + j, z + s];
          if (this.praticable(x + s, z + j)) return [x + s, z + j];
        }
    }
    return null;
  }

  direct([x, z]: Point, [u, v]: Point) {
    const n = Math.ceil(Math.hypot(u - x, v - z) * 4);
    for (let j = 0; j <= n; j++)
      if (!this.praticable(x + ((u - x) * j) / (n || 1), z + ((v - z) * j) / (n || 1))) return false;
    return true;
  }

  // A* pondéré, avec une légère préférence pour les voies. On garde le
  // point touché exact. Un trajet impossible ne devient jamais une ligne
  // droite au travers d'un bâtiment.
  // Un objectif sur la rive opposée peut entraîner une recherche de
  // centaines de milliers de cellules le long de la berge. Prendre un
  // franchissement réel puis reprendre la recherche locale de chaque côté.
  chemin(de: Point, vers: Point): Point[] {
    const est = ([x, z]: Point) => {
      const p = EURE[0],
        limites: number[] = [];
      for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
        const [u, v] = p[j],
          [a, b] = p[i];
        if (v > z !== b > z) limites.push(u + ((a - u) * (z - v)) / (b - v));
      }
      return limites.length === 2 ? x > (limites[0] + limites[1]) / 2 : null;
    };
    const a = est(de),
      b = est(vers);
    if (a !== null && b !== null && a !== b && Math.hypot(de[0] - vers[0], de[1] - vers[1]) > 60) {
      const ponts: Point[] = [
        [776, -298.5],
        [827, -160.3],
        [914, 809],
      ];
      const cout = ([x, z]: Point) => Math.hypot(x - de[0], z - de[1]) + Math.hypot(x - vers[0], z - vers[1]);
      for (const pont of ponts.sort((p, q) => cout(p) - cout(q))) {
        if (!this.voie(...pont)) continue;
        const premier = this.troncon(de, pont);
        if (!premier.length) continue;
        const second = this.troncon(pont, vers);
        if (second.length) return [...premier, ...second];
      }
    }
    return this.troncon(de, vers);
  }

  private troncon(de: Point, vers: Point): Point[] {
    if (this.direct(de, vers) && Math.hypot(de[0] - vers[0], de[1] - vers[1]) < 45) return [vers];
    const a = index(...de),
      b = index(...vers);
    if (!this.praticable(...de) || !this.praticable(...vers)) return [];
    const cout = new Map<number, number>([[a, 0]]),
      parent = new Map<number, number>();
    const vus = new Set<number>();
    const tas: [number, number][] = [[0, a]];
    while (tas.length && vus.size < 120000) {
      const [, i] = tas[0],
        fin = tas.pop()!;
      if (tas.length) {
        let k = 0;
        while (2 * k + 1 < tas.length) {
          let j = 2 * k + 1;
          if (j + 1 < tas.length && tas[j + 1][0] < tas[j][0]) j++;
          if (tas[j][0] >= fin[0]) break;
          tas[k] = tas[j];
          k = j;
        }
        tas[k] = fin;
      }
      if (vus.has(i)) continue;
      vus.add(i);
      if (i === b) {
        const points: Point[] = [vers];
        for (let j = b; ; j = parent.get(j)!) {
          points.push([X(j), Z(j)]);
          if (j === a) break;
        }
        points.reverse();
        const route: Point[] = [];
        let origine = de;
        for (let j = 0; j < points.length;) {
          let k = Math.min(points.length - 1, j + 14);
          while (k > j && !this.direct(origine, points[k])) k--;
          if (k === j && !this.direct(origine, points[k])) return [];
          route.push((origine = points[k]));
          j = k + 1;
        }
        return route;
      }
      const x = X(i),
        z = Z(i);
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          const j = i + dx + dz * LARGEUR;
          if (vus.has(j) || !this.libre(x + dx, z + dz)) continue;
          if (dx && dz && (!this.libre(x + dx, z) || !this.libre(x, z + dz))) continue;
          const c = cout.get(i)! + (dx && dz ? Math.SQRT2 : 1) * (this.sol[j] === VOIE ? 1 : 1.18);
          if (c >= (cout.get(j) ?? Infinity)) continue;
          cout.set(j, c);
          parent.set(j, i);
          const score = c + 1.65 * Math.hypot(X(b) - x - dx, Z(b) - z - dz);
          let k = tas.length;
          while (k && tas[(k - 1) >> 1][0] > score) {
            tas[k] = tas[(k - 1) >> 1];
            k = (k - 1) >> 1;
          }
          tas[k] = [score, j];
        }
    }
    return [];
  }
}
