// EFFACE LES LOGOS PEINTS SUR LA TENUE D'UN CORPS MESHY (4/12/2026, l'auteur : « Oui, le maillot » — Meshy a imprime sur
// le maillot et le short de Chloe des marques d'equipementier et un ecusson, qu'on ne met pas dans le jeu).
//   node tools/assets/effacer-logo-maillot.mjs <corps.glb> [--aire 2500] [--taille 120] [--zones u0,v0,u1,v1;...] [--sombre N] [--apercu dossier]
// A lancer sur la sortie de tripo-vers-jeu.mjs (apres effacer-logo-chaussures.mjs), AVANT optimiser-glb.mjs et textures-ktx2.mjs.
// La tenue, c'est la peau portee par le tronc, les bras et les jambes (ni la tete, ni les mains, ni les pieds, ni les
// meches). Un logo y est une petite tache claire et peu saturee (le blanc d'une marque sur le tissu colore), nettement
// plus claire que son voisinage : chaque tache de ce genre, plus petite que --aire pixels et --taille pixels de cote (a
// 2048 de texture), est repeinte de proche en proche par la couleur du tissu autour. Les grands pans blancs du dessin
// (bandes, empiecements) sont bien plus grands : ils restent. Le meme endroit est repeint dans la carte de relief.
// Le fichier est reecrit en place.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const fichier = process.argv[2];
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const ECART = Number(opt('ecart', -1)), AIRE = Number(opt('aire', 2500)), TAILLE = Number(opt('taille', 120)), VOISIN = Number(opt('voisin', 12));
// --zones u0,v0,u1,v1;... : ne prendre que les taches dont le centre est dans ces rectangles de la texture (0 a 1, v vers
// le bas comme dans l'image). Essai du 4/12 sur Chloe : sans zones, des morceaux de pans blancs coupes par les coutures
// des iles de la texture ressemblent a des logos (meme taille, meme part de bord) ; avec les zones, seuls les logos partent.
const ZONES = (opt('zones', '') || '').split(';').filter(Boolean).map((z) => z.split(',').map(Number));
// --sombre N : les pixels plus sombres que N (0-255, sur le canal le plus fort) sortent du masque du tissu (alpha 247, comme le reste de la peau dans tripo-vers-jeu).
// 4/12, Chloe : sa queue-de-cheval noire pend dans le dos, portee a 100 % par les os du tronc ; « grise » pour le masque,
// elle prenait la couleur du maillot (doree et granuleuse de dos). A reserver aux tenues colorees : sur une tenue Tripo
// grise, les plis sombres du tissu sortiraient aussi du masque.
const SOMBRE = Number(opt('sombre', 0));
const SATURE = Number(opt('sature', 0.4)), CLAIR = Number(opt('clair', 0.55)), APERCU = opt('apercu', null);
if (!fichier) { console.error('usage : effacer-logo-maillot.mjs <corps.glb> [--aire 2500] [--taille 120] [--zones u0,v0,u1,v1;...] [--sombre N] [--apercu dossier]'); process.exit(1); }

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(fichier), R = doc.getRoot();
const noms = R.listSkins()[0].listJoints().map((j) => j.getName());
const prim = R.listMeshes()[0].listPrimitives()[0];
const tex = prim.getMaterial().getBaseColorTexture();
const { data: px, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const LA = info.width, HA = info.height, ech = LA / 2048;
const J = prim.getAttribute('JOINTS_0').getArray(), W = prim.getAttribute('WEIGHTS_0').getArray();
const UV = prim.getAttribute('TEXCOORD_0').getArray(), I = prim.getIndices().getArray();
const HORS = /^(foot|ball|head|neck|hand|thumb|index|middle|ring|pinky|cheveux)/;
const tenue = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (HORS.test(noms[J[v * 4 + k]])) w += W[v * 4 + k]; return w < 0.5; };

// 1. LA TENUE (et la peau des bras et des jambes) DANS LA TEXTURE
const corps = new Uint8Array(LA * HA);
const aire = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
for (let t = 0; t < I.length; t += 3) {
  const v = [I[t], I[t + 1], I[t + 2]];
  if (!v.every(tenue)) continue;
  const q = v.map((i) => [UV[i * 2] * LA, UV[i * 2 + 1] * HA]);
  const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(LA - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(HA - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
  if (!aire(q[0], q[1], q[2])) continue;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = [x + 0.5, y + 0.5], d1 = aire(q[1], q[2], c), d2 = aire(q[2], q[0], c), d3 = aire(q[0], q[1], c);
    if ((d1 >= -1e-6 && d2 >= -1e-6 && d3 >= -1e-6) || (d1 <= 1e-6 && d2 <= 1e-6 && d3 <= 1e-6)) corps[y * LA + x] = 1;
  }
}

// 2. LES TACHES CLAIRES : claires et peu saturees, d'un seul tenant avec ce qui les touche — un pan blanc du dessin et son
// bord forment une seule grande tache, qui reste (essai du 4/12 : la clarte relative au voisinage prenait le bord des
// pans blancs pour des logos). --ecart > 0 exige en plus d'etre plus clair que le voisinage (rayon VOISIN).
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const Lum = new Float32Array(LA * HA);
for (let i = 0; i < LA * HA; i++) Lum[i] = Math.cbrt(0.2126 * lin(px[i * 4]) + 0.7152 * lin(px[i * 4 + 1]) + 0.0722 * lin(px[i * 4 + 2]));
const S1 = new Float64Array((LA + 1) * (HA + 1)), S0 = new Float64Array((LA + 1) * (HA + 1));
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
  const i = y * LA + x, k = (y + 1) * (LA + 1) + x + 1, m = corps[i];
  S1[k] = m * Lum[i] + S1[k - 1] + S1[k - LA - 1] - S1[k - LA - 2];
  S0[k] = m + S0[k - 1] + S0[k - LA - 1] - S0[k - LA - 2];
}
const boite = (S, x0, y0, x1, y1) => S[(y1 + 1) * (LA + 1) + x1 + 1] - S[y0 * (LA + 1) + x1 + 1] - S[(y1 + 1) * (LA + 1) + x0] + S[y0 * (LA + 1) + x0];
const V = Math.round(VOISIN * ech), clair = new Uint8Array(LA * HA);
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
  const i = y * LA + x;
  if (!corps[i] || Lum[i] < CLAIR) continue;
  const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  if ((hi - lo) >= SATURE * (hi || 1)) continue;
  const x0 = Math.max(0, x - V), x1 = Math.min(LA - 1, x + V), y0 = Math.max(0, y - V), y1 = Math.min(HA - 1, y + V);
  if (ECART < 0 || Lum[i] > boite(S1, x0, y0, x1, y1) / Math.max(1, boite(S0, x0, y0, x1, y1)) + ECART) clair[i] = 1;
}
// (les taches, de proche en proche en 8-connexite : seules les petites sont des logos)
const logo = new Uint8Array(LA * HA), vu = new Uint8Array(LA * HA), AMAX = AIRE * ech * ech, TMAX = TAILLE * ech;
let taches = 0, n = 0;
for (let s = 0; s < LA * HA; s++) {
  if (!clair[s] || vu[s]) continue;
  const tache = [s], pile = [s]; vu[s] = 1;
  let xa = s % LA, xb = xa, ya = (s / LA) | 0, yb = ya;
  while (pile.length) {
    const i = pile.pop(), x = i % LA, y = (i / LA) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx, Y = y + dy, j = Y * LA + X;
      if (X < 0 || Y < 0 || X >= LA || Y >= HA || vu[j] || !clair[j]) continue;
      vu[j] = 1; pile.push(j); tache.push(j);
      if (X < xa) xa = X; if (X > xb) xb = X; if (Y < ya) ya = Y; if (Y > yb) yb = Y;
    }
  }
  if (!(tache.length <= AMAX && Math.max(xb - xa, yb - ya) <= TMAX && tache.length >= 3)) continue;
  const cu = (xa + xb + 1) / 2 / LA, cv = (ya + yb + 1) / 2 / HA;
  if (ZONES.length && !ZONES.some(([u0, v0, u1, v1]) => cu >= u0 && cu <= u1 && cv >= v0 && cv <= v1)) continue;
  // (au bord d'une ile de la texture : la part de ses pixels a moins de 3 pixels du vide)
  let bord = 0;
  for (const i of tache) { const x = i % LA, y = (i / LA) | 0; let b = 0;
    for (let dy = -3; dy <= 3 && !b; dy++) for (let dx = -3; dx <= 3; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= LA || Y >= HA || !corps[Y * LA + X]) { b = 1; break; } }
    bord += b; }
  if (process.env.TACHES) console.log(`tache ${tache.length} px, ${xb - xa + 1}x${yb - ya + 1} a (${((xa + xb) / 2 / ech / 2) | 0},${((ya + yb) / 2 / ech / 2) | 0}) /1024, bord ${(bord / tache.length).toFixed(2)}`);
  for (const i of tache) logo[i] = 1; taches++; n += tache.length;
}
// (elargi de --elargir pixels, 4 par defaut : le liseré anti-crenele, rose pale, entre le blanc et le tissu ; a 2, il
// restait et salissait le repeint de taches rose pale)
const elargi = new Uint8Array(logo), D = Math.max(2, Math.round(Number(opt("elargir", 4)) * ech));
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) if (logo[y * LA + x])
  for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) {
    const X = x + dx, Y = y + dy;
    if (X >= 0 && Y >= 0 && X < LA && Y < HA && corps[Y * LA + X]) elargi[Y * LA + X] = 1;
  }

// 3. REPEINT DE PROCHE EN PROCHE : chaque pixel prend la moyenne de ses voisins deja sains, ALPHA COMPRIS — l'alpha de la
// couleur est le masque du tissu (tripo-vers-jeu, couleurMasquee : le blanc peu sature y est « tissu », teint aux couleurs du
// coureur) ; sans lui, le logo repeint en rose revenait en jeu, teint (essai du 4/12)
function repeindre(img, L, H, masque, sain) {
  let reste = masque.reduce((s, x) => s + x, 0), tours = 0;
  const total = reste;
  while (reste && tours < 400) {
    const faits = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = y * L + x;
      if (!masque[i]) continue;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * L + X;
        if ((dx || dy) && X >= 0 && Y >= 0 && X < L && Y < H && !masque[j] && sain[j]) { s0 += img[j * 4]; s1 += img[j * 4 + 1]; s2 += img[j * 4 + 2]; s3 += img[j * 4 + 3]; k++; }
      }
      if (k >= 2) faits.push([i, s0 / k, s1 / k, s2 / k, s3 / k]);
    }
    if (!faits.length) break;
    for (const [i, a, b, c, d] of faits) { img[i * 4] = a; img[i * 4 + 1] = b; img[i * 4 + 2] = c; img[i * 4 + 3] = d; masque[i] = 0; }
    reste -= faits.length; tours++;
  }
  return { total, tours, reste };
}
const zoneLogo = new Uint8Array(elargi);
const { total, tours, reste } = repeindre(px, LA, HA, elargi, corps);
let sortis = 0;
if (SOMBRE > 0) for (let i = 0; i < LA * HA; i++) if (px[i * 4 + 3] < 200 && Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]) < SOMBRE) { px[i * 4 + 3] = 247; sortis++; }
tex.setImage(new Uint8Array(await sharp(px, { raw: { width: LA, height: HA, channels: 4 } }).png().toBuffer())).setMimeType('image/png');

// 4. LE RELIEF : la meme zone, a la resolution de la carte de relief et elargie d'un pixel
const texN = prim.getMaterial().getNormalTexture();
let reliefRepeint = 0;
if (texN) {
  const { data: nm, info: iN } = await sharp(Buffer.from(texN.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const LN = iN.width, HN = iN.height, mN = new Uint8Array(LN * HN), dN = new Uint8Array(LN * HN);
  for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
    const i = y * LA + x, j = Math.floor(y * HN / HA) * LN + Math.floor(x * LN / LA);
    if (corps[i]) dN[j] = 1;
    if (zoneLogo[i]) mN[j] = 1;
  }
  const mN2 = new Uint8Array(mN);
  for (let y = 0; y < HN; y++) for (let x = 0; x < LN; x++) if (mN[y * LN + x])
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < LN && Y < HN && dN[Y * LN + X]) mN2[Y * LN + X] = 1; }
  reliefRepeint = repeindre(nm, LN, HN, mN2, dN).total;
  texN.setImage(new Uint8Array(await sharp(nm, { raw: { width: LN, height: HN, channels: 4 } }).png().toBuffer())).setMimeType('image/png');
}
await io.write(fichier, doc);
if (APERCU) {
  const vue = Buffer.alloc(LA * HA * 3);
  for (let i = 0; i < LA * HA; i++) { vue[i * 3] = logo[i] ? 255 : clair[i] ? 200 : corps[i] ? 60 : 10; vue[i * 3 + 1] = clair[i] && !logo[i] ? 200 : corps[i] && !logo[i] ? 60 : 10; vue[i * 3 + 2] = clair[i] && !logo[i] ? 60 : 10; }
  await sharp(vue, { raw: { width: LA, height: HA, channels: 3 } }).png().toFile(`${APERCU}/maillot-repere.png`);
  await sharp(px, { raw: { width: LA, height: HA, channels: 4 } }).png().toFile(`${APERCU}/maillot-apres.png`);
}
console.log(`${fichier} : ${taches} taches de logo, ${sortis} pixels sombres sortis du tissu, ${n} pixels, ${total} repeints en ${tours} tours, ${reste} restes ; relief : ${reliefRepeint} pixels`);
