import assert from 'node:assert/strict';
import { build } from 'esbuild';
const {outputFiles} = await build({
  entryPoints: ['src/game/athlete/graphismes.ts'],
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const moduleUrl = 'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64');
const { MODES, PROFILS, choisirGraphismes, lireGraphismes, profilGraphique, recommander, ratioRendu } = await import(moduleUrl);
for (const [ram, cpu, profil] of [
  [2,8,'fluide'], [4,8,'fluide'], [8,4,'fluide'], [6,8,'equilibre'],
  [8,6,'equilibre'], [8,8,'detaille'], [undefined,8,'equilibre'], [undefined,undefined,'equilibre'],
]) assert.equal(recommander(ram, cpu), profil);

const valeurs = new Map();
globalThis.localStorage = { getItem: k=>valeurs.get(k), setItem: (k,v)=>valeurs.set(k,v) };
assert.equal(lireGraphismes(),'auto');
for (const m of MODES) {
  choisirGraphismes(m);
  assert.equal(lireGraphismes(),m);
  if (m!=='auto') assert.equal(profilGraphique().niveau,m);
}
assert.equal(valeurs.size,1);
valeurs.set([...valeurs.keys()][0],'inconnu');
assert.equal(lireGraphismes(),'auto');
globalThis.localStorage = { getItem(){throw Error()}, setItem(){throw Error()} };
assert.equal(lireGraphismes(),'auto');
choisirGraphismes('fluide');
assert.equal(lireGraphismes(),'fluide');
for (const p of Object.values(PROFILS)) {
  for (const [l,h,d] of [[390,844,3],[844,390,2],[1600,1200,2],[1920,1080,1],[360,740,1]]) {
    const ratio = ratioRendu(p,l,h,d);
    assert.ok(ratio>0 && ratio<=d && ratio<=p.ratio);
    assert.ok(ratio*ratio*l*h <= p.pixels+1);
  }
}
assert.deepEqual(Object.values(PROFILS).map(p=>ratioRendu(p,390,844,3)),[1,1.5,2]);
console.log('Profils graphiques, stockage indisponible, plafonds de résolution et détection OK');
