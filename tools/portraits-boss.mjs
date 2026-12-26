// LES PORTRAITS DES BOSS DE LA LEGENDE, rendus de leur corps du jeu : src/assets/legende/boss/<cle>-buste.webp.
//   npm run dev -- --port 5631        (dans un autre terminal)
//   node tools/portraits-boss.mjs [http://localhost:5631] [boss,boss...]
// A relancer chaque fois qu'un corps de boss change (tools/portraits-boss.html dit pourquoi).
import { writeFileSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const RACINE = new URL('..', import.meta.url).pathname;
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright-core'); } catch { pw = createRequire('/Volumes/MUSIQUE/BENBEZI/tuto-recuperation-compte/package.json')('playwright-core'); }
const base = process.argv[2] || 'http://localhost:5631', seuls = process.argv[3]?.split(',');
// (le nom affiche -> le fichier : la table de legende-commun.ts fait foi)
const src = readFileSync(RACINE + 'src/components/screens/legende-commun.ts', 'utf8');
const imports = new Map([...src.matchAll(/import (\w+) from '@\/assets\/legende\/boss\/([\w-]+\.webp)\?url'/g)].map((m) => [m[1], m[2]]));
const table = [...src.slice(src.indexOf('PORTRAITS')).matchAll(/'([^']+)': (\w+Buste)/g)].map((m) => [m[1], imports.get(m[2])]);
const nav = await pw.chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal'] });
const page = await nav.newPage({ viewport: { width: 900, height: 1000 } });
page.on('pageerror', (e) => { console.error(String(e.stack || e)); process.exit(1); });
await page.goto(base + '/tools/portraits-boss.html');
await page.waitForFunction('window.pret', null, { timeout: 40000 });
for (const [boss, fichier] of table) {
  if (seuls && !seuls.includes(boss)) continue;
  const url = await page.evaluate((b) => window.portrait(b), boss), octets = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(RACINE + 'src/assets/legende/boss/' + fichier, octets);
  console.log(boss.padEnd(16), fichier, Math.round(octets.length / 1024) + ' Ko');
}
await nav.close();
