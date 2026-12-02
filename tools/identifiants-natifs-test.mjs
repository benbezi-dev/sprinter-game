// node tools/identifiants-natifs-test.mjs — purge du localStorage de la WebView,
// les identifiants reviennent du stockage natif (Capacitor simulé).
import { build } from 'esbuild';
import assert from 'node:assert/strict';

const natif = new Map();
globalThis.__natif = natif;
const ls = new Map();
globalThis.localStorage = {
  getItem: k => (ls.has(k) ? ls.get(k) : null),
  setItem: (k, v) => ls.set(k, String(v)),
  removeItem: k => ls.delete(k),
};

const faux = {
  name: 'faux-capacitor',
  setup(b) {
    b.onResolve({ filter: /^@capacitor\/(core|preferences)$/ }, a => ({ path: a.path, namespace: 'faux' }));
    b.onLoad({ filter: /.*/, namespace: 'faux' }, a => ({
      contents: a.path.endsWith('core')
        ? 'export const Capacitor = { isNativePlatform: () => true };'
        : `const m = globalThis.__natif; export const Preferences = {
             get: async ({ key }) => ({ value: m.has(key) ? m.get(key) : null }),
             set: async ({ key, value }) => { m.set(key, value); } };`,
    }));
  },
};
const out = await build({ entryPoints: ['src/game/identifiants-natifs.ts'], bundle: true, format: 'esm', write: false, plugins: [faux] });
const mod = await import('data:text/javascript,' + encodeURIComponent(out.outputFiles[0].text));

// 1. Joueur d'avant cette version : le localStorage est recopié dans le natif.
ls.set('sprinter_device_id', 'ABC'); ls.set('sprinter_player_name', 'TOTO'); ls.set('sprinter_recovery_code', 'K7');
await mod.restaurerIdentifiants();
assert.equal(natif.get('sprinter_device_id'), 'ABC');
assert.equal(natif.get('sprinter_recovery_code'), 'K7');
assert.equal(mod.nomRestaure, '');

// 2. Mise à jour : la WebView a tout perdu, et un module a déjà tiré un nouvel identifiant.
ls.clear(); ls.set('sprinter_device_id', 'NOUVEAU');
await mod.restaurerIdentifiants();
assert.equal(ls.get('sprinter_device_id'), 'ABC');
assert.equal(ls.get('sprinter_player_name'), 'TOTO');
assert.equal(ls.get('sprinter_recovery_code'), 'K7');
assert.equal(mod.nomRestaure, 'TOTO');

// 3. Un changement de nom est doublé tout de suite.
mod.doublerIdentifiant('sprinter_player_name', 'TITI');
await new Promise(r => setTimeout(r, 0));
assert.equal(natif.get('sprinter_player_name'), 'TITI');
console.log('identifiants-natifs : OK');
