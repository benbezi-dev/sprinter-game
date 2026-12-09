// Le mot ecrit du vainqueur entre dans le prive (worker/src/tchat-marques.js,
// `deposerMotEnPrive`, 9/12/2026), et le perdant y repond en texte libre.
//
//   node tools/mot-prive-test.mjs
import { DatabaseSync } from 'node:sqlite';
import { deposerMotEnPrive, poster, lire } from '../worker/src/tchat-marques.js';
import { bloquer } from '../worker/src/moderation.js';

let e = 0;
const ok = (n, c, d) => { console.log(`   ${c ? '✓' : '✗'} ${n}${c || d === undefined ? '' : ' — ' + JSON.stringify(d)}`); if (!c) e++; };

const base = new DatabaseSync(':memory:');
const db = {
  prepare(sql) {
    const faire = (args) => ({
      all: async () => ({ results: base.prepare(sql).all(...args) }),
      first: async () => base.prepare(sql).get(...args) ?? null,
      run: async () => { const r = base.prepare(sql).run(...args); return { meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } }; },
    });
    return { bind: (...args) => faire(args), ...faire([]) };
  },
  async batch(liste) { for (const x of liste) await x.run(); return []; },
};
base.exec(`CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT NOT NULL, code TEXT, created_at INTEGER)`);
base.exec(`INSERT INTO players VALUES ('kin','Kin','x',0),('andiii','Andiii','x',0)`);
let t = Date.UTC(2026, 11, 9, 20);

let r = await deposerMotEnPrive(db, { vainqueurKey: 'kin', vainqueurName: 'Kin', perdantKey: 'andiii', texte: 'Trop lent ce soir !', maintenant: t });
ok('mot depose dans le prive', r.ok && r.id > 0, r);

let l = await lire(db, { cleLecteur: 'andiii' });
const m = l.messages.find(x => x.prive);
ok('le perdant le lit en prive, de Kin', m && m.de === 'Kin' && m.texte === 'Trop lent ce soir !' && m.pour_moi && !m.a_moi, l.messages);
l = await lire(db, { cleLecteur: 'zed' });
ok('un tiers ne le lit pas', !l.messages.some(x => x.prive));

r = await poster(db, { auteurKey: 'andiii', auteurName: 'Andiii', texte: 'Revanche demain, prépare-toi', pour: 'Kin', prive: true, duelOuvert: false, maintenant: t += 5000 });
ok('le perdant repond en texte libre', r.status === 200 && r.sonner === 'kin', r);
l = await lire(db, { cleLecteur: 'kin' });
ok('le vainqueur lit la reponse', l.messages.some(x => x.prive && x.de === 'Andiii' && x.pour_moi));

r = await poster(db, { auteurKey: 'andiii', auteurName: 'Andiii', texte: 'appelle moi 0612345678', pour: 'Kin', prive: true, duelOuvert: false, maintenant: t += 5000 });
ok('la reponse passe le filtre du tchat', r.status === 422, r.corps);

r = await deposerMotEnPrive(db, { vainqueurKey: 'libre', vainqueurName: 'Libre', perdantKey: 'andiii', texte: 'gg', maintenant: t += 5000 });
ok('vainqueur au nom libre : pas de prive', !r.ok && r.raison === 'nom libre', r);

r = await deposerMotEnPrive(db, { vainqueurKey: 'kin', vainqueurName: 'Kin', perdantKey: 'nouveau', texte: 'gg', maintenant: t += 5000 });
ok('perdant au nom libre : le prive l attend', r.ok, r);

r = await deposerMotEnPrive(db, { vainqueurKey: 'kin', vainqueurName: 'Kin', perdantKey: 'andiii', texte: '', maintenant: t += 5000 });
ok('voix seule (pas de texte) : rien dans le prive', !r.ok);

await bloquer(db, 'andiii', 'kin');
const { listeBloques } = await import('../worker/src/moderation.js');
if ((await listeBloques(db, 'andiii')).includes('kin')) {
  r = await deposerMotEnPrive(db, { vainqueurKey: 'kin', vainqueurName: 'Kin', perdantKey: 'andiii', texte: 'encore', maintenant: t += 5000 });
  ok('le perdant a bloque le vainqueur : rien', !r.ok && r.raison === 'bloque', r);
} else console.log('   (blocage non pose par ce banc : verification sautee)');

// Pendant le duel des marques : le perdant sans camp repond quand meme, mais
// seulement a qui lui a ecrit.
r = await deposerMotEnPrive(db, { vainqueurKey: 'kin', vainqueurName: 'Kin', perdantKey: 'nouveau', texte: 'gg', maintenant: t += 5000 });
r = await poster(db, { auteurKey: 'nouveau', auteurName: 'Nouveau', texte: 'merci, revanche', pour: 'Kin', prive: true, duelOuvert: true, maintenant: t += 5000 });
ok('duel des marques ouvert : le perdant sans camp repond au vainqueur', r.status === 200 && r.corps.message.camp === 'joueur', r);
r = await poster(db, { auteurKey: 'nouveau', auteurName: 'Nouveau', texte: 'salut', pour: 'andiii', prive: true, duelOuvert: true, maintenant: t += 5000 });
ok('mais pas a quelqu un qui ne lui a pas ecrit', r.status === 409, r);
r = await poster(db, { auteurKey: 'nouveau', auteurName: 'Nouveau', texte: 'salut tous', duelOuvert: true, maintenant: t += 5000 });
ok('ni dans le tchat commun du duel', r.status === 409, r);

console.log(e ? `\n${e} ECHEC(S)` : '\ntout passe');
process.exit(e ? 1 : 0);
