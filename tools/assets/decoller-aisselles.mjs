// LES AISSELLES SE DECOLLENT (24/12/2026). Meshy livre certains corps bras baisses avec le haut du bras SOUDE au flanc :
// chez Inti, sur quatorze centimetres sous l'epaule. Bras au ciel, le maillage tendait une « aile » entre le bras et la
// hanche ; changer les poids ne fait que changer la couleur de l'aile (essaye). On decoud donc la soudure :
//   1. la couture : le chemin le plus creux entre le bras et le thorax (coupe minimale, les plis coutent peu) ;
//   2. sous `--garde` (2,8 cm sous l'epaule : le creux qui reste), ses points se dedoublent, un pour chaque cote ;
//   3. chaque cote se referme par une piece — la peau du bras, le tissu du flanc —, invisible bras baisses ;
//   4. le flanc suit la colonne, le bras suit l'humerus ; les deux se rejoignent en douceur dans le creux.
// Le reste du corps (geometrie, textures, squelette) ne change pas.
//   node tools/assets/decoller-aisselles.mjs entree.glb sortie.glb [--garde 0.028] [--manche]
// `--manche` : le bras est couvert a cet endroit (Kouassi), sa piece prend le tissu du flanc et non la peau.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const args = process.argv.slice(2), option = (n, d) => { const i = args.indexOf(n); return i < 0 ? d : +args.splice(i, 2)[1]; };
const GARDE = option('--garde', 0.028), iManche = args.indexOf('--manche'), MANCHE = iManche >= 0 && !!args.splice(iManche, 1);
const [entree, sortie] = args;
if (!entree || !sortie) { console.error('usage : decoller-aisselles.mjs entree.glb sortie.glb [--garde m]'); process.exit(2); }
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree), root = doc.getRoot(), skin = root.listSkins()[0], prim = root.listMeshes()[0].listPrimitives()[0];
const lire = s => prim.getAttribute(s), n0 = lire('POSITION').getCount();
const P = [], N = [], U = [], J = [], W = [];
for (let i = 0; i < n0; i++) { P.push(lire('POSITION').getElement(i, [])); N.push(lire('NORMAL').getElement(i, [])); U.push(lire('TEXCOORD_0').getElement(i, [])); J.push(lire('JOINTS_0').getElement(i, [])); W.push(lire('WEIGHTS_0').getElement(i, [])); }
const tri = []; { const a = prim.getIndices().getArray(); for (let f = 0; f < a.length; f += 3) tri.push([a[f], a[f + 1], a[f + 2]]); }
const noms = skin.listJoints().map(j => j.getName()), ibm = skin.getInverseBindMatrices();
const repos = nom => { const m = ibm.getElement(noms.indexOf(nom), []), e = m[0] ** 2 + m[1] ** 2 + m[2] ** 2; return [0, 1, 2].map(k => -(m[k * 4] * m[12] + m[k * 4 + 1] * m[13] + m[k * 4 + 2] * m[14]) / e); };
const V = { d: (a, b) => a.map((x, k) => x - b[k]), p: (a, b) => a.map((x, k) => x + b[k]), f: (a, k) => a.map(x => x * k), s: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  x: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], u: a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); } };
const doux = (x, a, b) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// la couleur d'un sommet, pour les pieces
const tex = prim.getMaterial().getBaseColorTexture(), tmp = mkdtempSync(join(tmpdir(), 'aisselles-'));
let image = tex.getImage();
if (tex.getMimeType() === 'image/ktx2') { writeFileSync(join(tmp, 'c.ktx2'), image); execFileSync('ktx', ['extract', '--transcode', 'rgba8', join(tmp, 'c.ktx2'), join(tmp, 'c.png')]); image = readFileSync(join(tmp, 'c.png')); }
rmSync(tmp, { recursive: true });
const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const couleur = ([u, v]) => { const g = x => x - Math.floor(x), o = ((g(v) * info.height | 0) * info.width + (g(u) * info.width | 0)) * info.channels; return [data[o], data[o + 1], data[o + 2]]; };
/** Un endroit uni de la texture : parmi ces sommets, celui dont les alentours varient le moins, de la couleur la plus courante. */
function uni(sommets) {
  const l = sommets.map(i => { const c = couleur(U[i]); let e = 0; for (const [a, b] of [[8, 0], [-8, 0], [0, 8], [0, -8], [16, 16], [-16, -16], [16, -16], [-16, 16]]) e = Math.max(e, Math.hypot(...V.d(couleur([U[i][0] + a / info.width, U[i][1] + b / info.height]), c))); return { i, c, e }; });
  const med = [0, 1, 2].map(k => l.map(x => x.c[k]).sort((a, b) => a - b)[l.length >> 1]);
  return U[l.sort((a, b) => a.e + Math.hypot(...V.d(a.c, med)) - b.e - Math.hypot(...V.d(b.c, med)))[0].i];
}

// un point du corps = les sommets poses au meme endroit (la couture des UV les dedouble)
const pt = new Int32Array(n0), cles = new Map(), pos = [];
for (let i = 0; i < n0; i++) { const k = P[i].join(); if (!cles.has(k)) { cles.set(k, pos.length); pos.push(P[i]); } pt[i] = cles.get(k); }
const poidsDe = (i, re) => J[i].reduce((s, j, k) => s + (re.test(noms[j]) ? W[i][k] : 0), 0);
const BRAS = /^(upperarm|lowerarm|hand)/, DOS = ['spine_01', 'spine_02', 'spine_03'].map(n => ({ i: noms.indexOf(n), y: repos(n)[1] }));

for (const cote of ['l', 'r']) {
  const ep = repos('upperarm_' + cote), sens = Math.sign(ep[2]), haut = ep[1] - GARDE, large = Math.abs(ep[2]);
  const zone = tri.flatMap((t, f) => { const c = V.f(V.p(V.p(P[t[0]], P[t[1]]), P[t[2]]), 1 / 3); return c[2] * sens > 0.02 && c[1] > ep[1] - 0.32 && c[1] < ep[1] + 0.16 ? [{ f, t, c, n: V.u(V.x(V.d(P[t[1]], P[t[0]]), V.d(P[t[2]], P[t[0]]))), v: [], g: 0 }] : []; });
  const bord = new Map();
  zone.forEach((z, a) => { for (let k = 0; k < 3; k++) { const x = pt[z.t[k]], y = pt[z.t[(k + 1) % 3]], c = x < y ? x + '_' + y : y + '_' + x; if (!bord.has(c)) bord.set(c, []); bord.get(c).push(a); } });
  // 1. LA COUPE MINIMALE. Sous la soudure le bras et le flanc sont deux tubes separes : ce sont les graines.
  const arcs = zone.map(() => []);
  for (const [c, l] of bord) if (l.length === 2) {
    const [a, b] = l, [x, y] = c.split('_').map(Number), long = Math.hypot(...V.d(pos[x], pos[y]));
    const creux = V.s(V.d(zone[b].c, zone[a].c), zone[a].n) > 0, angle = Math.min(1, 1 - V.s(zone[a].n, zone[b].n));
    const cap = long * (creux ? 1 - 0.92 * angle : 1 + angle);
    zone[a].v.push([b, x, y]); zone[b].v.push([a, x, y]);
    arcs[a].push({ v: b, c: cap, r: arcs[b].length }); arcs[b].push({ v: a, c: cap, r: arcs[a].length - 1 });
  }
  const S = zone.length, T = S + 1; arcs.push([], []);
  const relier = (a, b) => { arcs[a].push({ v: b, c: 1e6, r: arcs[b].length }); arcs[b].push({ v: a, c: 0, r: arcs[a].length - 1 }); };
  zone.forEach((z, a) => { const l = z.c[2] * sens; if (l > large + 0.012) relier(S, a); else if (l < large * 0.55) relier(a, T); });
  let flot = 0;
  for (;;) {
    const niv = new Int32Array(S + 2).fill(-1), q = [S]; niv[S] = 0;
    for (let k = 0; k < q.length; k++) for (const e of arcs[q[k]]) if (e.c > 1e-9 && niv[e.v] < 0) { niv[e.v] = niv[q[k]] + 1; q.push(e.v); }
    if (niv[T] < 0) { zone.forEach((z, a) => { z.bras = niv[a] >= 0; }); break; }
    const it = new Int32Array(S + 2);
    const pousser = () => { const ch = []; let u = S; for (;;) { if (u === T) { const m = Math.min(...ch.map(e => e.c)); for (const e of ch) { e.c -= m; arcs[e.v][e.r].c += m; } return m; } let ok = false; for (; it[u] < arcs[u].length; it[u]++) { const e = arcs[u][it[u]]; if (e.c > 1e-9 && niv[e.v] === niv[u] + 1) { ch.push(e); u = e.v; ok = true; break; } } if (!ok) { if (u === S) return 0; const e = ch.pop(); u = arcs[e.v][e.r].v; it[u]++; } } };
    for (let m; (m = pousser());) flot += m;
  }
  // 2. LA COUTURE sous le creux garde : les aretes entre un triangle du bras et un du thorax, mises bout a bout
  const suite = new Map(), lier = (x, y) => { if (!suite.has(x)) suite.set(x, []); suite.get(x).push(y); };
  zone.forEach((z, a) => { if (z.bras) for (const [b, x, y] of z.v) if (!zone[b].bras && Math.min(pos[x][1], pos[y][1]) < haut) { lier(x, y); lier(y, x); } });
  const bouts = [...suite].filter(([, v]) => v.length === 1).map(([k]) => k), chemins = [], vus = new Set();
  for (const b of bouts) { if (vus.has(b)) continue; const ch = [b]; vus.add(b); for (;;) { const s = suite.get(ch.at(-1)).find(x => !vus.has(x)); if (s === undefined) break; vus.add(s); ch.push(s); } chemins.push(ch); }
  const chemin = chemins.sort((a, b) => b.length - a.length)[0];
  if (!chemin || chemin.length < 6) { console.log(cote, 'pas de soudure sous le creux'); continue; }
  const bas = Math.min(...chemin.map(x => pos[x][1]));
  // 3. DEDOUBLER : les triangles du bras prennent leurs propres points
  const surCouture = new Set(chemin.slice(1, -1)), copie = new Map(), brasTri = new Set(zone.filter(z => z.bras).map(z => z.f));
  for (const f of brasTri) for (let k = 0; k < 3; k++) { const i = tri[f][k]; if (i >= n0 || !surCouture.has(pt[i])) continue; if (!copie.has(i)) { copie.set(i, P.length); P.push([...P[i]]); N.push([...N[i]]); U.push([...U[i]]); J.push([...J[i]]); W.push([...W[i]]); } tri[f][k] = copie.get(i); }
  // 4. LES POIDS : flanc a la colonne, bras a l'humerus, melanges seulement en remontant vers le creux
  const hum = noms.indexOf('upperarm_' + cote), ecrire = (i, m) => { const l = [...m].filter(x => x[1] > 1e-3).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((s, x) => s + x[1], 0); while (l.length < 4) l.push([0, 0]); J[i] = l.map(x => x[0]); W[i] = l.map(x => x[1] / t); };
  const duBras = new Set(), duDos = new Set(); for (const z of zone) for (const i of tri[z.f]) (z.bras ? duBras : duDos).add(i);
  // (un point encore commun aux deux cotes, au-dessus du creux, ne bouge pas : il les tient ensemble)
  const ptDe = l => new Set([...l].filter(i => i < n0).map(i => pt[i])), pB = ptDe(duBras), pD = ptDe(duDos), commun = i => i < n0 && !surCouture.has(pt[i]) && pB.has(pt[i]) && pD.has(pt[i]);
  const rendre = (i, quoi, part, vers) => { const m = new Map(); let pris = 0; J[i].forEach((j, k) => { const w = W[i][k]; if (!w) return; const e = quoi.test(noms[j]) ? w * part : 0; pris += e; m.set(j, (m.get(j) || 0) + w - e); }); if (pris < 1e-4) return; for (const [j, p] of vers) m.set(j, (m.get(j) || 0) + pris * p); ecrire(i, m); };
  const colonne = h => { const [b, a] = h < DOS[1].y ? [DOS[0], DOS[1]] : [DOS[1], DOS[2]], u = doux(h, b.y, a.y); return [[a.i, u], [b.i, 1 - u]]; };
  for (const i of duDos) if (!commun(i)) { const h = P[i][1], part = 1 - doux(h, haut - 0.03, haut + 0.012); if (part) rendre(i, /^(upperarm|lowerarm|hand|clavicle)/, part, colonne(h)); }
  for (const i of duBras) if (!commun(i)) { const h = P[i][1], part = 1 - doux(h, haut - 0.03, haut + 0.012); if (part) rendre(i, /^(spine|clavicle|pelvis)/, part, [[hum, 1]]); }
  // 5. LES PIECES : du chemin de devant a celui de derriere, barreau par barreau, un peu bombees
  const iBas = chemin.findIndex(x => pos[x][1] === bas), prem = (x, bras) => { const l = [...(bras ? duBras : duDos)].filter(i => { const o = i < n0 ? i : [...copie].find(c => c[1] === i)?.[0]; return o !== undefined && pt[o] === x; }); return l[0]; };
  const voisins = bras => zone.filter(z => z.bras === bras && V.d(z.c, pos[chemin[iBas]])[1] < 0.12 && Math.min(...chemin.map(x => Math.hypot(...V.d(z.c, pos[x])))) < 0.05).flatMap(z => tri[z.f]);
  const COL = 6, axe = [0, 0, sens];
  for (const bras of [true, false]) {
    // les deux montants, du bas vers le haut, reechantillonnes a la meme hauteur ; les bords gardent les vrais points
    const A = chemin.slice(0, iBas + 1).reverse(), B = chemin.slice(iBas), uv = uni(voisins(bras && !MANCHE)), dehors = bras ? V.f(axe, -1) : axe;
    const neuf = (p, m) => { P.push(p); N.push([0, 0, 0]); U.push([...uv]); J.push([0, 0, 0, 0]); W.push([1, 0, 0, 0]); ecrire(P.length - 1, m); return P.length - 1; };
    const poids = i => new Map(J[i].map((j, k) => [j, W[i][k]]).filter(x => x[1] > 0));
    const bordA = A.map(x => { const i = prem(x, bras) ?? prem(x, !bras); return neuf([...pos[x]], poids(i)); }), bordB = B.map(x => { const i = prem(x, bras) ?? prem(x, !bras); return neuf([...pos[x]], poids(i)); });
    // une grille : colonne 0 = devant, derniere = derriere ; chaque rangee joint deux points de meme rang relatif
    const RANGS = Math.max(bordA.length, bordB.length), pris = (l, r) => l[Math.round(r * (l.length - 1) / (RANGS - 1))], grille = [];
    for (let r = 0; r < RANGS; r++) { const a = pris(bordA, r), b = pris(bordB, r), g = [a]; for (let k = 1; k < COL; k++) { const u = k / COL, m = new Map(); for (const [i, w] of [[a, 1 - u], [b, u]]) for (const [j, q] of poids(i)) m.set(j, (m.get(j) || 0) + q * w); const e = Math.hypot(...V.d(P[a], P[b])); g.push(neuf(V.p(V.p(V.f(P[a], 1 - u), V.f(P[b], u)), V.f(dehors, (bras ? 0.10 : 0.05) * e * u * (1 - u) * 4 * Math.sin(Math.PI * r / (RANGS - 1)))), m)); } g.push(b); grille.push(g); }
    const pieces = [];
    for (let r = 1; r < RANGS; r++) for (let k = 0; k < COL; k++) for (const t of [[grille[r - 1][k], grille[r][k], grille[r - 1][k + 1]], [grille[r][k], grille[r][k + 1], grille[r - 1][k + 1]]]) { if (new Set(t.map(i => P[i].join())).size === 3) pieces.push(t); }
    const face = pieces.reduce((s, t) => V.p(s, V.x(V.d(P[t[1]], P[t[0]]), V.d(P[t[2]], P[t[0]]))), [0, 0, 0]);
    if (V.s(face, dehors) < 0) for (const t of pieces) t.reverse();
    tri.push(...pieces);
    // le pli se deplisse : ce qui se cachait au fond du creux faisait une arete une fois le bras leve
    const cotes = [...zone.filter(z => z.bras === bras).map(z => tri[z.f]), ...pieces], cle = i => P[i].join();
    const pts = new Map(); for (const t of cotes) for (const i of t) { const k = cle(i); if (!pts.has(k)) pts.set(k, { p: P[i], s: new Set(), v: new Set() }); pts.get(k).s.add(i); }
    for (const t of cotes) for (let k = 0; k < 3; k++) { const x = pts.get(cle(t[k])), y = pts.get(cle(t[(k + 1) % 3])); if (x !== y) { x.v.add(y); y.v.add(x); } }
    const ligne = chemin.map(x => pos[x]), tous = [...pts.values()];
    for (const q of tous) { q.d = Math.min(...ligne.map(l => Math.hypot(...V.d(q.p, l)))); q.f = q.p[1] < haut + 0.004 ? doux(0.03 - q.d, 0, 0.02) * doux(haut + 0.004 - q.p[1], 0, 0.015) : 0; }
    const mobiles = tous.filter(q => q.f > 0);
    for (let k = 0; k < 14; k++) { const m = mobiles.map(q => { let c = [0, 0, 0]; for (const v of q.v) c = V.p(c, v.p); return V.f(c, 1 / q.v.size); }); mobiles.forEach((q, i) => { q.p = V.p(V.f(q.p, 1 - 0.6 * q.f), V.f(m[i], 0.6 * q.f)); }); }
    for (const q of mobiles) for (const i of q.s) P[i] = [...q.p];
    // les normales de ce qui a bouge et de la piece : ce cote-ci seulement
    const somme = new Map();
    for (const t of cotes) { const f = V.x(V.d(P[t[1]], P[t[0]]), V.d(P[t[2]], P[t[0]])); for (const i of t) { const k = cle(i); somme.set(k, V.p(somme.get(k) || [0, 0, 0], f)); } }
    const piece = new Set(pieces.flat());
    for (const q of tous) for (const i of q.s) if (q.f > 0 || piece.has(i)) { const w = piece.has(i) ? 1 : doux(q.f, 0, 0.3); N[i] = V.u(V.p(V.f(N[i], 1 - w), V.f(V.u(somme.get(cle(i))), w))); }
  }
  console.log(cote, `zone ${zone.length} triangles, coupe ${flot.toFixed(3)}, couture ${chemin.length} points sur ${chemins.length} chemin(s), de ${(ep[1] - pos[chemin[0]][1]).toFixed(3)} / ${(ep[1] - pos[chemin.at(-1)][1]).toFixed(3)} a ${(ep[1] - bas).toFixed(3)} m sous l'epaule, ouverture ${Math.hypot(...V.d(pos[chemin[0]], pos[chemin.at(-1)])).toFixed(3)} m`);
}
const poser = (s, l) => { const a = lire(s), C = a.getArray().constructor; a.setArray(new C(l.flat())); };
poser('POSITION', P); poser('NORMAL', N); poser('TEXCOORD_0', U); poser('JOINTS_0', J); poser('WEIGHTS_0', W);
prim.getIndices().setArray(P.length > 65535 ? new Uint32Array(tri.flat()) : new Uint16Array(tri.flat()));
console.log(`${n0} -> ${P.length} sommets, ${tri.length} triangles`);
await io.write(sortie, doc);
