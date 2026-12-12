import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptDecoder.ready; const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
const out={os:[],clips:{}};
for(const [f,c] of [['p-lisse','Hit_ts_plan_1'],['p-lisse','Hit_ts_plan_2'],['s2-lisse','Hit_ts']]){
 const d=await io.read('tmp-danses/'+f+'.glb'),R=d.getRoot(); console.log(f,R.listAnimations().map(a=>a.getName()));
 if(!out.os.length) for(const n of R.listNodes()) out.os.push({nom:n.getName(),parent:n.getParentNode()?.getName()??null,t:n.getTranslation(),r:n.getRotation(),s:n.getScale(),w:n.getWorldTranslation()});
 const a=R.listAnimations().find(x=>x.getName()===c); const o=out.clips[c]={};
 for(const ch of a.listChannels()){const s=ch.getSampler();o[ch.getTargetNode().getName()+'|'+ch.getTargetPath()]={t:[...s.getInput().getArray()],v:[...s.getOutput().getArray()]};}
}
fs.writeFileSync(process.argv[2],JSON.stringify(out)); for(const o of out.os) console.log(o.nom,'<',o.parent,o.w.map(x=>+x.toFixed(3)).join(' '),o.s.map(x=>+x.toFixed(2)).join());
for(const c in out.clips){const k=Object.keys(out.clips[c]);console.log(c,k.length,k.filter(x=>/translation|scale/.test(x)).join(),out.clips[c]['pelvis|rotation'].t.length)}
