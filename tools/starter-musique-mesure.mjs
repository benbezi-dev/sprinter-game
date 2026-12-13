// MESURER, DANS LE JEU, L'ECART ENTRE LES ORDRES DU STARTER ET LA MUSIQUE (13/12). Chrome sans interface, rendu 2D, rejeux.
//   serveur « starter-cdf » lance (port 5417), puis : node tools/starter-musique-mesure.mjs [--acoup]
// Les deux premiers departs se jouent pendant le chargement : ne pas les compter.
import { spawn } from 'child_process'; import { tmpdir } from 'os'; import { mkdtempSync, writeFileSync } from 'fs';
const S=tmpdir(), port=9377;
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+mkdtempSync(S+'/chr-'),'--autoplay-policy=no-user-gesture-required','--mute-audio','--no-first-run','--window-size=390,700','about:blank'],{stdio:'ignore'});
const dodo=ms=>new Promise(r=>setTimeout(r,ms)); process.on('exit',()=>ch.kill());
let t; for(let i=0;i<40&&!t;i++){await dodo(500); try{t=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0; const at=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id){at.get(m.id)?.(m); at.delete(m.id)}};
const cmd=(method,params={})=>new Promise(r=>{const i=++id; at.set(i,r); ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true}); if(r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value};
await cmd('Page.enable');
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`const brut=window.fetch;window.fetch=(e,i)=>{const u=String(e&&e.url||e);if(u.includes('/test/entrer'))return Promise.resolve(new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}}));return brut(e,i)};
localStorage.setItem('sprinter_acces_test','LOCAL');window.__son=[];const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w,o,d){window.__son.push({p:performance.now(),now:this.context.currentTime,w:w||0,o:o||0,d:d==null?null:d,b:this.buffer&&+this.buffer.duration.toFixed(2)});return st.apply(this,arguments)};`});
await cmd('Page.navigate',{url:'http://localhost:5417/?rendu=2d'}); await dodo(9000);
console.log(await ev(`const i=document.querySelector('input');if(i&&/ENTRER/.test(document.body.innerText)){const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(i,'LOCAL');i.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(r=>setTimeout(r,300));[...document.querySelectorAll('button')].find(b=>/ENTRER/.test(b.innerText)).click();await new Promise(r=>setTimeout(r,3000));}
SprinterApp.Audio_.init();await SprinterApp.Audio_.ctx.resume();window.M=await import(performance.getEntriesByType('resource').map(e=>e.name).find(n=>/champ-rejeu/.test(n)));return document.body.innerText.slice(0,40)+' '+SprinterApp.Audio_.ctx.state`));
await dodo(5000);
const acoup=process.argv.includes('--acoup');
for(const [phase,ep] of [['finale','60'],['finale','60'],['series','60'],['series','60'],['demies','60'],['demies','60'],['finale','60'],['series','100']]){
 await ev(`window.__son.length=0;window.__tr=[];const n=['Leo Martin','Sacha Petit'];M.rejouerCourse('${ep}',n.map((x,i)=>({nom:x,cle:x.toLowerCase(),ms:${ep==='60'?6700:10100}+i*45,couloir:i+3})),3500,false,{titre:'T',sousTitre:'x',competition:'Championnat de France',fr:true,course:{edition:'LOCAL',phase:'${phase}',numero:1}});const G=SprinterApp.G,tr=window.__tr;const f=()=>{tr.push([performance.now(),G.countT,G.state,G.depart&&G.depart.duree,G.depart&&G.depart.tenue]);if(${acoup}&&G.state==='count'&&G.countT>0.5&&!tr.b){tr.b=1;const z=performance.now();while(performance.now()-z<400);}if(window.__tr===tr)requestAnimationFrame(f)};requestAnimationFrame(f)`);
 for(let k=0;k<45;k++){await dodo(1000); if(await ev(`return SprinterApp.G.state==='race'&&SprinterApp.G.elapsed>1.5`)) break;}
 const r=await ev(`const A=SprinterApp.Audio_,tr=window.__tr,s=window.__son,v=b=>b&&+b.duration.toFixed(2),noms={};for(const k in A.buf)if(/marques|pret|coup/.test(k))noms[v(A.buf[k])]=k;const i=tr.findIndex((x,k)=>k&&x[2]==='race'&&tr[k-1][2]==='count');const gun=i>0?tr[i][0]:null;const c0=tr.filter(x=>x[2]==='count'&&x[1]>-1.2&&x[1]<3);const lat=x=>x.p+(Math.max(x.w,x.now)-x.now)*1000;return {depart:i>0&&tr[i-1].slice(3),temps:SprinterApp.G.tempsMusique,images:c0.length,sons:s.filter(x=>gun&&lat(x)>gun-5000&&lat(x)<gun+800&&(noms[x.b]||x.b>60)).map(x=>(noms[x.b]||'musique@'+x.o.toFixed(2)+(x.d?'+'+x.d.toFixed(2):''))+' '+((lat(x)-gun)/1000).toFixed(3))}`);
 console.log(phase,ep,JSON.stringify(r)); 
 if(phase==='finale'&&ep==='60'){const p=await cmd('Page.captureScreenshot',{format:'jpeg',quality:70}); writeFileSync(S+'/vue.jpg',Buffer.from(p.result.data,'base64'));}
 await ev(`window.__tr=null;M.fermerRejeu()`); await dodo(1500);
}
ch.kill(); process.exit(0);
