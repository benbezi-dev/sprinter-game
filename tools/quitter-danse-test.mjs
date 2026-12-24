// QUITTER LA DANSE (24/12) : une danse lancee a la course, a la longueur, au triple et a la hauteur ; on touche le bouton, au vrai
// point de l'ecran, et la course ou l'essai doit finir aussitot. `jusquau` : sans toucher, elle va toujours a son bout.
//   VITE_CANAL=test npx vite --port 5196, puis : node tools/quitter-danse-test.mjs course|longueur|triple|hauteur [dossier des photos] [jusquau]
import { spawn } from 'child_process'; import { tmpdir } from 'os'; import { mkdtempSync, writeFileSync } from 'fs';
const [QUOI = 'course', DOSSIER, BOUT] = process.argv.slice(2), port = 9440 + ['course', 'longueur', 'triple', 'hauteur'].indexOf(QUOI) + (BOUT ? 5 : 0), BASE = 'http://localhost:5196';
spawn('caffeinate', ['-u', '-t', '5']); spawn('caffeinate', ['-d', '-w', '' + process.pid]);
const ch = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + mkdtempSync(tmpdir() + '/chr-'), '--mute-audio', '--no-first-run', '--enable-gpu', '--use-angle=metal', 'about:blank'], { stdio: 'ignore' });
process.on('exit', () => ch.kill()); const dodo = ms => new Promise(r => setTimeout(r, ms));
let t; for (let i = 0; i < 40 && !t; i++) { await dodo(400); try { t = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); } catch { } }
const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const at = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { at.get(m.id)?.(m); at.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') console.log('  EXCEPTION', m.params.exceptionDetails.exception?.description?.slice(0, 200)); };
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; at.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${x}})()`, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };
const photo = async n => DOSSIER && writeFileSync(`${DOSSIER}/${QUOI}-${n}.png`, Buffer.from((await cmd('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
let rates = 0; const dit = (ok, n, v) => { if (!ok) rates++; console.log((ok ? 'ok   ' : 'RATE ') + QUOI + ' : ' + n + (v === undefined ? '' : ' ' + JSON.stringify(v))); };
await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `const b=window.fetch;window.fetch=async(e,i)=>String(e&&e.url||e).includes('/test/entrer')?new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}}):b(e,i);localStorage.setItem('sprinter_acces_test','LOCAL');localStorage.setItem('sprinter_premiers_pas','fait');` });
const COURSE = QUOI === 'course', G = COURSE ? 'SprinterApp.G' : '(window.__saut&&__saut.G||{})', DANSE = 'Not_Your_Mom';
await cmd('Page.navigate', { url: COURSE ? `${BASE}/?rendu=3d` : `${BASE}/tools/apercu-ecran-saut.html?epreuve=${QUOI}&danse=${DANSE}&dpr=1&rendu=3d` });
const attendre = async (x, ms) => { const d = Date.now(); while (Date.now() - d < ms) { if (await ev(`return !!(${x})`).catch(() => false)) return true; await dodo(60); } return false; };
if (COURSE) {
  await attendre(`globalThis.SprinterApp&&SprinterApp.G.state==='title'`, 60000); await dodo(1500);
  await ev(`SprinterApp.G.jeu='sprinter';SprinterApp.startLevel(0)`);
  // la course filee jusqu'a la ligne, puis la danse demandee des que le moteur l'ouvre
  await ev(`const G=SprinterApp.G;setInterval(()=>{const p=G.player;if(!p)return;if(G.state==='cut'&&G.cut)G.cut.t=99;if(G.state==='race'&&!p.finished&&p.d<G.track.total-3){p.v=9;p.d+=1.2}if(p.finished&&G.danseOuverte&&!p.danseFete)G.danseDemandee='${DANSE}'},30)`);
}
const danse = await attendre(`${G}.player&&${G}.player.danseFete&&${G}.player.danseT>1`, 75000);
dit(danse, 'la danse est lancee', await ev(`const p=${G}.player||{};return {etat:${G}.state,danse:p.danseFete,t:+(p.danseT||0).toFixed(1),fin:+(p.danseFin||0).toFixed(1)}`));
if (!danse) { await photo('rate'); process.exit(1); }
await photo('danse');
const FINI = COURSE ? `${G}.state!=='race'` : `(e=>!e||e.phase!=='reception'||(e.reception&&e.reception.fini)||e.finAnnoncee)(__saut.etat())`;
if (!BOUT) {
  const b = await ev(`const b=[...document.querySelectorAll('button')].filter(b=>/QUITTER LA DANSE/.test(b.textContent));if(!b.length)return null;const r=b[0].getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {n:b.length,x,y,l:Math.round(r.width),h:Math.round(r.height),dessus:b[0].contains(document.elementFromPoint(x,y)),autre:[...document.querySelectorAll('button')].filter(b=>/^PASSER|^DANSER/.test(b.textContent)).length}`);
  dit(b && b.n === 1 && b.dessus && b.autre === 0, 'un seul bouton, touchable', b);
  if (b) for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: 'left', clickCount: 1 });
  const d = Date.now(), fini = await attendre(FINI, 3000);
  dit(fini, 'touche, tout finit aussitot (ms)', Date.now() - d);
  dit(await attendre(`![...document.querySelectorAll('button')].some(b=>/QUITTER LA DANSE/.test(b.textContent))`, 1500), 'le bouton est parti');
  await dodo(1500); await photo('apres');
} else { const avant = await ev(FINI.replace(/^/, 'return !!(') + ')'); const fini = await attendre(FINI, 40000); dit(!avant && fini, 'sans toucher, la danse va a son bout', await ev(`const p=${G}.player||{};return {t:+(p.danseT||0).toFixed(1)}`)); }
console.log(QUOI, rates, 'rate(s)'); process.exit(rates ? 1 : 0);
