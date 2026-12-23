/* ===========================================================================
   LA VITRE — le panneau derriere une plaque de verre qui se fele, puis eclate
   ===========================================================================
   L'auteur, 23/12/2026 : « comme une vitre qui se casse, avec une qualite de
   verre ». Tout est calcule en WebGL2, sans bibliotheque :

   - `photographier` : le contenu du panneau, peint dans une toile. C'est elle
     que le verre deforme et que les eclats emportent ;
   - `tailler` : les felures (rayons, fourches, arcs) et les eclats, tailles sur
     les memes lignes ;
   - `Vitre` : le rendu. Au repos il peint deux toiles fixes, puis rend la
     carte graphique ; pour la casse il tient l'ecran trois secondes.
   =========================================================================== */
export type Pt = [number, number];
export const borne = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mele = (a: number, b: number, t: number) => a + (b - a) * t;
const marche = (a: number, b: number, x: number) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Le meme tirage a chaque visite : une felure ne change pas de place. */
export function tirage(graine: number) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * LE MODE ECONOME (l'auteur, 23/12/2026 : « l'animation va passer sur certains
 * telephones avec 4 Go de RAM »). Un telephone de 4 a 7 Go annonce 4 (voir
 * course-3d/memoire-appareil.ts) ; meme seuil que le podium (ceremonie-3d.ts).
 * Meme verre, meme scene : moins de morceaux et de miettes, une image moins
 * dense, et la memoire graphique rendue plus vite. ?memoire=petite le force,
 * ?memoire=pleine l'ote.
 */
export const ECONOME = (() => {
  try {
    const q = new URLSearchParams(location.search).get('memoire'), n = navigator as any;
    if (q === 'petite') return true;
    if (q === 'pleine') return false;
    return !!((n.deviceMemory && n.deviceMemory <= 4) || (n.hardwareConcurrency && n.hardwareConcurrency <= 4));
  } catch { return false; }
})();
const REGLAGE = ECONOME
  ? { rayons: 15, lames: 0.55, densite: 1.25, photo: 2, miettes: 0.4, flous: [1.5] }
  : { rayons: 21, lames: 0.42, densite: 2, photo: 3, miettes: 1, flous: [1, 2.4] };

/* ------------------------------------------------------------ la photo */

/** Ce que la photo garde autour du panneau (px). */
const BORD = 8;

/**
 * Le contenu du panneau, peint dans une toile : fonds, bordures, textes, icones.
 * Pas de `foreignObject` : Safari refuse d'en faire une texture.
 */
export async function photographier(racine: HTMLElement, w: number, h: number): Promise<HTMLCanvasElement | null> {
  try { await document.fonts?.ready; } catch { /* police du systeme */ }
  const D = Math.min(REGLAGE.photo, Math.max(2, window.devicePixelRatio || 1));
  const cv = document.createElement('canvas');
  cv.width = Math.round((w + 2 * BORD) * D); cv.height = Math.round((h + 2 * BORD) * D);
  const x = cv.getContext('2d');
  if (!x) return null;
  x.scale(D, D); x.translate(BORD, BORD);
  let base = racine.getBoundingClientRect(), ech = 1;
  const boite = (r: DOMRect) => ({ x: (r.left - base.left) * ech, y: (r.top - base.top) * ech, w: r.width * ech, h: r.height * ech });

  // Les icones d'abord : elles se decodent a part.
  const icones = new Map<Element, HTMLImageElement>();
  await Promise.all([...racine.querySelectorAll('svg')].map(async s => {
    const r = s.getBoundingClientRect();
    if (!r.width) return;
    const c = s.cloneNode(true) as SVGElement, cs = getComputedStyle(s);
    c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    c.setAttribute('width', String(r.width * 3)); c.setAttribute('height', String(r.height * 3));
    c.removeAttribute('class'); c.setAttribute('style', `color:${cs.color}`);
    const i = new Image();
    i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(c));
    try { await i.decode(); icones.set(s, i); } catch { /* sans l'icone */ }
  }));

  const teinte = (c: string) => { x.fillStyle = 'rgba(0,0,0,0)'; x.fillStyle = c; };
  const visite = (el: Element, alpha: number) => {
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const a = alpha * (parseFloat(cs.opacity) || (cs.opacity === '0' ? 0 : 1));
    if (a <= 0.01) return;
    const r = boite(el.getBoundingClientRect());
    x.save(); x.globalAlpha = a;
    if (el instanceof SVGElement) {
      const i = icones.get(el);
      if (i) x.drawImage(i, r.x, r.y, r.w, r.h);
      x.restore(); return;
    }
    const max = Math.min(r.w, r.h) / 2;
    const rayons = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
      .map(v => Math.max(0, Math.min(max, v.includes('%') ? (parseFloat(v) / 100) * r.w : parseFloat(v) || 0)));
    const forme = new Path2D();
    if (forme.roundRect) forme.roundRect(r.x, r.y, r.w, r.h, rayons); else forme.rect(r.x, r.y, r.w, r.h);
    teinte(cs.backgroundColor); x.fill(forme);
    const cotes = [['Top', 0], ['Right', 1], ['Bottom', 2], ['Left', 3]] as const;
    const ep = cotes.map(([c]) => (cs.getPropertyValue(`border-${c.toLowerCase()}-style`) === 'none' ? 0 : parseFloat(cs.getPropertyValue(`border-${c.toLowerCase()}-width`)) || 0));
    if (ep.some(e => e > 0)) {
      x.save(); x.clip(forme);
      if (ep.every(e => e === ep[0])) { x.strokeStyle = 'rgba(0,0,0,0)'; x.strokeStyle = cs.borderTopColor; x.lineWidth = ep[0] * 2; x.stroke(forme); }
      else cotes.forEach(([c, i]) => {
        if (!ep[i]) return;
        teinte(cs.getPropertyValue(`border-${c.toLowerCase()}-color`));
        x.fillRect(i === 1 ? r.x + r.w - ep[1] : r.x, i === 2 ? r.y + r.h - ep[2] : r.y, i % 2 ? ep[i] : r.w, i % 2 ? r.h : ep[i]);
      });
      x.restore();
    }
    if (el instanceof HTMLImageElement) {
      let ici = false;
      try { ici = new URL(el.currentSrc || el.src, location.href).origin === location.origin || /^(data|blob):/.test(el.src); } catch { /* non */ }
      if (ici && el.complete && el.naturalWidth) x.drawImage(el, r.x, r.y, r.w, r.h);
    }
    if (cs.overflowX !== 'visible') x.clip(forme);
    for (const n of el.childNodes) {
      if (n.nodeType === 1) visite(n as Element, a);
      else if (n.nodeType === 3 && n.textContent?.trim()) {
        x.font = `${cs.fontStyle} ${cs.fontWeight} ${parseFloat(cs.fontSize)}px ${cs.fontFamily}`;
        x.textBaseline = 'alphabetic'; teinte(cs.color); x.globalAlpha = a;
        const pas = parseFloat(cs.letterSpacing) || 0, serre = 'letterSpacing' in x;
        if (serre) (x as any).letterSpacing = `${pas}px`;
        const txt = n.textContent!, plage = document.createRange();
        // Mot a mot ; lettre a lettre la ou la toile ne sait pas espacer.
        for (const m of txt.matchAll(serre || !pas ? /\S+/gu : /\S/gu)) {
          plage.setStart(n, m.index!); plage.setEnd(n, m.index! + m[0].length);
          const q = plage.getClientRects()[0];
          if (!q || !q.width) continue;
          const b = boite(q), t = cs.textTransform === 'uppercase' ? m[0].toLocaleUpperCase() : cs.textTransform === 'lowercase' ? m[0].toLocaleLowerCase() : m[0];
          const mes = x.measureText(t), haut = mes.fontBoundingBoxAscent ?? b.h * 0.8, bas = mes.fontBoundingBoxDescent ?? b.h * 0.2;
          x.fillText(t, b.x, b.y + (b.h - haut - bas) / 2 + haut);
        }
      }
    }
    x.restore();
  };
  // Mesure ici, apres le decodage des icones : la page a pu defiler entre-temps.
  // `ech` : l'accueil reduit son menu (`zoom`), les rectangles le sont, pas les styles.
  base = racine.getBoundingClientRect();
  if (base.width < 10 || base.height < 10) return null;
  ech = w / base.width;
  visite(racine, 1);
  return cv;
}

/* ------------------------------------------------------------- la taille */

/** Une felure qui part de l'impact, ou qui se separe d'une autre. */
interface Fil { pts: Pt[]; s: number[]; /** par cercle */ angles: number[]; depuis: number; long: number; b: number; depart: number; larg: number; sens: number; graine: number; vite: number }
/** Un arc entre deux felures voisines. */
interface Arc { pts: Pt[]; s: number; b: number; g: Fil; d: Fil; larg: number; sens: number; graine: number }
interface Morceau { pts: Pt[]; c: Pt; aire: number; d: number; g: Fil; dr: Fil; arc: Arc | null; s0: number; s1: number; nx: number; ny: number }
export interface Taille { w: number; h: number; I: Pt; L: number; e: number; fils: Fil[]; arcs: Arc[]; morceaux: Morceau[] }

const DEBORDE = 4, COIN = 17;

/** Le contour de la plaque : un rectangle aux coins ronds, un peu plus large que le panneau. */
function contour(w: number, h: number): Pt[] {
  const out: Pt[] = [], a = -DEBORDE, W = w + DEBORDE, H = h + 1;
  for (const [cx, cy, d] of [[W - COIN, COIN, -90], [W - COIN, H - COIN, 0], [a + COIN, H - COIN, 90], [a + COIN, COIN, 180]] as const)
    for (let i = 0; i <= 5; i++) { const t = ((d + i * 18) * Math.PI) / 180; out.push([cx + Math.cos(t) * COIN, cy + Math.sin(t) * COIN]); }
  return out;
}

/** Un polygone coupe par un contour convexe. */
function rogner(p: Pt[], c: Pt[]): Pt[] {
  let out = p;
  for (let i = 0; i < c.length && out.length; i++) {
    const [ax, ay] = c[i], [bx, by] = c[(i + 1) % c.length], cote = ([x, y]: Pt) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
    const src = out; out = [];
    for (let j = 0; j < src.length; j++) {
      const P = src[j], Q = src[(j + 1) % src.length], p1 = cote(P), q1 = cote(Q);
      if (p1 >= 0) out.push(P);
      if ((p1 >= 0) !== (q1 >= 0)) { const t = p1 / (p1 - q1); out.push([mele(P[0], Q[0], t), mele(P[1], Q[1], t)]); }
    }
  }
  return out;
}

const RAYONS = REGLAGE.rayons;

export function tailler(w: number, h: number, max: number): Taille {
  const r = tirage(2612), I: Pt = [w * 0.74, h * 0.3], L = Math.hypot(Math.max(I[0], w - I[0]), Math.max(I[1], h - I[1]));
  const e = borne(L / 380, 0.8, 1.7);
  // Les cercles autour de l'impact : serres au centre, de plus en plus lointains.
  const R = [0];
  for (let v = 9 * e; ; v = v * 1.52 + 7 * e) { R.push(v); if (v > L * 1.12) break; }
  const J = R.length - 1;
  const autour = (a: number, d: number): Pt => [I[0] + Math.cos(a) * d, I[1] + Math.sin(a) * d];
  const sortie = (a: number) => {
    const dx = Math.cos(a), dy = Math.sin(a);
    return Math.min(dx > 0 ? (w + DEBORDE - I[0]) / dx : dx < 0 ? -(I[0] + DEBORDE) / dx : 1e9, dy > 0 ? (h + 1 - I[1]) / dy : dy < 0 ? -I[1] / dy : 1e9);
  };
  /** Une felure dont les noeuds commencent au cercle `ja`, a l'angle `angle(j)`. Entre deux noeuds, un point a peine devie : le verre casse presque droit. */
  const filer = (angle: (j: number) => number, ja: number, tete: Pt, b: number): Fil => {
    const noeuds: Pt[] = [tete], angles: number[] = [];
    let a = angle(ja);
    for (let j = ja + 1; j <= J; j++) { a = angle(j); angles[j] = a; noeuds.push(autour(a, R[j] * (j === J ? 1 : 0.84 + 0.32 * r()))); }
    const pts: Pt[] = [];
    noeuds.forEach((p, i) => {
      if (i) {
        const q = noeuds[i - 1], d = (r() - 0.5) * 0.05;
        pts.push([(p[0] + q[0]) / 2 - (p[1] - q[1]) * d, (p[1] + q[1]) / 2 + (p[0] - q[0]) * d]);
      }
      pts.push(p);
    });
    const s = pts.map(p => Math.hypot(p[0] - I[0], p[1] - I[1]));
    return { pts, s, angles, depuis: ja, long: sortie(a), b, depart: 0.36 + 0.34 * r(), larg: 2 + 4.6 * r() * r(), sens: r() < 0.5 ? -1 : 1, graine: r() * 100, vite: 0.75 + 0.5 * r() };
  };
  const pas = (Math.PI * 2) / RAYONS;
  const rayons = Array.from({ length: RAYONS }, (_, i) => {
    const rang = (i * 8 + 3) % RAYONS;                        // les premieres felures partent de tous les cotes
    const a0 = Math.PI + pas * (i + (r() - 0.5) * 0.56);
    let derive = 0;
    return filer(() => a0 + pas * (derive = borne(derive + (r() - 0.5) * 0.24, -0.16, 0.16)), 0, I, Math.min(max - 1, Math.floor((Math.max(0, rang - 2) / (RAYONS - 2)) * (max - 0.4))));
  });

  const contourne = contour(w, h), fils = [...rayons], arcs: Arc[] = [], morceaux: Morceau[] = [];
  const noeud = (f: Fil, j: number) => f.pts[(j - f.depuis) * 2];
  const chaine = (f: Fil, j0: number, j1: number) => f.pts.slice((j0 - f.depuis) * 2, (j1 - f.depuis) * 2 + 1);
  /** Une bande entre deux felures, debitee par des arcs. */
  const debiter = (g: Fil, d: Fil, ja: number, jb: number, avant: Arc | null): Arc | null => {
    let j0 = ja, dessous = avant;
    for (let j = ja + 1; j <= jb; j++) {
      const dernier = j === jb;
      if (!dernier && j > 3 && r() < REGLAGE.lames) continue;          // loin de l'impact, de longues lames
      let arc: Arc | null = null;
      if (j < J) {
        const A = noeud(g, j), B = noeud(d, j), b = 0.02 + 0.1 * r(), m: Pt = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], dm = Math.hypot(m[0] - I[0], m[1] - I[1]) || 1;
        const corde = Math.hypot(A[0] - B[0], A[1] - B[1]);
        arc = {
          pts: [A, [m[0] + ((m[0] - I[0]) / dm) * corde * b, m[1] + ((m[1] - I[1]) / dm) * corde * b], B], s: dm, g, d,
          b: j <= 2 ? r() * 2 : r() < 0.3 ? 99 : mele(Math.min(max - 3, j - 1), max - 1, r()),
          larg: 1.4 + 3.4 * r() * r(), sens: r() < 0.5 ? -1 : 1, graine: r() * 100,
        };
        arcs.push(arc);
      }
      const brut: Pt[] = [...chaine(g, j0, j), ...(arc ? [arc.pts[1]] : []), ...chaine(d, j0, j).reverse(), ...(dessous ? [dessous.pts[1]] : [])];
      const net = rogner(brut, contourne).filter((p, i, t) => { const q = t[(i + 1) % t.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.4; });
      let aire = 0, cx = 0, cy = 0;
      net.forEach((p, i) => { const q = net[(i + 1) % net.length], c = p[0] * q[1] - q[0] * p[1]; aire += c / 2; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; });
      if (net.length > 2 && Math.abs(aire) > 7) {
        const c: Pt = [cx / (6 * aire), cy / (6 * aire)], t = r() * Math.PI * 2;
        morceaux.push({ pts: aire < 0 ? net.reverse() : net, c, aire: Math.abs(aire), d: Math.hypot(c[0] - I[0], c[1] - I[1]), g, dr: d, arc,
          s0: R[j0], s1: R[j], nx: Math.cos(t) * (0.4 + 0.6 * r()), ny: Math.sin(t) * (0.4 + 0.6 * r()) });
      }
      j0 = j; dessous = arc;
    }
    return dessous;
  };
  for (let i = 0; i < RAYONS; i++) {
    const g = rayons[i], d = rayons[(i + 1) % RAYONS];
    // La fourche : une felure de plus nait en route, et partage la bande.
    const jf = Math.min(J - 1, 3 + Math.floor(r() * 3));
    const bas = debiter(g, d, 0, jf, null);
    let part = 0.5;                                          // toujours entre ses deux voisines
    const f = filer(j => mele(g.angles[j], d.angles[j] + (i === RAYONS - 1 ? Math.PI * 2 : 0), part = borne(part + (r() - 0.5) * 0.16, 0.36, 0.64)), jf, noeud(g, jf), Math.min(max - 1, Math.max(g.b, d.b) + 2));
    f.larg *= 0.6; f.long = Math.max(f.long, R[jf] + 1);
    fils.push(f);
    debiter(g, f, jf, J, null);
    debiter(f, d, jf, J, bas);
  }
  return { w, h, I, L, e, fils, arcs, morceaux };
}

/** Jusqu'ou court une felure apres `k` coups. `onde` : le front de la casse (px). */
function portee(f: Fil, k: number, onde: number): number {
  const age = borne(k - f.b), tete = f.depuis ? f.s[0] : 0;
  const u = age <= 0 ? 0 : (1 - Math.pow(1 - age, 3)) * mele(f.depart, 1, borne((k - f.b - 1) / 2.4));
  const max = f.long + 6;
  return Math.max(age <= 0 ? -1 : mele(tete, max, u), onde > tete ? Math.min(max, onde * f.vite) : -1);
}
const arcOuvert = (a: Arc, k: number, onde: number) =>
  Math.max(portee(a.g, k, onde) > a.s && portee(a.d, k, onde) > a.s ? borne((k - a.b) * 1.6) : 0, borne((onde - a.s) / 26));

/** Sans WebGL2 : les memes felures, au trait. */
export function tracer(vers: HTMLCanvasElement, g: Taille, k: number, marge: number, D: number) {
  vers.width = Math.round((g.w + 2 * marge) * D); vers.height = Math.round((g.h + 2 * marge) * D);
  const x = vers.getContext('2d');
  if (!x) return;
  x.scale(D, D); x.translate(marge, marge);
  x.beginPath(); x.rect(-DEBORDE, 0, g.w + 2 * DEBORDE, g.h + 1); x.clip();
  for (const [dx, c, l] of [[1.2, 'rgba(0,0,0,.5)', 2.4], [0, 'rgba(232,242,255,.9)', 1.1]] as const) {
    x.beginPath(); x.strokeStyle = c;
    for (const f of g.fils) { const s = portee(f, k, 0); f.pts.forEach((p, i) => { if (!i && s > f.s[0]) x.moveTo(p[0] + dx, p[1] + dx); else if (i && f.s[i] <= s) x.lineTo(p[0] + dx, p[1] + dx); }); }
    for (const a of g.arcs) if (arcOuvert(a, k, 0) > 0.5) a.pts.forEach((p, i) => (i ? x.lineTo(p[0] + dx, p[1] + dx) : x.moveTo(p[0] + dx, p[1] + dx)));
    x.lineWidth = l; x.stroke();
  }
}

/* -------------------------------------------------------------- le verre */

const LOIN = 900;   // la distance de l'oeil (px)

const TETE = `#version 300 es
precision highp float;
uniform vec2 u_ecran, u_orig, u_taille, u_I; uniform float u_L, u_lum, u_seul, u_t, u_lueur, u_vif;
uniform sampler2D u_photo;
const float LOIN = ${LOIN}.0;
float car(float x){ return x*x; }
float alea(vec2 p){ p = fract(p*vec2(123.34, 345.45)); p += dot(p, p+34.345); return fract(p.x*p.y); }
float bruit(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(alea(i), alea(i+vec2(1,0)), f.x), mix(alea(i+vec2(0,1)), alea(i+vec2(1,1)), f.x), f.y); }
vec4 photo(vec2 p){ return texture(u_photo, (p + ${BORD}.0)/(u_taille + ${2 * BORD}.0)); }
// La plaque a les coins ronds : rien ne se peint dehors.
float dedans(vec2 p){ vec2 a = vec2(-${DEBORDE}.0, 0.), b = u_taille + vec2(${DEBORDE}.0, 1.); vec2 q = abs(p-(a+b)*.5)-(b-a)*.5+${COIN}.0;
  float d = length(max(q,0.))+min(max(q.x,q.y),0.)-${COIN}.0; return 1.-smoothstep(-.6,.6,d); }
float boite(vec2 q, vec2 c, vec2 d, float f){ vec2 a = abs(q-c)-d; return (1.-smoothstep(0.,f,a.x))*(1.-smoothstep(0.,f,a.y)); }
// Ce que le verre reflete : un stade la nuit, ses rampes de projecteurs, une lueur doree au ras de la piste.
vec3 stade(vec3 d){
  float h = clamp(-d.y, -1., 1.); vec2 q = vec2(atan(d.x, d.z)+u_lum, asin(h));
  vec3 c = mix(vec3(.010,.016,.034), vec3(.075,.115,.21), smoothstep(-.7,.95,h));
  c += vec3(1.,.80,.55)*exp(-car((h+.30)/.17))*.17;
  float lampes = .55+.45*smoothstep(.25,.75,.5+.5*sin(q.x*46.))*smoothstep(.2,.8,.5+.5*sin(q.y*52.));
  c += vec3(1.,.975,.92)*boite(q, vec2(-.62,.50), vec2(.30,.12), .07)*3.4*lampes;
  c += vec3(.72,.88,1.)*boite(q, vec2(.86,.28), vec2(.07,.55), .10)*2.0;
  c += vec3(1.,.80,.42)*boite(q, vec2(.18,-.66), vec2(.62,.05), .09)*1.5;
  c += vec3(.85,.94,1.)*boite(q, vec2(-1.75,.15), vec2(.16,.50), .12)*2.2;
  c += vec3(1.,.95,.85)*boite(q, vec2(2.15,.45), vec2(.34,.12), .08)*2.8*lampes;
  return c;
}
// Derriere la vitre, pendant la casse : la nuit, et la lumiere de la Legende.
vec3 fond(vec2 p){
  vec2 q = (p-u_orig-u_I)/u_L; float r = length(q);
  vec2 a = r > 0. ? q/r : vec2(0.);
  float rais = bruit(a*4.5+u_t*.10)*bruit(a*11.-u_t*.13)*2.2;
  return vec3(.009,.012,.026)+vec3(.022,.032,.07)*exp(-r*1.4)
    + u_lueur*(vec3(1.,.90,.70)*exp(-r*r*11.)*.55+mix(vec3(1.,.90,.72), vec3(.36,.50,.86), smoothstep(.05,.75,r))*exp(-r*2.4)*(.14+.38*rais));
}
`;
const PROJETTE = `vec4 projette(vec3 p){ return vec4((p.x-u_ecran.x*.5)/(u_ecran.x*.5), -(p.y-u_ecran.y*.5)/(u_ecran.y*.5), 0., 1.-p.z/LOIN); }\n`;

const S = {
  // Une felure n'est pas un trait : c'est la tranche d'une cassure qui traverse l'epaisseur du verre, vue de biais.
  ruban: [`layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 p; out vec4 q; out vec2 n;
void main(){ p = a.xy; q = vec4(a.zw, b.x, b.w); n = b.yz; gl_Position = projette(vec3(a.xy+u_orig, 0.)); }`,
  `in vec2 p; in vec4 q; in vec2 n; out vec4 o; uniform float u_force;
void main(){
  float d = q.x, w = q.y, u = q.z, g = q.w, aa = max(fwidth(d), .35);
  float lent = bruit(vec2(u*.030, g)), fin = bruit(vec2(u*.33, d*.55+g)), strie = bruit(vec2(u*.11+d*.5, g*3.));
  float face = smoothstep(-aa,aa,d)*smoothstep(-aa,aa,w-d);
  vec3 N = normalize(vec3(n*(.62+.75*strie), .62+.5*lent));
  vec3 refl = stade(reflect(vec3(0.,0.,-1.), N));
  float brille = smoothstep(.34,.86,lent);
  // le contenu, casse et decale par la tranche ; chaque couleur devie un peu autrement
  vec2 dev = n*(3.+w*1.7)*(.5+lent);
  vec4 c = vec4(photo(p+dev*.86).r, photo(p+dev).g, photo(p+dev*1.14).b, photo(p+dev).a);
  vec3 corps = c.rgb*.62+vec3(.018,.030,.045)*(1.-c.a);
  corps += refl*(.30+.85*brille)+vec3(.42,.72,.72)*(.05+.22*brille*fin);
  float a = face*(.55+.40*brille);
  vec3 col = corps*a;
  float vif = 1.+u_vif*2.2;
  // l'arete de surface : vive, d'un blanc de verre ; celle du dessous, plus sourde
  float l0 = exp(-car(d/max(.62,aa*.8)))*(.22+1.05*pow(lent,1.3)+.25*fin)*vif;
  float l1 = exp(-car((d-w)/max(.5,aa*.75)))*(.10+.55*car(1.-lent)+.2*fin)*vif*smoothstep(.3,1.6,w);
  float noir = exp(-car((d+1.5)/1.1))*.42*(1.-l0)+exp(-car((d-w-1.2)/1.2))*.22;
  a = a+(1.-a)*noir; col *= 1.-noir*.6;
  col += vec3(.93,.98,1.)*l0+vec3(.70,.92,.95)*l1;
  a = max(a, clamp(max(l0,l1)*.9,0.,1.));
  if (u_seul > .5) { col = (refl*brille*face*.9+vec3(1.,.97,.9)*l0*smoothstep(.55,.8,lent)); a = 0.; }
  float m = dedans(p)*u_force; o = vec4(col*m, clamp(a,0.,1.)*m);
}`],
  // Chaque morceau encore en place penche d'un rien : le reflet saute de l'un a l'autre.
  facette: [`layout(location=0) in vec4 a; layout(location=1) in vec4 b; out vec2 p; out vec2 n; out vec4 q;
void main(){ p = a.xy; n = a.zw; q = b; gl_Position = projette(vec3(a.xy+u_orig, 0.)); }`,
  `in vec2 p; in vec2 n; in vec4 q; out vec4 o; uniform float u_force;
void main(){
  float ouvert = q.x, sombre = q.y, g = q.z;
  vec3 N = normalize(vec3(n*1.5, 1.)), refl = stade(reflect(vec3(0.,0.,-1.), N));
  float t = (p.x*.80+p.y*.62)/u_L+dot(n, vec2(1.5,1.1))+u_lum*.5;
  float nappe = exp(-car((t-.42)/.10))*.8+exp(-car((t-.61)/.022))+exp(-car((t-1.28)/.13))*.6;
  vec3 col = vec3(.80,.90,1.)*nappe*(.050+.085*ouvert)+refl*(.03+.26*ouvert);
  float a = 0.;
  vec2 dev = n*30.;
  vec4 c = vec4(photo(p+dev*.9).r, photo(p+dev).g, photo(p+dev*1.1).b, photo(p+dev).a);
  c.rgb += vec3(.022,.028,.048)*(1.-c.a);
  a = sombre; col += c.rgb*(.80+.35*q.w)*a;
  if (u_seul > .5) { col = refl*ouvert*.30; a = 0.; }
  float m = dedans(p)*u_force; o = vec4(col*m, a*m);
}`],
  // Le point d'impact : du verre broye, blanc, en grains qui brillent chacun de leur cote.
  broye: [`layout(location=0) in vec2 a; uniform float u_r; out vec2 p;
void main(){ p = u_I+a*u_r*1.7; gl_Position = projette(vec3(p+u_orig, 0.)); }`,
  `in vec2 p; out vec4 o; uniform float u_r, u_force;
void main(){
  vec2 v = p-u_I; float r = length(v)/u_r, an = atan(v.y,v.x);
  float bordure = .62+.50*bruit(vec2(cos(an),sin(an))*2.6+7.)+.22*bruit(vec2(cos(an),sin(an))*9.);
  float dans = 1.-smoothstep(bordure*.72, bordure, r);
  vec2 q = v/(2.6+3.4*r); vec2 id = vec2(0.); float d1 = 9., d2 = 9.; vec2 i = floor(q), f = fract(q);
  for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++) { vec2 c = vec2(x,y); vec2 h = vec2(alea(i+c), alea(i+c+41.)); float d = length(c+h-f);
    if (d < d1) { d2 = d1; d1 = d; id = i+c; } else if (d < d2) d2 = d; }
  vec2 n = vec2(alea(id+3.), alea(id+17.))*2.-1.;
  vec3 refl = stade(reflect(vec3(0.,0.,-1.), normalize(vec3(n*1.1, .8))));
  float fente = 1.-smoothstep(.02,.16,d2-d1), poudre = exp(-r*r*3.2);
  vec4 c = photo(p+n*7.);
  vec3 col = c.rgb*.45+vec3(.10,.13,.16)*alea(id)+refl*.75+vec3(.86,.94,.97)*(fente*.34+poudre*(.30+.45*alea(id+5.)));
  float a = dans*(.70+.28*poudre);
  // le cone du choc : un anneau net autour du point
  float anneau = exp(-car((r-.34)/.035))*.5*bruit(vec2(an*2.,3.));
  col = col*a+vec3(.95,.99,1.)*anneau*dans;
  if (u_seul > .5) { col = refl*dans*.9; a = 0.; }
  float m = dedans(p)*u_force; o = vec4(col*m, a*m);
}`],
  ecran: [`layout(location=0) in vec2 a; out vec2 v; void main(){ v = a*.5+.5; gl_Position = vec4(a,0.,1.); }`, ''],
  fond: ['', `in vec2 v; out vec4 o; uniform float u_voile;
void main(){ vec3 c = fond(vec2(v.x,1.-v.y)*u_ecran); o = vec4(c*u_voile, u_voile); }`],
  // Un eclat : une lame de verre avec son epaisseur, ses biseaux et sa tranche.
  eclat: [`layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 c; uniform mat3 u_M; uniform vec3 u_T;
out vec3 p; out vec3 n; out vec4 q; out vec3 vl;
void main(){ p = u_M*a+u_T; n = u_M*b; q = c; vl = transpose(u_M)*(vec3(u_ecran*.5, LOIN)-p); gl_Position = projette(p); }`,
  `in vec3 p; in vec3 n; in vec4 q; in vec3 vl; out vec4 o; uniform float u_libre, u_voile, u_ep, u_graine; uniform mat3 u_M;
void main(){
  vec3 V = normalize(vec3(u_ecran*.5, LOIN)-p), N = normalize(n); float sens = dot(N,V) < 0. ? -1. : 1.; N *= sens;
  float genre = q.z, ndv = clamp(dot(N,V),0.,1.);
  vec3 col; float a;
  if (genre > 1.5) {
    // la tranche : des ondes de cassure, et le vert d'eau du verre epais
    float ond = bruit(vec2(q.w*.16, p.z*.05+u_graine))+.5*bruit(vec2(q.w*.55, u_graine*7.));
    N = normalize(N+(u_M*vec3(0.,0.,1.))*(ond-.75)*.9);
    vec3 refl = stade(reflect(-V,N)); float f = .22+.78*pow(1.-ndv,3.);
    col = mix(vec3(.02,.105,.105), vec3(.36,.80,.76), ond*ond*.75)*(.45+.35*u_lueur)+refl*(f+.35)+fond(p.xy+N.xy*140.)*.6;
    a = .86;
  } else {
    vec3 refl = stade(reflect(-V,N)); float f = .075+.925*pow(1.-ndv,3.6);
    // le contenu est imprime au dos : l'epaisseur le decale, chaque couleur un peu autrement
    vec3 Vl = normalize(vl); vec2 dev = -Vl.xy/max(abs(Vl.z),.28)*u_ep*.55;
    if (genre > .5) dev += (transpose(u_M)*N).xy*7.;
    dev *= mix(.0,1.,u_libre*.85+.15);
    vec4 c = vec4(photo(q.xy+dev*.90).r, photo(q.xy+dev).g, photo(q.xy+dev*1.10).b, photo(q.xy+dev).a);
    float vifc = max(c.r,max(c.g,c.b)), garde = smoothstep(.10,.42,vifc);
    float ac = c.a*mix(1., mix(.14,.74,garde), u_libre);
    vec3 cc = c.a > .001 ? c.rgb/c.a : vec3(0.);
    // au travers : ce qu'il y a derriere, devie, avec la teinte du verre
    vec3 trav = fond(p.xy+N.xy*(120.*(1.-ndv)+30.)+dev*2.)*vec3(.80,.97,.95)+vec3(.010,.022,.024)*u_libre;
    float opaque = mix(1., .62, u_libre)*u_voile;
    a = ac+(1.-ac)*opaque*step(.001,u_voile);
    col = cc*ac*mix(1., .74+.55*bruit(q.xy*.018+u_graine), u_libre*.8)+trav*(1.-ac)*opaque+cc*garde*fond(p.xy+N.xy*90.)*.8*u_libre;
    float t = (p.x*.80+p.y*.62-dot(u_orig,vec2(.80,.62)))/u_L+dot(N.xy, vec2(1.5,1.1))+u_lum*.5;
    float nappe = exp(-car((t-.42)/.10))*.8+exp(-car((t-.61)/.022))+exp(-car((t-1.28)/.13))*.6+exp(-car((t+.55)/.16))*.7;
    col += vec3(.84,.92,1.)*nappe*(.07+.17*u_libre);
    float r2 = genre > .5 ? .55 : 1.;
    col += refl*(f*1.25+(genre > .5 ? .30 : .035)*(.35+.65*u_libre));
    a = max(a, clamp(f*.8+u_libre*.05,0.,1.));
    if (sens < 0.) col *= .72;
  }
  o = vec4(col, clamp(a,0.,1.));
}`],
  // Les miettes : des centaines de grains qui tournent et accrochent la lumiere.
  miette: [`layout(location=0) in vec2 a; layout(location=1) in vec3 b; layout(location=2) in vec4 c; layout(location=3) in vec2 d; out vec3 p; out vec3 n; out float g;
vec3 tourne(vec4 q, vec3 v){ return v+2.*cross(q.xyz, cross(q.xyz,v)+q.w*v); }
void main(){ float i = float(gl_VertexID); vec2 e = a*(.55+.8*vec2(alea(vec2(d.y,i)), alea(vec2(i,d.y+3.)))); p = b+tourne(c, vec3(e*d.x, 0.)); n = tourne(c, vec3(0.,0.,1.)); g = d.y; gl_Position = projette(p+vec3(u_orig,0.)*0.); }`,
  `in vec3 p; in vec3 n; in float g; out vec4 o; uniform float u_force;
void main(){ vec3 V = normalize(vec3(u_ecran*.5, LOIN)-p), N = normalize(n); if (dot(N,V)<0.) N = -N;
  vec3 refl = stade(reflect(-V,N)); float f = .25+.75*pow(1.-clamp(dot(N,V),0.,1.),3.);
  vec3 col = refl*(.8+f)+vec3(.16,.30,.30)*.22+fond(p.xy+N.xy*160.)*.25; o = vec4(col*u_force, .26*u_force); }`],
  clair: ['', `in vec2 v; out vec4 o; uniform sampler2D u_a; uniform vec2 u_px;
void main(){ vec3 c = vec3(0.); for (int i=0;i<4;i++) c += texture(u_a, v+(vec2(i&1,i>>1)*2.-1.)*u_px).rgb*.25; float m = .3*max(c.r,max(c.g,c.b))+.7*min(c.r,min(c.g,c.b)); o = vec4(c*smoothstep(.55,1.,m),1.); }  // ce qui est blanc rayonne, pas le jaune des boutons
`],
  flou: ['', `in vec2 v; out vec4 o; uniform sampler2D u_a; uniform vec2 u_px;
void main(){ vec3 c = texture(u_a,v).rgb*.227; c += (texture(u_a,v+u_px*1.385).rgb+texture(u_a,v-u_px*1.385).rgb)*.316; c += (texture(u_a,v+u_px*3.231).rgb+texture(u_a,v-u_px*3.231).rgb)*.0703; o = vec4(c,1.); }`],
  rendu: ['', `in vec2 v; out vec4 o; uniform sampler2D u_a, u_b; uniform float u_eclat, u_flash;
void main(){ vec4 c = texture(u_a,v); vec3 b = texture(u_b,v).rgb*u_eclat; vec2 q = (vec2(v.x,1.-v.y)*u_ecran-u_orig-u_I)/u_L; float f = u_flash*(.35+.65*exp(-dot(q,q)*1.6));
  c.rgb += b; c.a = clamp(c.a+max(b.r,max(b.g,b.b))*.35,0.,1.); c.rgb = mix(c.rgb, vec3(1.,.985,.95), f); c.a = mix(c.a,1.,f); o = c; }`],
} as const;

interface Corps { m: Morceau; debut: number; n: number; p: [number, number, number]; v: [number, number, number]; axe: [number, number, number]; ang: number; va: number; pli: number; z: number; mat: Float32Array }
interface Miette { p: [number, number, number]; v: [number, number, number]; axe: [number, number, number]; ang: number; va: number; taille: number; g: number; vie: number }

export interface Casse {
  /** ou est le panneau, en px du panneau, et de combien le menu le reduit (null quand il a disparu) */ ou: () => { x: number; y: number; z: number } | null;
  quand: (quoi: 'crepite' | 'souffle' | 'eclat') => void;
}

const CREPITE = 0.95, RETIENT = 0.26;

export class Vitre {
  readonly toile = document.createElement('canvas');
  private gl: WebGL2RenderingContext;
  private progs = new Map<string, { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }>();
  private bufs = new Map<string, WebGLBuffer>();
  private textures: WebGLTexture[] = [];
  private image: WebGLTexture;
  private cible: { w: number; h: number; ms: WebGLFramebuffer; rb: WebGLRenderbuffer; net: WebGLFramebuffer; t: WebGLTexture; petits: { f: WebGLFramebuffer; t: WebGLTexture }[]; pw: number; ph: number } | null = null;
  private W = 1; private H = 1; private ox = 0; private oy = 0;
  private lum = 0; private lueur = 0; private vif = 0; private t = 0;
  private boucle = 0;
  private corps: Corps[] = [];
  private miettes: Miette[] = [];
  private morte = false;
  private flous: readonly number[] = REGLAGE.flous;
  /** Ce que contiennent les tampons : au meme etat, on ne les refait pas. */
  private etats = { facettes: '', rubans: '', nf: 0, nr: 0 };
  private forcer: (() => void) | null = null;

  constructor(readonly g: Taille) {
    const gl = this.toile.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: ECONOME ? 'default' : 'high-performance', failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error('pas de webgl2');
    this.gl = gl;
    this.toile.addEventListener('webglcontextlost', e => { e.preventDefault(); this.forcer?.(); this.liberer(); });
    this.image = this.texture(1, 1);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.frontFace(gl.CW);
    this.remplir('carre', new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.compiler();
  }

  /** Lance tous les programmes d'un coup : la carte les compile de son cote, la page ne s'arrete pas. */
  private compiler() {
    const gl = this.gl;
    for (const nom of Object.keys(S) as (keyof typeof S)[]) {
      if (nom === 'ecran') continue;
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, TETE + PROJETTE + (S[nom][0] || S.ecran[0])], [gl.FRAGMENT_SHADER, TETE + S[nom][1]]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      this.progs.set(nom, { p, u: new Map() });
    }
  }
  /** Attend que la carte ait fini. Leve une erreur si un programme ne passe pas. */
  async prete() {
    const gl = this.gl, par = gl.getExtension('KHR_parallel_shader_compile');
    for (let i = 0; par && i < 200 && !this.morte && ![...this.progs.values()].every(q => gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)); i++) await new Promise(r => setTimeout(r, 16));
    if (this.morte) return;
    for (const [nom, q] of this.progs) if (!gl.getProgramParameter(q.p, gl.LINK_STATUS) && !gl.isContextLost())
      throw new Error(`${nom} : ${gl.getProgramInfoLog(q.p)} ${(gl.getAttachedShaders(q.p) ?? []).map(x => gl.getShaderInfoLog(x)).join(' ')}`);
  }

  poser(photo: HTMLCanvasElement) {
    if (this.morte) return;
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.image);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  /** Rend la carte graphique et sa memoire : les courses 3D en ont besoin. */
  liberer() {
    if (this.morte) return;
    this.morte = true; this.forcer = null;
    cancelAnimationFrame(this.boucle);
    this.toile.remove();
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  get finie() { return this.morte; }

  /* ---- les outils ---- */
  private texture(w: number, h: number) {
    const gl = this.gl, t = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.textures.push(t);
    return t;
  }
  private remplir(nom: string, d: Float32Array) {
    const gl = this.gl;
    let b = this.bufs.get(nom);
    if (!b) { b = gl.createBuffer()!; this.bufs.set(nom, b); }
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW);
  }
  /** Lie un tampon aux entrees 0, 1, 2... de tailles donnees. */
  private lier(nom: string, tailles: number[], depart = 0, parInstance = 0) {
    const gl = this.gl, pas = tailles.reduce((a, b) => a + b, 0) * 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.get(nom)!);
    let o = 0;
    tailles.forEach((n, i) => { gl.enableVertexAttribArray(depart + i); gl.vertexAttribPointer(depart + i, n, gl.FLOAT, false, pas, o); gl.vertexAttribDivisor(depart + i, parInstance); o += n * 4; });
    for (let i = depart + tailles.length; i < 4; i++) gl.disableVertexAttribArray(i);
  }
  private prendre(nom: keyof typeof S, u: Record<string, number | number[]> = {}) {
    const gl = this.gl;
    const q = this.progs.get(nom)!;
    gl.useProgram(q.p);
    const tout: Record<string, number | number[]> = { u_ecran: [this.W, this.H], u_orig: [this.ox, this.oy], u_taille: [this.g.w, this.g.h], u_I: this.g.I, u_L: this.g.L,
      u_lum: this.lum, u_t: this.t, u_lueur: this.lueur, u_vif: this.vif, u_seul: 0, ...u };
    for (const k in tout) this.regler(q, k, tout[k]);
    return q;
  }
  private regler(q: { p: WebGLProgram; u: Map<string, WebGLUniformLocation | null> }, k: string, v: number | number[] | Float32Array) {
    const gl = this.gl;
    let l = q.u.get(k);
    if (l === undefined) { l = gl.getUniformLocation(q.p, k); q.u.set(k, l); }
    if (!l) return;
    if (typeof v === 'number') { if (k === 'u_photo' || k === 'u_a' || k === 'u_b') gl.uniform1i(l, v); else gl.uniform1f(l, v); }
    else if (v.length === 2) gl.uniform2fv(l, v); else if (v.length === 3) gl.uniform3fv(l, v); else gl.uniformMatrix3fv(l, false, v);
  }

  /** Ouvre une image de W x H (px de la page), a la densite D. */
  private ouvrir(W: number, H: number, D: number) {
    const gl = this.gl, w = Math.max(1, Math.round(W * D)), h = Math.max(1, Math.round(H * D));
    this.W = W; this.H = H;
    if (!this.cible || this.cible.w !== w || this.cible.h !== h) {
      if (this.cible) { const c = this.cible; gl.deleteFramebuffer(c.ms); gl.deleteFramebuffer(c.net); gl.deleteRenderbuffer(c.rb); gl.deleteTexture(c.t); c.petits.forEach(q => { gl.deleteFramebuffer(q.f); gl.deleteTexture(q.t); }); }
      this.toile.width = w; this.toile.height = h;
      const ms = gl.createFramebuffer()!, rb = gl.createRenderbuffer()!;
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
      const sur = (t: WebGLTexture) => { const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
      const t = this.texture(w, h), net = sur(t), pw = Math.max(1, w >> 2), ph = Math.max(1, h >> 2);
      const petits = [0, 1].map(() => { const q = this.texture(pw, ph); return { t: q, f: sur(q) }; });
      this.cible = { w, h, ms, rb, net, t, petits, pw, ph };
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.cible.ms); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.image);
  }

  /** Ferme l'image : lisse, fait rayonner ce qui brille, et l'envoie a l'ecran. */
  private fermer(eclat: number, flash = 0) {
    const gl = this.gl, c = this.cible!;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, c.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, c.net);
    gl.blitFramebuffer(0, 0, c.w, c.h, 0, 0, c.w, c.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.BLEND);
    this.lier('carre', [2]);
    const passe = (vers: WebGLFramebuffer | null, de: WebGLTexture, nom: 'clair' | 'flou', px: number[]) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, vers); gl.viewport(0, 0, c.pw, c.ph); gl.bindTexture(gl.TEXTURE_2D, de);
      this.prendre(nom, { u_a: 0, u_px: px }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    passe(c.petits[0].f, c.t, 'clair', [1 / c.w, 1 / c.h]);
    for (const e of this.flous) { passe(c.petits[1].f, c.petits[0].t, 'flou', [e / c.pw, 0]); passe(c.petits[0].f, c.petits[1].t, 'flou', [0, e / c.ph]); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.w, c.h);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, c.petits[0].t); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c.t);
    this.prendre('rendu', { u_a: 0, u_b: 1, u_eclat: eclat, u_flash: flash }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.enable(gl.BLEND);
  }

  /* ---- la vitre en place ---- */

  /** Les felures ouvertes apres `k` coups, en rubans. */
  private rubans(k: number, onde: number, p: number): Float32Array {
    const v: number[] = [], { e } = this.g;
    const tirer = (pts: Pt[], us: number[], larg: (i: number) => number, sens: number, graine: number) => {
      const nor = pts.map((_, i): Pt => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(-(b[1] - a[1]) / d) * sens, ((b[0] - a[0]) / d) * sens]; });
      const coin = (i: number, cote: number) => { const l = larg(i), d = cote ? l + 3 : -3; v.push(pts[i][0] + nor[i][0] * d, pts[i][1] + nor[i][1] * d, d, l, us[i], nor[i][0], nor[i][1], graine); };
      for (let i = 1; i < pts.length; i++) { coin(i - 1, 0); coin(i - 1, 1); coin(i, 0); coin(i, 0); coin(i - 1, 1); coin(i, 1); }
    };
    const epais = (0.45 + 0.6 * p) * e;
    for (const f of this.g.fils) {
      const s = portee(f, k, onde);
      if (s <= f.s[0] + 1) continue;
      const pts: Pt[] = [], us: number[] = [];
      for (let i = 0; i < f.pts.length; i++) {
        if (f.s[i] <= s) { pts.push(f.pts[i]); us.push(f.s[i]); continue; }
        const u = (s - f.s[i - 1]) / ((f.s[i] - f.s[i - 1]) || 1);
        if (u > 0.01) { pts.push([mele(f.pts[i - 1][0], f.pts[i][0], u), mele(f.pts[i - 1][1], f.pts[i][1], u)]); us.push(s); }
        break;
      }
      const finie = s >= f.long;
      if (pts.length > 1) tirer(pts, us, i => f.larg * epais * (finie ? 1 : Math.pow(borne((s - us[i]) / (90 * e)), 0.65)) * (0.55 + 0.45 * borne(us[i] / (30 * e))), f.sens, f.graine);
    }
    for (const a of this.g.arcs) {
      const o = arcOuvert(a, k, onde);
      if (o <= 0.02) continue;
      const pts = o < 0.5 ? [a.pts[0], [mele(a.pts[0][0], a.pts[1][0], o * 2), mele(a.pts[0][1], a.pts[1][1], o * 2)] as Pt] : [a.pts[0], a.pts[1], [mele(a.pts[1][0], a.pts[2][0], o * 2 - 1), mele(a.pts[1][1], a.pts[2][1], o * 2 - 1)] as Pt];
      let u = 0;
      tirer(pts, pts.map((q, i) => (u += i ? Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) : 0)), () => a.larg * epais, a.sens, a.graine);
    }
    return new Float32Array(v);
  }

  private enPlace(k: number, max: number, onde: number, force: number, seul: boolean, facettes = true) {
    const gl = this.gl, p = borne(k / max), u = { u_photo: 0, u_seul: seul ? 1 : 0, u_force: force };
    const etat = `${k.toFixed(4)}/${onde.toFixed(1)}`;
    if (facettes && this.etats.facettes !== etat) {
      const v: number[] = [], pres = (46 + 90 * p) * this.g.e;
      for (const m of this.g.morceaux) {
        const ok = (f: Fil) => borne((portee(f, k, onde) - m.s0) / (m.s1 - m.s0));
        const o = (ok(m.g) + ok(m.dr) + (m.arc ? arcOuvert(m.arc, k, onde) : 1)) / 3, pli = o * o * (0.07 + 0.17 * p);
        const sombre = marche(0.6, 1, o) * marche(pres, pres * 0.45, m.d) * 0.94;
        for (let i = 0; i < m.pts.length; i++) for (const q of [m.c, m.pts[i], m.pts[(i + 1) % m.pts.length]]) v.push(q[0], q[1], m.nx * pli, m.ny * pli, o, sombre, m.g.graine, m.nx * o);
      }
      this.remplir('facettes', new Float32Array(v));
      this.etats.facettes = etat; this.etats.nf = v.length / 8;
    }
    if (facettes) { this.lier('facettes', [4, 4]); this.prendre('facette', u); gl.drawArrays(gl.TRIANGLES, 0, this.etats.nf); }
    if (this.etats.rubans !== etat) {
      const r = this.rubans(k, onde, p);
      this.remplir('rubans', r);
      this.etats.rubans = etat; this.etats.nr = r.length / 8;
    }
    if (this.etats.nr) { this.lier('rubans', [4, 4]); this.prendre('ruban', u); gl.drawArrays(gl.TRIANGLES, 0, this.etats.nr); }
    this.lier('carre', [2]);
    this.prendre('broye', { ...u, u_r: (7 + 15 * p) * this.g.e }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /**
   * L'etat apres `k` coups, recopie dans une toile 2D qui deborde de `marge`.
   * `seul` : rien que les reflets, sous une autre lumiere — la page les fait
   * respirer par-dessus, sans rien recalculer.
   */
  auRepos(vers: HTMLCanvasElement, k: number, max: number, marge: number, D: number, seul = false, vif = 0) {
    if (this.morte) return;
    const W = this.g.w + 2 * marge, H = this.g.h + 2 * marge;
    this.ox = this.oy = marge; this.lum = seul ? 0.42 : 0; this.lueur = 0; this.vif = vif;
    this.ouvrir(W, H, D);
    if (k > 0) { this.enPlace(k, max, 0, 1, seul); if (!seul) this.peindreMiettes(1); }
    this.fermer(seul ? 0.9 : 0.55 + 0.5 * vif);
    const c = this.cible!;
    if (vers.width !== c.w || vers.height !== c.h) { vers.width = c.w; vers.height = c.h; }
    const x = vers.getContext('2d');
    if (x) { x.clearRect(0, 0, c.w, c.h); x.drawImage(this.toile, 0, 0); }
  }

  /* ---- les miettes ---- */

  /** Une gerbe de grains depuis (x, y), dans le repere de la toile. */
  semer(nb: number, x: number, y: number, etale: number, force: number) {
    const h = Math.random;
    nb = Math.ceil(nb * REGLAGE.miettes);
    for (let i = 0; i < nb; i++) {
      const a = h() * Math.PI * 2, d = Math.sqrt(h()) * etale, v = (60 + 420 * h() * h()) * force, l = Math.hypot(1, 1, 1);
      this.miettes.push({ p: [x + Math.cos(a) * d, y + Math.sin(a) * d, 4], v: [Math.cos(a) * v, Math.sin(a) * v - 120 * force * h(), (80 + 620 * h() * h()) * force],
        axe: [(h() * 2 - 1) / l, (h() * 2 - 1) / l, (h() * 2 - 1) / l], ang: h() * 6, va: (h() - 0.5) * 34, taille: (0.8 + 4 * Math.pow(h(), 3.4)) * this.g.e, g: h() * 50, vie: 0 });
    }
  }
  /** Fait vivre les grains ; rend ce qu'il en reste. */
  bouger(dt: number, bas: number) {
    for (const m of this.miettes) { m.v[1] += 1700 * dt; m.p[0] += m.v[0] * dt; m.p[1] += m.v[1] * dt; m.p[2] += m.v[2] * dt; m.ang += m.va * dt; m.vie += dt; }
    this.miettes = this.miettes.filter(m => m.p[1] < bas + 60 && m.p[2] < LOIN - 40);
    return this.miettes.length;
  }
  private peindreMiettes(force: number) {
    const n = this.miettes.length, gl = this.gl;
    if (!n) return;
    const v = new Float32Array(n * 9);
    this.miettes.forEach((m, i) => { const s = Math.sin(m.ang / 2), l = Math.hypot(...m.axe) || 1; v.set([m.p[0], m.p[1], m.p[2], (m.axe[0] / l) * s, (m.axe[1] / l) * s, (m.axe[2] / l) * s, Math.cos(m.ang / 2), m.taille, m.g], i * 9); });
    this.remplir('miettes', v);
    if (!this.bufs.has('tri')) this.remplir('tri', new Float32Array([-1, -0.8, 1.1, -0.2, -0.2, 1]));
    this.lier('miettes', [3, 4, 2], 1, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs.get('tri')!); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(0, 0);
    this.prendre('miette', { u_force: force }); gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, n);
    for (let i = 1; i < 4; i++) gl.vertexAttribDivisor(i, 0);
  }

  /* ---- la casse ---- */

  /** Chaque morceau devient une lame : deux faces, deux biseaux, une tranche. */
  private lames(ep: number) {
    const v: number[] = [], r = tirage(9077);
    this.corps = this.g.morceaux.map(m => {
      const debut = v.length / 10, n = m.pts.length, [cx, cy] = m.c, P = m.pts.map(([x, y]): Pt => [x - cx, y - cy]);
      const perim = P.reduce((s, p, i) => s + Math.hypot(p[0] - P[(i + 1) % n][0], p[1] - P[(i + 1) % n][1]), 0);
      const b = Math.min(1.7 * this.g.e, (0.5 * m.aire) / perim), z = ep / 2, zb = z - b;
      const cote = P.map((p, i): Pt => { const q = P[(i + 1) % n], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / d, -(q[0] - p[0]) / d]; });
      const dedans = P.map((p, i): Pt => { const a = cote[(i + n - 1) % n], c = cote[i], l = Math.max(0.5, 1 + a[0] * c[0] + a[1] * c[1]); return [p[0] - ((a[0] + c[0]) / l) * b, p[1] - ((a[1] + c[1]) / l) * b]; });
      type V3 = [number, number, number];
      const tri = (A: V3, B: V3, C: V3, N: V3, genre: number, u: [number, number, number]) => {
        const s = ((B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])) * N[0] + ((B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2])) * N[1] + ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) * N[2];
        const pose = (q: V3, uu: number) => v.push(q[0], q[1], q[2], N[0], N[1], N[2], q[0] + cx, q[1] + cy, genre, uu);
        pose(A, u[0]); if (s >= 0) { pose(B, u[1]); pose(C, u[2]); } else { pose(C, u[2]); pose(B, u[1]); }
      };
      let long = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, l = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), N = cote[i], u0 = long, u1 = long + l;
        long = u1;
        for (const s of [1, -1]) {
          tri([0, 0, z * s], [...dedans[i], z * s], [...dedans[j], z * s], [0, 0, s], 0, [0, 0, 0]);
          const nb: V3 = [N[0] * 0.74, N[1] * 0.74, 0.67 * s];
          tri([...dedans[i], z * s], [...P[i], zb * s], [...P[j], zb * s], nb, 1, [u0, u0, u1]);
          tri([...dedans[i], z * s], [...P[j], zb * s], [...dedans[j], z * s], nb, 1, [u0, u1, u1]);
        }
        tri([...P[i], zb], [...P[i], -zb], [...P[j], -zb], [N[0], N[1], 0], 2, [u0, u0, u1]);
        tri([...P[i], zb], [...P[j], -zb], [...P[j], zb], [N[0], N[1], 0], 2, [u0, u1, u1]);
      }
      const a = r() * Math.PI * 2;
      return { m, debut, n: v.length / 10 - debut, p: [cx, cy, 0], v: [0, 0, 0], axe: [Math.cos(a), Math.sin(a), (r() - 0.5) * 0.5], ang: 0, va: 0, pli: (1.6 + 3.4 * r()) * (Math.PI / 180), z: r() - 0.5, mat: new Float32Array(9) } as Corps;
    });
    this.remplir('lames', new Float32Array(v));
  }

  private peindreLames(libre: number, voile: number, ep: number) {
    const gl = this.gl;
    this.corps.sort((a, b) => a.p[2] - b.p[2]);
    this.lier('lames', [3, 3, 4]);
    const q = this.prendre('eclat', { u_photo: 0, u_libre: libre, u_voile: voile, u_ep: ep });
    gl.enable(gl.CULL_FACE);
    for (const c of this.corps) {
      const l = Math.hypot(...c.axe) || 1, [x, y, z] = [c.axe[0] / l, c.axe[1] / l, c.axe[2] / l], s = Math.sin(c.ang), k = Math.cos(c.ang), t = 1 - k;
      c.mat.set([t * x * x + k, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + k, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + k]);
      this.regler(q, 'u_M', c.mat); this.regler(q, 'u_T', [c.p[0] + this.ox, c.p[1] + this.oy, c.p[2]]); this.regler(q, 'u_graine', c.m.g.graine + c.m.d);
      if (libre > 0.02) { gl.cullFace(gl.FRONT); gl.drawArrays(gl.TRIANGLES, c.debut, c.n); }
      gl.cullFace(gl.BACK); gl.drawArrays(gl.TRIANGLES, c.debut, c.n);
    }
    gl.disable(gl.CULL_FACE);
  }

  /** Les lames, taillees d'avance : le faire au moment de la casse ferait un accroc. */
  preparer() { if (!this.corps.length) this.lames(7 * this.g.e); }

  /** La vitre crepite, se retient, et cede. Rend de quoi la faire ceder tout de suite. */
  casser({ ou, quand }: Casse): () => void {
    const { g } = this, ep = 7 * g.e;
    this.preparer();
    Object.assign(this.toile.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'auto', zIndex: '82' });
    this.toile.setAttribute('aria-hidden', 'true');
    // L'accueil est dans le noir pendant qu'elle crepite : un doigt fait ceder la vitre, il ne touche pas un bouton invisible.
    this.toile.onclick = () => ceder();
    let D = Math.min(REGLAGE.densite, window.devicePixelRatio || 1, Math.sqrt((ECONOME ? 1e6 : 4.2e6) / (innerWidth * innerHeight)));
    let avant = 0, t = 0, t3 = -1, soufflee = false, images = 0, somme = 0, z = 1, W = innerWidth, H = innerHeight;

    const ceder = () => {
      if (t3 >= 0) return;
      t3 = 0;
      this.toile.style.pointerEvents = 'none';
      const r = Math.random;
      for (const c of this.corps) {
        const dx = (c.m.c[0] - g.I[0]) / (c.m.d || 1), dy = (c.m.c[1] - g.I[1]) / (c.m.d || 1), pres = Math.exp(-c.m.d / (0.4 * g.L)), lourd = 1 / (1 + c.m.aire / (7000 * g.e * g.e));
        const v = (110 + 430 * r()) * (0.55 + pres) * (0.6 + 0.5 * lourd);
        c.v = [dx * v + (r() - 0.5) * 90, dy * v * 0.9 + (r() - 0.5) * 90 - 130 * r(), (90 + 980 * Math.pow(r(), 2)) * (0.32 + pres) * (0.45 + 0.75 * lourd)];
        c.axe = [-dy + (r() - 0.5) * 0.9, dx + (r() - 0.5) * 0.9, (r() - 0.5) * 0.7];
        c.va = (r() < 0.8 ? 1 : -1) * (1.5 + 6.5 * r()) * (0.35 + 0.9 * lourd);
      }
      this.semer(150, this.ox + g.I[0], this.oy + g.I[1], g.L * 0.16, 1.5);
      this.semer(170, this.ox + g.w / 2, this.oy + g.h / 2, g.w * 0.46, 0.8);
      quand('eclat');
    };
    this.forcer = ceder;

    const pas = (maintenant: number) => {
      if (this.morte) return;
      try { image(maintenant); } catch (e) { console.warn('vitre', e); ceder(); this.liberer(); }
    };
    const image = (maintenant: number) => {
      const brut = avant ? (maintenant - avant) / 1000 : 0, dt = Math.min(0.05, brut);
      avant = maintenant; t += dt; this.t = t;
      // Trop lent quand meme : l'image s'allege, par paliers, avant que la vitre ne cede.
      if (t > 0.1 && t3 < 0) { images++; somme += brut; if (images === 12) { if (somme / images > 0.026) { D *= 0.7; if (somme / images > 0.045) this.flous = []; } images = 0; somme = 0; } }
      const r = t3 < 0 ? ou() : null;
      if (r) { this.ox = r.x; this.oy = r.y; z = r.z; }
      W = innerWidth / z; H = innerHeight / z;
      let voile = 0.94, libre = 0.4, flash = 0;
      if (t3 < 0) {
        // Elle crepite : la toile de felures gagne tout, chaque morceau se dechausse.
        const u = borne(t / CREPITE), onde = Math.pow(u, 1.5) * g.L * 1.5, tend = borne((t - CREPITE) / RETIENT), rentre = tend * tend * (3 - 2 * tend);
        voile = 0.94 * marche(0, 0.55, t); libre = 0.42 * marche(0.15, 1, u);
        this.lueur = 0.10 + 0.55 * u * u + 0.55 * rentre; this.lum = 0.10 * u; this.vif = 0.6 * u;
        for (const c of this.corps) {
          const o = marche(0, 60, onde - c.m.d) * (0.35 + 0.65 * u), d = c.m.d || 1;
          c.ang = c.pli * o * (1 - 0.5 * rentre);
          c.p = [c.m.c[0] + ((c.m.c[0] - g.I[0]) / d) * 2.6 * o * (1 - 0.7 * rentre), c.m.c[1] + ((c.m.c[1] - g.I[1]) / d) * 2.6 * o * (1 - 0.7 * rentre), c.z * 13 * o - 30 * rentre];
        }
        if (t > CREPITE && !soufflee) { soufflee = true; quand('souffle'); }
        this.ouvrir(W, H, D * z);
        this.lier('carre', [2]); this.prendre('fond', { u_voile: voile }); this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4);
        this.peindreLames(libre, voile, ep);
        this.enPlace(10, 10, onde, 1 - 0.45 * marche(0.6, 1, u) - 0.3 * rentre, false, false);
        this.fermer(0.7 + 0.4 * u);
        if (t > CREPITE + RETIENT) ceder();
      } else {
        // Elle cede : un eclair, puis le temps se suspend, le verre flotte ; et tout tombe.
        t3 += dt;
        const vite = 0.13 + 0.87 * Math.exp(-t3 / 0.055) + 0.95 * marche(0.72, 1.35, t3), ds = dt * vite;
        for (const c of this.corps) { c.v[1] += 1650 * ds; c.p = [c.p[0] + c.v[0] * ds, c.p[1] + c.v[1] * ds, c.p[2] + c.v[2] * ds]; c.ang += c.va * ds; }
        this.corps = this.corps.filter(c => c.p[1] + this.oy < H + 260 && c.p[2] < LOIN - 60);
        this.bouger(ds, H);
        voile = 0.94 * (1 - marche(0.28, 1.05, t3)); libre = 0.42 + 0.58 * marche(0, 0.16, t3);
        this.lueur = 0.22 + 0.62 * Math.exp(-t3 * 3.2); this.lum = 0.10 + 0.22 * t3; flash = 0.62 * Math.exp(-t3 / 0.04);
        this.ouvrir(W, H, D * z);
        if (voile > 0.003) { this.lier('carre', [2]); this.prendre('fond', { u_voile: voile }); this.gl.drawArrays(this.gl.TRIANGLE_STRIP, 0, 4); }
        this.peindreLames(libre, voile, ep);
        this.peindreMiettes(1);
        this.fermer(1.1, flash);
        if (t3 > 4 || (!this.corps.length && !this.miettes.length)) { this.liberer(); return; }
      }
      if (!this.toile.isConnected) document.body.appendChild(this.toile);
      this.boucle = requestAnimationFrame(pas);
    };
    quand('crepite');
    this.boucle = requestAnimationFrame(pas);
    return ceder;
  }
}
