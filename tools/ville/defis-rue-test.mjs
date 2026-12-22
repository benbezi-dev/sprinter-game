import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const bundle=await build({
  stdin:{contents:`export * from './src/game/athlete/defis-rue';
    export * from './src/game/athlete/quartier';
    export * from './src/game/athlete/vie';
    export * from './src/game/athlete/meteo';`,resolveDir:process.cwd()},
  bundle:true,platform:'node',write:false,format:'esm'
});
const {adversaire,coureur,piloterRival,impulsion,avancerDefi,foulee,recompense,
  dejaCouru,xpDe,prevision,QUARTIER}=await import('data:text/javascript;base64,'+
  Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

const a={semaine:1,jour:0,palmares:[],reputation:0};
const epreuves=new Set();
for(const id of QUARTIER) {
  const r=adversaire(a,id);
  epreuves.add(r.discipline);
  assert.deepEqual(adversaire(a,id),r);
  assert.ok(adversaire({...a,seances:1000},id).niveau>r.niveau);
  for(const dt of [1/120,1/60,1/30]){
    const c=coureur();
    for(let i=1;i<=16/dt&&!c.fin;i++)piloterRival(c,r,i*dt,dt);
    assert.ok(c.fin>0 && c.fin<15,id);
    assert.equal(c.fautes,0,id);
  }
}
assert.equal(epreuves.size,3);
const anne=adversaire(a,'anne');
const gain=recompense(a,anne,true);
assert.equal(xpDe(a),gain.xp);
assert.equal(a.reputation,1);
assert.deepEqual(recompense(a,anne,true),{xp:0,pop:0});
assert.equal(recompense(a,adversaire(a,'nino'),false).xp,1);
recompense(a,adversaire(a,'amel'),true);
assert.equal(dejaCouru(a,'noa'),true);
a.jour++;
assert.equal(dejaCouru(a,'anne'),false);
for(const ep of epreuves){
  const c=coureur();
  for(let i=1;i<=1800 && !c.fin;i++){
    if(i%30===0)foulee(c,i/120);
    if(ep==='longueur' && c.x>=29.75)impulsion(c,ep);
    avancerDefi(c,ep,i/120,1/120,9);
  }
  assert.ok(c.fin>0);
  assert.equal(c.fautes,ep==='haies'?4:0);
}
const d={semaine:4,jour:4,heure:1005};
assert.ok(prevision(d).pluie>.97 && prevision(d).eau>.97);
const heures=Array.from({length:1440},(_,heure)=>prevision({...d,heure}));
assert.ok(heures.some(t=>t.couvert>.5 && !t.pluie && !t.eau));
assert.ok(heures.some(t=>!t.pluie && t.eau>.75));
assert.equal(heures.at(-1).eau,0);
assert.ok(heures.every((t,i)=>!i || Math.abs(t.pluie-heures[i-1].pluie)<.13));
for(const nom of ['stade','salle','defi','eau','foret','gare','culture','nuit','terrain','maison','ville']){
  assert.ok(readFileSync('public/athlete/musiques/'+nom+'.mp3').length>100000);
}
console.log('OK · 14 adversaires, 3 disciplines, XP, popularité, cycle de pluie, 11 pistes audio');
