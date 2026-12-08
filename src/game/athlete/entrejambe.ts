// LES DEUX JAMBES DES CORPS PROS SONT DISTINCTES (8/12/2026, l'auteur, sur une capture du 60 m en salle, l'entrejambe
// du danseur entoure : « C'est colle, fais en sorte que ce soit distinct »).
//
// Ce n'est pas que le rig. Meshy a genere les seize corps cuisses serrees, et son maillage les a SOUDEES : de
// l'entrejambe vers le bas, sur 8 a 12 cm (Kofi : de 0,64 a 0,78 m), l'interieur des deux cuisses n'existe pas, une
// seule peau fait le tour des deux, comme un 8. Coupe a hauteur de cuisse, le plan median n'est traverse qu'en deux
// points (devant et derriere, a 4-5 cm de l'axe), au lieu de ne pas l'etre du tout. Le rig automatique, en plus, fait
// suivre l'os de l'AUTRE cuisse a des sommets (jusqu'a 60-100 %). Jambes ecartees, cette peau commune se tend d'une
// cuisse a l'autre : la toile jaune sous le short.
//
// Au chargement (une fois par fichier : les copies partagent la geometrie ; 5 a 10 ms par etape, ~50-100 ms en tout) :
//  1. LA HAUTEUR DE L'ENTREJAMBE. Tranche par tranche, l'etendue avant-arriere des points ou la peau traverse le plan
//     median : 3 a 13 cm sur la soudure, puis un saut a 15-22 cm (le bassin). L'entrejambe est juste sous ce saut.
//  2. LA COUPE. Le cote de chaque sommet est celui de sa cuisse (voir coteParLaPeau). Sous l'entrejambe, chaque
//     triangle a cheval sur les deux cotes va a la cuisse de la majorite de ses sommets ; ses sommets de l'autre cote
//     sont dedoubles (meme place). Pas de nouveau point, pas de fente au repos. Les sommets des triangles a cheval
//     entierement au-dessus de l'entrejambe restent communs : la couture s'arrete la.
//  3. LA FACE INTERIEURE. La coupe laisse chaque cuisse ouverte sur l'axe (la ou la peau commune passait). On suit
//     chaque bord demi-arete par demi-arete ; entre deux sommets communs, il longe une seule cuisse, et cette ouverture
//     est fermee par un pan plat (dans le plan median, tourne vers l'autre jambe), de la couleur du short (un point de
//     texture pris sur le bord, hors des coutures d'UV), qui suit sa cuisse ; ses normales sont celles du bord
//     penchees vers l'autre jambe (il s'eclaire comme une cuisse arrondie). L'ourlet d'un short ample (Lucas) est
//     deja un bord : la coupe qui y aboutit ne se ferme pas, le tissu n'a qu'une epaisseur. Si un bord ne se referme
//     pas, la coupe est annulee (une jambe ouverte serait pire) : le corps ne recoit que les poids.
//  4. LES POIDS. Sous l'entrejambe, chaque sommet rend a sa jambe le poids qu'il donnait a l'autre (cuisse, mollet,
//     pied, pan de short : le meme os de son cote) ; le transfert s'efface sur les 2 cm au-dessus (la charniere), les
//     sommets communs gardent leurs poids, un sommet dedouble suit sa cuisse en entier.
// Verifie le 8/12 sur les seize (tools/apercu-entrejambe.html : de face, de dos, d'en bas, en foulee) et en jeu (Kofi,
// Hip_Hop_Dance au 60 m en salle, avant/apres). Il reste des triangles tendus a la charniere meme (devant et derriere
// l'entrejambe, au-dessus de la coupe) : c'est le pli de l'aine.
//   ?entrejambe=brut : coupe (le corps tel que Meshy le livre).
import * as THREE from 'three';

const PAS = 0.005, BAS = 0.58, HAUT_MAX = 0.84;
/** L'etendue avant-arriere a partir de laquelle la tranche est le bassin, plus la soudure (m). */
const BASSIN = 0.135;
/** Les cm au-dessus de l'entrejambe ou le transfert des poids s'efface. */
const FONDU = 0.02;
const PRES_DE_L_AXE = 0.006, LARGEUR = 0.2;
const JAMBE = /^(thigh|calf|foot|ball|tissu_short)/;

const brut = typeof location !== 'undefined' && new URLSearchParams(location.search).get('entrejambe') === 'brut';

export type BilanEntrejambe = { entrejambe: number; coupes: number; doubles: number; pans: number; poids: number; ouverts?: number; note?: string };

/** Separe les deux jambes de chaque corps a squelette de coureur sous `racine`. */
export function separerLesJambes(racine: THREE.Object3D): BilanEntrejambe | null {
  if (brut) return null;
  let bilan: BilanEntrejambe | null = null;
  racine.traverse((o: any) => {
    if (!o.isSkinnedMesh || !o.skeleton || bilan) return;
    const g: THREE.BufferGeometry = o.geometry;
    if (g.userData.entrejambe) { bilan = g.userData.entrejambe; return; }
    const b = separer(o as THREE.SkinnedMesh);
    if (b) { g.userData.entrejambe = b; bilan = b; }
  });
  return bilan;
}

function separer(m: THREE.SkinnedMesh): BilanEntrejambe | null {
  const g = m.geometry, noms = m.skeleton.bones.map((b) => b.name);
  const iTl = noms.indexOf('thigh_l'), iTr = noms.indexOf('thigh_r');
  if (iTl < 0 || iTr < 0 || !noms.includes('tissu_short_l')) return null;
  const pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
  const index = g.getIndex();
  if (!pos || !si || !sw || !index) return null;
  // l'os du meme nom de l'autre cote, et le cote (-1 / +1, en z) de chaque os de jambe
  const miroir = new Map<number, number>(), coteOs = new Map<number, number>();
  const zGauche = new THREE.Matrix4().copy(m.skeleton.boneInverses[iTl]).invert().elements[14] < 0 ? -1 : 1;
  noms.forEach((n, i) => {
    if (!JAMBE.test(n) || !n.endsWith('_l')) return;
    const r = noms.indexOf(n.slice(0, -2) + '_r');
    if (r < 0) return;
    miroir.set(i, r); miroir.set(r, i); coteOs.set(i, zGauche); coteOs.set(r, -zGauche);
  });

  const n = pos.count, nt = index.count / 3;
  // (positions et indices recopies une fois : les accesseurs de three coutent cher sur des dizaines de milliers d'appels)
  const P = new Float32Array(3 * n), IX = new Uint32Array(index.count);
  for (let v = 0; v < n; v++) { P[3 * v] = pos.getX(v); P[3 * v + 1] = pos.getY(v); P[3 * v + 2] = pos.getZ(v); }
  for (let i = 0; i < index.count; i++) IX[i] = index.getX(i);
  const X = (v: number) => P[3 * v], Y = (v: number) => P[3 * v + 1], Z = (v: number) => P[3 * v + 2];
  const I = (t: number, k: number) => IX[3 * t + k];
  // (les sommets soudes par position : une couture d'UV ne coupe ni le cote ni le bord)
  // (au dixieme de millimetre, sur +/- 2 m : la cle tient dans un nombre exact)
  const soude = new Int32Array(n), vu = new Map<number, number>(), Q4 = 40001;
  const q = (x: number) => Math.round(x * 1e4) + 20000;
  for (let v = 0; v < n; v++) {
    const k = (q(X(v)) * Q4 + q(Y(v))) * Q4 + q(Z(v)), d = vu.get(k);
    if (d === undefined) vu.set(k, v);
    soude[v] = d ?? v;
  }

  // 1. l'entrejambe : juste sous la premiere tranche qui a la largeur du bassin
  // (seuls comptent les triangles qui touchent le plan median entre BAS et HAUT_MAX)
  const pres: number[] = [];
  for (let t = 0; t < nt; t++) {
    const a = I(t, 0), b = I(t, 1), c = I(t, 2);
    if (Math.max(Y(a), Y(b), Y(c)) < BAS || Math.min(Y(a), Y(b), Y(c)) > HAUT_MAX) continue;
    if (Math.min(Z(a), Z(b), Z(c)) > PRES_DE_L_AXE || Math.max(Z(a), Z(b), Z(c)) < -PRES_DE_L_AXE) continue;
    if (Math.min(X(a), X(b), X(c)) > LARGEUR || Math.max(X(a), X(b), X(c)) < -LARGEUR) continue;
    pres.push(t);
  }
  const etendue = (y0: number) => {
    let av = -Infinity, ar = Infinity;
    for (const t of pres) for (let k = 0; k < 3; k++) {
      const a = I(t, k), b = I(t, (k + 1) % 3), ya = Y(a), yb = Y(b);
      if ((ya - y0) * (yb - y0) >= 0) continue;
      const u = (y0 - ya) / (yb - ya), z = Z(a) + u * (Z(b) - Z(a)), x = X(a) + u * (X(b) - X(a));
      if (Math.abs(z) < PRES_DE_L_AXE && Math.abs(x) < LARGEUR) { av = Math.max(av, x); ar = Math.min(ar, x); }
    }
    return av > ar ? av - ar : -1;
  };
  let yC = HAUT_MAX;
  for (let y = BAS; y <= HAUT_MAX + 1e-9; y += PAS) if (etendue(y) >= BASSIN) { yC = y - PAS; break; }
  const bilan: BilanEntrejambe = { entrejambe: +yC.toFixed(3), coupes: 0, doubles: 0, pans: 0, poids: 0 };

  // LE COTE D'UN SOMMET EST CELUI DE SA CUISSE, pas le signe de son z : la face interieure d'une cuisse deborde de
  // quelques millimetres sur l'autre moitie. Les sommets a plus de SUR de l'axe donnent leur cote ; les autres prennent
  // celui du plus proche d'entre eux EN SUIVANT LA PEAU (Dijkstra) : un debord reste a sa cuisse, et la soudure se
  // partage a mi-chemin, sur le pli.
  const cote = coteParLaPeau(n, nt, I, soude, X, Y, Z, yC);

  // 2. la coupe : le cote de chaque triangle (0 : commun, au-dessus de l'entrejambe)
  const coteT = new Int8Array(nt), ancre = new Uint8Array(n);
  for (let t = 0; t < nt; t++) {
    const a = I(t, 0), b = I(t, 1), c = I(t, 2);
    const ca = cote[a], cb = cote[b], cc = cote[c];
    if (ca === cb && cb === cc) { coteT[t] = ca; continue; }
    const cx = (X(a) + X(b) + X(c)) / 3;
    if (Math.min(Y(a), Y(b), Y(c)) >= yC || Math.min(Y(a), Y(b), Y(c)) < 0.4 || Math.abs(cx) > LARGEUR) { coteT[t] = 0; ancre[a] = ancre[b] = ancre[c] = 1; continue; }
    coteT[t] = ca + cb + cc < 0 ? -1 : 1;
    bilan.coupes++;
  }
  // (un sommet commun l'est a sa position : ses jumeaux de couture d'UV aussi)
  const ancreP = new Uint8Array(n);
  for (let v = 0; v < n; v++) if (ancre[v]) ancreP[soude[v]] = 1;
  for (let v = 0; v < n; v++) ancre[v] = ancreP[soude[v]];
  // les sommets dedoubles : (sommet de l'autre cote, cote du triangle) -> nouveau sommet
  const double = new Map<number, number>();
  let sources: number[] = [], coteDouble: number[] = [];
  const nouvIndex = new Uint32Array(index.count);
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const v = I(t, k), c = coteT[t];
    let w = v;
    if (c !== 0 && cote[v] !== c && !ancre[v]) {
      const cle = v * 2 + (c > 0 ? 1 : 0);
      let d = double.get(cle);
      if (d === undefined) { d = n + sources.length; double.set(cle, d); sources.push(v); coteDouble.push(c); }
      w = d;
    }
    nouvIndex[3 * t + k] = w;
  }

  // 3. LES BORDS DE LA COUPE, demi-arete par demi-arete (un sommet peut toucher la coupe deux fois : on tourne autour
  //    de lui de triangle en triangle, on ne saute jamais d'un eventail a l'autre). Chaque boucle passe par les sommets
  //    communs du haut ; entre deux d'entre eux, elle longe une seule cuisse : c'est le bord d'un pan.
  const origineD = (f: number) => (f < n ? f : sources[f - n]);
  const coteF = (f: number) => (f >= n ? coteDouble[f - n] : ancre[f] ? 0 : cote[f]);
  // (la cle d'un sommet : sa position soudee, et s'il est un double ; une position n'a de doubles que d'un cote)
  const cleF = (f: number) => soude[origineD(f)] * 2 + (f >= n ? 1 : 0);
  const pans: { pts: number[]; c: number }[] = [];
  let echec = '';
  if (bilan.coupes > 0) {
    const N2 = 2 * n + 2, he = new Map<number, number>();
    const F = (t: number, k: number) => nouvIndex[3 * t + k];
    // (seulement les triangles autour de la coupe : tout triangle qui touche un sommet de la bande, ce qui contient
    //  l'eventail entier de chaque sommet du bord)
    const bande = (v: number) => Math.abs(Z(v)) < 0.08 && Y(v) < yC + 0.1 && Y(v) > 0.3;
    const autour: number[] = [];
    for (let t = 0; t < nt; t++) if (bande(I(t, 0)) || bande(I(t, 1)) || bande(I(t, 2))) autour.push(t);
    for (const t of autour) for (let k = 0; k < 3; k++) he.set(cleF(F(t, k)) * N2 + cleF(F(t, (k + 1) % 3)), 3 * t + k);
    const bord = (t: number, k: number) => !he.has(cleF(F(t, (k + 1) % 3)) * N2 + cleF(F(t, k)));
    // (seulement les bords que la coupe a crees : l'ourlet d'un short ample est deja un bord, il ne se ferme pas)
    const avant = new Set<number>();
    for (const t of autour) for (let k = 0; k < 3; k++) avant.add(soude[I(t, k)] * n + soude[I(t, (k + 1) % 3)]);
    const nouveauBord = (t: number, k: number) => avant.has(soude[I(t, (k + 1) % 3)] * n + soude[I(t, k)]);
    const aFaire = new Set<number>();
    for (const t of autour) {
      if (!coteT[t]) continue;
      for (let k = 0; k < 3; k++) if (bord(t, k) && nouveauBord(t, k)) aFaire.add(3 * t + k);
    }
    const suivante = (h: number): number => {
      let t = Math.floor(h / 3), k = ((h % 3) + 1) % 3;
      for (let tour = 0; tour < 64; tour++) {
        if (bord(t, k)) return 3 * t + k;
        const j = he.get(cleF(F(t, (k + 1) % 3)) * N2 + cleF(F(t, k)))!;
        t = Math.floor(j / 3); k = ((j % 3) + 1) % 3;
      }
      return -1;
    };
    const boucles: number[][] = [];
    for (const h0 of aFaire) {
      const boucle: number[] = [];
      let h = h0, fin = '';
      for (let pas = 0; pas < 4000 && !fin; pas++) {
        aFaire.delete(h);
        boucle.push(F(Math.floor(h / 3), h % 3));
        h = suivante(h);
        fin = h === h0 ? 'ferme' : h < 0 ? 'perdu' : !nouveauBord(Math.floor(h / 3), h % 3) ? 'ouvert' : !aFaire.has(h) ? 'repris' : '';
      }
      // (un bord qui finit sur un bord d'origine longe une seule epaisseur de tissu, l'ourlet d'un short ample : rien a
      //  fermer ; un bord qui se perd, ou qui repasse par un bord deja pris sans se fermer, laisserait un trou)
      if (fin === 'ferme') boucles.push(boucle);
      else if (fin === 'ouvert' || fin === 'repris') bilan.ouverts = (bilan.ouverts || 0) + 1;
      else { echec = 'un bord de la coupe se perd'; break; }
    }
    for (const b of echec ? [] : boucles) {
      const cs = b.map(coteF), i0 = cs.indexOf(0);
      if (i0 < 0) {
        // une boucle sans sommet commun : une ile, toute d'un cote
        if (cs.every((c) => c === cs[0])) pans.push({ pts: b, c: cs[0] }); else { echec = 'boucle des deux cotes'; break; }
        continue;
      }
      const r = b.slice(i0).concat(b.slice(0, i0)), rc = cs.slice(i0).concat(cs.slice(0, i0));
      for (let debut = 0, i = 1; i <= r.length; i++) {
        if (i < r.length && rc[i] !== 0) continue;
        const seg = i < r.length ? r.slice(debut, i + 1) : r.slice(debut).concat([r[0]]);
        const cotes = new Set(rc.slice(debut + 1, i));
        if (cotes.size > 1) { echec = 'bord des deux cotes ' + rc.map((c, i) => (c < 0 ? 'g' : c > 0 ? 'd' : 'A') + (i % 8 ? '' : Y(origineD(r[i])).toFixed(2))).join(''); break; }
        if (cotes.size === 1 && seg.length >= 3) pans.push({ pts: seg[0] === seg[seg.length - 1] ? seg.slice(0, -1) : seg, c: [...cotes][0] });
        debut = i;
      }
      if (echec) break;
    }
  }
  if (echec) {
    // pas de coupe sans ses pans (elle laisserait la jambe ouverte) : le corps garde sa soudure, il recoit les poids
    bilan.note = echec + ' : poids seulement';
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) nouvIndex[3 * t + k] = I(t, k);
    sources = []; coteDouble = []; pans.length = 0; bilan.coupes = 0;
  }
  bilan.doubles = sources.length;

  // 4. les poids : (indices, poids) de chaque sommet, ancien ou double, rendus a sa jambe
  const total = n + sources.length;
  const idx = new Uint16Array(total * 4), pds = new Float32Array(total * 4);
  const lire = (v: number, o: number) => { for (let k = 0; k < 4; k++) { idx[4 * o + k] = si.getComponent(v, k); pds[4 * o + k] = sw.getComponent(v, k); } };
  for (let v = 0; v < n; v++) lire(v, v);
  for (let s = 0; s < sources.length; s++) lire(sources[s], n + s);
  const rendre = (o: number, y: number, c: number, entier = false) => {
    const part = entier || y < yC ? 1 : y >= yC + FONDU ? 0 : (yC + FONDU - y) / FONDU;
    if (part <= 0) return false;
    let change = false;
    for (let k = 0; k < 4; k++) {
      const j = idx[4 * o + k], w = pds[4 * o + k];
      if (w <= 0 || !miroir.has(j) || coteOs.get(j) === c) continue;
      const bon = miroir.get(j)!, rendu = w * part;
      pds[4 * o + k] -= rendu;
      let deja = -1;
      for (let q = 0; q < 4; q++) if (idx[4 * o + q] === bon) deja = q;
      if (deja >= 0) pds[4 * o + deja] += rendu;
      else if (pds[4 * o + k] === 0) idx[4 * o + k] = bon, pds[4 * o + k] = rendu;
      else {
        let mi = -1;
        for (let q = 0; q < 4; q++) if (q !== k && (mi < 0 || pds[4 * o + q] < pds[4 * o + mi])) mi = q;
        idx[4 * o + mi] = bon; pds[4 * o + mi] = rendu;
      }
      change = true;
    }
    if (change) {
      let s = 0; for (let k = 0; k < 4; k++) s += pds[4 * o + k];
      for (let k = 0; k < 4; k++) pds[4 * o + k] /= s || 1;
    }
    return change;
  };
  for (let v = 0; v < n; v++) if (!ancre[v] && Y(v) < yC + FONDU && rendre(v, Y(v), cote[v])) bilan.poids++;
  // (un double suit sa cuisse en entier : sinon le triangle qui le porte resterait tendu vers l'autre)
  for (let s = 0; s < sources.length; s++) rendre(n + s, Y(sources[s]), coteDouble[s], true);

  // 5. la geometrie : anciens sommets, doubles, puis les sommets des pans
  const jumeaux = new Uint16Array(n);
  for (let v = 0; v < n; v++) jumeaux[soude[v]]++;
  const capT: number[] = [], capSrc: number[] = [], capCote: number[] = [], capRef: number[] = [];
  for (const pan of pans) {
    const contour = pan.pts.map((v) => new THREE.Vector2(X(origineD(v)), Y(origineD(v))));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    if (!faces.length) continue;
    // la couleur du pan : le point du bord a mi-hauteur, hors des coutures d'UV (au bord d'un ilot de texture, le texel
    // peut etre celui du fond)
    const ys = contour.map((p) => p.y), yMil = (Math.min(...ys) + Math.max(...ys)) / 2;
    const horsCouture = pan.pts.map((v) => jumeaux[soude[origineD(v)]] === 1);
    const permis = horsCouture.some(Boolean);
    let iRef = -1;
    contour.forEach((q, i) => { if ((!permis || horsCouture[i]) && (iRef < 0 || Math.abs(q.y - yMil) < Math.abs(contour[iRef].y - yMil))) iRef = i; });
    const ref = pan.pts[iRef];
    const base = total + capSrc.length;
    for (const v of pan.pts) { capSrc.push(v); capCote.push(pan.c); capRef.push(ref); }
    const p = (i: number) => { const s = origineD(pan.pts[i]); return new THREE.Vector3(X(s), Y(s), Z(s)); };
    for (const [a, b, c] of faces) {
      // tourne vers l'autre jambe : la normale va vers -cote
      const nz = new THREE.Vector3().subVectors(p(b), p(a)).cross(new THREE.Vector3().subVectors(p(c), p(a))).z;
      if (nz * -pan.c >= 0) capT.push(base + a, base + b, base + c); else capT.push(base + a, base + c, base + b);
    }
    bilan.pans++;
  }

  const final = total + capSrc.length;
  const origine = (v: number) => (v < n ? v : v < total ? sources[v - n] : -1);
  for (const nom of Object.keys(g.attributes)) {
    const at = g.getAttribute(nom) as any, taille = at.itemSize;
    const nouv = new THREE.BufferAttribute(new (at.array.constructor)(final * taille), taille, at.normalized);
    const arr = nouv.array as any;
    const de = (v: number) => (v < total ? origine(v) : origine(nom === 'position' ? capSrc[v - total] : capRef[v - total]));
    if (!at.isInterleavedBufferAttribute) {
      // (copie brute : les anciens sommets d'un bloc, puis chaque double et chaque sommet de pan depuis sa source)
      const src = at.array;
      arr.set(src.subarray(0, n * taille));
      for (let v = n; v < final; v++) { const o = de(v); for (let k = 0; k < taille; k++) arr[v * taille + k] = src[o * taille + k]; }
    } else {
      const lireC = (v: number, k: number) => (k === 0 ? at.getX(v) : k === 1 ? at.getY(v) : k === 2 ? at.getZ(v) : at.getW(v));
      for (let v = 0; v < final; v++) { const o = de(v); for (let k = 0; k < taille; k++) nouv.setComponent(v, k, lireC(o, k)); }
    }
    if (nom === 'normal') for (let i = 0; i < capSrc.length; i++) {
      // (la normale du bord, penchee vers l'autre jambe : le pan prend la lumiere comme une cuisse arrondie, pas
      //  comme une plaque tournee en plein vers le soleil)
      const o = origine(capSrc[i]), nn = new THREE.Vector3(at.getX(o), at.getY(o), at.getZ(o));
      nn.z += -capCote[i] * 1.2; nn.normalize();
      nouv.setComponent(total + i, 0, nn.x); nouv.setComponent(total + i, 1, nn.y); nouv.setComponent(total + i, 2, nn.z);
    }
    if (nom === 'skinIndex' || nom === 'skinWeight') {
      const max = !at.normalized ? 1 : arr instanceof Uint8Array ? 255 : arr instanceof Uint16Array ? 65535 : 1;
      for (let v = 0; v < final; v++) {
        const o = v < total ? v : capSrc[v - total];
        for (let k = 0; k < 4; k++) arr[v * 4 + k] = nom === 'skinIndex' ? idx[4 * o + k] : max === 1 ? pds[4 * o + k] : Math.round(pds[4 * o + k] * max);
      }
    }
    g.setAttribute(nom, nouv);
  }
  const morph = g.morphAttributes as Record<string, any[]>;
  for (const nom of Object.keys(morph)) {
    morph[nom] = morph[nom].map((at: any) => {
      const arr = new (at.array.constructor)(final * at.itemSize);
      for (let v = 0; v < final; v++) {
        const s = origine(v < total ? v : capSrc[v - total]);
        for (let k = 0; k < at.itemSize; k++) arr[v * at.itemSize + k] = at.array[s * at.itemSize + k];
      }
      return new THREE.BufferAttribute(arr, at.itemSize, at.normalized);
    });
  }
  const tout = new Uint32Array(nouvIndex.length + capT.length);
  tout.set(nouvIndex); tout.set(capT, nouvIndex.length);
  g.setIndex(new THREE.BufferAttribute(final > 65535 ? tout : new Uint16Array(tout), 1));
  if (g.groups.length) g.groups.forEach((gr, i) => { if (i === g.groups.length - 1) gr.count = Infinity; });
  g.computeBoundingBox(); g.computeBoundingSphere();
  return bilan;
}

/** Le cote (-1 / +1) de chaque sommet sous l'entrejambe : celui du sommet sur (loin de l'axe) le plus proche par la peau. */
function coteParLaPeau(n: number, nt: number, I: (t: number, k: number) => number, soude: Int32Array,
  X: (v: number) => number, Y: (v: number) => number, Z: (v: number) => number, yC: number): Int8Array {
  const SUR = 0.008, cote = new Int8Array(n);
  for (let v = 0; v < n; v++) cote[v] = Z(v) < 0 ? -1 : 1;
  // la peau sous l'entrejambe (sommets soudes), ses aretes et leur longueur
  // (dans une bande de 5 cm autour de l'axe : plus loin, le signe de z suffit)
  const dans = (v: number) => Y(v) < yC + 0.03 && Y(v) > 0.35 && Math.abs(Z(v)) < 0.05;
  const voisins = new Map<number, number[]>();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const a = soude[I(t, k)], b = soude[I(t, (k + 1) % 3)];
    if (!dans(a) || !dans(b)) continue;
    if (!voisins.has(a)) voisins.set(a, []);
    voisins.get(a)!.push(b);
  }
  const dist = new Map<number, number>(), lab = new Map<number, number>();
  // tas binaire de [distance, sommet]
  const tas: [number, number][] = [];
  const pousser = (e: [number, number]) => { tas.push(e); let i = tas.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (tas[p][0] <= tas[i][0]) break; [tas[p], tas[i]] = [tas[i], tas[p]]; i = p; } };
  const tirer = () => { const h = tas[0], d = tas.pop()!; if (tas.length) { tas[0] = d; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < tas.length && tas[l][0] < tas[m][0]) m = l; if (r < tas.length && tas[r][0] < tas[m][0]) m = r; if (m === i) break; [tas[m], tas[i]] = [tas[i], tas[m]]; i = m; } } return h; };
  for (const v of voisins.keys()) if (Math.abs(Z(v)) >= SUR) { dist.set(v, 0); lab.set(v, Z(v) < 0 ? -1 : 1); pousser([0, v]); }
  while (tas.length) {
    const [d, v] = tirer();
    if (d > dist.get(v)!) continue;
    for (const w of voisins.get(v) || []) {
      const nd = d + Math.hypot(X(w) - X(v), Y(w) - Y(v), Z(w) - Z(v));
      if (nd < (dist.get(w) ?? Infinity)) { dist.set(w, nd); lab.set(w, lab.get(v)!); pousser([nd, w]); }
    }
  }
  for (let v = 0; v < n; v++) { const l = lab.get(soude[v]); if (l !== undefined) cote[v] = l; }
  return cote;
}
