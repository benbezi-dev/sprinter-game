// Filme le prototype image par image. node tools/carriere-v3/filmer.mjs [sortie] [--planche] ; serveur : « carriere-v3 » (5573).
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const { trouverChrome } = await import('../chrome.mjs');
const PORT = process.env.PORT || 5573, W = 412, H = 892, DPR = +(process.env.DPR || 2.6214), IPS = +(process.env.IPS || 30), MAX = +(process.env.MAX || 75);
const sortie = path.resolve(process.argv[2] || 'film'); fs.rmSync(sortie, { recursive: true, force: true }); fs.mkdirSync(sortie, { recursive: true });
const dors = ms => new Promise(r => setTimeout(r, ms)), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v3-')), port = 9400 + Math.floor(Math.random() * 500);
const ch = spawn(trouverChrome(), ['--headless=new', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--hide-scrollbars', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
let ws; for (let i = 0; i < 60 && !ws; i++) { try { ws = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page')?.webSocketDebuggerUrl; } catch { } await dors(250); }
const s = new WebSocket(ws); await new Promise(r => s.onopen = r); let n = 0, i = 0; const at = new Map(), erreurs = [];
s.onmessage = m => { const d = JSON.parse(m.data); if (at.has(d.id)) { at.get(d.id)(d); at.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') erreurs.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text || '').slice(0, 400)); if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') erreurs.push(d.params.args.map(a => a.value || a.description).join(' ').slice(0, 300)); };
// un navigateur fige ne rend jamais la main : au bout de 40 s, on le dit et on s'arrete
const cmd = (method, params = {}) => new Promise(r => { const id = ++n, garde = setTimeout(() => { console.log('FIGE sur', method, 'image', i); ch.kill('SIGKILL'); process.exit(2); }, 40000); at.set(id, d => { clearTimeout(garde); r(d); }); s.send(JSON.stringify({ id, method, params })); });
const js = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) erreurs.push(r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.result?.value; };
await cmd('Runtime.enable'); await cmd('Page.enable');
await cmd('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: true });
await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('sprinter.qualite','haute')}catch{}` + fs.readFileSync('/Volumes/MUSIQUE/BENBEZI/REPRISE/outils/spectacle/2k/horloge.js', 'utf8') });
await cmd('Page.navigate', { url: `http://localhost:${PORT}/tools/carriere-v3/?film` });
let pret = false; for (let i = 0; i < 240 && !pret; i++) { await dors(500); pret = await js('!!window.PROTO?.charge'); }
if (!pret) { console.log('PAS CHARGE', await js('JSON.stringify({a:window.PROTO?.A?.pret(),b:window.PROTO?.B?.pret(),v:window.PROTO?.pret?.()})'), erreurs); ch.kill(); process.exit(1); }
const photo = async f => { const p = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); fs.writeFileSync(path.join(sortie, f + '.jpg'), Buffer.from(p.result.data, 'base64')); };
if (process.env.ESSAI) { await (await import(path.resolve(process.env.ESSAI))).default({ js, photo, dors }); console.log('essai', [...new Set(erreurs)]); ch.kill(); process.exit(0); }
await dors(2500); await js(`__horloge.figer(); void PROTO.jouer(${process.env.DE || 0}); 0`);
const t0 = Date.now(), debut = await js('__horloge.maintenant()');
for (; i < MAX * IPS; i++) {
  await js(`__horloge.avancer(${1000 / IPS})`);
  const p = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 92 }); fs.writeFileSync(path.join(sortie, String(i).padStart(5, '0') + '.jpg'), Buffer.from(p.result.data, 'base64'));
  if (await js('PROTO.fini')) break;
}
const scenes = await js('JSON.stringify(PROTO.scenes)'); fs.writeFileSync(path.join(sortie, 'scenes.json'), JSON.stringify(JSON.parse(scenes).map(([a, t]) => [a, +((t - debut) / 1000).toFixed(2)])));
const sons = JSON.parse(await js('JSON.stringify(PROTO.sons)')); fs.writeFileSync(path.join(sortie, 'sons.json'), JSON.stringify(sons.map(([a, t, f]) => [a, +((t - debut) / 1000).toFixed(3), f])));
console.log(i, 'images', ((Date.now() - t0) / 1000).toFixed(0) + ' s', fs.readFileSync(path.join(sortie, 'scenes.json'), 'utf8'), 'erreurs', [...new Set(erreurs)]);
ch.kill(); s.close(); await dors(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch { }
