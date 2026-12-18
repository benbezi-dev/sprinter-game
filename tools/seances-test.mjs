import assert from 'node:assert/strict';
import { build } from 'esbuild';
const { outputFiles } = await build({
  stdin: { contents: "export * from './src/game/athlete/postures'; export * from './src/game/athlete/rythme-seance';",resolveDir:process.cwd() },
  bundle: true,
  write: false,
  format: 'esm',
});
const { POSTURES, appuiCote, educatif, noteForce, amorti, avancerCote, QualiteSeance } = await import(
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

for (const fps of [15,30,60,120]) {
  let cible=0, metres=0, appuis=0;
  for(let i=0;i<fps*8;i++){
    if(i*8>=appuis*fps){cible=appuiCote(cible);appuis++;}
    const suivant=avancerCote(metres,cible,1/fps);
    assert.ok(suivant>=metres && suivant<=cible && suivant-metres<=11.5/fps+1e-8);
    metres=suivant;
  }
  assert.equal(metres,60);
}
assert.deepEqual([.2,.7,.82,.97,.99,1.01].map(noteForce),[0,.5,1,1,.5,0]);
assert.ok(amorti(.01)<.001 && amorti(.99)>.999);
for(const gagne of [true,false]){
  for(let t=0;t<3;t+=.01){
    const pose=POSTURES.recuperation(t,gagne);
    for(const [bras,avant] of pose.bras) {
      assert.ok(Math.abs(bras)<.4 && avant>bras && avant-bras<1.6);
      if(t>1.65)assert.ok(avant<.3);
    }
  }
}
const q=new QualiteSeance(2);
for(let i=0;i<45;i++)q.image(1/20);
assert.equal(q.ratio,1.75);
for(let i=0;i<440;i++)q.image(1/60);
assert.equal(q.ratio,2);
for(let i=0;i<400;i++)q.image(.08);
assert.equal(q.ratio,1);
console.log('Arrivée, prise de charge, récupération et adaptation graphique vérifiées.');
