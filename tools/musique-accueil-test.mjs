// LES QUATRE MUSIQUES D'ACCUEIL, DANS LE JEU (23/12, src/game/musique-accueil.ts). Chrome sans interface.
//   VITE_CANAL=test API_LOCALE=http://127.0.0.1:9 npx vite --port 5196, puis : node tools/musique-accueil-test.mjs
//   --archives http://127.0.0.1:5198 : envoie aussi les anciennes boucles synthetisees, en WAV, a un recepteur local.
import { spawn } from 'child_process'; import { tmpdir } from 'os'; import { mkdtempSync, writeFileSync } from 'fs';
const S=tmpdir(), port=9391, BASE=process.env.BASE||'http://localhost:5196';
const archives=process.argv.includes('--archives')?process.argv[process.argv.indexOf('--archives')+1]:null;
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+mkdtempSync(S+'/chr-'),'--autoplay-policy=no-user-gesture-required','--mute-audio','--no-first-run','--window-size=390,760','about:blank'],{stdio:'ignore'});
// L'ecran du Mac reste allume : eteint, Chrome ne dessine plus, le jeu se fige et tout semble rate (vu le 24/12).
spawn('caffeinate',['-u','-t','5'],{stdio:'ignore'});   // (deja eteint : le rallumer)
spawn('caffeinate',['-d','-w',''+process.pid],{stdio:'ignore'});
const dodo=ms=>new Promise(r=>setTimeout(r,ms)); process.on('exit',()=>ch.kill());
let t; for(let i=0;i<40&&!t;i++){await dodo(500); try{t=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page')}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl); await new Promise(r=>ws.onopen=r); let id=0, exceptions=0; const at=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data); if(m.id){at.get(m.id)?.(m); at.delete(m.id)} else if(m.method==='Runtime.exceptionThrown'){exceptions++; console.log('  EXCEPTION',(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).slice(0,600))}};
const cmd=(method,params={})=>new Promise(r=>{const i=++id; at.set(i,r); ws.send(JSON.stringify({id:i,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:`(async()=>{${x}})()`,awaitPromise:true,returnByValue:true}); if(r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value};
let rates=0; const verifier=(ok,quoi,vu)=>{ if(!ok) rates++; console.log((ok?'  ok   ':'  RATE ')+quoi+(vu===undefined?'':'  '+JSON.stringify(vu))); };
// `cur` vaut 'accueil' tant qu'un des quatre joue ; lequel, c'est `monde`. `vivants` : les sources d'accueil pas encore finies.
const ETAT=`const A=SprinterApp.Audio_,a=A.accueil.etat();return {cur:A.cur,monde:a.monde,passage:a.passage,enMemoire:a.enMemoire,vivants:window.__vivants.size,images:window.__images,t:+(A.ctx?A.ctx.currentTime:0).toFixed(1),etat:SprinterApp.G.state,jeu:SprinterApp.G.jeu}`;
await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Network.enable');
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`const brut=window.fetch;window.fetch=(e,i)=>{const u=String(e&&e.url||e);if(u.includes('/test/entrer'))return Promise.resolve(new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}}));if(window.__pendre&&u.includes('accueil/'+window.__pendre))return new Promise((_,ko)=>i&&i.signal&&i.signal.addEventListener('abort',()=>ko(new DOMException('','AbortError'))));return brut(e,i)};
localStorage.setItem('sprinter_acces_test','LOCAL');localStorage.setItem('sprinter_premiers_pas','fait');Error.stackTraceLimit=30;window.__images=0;requestAnimationFrame(function f(){__images++;requestAnimationFrame(f)});window.__son=[];window.__vivants=new Set();const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w,o){const b=this.buffer&&this.buffer.duration,lien=!this.loop&&/musique-accueil/.test(new Error().stack);window.__son.push({w:w||0,o:o||0,b,lien,l:[this.loopStart,this.loopEnd]});if((b>50||lien)&&!(this.context instanceof OfflineAudioContext)){window.__vivants.add(this);this.addEventListener('ended',()=>window.__vivants.delete(this))}return st.apply(this,arguments)};`});
async function ouvrir(){
  await cmd('Page.navigate',{url:BASE+'/?rendu=2d'}); // (la premiere fois, vite compile tout : selon le Mac, de 3 s a plusieurs minutes)
  for(let i=0;i<600;i++){ await dodo(500); if(await ev(`return !!(globalThis.SprinterApp&&SprinterApp.Audio_&&SprinterApp.Audio_.accueil&&SprinterApp.G.state==='title'&&performance.getEntriesByType('resource').some(e=>e.name.includes('/game/mondes.ts')))`).catch(()=>false)) break; } await dodo(2000);
  await ev(`const mod=n=>performance.getEntriesByType('resource').map(e=>e.name).find(u=>u.includes(n));window.MO=await import(mod('/game/mondes.ts'));SprinterApp.Audio_.init();await SprinterApp.Audio_.ctx.resume();`);
}
const attendre=async(bon,ms=60000)=>{const d=Date.now(); let e; do{e=await ev(ETAT); if(bon(e)) return {...e,ms:Date.now()-d}; await dodo(60);}while(Date.now()-d<ms); return {...e,ms:Date.now()-d,trop_tard:true}};
const joue=m=>e=>e.cur==='accueil'&&e.monde===m&&!e.passage, seul=m=>e=>joue(m)(e)&&e.vivants===1;
// Ce que l'on entend vraiment : la musique, prise a la sortie de son bouton de volume.
// (`__dater` range les blocs par leur ordre : l'horloge de l'enregistreur donne parfois deux fois la meme heure, vu le 24/12)
const enregistrer=()=>ev(`const A=SprinterApp.Audio_;window.__pris=[];if(!window.__micro){const u=URL.createObjectURL(new Blob(["registerProcessor('micro',class extends AudioWorkletProcessor{process(e){if(e[0][0])this.port.postMessage({t:currentTime,v:e[0][0].slice()});return true}})"],{type:'text/javascript'}));await A.ctx.audioWorklet.addModule(u);window.__micro=new AudioWorkletNode(A.ctx,'micro');A.gain.connect(__micro);let n=0;__micro.port.onmessage=m=>__pris.push({n:n++,lue:m.data.t,t:m.data.t,v:m.data.v});const pas=128/A.ctx.sampleRate;window.__begaie=0;window.__dater=()=>{const o=__pris.map(x=>x.lue-x.n*pas).sort((a,b)=>a-b),m=o[o.length>>1];for(const x of __pris){x.t=m+x.n*pas;if(Math.abs(x.t-x.lue)>1e-6)__begaie++}}}`);
// Le dernier passage : ou il est tombe dans l'air, et ce qu'on y a entendu, de 1 s avant a 1 s apres.
const passage=(de,a)=>ev(`const T=(await import('/src/game/musique-accueil.json?import')).default,S=window.__son,i=S.findLastIndex(x=>x.lien),lien=S[i],apres=S[i+1],avant=S.slice(0,i).findLast(x=>x.b>50),A2=SprinterApp.Audio_,sr=A2.ctx.sampleRate;
  const proche=(m,s)=>{const t=T[m].temps;let k=0;t.forEach((x,j)=>{if(Math.abs(x-s)<Math.abs(t[k]-s))k=j});return{k,ms:+((s-t[k])*1000).toFixed(2)}};
  const A=proche('${de}',(avant.o-T['${de}'].marge+lien.w-avant.w)%T['${de}'].duree),B=proche('${a}',apres.o-T['${a}'].marge),trou_ms=+((apres.w-lien.w-lien.b+0.01)*1000).toFixed(2);
  while(SprinterApp.Audio_.ctx.currentTime<apres.w+1.1)await new Promise(r=>setTimeout(r,50));
  __dater();const bouts=__pris.filter(x=>x.t>=lien.w-1&&x.t<apres.w+1),y=new Float32Array(bouts.length*128);bouts.forEach((x,j)=>y.set(x.v,j*128));const t0=bouts[0].t,W=Math.round(sr*.05),
  eff=k=>{let s=0;for(let j=k;j<k+W;j++)s+=y[j]*y[j];return Math.sqrt(s/W)},niv=[];for(let k=0;k+W<y.length;k+=W)niv.push(eff(k));const moy=Math.sqrt(niv.reduce((s,x)=>s+x*x,0)/niv.length);
  let coutures=0,ailleurs=0;for(let j=1;j<y.length;j++){const t=t0+j/sr,d=Math.abs(y[j]-y[j-1]),c=[lien.w,apres.w].some(z=>t>z-.001&&t<z+.012);if(c)coutures=Math.max(coutures,d);else ailleurs=Math.max(ailleurs,d)}
  // un coup de batterie tombe souvent sur le temps : ce que les deux morceaux font eux-memes a cet endroit, au volume entendu
  let coup=0;for(const [m,k] of [['${de}',A.k],['${a}',B.k]]){const F=window.__fichiers||={},b=F[m]||=await A2.ctx.decodeAudioData(await (await fetch('/src/assets/accueil/'+m+'.mp3')).arrayBuffer()),f=b.getChannelData(0),n=T[m].temps.length;for(const z of [k,(k+(m==='${a}'?n-4:4))%n]){const c=Math.round((T[m].marge+T[m].temps[z])*b.sampleRate);for(let j=c-48;j<c+576;j++)coup=Math.max(coup,Math.abs(f[j]-f[j-1])*A2.gain.gain.value*10**(-5/20))}}
  // une seconde apres le passage, le son doit etre celui du fichier, echantillon pour echantillon (« exactement comme sur Suno »)
  let ecart=0,juste=0;{const f=window.__fichiers['${a}'].getChannelData(0),g=A2.gain.gain.value*10**(-5/20),D=Math.round(T['${a}'].duree*sr),m0=Math.round(T['${a}'].marge*sr);for(const x of bouts)if(x.t>apres.w+.1){let k=Math.round((x.t-apres.w+apres.o)*sr);if(k>=m0+D)k-=D;for(let j=0;j<128;j++){const v=f[k+j]*g;ecart+=(x.v[j]-v)**2;juste+=v*v}}}
  // (l'air a ses propres respirations : le creux des deux fichiers, au meme endroit et par les memes tranches)
  let respire=0;for(const [m,k,o] of [['${de}',A.k,1],['${a}',B.k,-3.5]]){const b=window.__fichiers[m],f=b.getChannelData(0),z=T[m],c=Math.round((z.marge+z.temps[k])*sr),d0=Math.round((o<0?-3.5:-1)*sr),n=[];for(let q=c+d0;q+W<c+d0+Math.round(4.5*sr);q+=W>>1){if(q<0||q+W>f.length)continue;let v=0;for(let j=q;j<q+W;j++)v+=f[j]*f[j];n.push(v/W)}respire=Math.min(respire,10*Math.log10(Math.min(...n)/(n.reduce((a,b)=>a+b)/n.length)))}
  return {respire_dB:+respire.toFixed(1),fidele_dB:+(10*Math.log10(ecart/juste)).toFixed(0),temps:[A.k,B.k],ecart_ms:[A.ms,B.ms],trou_ms,manque:Math.round((apres.w+1-lien.w+1)*sr/128)-bouts.length,creux_dB:+(20*Math.log10(Math.min(...niv)/moy)).toFixed(1),saut:+coutures.toFixed(3),ailleurs:+ailleurs.toFixed(3),coup:+coup.toFixed(3)}`);
const bonPassage=r=>r.ecart_ms.every(x=>Math.abs(x)<1.5)&&(r.temps[0]+4)%32===r.temps[1]%32&&Math.abs(r.trou_ms)<0.1&&r.creux_dB>Math.min(-20,r.respire_dB-3)&&r.fidele_dB<-60&&r.saut<=Math.max(r.ailleurs,r.coup)*1.2;
console.log('— les quatre accueils, et tous les passages'); await ouvrir();
let e=await attendre(seul('sprinter'),120000); verifier(seul('sprinter')(e),'Sprinter joue le sien',e); await enregistrer();
// Le volume entendu, contre celui du fichier : 5 dB de moins, puis le bouton general de la musique.
await dodo(4000); e.niveau_dB=await ev(`const A=SprinterApp.Audio_,d=window.__son.findLast(x=>x.b>50),b=await A.ctx.decodeAudioData(await (await fetch('/src/assets/accueil/sprinter.mp3')).arrayBuffer()),f=b.getChannelData(0),sr=b.sampleRate;let v=0,o=0;__dater();for(const x of __pris.filter(x=>x.t>d.w+1).slice(0,1000)){const k=Math.round((x.t-d.w+d.o)*sr);for(let j=0;j<128;j++){v+=x.v[j]**2;o+=f[k+j]**2}}return +(10*Math.log10(v/o)-20*Math.log10(A.gain.gain.value)).toFixed(2)`); verifier(Math.abs(e.niveau_dB+5)<0.1,'le volume : 5 dB sous le fichier',e.niveau_dB); await ev(`window.__pris=[]`);
let de='sprinter';
for(const m of ['hurdlers','sprinter','jumper','sprinter','thrower','hurdlers','jumper','hurdlers','thrower','jumper','thrower','sprinter']){
  await dodo(1500); await ev(`MO.allerAu('${m}')`); const avant=await ev(ETAT); e=await attendre(seul(m));
  const r=e.trop_tard?null:await passage(de,m); await ev(`window.__pris=[]`);
  verifier(!e.trop_tard&&avant.cur==='accueil'&&bonPassage(r),`${de} -> ${m}`,{ms:e.ms,...(r||e)}); de=m;
}
e=await attendre(e=>!e.enMemoire.length,3000); verifier(!e.enMemoire.length,'un seul morceau en memoire',e);
const s=await ev(`return window.__son.filter(x=>x.b>50).map(x=>+(x.l[1]-x.l[0]).toFixed(2))`); verifier(s.every(x=>x>50),'chaque morceau tourne en boucle',s.length);
console.log('— changer tres vite');
// Le moment le plus faible de ce qu'on a entendu depuis que `__pris` est vide, par tranches de 50 ms.
const creux=()=>ev(`const n=[];for(let k=0;k+19<=__pris.length;k+=19){let s=0;for(const x of __pris.slice(k,k+19))for(const v of x.v)s+=v*v;n.push(s)}return n.length<20?-999:+(10*Math.log10(Math.min(...n)/(n.reduce((a,b)=>a+b)/n.length))).toFixed(1)`);
for(const [rythme,suite] of [[80,['hurdlers','jumper','thrower','sprinter','jumper']],[700,['thrower','sprinter','hurdlers','thrower','hurdlers']],[250,['sprinter','hurdlers','sprinter']]]){
  let muet=0; await ev(`window.__pris=[]`); for(const m of suite){ await ev(`MO.allerAu('${m}')`); await dodo(rythme); if((await ev(ETAT)).cur!=='accueil') muet++; }
  const m=suite.at(-1); e=await attendre(seul(m)); e.creux_dB=await creux(); verifier(seul(m)(e)&&!muet&&e.creux_dB>-30,`toutes les ${rythme} ms, il finit sur ${m}, seul, sans silence`,e);
}
// Attendre que le passage soit entendu, pas seulement prevu.
const enPassage=async m=>{ await ev(`MO.allerAu('${m}')`); const p=await attendre(e=>e.passage&&e.monde===m); await ev(`const A=SprinterApp.Audio_,d=A.accueil.etat().debut;while(A.ctx.currentTime<d+.3)await new Promise(r=>setTimeout(r,20))`); return p; };
const fini=e=>e.monde===null&&!e.vivants&&!e.enMemoire.length;
console.log('— la couture, sur le MP3 decode par le navigateur');
for(const m of ['sprinter','hurdlers','jumper','thrower']){
  const r=await ev(`const T=(await import('/src/game/musique-accueil.json?import')).default['${m}'];const o=await (await fetch('/src/assets/accueil/${m}.mp3')).arrayBuffer();const sr=48000;const b=await new OfflineAudioContext(2,1,sr).decodeAudioData(o);
  const C=new OfflineAudioContext(2,sr*2,sr),x=C.createBufferSource();x.buffer=b;x.loop=true;x.loopStart=T.marge;x.loopEnd=T.marge+T.duree;x.connect(C.destination);x.start(0,T.marge+T.duree-1);const y=(await C.startRendering()).getChannelData(0),z=b.getChannelData(0);
  // apres la couture, la suite doit etre celle que la marge de queue annonce : on compare au fichier lu tout droit
  const k=Math.round((T.marge+T.duree)*sr);let e=0,p=0,saut=0,max=0;for(let i=0;i<4800;i++){const v=z[k+i];e+=(y[sr+i]-v)**2;p+=v*v;}for(let i=1;i<y.length;i++){const d=Math.abs(y[i]-y[i-1]);if(Math.abs(i-sr)<4)saut=Math.max(saut,d);else max=Math.max(max,d)}
  return {ecart_dB:+(10*Math.log10(e/p)).toFixed(1),saut:+saut.toFixed(3),plus_fort_ailleurs:+max.toFixed(3),duree:+b.duration.toFixed(2)}`);
  verifier(r.saut<=r.plus_fort_ailleurs&&r.ecart_dB<-15,m,r);
}
console.log('— partir en course pendant un passage, revenir');
await ev(`MO.allerAu('hurdlers')`); await attendre(seul('hurdlers')); await ev(`window.R=await import('/src/game/champ-rejeu.ts')`); e=await enPassage('sprinter'); verifier(!e.trop_tard,'un passage est en cours',e);
await ev(`window.R=await import('/src/game/champ-rejeu.ts');R.rejouerCourse('100',['Leo Martin','Sacha Petit'].map((x,i)=>({nom:x,cle:x.toLowerCase(),ms:10100+i*45,couloir:i+3})),1500,false,{titre:'T',sousTitre:'x',competition:'x',course:{edition:'LOCAL',phase:'series',numero:1}})`).catch(x=>console.log('  rejeu',x.message));
for(let i=0;i<240;i++){await dodo(250); e=await ev(ETAT); if(/^(race|stade_)/.test(e.cur||'')) break;}   // le decompte compte aussi : la musique de course y joue deja
await dodo(500); e=await ev(ETAT); verifier(/^(race|count)$/.test(e.etat)&&fini(e)&&/^(race|stade_)/.test(e.cur||''),'en course, plus aucun accueil en memoire',e);
await ev(`R.fermerRejeu()`); e=await attendre(seul('sprinter')); verifier(seul('sprinter')(e),'au retour, il reprend',e);
console.log('— le bouton du son');
for(const [quoi,avant] of [['pendant que le morceau joue',null],['pendant un passage','hurdlers']]){
  if(avant) await enPassage(avant); const m=avant||'sprinter';
  await ev(`SprinterApp.Audio_.toggle()`); await dodo(600); e=await ev(ETAT); verifier(e.cur===null&&fini(e),'coupe '+quoi,e);
  await ev(`SprinterApp.Audio_.toggle()`); e=await attendre(seul(m)); verifier(seul(m)(e),'rendu',e);
}
console.log('— couper a la toute fin d\'un passage');
for(const reste of [.09,.06,.03]){
  await ev(`MO.allerAu('sprinter')`); await attendre(seul('sprinter')); await ev(`MO.allerAu('hurdlers')`); await attendre(e=>e.passage&&e.monde==='hurdlers');
  const r=await ev(`const A=SprinterApp.Audio_,fin=A.accueil.etat().fin;window.__pris=[];while(A.ctx.currentTime<fin-${reste})await new Promise(r=>setTimeout(r,2));const t=A.ctx.currentTime;A.toggle();await new Promise(r=>setTimeout(r,500));const y=__pris.flatMap(x=>[...x.v]),n=y.findLastIndex(v=>Math.abs(v)>1e-6),w=Math.round(A.ctx.sampleRate*.003),eff=(a,b)=>Math.sqrt(y.slice(a,b).reduce((s,v)=>s+v*v,0)/(b-a));A.toggle();return {reste_ms:Math.round((fin-t)*1000),bout_dB:+(20*Math.log10(eff(n-w,n)/eff(0,n))).toFixed(1)}`);
  verifier(r.bout_dB<-15,'le son s\'efface au lieu de claquer',r);
}
const vue=await cmd('Page.captureScreenshot',{format:'jpeg',quality:70}); writeFileSync(S+'/accueil-musique.jpg',Buffer.from(vue.result.data,'base64'));
console.log('— le reseau tombe pendant qu\'un accueil joue');
const bloquer=urls=>cmd('Network.setBlockedURLs',{urls});
await cmd('Network.setCacheDisabled',{cacheDisabled:true}); await bloquer(['*assets/accueil/*']); await ouvrir(); await bloquer([]);
// (la page a refuse Sprinter ; Hurdlers vient, Jumper non)
await ev(`MO.allerAu('hurdlers')`); e=await attendre(seul('hurdlers')); verifier(seul('hurdlers')(e),'le reseau revient : Hurdlers joue le sien',e);
await bloquer(['*assets/accueil/jumper*']); await ev(`MO.allerAu('jumper')`); e=await attendre(e=>e.cur==='s_menu'&&fini(e)); verifier(e.cur==='s_menu'&&fini(e),'Jumper ne vient pas : son ancienne musique, seule',e);
await ev(`MO.allerAu('hurdlers')`); e=await attendre(seul('hurdlers')); verifier(seul('hurdlers')(e),'retour a Hurdlers',e);
console.log('— une demande qui ne finit jamais');
await bloquer([]); await ouvrir(); await attendre(seul('sprinter')); await ev(`window.__pendre='hurdlers'`);
await ev(`MO.allerAu('hurdlers')`); await dodo(1500); await ev(`MO.allerAu('jumper')`); e=await attendre(seul('jumper'),20000); verifier(seul('jumper')(e),'Hurdlers ne repond pas : Jumper joue quand meme',e);
await ev(`MO.allerAu('hurdlers')`); e=await attendre(e=>e.cur==='h_menu'&&fini(e),45000); verifier(e.cur==='h_menu'&&fini(e),'et Hurdlers finit par prendre son ancienne musique',e);
console.log('— le fichier ne vient pas : l\'ancienne musique');
await bloquer(['*assets/accueil/*']); await ouvrir();
for(const [m,n] of [['sprinter','menu'],['hurdlers','h_menu'],['jumper','s_menu']]){ if(m!=='sprinter'){await ev(`MO.allerAu('sprinter')`);await dodo(1500);await ev(`MO.allerAu('${m}')`);} e=await attendre(e=>e.cur===n); verifier(e.cur===n&&fini(e),m,e); }
if(archives) for(const n of ['menu','h_menu','s_menu']) console.log('  archive',n,await ev(`const b=SprinterApp.Audio_.buf['${n}'],c=b.getChannelData(0),v=new DataView(new ArrayBuffer(44+c.length*2)),w=(o,s)=>[...s].forEach((x,i)=>v.setUint8(o+i,x.charCodeAt(0)));w(0,'RIFF');v.setUint32(4,36+c.length*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,b.sampleRate,true);v.setUint32(28,b.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,c.length*2,true);for(let i=0;i<c.length;i++)v.setInt16(44+i*2,Math.max(-1,Math.min(1,c[i]))*32767,true);const r=await fetch('${archives}/${n}.wav',{method:'POST',body:v.buffer});return r.status+' '+b.duration.toFixed(2)+' s'`));
console.log('  (horloge de l\'enregistreur : '+(await ev('return window.__begaie||0'))+' bloc(s) mal dates, remis a leur place)');
verifier(!exceptions,'aucune erreur dans la page',exceptions);
console.log(rates?`\n${rates} RATE(S)`:'\nTout passe.', S+'/accueil-musique.jpg'); ch.kill(); process.exit(rates?1:0);
