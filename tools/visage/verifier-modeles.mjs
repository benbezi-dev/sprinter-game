// MON VISAGE : le petit moteur du jeu contre MediaPipe (Python), sur les memes images. Rend l'ecart des 468 reperes.
//   node tools/visage/verifier-modeles.mjs <dossier>   (des <nom>.rgba.json/.rgba.bin ecrits par reference.py)
import fs from 'node:fs'; import path from 'node:path';
import { lireReseau } from '../../src/game/visage/reseau.ts'; import { trouverVisage } from '../../src/game/visage/reperes.ts';
const A = new URL('../../src/assets/visage/', import.meta.url), ab = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const det = lireReseau(ab(new URL('detecteur.bin', A))), rep = lireReseau(ab(new URL('reperes.bin', A)));
const D = process.argv[2]; let pire = 0, rates = 0;
for (const f of fs.readdirSync(D).filter((x) => x.endsWith('.rgba.json')).sort()) {
  const j = JSON.parse(fs.readFileSync(path.join(D, f))), im = { width: j.l, height: j.h, data: new Uint8Array(ab(path.join(D, f.replace('.json', '.bin')))) };
  const t0 = performance.now(), v = await trouverVisage(det, rep, im), ms = Math.round(performance.now() - t0);
  if (!v || !j.pts) { console.log(j.nom, 'jeu:', !!v, 'mediapipe:', !!j.pts, ms + ' ms'); if (!!v !== !!j.pts) rates++; continue; }
  let s = 0, m = 0; for (let i = 0; i < 468; i++) { const e = Math.hypot(v.pts[i * 3] - j.pts[i][0], v.pts[i * 3 + 1] - j.pts[i][1]) / v.taille; s += e; m = Math.max(m, e); }
  pire = Math.max(pire, s / 468);
  console.log(j.nom.padEnd(14), `ecart moyen ${(s / 468 * 100).toFixed(2)} % de la hauteur du visage, max ${(m * 100).toFixed(2)} %, tourne ${v.tourne.toFixed(2)}, note ${v.note.toFixed(3)}, ${ms} ms`);
}
console.log(rates || pire > 0.02 ? 'ECHEC' : 'ok', 'pire moyenne', (pire * 100).toFixed(2) + ' %'); process.exit(rates || pire > 0.02 ? 1 : 0);
