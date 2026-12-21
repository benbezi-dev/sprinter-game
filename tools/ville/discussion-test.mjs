import assert from 'node:assert/strict';
import { build } from 'esbuild';

const bundle = await build({
  stdin: {
    contents: `export * from './src/game/athlete/navigation';
               export * from './src/game/athlete/discussion-ville';`,
    resolveDir: process.cwd(),
  },
  bundle: true, write: false, format: 'esm', platform: 'node',
});
const { Terrain, contourner, espaceDeDiscussion, laisserPasser, regardsCroises } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const plat = new Terrain({eau:[], routes:[], batiments:[]});
const moi = {x:0,z:0};
const marcher = (p,pas) => {
  const cible = p.retrait[0];
  if (!cible) return;
  const dx = cible[0]-p.pos.x, dz = cible[1]-p.pos.z;
  const d = Math.hypot(dx,dz);
  if (d<=pas) {
    p.retrait.shift();
    [p.pos.x,p.pos.z] = cible;
  } else {
    p.pos.x += pas*dx/d;
    p.pos.z += pas*dz/d;
  }
};

for (let i=0; i<16; i++) {
  const cap=i*Math.PI/8, c=Math.cos(cap), s=Math.sin(cap);
  const duo=[.8,.33].map(a=>({pos:{x:-.55*c-a*s,z:-.55*s+a*c}}));
  duo.forEach((p,j)=>{
    p.retrait=espaceDeDiscussion(p,moi,cap,duo,plat,j);
    assert.ok(p.retrait?.length);
  });
  const [a,b]=duo;
  for (let frame=0;frame<360;frame++) {
    duo.forEach(p=>marcher(p,1.45/60));
    assert.ok(Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)>.46);
    if(frame>36)for(const p of duo)assert.ok(Math.hypot(p.pos.x,p.pos.z)>1.15);
  }
  for(const p of duo){
    assert.equal(p.retrait.length,0);
    const d=Math.hypot(p.pos.x,p.pos.z);
    assert.ok(d>=1.35 && d<3.35);
  }
  assert.ok((a.pos.z*c-a.pos.x*s)*(b.pos.z*c-b.pos.x*s)<0);
}
const mur=new Terrain({eau:[], routes:[], batiments:[{p:[[1,-9],[9,-9],[9,9],[1,9]]}]});
const p={pos:{x:-.63,z:.25}};
const trajet=espaceDeDiscussion(p,moi,0,[p],mur,0);
assert.ok(trajet?.length);
let precedent=[p.pos.x,p.pos.z];
for (const point of trajet) {
  assert.ok(mur.direct(precedent,point));
  precedent=point;
}
assert.equal(espaceDeDiscussion({pos:{x:2,z:1}},moi,0,[],plat,0),undefined);
const route=contourner({x:-2,z:0},[4,0],moi,plat);
assert.ok(route?.length);
const repart={pos:{x:-2,z:0},retrait:[...route,[4,0]]};
for (let i=0;i<320;i++) {
  marcher(repart,.04);
  assert.ok(Math.hypot(repart.pos.x,repart.pos.z)>=1.15);
}
assert.equal(repart.pos.x,4);
console.log('OK · rencontre, passage devant un mur et reprise du trajet');

const devant={x:3,z:0}, direction={x:1,z:0};
assert.equal(regardsCroises(moi,0,devant,{x:-1,z:0}),true);
assert.equal(regardsCroises(moi,Math.PI,devant,{x:-1,z:0}),false);
assert.equal(regardsCroises(moi,0,devant,direction),false);
assert.equal(laisserPasser({x:-2,z:0},moi,direction,plat,0),undefined);
for(const rang of [0,1]){
  const pas=laisserPasser(devant,moi,direction,plat,rang);
  assert.ok(Math.abs(pas[0][1])>1.3);
}
