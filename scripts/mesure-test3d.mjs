// BANC DE MESURE DU CANAL TEST3D (perf mobile) — lecture seule, ne publie rien.
//
//   node scripts/mesure-test3d.mjs <url> [--json sortie.json] [--capture image.png] [--courses 2] [--memoire 2] [--detail]
//
// Ouvre le jeu dans Chromium (Playwright, telephone Pixel 5 emule, WebGL par SwiftShader),
// passe la porte du canal de test SANS toucher au serveur (toute requete vers l'API est
// interceptee : /test/entrer repond « ok », le reste 503 — aucune partie ne part au classement),
// court N courses en tapant gauche/droite, et mesure :
//   - la VRAM allouee par le jeu, comptee a la source : chaque texImage2D / texStorage2D /
//     compressedTexImage2D / bufferData / renderbufferStorage est additionne, chaque delete
//     soustrait ; le pic et la valeur finale ; plus le tampon de la toile (couleur+profondeur,
//     x4 echantillons si anticrenelage) ;
//   - la RAM audio decodee : chaque decodeAudioData (duree x frequence x canaux x 4 octets) ;
//   - les <audio>/<video> crees (lus en flux, hors PCM) ;
//   - le reseau : octets par type, reponses >= 400 hors API interceptee ;
//   - les erreurs console et exceptions JS ;
//   - le tas JS (performance.memory, Chromium) et la cadence (images par seconde).
// SwiftShader est un GPU logiciel : la CADENCE mesuree ici ne vaut pas celle d'un telephone,
// seuls les octets (VRAM, PCM, reseau) et le nombre d'appels sont comparables d'une version a l'autre.
import { chromium, devices } from 'playwright';
import { writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const jsonOut = opt('--json', null), capture = opt('--capture', null), nCourses = +opt('--courses', 2), memoire = opt('--memoire', null);
const url = args.filter(a => !a.startsWith('--'))[0];
if (!url) { console.error('usage : mesure-test3d.mjs <url>'); process.exit(1); }

// ---- Compteur injecte dans la page, avant tout script du jeu ----
function sonde() {
  const M = { tex: 0, buf: 0, rb: 0, pic: 0, pcm: 0, decodes: [], medias: 0, texN: 0, bufN: 0 };
  globalThis.__perf = M;
  const total = () => M.tex + M.buf + M.rb;
  const notePic = () => { const t = total(); if (t > M.pic) M.pic = t; };
  // octets par pixel, d'apres le format (WebGL1 format/type, WebGL2 format interne taille)
  const BPP = { 0x1908: 4, 0x1907: 4, 0x1906: 1, 0x1909: 1, 0x190A: 2, 0x8058: 4, 0x8C43: 4, 0x8051: 4, 0x881A: 8, 0x8814: 16,
    0x822F: 4, 0x822E: 2, 0x822D: 2, 0x8229: 1, 0x822B: 2, 0x8C3A: 4, 0x8D62: 2, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4,
    0x8CAD: 8, 0x1902: 4, 0x84F9: 4, 0x8059: 4, 0x8D9F: 4 };
  const TYPE = { 0x1401: 1, 0x1403: 2, 0x1405: 4, 0x1406: 4, 0x8D61: 2, 0x140B: 2, 0x8033: 2, 0x8034: 2, 0x8363: 2, 0x84FA: 4 };
  const COMPOSANTES = { 0x1908: 4, 0x1907: 3, 0x1906: 1, 0x1909: 1, 0x190A: 2, 0x1903: 1, 0x8227: 2, 0x1902: 1, 0x84F9: 1 };
  // formats compresses (octets par bloc 4x4) : S3TC, ETC, ASTC 4x4, BPTC
  const COMPRESSE = { 0x83F0: 8, 0x83F1: 8, 0x83F2: 16, 0x83F3: 16, 0x8C4C: 8, 0x8C4D: 8, 0x8C4E: 16, 0x8C4F: 16, 0x9274: 8, 0x9275: 8, 0x9276: 8, 0x9277: 8, 0x9278: 16, 0x9279: 16,
    0x93B0: 16, 0x93D0: 16, 0x8E8C: 16, 0x8E8D: 16, 0x8E8E: 16, 0x8E8F: 16, 0x8D64: 8, 0x8C00: 8, 0x8C02: 8 };
  function octetsTexImage(ifmt, w, h, fmt, type) {
    if (COMPRESSE[ifmt]) return Math.ceil(w / 4) * Math.ceil(h / 4) * COMPRESSE[ifmt];
    let b = BPP[ifmt];
    if (fmt != null && type != null && (ifmt === 0x1908 || ifmt === 0x1907 || ifmt === 0x1906 || ifmt === 0x1909 || ifmt === 0x190A || ifmt === 0x1902 || ifmt === 0x84F9)) {
      const t = TYPE[type] || 1;
      b = (type === 0x8033 || type === 0x8034 || type === 0x8363 || type === 0x84FA) ? t : (COMPOSANTES[fmt] || 4) * t;
      if (b === 3) b = 4;   // RGB est stocke en RGBA par les pilotes mobiles
    }
    return w * h * (b || 4);
  }
  const taille = new WeakMap();   // objet GL -> Map(cle -> octets)
  M.gros = [];
  function poser(obj, cle, o, champ, info) {
    if (!obj) return;
    if (o >= 1048576 && M.gros.length < 400) M.gros.push({ champ, mo: +(o / 1048576).toFixed(1), info: info || cle });
    let m = taille.get(obj); if (!m) taille.set(obj, m = new Map());
    M[champ] += o - (m.get(cle) || 0); m.set(cle, o); notePic();
  }
  function oter(obj, champ) {
    const m = obj && taille.get(obj); if (!m) return;
    for (const v of m.values()) M[champ] -= v; taille.delete(obj);
  }
  for (const P of [globalThis.WebGLRenderingContext, globalThis.WebGL2RenderingContext]) {
    if (!P) continue;
    const p = P.prototype, o = {};
    for (const k of ['bindTexture', 'activeTexture', 'texImage2D', 'texImage3D', 'texStorage2D', 'texStorage3D', 'compressedTexImage2D',
      'deleteTexture', 'bindBuffer', 'bufferData', 'deleteBuffer', 'bindRenderbuffer', 'renderbufferStorage', 'renderbufferStorageMultisample',
      'deleteRenderbuffer', 'generateMipmap', 'createTexture', 'createBuffer']) o[k] = p[k];
    const etat = new WeakMap();
    const E = gl => { let e = etat.get(gl); if (!e) etat.set(gl, e = { unite: 0, tex: {}, buf: {}, rb: null }); return e; };
    const lie = (gl, cible) => E(gl).tex[E(gl).unite + ':' + (cible >= 0x8515 && cible <= 0x851A ? 0x8513 : cible)];
    p.activeTexture = function (u) { E(this).unite = u; return o.activeTexture.call(this, u); };
    p.bindTexture = function (c, t) { E(this).tex[E(this).unite + ':' + c] = t; return o.bindTexture.call(this, c, t); };
    p.createTexture = function () { M.texN++; return o.createTexture.call(this); };
    p.createBuffer = function () { M.bufN++; return o.createBuffer.call(this); };
    p.texImage2D = function (...a) {
      try {
        let w, h, fmt, type;
        if (a.length === 6) { const s = a[5]; w = s.videoWidth || s.naturalWidth || s.displayWidth || s.width; h = s.videoHeight || s.naturalHeight || s.displayHeight || s.height; fmt = a[3]; type = a[4]; }
        else { w = a[3]; h = a[4]; fmt = a[6]; type = a[7]; }
        if (w && h) poser(lie(this, a[0]), a[0] + '/' + a[1], octetsTexImage(a[2], w, h, fmt, type), 'tex', `texImage ${w}x${h} niv=${a[1]} f=0x${a[2].toString(16)}`);
      } catch { /* la mesure ne doit jamais casser le jeu */ }
      return o.texImage2D.apply(this, a);
    };
    if (o.texImage3D) p.texImage3D = function (...a) {
      try { poser(lie(this, a[0]), a[0] + '/' + a[1], octetsTexImage(a[2], a[3], a[4], a[7], a[8]) * a[5], 'tex'); } catch { }
      return o.texImage3D.apply(this, a);
    };
    if (o.texStorage2D) p.texStorage2D = function (c, niveaux, ifmt, w, h) {
      try { let s = 0, x = w, y = h; for (let i = 0; i < niveaux; i++) { s += octetsTexImage(ifmt, x, y); x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); }
        poser(lie(this, c), 'stockage', s * (c === 0x8513 ? 6 : 1), 'tex', `storage ${w}x${h} niv=${niveaux} f=0x${ifmt.toString(16)}${c === 0x8513 ? ' cube' : ''}`); } catch { }
      return o.texStorage2D.call(this, c, niveaux, ifmt, w, h);
    };
    if (o.texStorage3D) p.texStorage3D = function (c, niveaux, ifmt, w, h, d) {
      try { let s = 0, x = w, y = h; for (let i = 0; i < niveaux; i++) { s += octetsTexImage(ifmt, x, y); x = Math.max(1, x >> 1); y = Math.max(1, y >> 1); }
        poser(lie(this, c), 'stockage', s * d, 'tex'); } catch { }
      return o.texStorage3D.call(this, c, niveaux, ifmt, w, h, d);
    };
    p.compressedTexImage2D = function (...a) {
      try { const d = a[a.length - 1]; const n = typeof d === 'number' ? octetsTexImage(a[2], a[3], a[4]) : (d && d.byteLength) || octetsTexImage(a[2], a[3], a[4]);
        poser(lie(this, a[0]), a[0] + '/' + a[1], n, 'tex', `compressed ${a[3]}x${a[4]} niv=${a[1]} f=0x${a[2].toString(16)}`); } catch { }
      return o.compressedTexImage2D.apply(this, a);
    };
    p.generateMipmap = function (c) {
      try { const t = lie(this, c), m = t && taille.get(t); const base = m && m.get(c + '/0'); if (base) poser(t, c + '/mips', Math.round(base / 3), 'tex'); } catch { }
      return o.generateMipmap.call(this, c);
    };
    p.deleteTexture = function (t) { oter(t, 'tex'); return o.deleteTexture.call(this, t); };
    p.bindBuffer = function (c, b) { E(this).buf[c] = b; return o.bindBuffer.call(this, c, b); };
    p.bufferData = function (c, d, ...r) {
      try { poser(E(this).buf[c], 'data', typeof d === 'number' ? d : (d && d.byteLength) || 0, 'buf'); } catch { }
      return o.bufferData.call(this, c, d, ...r);
    };
    p.deleteBuffer = function (b) { oter(b, 'buf'); return o.deleteBuffer.call(this, b); };
    p.bindRenderbuffer = function (c, r) { E(this).rb = r; return o.bindRenderbuffer.call(this, c, r); };
    p.renderbufferStorage = function (c, f, w, h) { try { poser(E(this).rb, 's', w * h * (BPP[f] || 4), 'rb', `rb ${w}x${h} f=0x${f.toString(16)}`); } catch { } return o.renderbufferStorage.call(this, c, f, w, h); };
    if (o.renderbufferStorageMultisample) p.renderbufferStorageMultisample = function (c, n, f, w, h) {
      try { poser(E(this).rb, 's', w * h * (BPP[f] || 4) * Math.max(1, n), 'rb', `rbMS ${w}x${h} x${n} f=0x${f.toString(16)}`); } catch { } return o.renderbufferStorageMultisample.call(this, c, n, f, w, h);
    };
    p.deleteRenderbuffer = function (r) { oter(r, 'rb'); return o.deleteRenderbuffer.call(this, r); };
  }
  // la toile elle-meme (tampon par defaut) : couleur + profondeur/stencil, x echantillons
  M.toile = () => {
    let s = 0;
    for (const c of document.querySelectorAll('canvas')) {
      const gl = c.__gl; if (!gl) continue;
      const a = gl.getContextAttributes() || {};
      s += c.width * c.height * (4 + (a.depth || a.stencil ? 4 : 0)) * (a.antialias ? 5 : 1);   // MSAA x4 + resolution
    }
    return s;
  };
  const gc = HTMLCanvasElement.prototype.getContext;
  // les toiles 2D vivantes : leurs pixels (largeur x hauteur x 4) ne sont ni dans le tas JS ni dans la VRAM comptee
  const toiles2d = [];
  HTMLCanvasElement.prototype.getContext = function (t, ...r) {
    const x = gc.call(this, t, ...r);
    if (x && /webgl/.test(t)) this.__gl = x;
    if (x && t === '2d' && !this.__2d) { this.__2d = 1; toiles2d.push(new WeakRef(this)); }
    return x;
  };
  M.toiles2d = () => {
    let n = 0, o = 0; const tailles = {};
    for (const w of toiles2d) { const c = w.deref(); if (!c || !c.width || !c.height) continue; n++; const b = c.width * c.height * 4; o += b; const k = c.width + 'x' + c.height + (c.isConnected ? ' (DOM)' : ''); tailles[k] = (tailles[k] || 0) + 1; }
    return { n, o, gros: Object.entries(tailles).map(([k, v]) => [k, v, +(v * k.split(/[x ]/).slice(0, 2).reduce((a, b) => a * b, 4) / 1048576).toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 12) };
  };
  // l'audio decode : ce que decodeAudioData garde en PCM float32
  for (const C of [globalThis.AudioContext, globalThis.webkitAudioContext, globalThis.OfflineAudioContext]) {
    if (!C) continue;
    const d = C.prototype.decodeAudioData;
    C.prototype.decodeAudioData = function (buf, ok, ko) {
      const n = buf && buf.byteLength;
      const pr = d.call(this, buf, b => { note(b); ok && ok(b); }, ko);
      function note(b) { if (!b || b.__compte) return; b.__compte = 1; const o = b.length * b.numberOfChannels * 4; M.pcm += o; M.decodes.push({ s: +b.duration.toFixed(2), hz: b.sampleRate, c: b.numberOfChannels, mo: +(o / 1048576).toFixed(2), src: n }); }
      return pr && pr.then ? pr.then(b => { note(b); return b; }) : pr;
    };
  }
  const ce = Document.prototype.createElement;
  Document.prototype.createElement = function (t, ...r) { if (/^(audio|video)$/i.test(t)) M.medias++; return ce.call(this, t, ...r); };
  const A = globalThis.Audio;
  if (A) globalThis.Audio = function (...a) { M.medias++; return new A(...a); };
  // la cadence : intervalles entre images
  M.images = [];
  const raf = globalThis.requestAnimationFrame;
  let prec = 0;
  globalThis.requestAnimationFrame = function (f) {
    return raf.call(this, t => { if (prec && t !== prec) { if (M.images.length < 20000) M.images.push(t - prec); } prec = t; f(t); });
  };
}

const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ ...devices['Pixel 5'] });
await ctx.route(/workers\.dev|firebaseio|googleapis|google-analytics|doubleclick|googlesyndication/, r => {
  if (r.request().url().endsWith('/test/entrer')) return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"nom":"perf"}' });
  return r.fulfill({ status: 503, body: '' });
});
const p = await ctx.newPage();
await p.addInitScript(() => { try { localStorage.setItem('sprinter_acces_test', 'PERF'); } catch { } });
await p.addInitScript(sonde);
// --memoire 2 : un telephone qui annonce 2 Go (navigator.deviceMemory, Chromium)
if (memoire) await p.addInitScript(go => { Object.defineProperty(Navigator.prototype, 'deviceMemory', { get: () => go, configurable: true }); }, +memoire);
const erreurs = [], echecs = [], reseau = {};
p.on('console', m => { if (m.type() === 'error' && !/status of 503/.test(m.text())) erreurs.push(m.text().slice(0, 200)); });
p.on('pageerror', e => erreurs.push('EXCEPTION ' + String(e.message).slice(0, 200)));
p.on('requestfailed', r => { if (!/workers\.dev|google|firebase|doubleclick/.test(r.url()) && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) echecs.push(r.url() + ' ' + r.failure()?.errorText); });
p.on('response', async r => {
  const u = r.url();
  if (/workers\.dev|google|firebase|doubleclick/.test(u)) return;
  if (r.status() >= 400) echecs.push(r.status() + ' ' + u);
  const ext = (u.split('?')[0].match(/\.([a-z0-9]+)$/i) || [, 'autre'])[1].toLowerCase();
  let n = +(r.headers()['content-length'] || 0);
  if (!n) { try { n = (await r.body()).length; } catch { } }
  reseau[ext] = reseau[ext] || { n: 0, o: 0 }; reseau[ext].n++; reseau[ext].o += n;
});

const lire = async etape => {
  const m = await p.evaluate(() => {
    const M = globalThis.__perf, h = performance.memory;
    const im = M.images.splice(0).sort((a, b) => a - b);
    const t2 = M.toiles2d();
    return { t2n: t2.n, t2: t2.o, t2gros: t2.gros, tex: M.tex, buf: M.buf, rb: M.rb, pic: M.pic, toile: M.toile(), pcm: M.pcm, medias: M.medias, texN: M.texN, bufN: M.bufN,
      tas: h ? h.usedJSHeapSize : 0, images: im.length, medianeMs: im[im.length >> 1] || 0, p95Ms: im[Math.floor(im.length * 0.95)] || 0,
      palier: globalThis.__palier3d ? globalThis.__palier3d() : null };
  });
  m.etape = etape;
  return m;
};
const Mo = n => (n / 1048576).toFixed(1);
const etapes = [];
await p.goto(url, { waitUntil: 'load' });
await p.waitForTimeout(9000);
etapes.push(await lire('accueil'));
const { width: W, height: H } = p.viewportSize();
for (let c = 0; c < nCourses; c++) {
  // attendre le coup de feu, puis gauche/droite pendant ~14 s (le 60 m en salle)
  await p.waitForTimeout(3500);
  const t0 = Date.now();
  let g = true;
  while (Date.now() - t0 < 14000) {
    await p.touchscreen.tap(g ? W * 0.2 : W * 0.8, H * 0.75);
    g = !g;
    await p.waitForTimeout(70);
  }
  await p.waitForTimeout(5000);
  etapes.push(await lire('course ' + (c + 1)));
  if (capture && c === 0) await p.screenshot({ path: capture });
  // vers la course suivante : le premier bouton qui relance
  const relance = p.getByRole('button', { name: /rejouer|recommencer|play again|again|retry|encore|suivant|next|continuer|continue/i }).first();
  try { await relance.click({ timeout: 3000 }); } catch { try { await p.touchscreen.tap(W / 2, H * 0.85); } catch { } }
  await p.waitForTimeout(3000);
}
const fin = await p.evaluate(() => ({ gros: globalThis.__perf.gros, decodes: globalThis.__perf.decodes, texte: document.body.innerText.slice(0, 300) }));
await b.close();

const pic = Math.max(...etapes.map(e => e.pic));
const resultat = { url, etapes, picVRAM: pic, toile: Math.max(...etapes.map(e => e.toile)), decodes: fin.decodes, reseau, echecs, erreurs };
console.log('etape        VRAM tex  VRAM buf  rb    toile  pic    PCM    medias tas JS  toiles2D  images med/p95 ms palier');
for (const e of etapes) console.log(`${e.etape.padEnd(12)} ${Mo(e.tex).padStart(7)}  ${Mo(e.buf).padStart(7)}  ${Mo(e.rb).padStart(5)} ${Mo(e.toile).padStart(6)} ${Mo(e.pic).padStart(6)} ${Mo(e.pcm).padStart(6)}  ${String(e.medias).padStart(4)}  ${Mo(e.tas).padStart(6)}  ${Mo(e.t2).padStart(5)}/${String(e.t2n).padStart(3)}  ${String(e.images).padStart(5)} ${e.medianeMs.toFixed(1)}/${e.p95Ms.toFixed(1)}  ${e.palier}`);
console.log('toiles 2D vivantes (dernier releve) :', JSON.stringify(etapes[etapes.length - 1].t2gros));
const totalNet = Object.values(reseau).reduce((s, r) => s + r.o, 0);
console.log('reseau', Mo(totalNet), 'Mo :', Object.entries(reseau).sort((a, b) => b[1].o - a[1].o).map(([k, v]) => `${k} ${v.n}x ${Mo(v.o)}Mo`).join(', '));
console.log('decodeAudioData :', fin.decodes.length, 'buffers,', Mo(fin.decodes.reduce((s, d) => s + d.mo * 1048576, 0)), 'Mo PCM ; plus longs :', JSON.stringify(fin.decodes.sort((a, b) => b.s - a.s).slice(0, 5)));
console.log('echecs (>=400 / reseau) :', echecs.length, echecs.slice(0, 10));
console.log('erreurs console :', erreurs.length, erreurs.slice(0, 10));
if (args.includes('--detail')) { const g = new Map(); for (const x of fin.gros) { const k = x.info; const v = g.get(k) || { n: 0, mo: 0 }; v.n++; v.mo += x.mo; g.set(k, v); }
  console.log('allocations >= 1 Mo (cumul, y compris reallocations) :'); for (const [k, v] of [...g].sort((a, b) => b[1].mo - a[1].mo).slice(0, 40)) console.log(`  ${v.mo.toFixed(1).padStart(7)} Mo  ${v.n}x  ${k}`); }
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(resultat, null, 1));
