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
//     sont dedoubles. Les sommets des triangles a cheval entierement au-dessus de l'entrejambe restent communs : la
//     couture s'arrete la. Le bord de la coupe RECULE dans sa cuisse de RECUL (7 mm), atteint sur les RECUL_SUR (3 cm)
//     sous l'entrejambe ; la peau voisine (a moins de RECUL_PEAU du plan) recule avec lui, de moins en moins, et le bord
//     est lisse en x, y, z. Sans ce recul, les deux pans se croisaient en foulee : des dents de scie, et le « trait
//     orange » sur la cuisse de Kofi, qu'on avait pris pour la texture. Prix : une fente d'environ 1,4 cm au repos.
//  3. LA FACE INTERIEURE. La coupe laisse chaque cuisse ouverte sur l'axe (la ou la peau commune passait). On suit
//     chaque bord demi-arete par demi-arete ; entre deux sommets communs, il longe une seule cuisse, et cette ouverture
//     est fermee par un pan (tourne vers l'autre jambe), de la couleur du short (un point de texture pris sur le bord,
//     hors des coutures d'UV), qui suit sa cuisse. Le pan est maille (chaque triangle coupe en quatre, DECOUPE fois) et
//     bombe de BOMBE (5 mm) vers l'autre jambe en son milieu ; les normales de la peau a moins de ZONE_NORMALES du plan
//     et des pans sont recalculees sur cette forme nouvelle (un pan plat se devinait de cote). L'ourlet d'un short ample
//     (Lucas) est deja un bord : la coupe qui y aboutit ne se ferme pas, le tissu n'a qu'une epaisseur. Si un bord ne
//     se referme pas, la coupe est annulee (une jambe ouverte serait pire) : le corps ne recoit que les poids.
//  4. LES POIDS. Sous l'entrejambe, chaque sommet rend a sa jambe le poids qu'il donnait a l'autre (cuisse, mollet,
//     pied, pan de short : le meme os de son cote) ; le transfert s'efface sur les 2 cm au-dessus, les sommets communs
//     gardent leurs poids, un sommet dedouble suit sa cuisse en entier. A la charniere meme (a moins de CHARNIERE_Z du
//     plan, jusqu'a CHARNIERE_H au-dessus de l'entrejambe), les deux jambes se partagent les poids selon la place du
//     sommet : moitie-moitie sur le plan, toute a la jambe de son cote a CHARNIERE_Z (3,5 cm). Juste sous l'entrejambe,
//     les sommets de la coupe partent de cette part et suivent leur cuisse en entier DESCENTE (2 cm) plus bas : le pli
//     de l'aine suit les deux cuisses sans que les triangles du haut de la coupe se tendent.
// Verifie le 8/12 sur les seize (tools/apercu-entrejambe.html : de face, de dos, d'en bas, en foulee) et en jeu (Kofi,
// Hip_Hop_Dance au 60 m en salle, avant/apres) ; plus de dents en foulee (Kofi, Marcus, Diego). Le 9/12 (triangles de
// peau de la jonction etires plus de trois fois, en foulee 0,9/-0,5 rad et jambes ecartees de 45°, sur les seize) :
// 245 -> 89 en foulee, 418 -> 244 ecartees ; Diego 24 -> 5, Marcus 10 -> 0 en foulee ; le plus long de 11,9 a 7,7 cm.
// Plus de fentes au bord des pans (Marcus). Restent : Liam et Tariq, une trentaine en foulee (leurs triangles de 2 a
// 3 cm debordent la descente ; ecartees, Tariq passe meme de 61 a 70), un mince filet sombre sous le short ample de
// Lucas, vu de face. Une part de cet etirement est inevitable : jambes ecartees de 45°, la peau de l'aine s'allonge.
//   ?entrejambe=brut : coupe (le corps tel que Meshy le livre).
import * as THREE from 'three';

const PAS = 0.005, BAS = 0.58, HAUT_MAX = 0.84;
/** L'etendue avant-arriere a partir de laquelle la tranche est le bassin, plus la soudure (m). */
const BASSIN = 0.135;
/** Les cm au-dessus de l'entrejambe ou le transfert des poids s'efface. */
const FONDU = 0.02;
const PRES_DE_L_AXE = 0.006, LARGEUR = 0.2;
/** Un pan : ses triangles coupes en quatre DECOUPE fois, et son bombe vers l'autre jambe au milieu d'un pan de 8 cm (m). */
const DECOUPE = 2, BOMBE = 0.005;
/** Le recul de la coupe dans sa cuisse (m), atteint RECUL_SUR sous l'entrejambe : les deux pans ne se croisent plus. */
const RECUL = 0.007, RECUL_SUR = 0.03, RECUL_PEAU = 0.02;
/** La distance au plan median (m) en deca de laquelle la peau sous l'entrejambe prend les normales de sa forme nouvelle. */
const ZONE_NORMALES = 0.03;
/** La charniere : la distance au plan median (m) et la hauteur au-dessus de l'entrejambe (m) ou les poids des deux jambes se partagent. */
const CHARNIERE_Z = 0.035, CHARNIERE_H = 0.04;
/** La hauteur (m) sous l'entrejambe sur laquelle les sommets de la coupe passent de la part de la charniere a 100 % sur leur cuisse. */
const DESCENTE = 0.02;
const JAMBE = /^(thigh|calf|foot|ball|tissu_short)/;

const brut = typeof location !== 'undefined' && new URLSearchParams(location.search).get('entrejambe') === 'brut';

export type BilanEntrejambe = { entrejambe: number; coupes: number; doubles: number; pans: number; poids: number; ouverts?: number; note?: string; triPans?: number };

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
  // LA CHARNIERE (8/12, troisieme passe). Au-dessus de la coupe, la peau reste d'une piece, et le rig y fait suivre a
  // des sommets voisins, sur le plan median, l'une la cuisse gauche, l'autre la droite : jambes ecartees, leurs
  // triangles se tendaient d'une jambe a l'autre (le « rabat » sous le short ample de Lucas, a l'arriere de
  // l'entrejambe ; 9 a 17 de ces ponts chez Lucas, Diego, Liam). Le 9/12, la part de chaque jambe y depend de la
  // place du sommet, plus de ce que le rig lui donnait : pour chaque paire d'os (cuisse gauche et droite, mollet...),
  // moitie-moitie sur le plan, toute a la jambe de son cote a CHARNIERE_Z de lui ; le poids du bassin ne bouge pas.
  // (le simple partage d'avant moyennait sans retourner : un sommet a 8 mm a droite du plan restait a 66 % sur la cuisse
  //  gauche, entre deux voisins a la droite — les derniers ponts de Liam et de Diego). Tout cela s'efface entre
  // CHARNIERE_H/2 et CHARNIERE_H au-dessus de l'entrejambe.
  // (repartir : dans le sommet o, pour chaque paire d'os de jambe, la part `sien` a l'os du cote `son`, atteinte a f)
  const repartir = (o: number, son: number, sien: number, f: number) => {
    const w = new Map<number, number>();
    for (let k = 0; k < 4; k++) {
      const j = idx[4 * o + k], p = pds[4 * o + k];
      if (p > 0) w.set(j, (w.get(j) || 0) + p);
    }
    const voulu = new Map<number, number>();
    for (const [j, p] of w) {
      if (!miroir.has(j)) { voulu.set(j, (voulu.get(j) || 0) + p); continue; }
      const jm = miroir.get(j)!;
      if (voulu.has(j) || voulu.has(jm)) continue;   // (la paire est deja repartie, par son jumeau)
      const paire = p + (w.get(jm) || 0), mien = coteOs.get(j) === son ? j : jm, autre = mien === j ? jm : j;
      const pm = w.get(mien) || 0, pa = w.get(autre) || 0;
      voulu.set(mien, pm + (paire * sien - pm) * f);
      voulu.set(autre, pa + (paire * (1 - sien) - pa) * f);
    }
    const forts = [...voulu].filter((e) => e[1] > 1e-4).sort((a, b) => b[1] - a[1]).slice(0, 4), s = forts.reduce((t, e) => t + e[1], 0) || 1;
    for (let k = 0; k < 4; k++) { idx[4 * o + k] = forts[k] ? forts[k][0] : 0; pds[4 * o + k] = forts[k] ? forts[k][1] / s : 0; }
  };
  for (let v = 0; v < n; v++) {
    const y = Y(v), zs = Z(v), z = Math.abs(zs);
    if (z >= CHARNIERE_Z || y < yC - 0.003 || y >= yC + CHARNIERE_H || (!ancre[v] && y < yC)) continue;
    repartir(v, zs >= 0 ? 1 : -1, 0.5 + 0.5 * (z / CHARNIERE_Z), Math.min(1, (yC + CHARNIERE_H - y) / (CHARNIERE_H / 2)));
  }
  // LA DESCENTE (9/12) : juste sous l'entrejambe, les sommets de la coupe (et leurs doubles) suivaient leur cuisse a
  // 100 %, et ceux de la charniere, 2 a 3 mm plus haut, a moitie : en foulee, les triangles entre les deux passaient de
  // 1-2 cm a 8-11 cm (le long trait de Liam, les pointes de Kofi, les trous de Marcus et de Diego, mesures dans
  // l'apercu). La part de leur cuisse part donc de celle de la charniere a l'entrejambe et atteint 100 % DESCENTE plus bas
  // (la coupe, qui ne recule pas encore la-haut, reste fermee pendant que les deux cotes s'ecartent).
  const descente = (o: number, y: number, zs: number, son: number) => {
    if (!son || y >= yC || y < yC - DESCENTE || Math.abs(zs) >= CHARNIERE_Z) return;
    const auPlan = 0.5 + 0.5 * Math.min(1, Math.max(0, (zs * son) / CHARNIERE_Z));   // (un debord, de l'autre cote du plan : moitie)
    const d = Math.min(1, (yC - y) / DESCENTE), l = d * d * (3 - 2 * d);
    repartir(o, son, auPlan + (1 - auPlan) * l, 1);
  };
  for (let v = 0; v < n; v++) if (!ancre[v]) descente(v, Y(v), Z(v), cote[v]);
  for (let s = 0; s < sources.length; s++) descente(n + s, Y(sources[s]), Z(sources[s]), coteDouble[s]);

  // 5. la geometrie : anciens sommets, doubles, puis les sommets des pans
  const jumeaux = new Uint16Array(n);
  for (let v = 0; v < n; v++) jumeaux[soude[v]]++;
  const capT: number[] = [], capSrc: number[] = [], capCote: number[] = [], capRef: number[] = [];
  // LE BORD DE LA COUPE, RECULE ET LISSE (8/12, deuxieme passe). Les deux pans etaient dans le plan median, face a face :
  // des que les jambes s'ecartent un peu (danse, foulee), ils se croisent, et leur croisement dessinait des dents de scie
  // le long de l'interieur de la cuisse (le « trait » orange vu en jeu sur Kofi). Et la coupe suit les aretes du
  // maillage : ses sommets alternent de quelques millimetres de part et d'autre du plan (+/- 6 mm chez Kofi). Chaque
  // sommet du bord (hors des sommets communs du haut) revient donc de son cote du plan, recule de RECUL dans sa cuisse
  // (progressivement sur les RECUL_SUR sous l'entrejambe : en haut, la couture reste fermee), puis son z est lisse le
  // long du bord. Il bouge pour sa cuisse seule : la cle (position soudee, double ou non) ne designe que les sommets de
  // son cote. Au repos, une fente de 1,4 cm separe les cuisses sous le short. (Troisieme passe : le bord zigzague aussi
  // en hauteur, d'un triangle a l'autre ; vu d'en bas, le pied des pans etait dentele. Il est lisse en x et en y aussi.)
  const bordLisse = new Map<number, number[]>();
  const recul = (y: number) => RECUL * Math.min(1, Math.max(0, (yC - y) / RECUL_SUR));
  // (la peau autour recule avec lui, de moins en moins jusqu'a RECUL_PEAU du plan : un sommet du bord qui passait seul
  //  derriere ses voisins repliait leurs triangles, et ces replis faisaient encore des dents)
  const zRecule = (f: number) => {
    const c = coteF(f), o = origineD(f), y = Y(o), z = Z(o);
    if (!c || y >= yC || y < 0.3) return z;
    const s = Math.max(0, c * z);
    return s >= RECUL_PEAU ? z : c * (s + recul(y) * (1 - s / RECUL_PEAU));
  };
  for (const pan of pans) {
    const ch = pan.pts, nb = ch.length;
    if (nb < 3) continue;
    const ferme = coteF(ch[0]) !== 0;   // (une ile : le bord boucle sur lui-meme ; sinon ses deux bouts sont communs)
    let q = ch.map((f) => [X(origineD(f)), Y(origineD(f)), zRecule(f)]);
    for (let tour = 0; tour < 3; tour++) {
      q = q.map((qi, i) => {
        if (!ferme && (i === 0 || i === nb - 1)) return [X(origineD(ch[i])), Y(origineD(ch[i])), Z(origineD(ch[i]))];
        const a = q[(i - 1 + nb) % nb], b = q[(i + 1) % nb];
        return qi.map((x, k) => (a[k] + 2 * x + b[k]) / 4);
      });
    }
    ch.forEach((f, i) => { if (coteF(f) !== 0) bordLisse.set(cleF(f), q[i]); });
  }
  const pDe = (f: number) => bordLisse.get(cleF(f)) ?? [X(origineD(f)), Y(origineD(f)), Z(origineD(f))];

  // LES PANS, MAILLES ET BOMBES (8/12, deuxieme passe, l'auteur : « corrige tout »). Un pan fait de son seul bord etait
  // une plaque de longs triangles (8 x 16 cm chez Kofi), plate : elle se voyait de cote en foulee. Le bord est
  // triangule (ShapeUtils), puis chaque triangle est coupe en quatre, DECOUPE fois (sauf sur le bord, qui reste celui de
  // la peau) : un point nouveau est au milieu d'une arete, et ses poids sont le melange de ceux de ses deux bouts (les
  // quatre plus forts) ; il suit la jambe sans dechirure. Les points loin du bord bombent vers l'autre jambe (BOMBE au plus, moins que le recul : le pan ne
  // repasse pas le plan median). (Un premier essai semait une grille de points dans le pan : la triangulation, sur un
  // bord qui se replie, laissait des fentes.)
  const capP: number[] = [], capI: number[] = [], capW: number[] = [];
  /** Le sommet de peau a la meme place qu'un point du pan (les points du bord d'origine), sinon rien. */
  const capPeau: number[] = [];
  for (const pan of pans) {
    const pts = pan.pts.slice();
    const pos2 = (v: number) => new THREE.Vector2(pDe(v)[0], pDe(v)[1]);
    if (pts.length > 2 && pos2(pts[0]).equals(pos2(pts[pts.length - 1]))) pts.pop();   // (triangulateShape l'oterait)
    const contour = pts.map(pos2);
    const faces = THREE.ShapeUtils.triangulateShape(contour.map((q) => q.clone()), []);
    if (!faces.length) continue;
    // la couleur du pan : le point du bord a mi-hauteur, hors des coutures d'UV (au bord d'un ilot de texture, le texel
    // peut etre celui du fond)
    const ys = contour.map((q) => q.y), yMil = (Math.min(...ys) + Math.max(...ys)) / 2;
    const horsCouture = pts.map((v) => jumeaux[soude[origineD(v)]] === 1);
    const permis = horsCouture.some(Boolean);
    let iRef = -1;
    contour.forEach((q, i) => { if ((!permis || horsCouture[i]) && (iRef < 0 || Math.abs(q.y - yMil) < Math.abs(contour[iRef].y - yMil))) iRef = i; });
    const ref = pts[iRef];
    const ajouter = (x: number, y: number, z: number, ii: ArrayLike<number>, ww: ArrayLike<number>, src: number) => {
      const i = capSrc.length;
      capP.push(x, y, z);
      for (let k = 0; k < 4; k++) { capI.push(ii[k]); capW.push(ww[k]); }
      capSrc.push(src); capCote.push(pan.c); capRef.push(ref);
      return i;
    };
    const base = capSrc.length;
    for (const v of pts) { capPeau[ajouter(...pDe(v) as [number, number, number], idx.subarray(4 * v, 4 * v + 4), pds.subarray(4 * v, 4 * v + 4), v)] = v; }
    const cle = (a: number, b: number) => Math.min(a, b) * 1048576 + Math.max(a, b);
    const surLeBord = new Set<number>(), aretesDuBord = new Set<number>();
    for (let i = 0; i < pts.length; i++) { surLeBord.add(base + i); aretesDuBord.add(cle(base + i, base + (i + 1) % pts.length)); }
    let tris = faces.map(([a, b, c]) => [base + a, base + b, base + c]);
    for (let niveau = 0; niveau < DECOUPE; niveau++) {
      const milieux = new Map<number, number>();
      const milieu = (a: number, b: number) => {
        const k = cle(a, b);
        if (aretesDuBord.has(k)) return -1;   // (le bord n'est jamais coupe : voir LE BORD DU PAN, plus bas)
        let m = milieux.get(k);
        if (m !== undefined) return m;
        const w = new Map<number, number>();
        for (const o of [a, b]) for (let q = 0; q < 4; q++) if (capW[4 * o + q] > 0) w.set(capI[4 * o + q], (w.get(capI[4 * o + q]) || 0) + capW[4 * o + q] / 2);
        const forts = [...w].sort((u, v) => v[1] - u[1]).slice(0, 4);
        const somme = forts.reduce((t, f) => t + f[1], 0) || 1;
        while (forts.length < 4) forts.push([0, 0]);
        m = ajouter((capP[3 * a] + capP[3 * b]) / 2, (capP[3 * a + 1] + capP[3 * b + 1]) / 2, (capP[3 * a + 2] + capP[3 * b + 2]) / 2,
          forts.map((f) => f[0]), forts.map((f) => f[1] / somme), capSrc[a]);
        milieux.set(k, m);
        return m;
      };
      // LE BORD DU PAN (9/12) : il reste celui de la peau, arete pour arete. Coupe en son milieu, il portait des points
      // que la peau n'a pas ; leurs poids, melanges, ne les gardaient pas sur l'arete de la peau des que les deux jambes
      // bougeaient autrement (a la charniere surtout) : des fentes de 1 a 2 mm, les « points minuscules » au bord du pan
      // de Marcus. Un triangle qui touche le bord n'est donc coupe que sur ses autres aretes (en deux ou en trois).
      tris = tris.flatMap(([a, b, c]) => {
        const V = [a, b, c], M = [milieu(a, b), milieu(b, c), milieu(c, a)], coupees = M.filter((m) => m >= 0).length;
        if (coupees === 3) return [[a, M[0], M[2]], [M[0], b, M[1]], [M[2], M[1], c], [M[0], M[1], M[2]]];
        if (coupees === 0) return [[a, b, c]];
        if (coupees === 1) {
          const i = M.findIndex((m) => m >= 0), [p, q, r] = [V[i], V[(i + 1) % 3], V[(i + 2) % 3]];
          return [[p, M[i], r], [M[i], q, r]];
        }
        const i = M.findIndex((m) => m < 0), [r, p, q] = [V[i], V[(i + 1) % 3], V[(i + 2) % 3]];   // (r-p, l'arete du bord)
        const pq = M[(i + 1) % 3], qr = M[(i + 2) % 3];
        return [[pq, q, qr], [p, pq, qr], [p, qr, r]];
      });
    }
    // le bombe : d'autant plus qu'un point est loin du bord, d'autant moins que le pan est etroit, et pas pres de la
    // couture du haut (ou le recul s'annule)
    const auBord = (x: number, y: number) => {
      let d = Infinity;
      for (let i = 0, j = contour.length - 1; i < contour.length; j = i++) {
        const a = contour[j], ex = contour[i].x - a.x, ey = contour[i].y - a.y;
        const t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1e-12)));
        d = Math.min(d, Math.hypot(x - a.x - t * ex, y - a.y - t * ey));
      }
      return d;
    };
    const dedans: [number, number][] = [];
    for (let i = base; i < capSrc.length; i++) if (!surLeBord.has(i)) dedans.push([i, auBord(capP[3 * i], capP[3 * i + 1])]);
    const dMax = Math.max(1e-6, ...dedans.map((a) => a[1]));
    for (const [i, d] of dedans) {
      const r = d / dMax, y = capP[3 * i + 1];
      capP[3 * i + 2] -= pan.c * BOMBE * Math.min(1, dMax / 0.04) * (1 - (1 - r) * (1 - r)) * Math.min(1, recul(y) / RECUL);
    }
    const p = (i: number) => new THREE.Vector3(capP[3 * i], capP[3 * i + 1], capP[3 * i + 2]);
    for (const [a, b, c] of tris) {
      // tourne vers l'autre jambe : la normale va vers -cote
      const nz = new THREE.Vector3().subVectors(p(b), p(a)).cross(new THREE.Vector3().subVectors(p(c), p(a))).z;
      if (nz * -pan.c >= 0) capT.push(total + a, total + b, total + c); else capT.push(total + a, total + c, total + b);
    }
    bilan.pans++;
  }
  // les normales des pans : celles de leur surface bombee (moyenne des faces autour de chaque sommet)
  const capN = new Float32Array(capSrc.length * 3);
  for (let t = 0; t < capT.length; t += 3) {
    const q = [0, 1, 2].map((k) => capT[t + k] - total);
    const a = new THREE.Vector3(capP[3 * q[0]], capP[3 * q[0] + 1], capP[3 * q[0] + 2]);
    const f = new THREE.Vector3(capP[3 * q[1]], capP[3 * q[1] + 1], capP[3 * q[1] + 2]).sub(a)
      .cross(new THREE.Vector3(capP[3 * q[2]], capP[3 * q[2] + 1], capP[3 * q[2] + 2]).sub(a));
    for (const i of q) { capN[3 * i] += f.x; capN[3 * i + 1] += f.y; capN[3 * i + 2] += f.z; }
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
      // (la normale de la surface bombee du pan ; a defaut, celle du bord penchee vers l'autre jambe)
      const nn = new THREE.Vector3(capN[3 * i], capN[3 * i + 1], capN[3 * i + 2]);
      if (nn.lengthSq() < 1e-14) { const o = origine(capSrc[i]); nn.set(at.getX(o), at.getY(o), at.getZ(o) - capCote[i] * 1.2); }
      nn.normalize();
      nouv.setComponent(total + i, 0, nn.x); nouv.setComponent(total + i, 1, nn.y); nouv.setComponent(total + i, 2, nn.z);
    }
    if (nom === 'position') {
      // le bord recule et lisse (les sommets de la peau, anciens et doubles), et les sommets des pans
      if (pans.length) for (let v = 0; v < total; v++) {
        const b = bordLisse.get(cleF(v));
        if (b) nouv.setXYZ(v, b[0], b[1], b[2]); else nouv.setComponent(v, 2, zRecule(v));
      }
      for (let i = 0; i < capSrc.length; i++) for (let k = 0; k < 3; k++) nouv.setComponent(total + i, k, capP[3 * i + k]);
    }
    if (nom === 'skinIndex' || nom === 'skinWeight') {
      const max = !at.normalized ? 1 : arr instanceof Uint8Array ? 255 : arr instanceof Uint16Array ? 65535 : 1;
      for (let v = 0; v < final; v++) {
        const I4 = v < total ? idx : capI, W4 = v < total ? pds : capW, o = v < total ? v : v - total;
        for (let k = 0; k < 4; k++) arr[v * 4 + k] = nom === 'skinIndex' ? I4[4 * o + k] : max === 1 ? W4[4 * o + k] : Math.round(W4[4 * o + k] * max);
      }
    }
    g.setAttribute(nom, nouv);
  }
  // LES NORMALES AUTOUR DE LA COUPE (8/12, troisieme passe). La peau au bord de la coupe garde les normales de la
  // soudure, tournees vers l'avant ou l'arriere ; le pan, lui, regarde l'autre jambe : a 90 degres, la lumiere cassait
  // net le long du bord, et ce bord en zigzag dessinait des dents de scie sur l'interieur de la cuisse, de cote en
  // foulee (Kofi, Marcus, Diego). Pres du plan median, sous l'entrejambe, la peau et le pan prennent donc les normales de
  // leur forme nouvelle : la moyenne des faces autour de chaque place (un point du bord du pan et le sommet de peau au
  // meme endroit ne font qu'une place, de leur cote seulement).
  const Pn = g.getAttribute('position'), Nn = g.getAttribute('normal');
  if (Nn && capSrc.length) {
    const place = (v: number) => (v < total ? cleF(v) : capPeau[v - total] !== undefined ? cleF(capPeau[v - total]) : -1 - v);
    const zone = (v: number) => v >= total || (coteF(v) !== 0 && Pn.getY(v) < yC + FONDU && Pn.getY(v) > 0.3 && Math.abs(Pn.getZ(v)) < ZONE_NORMALES);
    const voulues = new Set<number>();
    for (let v = 0; v < final; v++) if (zone(v)) voulues.add(place(v));
    const somme = new Map<number, THREE.Vector3>();
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const tri = (i0: number, i1: number, i2: number) => {
      const k = [place(i0), place(i1), place(i2)];
      if (!voulues.has(k[0]) && !voulues.has(k[1]) && !voulues.has(k[2])) return;
      a.fromBufferAttribute(Pn, i0); b.fromBufferAttribute(Pn, i1).sub(a); c.fromBufferAttribute(Pn, i2).sub(a);
      b.cross(c);   // (la normale de la face, ponderee par son aire)
      for (const q of k) { const s = somme.get(q); if (s) s.add(b); else somme.set(q, b.clone()); }
    };
    for (let t = 0; t < nouvIndex.length; t += 3) tri(nouvIndex[t], nouvIndex[t + 1], nouvIndex[t + 2]);
    for (let t = 0; t < capT.length; t += 3) tri(capT[t], capT[t + 1], capT[t + 2]);
    for (let v = 0; v < final; v++) {
      if (!zone(v)) continue;
      const s = somme.get(place(v));
      if (!s || s.lengthSq() < 1e-16) continue;
      a.copy(s).normalize();
      Nn.setXYZ(v, a.x, a.y, a.z);
    }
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
  bilan.triPans = capT.length / 3;   // (les triangles des pans sont en fin d'index : l'apercu peut les colorer)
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
