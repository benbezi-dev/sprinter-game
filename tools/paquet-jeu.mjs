// CE QU'IL FAUT A ESBUILD ET A NODE POUR LIRE LE JEU COMME VITE LE FAIT — commun aux harnais (25/12/2026).
// Chaque son, image ou modele importe par un nouveau fichier du jeu cassait les harnais un par un : la liste vit ici.
import { registerHooks } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Les fichiers servis par leur adresse (`?url`, sons, images, modeles) deviennent vides ; la liste des precharges aussi. */
export const commeVite = {
  loader: Object.fromEntries(['mp3', 'bin', 'glb', 'webp', 'png', 'jpg', 'svg', 'css', 'woff2', 'ktx2', 'wasm'].map(x => ['.' + x, 'empty'])),
  plugins: [{
    name: 'precharge-vide',
    setup(b) {
      b.onResolve({ filter: /^virtual:precharge$/ }, () => ({ path: 'liste', namespace: 'precharge' }));
      b.onLoad({ filter: /.*/, namespace: 'precharge' }, () => ({ contents: 'export default { ordinaire: [], ultra: [] }' }));
    },
  }],
};

/** Node charge les .ts, mais exige l'extension que le jeu n'ecrit pas : `./mp4-duree` devient `./mp4-duree.ts`. */
export function sansExtension() {
  registerHooks({
    resolve(nom, contexte, suite) {
      if (/^\.\.?\//.test(nom) && !/\.\w+$/.test(nom) && contexte.parentURL) {
        const u = new URL(nom + '.ts', contexte.parentURL);
        if (existsSync(fileURLToPath(u))) return suite(u.href, contexte);
      }
      return suite(nom, contexte);
    },
  });
}
