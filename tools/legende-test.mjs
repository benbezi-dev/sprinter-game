// LA CARRIERE LEGENDE — la regle des 10 (30 avant le 21/12), le tirage, et le canal.
//
// Trois choses a tenir, et chacune s'est deja vue casser ailleurs dans le jeu :
//
//   1. LE COMPTE. 10 carrieres gagnees jusqu'au bout, toutes epreuves
//      confondues, et rien d'autre ne les compte. Un compte qui deraille sur
//      une valeur pourrie du localStorage ouvrirait la Legende a tout le
//      monde, ou la fermerait a qui l'a meritee.
//   2. LE TIRAGE. Une fois par carriere ; une etape recommencee garde son lieu.
//   3. LE CANAL. La Legende s'ouvre au public avec la 1.0.43 (25/12/2026) :
//      ses decors partent en production avec elle
//      (vite.config.ts, HORS_PRODUCTION) : les deux gestes vont ensemble, et
//      les portes du canal de test restent fermees. Comme pour les autres harnais de canal
//      (molosse-canal-test.mjs), ce qui compte n'est pas ce que dit la source,
//      mais ce qui ARRIVE dans le paquet du joueur.
//
//   node tools/legende-test.mjs

import { build } from 'esbuild';
import { mkdtempSync, writeFileSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

const src = f => join(process.cwd(), 'src/game', f);

// L'ALLURE DE LA LEGENDE (stades.ts, ALLURES) : la sienne, celle de Test 3D, et non celle du reste du jeu public.
const moteur = readFileSync(src('sprinter-core.js'), 'utf8');
const lire = (table, d) => Number((moteur.match(new RegExp(`const ${table} = \\{[^}]*'${d}':\\s*([\\d.]+)`)) || [])[1]);
const DISTANCES = ['100', '200', '400'];
const allures = Object.fromEntries(DISTANCES.map(d => [d, (readFileSync(src('legende/stades.ts'), 'utf8')
  .match(new RegExp(`'${d}': \\{ joueur: ([\\d.]+), adversaires: ([\\d.]+) \\}`)) || []).slice(1).map(Number)]));
const CONVERSION = Object.fromEntries(DISTANCES.map(d => [d, allures[d][1]]));
const RECORD = Object.fromEntries(DISTANCES.map(d => [d, lire('RECORDS_DU_MONDE', d)]));
if (!DISTANCES.every(d => CONVERSION[d] > 1 && RECORD[d] > 9)) { console.error('ALLURES (legende/stades.ts) ou RECORDS_DU_MONDE (sprinter-core.js) introuvable'); process.exit(1); }
// Le meilleur ZEZE de chaque distance en 3D, la finale de la carriere classique (PLATEAUX_3D, sprinter-app.js).
const ZEZE = Object.fromEntries(DISTANCES.map(d => [d, Number((readFileSync(src('sprinter-app.js'), 'utf8')
  .match(new RegExp(`'${d}':\\s*\\[(?:\\[[^\\]]*\\],?\\s*){5}\\[([\\d.]+)`)) || [])[1])]));

// Le moteur (game/engine.ts) ne se charge pas sous Node — il attend le
// navigateur et les modules virtuels de Vite. Ce qui l'importe pour l'appeler
// en course (entrees.ts, legende.ts) le recoit donc en doublure ici.
const doublureDuMoteur = {
  name: 'doublure-moteur',
  setup(b) {
    b.onResolve({ filter: /(^|\/)engine$/ }, () => ({ path: 'engine', namespace: 'doublure' }));
    b.onLoad({ filter: /^engine$/, namespace: 'doublure' }, () => ({
      contents: `export const SprinterApp = { G: {} };`, loader: 'js',
    }));
    // ...et les fichiers que Vite sert par leur adresse (`?url`, les corps
    // des boss) : une adresse de banc, telle que Vite la rendrait.
    b.onResolve({ filter: /\?url$/ }, a => ({ path: '/' + a.path.replace(/^@\//, 'src/').replace(/\?url$/, ''), namespace: 'doublure-url' }));
    b.onLoad({ filter: /.*/, namespace: 'doublure-url' }, a => ({ contents: `export default ${JSON.stringify(a.path)};`, loader: 'js' }));
  },
};

async function paquet(nom, lignes, canal = 'test') {
  const dossier = mkdtempSync(join(tmpdir(), `sprinter-legende-${nom}-`));
  const entree = join(dossier, 'entree.ts');
  const sortie = join(dossier, 'paquet.mjs');
  writeFileSync(entree, lignes.join('\n'));
  await build({
    entryPoints: [entree], outfile: sortie, bundle: true, plugins: [doublureDuMoteur],
    format: 'esm', platform: 'node', logLevel: 'silent',
    define: {
      'import.meta.env.VITE_CANAL': JSON.stringify(canal),
      'import.meta.env.BASE_URL': '"/"',
      'import.meta.env.VITE_ENVELOPPE': 'undefined',
    },
  });
  return { M: await import(sortie), texte: readFileSync(sortie, 'utf8') };
}

/* ------------------------------------------------ un localStorage de banc */

const memoire = new Map();
globalThis.localStorage = {
  getItem: k => (memoire.has(k) ? memoire.get(k) : null),
  setItem: (k, v) => { memoire.set(k, String(v)); },
  removeItem: k => { memoire.delete(k); },
  clear: () => memoire.clear(),
};

/* --------------------------------------------------------------- le compte */

titre('LE COMPTE DES CARRIERES GAGNEES');

const { M: C } = await paquet('compte', [`export * from '${src('legende/compte.ts')}';`]);
const CLE = 'sprinter_carrieres_gagnees_v1';

ok('le seuil est 10', C.CARRIERES_REQUISES === 10);
ok('un appareil neuf part de zero', C.carrieresGagnees() === 0 && C.legendeMeritee() === false);

C.compterCarriere('100', 1000);
C.compterCarriere('200', 2000);
C.compterCarriere('100', 3000);
const c = C.lireCompte();
ok('toutes epreuves confondues', c.total === 3, `total=${c.total}`);
ok('et par epreuve', c.par['100'] === 2 && c.par['200'] === 1, JSON.stringify(c.par));
ok('la premiere et la derniere sont datees', c.premiere === 1000 && c.derniere === 3000);

for (let i = 0; i < 6; i++) C.compterCarriere('110h');
ok('a 9 la Legende reste fermee', C.carrieresGagnees() === 9 && !C.legendeMeritee());
C.compterCarriere('400');
ok('a 10 elle s ouvre', C.carrieresGagnees() === 10 && C.legendeMeritee());

titre('UN COMPTE POURRI NE S OUVRE PAS TOUT SEUL');

for (const [nom, brut] of [
  ['du texte', 'n importe quoi'],
  ['un total en chaine', '{"total":"999"}'],
  ['un total negatif', '{"total":-5}'],
  ['un total infini', '{"total":1e999}'],
  ['null', 'null'],
  ['un tableau', '[1,2,3]'],
]) {
  memoire.set(CLE, brut);
  ok(`${nom} vaut zero`, C.carrieresGagnees() === 0 && !C.legendeMeritee(), `lu ${C.carrieresGagnees()}`);
}
memoire.set(CLE, '{"total":12.9,"par":{"100":"3","200":4}}');
const p = C.lireCompte();
ok('un total a virgule est arrondi en dessous', p.total === 12);
ok('une epreuve mal ecrite est ignoree, pas le reste', p.par['100'] === undefined && p.par['200'] === 4,
   JSON.stringify(p.par));

const vraiSet = globalThis.localStorage.setItem;
globalThis.localStorage.setItem = () => { throw new Error('plein'); };
memoire.delete(CLE);
let sansEcrire;
try { sansEcrire = C.compterCarriere('100'); } catch { sansEcrire = null; }
ok('un appareil qui refuse d ecrire ne fait pas tomber la course', sansEcrire && sansEcrire.total === 1);
globalThis.localStorage.setItem = vraiSet;

/* ------------------------------------------------ les carrieres d'avant */

titre('LES CARRIERES D AVANT LE COMPTE : UN MINIMUM, CHERCHE UNE FOIS');

memoire.clear();
const plusRapide = e => ({ '100': 8.75, '200': 17.75, '400': 36.70 })[e] ?? null;
memoire.set('sprinter_web_v1', JSON.stringify({ runs: { '100': [60.1, 61.2, 63.0], '200': [130.5], '400': [] } }));
ok('chaque meilleur parcours garde est une carriere', C.estimerLesCarrieresDAvant(plusRapide) === 4,
   `${C.estimerLesCarrieresDAvant(plusRapide)}`);
const h = [
  { r: '100', t: 8.70, m: 'campaign', l: 5 },   // sous le plus rapide des ZEZE : gagnee
  { r: '100', t: 8.70, m: 'campaign', l: 5 },
  { r: '100', t: 8.70, m: 'campaign', l: 5 },
  { r: '200', t: 17.70, m: 'campaign', l: 5 },
  { r: '100', t: 8.70, m: 'campaign', l: 5 },
  { r: '100', t: 8.80, m: 'campaign', l: 5 },   // dans la fourchette : on ne sait pas
  { r: '100', t: 8.50, m: 'oneshot', l: 5 },    // pas une carriere
  { r: '100', t: 8.50, m: 'campaign', l: 4 },   // pas la sixieme etape
  { r: '110h', t: 12.0, m: 'campaign', l: 5 },  // epreuve sans fourchette connue
];
memoire.set('sprinter_history', JSON.stringify(h));
ok('la plus haute des deux traces, pas leur somme (elles se recouvrent)',
   C.estimerLesCarrieresDAvant(plusRapide) === 5, `${C.estimerLesCarrieresDAvant(plusRapide)}`);
ok('une sauvegarde illisible ne casse rien', (() => {
  memoire.set('sprinter_web_v1', '{pas du json'); const n = C.estimerLesCarrieresDAvant(plusRapide);
  memoire.set('sprinter_web_v1', JSON.stringify({ runs: { '100': [60.1, 61.2, 63.0], '200': [130.5] } }));
  return n === 5;
})());
ok('avant la recherche, rien n est retrouve', C.lireCompte().avant === null && C.carrieresGagnees() === 0);
C.compterCarriere('100', 5000);
ok('une carriere comptee avant la recherche...', C.carrieresGagnees() === 1);
ok('...est retiree de ce qu on retrouve (pas de double compte)', C.poserLesCarrieresDAvant(plusRapide) === 4);
ok('le total = comptees + retrouvees', C.carrieresGagnees() === 5 && C.lireCompte().avant === 4);
ok('on ne cherche qu une fois', C.poserLesCarrieresDAvant(plusRapide) === 0 && C.carrieresGagnees() === 5);
C.compterCarriere('200', 6000);
ok('les suivantes s ajoutent, les retrouvees restent', C.carrieresGagnees() === 6 && C.lireCompte().avant === 4);
memoire.set(CLE, JSON.stringify({ total: 3, par: { '100': 3 }, premiere: 1, derniere: 2, avant: 7 }));
ok('7 retrouvees + 3 comptees : la Legende est ouverte', C.carrieresGagnees() === 10 && C.legendeMeritee());
memoire.clear();

/* -------------------------------------------------------------- le tirage */

titre('LE TIRAGE, UNE FOIS PAR CARRIERE');

const { M: T } = await paquet('tirage', [
  `export * from '${src('legende/tirage.ts')}';`,
  `export { ETAPES, DEPART } from '${src('legende/etapes.ts')}';`,
]);

ok('six etapes', T.ETAPES.length === 6);
ok('les transports de la consigne',
   T.ETAPES.map(x => x.transport).join(',') === 'velo,voiture,car,avion,fusee,fusee',
   T.ETAPES.map(x => x.transport).join(','));
ok('le regional se tire entre Kyoto, Kingston, Izmir',
   T.ETAPES[1].lieux.map(l => l.cle).join(',') === 'kyoto,kingston,izmir');
ok('le national se tire entre Espagne, Maroc, Nigeria',
   T.ETAPES[2].lieux.map(l => l.drapeau).join(',') === 'es,ma,ng');
ok('l Olympe a quatre maitres : Hermes, Sun Wukong, Anansi, Inti',
   T.ETAPES[4].lieux.map(l => l.boss).join(',') === 'Hermès,Sun Wukong,Anansi,Inti');
ok('le mondial entre Paris, New York, Londres',
   T.ETAPES[3].lieux.map(l => l.cle).join(',') === 'paris,newyork,londres');
ok('chaque lieu a son boss et six autres couloirs',
   T.ETAPES.every(x => x.lieux.every(l => l.boss && l.plateau.length === 6)));
ok('la piste du national est celle du jeu de base (theme day)',
   T.ETAPES[2].lieux.every(l => l.theme === 'day'));
ok('la piste du mondial est bleue (theme mondiaux)',
   T.ETAPES[3].lieux.every(l => l.theme === 'mondiaux'));
ok('la premiere etape est a San-Pedro', T.ETAPES[0].lieux[0].pays.startsWith('San-Pédro'));

const vus = new Set();
for (let i = 0; i < 20000; i++) {
  const t = T.tirer();
  vus.add(`${t[1]}-${t[2]}-${t[3]}-${t[4]}`);
  if (t.some((v, k) => v < 0 || v >= T.ETAPES[k].lieux.length)) { ok('un tirage hors des lieux', false, t.join(',')); break; }
}
ok('les 108 combinaisons regional x national x mondial x Olympe sortent', vus.size === 108, `${vus.size} vues`);
ok('un alea a 0,9999 reste dans les lieux', T.tirer(() => 0.99999).every((v, k) => v < T.ETAPES[k].lieux.length));
ok('un alea a 1 aussi (Math.random ne le rend jamais, un autre si)',
   T.tirer(() => 1).every((v, k) => v < T.ETAPES[k].lieux.length));
const t0 = T.tirer(() => 0.5);
ok('un lieu se relit tel que tire', T.lieuDe(t0, 1).cle === 'kingston' && T.lieuDe(t0, 2).cle === 'casablanca'
   && T.lieuDe(t0, 3).cle === 'newyork', `${T.lieuDe(t0, 1).cle} ${T.lieuDe(t0, 2).cle} ${T.lieuDe(t0, 3).cle}`);

/* -------------------------------------------------------------- les stades */

titre('LES STADES : LE BOSS EST LE PLUS RAPIDE, A COTE DU JOUEUR');

const { M: S } = await paquet('stades', [
  `export { stadeDe, DIFFICULTE } from '${src('legende/stades.ts')}';`,
  `export { ETAPES } from '${src('legende/etapes.ts')}';`,
]);
ok('trois distances, une difficulte par etape', Object.keys(S.DIFFICULTE).join() === DISTANCES.join()
   && DISTANCES.every(d => S.DIFFICULTE[d].length === 6));
// La cadence (appuis par seconde, depart et transition parfaits) qui fait ce chrono, mesuree sur CE moteur — la meme
// mesure que tools/records-du-monde-test.mjs.
await import(src('sprinter-core.js'));
const K = globalThis.SprinterCore;
function parfait(cle, f) {
  const race = K.RACES[cle], T = new K.Track(race), dt = 1 / 240;
  const p = new K.Runner('TOI', 3, { isPlayer: true, maxSpeed: race.maxSpeed, best: race.best, total: T.total,
    record: K.RECORDS_DU_MONDE[cle], allure: allures[cle][0] });
  p.cadenceLancee = true;
  let t = 0, prochain = 0.12, cote = 0;
  while (!p.finished && t < 120) {
    while (t >= prochain) { p.press(cote ? 'R' : 'L', prochain); cote ^= 1; prochain += p.d < 7 ? 1 / (f * 0.7) : 1 / f; }
    p.stepPlayer(dt, t); t += dt;
  }
  return p.finishTime;
}
function cadencePour(cle, chrono) {
  let a = 5, b = 60;
  if (parfait(cle, b) > chrono) return Infinity;
  for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (parfait(cle, m) > chrono) a = m; else b = m; }
  return b;
}
const CHRONOS = { '100': '10.51 10.39 10.28 10.16 10.04 9.84', '200': '20.44 20.28 20.14 20.01 19.89 19.65',
                  '400': '45.56 45.38 45.22 45.08 44.90 44.50' };
const EFFORT = { '100': [12, 22], '200': [11, 19], '400': [9, 13] };
for (const d of DISTANCES) {
  const D = S.DIFFICULTE[d], en3D = x => x * CONVERSION[d];
  ok(`${d} m : chaque boss plus rapide que le precedent`, D.every((x, i) => i === 0 || x.boss < D[i - 1].boss));
  ok(`${d} m : le boss court sous le plateau de son etape`, D.every(x => x.boss < x.plateau[0] && x.plateau[0] < x.plateau[1]));
  // LES CHRONOS DE TEST 3D (l'auteur, 25/12/2026), et L'EFFORT qui va avec : joueur et adversaires a la meme allure, un
  // joueur reel doit pouvoir battre chaque boss (ALLURES, stades.ts).
  ok(`${d} m : les chronos de Test 3D`, D.map(x => en3D(x.boss).toFixed(2)).join(' ') === CHRONOS[d], D.map(x => en3D(x.boss).toFixed(2)).join(' '));
  const effort = D.map(x => cadencePour(d, en3D(x.boss)));
  ok(`${d} m : la premiere etape sous la finale ZEZE`, ZEZE[d] > 0 && en3D(D[0].boss) > ZEZE[d], `${en3D(D[0].boss).toFixed(2)} / ZEZE ${ZEZE[d]}`);
  ok(`${d} m : chaque boss demande plus que le precedent`, effort.every((f, i) => i === 0 || f > effort[i - 1]), effort.map(f => f.toFixed(1)).join(' '));
  ok(`${d} m : l effort regle par l auteur (${EFFORT[d].join(' a ')} appuis/s), et tous battables`,
     Math.abs(effort[0] - EFFORT[d][0]) < 1 && Math.abs(effort[5] - EFFORT[d][1]) < 1, effort.map(f => f.toFixed(1)).join(' '));
  ok(`${d} m : personne sous le record du monde`, D.every(x => en3D(x.boss) > RECORD[d]));
}
const tous = S.ETAPES.flatMap((e, rang) => e.lieux.map(l => ({ l, rang, s: S.stadeDe(l, rang) })));
ok('quinze lieux', tous.length === 15, `${tous.length}`);
ok('le boss est 4e de la liste : couloir 5, a droite du joueur (couloir 4)',
   tous.every(({ l, s }) => s.names[3] === l.boss && s.names.length === 7));
ok('son chrono est fixe (cibles) et vaut celui de l etape',
   tous.every(({ l, s, rang }) => DISTANCES.every(d => s.cibles[d][l.boss] === S.DIFFICULTE[d][rang].boss)));
ok('...et chaque distance a son plateau', tous.every(({ s, rang }) => DISTANCES.every(d => s.plateau[d] === S.DIFFICULTE[d][rang].plateau)));
ok('aucun stade de la Legende n est ouvert au public ni choisissable',
   tous.every(({ s }) => s.ouvert === false && s.reserve === true && s.legende === true && s.horsSerie === true));
ok('les clefs des stades sont uniques', new Set(tous.map(({ s }) => s.cle)).size === tous.length);

/* ------------------------------------------------- les entrees des boss */

titre('CHAQUE BOSS A SON ENTREE, SA PRESENTATION ET SA REPLIQUE');

const { M: En } = await paquet('entrees', [
  `export { ENTREES, dureeDeLEntree } from '${src('legende/entrees.ts')}';`,
  `export { ETAPES } from '${src('legende/etapes.ts')}';`,
]);
const lieux = En.ETAPES.flatMap(e => e.lieux);
ok('quinze entrees, une par boss', En.ENTREES.length === 15 && new Set(lieux.map(l => l.entree)).size === 15,
   En.ENTREES.join(','));
ok('chaque boss joue une entree qui existe', lieux.every(l => En.ENTREES.includes(l.entree)),
   lieux.filter(l => !En.ENTREES.includes(l.entree)).map(l => l.boss).join(','));
ok('aucune entree ne retient le decompte plus de 8 s', En.ENTREES.every(c => En.dureeDeLEntree(c) > 3 && En.dureeDeLEntree(c) <= 8));
ok('chaque boss a sa bio en francais et en anglais', lieux.every(l => l.bio[0].length > 20 && l.bio[1].length > 20));
ok('chaque replique tient dans la bulle (2 lignes, ~32 caracteres)',
   lieux.every(l => (l.replique.vo || l.replique.fr).length <= 32 && (l.replique.vo || l.replique.en).length <= 32),
   lieux.filter(l => (l.replique.vo || l.replique.fr).length > 32).map(l => l.boss).join(','));
ok('une replique en langue etrangere a sa traduction', lieux.every(l => !l.replique.vo || (l.replique.fr && l.replique.en)));

/* ------------------------------------- le deroule : chrono, essai, reprise */

titre('L AFFICHE ANNONCE LE CHRONO QUE LE BOSS COURT VRAIMENT');

const deroule = nom => paquet(nom, [
  `export * from '${src('legende/legende.ts')}';`,
  `export { SprinterApp } from '${src('engine')}';`,
  `export { DIFFICULTE } from '${src('legende/stades.ts')}';`,
  `export { choisirEpreuve, epreuveChoisie } from '${src('legende/epreuve.ts')}';`,
  `export { RENDU_3D } from '${src('canal.ts')}';`,
]);
const { M: L } = await deroule('deroule-3d');
const pres = (a, b) => Math.abs(a - b) < 1e-9;
ok('ce banc court en 3D', L.RENDU_3D === true);
for (const d of DISTANCES)
  ok(`en 3D, ${d} m : chaque etape annonce son chrono x ${CONVERSION[d]} (celui de buildLevel)`,
     L.DIFFICULTE[d].every((x, i) => pres(L.chronoDuBoss(i, d), x.boss * CONVERSION[d])),
     L.DIFFICULTE[d].map((_, i) => L.chronoDuBoss(i, d).toFixed(2)).join(' '));
ok('sans choix, c est le 100 m : la plage annonce 8,99 s converties', pres(L.chronoDuBoss(0), 8.99 * CONVERSION['100']));
ok('un rang hors echelle reste dans l echelle',
   pres(L.chronoDuBoss(-3), L.chronoDuBoss(0)) && pres(L.chronoDuBoss(99), L.chronoDuBoss(5)));
globalThis.location = { search: '?rendu=2d' };
const { M: L2 } = await deroule('deroule-2d');
delete globalThis.location;
ok('en 2D, le boss annonce le meme chrono qu en 3D',
   L2.RENDU_3D === false && DISTANCES.every(d => L2.DIFFICULTE[d].every((x, i) => pres(L2.chronoDuBoss(i, d), L.chronoDuBoss(i, d)))));

titre('UN ESSAI NE TOUCHE PAS A LA SAUVEGARDE, UNE VRAIE LEGENDE SI');

const CLE_L = 'sprinter_legende_v1';
// Une arrivee de banc : le joueur passe la ligne en `t`, devant ou derriere.
const arrivee = (t, gagne) => {
  const G = L.SprinterApp.G;
  const lieu = L.lieuDeLEtape(L.rangEnCours());
  const lui = { name: lieu.boss, finishTime: 10.5 };
  G.player = { finishTime: t };
  G.runners = [lui];                      // un tableau neuf = une course neuve
  G.ranking = gagne ? [G.player, lui] : [lui, G.player];
  G.won = gagne;
  return L.conclureLEtape();
};
memoire.clear();
L.commencerLaLegende(5);
ok('ESSAI 6 part de l apotheose, et se sait un essai', L.rangEnCours() === 5 && L.parcoursDEssai());
let v = arrivee(9.9, true);
ok('l essai gagne montre le sacre...', v.gagne && v.accomplie);
ok('...mais n ecrit rien : ni accomplie, ni plus loin, ni record', !memoire.has(CLE_L)
   && L.memoire().accomplies === 0 && L.memoire().plusLoin === 0 && Object.keys(L.memoire().meilleurs).length === 0,
   memoire.get(CLE_L));
L.commencerLaLegende(2);
v = arrivee(10.1, true);
ok('un essai de l etape 3 gagne ne pousse pas « la plus loin »', v.gagne && !v.accomplie && L.memoire().plusLoin === 0);
ok('l etape suivante d un essai reste un essai', L.etapeSuivante() && L.rangEnCours() === 3 && L.parcoursDEssai());

L.commencerLaLegende(0);
ok('une Legende partie de la plage n est pas un essai', !L.parcoursDEssai());
v = arrivee(10.2, true);
const cle0 = L.lieuDeLEtape(0).cle;
ok('elle, elle compte : plus loin = 1 et son chrono est garde',
   L.memoire().plusLoin === 1 && L.memoire().meilleurs[cle0] === 10.2, memoire.get(CLE_L));
ok('relire le verdict de la meme course ne recompte rien', L.conclureLEtape() === v);
memoire.clear();

titre('LE 200 ET LE 400 M : CHACUN SA LEGENDE');

L.commencerLaLegende(0, Math.random, '100');
arrivee(10.2, true);
const du100 = memoire.get(CLE_L);
L.commencerLaLegende(0, Math.random, '400');
ok('la distance choisie est celle de la Legende', L.epreuveEnCours() === '400' && L.parcoursEnCours().epreuve === '400');
ok('l affiche annonce le chrono du boss au 400 m', pres(L.chronoDuBoss(0), L.DIFFICULTE['400'][0].boss * CONVERSION['400']));
arrivee(45.1, true); L.etapeSuivante();
ok('une etape gagnee au 400 m s ecrit au 400 m', L.memoire('400').plusLoin === 1 && L.memoire('400').meilleurs[cle0] === 45.1);
ok('...et ne touche ni au 100 m ni au 200 m', memoire.get(CLE_L) === du100 && L.memoire('100').meilleurs[cle0] === 10.2 && L.memoire('200').plusLoin === 0);
arrivee(47, false); L.recommencerLaLegende();
ok('RECOMMENCER garde la distance', L.epreuveEnCours() === '400' && L.rangEnCours() === 0);
L.choisirEpreuve('200');
ok('changer de distance sur le panneau ne change pas la Legende en cours', L.epreuveEnCours() === '400');
L.rangerLaLegende();
ok('la Legende rangee, le choix du panneau est retenu', L.epreuveEnCours() === '200' && memoire.get('sprinter_legende_epreuve_v1') === '200');
L.choisirEpreuve('800');
ok('une distance inconnue est refusee', L.epreuveChoisie() === '200');
L.choisirEpreuve('100');
memoire.clear();

titre('RECOMMENCER : LA PLAGE, COMME LA CARRIERE CLASSIQUE — SAUF L ESSAI');

L.commencerLaLegende(0);
arrivee(10.2, true); L.etapeSuivante(); L.etapeSuivante();
const avant = L.parcoursEnCours().id;
arrivee(11.5, false);
L.recommencerLaLegende();
ok('une vraie Legende perdue a l etape 3 repart de la plage', L.rangEnCours() === 0 && !L.parcoursDEssai());
ok('et c est un parcours neuf (reprises remises a zero)', L.parcoursEnCours().id !== avant
   && L.parcoursEnCours().continues === 0 && L.parcoursEnCours().pubs === 0);
L.commencerLaLegende(4);
arrivee(11.5, false);
L.recommencerLaLegende();
ok('un ESSAI de l etape 5 perdu repart de l etape 5', L.rangEnCours() === 4 && L.parcoursDEssai());
arrivee(9.8, true); L.etapeSuivante(); arrivee(11.0, false);
L.recommencerLaLegende();
ok('...meme perdu une etape plus loin', L.rangEnCours() === 4);
L.rangerLaLegende();
L.recommencerLaLegende();
ok('sans parcours, RECOMMENCER part de la plage', L.rangEnCours() === 0 && !L.parcoursDEssai());
L.rangerLaLegende();
memoire.clear();

/* -------------------------------------------------------------- le canal */

titre('LE CANAL : OUVERTE AVEC SES DECORS, OU FERMEE SANS EUX');

const canal = async c => paquet(`canal-${c}`, [`export { LEGENDE_OUVERTE, EST_TEST } from '${src('canal.ts')}';`], c);
const ct = await canal('test');
const cp = await canal('production');
ok('sur /test, la Legende est ouverte', ct.M.LEGENDE_OUVERTE === true);
// (ouverte sans ses fichiers, elle courrait sans decors ni boss, sans une erreur : la lecon d'Halloween)
const hors = /const HORS_PRODUCTION = \[([^\]]*\])?[^\]]*\]/.exec(readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8'));
const decorsEnProduction = !!hors && !hors[0].includes('assets/legende');
ok(`en production : ${cp.M.LEGENDE_OUVERTE ? 'ouverte, avec ses decors' : 'fermee, ses decors gardes hors du paquet'}`,
   cp.M.LEGENDE_OUVERTE === decorsEnProduction);

titre('EN PRODUCTION : LES 10 CARRIERES, SANS PORTE DE SERVICE');

// Sur /test, la Legende est libre et `?legende=99` la force : ces deux portes
// ne doivent pas partir en production avec elle (17/12/2026).
memoire.clear();
const { M: Cp } = await paquet('compte-prod', [`export * from '${src('legende/compte.ts')}';`], 'production');
const { M: Ct } = await paquet('compte-test', [`export * from '${src('legende/compte.ts')}';`], 'test');
ok('sur /test, libre sans une carriere', Ct.legendeAccessible() === true);
ok('en production, fermee sans carriere', Cp.legendeAccessible() === false);
globalThis.location = { search: '?legende=99' };
ok('en production, ?legende=99 n ouvre rien', Cp.legendeAccessible() === false);
ok('...et n ecrit rien sur l appareil', !memoire.has('sprinter_legende_force_v2'));
globalThis.location = { search: '?fissures=10' };
ok('en production, ?fissures=10 n ouvre rien non plus', Cp.legendeAccessible() === false && Cp.fissures() === 0);
globalThis.location = { search: '' };
memoire.clear();
ok('sur /test, ?fissures= reste un essai', (globalThis.location = { search: '?fissures=6' }, Ct.fissures() === 6 && Ct.legendeAccessible() === false));
memoire.clear();
delete globalThis.location;
for (let i = 0; i < 9; i++) Cp.compterCarriere('100');
ok('9 carrieres : toujours fermee', Cp.legendeAccessible() === false);
Cp.compterCarriere('200');
ok('10 carrieres : ouverte', Cp.legendeAccessible() === true);
memoire.clear();
const { M: Lp } = await paquet('deroule-prod', [`export * from '${src('legende/legende.ts')}';`], 'production');
Lp.commencerLaLegende(5);
ok('en production, ESSAI 6 repart de la plage (pas d essai)', Lp.rangEnCours() === 0 && !Lp.parcoursDEssai());
Lp.rangerLaLegende();
memoire.clear();

console.log(e ? `\n${e} ECHEC(S)\n` : '\nTOUT PASSE\n');
process.exit(e ? 1 : 0);
