// La fusion de deux profils (src/game/profil-fusion.js), sans navigateur.
//   node tools/profil-fusion-test.mjs
import { fusionnerProfils, fusionnerCle } from '../src/game/profil-fusion.js';

let echecs = 0;
const ok = (nom, cond, detail) => {
  console.log(`   ${cond ? '✓' : '✗'} ${nom}${cond || !detail ? '' : ' — ' + detail}`);
  if (!cond) echecs++;
};
const J = JSON.stringify, P = JSON.parse;

// ---------------------------------------------- le telephone neuf
const ancien = {
  sprinter_web_v1: J({ scores: { '100:0': [10.5, 11.2] }, runs: { '100': [70.1] }, furthest: { '100': 4 }, lang: 'fr' }),
  sprinter_history: J([{ r: '100', t: 10.5, m: 'campaign', l: 0, d: 2000 }, { r: '100', t: 11.2, m: 'campaign', l: 0, d: 1000 }]),
  sprinter_legende_v1: J({ plusLoin: 3, accomplies: 0, meilleurs: { plage: 12.3 } }),
  sprinter_carrieres_gagnees_v1: J({ total: 4, par: { '100': 4 }, premiere: 1, derniere: 9, avant: 6 }),
  sprinter_vestiaire: J({ gagnes: ['aurel'], porte: 'aurel' }),
  'halloween2026.v1': J({ v: 1, tenues: 5, dernierJour: 50, sc: 'x' }),
};
// Ce qu'un appareil reinstalle tient avant restauration : la course d'initiation.
const neuf = {
  sprinter_web_v1: J({ scores: { '100:0': [12.9] }, runs: { '100': [] }, furthest: { '100': 0 }, lang: 'en' }),
  sprinter_history: J([{ r: '100', t: 12.9, m: 'campaign', l: 0, d: 3000 }]),
  sprinter_carrieres_gagnees_v1: J({ total: 0, par: {}, premiere: 0, derniere: 0, avant: 0 }),
  'halloween2026.v1': J({ v: 1, tenues: 0, dernierJour: 60, sc: 'y' }),
};
console.log('\n── LE TELEPHONE NEUF RECOIT L\'ANCIEN ──');
const f = fusionnerProfils(neuf, ancien);
const w = P(f.sprinter_web_v1);
ok('les chronos des deux appareils sont gardes', J(w.scores['100:0']) === J([10.5, 11.2, 12.9]), J(w.scores));
ok('le meilleur parcours revient', J(w.runs['100']) === J([70.1]));
ok('l\'etape la plus loin est la plus haute', w.furthest['100'] === 4);
ok('la langue reste celle de cet appareil', w.lang === 'en');
const h = P(f.sprinter_history);
ok('l\'historique reunit les deux, le plus recent d\'abord', h.length === 3 && h[0].d === 3000 && h[2].d === 1000);
ok('la Legende revient', P(f.sprinter_legende_v1).plusLoin === 3);
const c = P(f.sprinter_carrieres_gagnees_v1);
ok('le compte des carrieres est pris entier (4 + 6), jamais additionne', c.total === 4 && c.avant === 6);
ok('le skin gagne revient, et reste porte', J(P(f.sprinter_vestiaire)) === J({ gagnes: ['aurel'], porte: 'aurel' }));
ok('le carnet le plus avance est pris tel quel, sceau compris', f['halloween2026.v1'] === ancien['halloween2026.v1']);

console.log('\n── LA MEME HISTOIRE DES DEUX COTES ──');
const deux = fusionnerProfils(f, f);
ok('fusionner deux fois la meme chose ne double rien', J(deux) === J(f));
const encore = fusionnerProfils(f, ancien);
ok('refusionner l\'ancien ne double aucun chrono', P(encore.sprinter_history).length === 3
  && P(encore.sprinter_web_v1).scores['100:0'].length === 3);

console.log('\n── DEUX TELEPHONES QUI ONT JOUE CHACUN ──');
const a = { sprinter_legende_v1: J({ plusLoin: 2, accomplies: 1, meilleurs: { plage: 12, kyoto: 14 } }),
            sprinter_defis_vedettes_battus: J({ 'aurel:100': true }),
            sprinter_defis_vedettes: J({ aurel: 9.1 }),
            'sprinter.longueur.v1': J({ debloque: 2, plusLoin: 2, pb: { m: 7.1 }, marques: [{ m: 7.1, etape: 1 }] }) };
const b = { sprinter_legende_v1: J({ plusLoin: 4, accomplies: 0, meilleurs: { plage: 11.5 } }),
            sprinter_defis_vedettes_battus: J({ 'meba:200': true }),
            sprinter_defis_vedettes: J({ aurel: 8.9, meba: 9.5 }),
            'sprinter.longueur.v1': J({ debloque: 3, plusLoin: 1, pb: { m: 6.8 }, marques: [{ m: 6.8, etape: 2 }] }) };
const ab = fusionnerProfils(a, b);
const l = P(ab.sprinter_legende_v1);
ok('Legende : le plus loin et le meilleur de chaque lieu', l.plusLoin === 4 && l.accomplies === 1
  && l.meilleurs.plage === 11.5 && l.meilleurs.kyoto === 14);
ok('vedettes battues : l\'union', J(P(ab.sprinter_defis_vedettes_battus)) === J({ 'aurel:100': true, 'meba:200': true }));
ok('vedettes : le meilleur temps', J(P(ab.sprinter_defis_vedettes)) === J({ aurel: 8.9, meba: 9.5 }));
const s = P(ab['sprinter.longueur.v1']);
ok('saut : deblocage max, meilleure marque, marques reunies', s.debloque === 3 && s.plusLoin === 2
  && s.pb.m === 7.1 && s.marques.length === 2 && s.marques[0].m === 7.1);

console.log('\n── LA CARRIERE D\'ATHLETE ──');
{
  const vieille = J({ v: 2, nee: 1000, semaine: 300, jour: 2, heure: 600, nom: 'ANCIENNE' });
  const neuve = J({ v: 2, nee: 2000, semaine: 1, jour: 0, heure: 420, nom: 'NEUVE' });
  const plusLoin = J({ v: 2, nee: 1000, semaine: 300, jour: 3, heure: 420, nom: 'ANCIENNE' });
  const sansNee = J({ v: 2, semaine: 50, nom: 'AVANT' });
  ok('une carriere recommencee n\'est pas ecrasee par l\'ancienne', P(fusionnerCle('sprinter_athlete_v1', neuve, vieille)).nom === 'NEUVE');
  ok('ni dans l\'autre sens', P(fusionnerCle('sprinter_athlete_v1', vieille, neuve)).nom === 'NEUVE');
  ok('la meme carriere : la plus avancee, entiere', fusionnerCle('sprinter_athlete_v1', vieille, plusLoin) === plusLoin);
  ok('un telephone neuf reprend la carriere', fusionnerCle('sprinter_athlete_v1', null, vieille) === vieille);
  ok('une sauvegarde d\'avant `nee` cede a une carriere datee', P(fusionnerCle('sprinter_athlete_v1', sansNee, vieille)).nom === 'ANCIENNE');
  ok('la carriere fait partie du profil', 'sprinter_athlete_v1' in fusionnerProfils({ sprinter_athlete_v1: vieille }, {}));
  const v1 = J([{ nee: 3, nom: 'C' }, { nee: 1, nom: 'A' }]), v2 = J([{ nee: 2, nom: 'B' }, { nee: 1, nom: 'A' }]);
  const v = P(fusionnerCle('sprinter_athlete_vitrine_v1', v1, v2));
  ok('vitrine : l\'union des carrieres finies, sans doublon, les plus recentes d\'abord', J(v.map(t => t.nom)) === J(['C', 'B', 'A']));
  ok('vitrine : 20 au plus', P(fusionnerCle('sprinter_athlete_vitrine_v1', J(Array.from({ length: 30 }, (_, i) => ({ nee: i }))), J([{ nee: 99 }]))).length === 20);
}

console.log('\n── LE MESSAGE DE LA LEGENDE ──');
{
  const M = 'sprinter_legende_message_v1', C = 'sprinter_carrieres_gagnees_v1';
  const tel = (total, m) => ({ [C]: J({ total, avant: 0 }), ...(m ? { [M]: J(m) } : {}) });
  const victoires = p => { const m = P(p[M] ?? 'null'); return m ? P(p[C]).total - m.depart : null; };
  ok('reinstallation : les victoires depuis le message reviennent', victoires(fusionnerProfils({}, tel(22, { lu: 5, depart: 12 }))) === 10);
  const neuf = fusionnerProfils(tel(0, { lu: 9, depart: 0 }), tel(25));
  ok('message lu sur un telephone neuf, puis le nom repris : rien d\'avant n\'entre', victoires(neuf) === 0, neuf[M]);
  const deux = fusionnerProfils(tel(20, { lu: 5, depart: 15 }), tel(12, { lu: 7, depart: 4 }));
  ok('deux telephones : le plus grand nombre de victoires, jamais la somme', victoires(deux) === 8 && P(deux[M]).lu === 5, deux[M]);
  ok('refusionner ne change rien', J(fusionnerProfils(deux, tel(12, { lu: 7, depart: 4 }))) === J(deux));
  // Relecture du 26/12 : un ancien joueur (`avant` haut, `total` bas) gagne sur un telephone neuf, puis reprend son nom.
  const cpt = (total, avant, m) => ({ [C]: J({ total, avant }), ...(m ? { [M]: J(m) } : {}) });
  for (const [v, t, av] of [[6, 1, 20], [9, 0, 10], [12, 1, 20], [6, 8, 5], [6, 0, 3]]) {
    const n = cpt(v, 0, { lu: 9, depart: 0 }), vieux = cpt(t, av), x = fusionnerProfils(n, vieux), y = fusionnerProfils(vieux, n);
    ok(`${v} victoires sur un telephone neuf, profil ancien ${t} + ${av} : aucune perdue, aucune ajoutee`, victoires(x) === v && victoires(y) === v
      && P(x[C]).avant === (t + av > v ? av : 0) && victoires(fusionnerProfils(x, vieux)) === v && victoires(fusionnerProfils(x, x)) === v, x[C] + x[M]);
  }
  ok('sans message des deux cotes, rien n\'est invente', !(M in fusionnerProfils(tel(3), tel(8))));
  const d = fusionnerProfils({ sprinter_legende_v1_200: J({ plusLoin: 2, meilleurs: { a: 21 } }) }, { sprinter_legende_v1_200: J({ plusLoin: 5, accomplies: 1, meilleurs: { a: 20 } }), sprinter_legende_v1_400: J({ plusLoin: 1 }) });
  ok('la Legende du 200 et du 400 m suit le joueur', P(d.sprinter_legende_v1_200).plusLoin === 5 && P(d.sprinter_legende_v1_200).meilleurs.a === 20 && 'sprinter_legende_v1_400' in d);
}

console.log('\n── CE QUI NE SE LIT PAS ──');
ok('une valeur illisible ici cede a celle du serveur', fusionnerCle('sprinter_legende_v1', '{oups', a.sprinter_legende_v1) === a.sprinter_legende_v1);
ok('une valeur illisible au serveur ne remplace rien', fusionnerCle('sprinter_legende_v1', a.sprinter_legende_v1, '{oups') === a.sprinter_legende_v1);
ok('une piece d\'Halloween vue d\'un cote est vue', fusionnerCle('sprinter_halloween_piece_3_vue', null, '1') === '1');
ok('une cle hors profil n\'est pas copiee', !('sprinter_cle_admin' in fusionnerProfils({}, { sprinter_cle_admin: 'secret' })));

console.log(echecs ? `\n✗ ${echecs} echec(s)\n` : '\n✓ tout passe\n');
process.exit(echecs ? 1 : 0);
