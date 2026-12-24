// LES MUSIQUES DES STADES, POUR LE JEU : des boucles d'etapes.mjs (WAV 48 kHz, 24 bits) aux MP3 de src/assets/stades/
// et a leur table (src/game/musique-stades.json).
//
//   node tools/musique/etapes.mjs <dossier>                         (les six boucles de Sprinter)
//   node tools/musique/etapes.mjs <dossier> --jeu hurdlers          (celles de Hurdlers)
//   node tools/musique/etapes.mjs <dossier> --jeu jumper --mains    (celles de Jumper, avec les mains du public)
//   node tools/musique/etapes-jeu.mjs <dossier>      (les prepare pour le jeu ; demande ffmpeg)
//
// Chaque fichier porte un quart de seconde de sa boucle avant et apres : le silence qu'un MP3 ajoute en tete ne tombe
// jamais dans la couture (meme montage que les accueils, musique-accueil.ts).
import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { TOUS, SR, reglagesDuJeu } from './etapes.mjs';

const MARGE = 0.25, OCTETS = 6, TETE = 44;
const racine = fileURLToPath(new URL('../../', import.meta.url));
const [dossier] = process.argv.slice(2);
if (!dossier) { console.error('usage : node tools/musique/etapes-jeu.mjs <dossier des boucles>'); process.exit(1); }
const sortie = racine + 'src/assets/stades/';
fs.mkdirSync(sortie, { recursive: true });

const table = {};
await Promise.all(Object.entries(TOUS).map(async ([nom, { musique }], i) => {
  const son = fs.readFileSync(`${dossier}/${nom}.wav`).subarray(TETE), n = son.length / OCTETS, m = Math.round(MARGE * SR) * OCTETS;
  const attendu = Math.round(16 * 4 * 60 / reglagesDuJeu(musique).bpm * SR);
  if (n !== attendu) throw new Error(`${nom} : ${n} echantillons, ${attendu} attendus`);
  const brut = Buffer.concat([son.subarray(son.length - m), son, son.subarray(0, m)]);
  const p = promisify(execFile);
  const tache = p('ffmpeg', ['-v', 'error', '-y', '-f', 's24le', '-ar', String(SR), '-ac', '2', '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '192k', `${sortie}${nom}.mp3`]);
  tache.child.stdin.end(brut);
  await tache;
  table[i] = { nom, musique, marge: MARGE, duree: n / SR };
}));
fs.writeFileSync(racine + 'src/game/musique-stades.json', JSON.stringify(Object.keys(table).sort((a, b) => a - b).map(k => table[k]), null, 2) + '\n');
console.log(Object.values(table).map(t => `${t.nom} ${t.musique} ${t.duree.toFixed(3)} s, ${(fs.statSync(`${sortie}${t.nom}.mp3`).size / 1e6).toFixed(2)} Mo`).join('\n'));
