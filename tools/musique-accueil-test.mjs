// LES QUATRE MUSIQUES D'ACCUEIL, DANS LE JEU (23/12, src/game/musique-accueil.ts). Chrome sans interface.
//   VITE_CANAL=test API_LOCALE=http://127.0.0.1:9 npx vite --port 5197, puis : node tools/musique-accueil-test.mjs
//   --archives http://127.0.0.1:5198 : envoie aussi les anciennes boucles synthetisees, en WAV, a un recepteur local.
import { spawn } from 'child_process'; import { tmpdir } from 'os'; import { mkdtempSync, writeFileSync } from 'fs';
const S=tmpdir(), port=9391, BASE=process.env.BASE||'http://localhost:5197';
const archives=process.argv.includes('--archives')?process.argv[process.argv.indexOf('--archives')+1]:null;
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+mkdtempSync(S+'/chr-'),'--autoplay-policy=no-user-gesture-required','--mute-audio','--no-first-run','--window-size=390,760','about:blank'],{stdio:'ignore'});
const dodo=ms=>new Promise(r=>setTimeout(r,ms)); process.on('exit',()=>ch.kill());
let t; for(let i=0;i<40&&!t;i++){await dodo(500); try{t=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0; const at=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id){at.get(m.id)?.(m); at.delete(m.id)}};
const cmd=(method,params={})=>new Promise(r=>{const i=++id; at.set(i,r); ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true}); if(r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value};
let rates=0; const verifier=(ok,quoi,vu)=>{ if(!ok) rates++; console.log((ok?'  ok   ':'  RATE ')+quoi+(vu===undefined?'':'  '+JSON.stringify(vu))); };
const ETAT=`const A=SprinterApp.Audio_;return {cur:A.cur,accueils:Object.keys(A.buf).filter(k=>k.startsWith('accueil_')),etat:SprinterApp.G.state,jeu:SprinterApp.G.jeu}`;
await cmd('Page.enable'); await cmd('Network.enable');
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`const brut=window.fetch;window.fetch=(e,i)=>{const u=String(e&&e.url||e);if(u.includes('/test/entrer'))return Promise.resolve(new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}}));return brut(e,i)};
localStorage.setItem('sprinter_acces_test','LOCAL');localStorage.setItem('sprinter_premiers_pas','fait');window.__son=[];const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w,o){window.__son.push({p:performance.now(),o:o||0,b:this.buffer&&this.buffer.duration,l:[this.loopStart,this.loopEnd]});return st.apply(this,arguments)};`});
async function ouvrir(){
  await cmd('Page.navigate',{url:BASE+'/?rendu=2d'}); await dodo(6000);
  await ev(`const mod=n=>performance.getEntriesByType('resource').map(e=>e.name).find(u=>u.includes(n));window.MO=await import(mod('/game/mondes.ts'));SprinterApp.Audio_.init();await SprinterApp.Audio_.ctx.resume();`);
}
const attendre=async(cur,ms=9000)=>{const d=Date.now(); let e; do{e=await ev(ETAT); if(e.cur===cur) return {...e,ms:Date.now()-d}; await dodo(100);}while(Date.now()-d<ms); return {...e,ms:Date.now()-d}};
console.log('— les quatre accueils'); await ouvrir();
let e=await attendre('accueil_sprinter',20000); verifier(e.cur==='accueil_sprinter','Sprinter joue le sien',e);
for(const m of ['hurdlers','sprinter','jumper','sprinter','thrower','sprinter']){
  await ev(`MO.allerAu('${m}')`); const avant=await ev(ETAT); e=await attendre('accueil_'+m);
  verifier(e.cur==='accueil_'+m&&e.accueils.length===1,`-> ${m}, un seul en memoire`,{ms:e.ms,pendant:avant.cur,accueils:e.accueils}); await dodo(700);
}
const s=await ev(`return window.__son.filter(x=>x.b>50).map(x=>({b:+x.b.toFixed(2),o:x.o,l:x.l.map(v=>+v.toFixed(3))}))`); verifier(s.every(x=>x.o===x.l[0]&&x.l[1]-x.l[0]>50),'chaque morceau part a son point de boucle',s.slice(0,5));
console.log('— la couture, sur le MP3 decode par le navigateur');
for(const m of ['sprinter','hurdlers','jumper','thrower']){
  const r=await ev(`const T=(await import('/src/game/musique-accueil.json?import')).default['${m}'];const o=await (await fetch('/src/assets/accueil/${m}.mp3')).arrayBuffer();const sr=48000;const b=await new OfflineAudioContext(2,1,sr).decodeAudioData(o);
  const C=new OfflineAudioContext(2,sr*2,sr),x=C.createBufferSource();x.buffer=b;x.loop=true;x.loopStart=T.marge;x.loopEnd=T.marge+T.duree;x.connect(C.destination);x.start(0,T.marge+T.duree-1);const y=(await C.startRendering()).getChannelData(0),z=b.getChannelData(0);
  // apres la couture, la suite doit etre celle que la marge de queue annonce : on compare au fichier lu tout droit
  const k=Math.round((T.marge+T.duree)*sr);let e=0,p=0,saut=0,max=0;for(let i=0;i<4800;i++){const v=z[k+i];e+=(y[sr+i]-v)**2;p+=v*v;}for(let i=1;i<y.length;i++){const d=Math.abs(y[i]-y[i-1]);if(Math.abs(i-sr)<4)saut=Math.max(saut,d);else max=Math.max(max,d)}
  return {ecart_dB:+(10*Math.log10(e/p)).toFixed(1),saut:+saut.toFixed(3),plus_fort_ailleurs:+max.toFixed(3),duree:+b.duration.toFixed(2)}`);
  verifier(r.saut<=r.plus_fort_ailleurs&&r.ecart_dB<-15,m,r);
}
console.log('— partir en course, revenir');
await ev(`window.R=await import('/src/game/champ-rejeu.ts');R.rejouerCourse('100',['Leo Martin','Sacha Petit'].map((x,i)=>({nom:x,cle:x.toLowerCase(),ms:10100+i*45,couloir:i+3})),1500,false,{titre:'T',sousTitre:'x',competition:'x',course:{edition:'LOCAL',phase:'series',numero:1}})`).catch(x=>console.log('  rejeu',x.message));
for(let i=0;i<30;i++){await dodo(500); e=await ev(ETAT); if(/^race/.test(e.cur||'')) break;}   // le decompte compte aussi : la musique de course y joue deja
await dodo(500); e=await ev(ETAT); verifier(/^(race|count)$/.test(e.etat)&&!e.accueils.length&&/^race/.test(e.cur||''),'en course, plus aucun accueil en memoire',e);
await ev(`R.fermerRejeu()`); e=await attendre('accueil_sprinter'); verifier(e.cur==='accueil_sprinter','au retour, il reprend',e);
console.log('— le bouton du son'); await ev(`SprinterApp.Audio_.toggle()`); await dodo(400); e=await ev(ETAT); verifier(e.cur===null&&!e.accueils.length,'coupe',e); await ev(`SprinterApp.Audio_.toggle()`); e=await attendre('accueil_sprinter'); verifier(e.cur==='accueil_sprinter','rendu',e);
const vue=await cmd('Page.captureScreenshot',{format:'jpeg',quality:70}); writeFileSync(S+'/accueil-musique.jpg',Buffer.from(vue.result.data,'base64'));
console.log('— le fichier ne vient pas : l\'ancienne musique');
await cmd('Network.setCacheDisabled',{cacheDisabled:true}); await cmd('Network.setBlockedURLs',{urls:['*assets/accueil/*']}); await ouvrir();
for(const [m,n] of [['sprinter','menu'],['hurdlers','h_menu'],['jumper','s_menu']]){ if(m!=='sprinter'){await ev(`MO.allerAu('sprinter')`);await dodo(1500);await ev(`MO.allerAu('${m}')`);} e=await attendre(n,20000); verifier(e.cur===n,m,e); }
if(archives) for(const n of ['menu','h_menu','s_menu']) console.log('  archive',n,await ev(`const b=SprinterApp.Audio_.buf['${n}'],c=b.getChannelData(0),v=new DataView(new ArrayBuffer(44+c.length*2)),w=(o,s)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+c.length*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,c.length*2,true);for(let i=0;i<c.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,c[i]))*32767,true);const r=await fetch('${archives}/${n}.wav',{method:'POST',body:v.buffer});return r.status+' '+b.duration.toFixed(2)+' s'`));
console.log(rates?`\n${rates} RATE(S)`:'\nTout passe.', S+'/accueil-musique.jpg'); ch.kill(); process.exit(rates?1:0);
