// Noel 2026, les quatre equipes (worker/src/noel-equipes.js), sur une base
// SQLite en memoire : candidats, vote, egalite et departage au 200 m, equipes,
// arrivants vers la moins nombreuse, points FFA du meilleur du jour, duels et
// defense des fantomes, pause du championnat, eliminations, finale.
//
//   node tools/noel-equipes-test.mjs
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import * as N from '../worker/src/noel-equipes.js';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || d === undefined ? '' : ' — ' + JSON.stringify(d)}`); if (!c) e++; };
const titre = t => console.log(`\n── ${t} ${'─'.repeat(Math.max(0, 58 - t.length))}`);

const base = new DatabaseSync(':memory:');
const db = {
  prepare(sql) {
    const faire = (args) => ({
      all: async () => ({ results: base.prepare(sql).all(...args) }),
      first: async () => base.prepare(sql).get(...args) ?? null,
      run: async () => { const r = base.prepare(sql).run(...args); return { meta: { changes: r.changes } }; },
    });
    return { bind: (...args) => faire(args), ...faire([]) };
  },
  // Comme D1 : un lot est une transaction.
  async batch(liste) {
    base.exec('BEGIN');
    try { for (const x of liste) await x.run(); base.exec('COMMIT'); } catch (err) { base.exec('ROLLBACK'); throw err; }
    return [];
  },
};

const traceDe = (ms, dm = 600) => Array.from({ length: Math.ceil(ms / 80) + 3 }, (_, i) => Math.min(dm + 5, Math.round(dm * (i * 80) / ms)));
const C = N.CALENDRIER;
const H = 3600_000;
const TOP = ['kin', 'barnabe', 'zeze', 'aurel', 'meba', 'lou', 'sam', 'ines', 'neuf'].map((k, i) => ({ name: k[0].toUpperCase() + k.slice(1), best_split_ms: 6600 + i * 40 }));
const top60 = async () => TOP;
const regler = t => N.regler(db, { test: true, t, top60 });
const nom = k => k[0].toUpperCase() + k.slice(1);
const DM = { '60': 600, '60h': 600, '200s': 2000, '400s': 4000 };
const course = (t, k, ms, cible = null, epreuve = '60') => N.noterCourse(db, {
  test: true, t, nameKey: k, name: nom(k), epreuve, timeMs: ms, trace: traceDe(ms, DM[epreuve]), cibleKey: cible });
const tab = (t, k = null) => N.tableau(db, { test: true, t, nameKey: k });

await N.ensureTables(db);

titre('le barème');
{
  const src = readFileSync(new URL('../src/game/bareme-ffa-donnees.ts', import.meta.url), 'utf8');
  for (const [cle, nomFFA] of [['60', '60m'], ['200s', '200m'], ['400s', '400m'], ['60h', '60m Haies 1.06m']]) {
    const l = src.match(new RegExp(`epreuve: "${nomFFA}", categories: 'CJESM'[^\\n]*\\n\\s*perfs: \\[([^\\]]*)\\]`));
    ok(`la ligne ${nomFFA} du worker = celle du jeu`, l && l[1].split(',').map(Number).join() === N.BAREMES[cle].join());
  }
  ok('60 m haies : 7,57 = IA', N.niveau('60h', 7570).code === 'IA');
  ok('épreuve hors barème (60hf) = 0', N.niveau('60hf', 8000).points === 0);
  ok('6,56 = IA 40', N.niveau60(6560).points === 40 && N.niveau60(6560).code === 'IA');
  ok('6,561 se lit 6,57 → IB', N.niveau60(6561).code === 'IB');
  ok('9,04 = D7 2', N.niveau60(9040).points === 2);
  ok('9,05 hors barème = 0', N.niveau60(9050).points === 0);
}

titre('l\'horloge');
ok('avant le 7/12', N.phaseA(C.vote - 1).phase === 'avant');
ok('vote', N.phaseA(C.vote).phase === 'vote');
ok('departage le 9', N.phaseA(C.voteFin).phase === 'departage');
ok('manche 1 le 10', N.phaseA(C.departageFin).manche === 1);
ok('pause le 19/12', N.phaseA(C.pause.debut + H).pause === true && N.phaseA(C.pause.debut + H).manche === 2);
ok('finale le 23', N.phaseA(C.manches[2].debut + H).manche === 3);
ok('fini apres le 25 21 h', N.phaseA(C.manches[2].fin).phase === 'fini');
ok('jour de Paris : 23 h 30 UTC le 10 = le 11', N.jourDe(Date.UTC(2026, 11, 10, 23, 30)) === '2026-12-11');

titre('le vote des chefs');
let t = C.vote + H;
await regler(t);
let T = await tab(t);
ok('8 candidats, pas le 9e', T.candidats.length === 8 && !T.candidats.some(c => c.key === 'neuf'), T.candidats.map(c => c.key));
ok('voter pour un non-candidat refuse', (await N.voter(db, { test: true, t, deviceId: 'd-x', cibleKey: 'neuf' })).status === 404);
// kin 3, barnabe 3, zeze 2, aurel 1, meba 1 → egalite aurel/meba pour la 4e place
const voix = { kin: 3, barnabe: 3, zeze: 2, aurel: 1, meba: 1 };
let d = 0;
for (const [k, n] of Object.entries(voix)) for (let i = 0; i < n; i++) await N.voter(db, { test: true, t, deviceId: `d${d++}`, cibleKey: k });
ok('changer d\'avis : une seule voix par appareil', (await N.voter(db, { test: true, t, deviceId: 'd0', cibleKey: 'kin' })).status === 200);
T = await tab(t);
ok('kin 3 voix', T.candidats.find(c => c.key === 'kin').voix === 3);
ok('voter apres la cloture refuse', (await N.voter(db, { test: true, t: C.voteFin, deviceId: 'dz', cibleKey: 'kin' })).status === 409);

titre('le departage au 200 m');
t = C.voteFin + H;
await regler(t);
T = await tab(t);
ok('3 surs, 1 place pour aurel/meba', T.departage.places === 1 && T.departage.egalite.map(x => x.key).sort().join() === 'aurel,meba', T.departage);
ok('pas encore d\'equipes', T.equipes.length === 0);
ok('un non ex-aequo ne court pas le departage', (await course(t, 'kin', 22000, null, '200s')).status === 403);
ok('meba court 22,50', (await course(t, 'meba', 22500, null, '200s')).status === 200);
ok('aurel court 22,10', (await course(t, 'aurel', 22100, null, '200s')).status === 200);
const r2 = await course(t, 'aurel', 23000, null, '200s');
ok('un moins bon chrono ne remplace pas le meilleur', r2.corps.meilleur === 22100, r2.corps);
ok('pas de 60 compte pendant le departage', (await course(t, 'kin', 6700)).status === 409);
ok('avec egalite, pas de serment pendant le departage', T.serment === false && (await N.entrer(db, { test: true, t, nameKey: 'tot', name: 'Tot' })).status === 409);

titre('les equipes');
t = C.departageFin + H;
await regler(t);
await regler(t); // deux fois : rien ne se double
T = await tab(t);
ok('4 equipes, chefs kin barnabe zeze aurel', T.equipes.map(x => x.chef_key).join() === 'kin,barnabe,zeze,aurel', T.equipes.map(x => x.chef_key));
ok('chaque chef dans son equipe', T.equipes.every(x => x.effectif === 1 && x.membres[0].chef));
// 5 arrivants : 4 vont chacun dans une equipe, le 5e dans la 0
for (const k of ['a1', 'a2', 'a3', 'a4', 'a5']) await N.entrer(db, { test: true, t, nameKey: k, name: nom(k) });
T = await tab(t);
ok('arrivants vers la moins nombreuse', T.equipes.map(x => x.effectif).join() === '3,2,2,2', T.equipes.map(x => x.effectif));

titre('les points de la manche 1');
// kin (equipe 0) court 6,66 = IB 35 ; puis 6,56 = IA 40 → +5 seulement
let r = await course(t, 'kin', 6660);
ok('6,66 → IB 35', r.corps.gain === 35 && r.corps.niveau === 'IB', r.corps);
r = await course(t, 'kin', 6560);
ok('meilleur du jour 6,56 → +5', r.corps.gain === 5, r.corps);
r = await course(t, 'kin', 7000);
ok('moins bien le meme jour → 0', r.corps.gain === 0);
ok('le fantome de kin = sa derniere course (7,00)', (await N.fantome(db, { test: true, cibleKey: 'kin', epreuve: '60' })).corps.ms === 7000);
ok('pas de fantome de kin au 400 m', (await N.fantome(db, { test: true, cibleKey: 'kin', epreuve: '400s' })).status === 404);
r = await course(t + 24 * H, 'kin', 7000);
ok('le lendemain, le barème recompte (7,00 = N4 24)', r.corps.gain === 24, r.corps);
// barnabe (equipe 1) bat le fantome de kin (7,00)
r = await course(t, 'barnabe', 6900, 'kin');
ok('barnabe bat le fantome de kin → duel +5', r.corps.duel && r.corps.duel.gagne && r.corps.duel.points === 5, r.corps);
r = await course(t, 'barnabe', 6800, 'kin');
ok('une fois par paire et par jour', r.corps.duel && !r.corps.duel.compte);
// zeze (equipe 2) perd contre le fantome de barnabe (6,80) → defense +3 a l'equipe 1
r = await course(t, 'zeze', 7100, 'barnabe');
ok('le fantome de barnabe gagne → defense', r.corps.duel && !r.corps.duel.gagne && r.corps.duel.points === -3, r.corps);
ok('pas de duel dans sa propre equipe', (await course(t, 'a5', 7200, 'kin')).corps.duel === null);
T = await tab(t);
const s = T.equipes.map(x => x.score);
// eq0 : kin 35+5+24 ; a5 7,20 = IR1 21 → 85 ; eq1 : barnabe 6,90 N3 26 + 6,80 → N2 28 (+2) + duel 5 + defense 3 = 36
// eq2 : zeze 7,10 = N4 24 ; eq3 : 0
ok('scores 85 / 36 / 24 / 0', s.join() === '85,36,24,0', s);
ok('le fil montre la defense', T.fil.some(f => f.genre === 'defense' && f.a === 'Barnabe' && f.b === 'Zeze'));

titre('les autres epreuves en salle');
{
  const t2 = t + 48 * H; // un autre jour : on ne touche pas aux scores verifies plus haut... sauf la manche
  r = await course(t2, 'lou2', 22840, null, '200s');
  ok('200 m en manche : 22,84 = IR2 20', r.status === 200 && r.corps.ffa === 20 && r.corps.niveau === 'IR2', r.corps);
  r = await course(t2, 'lou2', 7570, null, '60h');
  ok('60 m haies le meme jour : compte a part (IA 40)', r.corps.gain === 40, r.corps);
  r = await course(t2, 'lou2', 6600, null, '60');
  ok('et le 60 m aussi', r.corps.gain > 0, r.corps);
  r = await course(t2, 'lou2', 8000, null, '60hf');
  ok('60 m haies femmes : pas dans le jeu de Noel', r.corps.ok === false, r.corps);
  const autre = (await tab(t2, 'lou2')).moi.equipe;
  const cible = (await tab(t2)).equipes.find(e => e.n !== autre && e.eliminee == null).membres[0].key;
  await course(t2, cible, 46000, null, '400s');
  r = await course(t2, 'lou2', 45900, cible, '400s');
  ok('duel au 400 m contre le fantome du 400 m', r.corps.duel && r.corps.duel.gagne && r.corps.duel.cible_ms === 46000, r.corps);
  r = await course(t2, 'lou2', 6500, cible, '60');
  ok('pas de duel au 60 m sans fantome du 60 m', r.corps.duel === null, r.corps);
}

titre('les duels en direct');
{
  // Un jour de la manche 1 encore vierge de duels ; l'equipe 3 (aurel) n'y touche pas.
  const t3 = t + 72 * H;
  const dir = (eps, paires, tt = t3) => N.noterDirect(db, { test: true, epreuves: eps, abandonMs: 180000, maintenant: tt,
    paires: paires.map(([a, ma, b, mb]) => ({ a: { nom: nom(a), ms: ma }, b: { nom: nom(b), ms: mb } })) });
  const score = async (n, tt = t3) => (await tab(tt)).equipes[n].score;
  const avant0 = await score(0);
  let g = await dir(['60'], [['kin', 6700, 'barnabe', 6800]]);
  ok('kin bat barnabe en direct → +10 (2 x 5) a l\'equipe 0', g.length === 1 && g[0].points === 10 && g[0].equipe === 0, g);
  ok('le score de l\'equipe 0 prend +10', (await score(0)) === avant0 + 10);
  ok('le fil montre le duel en direct', (await tab(t3)).fil[0].genre === 'direct' && (await tab(t3)).fil[0].a === 'Kin' && (await tab(t3)).fil[0].b === 'Barnabe');
  ok('la revanche du jour, meme epreuve, ne recompte pas', (await dir(['60'], [['barnabe', 6600, 'kin', 6900]])).length === 0);
  g = await dir(['200s'], [['barnabe', 22000, 'kin', 22500]]);
  ok('la meme paire sur une autre epreuve compte (+10 equipe 1)', g.length === 1 && g[0].equipe === 1, g);
  ok('le lendemain, la paire recompte', (await dir(['60'], [['kin', 6700, 'barnabe', 6800]], t3 + 24 * H)).length === 1);
  ok('meme equipe : rien', (await dir(['60'], [['kin', 6700, 'a5', 6800]])).length === 0);
  ok('egalite : rien', (await dir(['400s'], [['kin', 47000, 'zeze', 47000]])).length === 0);
  g = await dir(['60'], [['barnabe', 180000, 'zeze', 7200]]);
  ok('un abandon perd : zeze +10', g.length === 1 && g[0].gagnant === 'Zeze', g);
  ok('deux abandons : rien', (await dir(['60h'], [['kin', 180000, 'zeze', 180000]])).length === 0);
  ok('piste a plusieurs epreuves : rien', (await dir(['60', '200s'], [['kin', 30000, 'zeze', 31000]])).length === 0);
  ok('epreuve hors Noel (100 m) : rien', (await dir(['100'], [['kin', 10000, 'zeze', 10500]])).length === 0);
  ok('anonyme ou meme nom : rien', (await dir(['60'], [['kin', 6700, 'kin', 6800]])).length === 0);
  ok('avant les equipes (vote) : rien', (await dir(['60'], [['kin', 6700, 'zeze', 6800]], C.vote + H)).length === 0);
  g = await dir(['400s'], [['kin', 47000, 'barnabe', 48000], ['kin', 47000, 'zeze', 49000], ['barnabe', 48000, 'zeze', 49000]]);
  ok('a trois : chaque paire d\'equipes differentes compte', g.length === 3, g);
  ok('le tableau annonce la regle (direct = 10)', (await tab(t3)).regles.direct === 10);
}

titre('elimination 1');
t = C.manches[0].fin + H;
await regler(t);
await regler(t);
T = await tab(t);
ok('l\'equipe d\'aurel (0 pt) est eliminee', T.equipes[3].eliminee === 1 && T.eliminations.length === 1, T.eliminations);
{ const ef = T.equipes.filter(x => x.eliminee == null).map(x => x.effectif);
  ok('ses joueurs repartis : 10 joueurs, ecart ≤ 1', ef.reduce((a, b) => a + b) === 10 && Math.max(...ef) - Math.min(...ef) <= 1, ef); }
ok('manche 2 repart de zero', T.equipes.every(x => x.score === 0));
ok('un nouvel arrivant ne va pas dans une equipe eliminee', (await N.entrer(db, { test: true, t, nameKey: 'b1', name: 'B1' })).corps.equipe !== 3);

titre('la pause du championnat');
const tp = C.pause.debut + 2 * H;
ok('une course pendant la pause ne compte pas', (await course(tp, 'zeze', 6600)).status === 409);
ok('un duel en direct pendant la pause non plus', (await N.noterDirect(db, { test: true, epreuves: ['60'], maintenant: tp,
  paires: [{ a: { nom: 'Kin', ms: 6700 }, b: { nom: 'Zeze', ms: 6800 } }] })).length === 0);

titre('elimination 2 et finale');
await course(C.pause.fin + H, 'zeze', 6700);   // equipe 2 marque, l'equipe 0 et 1 non
await course(C.pause.fin + H, 'barnabe', 7400);
t = C.manches[1].fin + H;
await regler(t);
T = await tab(t);
ok('l\'equipe de kin (0 pt en manche 2) est eliminee', T.equipes[0].eliminee === 2, T.equipes.map(x => [x.n, x.eliminee, x.scores]));
ok('reste 2 equipes', T.equipes.filter(x => x.eliminee == null).length === 2);
const eff = T.equipes.filter(x => x.eliminee == null).map(x => x.effectif);
ok('effectifs equilibres (ecart ≤ 1)', Math.abs(eff[0] - eff[1]) <= 1, eff);
await course(t, 'kin', 6600);   // kin joue desormais pour l'equipe 1 ou 2
const ek = (await tab(t, 'kin')).moi.equipe;
ok('kin a change d\'equipe', ek === 1 || ek === 2, ek);
t = C.manches[2].fin + H;
await regler(t);
T = await tab(t);
ok('vainqueur = l\'equipe de kin', T.vainqueur && T.vainqueur.equipe === ek, T.vainqueur);
ok('phase fini', T.phase === 'fini');
ok('la carte du vainqueur garde ses points de finale', T.equipes.find(x => x.n === ek).score === T.vainqueur.points && T.vainqueur.points > 0, T.vainqueur);

titre('le choix du clan, definitif');
{
  // de retour en finale (manche 3) : apres les verifications du vainqueur, pour ne rien fausser plus haut
  const tf = C.manches[2].debut + H;
  const Tf = await tab(tf);
  const actives = Tf.equipes.filter(x => x.eliminee == null).map(x => x.n);
  const eliminee = Tf.equipes.find(x => x.eliminee != null).n;
  // choisir la plus nombreuse des actives : la preuve que c'est le choix, pas l'equilibre
  const plusNombreuse = [...Tf.equipes].filter(x => x.eliminee == null).sort((a, b) => b.effectif - a.effectif)[0].n;
  let rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix1', name: 'Choix1', choix: plusNombreuse });
  ok('le joueur entre dans le clan choisi, meme le plus nombreux', rc.status === 200 && rc.corps.equipe === plusNombreuse, rc);
  const autre = actives.find(n => n !== plusNombreuse);
  rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix1', name: 'Choix1', choix: autre });
  ok('changer de clan est refuse : le choix est definitif', rc.status === 409 && rc.corps.equipe === plusNombreuse, rc);
  rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix1', name: 'Choix1', choix: plusNombreuse });
  ok('redemander le meme clan ne casse rien', rc.status === 200 && rc.corps.equipe === plusNombreuse, rc);
  rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix2', name: 'Choix2', choix: eliminee });
  ok('un clan elimine ne se choisit pas', rc.status === 409, rc);
  rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix3', name: 'Choix3', choix: 9 });
  ok('un clan inconnu est refuse', rc.status === 400, rc);
  rc = await N.entrer(db, { test: true, t: tf, nameKey: 'choix4', name: 'Choix4' });
  ok('sans choix (ancienne appli) : la moins nombreuse, comme avant', rc.status === 200 && actives.includes(rc.corps.equipe), rc);
}

titre('sans egalite : le serment s\'ouvre des la cloture du vote');
{
  // on repart d'une base vide : 4 chefs nets (3, 2, 1, 1 voix ; le 5e a 0)
  const tables = base.prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE 'noel_eq_%'`).all();
  for (const { name } of tables) base.exec(`DELETE FROM ${name}`);
  await regler(C.vote);
  const voix = { kin: 3, barnabe: 2, zeze: 1, aurel: 1 };
  let d = 0;
  for (const [k, n] of Object.entries(voix)) for (let i = 0; i < n; i++) await N.voter(db, { test: true, t: C.vote + H, deviceId: `nt${d++}`, cibleKey: k });
  const ts = C.voteFin + H;
  await regler(ts);
  let S = await tab(ts);
  ok('phase toujours departage (compat. anciennes applis)', S.phase === 'departage');
  ok('aucune egalite, 4 equipes deja formees', S.departage.egalite.length === 0 && S.equipes.length === 4, S.departage);
  ok('serment ouvert', S.serment === true);
  const r = await N.entrer(db, { test: true, t: ts, nameKey: 'tot', name: 'Tot', choix: 2 });
  ok('on choisit son clan pendant la journee du departage', r.status === 200 && r.corps.equipe === 2, r);
  ok('le choix reste definitif', (await N.entrer(db, { test: true, t: ts, nameKey: 'tot', name: 'Tot', choix: 1 })).status === 409);
  ok('les courses ne comptent pas avant la manche 1', (await course(ts, 'tot', 6700)).status === 409);
  S = await tab(C.departageFin + H, 'tot');
  ok('en manche 1, le membre est toujours dans son clan', S.moi && S.moi.equipe === 2 && S.serment === false, S.moi);
}

titre('la place du chef : le duel au 200 m, interne au clan');
{
  // suite de la base « sans egalite » : chefs kin (0), barnabe (1), zeze (2), aurel (3) ; tot est dans le clan 2
  const tm = C.departageFin + 2 * H;
  const pret = (k, tt = tm) => N.pretendre(db, { test: true, t: tt, nameKey: k, name: nom(k) });
  const pourLaPlace = (tt, k, ms) => N.noterCourse(db, { test: true, t: tt, nameKey: k, name: nom(k), epreuve: '200s',
    timeMs: ms, trace: traceDe(ms, 2000), defiChef: true });
  for (const k of ['p1', 'p2', 'p3', 'p4', 'p5', 'p6']) await N.entrer(db, { test: true, t: tm, nameKey: k, name: nom(k), choix: 2 });
  let r = await pret('tot');
  ok('un membre demande le duel', r.status === 200 && r.corps.chef === 'Zeze', r);
  ok('le chef ne se defie pas lui-meme', (await pret('zeze')).corps.raison === 'chef');
  ok('une seule demande a la fois', (await pret('tot')).corps.raison === 'deja');
  ok('sans serment, pas de demande', (await pret('inconnu')).status === 409);
  for (const k of ['p1', 'p2', 'p3', 'p4', 'p5']) await pret(k);
  let S = await tab(tm, 'p6');
  ok('6 pretendants dans le clan 2', S.equipes[2].pretendants.length === 6, S.equipes[2].pretendants.length);
  ok('le 7e est refuse : complet', (await pret('p6')).corps.raison === 'complet' && S.moi.place_chef.peut === 'complet', S.moi.place_chef);
  ok('les autres clans ne sont pas touches', S.equipes.filter(e => e.n !== 2).every(e => e.pretendants.length === 0));
  r = await pourLaPlace(tm, 'p6', 23000);
  ok('un 200 m sans demande ne joue pas la place', r.status === 200 && r.corps.chef === null, r.corps);
  r = await pourLaPlace(tm, 'tot', 23000);
  ok('chef sans fantome 200 m : le chrono attend le chef', r.corps.chef && r.corps.chef.etat === 'attente', r.corps);
  r = await pourLaPlace(tm, 'tot', 21000);
  ok('un seul essai par demande', r.corps.chef && r.corps.chef.etat === 'deja' && r.corps.chef.ms === 23000, r.corps);
  await course(tm, 'zeze', 22500, null, '200s');   // le chef pose son fantome 200 m
  await regler(tm + 1);
  S = await tab(tm + 1, 'tot');
  ok('le chef repond : tot (23,00) perd contre 22,50', S.equipes[2].chef_key === 'zeze' && S.equipes[2].pretendants.length === 5 && S.moi.place_chef.peut === 'demain', S.moi.place_chef);
  r = await pourLaPlace(tm + 2, 'p1', 22400);
  ok('p1 bat le fantome du chef → nouveau chef', r.corps.chef && r.corps.chef.etat === 'gagne' && r.corps.chef.chef_ms === 22500, r.corps);
  S = await tab(tm + 2, 'zeze');
  ok('le clan 2 a p1 pour chef', S.equipes[2].chef_key === 'p1' && S.equipes[2].chef === 'P1' && S.equipes[2].membres.find(m => m.key === 'p1').chef);
  ok('l\'ancien chef reste dans son clan, sans couronne', S.moi.equipe === 2 && !S.equipes[2].membres.find(m => m.key === 'zeze').chef);
  ok('le changement est annonce a part du fil', S.couronnes[0] && S.couronnes[0].a === 'P1' && S.couronnes[0].b === 'Zeze' && !S.fil.some(f => f.genre === 'chef'), S.couronnes);
  r = await pourLaPlace(tm + 3, 'p2', 22450);
  ok('p2 (22,45) affronte le nouveau chef (22,40) et perd', r.corps.chef && r.corps.chef.etat === 'perdu' && r.corps.chef.chef === 'P1', r.corps);
  ok('l\'ancien chef peut a son tour pretendre', (await pret('zeze', tm + 3)).status === 200);
  ok('le lendemain, tot redemande', (await pret('tot', tm + 24 * H)).status === 200);

  // LE FORFAIT : le chef du clan 3 (aurel) n'a pas de 200 m
  for (const k of ['q1', 'q2']) await N.entrer(db, { test: true, t: tm, nameKey: k, name: nom(k), choix: 3 });
  await pret('q1'); await pret('q2');
  r = await pourLaPlace(tm, 'q1', 26000);
  ok('q1 court, le chef aurel ne repond pas', r.corps.chef.etat === 'attente');
  await regler(tm + 23 * H);
  ok('avant l\'echeance, aurel reste chef', (await tab(tm + 23 * H)).equipes[3].chef_key === 'aurel');
  await regler(tm + 25 * H);
  S = await tab(tm + 25 * H);
  ok('apres 24 h sans 200 m du chef : forfait, q1 chef', S.equipes[3].chef_key === 'q1' && S.couronnes.some(c => c.a === 'Q1' && c.forfait), S.couronnes);
  ok('q2, qui n\'a pas couru, expire', S.equipes[3].pretendants.length === 0);

  // LA PAUSE
  ok('la pause prolonge l\'echeance', N.echeance(C.pause.debut - H) === C.pause.debut - H + 24 * H + (C.pause.fin - C.pause.debut));
  ok('hors pause, 24 h', N.echeance(tm) === tm + 24 * H);
  ok('pas de demande pendant la pause', (await pret('p6', C.pause.debut + H)).corps.raison === 'ferme');
  ok('le tableau annonce la regle (6 pretendants)', S.regles.pretendants === 6 && S.regles.epreuve_chef === '200s');
}

titre('le canal');
ok('ferme en production avant le 7/12', N.ouvert(false, Date.parse('2026-12-06T23:59:59+01:00')) === false);
ok('ouvert en production le 7/12 a minuit', N.ouvert(false, Date.parse('2026-12-07T00:00:00+01:00')) === true);
ok('ouvert en production pendant la finale', N.ouvert(false, Date.parse('2026-12-24T12:00:00+01:00')) === true);
ok('ferme en production le 1/1', N.ouvert(false, Date.parse('2027-01-01T00:00:00+01:00')) === false);
ok('le jeu ouvre a la meme minute que le serveur', (() => {
  const src = readFileSync(new URL('../src/game/canal.ts', import.meta.url), 'utf8');
  const m = src.match(/OUVERTURE_NOEL_EQUIPES = Date\.parse\('([^']+)'\)/);
  const f = src.match(/FERMETURE_NOEL_EQUIPES = Date\.parse\('([^']+)'\)/);
  return m && f && Date.parse(m[1]) === N.CALENDRIER.vote && Date.parse(f[1]) === N.CALENDRIER.ferme;
})());
ok('ouvert sur le canal de test', N.ouvert(true) === true);

console.log(e ? `\n✗ ${e} echec(s)` : '\n✓ tout passe');
process.exit(e ? 1 : 0);
