// EFFACE LE LOGO PEINT SUR LES CHAUSSURES D'UN CORPS MESHY (4/12/2026, l'auteur : « on garde ca » — les chaussures du
// maillage Meshy plutot que les pointes du jeu ; elles portent une virgule Nike, une marque qu'on ne met pas dans le jeu).
//   node tools/assets/effacer-logo-chaussures.mjs <corps.glb> [--seuil 0.4] [--semelle 0.02] [--haut 0.07] [--apercu dossier]
// A lancer sur la sortie de tripo-vers-jeu.mjs --garder-pieds, AVANT optimiser-glb.mjs et textures-ktx2.mjs.
// Le dessus de la chaussure, c'est la peau portee par foot_* / ball_* (au repos), sans la semelle : ni les faces tournees
// vers le sol, ni la bande des 2 premiers centimetres (--semelle), ni le col au-dessus de 7 cm (--haut). Le logo y est la tache sombre et terne (luminance < seuil,
// peu saturee). Ses pixels, elargis de 2, sont repeints de proche en proche par la moyenne de leurs voisins sains : la
// couleur de la tige les recouvre. Le fichier est reecrit en place.
// --inverse (8/12, Kofi : virgules BLANCHES sur chaussures NOIRES, que l'outil ne voyait pas) : le logo est la tache
// claire et terne ; tout le reste marche pareil sur la clarte retournee (la semelle claire est suivie et epargnee).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const fichier = process.argv[2];
const opt = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const LANGUE = Number(opt('langue', 0)), VIF = Number(opt('garder-vif', 2)), BORD = Number(opt('bord', 6));
const SEUIL = Number(opt('seuil', 0.45)), SEMELLE = Number(opt('semelle', 0.02)), HAUT = Number(opt('haut', 0.07)), TERNE = Number(opt('terne', 0.6)), VOISIN = Number(opt('voisin', 14)), ECART = Number(opt('ecart', 0.14)), PROCHE = Number(opt('proche', 30)), FLANC = Number(opt('flanc', 0.35)), BAS = Number(opt('bas', -0.2)), CLAIR = Number(opt('clair', 0.92)), APERCU = opt('apercu', null);
if (!fichier) { console.error('usage : effacer-logo-chaussures.mjs <corps.glb> [--seuil 0.4] [--semelle 0.02] [--haut 0.07] [--apercu dossier]'); process.exit(1); }

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(fichier), R = doc.getRoot();
const noms = R.listSkins()[0].listJoints().map((j) => j.getName());
const prim = R.listMeshes()[0].listPrimitives()[0];
const tex = prim.getMaterial().getBaseColorTexture();
const { data: px, info } = await sharp(Buffer.from(tex.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const LA = info.width, HA = info.height;
const P = prim.getAttribute('POSITION').getArray(), J = prim.getAttribute('JOINTS_0').getArray(), W = prim.getAttribute('WEIGHTS_0').getArray();
const UV = prim.getAttribute('TEXCOORD_0').getArray(), I = prim.getIndices().getArray();
const pied = (v) => { let w = 0; for (let k = 0; k < 4; k++) if (/^(foot|ball)_/.test(noms[J[v * 4 + k]])) w += W[v * 4 + k]; return w > 0.5; };
let sol = Infinity;
for (let v = 0; v < P.length / 3; v++) if (pied(v)) sol = Math.min(sol, P[v * 3 + 1]);

// 1. LES CHAUSSURES DANS LA TEXTURE : toute la chaussure (`tout`, avec la hauteur de chaque pixel au-dessus du sol) et
// son dessus (`dessus`, ou l'on cherche le logo)
const dessus = new Uint8Array(LA * HA), tout = new Uint8Array(LA * HA), hauteur = new Float32Array(LA * HA);
const aire = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
for (let t = 0; t < I.length; t += 3) {
  const v = [I[t], I[t + 1], I[t + 2]];
  if (!v.every(pied)) continue;
  const ym = (P[v[0] * 3 + 1] + P[v[1] * 3 + 1] + P[v[2] * 3 + 1]) / 3 - sol;
  const p = v.map((i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]);
  const e1 = p[1].map((x, k) => x - p[0][k]), e2 = p[2].map((x, k) => x - p[0][k]);
  const ny = e1[2] * e2[0] - e1[0] * e2[2], n = Math.hypot(e1[1] * e2[2] - e1[2] * e2[1], ny, e1[0] * e2[1] - e1[1] * e2[0]) || 1;
  const nz = (e1[0] * e2[1] - e1[1] * e2[0]) / n;
  // la semelle (bande noire jusqu'a ~2 cm), le col (liseré sombre), les faces tournees vers le sol, et la pointe (le bout
  // de la semelle y remonte, face a l'avant) : la virgule est sur les flancs, entre les deux
  const nx = (e1[1] * e2[2] - e1[2] * e2[1]) / n;
  // (--langue H, 8/12, Kenji : une marque sur la languette, plus haut que le col ; seules les faces tournees vers l'avant
  // et le haut y montent, le col et la cheville restent hors du dessus)
  const surLaLangue = LANGUE > HAUT && ym > HAUT && ym <= LANGUE && nx > 0.25 && ny / n > 0.2;
  const surLeDessus = (ym >= SEMELLE && ym <= HAUT && ny / n >= BAS && Math.abs(nz) >= FLANC) || surLaLangue;   // (BAS : le bout de la semelle sur la pointe penche vers le sol, -0,23 a -0,37)
  const q = v.map((i) => [UV[i * 2] * LA, UV[i * 2 + 1] * HA]);
  const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(LA - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(HA - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
  const A = aire(q[0], q[1], q[2]);
  if (!A) continue;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = [x + 0.5, y + 0.5], d1 = aire(q[1], q[2], c), d2 = aire(q[2], q[0], c), d3 = aire(q[0], q[1], c);
    if (!((d1 >= -1e-6 && d2 >= -1e-6 && d3 >= -1e-6) || (d1 <= 1e-6 && d2 <= 1e-6 && d3 <= 1e-6))) continue;
    const i = y * LA + x;
    tout[i] = 1; hauteur[i] = (d1 * p[0][1] + d2 * p[1][1] + d3 * p[2][1]) / A - sol;
    if (surLeDessus) dessus[i] = 1;
  }
}

// (les pixels couverts par un triangle, tout le corps : le reste est la marge entre les ilots de la texture, qui deborde
// sur les coutures quand la texture est filtree — 8/12, Diego : des fils jaunes le long des coutures apres le repeint)
const couvert = new Uint8Array(LA * HA);
for (let t = 0; t < I.length; t += 3) {
  const q = [I[t], I[t + 1], I[t + 2]].map((i) => [UV[i * 2] * LA, UV[i * 2 + 1] * HA]);
  const x0 = Math.max(0, Math.floor(Math.min(q[0][0], q[1][0], q[2][0]))), x1 = Math.min(LA - 1, Math.ceil(Math.max(q[0][0], q[1][0], q[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(q[0][1], q[1][1], q[2][1]))), y1 = Math.min(HA - 1, Math.ceil(Math.max(q[0][1], q[1][1], q[2][1])));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const c = [x + 0.5, y + 0.5], d1 = aire(q[1], q[2], c), d2 = aire(q[2], q[0], c), d3 = aire(q[0], q[1], c);
    if ((d1 >= -1e-6 && d2 >= -1e-6 && d3 >= -1e-6) || (d1 <= 1e-6 && d2 <= 1e-6 && d3 <= 1e-6)) couvert[y * LA + x] = 1;
  }
}

// 2. LE LOGO : sombre et terne, sur le dessus ; elargi de 2 pixels (son liseré anti-crenele)
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const logo = new Uint8Array(LA * HA);
// (la clarte de chaque pixel, et la moyenne de son voisinage sur le dessus : rayon VOISIN, images integrales)
const Lum = new Float32Array(LA * HA);
for (let i = 0; i < LA * HA; i++) Lum[i] = Math.cbrt(0.2126 * lin(px[i * 4]) + 0.7152 * lin(px[i * 4 + 1]) + 0.0722 * lin(px[i * 4 + 2]));
if (process.argv.includes('--inverse')) for (let i = 0; i < LA * HA; i++) Lum[i] = 1 - Lum[i];
// (0) LE NOIR DE LA SEMELLE : le sombre qui touche le bas de la chaussure, suivi de proche en proche (le bout de la
// semelle qui remonte sur la pointe en fait partie) ; il n'est jamais pris pour le logo
const terne = (i) => { const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); return (hi - lo) < TERNE * (hi || 1); };
const semelleNoire = new Uint8Array(LA * HA), pile = [];
for (let i = 0; i < LA * HA; i++) if (tout[i] && hauteur[i] < SEMELLE && Lum[i] < SEUIL && terne(i)) { semelleNoire[i] = 1; pile.push(i); }
while (pile.length) {
  const i = pile.pop(), x = i % LA, y = (i / LA) | 0;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const X = x + dx, Y = y + dy, j = Y * LA + X;
    if (X >= 0 && Y >= 0 && X < LA && Y < HA && !semelleNoire[j] && tout[j] && Lum[j] < SEUIL && terne(j)) { semelleNoire[j] = 1; pile.push(j); }
  }
}
// (a) le corps du logo : sombre tout court
const noir = new Uint8Array(LA * HA);
for (let i = 0; i < LA * HA; i++) {
  if (!dessus[i] || semelleNoire[i]) continue;
  const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  if (Lum[i] < SEUIL && (hi - lo) < TERNE * (hi || 1)) noir[i] = 1;   // (la tete de la virgule tire sur l'olive : TERNE large)
}
// (b) ses bords gris, fondus dans la tige (la tete de la virgule sur le fluo) : a moins de PROCHE pixels du noir, nettement
// plus sombres que la tige autour — la moyenne du voisinage (rayon VOISIN) ne compte pas le noir. Loin du noir, rien :
// les zones grises du dessin restent.
const S1 = new Float64Array((LA + 1) * (HA + 1)), S0 = new Float64Array((LA + 1) * (HA + 1)), SN = new Float64Array((LA + 1) * (HA + 1));
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
  const i = y * LA + x, k = (y + 1) * (LA + 1) + x + 1, m = dessus[i] && !noir[i] ? 1 : 0;
  S1[k] = m * Lum[i] + S1[k - 1] + S1[k - LA - 1] - S1[k - LA - 2];
  S0[k] = m + S0[k - 1] + S0[k - LA - 1] - S0[k - LA - 2];
  SN[k] = noir[i] + SN[k - 1] + SN[k - LA - 1] - SN[k - LA - 2];
}
const boite = (S, x0, y0, x1, y1) => S[(y1 + 1) * (LA + 1) + x1 + 1] - S[y0 * (LA + 1) + x1 + 1] - S[(y1 + 1) * (LA + 1) + x0] + S[y0 * (LA + 1) + x0];
let n = 0;
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
  const i = y * LA + x;
  if (!dessus[i]) continue;
  if (noir[i]) { logo[i] = 1; n++; continue; }
  const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  if (Lum[i] >= CLAIR || (hi - lo) >= TERNE * (hi || 1)) continue;
  if (!boite(SN, Math.max(0, x - PROCHE), Math.max(0, y - PROCHE), Math.min(LA - 1, x + PROCHE), Math.min(HA - 1, y + PROCHE))) continue;
  const x0 = Math.max(0, x - VOISIN), x1 = Math.min(LA - 1, x + VOISIN), y0 = Math.max(0, y - VOISIN), y1 = Math.min(HA - 1, y + VOISIN);
  const autour = boite(S1, x0, y0, x1, y1) / Math.max(1, boite(S0, x0, y0, x1, y1));
  if (Lum[i] < autour - ECART) { logo[i] = 1; n++; }
}
// --uni (8/12, Maya, Elena, Soraia, Camila, Tariq : logos de couleur, ou clairs sur une tige foncee) : la couleur
// dominante de la tige (mediane du dessus, semelle a part) ; tout ce qui s'en ecarte de plus de --dist (RGB) est logo, et
// le repeint ne puise qu'aux pixels proches de cette couleur (sinon il trainait les couleurs du logo en taches).
const UNI = process.argv.includes('--uni'), DIST = Number(opt('dist', 70)), DOMINANTE = process.argv.includes('--dominante');
let mediane = null;
const procheDeLaTige = new Uint8Array(LA * HA);
if (UNI) {
  const cs = [[], [], []];
  // (la couleur vive gardee — --garder-vif — n'entre pas dans la mediane : chez Maya elle la tirait vers le rouge)
  const vif = (i) => { const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]); return (hi - lo) > VIF * (hi || 1); };
  for (let i = 0; i < LA * HA; i++) if (dessus[i] && !semelleNoire[i] && !vif(i)) for (let k = 0; k < 3; k++) cs[k].push(px[i * 4 + k]);
  mediane = cs.map((c) => { c.sort((a, b) => a - b); return c[c.length >> 1] || 0; });
  // --dominante (8/12, Maya : les bandes couvrent presque autant que le noir, la mediane tombait entre les deux, brune) :
  // la couleur la plus frequente (cases de 32 par canal), puis la mediane de ses seuls pixels
  if (DOMINANTE) {
    const cases = new Map();
    for (let j = 0; j < cs[0].length; j++) { const k = (cs[0][j] >> 5) * 64 + (cs[1][j] >> 5) * 8 + (cs[2][j] >> 5); cases.set(k, (cases.get(k) || 0) + 1); }
    let best = 0, nb = -1; for (const [k, c] of cases) if (c > nb) { nb = c; best = k; }
    const cs2 = [[], [], []];
    for (let i = 0; i < LA * HA; i++) if (dessus[i] && !semelleNoire[i] && !vif(i) && (px[i * 4] >> 5) * 64 + (px[i * 4 + 1] >> 5) * 8 + (px[i * 4 + 2] >> 5) === best) for (let k = 0; k < 3; k++) cs2[k].push(px[i * 4 + k]);
    mediane = cs2.map((c) => { c.sort((a, b) => a - b); return c[c.length >> 1] || 0; });
  }
  n = 0; logo.fill(0);
  for (let i = 0; i < LA * HA; i++) {
    if (!dessus[i] || semelleNoire[i]) continue;
    const d = Math.hypot(px[i * 4] - mediane[0], px[i * 4 + 1] - mediane[1], px[i * 4 + 2] - mediane[2]);
    // (--garder-vif S, 8/12, Maya : le rouge vif du col et des lacets est du dessin, pas une marque ; les bandes Asics
    // sont beiges et brunes, ternes)
    const hi = Math.max(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), lo = Math.min(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
    if (d > DIST && (hi - lo) <= VIF * (hi || 1)) { logo[i] = 1; n++; } else if (d <= DIST) procheDeLaTige[i] = 1;
  }
}
const elargi = new Uint8Array(logo);
for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) if (logo[y * LA + x])
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const X = x + dx, Y = y + dy;
    if (X >= 0 && Y >= 0 && X < LA && Y < HA && dessus[Y * LA + X]) elargi[Y * LA + X] = 1;
  }

// 3. REPEINT DE PROCHE EN PROCHE : chaque pixel du logo prend la moyenne de ses voisins deja sains
function repeindre(img, L, H, masque, sain) {
  let reste = masque.reduce((s, x) => s + x, 0), tours = 0;
  const total = reste;
  while (reste && tours < 400) {
    const faits = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < L; x++) {
      const i = y * L + x;
      if (!masque[i]) continue;
      let s0 = 0, s1 = 0, s2 = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * L + X;
        if ((dx || dy) && X >= 0 && Y >= 0 && X < L && Y < H && !masque[j] && sain[j]) { s0 += img[j * 4]; s1 += img[j * 4 + 1]; s2 += img[j * 4 + 2]; k++; }
      }
      if (k >= 2) faits.push([i, s0 / k, s1 / k, s2 / k]);
    }
    if (!faits.length) break;
    // (--dominante : un pixel repeint sert a son tour au tour suivant — sinon, quand la source est la seule couleur de la
    // tige, le repeint s'arretait a deux pixels du bord et le reste prenait la couleur unie)
    for (const [i, a, b, c] of faits) { img[i * 4] = a; img[i * 4 + 1] = b; img[i * 4 + 2] = c; masque[i] = 0; if (DOMINANTE) sain[i] = 1; }
    reste -= faits.length; tours++;
  }
  return { total, tours, reste };
}
const zoneLogo = new Uint8Array(elargi);
const { total, tours, reste } = repeindre(px, LA, HA, elargi, UNI ? procheDeLaTige : dessus);
// (--uni : ce que le repeint n'a pas atteint prend la couleur de la tige)
if (UNI) for (let i = 0; i < LA * HA; i++) if (elargi[i]) for (let k = 0; k < 3; k++) px[i * 4 + k] = mediane[k];
// LA MARGE : le repeint deborde de BORD pixels dans la marge voisine (hors de tout triangle), qui garde sinon la couleur
// du logo et la ramene en fil le long des coutures
let marge = 0;
{
  const fait = new Uint8Array(zoneLogo);
  for (let tour = 0; tour < BORD; tour++) {
    const neufs = [];
    for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
      const i = y * LA + x;
      if (fait[i] || couvert[i]) continue;
      let s0 = 0, s1 = 0, s2 = 0, k = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy, j = Y * LA + X;
        if (X >= 0 && Y >= 0 && X < LA && Y < HA && fait[j]) { s0 += px[j * 4]; s1 += px[j * 4 + 1]; s2 += px[j * 4 + 2]; k++; }
      }
      if (k) neufs.push([i, s0 / k, s1 / k, s2 / k]);
    }
    for (const [i, a, b, c] of neufs) { px[i * 4] = a; px[i * 4 + 1] = b; px[i * 4 + 2] = c; fait[i] = 1; }
    marge += neufs.length;
  }
}
const png = await sharp(px, { raw: { width: LA, height: HA, channels: 4 } }).png().toBuffer();
tex.setImage(new Uint8Array(png)).setMimeType('image/png');

// 4. LE RELIEF : la virgule est aussi gravee dans la carte de relief (son contour revenait en fantome sous la lumiere) ;
// la meme zone, a la resolution de cette carte et elargie d'un pixel, y est repeinte pareil
const texN = prim.getMaterial().getNormalTexture();
let reliefRepeint = 0;
if (texN) {
  const { data: nm, info: iN } = await sharp(Buffer.from(texN.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const LN = iN.width, HN = iN.height, mN = new Uint8Array(LN * HN), dN = new Uint8Array(LN * HN);
  for (let y = 0; y < HA; y++) for (let x = 0; x < LA; x++) {
    const i = y * LA + x, j = Math.floor(y * HN / HA) * LN + Math.floor(x * LN / LA);
    if (dessus[i]) dN[j] = 1;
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
  for (let i = 0; i < LA * HA; i++) { vue[i * 3] = logo[i] ? 255 : dessus[i] ? 90 : 20; vue[i * 3 + 1] = dessus[i] && !logo[i] ? 90 : 20; vue[i * 3 + 2] = 20; }
  await sharp(vue, { raw: { width: LA, height: HA, channels: 3 } }).png().toFile(`${APERCU}/logo-repere.png`);
}
if (UNI) console.log('couleur de la tige', mediane.join(','));
console.log(`${fichier} : sol ${sol.toFixed(3)} m, ${n} pixels de logo (seuil ${SEUIL}), ${total} repeints en ${tours} tours, ${reste} restes, ${marge} dans la marge ; relief : ${reliefRepeint} pixels`);
