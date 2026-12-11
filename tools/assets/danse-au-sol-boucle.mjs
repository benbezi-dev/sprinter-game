#!/usr/bin/env node
// UNE DANSE TIREE D'UNE VIDEO, POSEE AU SOL ET QUI BOUCLE SANS COUPURE (l'auteur, 11/12/2026 : sur Barbie « l'asset a
// tendance a monter dans les airs lorsqu'il danse. Il faut qu'il reste au sol. Et il faut que la boucle soit fluide »).
//
// Meshy « Video vers motion » confond la profondeur et la hauteur : un danseur qui avance vers la camera « monte »
// (Barbie : bassin de 0,84 a 1,23 m en 2,1 s). Et le clip finit loin de sa premiere pose : danse-victoire.ts le rejoue
// en boucle (`danseT % duree`), d'ou un saut a chaque tour.
//
//   node tools/assets/danse-au-sol-boucle.mjs <entree.glb> <sortie.glb> --clip Barbie [--min 1.2] [--fondu 0.35]
//        [--fenetre 2.6,4.4] [--garder-debut] [--sans-boucle]
//
// --fenetre a,b : la boucle n'est cherchee qu'entre ces deux instants (s).
// --garder-debut : le clip n'est pas coupe avant la boucle — il va de 0 a sa fin, et son dernier morceau boucle sans
//   raccord sur lui-meme ; les phases de danse-victoire.ts (intro puis boucle repetee) le jouent ainsi (l'auteur, 11/12 :
//   Cant sleep « doit repeter les derniers mouvements en boucle un peu plus longtemps »).
// --sans-boucle : seulement au sol et sans derive (une danse jouee une fois, en entier).
//
// 1. AU SOL : a chaque image, le point le plus bas des pieds (cheville, plante, pointe) est ramene a la hauteur qu'il a
//    au repos, en deplacant le bassin. Le danseur ne quitte plus le sol (un saut serait aplati : ces danses n'en ont pas).
// 2. LA BOUCLE : on cherche dans le clip deux instants a < b, distants d'au moins --min s, dont les poses (rotations du
//    corps, hors doigts, et hauteur du bassin) sont les plus proches ; le clip est coupe a [a, b]. Les --fondu dernieres
//    secondes glissent vers les images qui precedent a, si bien que la derniere image EST la premiere : la boucle n'a
//    plus de raccord visible.
// 3. Le deplacement horizontal du bassin (le danseur qui avance) est retire aussi : le jeu ne le lit pas, mais l'apercu
//    et les outils le montrent.
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { prune } from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import * as THREE from 'three';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const [entree, sortie] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const NOM = opt('--clip', '');
const MIN = Number(opt('--min', '1.2'));
const FONDU = Number(opt('--fondu', '0.35'));
const FENETRE = opt('--fenetre', '') ? opt('--fenetre', '').split(',').map(Number) : null;
const GARDER_DEBUT = args.includes('--garder-debut'), SANS_BOUCLE = args.includes('--sans-boucle');
if (!entree || !sortie || !NOM) { console.error('usage : danse-au-sol-boucle.mjs <entree.glb> <sortie.glb> --clip Nom [--min 1.2] [--fondu 0.35]'); process.exit(1); }

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);
const R = doc.getRoot();
const anim = R.listAnimations().find((a) => a.getName() === NOM);
if (!anim) { console.error('clip introuvable : ' + NOM); process.exit(1); }

// ---- les courbes, echantillonnees sur la grille des cles (Meshy : une entree commune, 30 i/s) ----
const canaux = anim.listChannels().filter((c) => c.getTargetPath() !== 'weights');
const T0 = canaux[0].getSampler().getInput().getArray();
for (const c of canaux) if (c.getSampler().getInput().getArray().length !== T0.length) throw new Error('grilles de cles differentes : non prevu');
const K = T0.length, dt = (T0[K - 1] - T0[0]) / (K - 1);
const courbes = canaux.map((c) => ({
  noeud: c.getTargetNode(), chemin: c.getTargetPath(), n: c.getSampler().getOutput().getElementSize(),
  v: Float64Array.from(c.getSampler().getOutput().getArray()),
}));
const cle = (cv, i) => Array.from(cv.v.subarray(i * cv.n, i * cv.n + cv.n));
// quaternions dans le meme hemisphere d'une cle a l'autre (pour les comparer et les melanger)
for (const cv of courbes) if (cv.chemin === 'rotation') for (let i = 1; i < K; i++) {
  let d = 0; for (let c = 0; c < 4; c++) d += cv.v[i * 4 + c] * cv.v[(i - 1) * 4 + c];
  if (d < 0) for (let c = 0; c < 4; c++) cv.v[i * 4 + c] *= -1;
}

// ---- cinematique directe : la hauteur des pieds a chaque image ----
const noeuds = R.listNodes();
const parent = new Map();
for (const n of noeuds) for (const e of n.listChildren()) parent.set(e, n);
const anime = new Map();                                  // noeud -> { translation, rotation, scale }
for (const cv of courbes) { if (!anime.has(cv.noeud)) anime.set(cv.noeud, {}); anime.get(cv.noeud)[cv.chemin] = cv; }
const local = (n, i) => {
  const a = anime.get(n) || {};
  const t = a.translation && i != null ? cle(a.translation, i) : n.getTranslation();
  const r = a.rotation && i != null ? cle(a.rotation, i) : n.getRotation();
  const s = a.scale && i != null ? cle(a.scale, i) : n.getScale();
  return new THREE.Matrix4().compose(new THREE.Vector3(...t), new THREE.Quaternion(...r).normalize(), new THREE.Vector3(...s));
};
const monde = (n, i, cache) => {
  if (cache.has(n)) return cache.get(n);
  const p = parent.get(n);
  const m = p ? monde(p, i, cache).clone().multiply(local(n, i)) : local(n, i);
  cache.set(n, m); return m;
};
const PIEDS = ['foot_l', 'foot_r', 'ball_l', 'ball_r', 'ball_l_end', 'ball_r_end'].map((x) => noeuds.find((n) => n.getName() === x));
if (PIEDS.some((p) => !p)) throw new Error('os des pieds introuvables (squelette UE5 attendu)');
const bas = (i) => { const c = new Map(); return Math.min(...PIEDS.map((p) => new THREE.Vector3().setFromMatrixPosition(monde(p, i, c)).y)); };
const SOL = bas(null);                                    // le point le plus bas des pieds, au repos (pieds a plat)
const pelvis = noeuds.find((n) => n.getName() === 'pelvis');
const tb = anime.get(pelvis)?.translation;
if (!tb) throw new Error('le clip ne deplace pas le bassin');
// (le parent du bassin est l'armature, sans rotation ni echelle : un ecart vertical du monde est un ecart de sa translation y)
const avant = Array.from({ length: K }, (_, i) => bas(i) - SOL);

// 1. au sol
for (let i = 0; i < K; i++) tb.v[i * 3 + 1] -= avant[i];
// 3. sans deplacement horizontal : le bassin garde, en x et z, sa position moyenne autour d'une valeur fixe
//    (on retire la derive lente, on garde le balancement de la danse)
const lent = (c) => {  // moyenne glissante sur 0,8 s
  const w = Math.max(1, Math.round(0.4 / dt)), out = new Float64Array(K);
  for (let i = 0; i < K; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - w); j <= Math.min(K - 1, i + w); j++) { s += tb.v[j * 3 + c]; n++; } out[i] = s / n; }
  return out;
};
for (const c of [0, 2]) { const l = lent(c), fixe = pelvis.getTranslation()[c]; for (let i = 0; i < K; i++) tb.v[i * 3 + c] += fixe - l[i]; }

// 2. la boucle : les deux poses les plus proches
const DOIGT = /thumb|index|middle|ring|pinky/i;
const rot = courbes.filter((cv) => cv.chemin === 'rotation' && !DOIGT.test(cv.noeud.getName()));
const ecart = (i, j) => {
  let s = 0;
  for (const cv of rot) { let d = 0; for (let c = 0; c < 4; c++) d += cv.v[i * 4 + c] * cv.v[j * 4 + c]; s += 2 * Math.acos(Math.min(1, Math.abs(d))); }
  return s / rot.length + 2 * Math.abs(tb.v[i * 3 + 1] - tb.v[j * 3 + 1]);
};
const nf = Math.max(1, Math.round(FONDU / dt)), nmin = Math.round(MIN / dt);
const iA = FENETRE ? Math.max(nf, Math.round(FENETRE[0] / dt)) : nf, iB = FENETRE ? Math.min(K - 1, Math.round(FENETRE[1] / dt)) : K - 1;
let best = null;
if (SANS_BOUCLE) best = { a: 0, b: K - 1, e: 0 };
else for (let a = iA; a <= iB; a++) for (let b = a + nmin; b <= iB; b++) {
  // (la vitesse compte aussi : deux poses proches qui vont en sens contraire feraient un rebond)
  const e = ecart(a, b) + 0.5 * ecart(Math.min(K - 1, a + 2), Math.min(K - 1, b + 2) === b ? b : Math.min(K - 1, b + 2));
  if (!best || e < best.e) best = { a, b, e };
}
if (!best) throw new Error(`clip trop court pour une boucle de ${MIN} s avec ${FONDU} s de fondu`);
const { a: aBoucle, b } = best;
const brut = ecart(aBoucle, b);
const a = GARDER_DEBUT || SANS_BOUCLE ? 0 : aBoucle;    // le debut du clip garde

// fondu : les nf dernieres images (b-nf+1 .. b) glissent vers les images (a-nf+1 .. a) ; l'image b devient l'image a
const melange = (cv, i, j, u) => {
  if (cv.chemin === 'rotation') {
    const q = new THREE.Quaternion(...cle(cv, i)), q2 = new THREE.Quaternion(...cle(cv, j));
    q.slerp(q2, u); return [q.x, q.y, q.z, q.w];
  }
  return cle(cv, i).map((x, c) => x + (cv.v[j * cv.n + c] - x) * u);
};
const doux = (x) => x * x * (3 - 2 * x);
if (!SANS_BOUCLE) for (let k = 1; k <= nf; k++) {
  const i = b - nf + k, j = aBoucle - nf + k, u = doux(k / nf);
  for (const cv of courbes) { const r = melange(cv, i, j, u); for (let c = 0; c < cv.n; c++) cv.v[i * cv.n + c] = r[c]; }
}

// le clip coupe a [a, b], qui commence a 0
const n = b - a + 1;
const temps = Float32Array.from({ length: n }, (_, i) => i * dt);
const entreeAcc = doc.createAccessor(NOM + '_t').setType('SCALAR').setArray(temps).setBuffer(R.listBuffers()[0]);
for (let ci = 0; ci < canaux.length; ci++) {
  const cv = courbes[ci], s = canaux[ci].getSampler();
  const out = doc.createAccessor().setType(s.getOutput().getType()).setBuffer(R.listBuffers()[0])
    .setArray(Float32Array.from(cv.v.subarray(a * cv.n, (b + 1) * cv.n)));
  s.setInput(entreeAcc).setOutput(out);
}

const apres = [];
for (let i = a; i <= b; i++) apres.push(bas(i) - SOL);
const hb = (i) => tb.v[i * 3 + 1];
console.log(JSON.stringify({
  clip: NOM, duree_avant: +(T0[K - 1] - T0[0]).toFixed(3), boucle_s: SANS_BOUCLE ? null : [+(aBoucle * dt).toFixed(3), +(b * dt).toFixed(3)], debut_garde: GARDER_DEBUT, duree_apres: +((n - 1) * dt).toFixed(3),
  ecart_raccord_brut: +brut.toFixed(3), ecart_raccord_apres: +ecart(aBoucle, b).toFixed(4),
  pieds_au_dessus_du_sol_avant: { min: +Math.min(...avant).toFixed(3), max: +Math.max(...avant).toFixed(3) },
  pieds_au_dessus_du_sol_apres: { min: +Math.min(...apres).toFixed(3), max: +Math.max(...apres).toFixed(3) },
  bassin_y_apres: { min: +Math.min(...Array.from({ length: n }, (_, k) => hb(a + k))).toFixed(3), max: +Math.max(...Array.from({ length: n }, (_, k) => hb(a + k))).toFixed(3) },
}, null, 1));
// (les anciennes courbes du clip ne servent plus : seules elles partent)
await doc.transform(prune({ propertyTypes: [PropertyType.ACCESSOR], keepLeaves: true }));
await io.write(sortie, doc);
console.log('ecrit :', sortie);
