// L'attente avant le coup, au Championnat de France (test et public) : 13 s au premier depart, 4 s partout ailleurs.
//   node tools/starter-attente-test.mjs
import { SalleChampionnat } from '../worker/src/salle-championnat.js';

let rate = 0;
const ok = (nom, vu, attendu) => {
  const bon = Math.abs(vu - attendu) < 60;
  if (!bon) rate++;
  console.log(`  ${bon ? 'ok' : 'RATE'}  ${nom} : ${vu} ms${bon ? '' : `, attendu ${attendu}`}`);
};

async function salle({ test, echelon = 'national', zone = 'FR', n = 8, at = 29500 }) {
  const s = new SalleChampionnat({}, {});
  s.test = test;
  s.ctx = { edition: 'E', echelon, zone, phase: 'series', course: 1, epreuve: '60', grille: [] };
  s.phase = 'ouverte'; s.at = Date.now() + at;
  for (let i = 1; i <= n; i++) s.coureurs.set('c' + i, { cle: 'c' + i, nom: 'C' + i, couloir: i, ws: {}, statut: 'attente', d: 0, fin: null });
  const t0 = Date.now();
  await s.appel();
  const coup = s.departA - t0, fin = s.presentationA == null ? null : s.presentationA + n * 3000 - t0;
  s.fautifs = [{ cle: 'c1', ms: -50 }];
  const t1 = Date.now();
  if (n > 1) s.rappel(s.departN);
  const apres = s.departA - t1;
  s.toutArreter();
  return { coup, attente: fin == null ? null : coup - fin, debut: fin == null ? null : fin - n * 3000, apres };
}

for (const test of [true, false]) {
const fr = await salle({ test }), canal = test ? 'test' : 'production';
ok(canal + ', France : de la presentation au coup', fr.attente, 13000);
ok(canal + ', France : la presentation garde son heure', fr.debut, 1500);
ok(canal + ', France : apres un faux depart', fr.apres, 6500 + 4000);
ok(canal + ', France, seul en piste : a l heure du calendrier', (await salle({ test, n: 1 })).coup, 29500);
}
for (const [nom, o] of [['production, region', { test: false, echelon: 'regional', zone: 'IDF' }], ['test, region', { test: true, echelon: 'regional', zone: 'IDF' }], ['test, autre pays', { test: true, zone: 'BE' }]]) {
  const r = await salle(o);
  ok(`${nom} : de la presentation au coup`, r.attente, 4000);
  ok(`${nom} : le coup a l heure`, r.coup, 29500);
}
console.log(rate ? `${rate} controle(s) rate(s)` : 'tout passe');
process.exit(rate ? 1 : 0);
