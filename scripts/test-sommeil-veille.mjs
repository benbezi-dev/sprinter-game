// Course 3D -> menu (la course s'endort ?) -> course (elle se reveille a l'identique ?) — 14/12/2026, toile-endormie.ts
//   VITE_CANAL=test API_LOCALE=http://127.0.0.1:9 npx vite --port 5173   puis
//   node scripts/test-sommeil-veille.mjs 'http://127.0.0.1:5173/?palier=2' /tmp/veille   [TAS=/tmp/x.heapsnapshot]
// Memoire graphique comptee a la source (sonde-vram.js, tiree de mesure-test3d.mjs). Les requetes vers l'API sont
// interceptees : rien ne part au serveur. Sur Mac, --use-angle=metal : la vraie carte graphique, sans fenetre.
import { chromium, devices } from 'playwright';
import { readFileSync, createWriteStream } from 'node:fs';
const url = process.argv[2], sortie = process.argv[3] || 'veille';
const b = await chromium.launch({ args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ ...devices['Pixel 5'] });
await ctx.route(/127\.0\.0\.1:9\/|workers\.dev|firebaseio|googleapis|google-analytics|doubleclick|googlesyndication/, r => {
  if (r.request().url().endsWith('/test/entrer')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"nom":"perf"}' });
  return r.fulfill({ status: 503, body: '' });
});
const p = await ctx.newPage();
const erreurs = [];
p.on('pageerror', e => erreurs.push(String(e.message).slice(0, 160)));
await p.addInitScript(() => { try { localStorage.setItem('sprinter_acces_test', 'PERF'); } catch { } });
await p.addInitScript({ content: readFileSync(new URL('./sonde-vram.js', import.meta.url), 'utf8') });
const lire = async (etape) => {
  const r = await p.evaluate(() => {
    const M = globalThis.__perf, G = globalThis.SprinterApp?.G;
    const t3 = [...document.querySelectorAll('canvas')].filter(c => c.__gl && c.style.position === 'fixed').map(c => c.width + 'x' + c.height + (c.style.display === 'none' ? ' cachee' : ''));
    return { tex: M.tex, buf: M.buf, rb: M.rb, toile: M.toile(), etat: G && G.state, t3: t3.join(' ') };
  });
  const Mo = n => (n / 1048576).toFixed(1);
  console.log(etape.padEnd(22), 'etat', String(r.etat).padEnd(8), 'tex', Mo(r.tex), 'buf', Mo(r.buf), 'rb', Mo(r.rb), 'toile', Mo(r.toile), '=> total', Mo(r.tex + r.buf + r.rb + r.toile), 'Mo |', r.t3);
};
const attendre3D = async (max = 60000) => {
  await p.waitForFunction(() => [...document.querySelectorAll('canvas')].some(c => c.__gl && c.style.position === 'fixed' && c.style.display === 'block'), null, { timeout: max });
};
await p.goto(url, { waitUntil: 'load', timeout: 120000 });
await attendre3D(90000);
await p.waitForTimeout(6000);
await lire('course (avant)');
await p.screenshot({ path: sortie + '-1-course.png' });
// vers l'accueil
await p.evaluate(() => { const A = globalThis.SprinterApp; A.G.state = 'title'; });
await p.waitForTimeout(1500);
await lire('menu +1,5 s');
await p.waitForTimeout(5000);
await lire('menu +6,5 s');
await p.screenshot({ path: sortie + '-2-menu.png' });
// une nouvelle course 3D (60 m)
await p.evaluate(() => { const A = globalThis.SprinterApp; A.startOneShot(['60'], { levelIdx: 0 }); });
await attendre3D(30000);
await p.waitForTimeout(6000);
await lire('course (apres reveil)');
await p.screenshot({ path: sortie + '-3-course.png' });
if (process.env.TAS) { const cdp = await ctx.newCDPSession(p); await cdp.send('HeapProfiler.collectGarbage');
  const u = await cdp.send('Runtime.getHeapUsage'); console.log('tas', (u.usedSize/1048576).toFixed(1), 'Mo, tampons', ((u.backingStorageSize||0)/1048576).toFixed(1), 'Mo');
  const ws = createWriteStream(process.env.TAS); cdp.on('HeapProfiler.addHeapSnapshotChunk', e => ws.write(e.chunk));
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); await new Promise(r => ws.end(r)); console.log('instantane ecrit'); }
console.log('erreurs JS :', erreurs.length, erreurs.slice(0, 5));
await b.close();
