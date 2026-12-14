// La vue du coureur : qui pese a gauche et a droite (course-3d/pov-indices.ts, pressions).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

// (pressions ne lit que les coureurs : la scene, la piste et la lueur sont remplacees par des bouts de rien)
const src = readFileSync(new URL('../src/game/course-3d/pov-indices.ts', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '');
const decor = 'const THREE = { Matrix4: class {} }, LANE_W = 1.22, toile = null, monde = null, salleActive = false, zSol = () => 0, capIci = a => a, ici = p => p, milieu = () => 0;\n';
const { code } = await transform(decor + src, { loader: 'ts', format: 'esm' });
const { pressions } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

const look = {};
const moi = { d: 30, lane: 3, v: 10, look };
const course = (...autres) => ({ player: moi, runners: [moi, ...autres] });

// a hauteur, couloir voisin interieur : pleine pression a gauche, rien a droite
let p = pressions(course({ d: 30, lane: 2, v: 10, look }));
assert.equal(p.g, 1); assert.equal(p.d, 0);
// deja passe, 3 m devant : il se voit, il ne compte plus
p = pressions(course({ d: 33, lane: 4, v: 10, look }));
assert.equal(p.d, 0);
// 2 m derriere a droite, plus rapide : moitie de la pression
p = pressions(course({ d: 28, lane: 4, v: 11, look }));
assert.equal(p.d, 0.5);
// le meme, plus lent : il recule, il compte moins
p = pressions(course({ d: 28, lane: 4, v: 9, look }));
assert.ok(Math.abs(p.d - 0.3) < 1e-9);
// trois couloirs plus loin : attenue
p = pressions(course({ d: 30, lane: 6, v: 10, look }));
assert.equal(p.d, 0.35);
// trop loin derriere : rien ; le plus proche l'emporte de son cote
p = pressions(course({ d: 25, lane: 4, v: 12, look }, { d: 29, lane: 2, v: 10, look }, { d: 27, lane: 1, v: 12, look }));
assert.equal(p.d, 0); assert.equal(p.g, 0.75);
console.log('✓ Vue du coureur : pression a gauche et a droite, passe, recule, couloirs eloignes');
