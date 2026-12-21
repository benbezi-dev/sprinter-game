import test from 'node:test';
import assert from 'node:assert/strict';
import { baseD1 } from './d1-sqlite.mjs';
import { ensureModerationTables } from '../src/moderation.js';
import { poster, modifier, lire, ensureTchatTables } from '../src/tchat-marques.js';
import { texteRecevable, TCHAT_MAX } from '../src/mot.js';
import { morceauxTchat } from '../src/tchat-liens.js';

const zone = 'https://sprinter-game.com/?regarder=8FSNUVQP';
const externe = 'https://example.org/replay/123456789?a=1&b=2#fin';
async function base(){
  const db = baseD1();
  db.sqlite.exec("CREATE TABLE players (name_key TEXT PRIMARY KEY, name TEXT); INSERT INTO players VALUES ('ana','Ana'),('bob','Bob'),('luc','Luc')");
  await ensureModerationTables(db);
  await ensureTchatTables(db);
  return db;
}
const post = (db, texte, o={}) => poster(db,{auteurKey:'ana',auteurName:'Ana',texte,maintenant:100000,duelOuvert:false,...o});

test('liens dans le commun, en privé et à la modification',async()=>{
  const db=await base();
  const a=await post(db,zone);
  assert.equal(a.status,200);
  assert.equal((await post(db, externe)).status,429);
  const b=await post(db,externe,{prive:true,pour:'Bob',maintenant:104000});
  assert.equal(b.status,200);
  assert.equal(b.corps.message.texte,externe);
  assert.equal(b.corps.message.prive,true);
  const m=await modifier(db,{id:a.corps.message.id,auteurKey:'ana',texte:'Replay '+externe,maintenant:108000});
  assert.equal(m.status,200);
  assert.equal((await lire(db,{cleLecteur:'bob'})).messages.length,2);
  assert.equal((await lire(db,{cleLecteur:'luc'})).messages.length,1);
});
test('les autres filtres et les autres salons restent actifs',async()=>{
 const db=await base();
 for(const [text,raison] of [['http://example.org','lien'],['https://ana@example.org','lien'],['https://bad\\@example.org','lien'],[zone+' www.example.org','lien'],[zone+' @contact','contact'],[zone+' connard','grossier'],[zone+' '+ 'a'.repeat(140),'long']]){
   const r=await post(db,text);
   assert.equal(r.corps.raison,raison,text);
 }
 assert.equal(texteRecevable(zone,TCHAT_MAX,true).raison,'lien');
});
test('plusieurs liens et ponctuation, aucun HTML ni protocole actif injecté',()=>{
 const s='Essai ('+zone+').\n'+externe+' !';
 const ms=morceauxTchat(s);
 assert.equal(ms.map(x=>x.texte).join(''),s);
 assert.deepEqual(ms.filter(x=>x.href).map(x=>x.href),[zone,externe]);
 for(const x of ['http://example.org','javascript:alert(1)','https://example.org@autre.fr','https://bad\\@example.org','data:text/plain,bonjour','https://','javascript:https://example.org']){
   assert(!morceauxTchat(x).some(m=>m.href),x);
 }
});
