import test from 'node:test';
import assert from 'node:assert/strict';
import {defisPublics, verdictPublic, entrainementDepart} from '../src/game/defi-tribunes.ts';
const e={id:'8FSNUVQP',lieu:'salle',epreuve:'60',etat:'ouverte',phase:'demies',
  partants:['a','b','c','d'].map(name_key=>({name_key,phase:'demies'})),
  resultats:[6900,7100,8000,null].map((ms,i)=>({name_key:'abcd'[i],phase:'series',course:1,ms}))};
e.resultats.push({name_key:'c',phase:'series',course:6,ms:7500});
const course={phase:'series',numero:1,courue:true,couloirs:[],nom:'Série 1',
  arrivee:e.resultats.slice(0,4).map(r=>({cle:r.name_key,nom:r.name_key,ms:r.ms}))};
test('Seuls les chronos publiés de cette édition sont jouables',()=>{
  assert.equal(entrainementDepart({...e,id:'autre'}),null);
  assert.equal(entrainementDepart({...e,etat:'annulee'}),null);
  assert.equal(entrainementDepart(e).genre,'depart');
  const ds=defisPublics(e,[course,{...course,numero:6},{...course,courue:false},{...course,arrivee:[]}]);
  assert.equal(ds.length,1);
  assert.equal(ds[0].coureurs.length,3);
  assert.equal(ds[0].tribunes.seuil,7500);
  assert.match(verdictPublic(ds[0],7010,false),/directement en demi-finale/);
  assert.match(verdictPublic(ds[0],7100,false),/Égalité/);
  assert.match(verdictPublic(ds[0],7499,false),/0,001 s d’avance/);
  assert.match(verdictPublic(ds[0],7500,false),/Égalité/);
  assert.match(verdictPublic(ds[0],7501,false),/À 0,001/);
});
test('Demies puis finale, sans anticiper la publication des repêchés',()=>{
  const [d,f]=defisPublics(e,[{...course,phase:'demies'},{...course,phase:'finale'}]);
  assert.match(verdictPublic(d,7400,false),/en attente/);
  assert.match(verdictPublic(d,7010,false),/directement en finale/);
  assert.match(verdictPublic(f,6800,false),/gagné/);
  assert.match(verdictPublic(f,6900,false),/départager/);
  assert.match(verdictPublic(f,7010,false),/podium/);
});
