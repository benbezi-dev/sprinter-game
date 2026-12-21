// LA CARRIERE LEGENDE — la regle des 10 (30 avant le 21/12), le tirage, et le canal.
//
// Trois choses a tenir, et chacune s'est deja vue casser ailleurs dans le jeu :
//
//   1. LE COMPTE. 10 carrieres gagnees jusqu'au bout, toutes epreuves
//      confondues, et rien d'autre ne les compte. Un compte qui deraille sur
//      une valeur pourrie du localStorage ouvrirait la Legende a tout le
//      monde, ou la fermerait a qui l'a meritee.
//   2. LE TIRAGE. Une fois par carriere ; une etape recommencee garde son lieu.
//   3. LE CANAL. La Legende n'est pas encore ouverte au public (19/12/2026).
//      Le jour ou elle l'est, ses decors partent en production avec elle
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

// La conversion 3D des adversaires au 100 m, LUE DANS LE MOTEUR (sprinter-core.js) : la doublure ci-dessous la sert
// a legende.ts comme le vrai moteur le ferait. Si la table change de forme, ce harnais le dit au lieu de mentir.
const CONVERSION_100 = Number((readFileSync(src('sprinter-core.js'), 'utf8')
  .match(/const CONVERSION_ADVERSAIRES = \{[^}]*'100':\s*([\d.]+)/) || [])[1]);
if (!(CONVERSION_100 > 1)) { console.error('CONVERSION_ADVERSAIRES[100] introuvable dans sprinter-core.js'); process.exit(1); }

// Le moteur (game/engine.ts) ne se charge pas sous Node — il attend le
// navigateur et les modules virtuels de Vite. Ce qui l'importe pour l'appeler
// en course (entrees.ts, legende.ts) le recoit donc en doublure ici.
const doublureDuMoteur = {
  name: 'doublure-moteur',
  setup(b) {
    b.onResolve({ filter: /(^|\/)engine$/ }, () => ({ path: 'engine', namespace: 'doublure' }));
    b.onLoad({ filter: /^engine$/, namespace: 'doublure' }, () => ({
      contents: `export const SprinterApp = { G: {} }; export const SprinterCore = { CONVERSION_ADVERSAIRES: { '100': ${CONVERSION_100} } };`, loader: 'js',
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
ok('une difficulte par etape', S.DIFFICULTE.length === 6);
ok('l echelle monte : chaque boss plus rapide que le precedent',
   S.DIFFICULTE.every((d, i) => i === 0 || d.boss < S.DIFFICULTE[i - 1].boss));
ok('le boss court sous le plateau de son etape',
   S.DIFFICULTE.every(d => d.boss < d.plateau[0] && d.plateau[0] < d.plateau[1]));
const tous = S.ETAPES.flatMap((e, rang) => e.lieux.map(l => ({ l, rang, s: S.stadeDe(l, rang) })));
ok('quinze lieux', tous.length === 15, `${tous.length}`);
ok('le boss est 4e de la liste : couloir 5, a droite du joueur (couloir 4)',
   tous.every(({ l, s }) => s.names[3] === l.boss && s.names.length === 7));
ok('son chrono est fixe (cibles) et vaut celui de l etape',
   tous.every(({ l, s, rang }) => s.cibles['100'][l.boss] === S.DIFFICULTE[rang].boss));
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
  `export { RENDU_3D } from '${src('canal.ts')}';`,
]);
const { M: L } = await deroule('deroule-3d');
const pres = (a, b) => Math.abs(a - b) < 1e-9;
ok('ce banc court en 3D', L.RENDU_3D === true);
ok(`en 3D, chaque etape annonce son chrono x ${CONVERSION_100} (celui de buildLevel)`,
   L.DIFFICULTE.every((d, i) => pres(L.chronoDuBoss(i), d.boss * CONVERSION_100)),
   L.DIFFICULTE.map((_, i) => L.chronoDuBoss(i).toFixed(2)).join(' '));
const plage3D = (8.99 * CONVERSION_100).toFixed(2);
ok(`la plage annonce ${plage3D} s après conversion des 8,99 s`, L.chronoDuBoss(0).toFixed(2) === plage3D, L.chronoDuBoss(0).toFixed(2));
ok('un rang hors echelle reste dans l echelle',
   pres(L.chronoDuBoss(-3), L.chronoDuBoss(0)) && pres(L.chronoDuBoss(99), L.chronoDuBoss(5)));
globalThis.location = { search: '?rendu=2d' };
const { M: L2 } = await deroule('deroule-2d');
delete globalThis.location;
ok('en 2D (?rendu=2d), l affiche garde le chrono de la table',
   L2.RENDU_3D === false && L2.DIFFICULTE.every((d, i) => pres(L2.chronoDuBoss(i), d.boss)));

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
