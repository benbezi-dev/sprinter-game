// LES GENOUX DES CORPS TRIPO (4/12, l'auteur : « les genoux sont pointus, les tibias sont tordus »). Sur les huit
// corps premium ordinaires (h1v2..f4v2, rig auto de Tripo), la peau du genou suit encore la cuisse SOUS
// l'articulation : a la rotule, 22 % seulement au tibia (h2v2), 50 % a 5 cm dessous, 74 % a 10 cm (mesure le 4/12,
// scratchpad poids-genou.mjs). Le haut du tibia plie a moitie avec la cuisse : jambe pliee, la rotule fait une pointe
// et le tibia se courbe. Les corps pro (Meshy) passent de 43 % a la rotule a 95 % a 8 cm : c'est leur courbe qu'on
// reprend ici, au chargement, sans toucher aux fichiers. La part du tibia (mollet, cheville, pied) devient
// lisse(-7 cm, +9 cm) le long de la jambe ; chaque os garde sa part dans son camp (cuisse / tibia).
import * as THREE from 'three';

const lisse = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const HAUT = -0.07, BAS = 0.09, RAYON = 0.13, ZONE = 0.2;

export function recentrerGenoux(scene: THREE.Object3D): number {
  let touches = 0;
  scene.updateMatrixWorld(true);
  scene.traverse((o: any) => {
    if (!o.isSkinnedMesh || !o.skeleton) return;
    const os: THREE.Bone[] = o.skeleton.bones, noms = os.map((b) => b.name);
    const posBind = (i: number) => new THREE.Vector3().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert());
    const g = o.geometry as THREE.BufferGeometry;
    const P = g.getAttribute('position'), J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight');
    if (!P || !J || !W) return;
    for (const c of ['_l', '_r']) {
      const iK = noms.indexOf('calf' + c), iA = noms.indexOf('foot' + c), iT = noms.indexOf('thigh' + c);
      if (iK < 0 || iA < 0 || iT < 0) continue;
      const K = posBind(iK), d = posBind(iA).sub(K).normalize();
      const dessous = new Set<number>(), dessus = new Set<number>();
      noms.forEach((n, i) => { if (n.endsWith(c) && /^(calf|foot|ball)/.test(n)) dessous.add(i); if (n.endsWith(c) && /^thigh/.test(n)) dessus.add(i); });
      const v = new THREE.Vector3(), r = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        let s = 0, h = 0;
        for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), w = W.getComponent(i, k); if (dessous.has(j)) s += w; else if (dessus.has(j)) h += w; }
        const jambe = s + h;
        if (jambe < 0.9) continue;                         // (la hanche, la fesse : d'autres os s'en melent)
        v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).sub(K);
        const t = v.dot(d);
        if (Math.abs(t) > ZONE || r.copy(v).addScaledVector(d, -t).length() > RAYON) continue;
        const s2 = jambe * lisse(HAUT, BAS, t), h2 = jambe - s2;
        // chaque camp repartit sa nouvelle part entre ses os comme avant (vide : tout au mollet, ou a la cuisse)
        const poids = [0, 0, 0, 0], idx = [0, 1, 2, 3].map((k) => J.getComponent(i, k));
        let libre = -1;
        for (let k = 0; k < 4; k++) {
          const j = idx[k], w = W.getComponent(i, k);
          if (dessous.has(j)) poids[k] = s > 0 ? w * s2 / s : 0;
          else if (dessus.has(j)) poids[k] = h > 0 ? w * h2 / h : 0;
          else poids[k] = w;
          if (!(w > 0) && libre < 0) libre = k;
        }
        const manque = (camp: Set<number>, os1: number, part: number, aucun: boolean) => {
          if (!aucun || part < 1e-4) return;
          const k = idx.findIndex((j, q) => camp.has(j) && W.getComponent(i, q) > 0);
          if (k >= 0) { poids[k] += part; return; }
          const kk = libre >= 0 ? libre : poids.indexOf(Math.min(...poids));
          J.setComponent(i, kk, os1); poids[kk] = part; libre = -1;
        };
        manque(dessous, iK, s2, s === 0);
        manque(dessus, iT, h2, h === 0);
        const somme = poids.reduce((a, b) => a + b, 0);
        for (let k = 0; k < 4; k++) W.setComponent(i, k, poids[k] / somme);
        touches++;
      }
    }
    J.needsUpdate = true; W.needsUpdate = true;
  });
  return touches;
}

// LES FESSES DES CORPS TRIPO (4/12, l'auteur : « les fesses sont mal faites et disproportionnees », image d'un coureur
// ordinaire, cuisse levee). Meme famille : derriere la hanche, la peau de la fesse suit la cuisse a 47-69 % a la
// hauteur de l'articulation et encore 34-37 % 6 cm plus haut (h2v2, h3v2), contre 26-30 % et 10-19 % sur les corps pro.
// Cuisse levee, le haut de la fesse descend avec elle et gonfle en lobe sous le cuissard. On plafonne la part de la
// cuisse derriere la hanche : 0,15 a +6 cm et au-dessus, montant en douceur jusqu'au pli fessier (-18 cm, plus de
// plafond) ; ce qu'on retire revient au bassin (aux autres os du sommet, a parts egales a leurs poids). Devant (l'aine)
// on ne touche a rien. L'avant du corps : du pied vers l'orteil ; le cote : de la hanche droite a la gauche.
const FESSE_HAUT = 0.06, FESSE_PLI = -0.18, FESSE_MIN = 0.15, FESSE_COTE = 0.15;

export function recentrerFesses(scene: THREE.Object3D): number {
  let touches = 0;
  scene.updateMatrixWorld(true);
  scene.traverse((o: any) => {
    if (!o.isSkinnedMesh || !o.skeleton) return;
    const os: THREE.Bone[] = o.skeleton.bones, noms = os.map((b) => b.name);
    const posBind = (i: number) => new THREE.Vector3().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert());
    const g = o.geometry as THREE.BufferGeometry;
    const P = g.getAttribute('position'), J = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight');
    const iBassin = noms.indexOf('pelvis');
    if (!P || !J || !W || iBassin < 0) return;
    const iL = noms.indexOf('thigh_l'), iR = noms.indexOf('thigh_r'), iF = noms.indexOf('foot_l'), iB = noms.indexOf('ball_l');
    if (iL < 0 || iR < 0 || iF < 0 || iB < 0) return;
    const cote = posBind(iL).sub(posBind(iR)).normalize();
    const avant = posBind(iB).sub(posBind(iF)); avant.addScaledVector(cote, -avant.dot(cote)).normalize();
    const haut = new THREE.Vector3().crossVectors(cote, avant).normalize();
    // (le haut doit monter vers la tete : du bassin vers la hanche... on le verifie par le genou, qui est plus bas)
    if (posBind(noms.indexOf('calf_l')).sub(posBind(iL)).dot(haut) > 0) haut.negate();
    for (const c of ['_l', '_r']) {
      const iT = noms.indexOf('thigh' + c); const H = posBind(iT);
      const cuisse = new Set<number>(); noms.forEach((n, i) => { if (n.endsWith(c) && /^thigh/.test(n)) cuisse.add(i); });
      const v = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.bindMatrix).sub(H);
        const h = v.dot(haut), av = v.dot(avant), lat = v.dot(cote);
        if (av > -0.02 || h > 0.2 || h < FESSE_PLI || Math.abs(lat) > FESSE_COTE) continue;
        let t = 0; const idx = [0, 1, 2, 3].map((k) => J.getComponent(i, k)), w = [0, 1, 2, 3].map((k) => W.getComponent(i, k));
        for (let k = 0; k < 4; k++) if (cuisse.has(idx[k])) t += w[k];
        // plafond : FESSE_MIN en haut, 1 au pli ; juste derriere l'axe (av -2 a -6 cm), on y passe en douceur
        const plafond = FESSE_MIN + (1 - FESSE_MIN) * lisse(FESSE_HAUT, FESSE_PLI, h);
        const cible = t + (Math.min(t, plafond) - t) * lisse(-0.02, -0.06, av);
        if (t <= 0 || cible >= t - 1e-4) continue;
        const rendu = t - cible, autres = w.reduce((s, x, k) => s + (cuisse.has(idx[k]) ? 0 : x), 0);
        const neuf = w.map((x, k) => cuisse.has(idx[k]) ? x * cible / t : autres > 0 ? x + rendu * x / autres : x);
        if (!(autres > 0)) {   // aucun autre os : le bassin prend la place la plus faible
          const k = neuf.indexOf(Math.min(...neuf)); J.setComponent(i, k, iBassin); neuf[k] += rendu;
        }
        const s = neuf.reduce((a, b) => a + b, 0);
        for (let k = 0; k < 4; k++) W.setComponent(i, k, neuf[k] / s);
        touches++;
      }
    }
    J.needsUpdate = true; W.needsUpdate = true;
  });
  return touches;
}
