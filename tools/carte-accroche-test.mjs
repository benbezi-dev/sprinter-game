// L'ACCROCHE DE LA CARTE « RÉSULTATS » SUIT LA COURSE.
//
// Le 19/12, l'auteur : la carte disait « Sans appel » a chaque course, meme
// serree. Ce test fixe ce que chaque situation doit raconter.
//
//     node tools/carte-accroche-test.mjs
import { lireLaCourse } from '../src/game/carte-accroche.ts';

let ko = 0;
const ok = (nom, v) => { console.log(`${v ? 'ok ' : 'KO '} ${nom}`); if (!v) ko++; };
const course = (phase, chronos, extra = {}) => ({
  phase, directs: phase === 'finale' ? 0 : 2, fauxDeparts: 0, forfaits: 0,
  arr: chronos.map((ms, i) => ({ nom: `Coureur ${i + 1}`, ms })), ...extra,
});
const texte = a => a.morceaux.map(m => m.t).join('');

// La carte du 27/09 (demie 1) : vainqueur loin devant, mais la 2e place s'est
// jouee a 54 ms. Le titre reste « Sans appel », la phrase dit la qualification.
let a = lireLaCourse(course('demies', [8787, 9033, 9087, 9112, 9119, 9128, 9149]), true);
ok('vainqueur large : Sans appel', a.cle === 'domination' && a.l1 === 'Sans' && a.l2 === 'appel');
ok('… et la qualification arrachée est dite', /Coureur 2 arrache la dernière place qualificative pour 0,054 s devant Coureur 3/.test(texte(a)));

a = lireLaCourse(course('series', [6912, 6915, 7010, 7100]), true);
ok('3 ms : photo-finish', a.cle === 'photo' && a.l1 === 'Au millième');

a = lireLaCourse(course('series', [6900, 6935, 7100, 7200]), true);
ok('35 ms sur 6,9 s : à la poitrine', a.cle === 'poitrine');

a = lireLaCourse(course('series', [6900, 6980, 7150, 7300]), true);
ok('80 ms : coude à coude, pas sans appel', a.cle === 'coude' && a.l2 === 'à coude');

a = lireLaCourse(course('series', [6900, 7030, 7250, 7400]), true);
ok('130 ms : victoire nette', a.cle === 'nette');

a = lireLaCourse(course('series', [6900, 7120, 7300, 7400]), true);
ok('220 ms : sans appel', a.cle === 'domination');

a = lireLaCourse(course('series', [6900, 7300, 7400, 7500]), true);
ok('400 ms : en solitaire', a.cle === 'solitaire');

a = lireLaCourse(course('series', [6900, 6970, 7010, 7030, 7300]), true);
ok('4 premiers en 130 ms : dans un mouchoir', a.cle === 'mouchoir' && /Les 4 premiers tiennent en 0,13 s/.test(texte(a)));

a = lireLaCourse(course('series', [6900, 7000, 7004, 7300]), true);
ok('qualification à 4 ms : ticket au millième', a.cle === 'qualif-millieme');

a = lireLaCourse(course('series', [6900, 7000, 7040, 7300]), true);
ok('qualification à 40 ms, victoire pas large : ticket arraché', a.cle === 'qualif-arrachee');

a = lireLaCourse(course('series', [6900, 7000, 7300, 7400], { fauxDeparts: 1 }), true);
ok('faux départ', a.cle === 'faux-depart' && /1 faux départ/.test(texte(a)));

a = lireLaCourse(course('series', [6900, 6900, 7300]), true);
ok('même millième : ex æquo', a.cle === 'ex-aequo' && /finissent dans le même millième/.test(texte(a)));

a = lireLaCourse(course('series', [6900]), true);
ok('un seul arrivant : verdict', a.cle === 'verdict');

// La finale garde « Champion de France » : l'histoire passe au surtitre.
a = lireLaCourse(course('finale', [6800, 6806, 6900, 7000]), true);
ok('finale au millième : SACRÉ AU MILLIÈME', a.sur === 'SACRÉ AU MILLIÈME');
a = lireLaCourse(course('finale', [6800, 7050, 7100, 7130, 7300]), true);
ok('finale large, bronze à 30 ms : PODIUM ARRACHÉ', a.sur === 'PODIUM ARRACHÉ' && /Coureur 3 prend le bronze pour 0,030 s devant Coureur 4/.test(texte(a)));
a = lireLaCourse(course('finale', [6800, 7050, 7200, 7400]), true);
ok('finale large : SACRE SANS APPEL', a.sur === 'SACRE SANS APPEL');
ok('finale : pas de phrase de qualification', !/qualificative/.test(texte(a)));

// En anglais.
a = lireLaCourse(course('series', [6900, 6980, 7150, 7300]), false);
ok('EN : neck and neck', a.sur === 'NECK AND NECK' && a.l1 === 'Neck and');

// Sur 200 m (21 s), 0,15 s n'est plus un écart large.
a = lireLaCourse(course('series', [21000, 21150, 21600, 21800]), true);
ok('200 m, 150 ms : coude à coude (rapport au chrono)', a.cle === 'coude');

console.log(ko ? `\n${ko} échec(s)` : '\ntout est bon');
process.exit(ko ? 1 : 0);
