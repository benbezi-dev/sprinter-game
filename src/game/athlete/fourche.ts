// LES JAMBES NE SONT PLUS COLLEES PAR LE SHORT (« son short est colle », « je veux que les jambes ne soient pas collees
// par le short », l'auteur, 08/12/2026, capture d'un coureur vu de dos, jambes ecartees : une toile jaune tendue entre
// les cuisses, sous l'entrejambe).
//
// Ce n'est pas la forme du corps : au repos, les deux cuisses des corps premium (Tripo) sont deux surfaces separees.
// C'est le RIG AUTOMATIQUE de Tripo : entre 0,62 et 0,80 m, des sommets d'une cuisse suivent l'os de L'AUTRE cuisse,
// jusqu'a 90-100 % (mesure sur les huit corps h1-h4, f1-f4 : en moyenne 6 a 25 % du poids, selon la tranche). Debout
// jambes jointes, rien ne se voit ; des que les cuisses s'ecartent, ces sommets partent avec la jambe d'en face et
// tendent le tissu entre les deux — la membrane.
//
// Au chargement, chaque sommet de cuisse rend a sa propre jambe le poids qu'il donnait a l'autre (cuisse, mollet,
// pied, pan de short : le meme os du bon cote). Sous FRANC le transfert est entier ; de FRANC a HAUT il s'efface, pour
// que l'entrejambe, que les deux jambes tirent vraiment, garde sa souplesse.
//
// LE COTE D'UN SOMMET EST CELUI DE SA CUISSE, pas de son z : la face interieure d'une cuisse deborde de quelques
// millimetres sur l'autre moitie (mesure : la cuisse gauche de h2 passe en z positif). Sous FRANC, le maillage soude
// (les sommets doubles des coutures d'UV reunis) se coupe en morceaux : chaque cuisse en est un, de part et d'autre du
// plan median, et tous ses sommets prennent son cote. Un morceau qui chevauche le plan (deux cuisses soudees) retombe
// sur le z de chaque sommet ; a moins de MEDIAN du plan, sur la jambe qu'il suit deja le plus. Une seule fois par geometrie : les
// copies d'un meme corps la partagent.
import * as THREE from 'three';

const FRANC = 0.74, HAUT = 0.82, MEDIAN = 0.004;
const JAMBE = ['thigh', 'calf', 'foot', 'tissu_short'];

/** Rend chaque cuisse a sa jambe, sur tous les corps a squelette Tripo de `racine`. */
export function delierLesJambes(racine: THREE.Object3D) {
  racine.traverse((o: any) => {
    if (!o.isSkinnedMesh || !o.skeleton) return;
    const g: THREE.BufferGeometry = o.geometry;
    if (g.userData.jambesDeliees) return;
    const noms: string[] = o.skeleton.bones.map((b: THREE.Bone) => b.name);
    // (seulement le squelette des corps premium : ses pans de short le signent)
    if (!noms.includes('tissu_short_l') || !noms.includes('thigh_l') || !noms.includes('thigh_r')) return;
    // l'os du meme nom, de l'autre cote : gauche -> droite et droite -> gauche
    const miroir = new Map<number, number>();
    for (const j of JAMBE) {
      const l = noms.indexOf(j + '_l'), r = noms.indexOf(j + '_r');
      if (l >= 0 && r >= 0) { miroir.set(l, r); miroir.set(r, l); }
    }
    const gauche = new Set(JAMBE.map((j) => noms.indexOf(j + '_l')).filter((i) => i >= 0));
    const pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    if (!pos || !si || !sw) return;
    const cote = cotes(g, pos);
    let touches = 0;
    for (let v = 0; v < pos.count; v++) {
      const y = pos.getY(v);
      if (y >= HAUT) continue;
      const part = y <= FRANC ? 1 : (HAUT - y) / (HAUT - FRANC);
      const idx = [0, 1, 2, 3].map((k) => si.getComponent(v, k));
      const w = [0, 1, 2, 3].map((k) => sw.getComponent(v, k));
      // (sur le plan median, le sommet va a la jambe qu'il suit deja le plus : il ne reste a cheval sur rien)
      let aGauche = cote[v] < 0;
      if (cote[v] === 0) {
        let wg = 0, wd = 0;
        for (let k = 0; k < 4; k++) if (miroir.has(idx[k])) (gauche.has(idx[k]) ? (wg += w[k]) : (wd += w[k]));
        if (wg === 0 && wd === 0) continue;
        aGauche = wg >= wd;
      }
      let change = false;
      for (let k = 0; k < 4; k++) {
        const j = idx[k];
        if (w[k] <= 0 || !miroir.has(j) || gauche.has(j) === aGauche) continue;
        // le poids donne a la jambe d'en face part vers le meme os de ce cote-ci
        const bon = miroir.get(j)!, rendu = w[k] * part;
        w[k] -= rendu;
        const deja = idx.indexOf(bon);
        if (deja >= 0) w[deja] += rendu;
        else if (w[k] === 0) idx[k] = bon, w[k] = rendu;
        else {
          // pas de case libre pour l'os du bon cote : il prend la plus legere des autres, dont le poids (le plus
          // faible des quatre) se perd et revient aux autres a la normalisation
          let m = -1;
          for (let q = 0; q < 4; q++) if (q !== k && (m < 0 || w[q] < w[m])) m = q;
          idx[m] = bon; w[m] = rendu;
        }
        change = true;
      }
      if (!change) continue;
      const somme = w.reduce((a, b) => a + b, 0) || 1;
      for (let k = 0; k < 4; k++) { si.setComponent(v, k, idx[k]); sw.setComponent(v, k, w[k] / somme); }
      touches++;
    }
    si.needsUpdate = true; sw.needsUpdate = true;
    g.userData.jambesDeliees = touches;
  });
}

/** Le cote de chaque sommet : -1 gauche, +1 droite, 0 indecis (sur le plan median). */
function cotes(g: THREE.BufferGeometry, pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Int8Array {
  const n = pos.count, cote = new Int8Array(n);
  const parZ = (v: number) => { const z = pos.getZ(v); return Math.abs(z) < MEDIAN ? 0 : z < 0 ? -1 : 1; };
  for (let v = 0; v < n; v++) cote[v] = parZ(v);
  const index = g.getIndex();
  if (!index) return cote;
  // les sommets soudes par position (au dixieme de millimetre), puis les morceaux sous FRANC
  const soude = new Int32Array(n), vu = new Map<string, number>();
  for (let v = 0; v < n; v++) {
    const k = Math.round(pos.getX(v) * 1e4) + ',' + Math.round(pos.getY(v) * 1e4) + ',' + Math.round(pos.getZ(v) * 1e4);
    const d = vu.get(k); if (d === undefined) vu.set(k, v); soude[v] = d ?? v;
  }
  const pere = Int32Array.from({ length: n }, (_, i) => i);
  const racine = (a: number): number => { while (pere[a] !== a) a = pere[a] = pere[pere[a]]; return a; };
  for (let t = 0; t < index.count; t += 3) {
    const a = soude[index.getX(t)], b = soude[index.getX(t + 1)], c = soude[index.getX(t + 2)];
    if (pos.getY(a) >= FRANC || pos.getY(b) >= FRANC || pos.getY(c) >= FRANC) continue;
    pere[racine(a)] = racine(b); pere[racine(b)] = racine(c);
  }
  // un morceau est d'un cote si (presque) tous ses sommets y sont
  const bilan = new Map<number, { g: number; d: number }>();
  for (let v = 0; v < n; v++) {
    if (pos.getY(v) >= FRANC) continue;
    const r = racine(soude[v]), b = bilan.get(r) || { g: 0, d: 0 };
    if (pos.getZ(v) < 0) b.g++; else b.d++;
    bilan.set(r, b);
  }
  for (let v = 0; v < n; v++) {
    if (pos.getY(v) >= FRANC) continue;
    const b = bilan.get(racine(soude[v]))!, total = b.g + b.d;
    if (b.g >= total * 0.95) cote[v] = -1;
    else if (b.d >= total * 0.95) cote[v] = 1;
  }
  return cote;
}
