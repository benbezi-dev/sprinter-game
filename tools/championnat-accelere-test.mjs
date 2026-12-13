// LE CHAMPIONNAT ACCELERE ATTEND SON JOUEUR, ET LE MENE JUSQU'AU BOUT (13/12/2026).
//   wrangler dev --local depuis worker/, puis BASE=http://127.0.0.1:8791 node tools/championnat-accelere-test.mjs   (~5 min)
const B = process.env.BASE || 'http://127.0.0.1:8791', WS = B.replace(/^http/, 'ws');
const attendre = ms => new Promise(r => setTimeout(r, ms)), MIN = 60_000;
let rates = 0;
const ok = (nom, cond, detail) => { console.log(`   ${cond ? '✓' : '✗'} ${nom}${cond || detail == null ? '' : ' — ' + detail}`); if (!cond) rates++; };
const ADMIN = { 'Content-Type': 'application/json', 'X-Sprinter-Admin': process.env.ADMIN_CLE || 'cle-de-test-locale-uniquement' };
const acces = await fetch(B + '/test/admin/creer', { method: 'POST', headers: ADMIN, body: JSON.stringify({ nom: 'harnais-accelere' }) }).then(r => r.json());
const H = { ...ADMIN, 'X-Sprinter-Test': acces.code }, LIBRE = { 'Content-Type': 'application/json', 'X-Sprinter-Test': acces.code };
const post = (u, b, h = H) => fetch(B + u, { method: 'POST', headers: h, body: JSON.stringify(b || {}) }).then(r => r.json());
const edition = id => fetch(B + '/champ/edition/' + id, { headers: H }).then(r => r.json());
const NOM = 'Repete' + Date.now().toString(36).slice(-4), CLE = NOM.toLowerCase();
const ouvrir = () => post('/champ/ouvrir', { express: true, joueur: NOM, zone: 'FR', epreuve: '60' }, LIBRE);
const passage = t => post('/champ/ranger', { maintenant: t });
const maCourse = e => e.partants.find(p => p.name_key === CLE && p.phase === e.phase)?.course;
const monHeure = e => e.calendrier.find(r => r.phase === e.phase && r.course === maCourse(e))?.at;

function entrer(e) {
  const c = { etat: null, role: null, resultat: null, rappels: 0 };
  const q = new URLSearchParams({ name: NOM, device: 'harnais-accelere-' + CLE, acces: acces.code });
  c.ws = new WebSocket(`${WS}/champ/salle/${e.id}/${e.phase}/${maCourse(e)}?${q}`);
  c.ws.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.t === 'bienvenue') c.role = m.role; if (m.champ) c.etat = m; if (m.t === 'resultat') c.resultat = m; if (m.t === 'rappel') { c.rappels++; c.etat = m; } });
  c.dire = o => c.ws.send(JSON.stringify(o));
  return c;
}
const quand = async (f, max) => { const fin = Date.now() + max; while (Date.now() < fin) { if (f()) return true; await attendre(50); } return false; };

const un = await ouvrir();
ok('le premier championnat s ouvre', !!un.edition, JSON.stringify(un));
const deux = await ouvrir();
ok('recommencer en ouvre un autre a la place', !!deux.edition && deux.edition !== un.edition, JSON.stringify(deux));
ok('l ancien est annule', (await edition(un.edition)).etat === 'annulee');
let e = await edition(deux.edition);

// personne n'entre : trois passages de la tache planifiee, une demi-heure
for (const m of [10, 20, 30]) await passage(Date.now() + m * MIN);
e = await edition(e.id);
ok('sans lui, sa serie n est pas rangee', !e.resultats.some(r => r.phase === 'series' && r.course === maCourse(e)));
ok('et elle reste devant', Math.abs(monHeure(e) - (Date.now() + 44 * MIN)) < 10_000, `${((monHeure(e) - Date.now()) / MIN).toFixed(1)} min`);

// il entre, ressort avant l'appel, puis revient
let c = entrer(e);
ok('il entre dans sa salle, en coureur', await quand(() => c.role === 'coureur', 5000), c.role);
ok('la course est a vingt-cinq secondes', Math.abs(c.etat.champ.at - Date.now() - 25_000) < 3000, `${c.etat.champ.at - Date.now()} ms`);
await attendre(500);
e = await edition(e.id);
ok('le calendrier a suivi', Math.abs(monHeure(e) - Date.now() - 25_000) < 5000, `${monHeure(e) - Date.now()} ms`);
c.ws.close(); await attendre(34_000);
c = entrer(e); await quand(() => c.role, 5000);
ok('ressorti avant l appel, il n est pas forfait', c.role === 'coureur' && c.etat.champ.etat === 'ouverte', `${c.role} ${c.etat?.champ?.etat}`);

for (const phase of ['series', 'demies', 'finale']) {
  if (phase !== 'series') { c = entrer(e); await quand(() => c.role, 5000); }
  ok(`${phase} : en piste`, c.role === 'coureur' && await quand(() => c.etat.depart_a, 45_000), c.role);
  console.log(`   ${phase} : coup de pistolet dans ${((c.etat.depart_a - Date.now()) / 1000).toFixed(1)} s`);
  const d1 = c.etat.depart_a;
  if (phase === 'series') {          // faux depart : carton rouge, aucun chrono
    await quand(() => Date.now() > d1 - 700, 60_000); c.dire({ t: 'faux_depart', ms: -600, n: 1 });
  } else {                           // bon dernier
    await quand(() => Date.now() >= c.etat.depart_a + 200 && (phase === 'finale' || c.rappels), 90_000);
    c.dire({ t: 'fini', ms: 12_000, n: c.rappels + 1 });
  }
  ok(`${phase} : la course a un resultat`, await quand(() => c.resultat, 60_000));
  // series et finale : il quitte la salle ; demies : il y reste, le tour avance quand meme au bout d'une minute
  const reste = phase === 'demies', fin = Date.now();
  await attendre(800); if (!reste) c.ws.close();
  do { await attendre(500); e = await edition(e.id); }
  while (e.phase === phase && e.etat !== 'terminee' && Date.now() - fin < 90_000);
  const moi = e.resultats.find(r => r.phase === phase && r.name_key === CLE), s = (Date.now() - fin) / 1000;
  console.log(`   ${phase} : ${moi?.ms ?? moi?.motif}, tour clos ${s.toFixed(1)} s apres l'arrivee`);
  ok(`${phase} : le tour se clot sans attendre`, s < (reste ? 65 : 12));
  const courues = new Set(e.resultats.filter(r => r.phase === phase).map(r => r.course)).size;
  ok(`${phase} : toutes ses courses ont un resultat`, courues === { series: 4, demies: 2, finale: 1 }[phase], courues);
  if (phase !== 'finale') {
    ok(`${phase} : battu, il passe quand meme`, e.phase !== phase && !!maCourse(e));
    ok(`${phase} : une seule qualification, une phase pleine`, e.partants.filter(p => p.phase === e.phase).length === { series: 16, demies: 8 }[phase]);
    ok(`${phase} : sa course suivante est ouverte`, monHeure(e) - Date.now() < 15 * MIN, `${((monHeure(e) - Date.now()) / MIN).toFixed(1)} min`);
  } else ok('le championnat va jusqu au sacre', e.etat === 'terminee' && !!e.champion, e.etat);
  if (reste) c.ws.close();
}
console.log(rates ? `✗ ${rates} ECHEC(S)` : '✓ TOUT PASSE'); process.exit(rates ? 1 : 0);
