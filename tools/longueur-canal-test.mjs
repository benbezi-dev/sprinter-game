// LES TROIS SAUTS EN PRODUCTION, ET LEUR 3D — /test a tout, lui aussi.
//
// La longueur, le triple et la hauteur (canal.ts, LONGUEUR_OUVERTE,
// TRIPLE_OUVERT, HAUTEUR_OUVERTE) vivent derriere l'accueil de Jumper
// (Jumper.tsx), charge a la demande derriere SAUTS_OUVERTS : un seul morceau,
// avec les ecrans, les jeux, les rendus et le sable ; la hauteur a le sien. La
// musique des sauts vit dans le moteur (MUSIQUES_SAUTS) et se replie a vide.
//
//   node tools/longueur-canal-test.mjs
//
// Ce harnais verifie que tout part au public, et que ce que l'auteur garde sur
// /test3d/ n'y part pas : les danses et la course d'elan de la carriere (« ne
// sors pas encore les danses, garde-les sur test3d », 23/12/2026).
//
// On bati donc les deux canaux pour de vrai — esbuild ne decoupe pas en
// morceaux et repondrait « c'est la » quoi qu'il arrive. Une trentaine de
// secondes : ce harnais se lance a la main.

import { execFileSync } from 'child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

const batir = (canal, dossier) => {
  rmSync(dossier, { recursive: true, force: true });
  execFileSync('npx', ['vite', 'build', '--outDir', dossier], {
    env: { ...process.env, VITE_CANAL: canal, BASE_PATH: '/' },
    stdio: 'pipe',
  });
  const a = join(dossier, 'assets');
  return existsSync(a) ? readdirSync(a) : [];
};

const dossierProd = join(tmpdir(), 'sprinter-longueur-prod');
const dossierTest = join(tmpdir(), 'sprinter-longueur-test');
const prod = batir('production', dossierProd);
const test = batir('test', dossierTest);

const MORCEAUX = /^(Jumper|Longueur|Hauteur)-.*\.js$/;
const duSaut = f => MORCEAUX.test(f) || /^(fosse|empreinte|gerbe)-.*\.webp$/.test(f);
const texte = (dossier, fichiers) => fichiers.filter(f => f.endsWith('.js'))
  .map(f => readFileSync(join(dossier, 'assets', f), 'utf8')).join('\n');

// La longueur et le triple sont ouverts a tous depuis le 2/12/2026, la hauteur
// et la 3D des trois sauts depuis le 23/12 : ecrans, jeux, sable et musique
// doivent donc PARTIR en production.
titre('LES TROIS SAUTS DANS LE PAQUET PUBLIC');
ok('le morceau de Jumper est emis', prod.some(f => /^Jumper-.*\.js$/.test(f)));
ok('la fosse ratissee est emise', prod.some(f => /^fosse-terre-.*\.webp$/.test(f)));
ok('la gerbe est emise', prod.some(f => /^gerbe-terre-.*\.webp$/.test(f)));
ok('le morceau de la hauteur est emis', prod.some(f => /^Hauteur-.*\.js$/.test(f)));
ok('le sable en relief est emis', prod.some(f => /^empreinte-.*-terre-.*\.webp$/.test(f)));
ok('les gestes du sauteur sont servis', existsSync(join(dossierProd, 'modeles', 'gestes', 'saut.glb')));

// Des mots qui n'existent que dans le jeu du saut : l'epreuve telle que le
// moteur la lit, la cle de la memoire, les finalistes des grands concours.
const OUVERTS = ['la planche et le sable', 'sprinter.longueur.v1', 'Tomas Weit', 'Mike Powell',
                 'sprinter.triple.v1', 'Jonathan Edwards',
                 'sprinter.jumper.epreuve', 'bac à sable de la maternelle',
                 's_race3',
                 'RAMENÉ PARFAIT', 'un bond posé dans le sable', 'MEILLEURS SAUTS'];
// Ce qui n'appartient qu'au jeu de la hauteur : les debuts de cles qu'il
// complete a la volee pour ses verdicts ("haut_cambre_" + note...).
const HAUTEUR = ['"haut_cambre_"', '"haut_jambes_"'];
// La 3D des sauts : le gros plan sur la planche, l'impact, les gestes.
const EN_3D = ['MONSTER KICK', 'BEAST MODE', 'modeles/gestes/saut.glb'];
const MOTS = [...OUVERTS, ...HAUTEUR, ...EN_3D];
// Ce qui reste sur /test3d/ : la roue des danses au sautoir, la carriere.
const FERMES = ['danseDemandee', 'danseOuverte', 'CarriereAthlete'];
const jsProd = texte(dossierProd, prod), jsTest = texte(dossierTest, test);
for (const m of OUVERTS) ok(`« ${m} » present dans le paquet public`, jsProd.includes(m));
for (const m of [...HAUTEUR, ...EN_3D]) ok(`« ${m} » present dans le paquet public`, jsProd.includes(m));
for (const m of FERMES) ok(`« ${m} » absent du paquet public`, !jsProd.includes(m));

titre('ET TOUT EST LA SUR /test');
ok('le morceau de Jumper est emis', test.some(f => MORCEAUX.test(f)), test.filter(duSaut).join(', '));
ok('la fosse ratissee est emise', test.some(f => /^fosse-terre-.*\.webp$/.test(f)));
ok('la gerbe est emise', test.some(f => /^gerbe-terre-.*\.webp$/.test(f)));
ok('les mots du saut y sont, sinon on ne verifierait rien', MOTS.every(m => jsTest.includes(m)),
   MOTS.filter(m => !jsTest.includes(m)).join(', '));

rmSync(dossierProd, { recursive: true, force: true });
rmSync(dossierTest, { recursive: true, force: true });
console.log(e ? `\n${e} echec(s)` : '\nTout passe.');
process.exit(e ? 1 : 0);
