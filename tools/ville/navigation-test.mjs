import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from 'esbuild';
const bundle = await build({
  stdin: {
    contents: `export * from './src/game/dimensions-amsalem';
               export * from './src/game/athlete/plan-ville';
               export * from './src/game/athlete/balades';
               export * from './src/game/athlete/secteurs';
               export * from './src/game/athlete/vie-quartiers';
               export * from './src/game/athlete/navigation';
               export * from './src/game/athlete/sol-ville'; export * from './src/game/athlete/jardin';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
});
const { RECUL_GRILLE, PLATEAUX, tennis, sk, surTerrainSport, pointLocal, TOURS, tourDuVoisin, PERRON, SEUIL, Terrain, cibleTribune, pointDuParc, proximiteTribune, reculVueParc, SolVille, planVille, sansDoublons, MONUMENTS, SUPPORTS, BALADES, RAME, trajetVers, jardin, longueur } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
);
const rive = new Terrain({
  eau: [[[-12,-5],[-1,-5],[-1,5],[-12,5]]],
  routes: [],
  batiments: [{ p: [[3.01,-5],[8,-5],[8,5],[3.01,5]] }],
});
assert.equal(rive.reculCamera(0,0,1,0,4.4),4.4, 'La caméra peut survoler la berge');
assert.ok(rive.pas(0,0,-8,0)[0] > -1, 'Le joueur reste sur la berge');
assert.ok(rive.reculCamera(0,0,-1,0,4.4) < 3, 'La caméra détecte le mur');
assert.ok(rive.pas(0,0,6,0)[0] < 2.4, 'Le corps reste devant la façade entre deux cellules');
const donnees = JSON.parse(readFileSync('public/athlete/val-de-reuil.json', 'utf8'));
const d = sansDoublons(donnees);
console.log(donnees.batiments.length - d.batiments.length, 'emprises exclues (doublons et passage couvert)');
const sol = new SolVille();
sol.ajouter([-1,0,-1, 1,0,-1, -1,0,1],.1);
assert.equal(sol.hauteur(-.2,-.4),.1);
assert.equal(sol.hauteur(.8,.8),-.05);
for(const x of [-49,0,51])assert.equal(sol.hauteur(...jardin(x,-20.8)),.15);
assert.equal(sol.hauteur(...jardin(1,0)),.112);
sol.marche(10,20,Math.PI/2,PERRON);
sol.marche(-10,20,0,SEUIL);
assert.equal(sol.hauteur(11.5,20),.1325);
assert.equal(sol.hauteur(11.7,20),-.05);
assert.equal(sol.hauteur(-10,20.5),.175);
let n = 0,
  acces = 0;
assert.equal(new Set(SUPPORTS.map((s) => s.id)).size, SUPPORTS.length);
for (const adulte of [false, true]) {
  const { terrain, portes, reperes, entreesVille, positionInitiale } = planVille(d, adulte);
  assert.ok(reperes.length>0);
  for(const r of reperes){
    assert.ok(!surTerrainSport(r.x,r.z),r.nom+' hors des aires de jeu');
    assert.ok(!terrain.libre(r.x,r.z),r.nom+' poteau');
  }
  for(const p of PLATEAUX){
    assert.equal(sol.hauteur(p.x,p.z),.076);
    assert.ok(terrain.direct(pointLocal(p,-p.l/2+1,0),pointLocal(p,p.l/2-1,0)),p.nom+' axe libre');
    for(const s of [-1,1]){
      assert.ok(!terrain.libre(...pointLocal(p,s*(p.l/2+RECUL_GRILLE),0)),p.nom+' panier');
      assert.ok(!terrain.libre(...pointLocal(p,s*p.l/2,1.52)),p.nom+' cage');
    }
  }
  assert.equal(sol.hauteur(sk.x,sk.z),.14);
  for(const s of [-1,1]){
    const filet=pointLocal(tennis,0,s*8.8);
    assert.equal(sol.hauteur(...filet),.16);
    assert.ok(!terrain.libre(...filet));
    assert.ok(!terrain.libre(...pointLocal(sk,9*s,0)));
  }
  console.log(reperes.length,'repères physiques, poteaux et sols contrôlés');
  assert.deepEqual(positionInitiale(null), portes.maison);
  assert.deepEqual(positionInitiale([NaN, 1]), portes.maison);
  assert.deepEqual(positionInitiale([-155.37327,-47.94781],true), adulte ? portes.parents : portes.maison);
  assert.deepEqual(positionInitiale([-233.96613,237.86542],true), portes.boutique);
  const ancienAppart = [840.9000000000001,-334.04999999999995];
  assert.deepEqual(positionInitiale(ancienAppart,true), adulte ? portes.maison : terrain.proche(ancienAppart));
  assert.deepEqual(positionInitiale(ancienAppart,false), terrain.proche(ancienAppart));
  const promenade = [840.5, -334];
  assert.deepEqual(positionInitiale(promenade,true), terrain.proche(promenade));
  assert.deepEqual(positionInitiale(portes.maison,false), portes.maison);
  assert.equal(entreesVille.maison.residence,adulte);
  for(const lieu of ['maison','college','lycee','club_horizon','club_quartier','boutique','kine','travail','livraison','marche','fitness','babysitting']){
    const {mur:[x,z],angle}=entreesVille[lieu];
    const [u,v]=portes[lieu];
    assert.ok(terrain.praticable(u,v) && Math.hypot(x-u,z-v)<=3.41,lieu);
    const [px,pz]=terrain.pas(u,v,x-u,z-v);
    assert.ok((px-x)*Math.sin(angle)+(pz-z)*Math.cos(angle) > .65, lieu+' marge devant la porte');
    assert.ok(!terrain.libre(x-1.2*Math.sin(angle),z-1.2*Math.cos(angle)),lieu+' sur un bâtiment');
  }
  assert.equal(!!portes.parents, adulte);
  assert.equal(proximiteTribune(...portes.stade), 1);
  assert.equal(proximiteTribune(...portes.maison), 0);
  assert.ok(!terrain.libre(...cibleTribune));
  assert.ok(terrain.direct(pointDuParc(-21,59),pointDuParc(21,59)), 'Parvis accessible sans obstacle');
  for (const cote of [-1,1]) {
    assert.ok(!terrain.libre(...pointDuParc(cote * 24, 67)), 'Talus des gradins');
    assert.ok(!terrain.libre(...pointDuParc(cote * 11, 63)), 'Façade des vestiaires');
  }
  for (const aspect of [390 / 844, 1, 1280 / 790, 2.2]) {
    for (let angle = 0; angle < Math.PI * 2; angle += .55) {
      const r = reculVueParc(aspect,angle);
      assert.ok(Number.isFinite(r) && r >= 258 && r < 1300, 'Cadre du complexe');
    }
  }
  assert.ok(terrain.direct(jardin(-49, -20.8), jardin(51, -20.8)), '100 m dégagés');
  assert.ok(!terrain.libre(...jardin(-35, 10)), 'Station de musculation');
  assert.ok(terrain.direct(jardin(0, -6), jardin(0, 24)), 'Terrains de basket traversables');
  assert.ok(!terrain.libre(...RAME), 'Rame à quai');
  assert.ok(terrain.direct(portes.gare, portes.deuxRives), 'Parvis accessible');
  for (const [id, points] of Object.entries(TOURS)) {
    const tour = tourDuVoisin(terrain,id);
    let pos = tour.depart;
    for (let i=0; i<points.length; i++) {
      const suite = tour.etape(pos,.016);
      assert.ok(suite.length, id);
      for(const q of suite) {
        assert.ok(terrain.direct(pos,q),id);
        pos=q;
      }
    }
    assert.deepEqual(pos,tour.depart,id);
    assert.deepEqual(tour.etape(pos,.016),[],id);
  }
  for (const lieu of Object.keys(BALADES)) {
    const depart = portes[lieu];
    const circuit = trajetVers(terrain, depart, lieu, depart);
    assert.deepEqual(circuit.at(-1), depart, lieu);
    assert.ok(longueur(depart, circuit, 0) > 400, lieu);
    if (lieu === 'deuxRives') {
      assert.ok(circuit.some(([x, z]) => x === 776 && z === -298.5));
      assert.ok(circuit.some(([x, z]) => x === 827 && z === -160.3));
    }
  }
  for (const [a, b] of [
    [
      [-171.3, -46],
      [-188.1, -39.2],
    ],
    [
      [-188.1, -39.2],
      [-171.3, -46],
    ],
  ]) {
    assert.ok(terrain.direct(a, b), 'Passage sous la dalle, route de Louviers');
    const arrivee = terrain.pas(...a, b[0] - a[0], b[1] - a[1]);
    assert.ok(Math.hypot(arrivee[0] - b[0], arrivee[1] - b[1]) < 0.01);
  }
  for (const [origine, p] of Object.entries(portes)) {
    assert.ok(terrain.praticable(...p), origine);
    for (const [destination, q] of Object.entries(portes)) {
      if (origine === destination) continue;
      const route = trajetVers(terrain, p, destination, q);
      assert.deepEqual(route.at(-1), q, origine + ' → ' + destination);
      let avant = p;
      for (const point of route) {
        assert.ok(terrain.direct(avant, point), origine + ' → ' + destination);
        avant = point;
      }
      n++;
    }
  }
  assert.ok(!terrain.libre(859, 0), 'Le lit de l’Eure doit être infranchissable à pied');
  for (const pont of [
    [776, -298.5],
    [827, -160.3],
    [914, 809],
  ])
    assert.ok(terrain.voie(...pont), 'Traversée ' + pont);
  for (const s of SUPPORTS) {
    const cible = terrain.proche([s.x + 3 * Math.sin(s.angle), s.z + 3 * Math.cos(s.angle)], 3);
    assert.ok(cible, s.id);
    for (const [a, b] of [
      [portes.maison, cible],
      [cible, portes.maison],
    ]) {
      const route = terrain.chemin(a, b);
      assert.deepEqual(route.at(-1), b, s.id);
      let precedent = a;
      for (const point of route) {
        assert.ok(terrain.direct(precedent, point), s.id);
        precedent = point;
      }
      acces++;
    }
  }
  for (const p of MONUMENTS) assert.ok(!terrain.libre(...p));
  const r = terrain.pas(-155, -48, 0, -6);
  const [x, z] = terrain.pas(...r, 2, 0);
  assert.ok(Math.hypot(x + 153, z + 54) < 1e-8);
  assert.ok(!terrain.libre(1900, 10));
  assert.ok(!terrain.libre(10, -2010));
}
console.log(n, 'trajets vérifiés, arrivée et segments compris');

console.log(acces, 'accès aux supports vérifiés');
