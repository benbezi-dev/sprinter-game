#!/usr/bin/env node
// Lisse les animations d'un GLB (clips tirés d'une vidéo : Meshy « Vidéo vers motion »…).
// La capture vidéo laisse des tremblements image par image : on passe un filtre gaussien
// à phase nulle sur chaque courbe (rotations en quaternions, translations, échelles).
//
//   node tools/assets/lisser-animation.mjs <entree.glb> <sortie.glb> [--sigma 0.06] [--clips Toumouler,Aie]
//
// --sigma : largeur du filtre en secondes (0,04 léger · 0,06 par défaut · 0,10 très doux).
// --clips : ne lisser que ces animations (par défaut : toutes).
// --racine-sigma : largeur pour la translation du bassin (défaut = sigma ; plus haut = moins de sautillement).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const args = process.argv.slice(2);
const opt = (nom, def) => {
  const i = args.indexOf(nom);
  return i >= 0 ? args[i + 1] : def;
};
const [entree, sortie] = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!entree || !sortie) {
  console.error('usage : lisser-animation.mjs <entree.glb> <sortie.glb> [--sigma 0.06] [--clips A,B]');
  process.exit(1);
}
const sigma = Number(opt('--sigma', '0.06'));
const sigmaRacine = Number(opt('--racine-sigma', String(sigma)));
const filtreClips = opt('--clips', '')?.split(',').filter(Boolean);

await MeshoptDecoder.ready;
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entree);

/** Filtre gaussien à phase nulle sur des échantillons non uniformes (poids selon le temps). */
function lisser(temps, valeurs, n, s, quaternion) {
  const k = temps.length;
  const out = new Float32Array(valeurs.length);
  if (s <= 0 || k < 3) return Float32Array.from(valeurs);
  // Quaternions : même hémisphère que la clé précédente, sinon la moyenne s'effondre.
  const v = Float32Array.from(valeurs);
  if (quaternion) {
    for (let i = 1; i < k; i++) {
      let d = 0;
      for (let c = 0; c < 4; c++) d += v[i * 4 + c] * v[(i - 1) * 4 + c];
      if (d < 0) for (let c = 0; c < 4; c++) v[i * 4 + c] = -v[i * 4 + c];
    }
  }
  const r = 3 * s;
  for (let i = 0; i < k; i++) {
    const acc = new Float64Array(n);
    let w = 0;
    for (let j = i; j >= 0 && temps[i] - temps[j] <= r; j--) {
      const p = Math.exp(-((temps[i] - temps[j]) ** 2) / (2 * s * s));
      for (let c = 0; c < n; c++) acc[c] += p * v[j * n + c];
      w += p;
    }
    for (let j = i + 1; j < k && temps[j] - temps[i] <= r; j++) {
      const p = Math.exp(-((temps[j] - temps[i]) ** 2) / (2 * s * s));
      for (let c = 0; c < n; c++) acc[c] += p * v[j * n + c];
      w += p;
    }
    for (let c = 0; c < n; c++) out[i * n + c] = acc[c] / w;
    if (quaternion) {
      const l = Math.hypot(out[i * 4], out[i * 4 + 1], out[i * 4 + 2], out[i * 4 + 3]) || 1;
      for (let c = 0; c < 4; c++) out[i * 4 + c] /= l;
    }
  }
  return out;
}

/** Os racine du squelette (le bassin) : celui dont la translation porte le déplacement. */
const estRacine = (nom) => /^(pelvis|hips|root|mixamorig:hips)$/i.test(nom || '');

const deja = new Set();
let total = 0;
for (const anim of doc.getRoot().listAnimations()) {
  if (filtreClips?.length && !filtreClips.includes(anim.getName())) continue;
  let n = 0;
  for (const ch of anim.listChannels()) {
    const sampler = ch.getSampler();
    const chemin = ch.getTargetPath();
    if (!sampler || sampler.getInterpolation() === 'STEP' || chemin === 'weights') continue;
    let sortieAcc = sampler.getOutput();
    // Une sortie partagée entre canaux serait lissée deux fois : on la duplique.
    if (deja.has(sortieAcc)) {
      sortieAcc = sortieAcc.clone();
      sampler.setOutput(sortieAcc);
    }
    deja.add(sortieAcc);
    const temps = sampler.getInput().getArray();
    const vals = sortieAcc.getArray();
    const dim = sortieAcc.getElementSize();
    const s = chemin === 'translation' && estRacine(ch.getTargetNode()?.getName()) ? sigmaRacine : sigma;
    sortieAcc.setArray(lisser(temps, vals, dim, s, chemin === 'rotation'));
    n++;
  }
  console.log(`${anim.getName()} : ${n} courbes lissées (sigma ${sigma} s)`);
  total += n;
}
if (!total) console.warn('aucune courbe lissée (noms de clips ?)');
await io.write(sortie, doc);
console.log('écrit :', sortie);
