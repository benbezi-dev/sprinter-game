// LES MUSIQUES DES STADES, DANS LE JEU (24/12, src/game/musique-stades.ts). Chrome sans interface.
//   VITE_CANAL=test API_LOCALE=http://127.0.0.1:9 npx vite --port 5196, puis : node tools/musique-stades-test.mjs [sprinter|hurdlers|jumper]
//   version publique : le serveur sans VITE_CANAL, et PUBLIC=1 devant node
// Un jeu par lancement (Sprinter porte aussi les controles communs) ; les trois peuvent tourner ensemble.
import { spawn } from 'child_process'; import { tmpdir } from 'os'; import { mkdtempSync } from 'fs';
const S = tmpdir(), JEU = process.argv[2] || 'sprinter', RANG = { sprinter: 0, hurdlers: 6, jumper: 12 }[JEU], port = 9392 + RANG, BASE = process.env.BASE || 'http://localhost:5196';
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + mkdtempSync(S + '/chr-'), '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-first-run', '--window-size=390,760', 'about:blank'], { stdio: 'ignore' });
// L'ecran du Mac reste allume : eteint, Chrome ne dessine plus et le jeu se fige.
spawn('caffeinate',['-u','-t','5'],{stdio:'ignore'});   // (deja eteint : le rallumer)
spawn('caffeinate', ['-d', '-w', '' + process.pid], { stdio: 'ignore' });
const dodo = ms => new Promise(r => setTimeout(r, ms)); process.on('exit', () => ch.kill());
let t; for (let i = 0; i < 40 && !t; i++) { await dodo(500); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch { } }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0, exceptions = 0; const at = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { at.get(m.id)?.(m); at.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') { exceptions++; console.log('  EXCEPTION', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 500)); } };
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; at.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
let rates = 0; const verifier = (ok, quoi, vu) => { if (!ok) rates++; console.log((ok ? '  ok   ' : '  RATE ') + quoi + (vu === undefined ? '' : '  ' + JSON.stringify(vu))); };
const ETAT = `const A=SprinterApp.Audio_;return {cur:A.cur,...A.stades.etat(),enMemoire:Object.keys(A.buf).filter(k=>/^stade_/.test(k)&&A.buf[k]),etat:SprinterApp.G.state,niveau:SprinterApp.G.levelIdx}`;
const attendre = async (bon, ms = 20000) => { const d = Date.now(); let e; do { e = await ev(ETAT); if (bon(e)) return e; await dodo(50); } while (Date.now() - d < ms); return { ...e, trop_tard: true }; };

await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Network.enable');
// `__retenir` : les fichiers des stades attendent qu'on les lache. `__son` : chaque depart de son en boucle.
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `const brut=window.fetch;window.__demandes=[];window.fetch=async(e,i)=>{const u=String(e&&e.url||e);if(u.includes('/test/entrer'))return new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}});if(u.includes('assets/stades/')){__demandes.push(u.replace(/.*stades\\//,'').replace(/\\.mp3.*/,''));while(window.__retenir&&!(i&&i.signal&&i.signal.aborted))await new Promise(r=>setTimeout(r,20))}return brut(e,i)};
localStorage.setItem('sprinter_acces_test','LOCAL');localStorage.setItem('sprinter_premiers_pas','fait');window.__son=[];const st=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(w,o){if(this.loop&&!(this.context instanceof OfflineAudioContext))window.__son.push({w:w||this.context.currentTime,o:o||0,b:this.buffer.duration,l:[this.loopStart,this.loopEnd]});return st.apply(this,arguments)};` });
async function ouvrir() {
  await cmd('Page.navigate', { url: BASE + '/?rendu=2d' });   // (la premiere fois, vite compile tout)
  for (let i = 0; i < 400; i++) { await dodo(300); if (await ev(`return !!(globalThis.SprinterApp&&SprinterApp.Audio_&&SprinterApp.Audio_.stades&&SprinterApp.G.state==='title')`).catch(() => false)) break; }
  await ev(`const A=SprinterApp.Audio_;A.init();await A.ctx.resume();`);
  const e = await attendre(e => e.cur, 60000);
  if (e.trop_tard) throw new Error('le jeu ne s\'est pas ouvert : essai non fait');
}
const partir = i => ev(`window.__son=[];window.__demandes=[];SprinterApp.G.jeu='${JEU}';SprinterApp.startLevel(${i})`);
const accueil = async () => { await ev(`SprinterApp.G.cut=null;SprinterApp.G.state='title'`); return attendre(e => /^accueil$|menu$/.test(e.cur || '')); };
const rang = c => ev(`return SprinterApp.LEVELS.findIndex(l=>l.cle==='${c}')`);
// Le relais : le second son entre-t-il la ou le premier en etait ? (ecart en ms, sur la boucle de seize mesures)
const relais = () => ev(`const [x,y]=__son.slice(-2),d=y.l[1]-y.l[0],p=(y.w-x.w)%d,q=y.o-y.l[0];let e=Math.abs(p-q);e=Math.min(e,d-e);return {sons:__son.length,joue_s:+(y.w-x.w).toFixed(2),ecart_ms:+(e*1000).toFixed(2)}`);

await ouvrir();
console.log('— les six stades : l\'ancienne musique attend le fichier, puis la nouvelle entre au meme endroit');
for (let i = 0; i < 6; i++) {
  await ev(`window.__retenir=true`); await partir(i);
  const avant = await attendre(e => /^([hs]_)?race\d$/.test(e.cur || '')); await dodo(900 + i * 170); await ev(`window.__retenir=false`);
  const e = await attendre(e => e.cur === 'stade_' + (RANG + i + 1)), r = await relais();
  verifier(!avant.trop_tard && !e.trop_tard && r.sons === 2 && r.ecart_ms < 3 && e.enMemoire.length === 1 && avant.cur === { sprinter: '', hurdlers: 'h_', jumper: 's_' }[JEU] + 'race' + Math.max(0, i - 2), `niveau ${i + 1} : ${avant.cur} -> ${e.cur}`, { ...r, demande: await ev(`return __demandes`), enMemoire: e.enMemoire });
  const m = await accueil(); verifier(!m.enMemoire.length, 'de retour a l\'accueil, sa memoire est rendue', m.enMemoire);
}
console.log('— pendant le relais, le son ne se creuse pas');
await ev(`const A=SprinterApp.Audio_,u=URL.createObjectURL(new Blob(["registerProcessor('micro',class extends AudioWorkletProcessor{process(e){if(e[0][0])this.port.postMessage(e[0][0].slice());return true}})"],{type:'text/javascript'}));await A.ctx.audioWorklet.addModule(u);window.__micro=new AudioWorkletNode(A.ctx,'micro');A.gain.connect(__micro);window.__pris=[];__micro.port.onmessage=m=>__pris.push(m.data)`);
for (const i of [0, 5]) {
  await ev(`window.__retenir=true`); await partir(i); await attendre(e => /^([hs]_)?race\d$/.test(e.cur || '')); await dodo(1500);
  await ev(`window.__pris=[];window.__retenir=false`); await attendre(e => e.cur === 'stade_' + (RANG + i + 1)); await dodo(1500);
  const r = await ev(`const y=Float32Array.from(__pris.flatMap(x=>[...x])),W=Math.round(SprinterApp.Audio_.ctx.sampleRate*.05),n=[];for(let k=0;k+W<y.length;k+=W){let s=0;for(let j=k;j<k+W;j++)s+=y[j]*y[j];n.push(s/W)}const m=n.reduce((a,b)=>a+b)/n.length;let saut=0;for(let j=1;j<y.length;j++)saut=Math.max(saut,Math.abs(y[j]-y[j-1]));return {tranches:n.length,creux_dB:+(10*Math.log10(Math.min(...n)/m)).toFixed(1),saut:+saut.toFixed(3)}`);
  verifier(r.creux_dB > -25, `niveau ${i + 1}`, r); await accueil();
}
console.log('— le meme temps fort, et la couture de la boucle, sur le MP3 decode par le navigateur');
for (const x of await ev(`const T=(await import('/src/game/musique-stades.json?import')).default,A=SprinterApp.Audio_,sr=A.ctx.sampleRate;
  const env=(f,d,n)=>{const h=Math.round(sr*.001),e=new Float32Array(n);let bas=0;for(let k=0;k<n;k++){let s=0;for(let j=0;j<h;j++){const v=f[d+k*h+j]||0;s+=v*v}e[k]=Math.sqrt(s/h)}const m=e.map((v,k)=>Math.max(0,v-(e[k-4]||0)));return m};
  return Promise.all(T.slice(${RANG},${RANG}+6).map(async t=>{const cle=t.musique,jeu=SprinterApp.G.jeu;if(!A.buf[cle]){const s=A.stades;A.stades=null;SprinterApp.G.jeu='${JEU}';A.duJeu(cle.slice(2));SprinterApp.G.jeu=jeu;A.stades=s}const b=await new OfflineAudioContext(2,1,sr).decodeAudioData(await (await fetch('/src/assets/stades/'+t.nom+'.mp3')).arrayBuffer()),f=b.getChannelData(0),v=A.buf[t.musique].getChannelData(0),n=Math.floor(v.length/sr*1000)-60,a=env(v,0,n),c=env(f,Math.round((t.marge-.05)*sr),n+100);
    let mieux=-1,lag=0;for(let d=0;d<100;d++){let s=0;for(let k=0;k<n;k++)s+=a[k]*c[k+d];if(s>mieux){mieux=s;lag=d-50}}
    const d0=Math.round(t.marge*sr),k=d0+Math.round(t.duree*sr);let e=0,p=0;for(let i=0;i<4800;i++){e+=(f[d0+i]-f[k+i])**2;p+=f[k+i]**2}return {nom:t.nom,decalage_ms:lag,couture_dB:+(10*Math.log10(e/p)).toFixed(1)}}))`))
  verifier(Math.abs(x.decalage_ms) <= 8 && x.couture_dB < -15, x.nom, x);
if (JEU !== 'sprinter') {
  await partir(await rang('danube')); const e = await attendre(e => e.cur === 'stade_' + (RANG + 5), 8000); verifier(!e.trop_tard, 'danube, hors des six etapes', { cur: e.cur });
  verifier(!exceptions, 'aucune erreur dans la page', exceptions); console.log(rates ? `\n${rates} RATE(S)` : '\nTout passe.'); ch.kill(); process.exit(rates ? 1 : 0);
}
console.log('— hors des six etapes');
for (const [c, attendu] of [['danube', 'stade_5'], ['salle', 'stade_5'], ['champdemars', 'stade_3'], ['noel', 'stade_3'], ['riviera', process.env.PUBLIC ? 'stade_4' : null]]) {
  const i = await rang(c); if (i < 0) { console.log('  --   ' + c + ' : pas dans cette version'); continue; }
  await partir(i); const e = attendu ? await attendre(e => e.cur === attendu, 8000) : (await dodo(1500), await ev(ETAT));
  verifier(i >= 0 && (attendu ? e.cur === attendu : e.cur && !/^(stade_|race)/.test(e.cur) && !(await ev(`return __demandes.length`))), c, { cur: e.cur }); await accueil();
}
{ const i = await ev(`return SprinterApp.LEVELS.findIndex(l=>l.musique)`); if (i >= 0) { await partir(i); await dodo(1500); const e = await ev(ETAT); verifier(!(await ev(`return __demandes.length`)) && !/^stade_/.test(e.cur || ''), 'un niveau qui porte son morceau ne prend pas celui du stade', { cur: e.cur }); await accueil(); } }
console.log('— changer de stade tres vite, couper le son, tomber en panne');
await partir(0); await dodo(120); await partir(5); let e = await attendre(e => e.cur === 'stade_6'); verifier(!e.trop_tard && e.enMemoire.length === 1, 'le dernier demande l\'emporte, seul en memoire', e);
await ev(`SprinterApp.Audio_.toggle()`); await dodo(400); e = await ev(ETAT); verifier(e.cur === null, 'son coupe', { cur: e.cur });
await ev(`SprinterApp.Audio_.toggle()`); e = await attendre(e => e.cur === 'stade_6'); verifier(!e.trop_tard, 'son rendu', { cur: e.cur }); await accueil();
await cmd('Network.setCacheDisabled', { cacheDisabled: true }); await cmd('Network.setBlockedURLs', { urls: ['*assets/stades/*'] });
await partir(3); e = await attendre(e => e.refus.includes(3)); await dodo(500); e = await ev(ETAT); verifier(e.cur === 'race1' && await ev(`return __demandes.length`) === 1, 'le fichier ne vient pas : l\'ancienne musique, une seule demande', { cur: e.cur, demandes: await ev(`return __demandes`) });
verifier(!exceptions, 'aucune erreur dans la page', exceptions);
console.log(rates ? `\n${rates} RATE(S)` : '\nTout passe.'); ch.kill(); process.exit(rates ? 1 : 0);
