import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  entryPoints: ['src/game/athlete/postures.ts'],
  bundle: true,
  write: false,
  format: 'esm',
});
const { POSTURES, appuiCote, educatif } = await import(
  'data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64')
);

let d = 0;
for (let i = 1; i <= 59; i++) {
  const apres = appuiCote(d);
  assert.ok(apres > d && apres <= 60);
  if (i < 59) assert.ok(apres < 60);
  d = apres;
}
assert.equal(d, 60);
assert.equal(appuiCote(d), 60);
for (const cote of [-1, 1]) {
  const fin = POSTURES.bond(1, cote),
    debut = POSTURES.bond(0, -cote);
  for (const groupe of ['bras', 'jambes']) {
    const attendus = debut[groupe].flat();
    fin[groupe].flat().forEach((a, i) => assert.ok(Math.abs(a - attendus[i]) < 1e-8));
  }
  const gestes = new Set();
  for (const type of ['genoux', 'talons', 'griffes', 'chasses']) {
    assert.equal(educatif(type, cote, 0).w, 0);
    assert.ok(educatif(type, cote, 1).w < 1e-9);
    const fort = educatif(type, cote, 0.5);
    assert.equal(fort.w, 1);
    gestes.add(JSON.stringify(fort.jambes));
  }
  assert.equal(gestes.size, 4);
}
for (let i = 0; i <= 100; i++) {
  const u = i / 100;
  const squat = POSTURES.squat(u);
  assert.deepEqual(squat.jambes[0], squat.jambes[1]);
  assert.equal(squat.jambes[0][2], 0);
  assert.equal(POSTURES.pompes(u).appui, 'paumes');
  assert.equal(POSTURES.gainage(0.1 * u).appui, 'coudes');
}
console.log('Séances OK · 59 appuis, 4 éducatifs, alternance des bonds et appuis au sol');
