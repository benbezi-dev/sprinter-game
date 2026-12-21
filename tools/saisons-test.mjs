import assert from 'node:assert/strict';
import { build } from 'esbuild';
const {outputFiles} = await build({entryPoints:['src/game/athlete/calendrier-visuel.ts'], bundle:true, write:false, format:'esm', platform:'node'});
const { calendrier, lumiere, HorlogeVisuelle } = await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const date=(semaine,heure=780,jour=0)=>({semaine,jour,heure});
for(let s=1;s<=72;s++){
  const t=(s-1)%36;
  const a=calendrier(date(s));
  assert.equal(a.index,t<12?0:t<24?1:t<30?2:3);
  assert(Math.abs(a.poids.reduce((x,y)=>x+y)-1)<1e-8);
  assert(a.poids.every(x=>x>=0&&x<=1));
  assert.equal(lumiere(a).jour,1);
  assert.equal(lumiere(calendrier(date(s,0))).jour,0);
  const a1=calendrier(date(s,1439,6)),a2=calendrier(date(s+1,0));
  assert(a1.poids.every((v,i)=>Math.abs(a2.poids[i]-v)<.0001));
}
assert(lumiere(calendrier(date(17))).lever>lumiere(calendrier(date(33))).lever);
for (const fps of [15,30,60,120]) {
  const h=new HorlogeVisuelle();
  h.viser(date(12,1439,6));
  h.viser(date(13,1));
  let a=h.avancer(.5);
  assert(a.minute<.01 || a.minute>1439.99);
  a=h.avancer(1);
  assert.equal(a.minute,1);
  h.viser(date(33,780));
  for(let i=0;i<5*fps;i++){
    const b=h.avancer(1/fps);
    assert(b.poids.every((v,k)=>Math.abs(v-a.poids[k])<.05));
    a=b;
  }
  assert.deepEqual(a,calendrier(date(33,780)));
  h.viser(date(33,1320));h.avancer(3);
  h.viser(date(34,420));
  assert.equal(lumiere(h.avancer(1.5)).jour,0);
  assert.equal(h.avancer(2).minute,420);
}
console.log('Saisons et éclairage OK · 72 semaines, minuit, sommeil, changements à 15–120 images/s');
