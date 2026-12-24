// UN CHROME SANS FENETRE POUR LA CARRIERE (24/12/2026) : ouvrir, toucher au vrai point de l'ecran, photographier, et
// fabriquer une vraie sauvegarde avec les regles du jeu. Sert a tools/carriere-ecrans.mjs.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
import { trouverChrome } from './chrome.mjs';
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), '..') + '/';
export const dors = ms => new Promise(r => setTimeout(r, ms));

export async function ouvrir({ w = 390, h = 844, dpr = 2, url, stock = {}, dossier }) {
  fs.mkdirSync(dossier, { recursive: true });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cw-')), port = 9400 + Math.floor(Math.random() * 500);
  const ch = spawn(trouverChrome(), ['--headless=new', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--hide-scrollbars', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--remote-debugging-port=' + port, '--user-data-dir=' + dir, 'about:blank'], { stdio: 'ignore' });
  process.once('exit', () => ch.kill('SIGKILL'));
  let ws; for (let i = 0; i < 80 && !ws; i++) { try { ws = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page')?.webSocketDebuggerUrl; } catch {} await dors(250); }
  const s = new WebSocket(ws); await new Promise(r => s.onopen = r); let n = 0; const at = new Map(), erreurs = [];
  s.onmessage = m => { const d = JSON.parse(m.data); if (at.has(d.id)) { at.get(d.id)(d); at.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') erreurs.push((d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text || '').slice(0, 500));
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') erreurs.push(d.params.args.map(a => a.value || a.description).join(' ').slice(0, 400)); };
  const cmd = (method, params = {}) => new Promise(r => { const id = ++n; at.set(id, r); s.send(JSON.stringify({ id, method, params })); });
  const js = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result?.exceptionDetails) erreurs.push('js: ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result?.result?.value; };
  await cmd('Runtime.enable'); await cmd('Page.enable');
  const taille = (w, h) => cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: true, screenOrientation: w > h ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 } });
  await taille(w, h); await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
  await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `if(location.protocol==='http:'&&!sessionStorage.__fait){sessionStorage.__fait=1;for(const [k,v] of Object.entries(${JSON.stringify(stock)}))localStorage.setItem(k,v)}` });
  const aller = u => cmd('Page.navigate', { url: u }); await aller(url);
  const photo = async nom => { const p = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); fs.writeFileSync(path.join(dossier, nom + '.jpg'), Buffer.from(p.result.data, 'base64')); };
  const tap = async (x, y) => { await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  // toucher le bouton VISIBLE dont le texte ou le nom contient t ; dit s'il est couvert par autre chose
  let rate = 0;
  const clic = async (t, k = 0) => {
    const p = await js(`(()=>{const t=${JSON.stringify(t)}.toLowerCase();const l=[...document.querySelectorAll('button,a,[role=button]')].filter(b=>{const r=b.getBoundingClientRect();return r.width&&r.height&&((b.getAttribute('aria-label')||'')+' '+b.textContent).toLowerCase().includes(t)});const b=l[${k}];if(!b)return null;b.scrollIntoView({block:'nearest'});const r=b.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;const d=document.elementFromPoint(x,y);return {x,y,ok:!!d&&(b.contains(d)||d.contains(b)),d:d&&d.className&&String(d.className).slice(0,80)}})()`);
    if (!p) { rate++; console.log('  PAS DE BOUTON', t); return false; }
    if (!p.ok) rate++, console.log('  COUVERT', t, p.d);
    await tap(p.x, p.y); await dors(350); return true;
  };
  const attendre = async (e, ms = 40000) => { const f = Date.now() + ms; while (Date.now() < f) { if (await js(`!!(${e})`)) return true; await dors(300); } console.log('  ATTENTE DEPASSEE', e.slice(0, 80)); return false; };
  return { cmd, js, photo, clic, tap, attendre, taille, aller, erreurs, manques: () => rate, fermer: async () => { ch.kill('SIGKILL'); await dors(300); try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} } };
}

const { outputFiles } = await build({ entryPoints: [R + 'src/game/athlete/regles.ts'], bundle: true, write: false, format: 'esm', platform: 'node', absWorkingDir: R, tsconfig: R + 'tsconfig.json' });
export const regles = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
/** Une partie deja commencee : mardi 17 h 40, semaine 5, un club, un peu d'argent. */
export function partie(o = {}) {
  const a = regles.nouvelAthlete('NOVA', 'modeste', 'polyvalent', null, { corps: 'f', peau: 'cacao', coiffure: 'braids', cheveux: 'noir', taille: 1.72, couleur: 6 }, o.age || 14);
  Object.assign(a, { evenement: null, vus: ['intro'], semaine: 5, jour: 1, heure: 17 * 60 + 40, faites: ['lundi'], cours: true, club: 'quartier', coach: 'dede', prochaine: 6, seances: 14, reputation: 12, abonnes: 240, argent: 86, benbedollars: 26, departement: '27', aspiration: 'sommet', paliers: 0 }, o);
  a.stats = o.stats || { vitesse: 24, force: 18, technique: 21, endurance: 19 };
  return a;
}
