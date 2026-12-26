// LE DUEL COURU SANS RESEAU, mis a l'epreuve sans navigateur ni serveur.
//
//   - le resultat est garde AVANT le premier envoi, et survit a la fermeture ;
//   - il repart au lancement, au retour du reseau et quand le serveur reconnait un nom ;
//   - un code de recuperation colle dans le champ du nom ne part JAMAIS avec lui ;
//   - il repart sous le nom de la course : le serveur l'a peut-etre deja compte ;
//   - il n'est oublie que recu, ou refuse sans appel (400, 404) ;
//   - le premier resultat fait foi : recourir le meme defi ne le remplace pas ;
//   - deux envois en meme temps n'en font qu'un.
//
//   node tools/duel-attente-test.mjs

import { build } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || !d ? '' : ' — ' + d}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

const memoire = new Map();
let stockage = true;
globalThis.localStorage = {
  getItem: k => (memoire.has(k) ? memoire.get(k) : null),
  setItem: (k, v) => { if (!stockage) throw new Error('refuse'); memoire.set(k, String(v)); },
  removeItem: k => memoire.delete(k),
};
const auditeurs = new Map();
globalThis.window = {
  addEventListener: (nom, f) => auditeurs.set(nom, [...(auditeurs.get(nom) || []), f]),
  dispatchEvent: ev => { for (const f of auditeurs.get(ev.type) || []) f(ev); return true; },
  location: { search: '', pathname: '/', hostname: 'localhost', href: 'http://localhost/' },
};
globalThis.location = globalThis.window.location;
globalThis.Event = class { constructor(type) { this.type = type; } };
// Les essais s'espacent de 1,5 puis 4 s : sans attendre pour de vrai.
const vraiTimeout = globalThis.setTimeout;
globalThis.setTimeout = (f, _ms, ...a) => vraiTimeout(f, 0, ...a);

let status = 200;                       // 0 : reseau coupe
let claim = 200;                        // de meme pour la reservation d'un nom
const CODE = 'K7M2QX';                  // le code de recuperation du joueur « Moi »
const envois = [];
globalThis.fetch = async (url, init) => {
  if (String(url).endsWith('/claim')) {
    await new Promise(r => vraiTimeout(r, 15));     // la reponse n'est jamais immediate
    if (!claim) throw new TypeError('Failed to fetch');
    const { name } = JSON.parse(init.body);
    return { ok: true, status: 200, json: async () => (name.toUpperCase() === CODE
      ? { ok: false, est_un_code: true, nom: 'Moi' } : name === 'Pris' ? { ok: false, pris: true }
      : { ok: true, name, code: 'C-' + name }) };
  }
  if (!String(url).includes('/challenge/attempt')) return { ok: true, status: 200, json: async () => ({}) };
  envois.push(JSON.parse(init.body));
  if (!status) throw new TypeError('Failed to fetch');
  return { ok: status < 300, status, json: async () => ({
    owner_name: 'Rival', owner_total_ms: 11200, your_total_ms: envois.at(-1).total_ms, attempts: [],
    duel: { issue: 'opponent', role: 'opponent', lp: 12 } }) };
};

const dir = mkdtempSync(join(tmpdir(), 'duel-'));
const src = n => join(process.cwd(), 'src/game', n);
writeFileSync(join(dir, 'e.ts'), `export * from '${src('duel-attente.ts')}';
export { saveName } from '${src('leaderboard.ts')}';
export { claimName } from '${src('identity.ts')}';
export { estReleve } from '${src('challenge.ts')}';`);
await build({ entryPoints: [join(dir, 'e.ts')], bundle: true, format: 'esm', platform: 'node', logLevel: 'silent',
  outfile: join(dir, 'm.mjs'), alias: { '@': join(process.cwd(), 'src') }, define: { 'import.meta.env': '{}' } });
/** Un lancement du jeu : modules neufs, memoire de l'appareil gardee. */
let tour = 0;
const lancer = async () => { auditeurs.clear(); return import(`${join(dir, 'm.mjs')}?t=${++tour}`); };
const repos = () => new Promise(r => vraiTimeout(r, 60));
const duel = (id, ms) => ({ id, totalMs: ms, splits: [ms], traces: [[0, 10]], name: 'Moi', adversaire: 'Rival', epreuves: ['100'] });
/** Ce que fait la fenetre du nom (NameChip.tsx, valider) : enregistrer d'abord, reserver ensuite. */
const taper = async nom => {
  const avant = memoire.get('sprinter_player_name') || '';
  M.saveName(nom);
  const r = await M.claimName(nom);
  if (r.etat === 'est_un_code') M.saveName(avant);
  await repos();
  return r.etat;
};
const file = () => JSON.parse(memoire.get('sprinter_duels_en_attente') || '[]');

titre('Sans reseau');
let M = await lancer();
status = 0;
const p = M.envoyerLeDuel(duel('AAAAAA', 10840));
ok('garde avant la reponse du serveur', M.estGarde('AAAAAA'));
let raison = ''; await p.catch(x => { raison = M.raisonDuel(x); });
ok('l\'envoi echoue et le dit', raison === 'reseau', raison);
ok('trois essais', envois.length === 3, String(envois.length));
ok('toujours garde', M.estGarde('AAAAAA'));

titre('Le premier resultat fait foi');
await M.envoyerLeDuel(duel('AAAAAA', 9990)).catch(() => {});
ok('un seul resultat garde, le premier', file().length === 1 && file()[0].totalMs === 10840);
ok('c\'est le premier qui est renvoye', envois.at(-1).total_ms === 10840, String(envois.at(-1).total_ms));

titre('Retour du reseau');
M.brancherLesDuelsEnAttente(); await repos();
ok('le lancement sans reseau garde encore', M.estGarde('AAAAAA'));
status = 200; envois.length = 0;
let recu = null; M.surDuelParti((id, r) => { recu = [id, r.duel.lp]; });
window.dispatchEvent(new Event('online')); await repos();
ok('il part tout seul', envois.length === 1 && envois[0].total_ms === 10840);
ok('avec sa trace', JSON.stringify(envois[0]?.traces) === '[[0,10]]');
ok('il est oublie une fois recu', !M.estGarde('AAAAAA'));
ok('l\'ecran ouvert est prevenu', recu?.[0] === 'AAAAAA' && recu?.[1] === 12);
ok('le journal a son issue', /"defi:AAAAAA".*"gagne"|"gagne".*"defi:AAAAAA"/s.test([...memoire.values()].join('\n')));

titre('Appli fermee puis relancee');
status = 503; await M.envoyerLeDuel(duel('BBBBBB', 11000)).catch(() => {});
await M.envoyerLeDuel(duel('BBBBB2', 11000)).catch(() => {});
ok('une panne du serveur garde aussi', M.estGarde('BBBBBB'));
M = await lancer(); status = 200; envois.length = 0;
M.brancherLesDuelsEnAttente();
ok('les defis en attente sont marques releves des le lancement', M.estReleve('BBBBBB') && M.estReleve('BBBBB2'));
await repos();
ok('ils partent au lancement', envois.length === 2 && !M.estGarde('BBBBBB') && !M.estGarde('BBBBB2'));

titre('Nom reserve ailleurs');
status = 403; await M.envoyerLeDuel(duel('CCCCCC', 11000)).catch(x => { raison = M.raisonDuel(x); });
ok('403 : garde, et nomme', raison === 'nom' && M.estGarde('CCCCCC'), raison);
status = 200; envois.length = 0;
ok('un nom pris ne le fait pas partir', await taper('Pris') === 'pris' && !envois.length && M.estGarde('CCCCCC'));
ok('un nom reserve le fait partir, sous ce nom', await taper('Nouveau') === 'reserve'
  && envois.length === 1 && envois[0].name === 'Nouveau' && !M.estGarde('CCCCCC'), JSON.stringify(envois.map(x => x.name)));

titre('Code de recuperation colle dans le champ du nom');
const neuf = async () => { memoire.clear(); M = await lancer(); M.brancherLesDuelsEnAttente(); await repos(); envois.length = 0; };
const jamaisLeCode = () => !envois.some(x => String(x.name).toUpperCase() === CODE);
for (const [cas, nom] of [['course sous un nom', 'Moi'], ['course sans nom', undefined]]) {
  await neuf(); if (nom) M.saveName(nom);
  status = 0; claim = 200; await M.envoyerLeDuel({ ...duel('HHHHHH', 11000), name: nom }).catch(() => {});
  status = 200; envois.length = 0;
  ok(`${cas} : reconnu comme code, rien ne part`, await taper(CODE) === 'est_un_code' && !envois.length && M.estGarde('HHHHHH'));
  claim = 0; const etat = await taper(CODE);           // reseau muet : le code reste enregistre comme nom
  ok(`${cas} : reseau muet, rien ne part`, etat === 'reseau' && memoire.get('sprinter_player_name') === CODE && !envois.length);
  window.dispatchEvent(new Event('online')); await repos();
  ok(`${cas} : au retour du reseau, il part sans le code`, envois.length === 1 && jamaisLeCode()
    && envois[0].name === (nom || 'Anonyme'), JSON.stringify(envois.map(x => x.name)));
  status = 0; await M.envoyerLeDuel({ ...duel('JJJJJJ', 11000), name: nom }).catch(() => {});
  status = 200; envois.length = 0; M = await lancer(); M.brancherLesDuelsEnAttente(); await repos();
  ok(`${cas} : au lancement suivant non plus`, envois.length === 1 && jamaisLeCode(), JSON.stringify(envois.map(x => x.name)));
}
claim = 200;

titre('Reponse perdue, puis nom change');
await neuf(); M.saveName('Moi');
status = 0; await M.envoyerLeDuel(duel('KKKKKK', 11000)).catch(() => {});   // compte par le serveur, reponse perdue
status = 200; envois.length = 0; await taper('Autre');
ok('il repart sous le nom de la course, pas sous le nouveau', envois.length === 1 && envois[0].name === 'Moi',
  JSON.stringify(envois.map(x => x.name)));
status = 403; await M.envoyerLeDuel(duel('LLLLLL', 11000)).catch(() => {});
status = 0; envois.length = 0; await taper('Second');
ok('refuse, il prend le nom reconnu', envois.length === 3 && envois.every(x => x.name === 'Second'), JSON.stringify(envois.map(x => x.name)));
status = 200; envois.length = 0; await taper('Tiers');
ok('et le garde si cette reponse-la se perd', envois.length === 1 && envois[0].name === 'Second', JSON.stringify(envois.map(x => x.name)));
await neuf(); status = 0; await M.envoyerLeDuel({ ...duel('MMMMMM', 11000), name: undefined }).catch(() => {});
status = 200; envois.length = 0; await taper('Choisi');
ok('couru sans nom, il prend celui qui vient d\'etre reserve', envois.length === 1 && envois[0].name === 'Choisi');
stockage = false; status = 403; const libre = duel('NNNNNN', 11000); await M.envoyerLeDuel(libre).catch(() => {});
await taper('Libre'); status = 200; envois.length = 0; await M.envoyerLeDuel(libre);
ok('stockage refuse : RÉESSAYER passe quand meme sous le nom reconnu', envois[0]?.name === 'Libre', envois[0]?.name);
stockage = true;

titre('Refus sans appel');
for (const s of [400, 404]) {
  status = s; await M.envoyerLeDuel(duel('DDDD' + s, 11000)).catch(x => { raison = M.raisonDuel(x); });
  ok(`${s} : oublie`, raison === 'refus' && !M.estGarde('DDDD' + s), raison);
}
for (const s of [426, 429]) {
  status = s; await M.envoyerLeDuel(duel('EEEE' + s, 11000)).catch(x => { raison = M.raisonDuel(x); });
  ok(`${s} : garde, cela s'arrange`, raison === 'reseau' && M.estGarde('EEEE' + s), raison);
}

titre('Cas limites');
status = 200; envois.length = 0;
await Promise.all([M.envoyerLeDuel(duel('FFFFFF', 11000)), M.envoyerLeDuel(duel('FFFFFF', 11000))]);
ok('deux envois en meme temps n\'en font qu\'un', envois.filter(x => x.id === 'FFFFFF').length === 1);
stockage = false; status = 0; envois.length = 0;
await M.envoyerLeDuel(duel('GGGGGG', 11000)).catch(() => {});
ok('stockage refuse : il essaie quand meme, et ne pretend pas garder', envois.length === 3 && !M.estGarde('GGGGGG'));
stockage = true; memoire.set('sprinter_duels_en_attente', '{abime');
await M.envoyerLesDuelsEnAttente();
ok('contenu abime : rien ne casse', true);

console.log(e ? `\n${e} echec(s)` : '\nTout passe.');
process.exit(e ? 1 : 0);
