// Plusieurs distances sur une piste du direct (src/salle.js, `etape`).
// node worker/test/salle-etapes.test.mjs
import assert from 'node:assert/strict';
import { SalleDirecte } from '../src/salle.js';

// Les minuteurs de la salle (fermeture, inactivite) ne doivent pas tenir le
// test eveille : on les neutralise.
const vraiSetTimeout = globalThis.setTimeout;
const minuteurs = [];
globalThis.setTimeout = (f, ms) => { const m = { f, ms }; minuteurs.push(m); return m; };
globalThis.clearTimeout = (m) => { const i = minuteurs.indexOf(m); if (i >= 0) minuteurs.splice(i, 1); };

function salle(epreuves, max, tournoi = false) {
  const s = new SalleDirecte({}, {});
  s.epreuves = epreuves; s.max = max; s.code = '';
  s.tournoi = null;
  const recus = [];
  const ws = [];
  for (let k = 0; k < max; k++) {
    const w = { send: (t) => recus.push({ k, m: JSON.parse(t) }) };
    s.joueurs.set(w, { id: 'j' + k, nom: 'J' + k, pret: false, d: 0, c: null, fin: null,
      parti: false, couloir: null, forfait: false, mordu: null, etapes: [] });
    ws.push(w);
  }
  if (tournoi) s.tournoi = { etat: 'inscription', manche: 0, manches: 0, en_lice: [], elimines: [], champion: null, prochaine_a: null };
  s.hote = 'j0';
  const dire = (k, m) => s.recu(ws[k], JSON.stringify(m));
  return { s, recus, dire, ws };
}
const derniers = (recus, t) => recus.filter(r => r.m.t === t).map(r => r.m);

// 1. Deux coureurs, 100 m puis 200 m.
{
  const { s, recus, dire } = salle(['100', '200'], 2);
  dire(0, { t: 'pret', pret: true }); dire(1, { t: 'pret', pret: true });
  assert.ok(s.departA, 'premier pistolet');
  assert.equal(s.etape, 0);
  const d0 = s.departA;
  // Une arrivee avant la derniere distance est refusee : elle passe par `etape`.
  dire(0, { t: 'fini', ms: 10500 });
  assert.equal([...s.joueurs.values()][0].fin, null);
  dire(0, { t: 'etape', i: 0, ms: 10500 });
  assert.equal(s.etape, 0, "on attend l'autre");
  dire(1, { t: 'etape', i: 0, ms: 10800 });
  assert.equal(s.etape, 1, 'la distance suivante part');
  assert.ok(s.departA > d0 || s.departA >= Date.now());
  const etat = derniers(recus, 'salle').at(-1);
  assert.equal(etat.etape, 1);
  assert.equal(etat.depart_a, s.departA);
  // Une position de la distance d'avant est jetee.
  dire(0, { t: 'pos', d: 99, e: 0 });
  assert.equal([...s.joueurs.values()][0].d, 0);
  dire(0, { t: 'pos', d: 5, e: 1 });
  assert.equal([...s.joueurs.values()][0].d, 5);
  // Les arrivees au cumul.
  dire(0, { t: 'fini', ms: 10500 + 21000 });
  dire(1, { t: 'fini', ms: 10800 + 20500 });
  const r = derniers(recus, 'resultat').at(-1);
  assert.ok(r, 'verdict');
  assert.equal(r.classement[0].id, 'j1');  // 31300 contre 31500
  assert.equal(r.classement[0].ms, 31300);
  const fin = derniers(recus, 'fini').filter(m => !m.abandon).at(-1);
  assert.equal(fin.etape_ms, 20500, 'le chrono de la derniere distance voyage avec le cumul');
  // La revanche repart de la premiere distance.
  dire(0, { t: 'pret', pret: true }); dire(1, { t: 'pret', pret: true });
  assert.equal(s.etape, 0);
}

// 2. Un abandon a la premiere distance : l'autre enchaine seul, puis le verdict.
{
  const { s, recus, dire } = salle(['60', '100', '200'], 2);
  dire(0, { t: 'pret', pret: true }); dire(1, { t: 'pret', pret: true });
  dire(0, { t: 'etape', i: 0, ms: 6800 });
  dire(1, { t: 'abandon' });
  assert.equal(s.etape, 1);
  dire(0, { t: 'etape', i: 1, ms: 10400 });
  assert.equal(s.etape, 2);
  dire(0, { t: 'fini', ms: 6800 + 10400 + 21000 });
  const r = derniers(recus, 'resultat').at(-1);
  assert.equal(r.classement[0].id, 'j0');
  assert.equal(r.classement[1].abandon, true);
}

// 3. Une seule distance : rien ne change.
{
  const { s, recus, dire } = salle(['100'], 2);
  dire(0, { t: 'pret', pret: true }); dire(1, { t: 'pret', pret: true });
  dire(0, { t: 'etape', i: 0, ms: 10500 });
  assert.equal([...s.joueurs.values()][0].etapes.length, 0);
  dire(0, { t: 'fini', ms: 10500 }); dire(1, { t: 'fini', ms: 10600 });
  const r = derniers(recus, 'resultat').at(-1);
  assert.equal(r.classement[0].ms, 10500);
  assert.equal(derniers(recus, 'fini').at(-1).etape_ms, undefined);
}

// 4. Tournoi a trois, deux distances : chaque manche court les deux.
{
  const { s, recus, dire } = salle(['100', '200'], 3, true);
  for (const k of [0, 1, 2]) dire(k, { t: 'pret', pret: true });
  assert.equal(s.tournoi.etat, 'manche');
  for (const k of [0, 1]) dire(k, { t: 'etape', i: 0, ms: 10500 + k * 100 });
  assert.equal(s.etape, 0);
  // Le retardataire : la limite de la manche le fait abandonner, et la
  // distance suivante part sans lui.
  s.cloreManche();
  assert.equal(s.etape, 1);
  assert.equal(s.tournoi.etat, 'manche');
  dire(0, { t: 'fini', ms: 10500 + 21000 });
  dire(1, { t: 'fini', ms: 10600 + 21500 });
  const r = derniers(recus, 'resultat').at(-1);
  assert.deepEqual(r.tournoi.elimines, ['j2']);
  assert.equal(s.tournoi.etat, 'pause');
  // La finale repart de la premiere distance.
  dire(0, { t: 'pret', pret: true }); dire(1, { t: 'pret', pret: true });
  assert.equal(s.tournoi.etat, 'manche');
  assert.equal(s.etape, 0);
}

// 5. L'hote part a ceux qui sont la : quatre presents sur cinq couloirs.
{
  const { s, dire, ws } = salle(['60'], 5, true);
  // Le cinquieme n'est jamais venu.
  s.joueurs.delete(ws[4]);
  for (const k of [1, 2, 3]) dire(k, { t: 'pret', pret: true });
  assert.equal(s.tournoi.etat, 'inscription', 'la piste attend son cinquieme');
  dire(1, { t: 'lancer' });
  assert.equal(s.max, 5, "seul l'hote peut lancer");
  dire(0, { t: 'lancer' });
  assert.equal(s.max, 4);
  assert.equal(s.tournoi.etat, 'manche', 'le tournoi part a quatre');
  assert.equal(s.tournoi.manches, 3);
}
// 6. Tournoi ramene a deux : une course simple.
{
  const { s, dire, ws } = salle(['100'], 4, true);
  s.joueurs.delete(ws[3]); s.joueurs.delete(ws[2]);
  dire(1, { t: 'pret', pret: true });
  dire(0, { t: 'lancer' });
  assert.equal(s.tournoi, null);
  assert.ok(s.departA, 'le duel part');
}
// 7. Un desistement en pleine course : les autres ont leur verdict.
{
  const { s, recus, dire, ws } = salle(['100'], 3);
  for (const k of [0, 1, 2]) dire(k, { t: 'pret', pret: true });
  dire(0, { t: 'fini', ms: 10500 }); dire(1, { t: 'fini', ms: 10700 });
  assert.equal(derniers(recus, 'resultat').length, 0);
  s.parti(ws[2]);
  const r = derniers(recus, 'resultat').at(-1);
  assert.ok(r, 'verdict sans le partant');
  assert.equal(r.partants, 2);
}
// 8. Pareil entre deux distances : la suivante part sans lui.
{
  const { s, dire, ws } = salle(['100', '200'], 3);
  for (const k of [0, 1, 2]) dire(k, { t: 'pret', pret: true });
  dire(0, { t: 'etape', i: 0, ms: 10500 }); dire(1, { t: 'etape', i: 0, ms: 10700 });
  assert.equal(s.etape, 0);
  s.parti(ws[2]);
  assert.equal(s.etape, 1);
}
// 9. A deux, l'un part en pleine course : le verdict rendu, sa place se rouvre et la piste n'est plus « complete ».
{
  const { s, recus, dire, ws } = salle(['100'], 2);
  for (const k of [0, 1]) dire(k, { t: 'pret', pret: true });
  s.parti(ws[1]);
  assert.equal(s.max, 1, 'pendant la course, on tranche avec celui qui reste');
  dire(0, { t: 'fini', ms: 10500 });
  assert.equal(derniers(recus, 'resultat').length, 1);
  assert.equal(s.max, 2);
  assert.ok(s.joueurs.size < s.max, "l'ami peut revenir");
  dire(0, { t: 'pret', pret: true });
  assert.equal(s.departA, null, 'la revanche attend le second couloir');
}
// 10. Une piste ouverte expres a un couloir n'en gagne pas un second.
{
  const { s, dire } = salle(['100'], 1);
  dire(0, { t: 'pret', pret: true }); dire(0, { t: 'fini', ms: 10500 });
  assert.equal(s.max, 1);
}

globalThis.setTimeout = vraiSetTimeout;
console.log('salle-etapes : ok');
