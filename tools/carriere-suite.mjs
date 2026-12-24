// LE TELEPHONE, LES SEANCES ET L'ONGLET D'ACCUEIL DE LA CARRIERE (24/12/2026) : photographier et controler.
//   VITE_CANAL=test npx vite --port 5573, puis :
//   node tools/carriere-suite.mjs <telephone|seances|accueil|menu|piste> <dossier> [largeur] [hauteur] [fr|en] [lancee,muscu…]
// Touche les vrais boutons au vrai point de l'ecran ; dit ce qui sort de l'ecran, ce qui est trop petit, ce qui se lit mal.
import { ouvrir, partie, regles, dors } from './carriere-nav.mjs';
const [quoi, dossier, W = 390, H = 844, langue = 'fr', seulement = '', port = 5573] = process.argv.slice(2);
if (!dossier) { console.error('node tools/carriere-suite.mjs <telephone|seances|accueil> <dossier> [largeur] [hauteur] [fr|en]'); process.exit(2); }
const en = langue === 'en', t = (fr, an) => (en ? an : fr), base = `http://localhost:${port}/tools/`;
let rates = 0;
// un Chrome qui se tait ne doit pas faire attendre pour toujours : on le dit, et on sort en echec
setTimeout(() => { console.log('DELAI DEPASSE : il manque des ecrans'); process.exit(1); }, 150000).unref();
const verifier = (nom, ok, detail = '') => { if (!ok) rates++; console.log(ok ? 'ok   ' : 'RATE ', nom, ok ? '' : detail); };

/**
 * Ce qui ne va pas dans `racine` : hors de l'ecran, bouton trop petit pour un pouce, texte trop pale sur son fond (le
 * fond est celui de la premiere boite opaque au-dessus ; un texte ombre, pose sur une image, est ignore : a juger a l'oeil).
 */
const defauts = (n, racine, sansGlisser) => n.js(`(()=>{
  const R=document.querySelector(${JSON.stringify(racine)}); if(!R) return {absent:true};
  const W=innerWidth,H=innerHeight,nom=e=>(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,26);
  const lire=c=>{const x=document.createElement('canvas');x.width=x.height=1;const k=x.getContext('2d',{willReadFrequently:true});k.fillStyle=c;k.fillRect(0,0,1,1);const d=k.getImageData(0,0,1,1).data;return [d[0],d[1],d[2],d[3]/255]};
  const lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(r)+.7152*f(g)+.0722*f(b)};
  const glisse=e=>{for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p).overflowY;if((o==='auto'||o==='scroll')&&p.scrollHeight>p.clientHeight+1)return p}return null};
  const vu=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const x=r.x+r.width/2,y=r.y+r.height/2;if(x<0||y<0||x>W||y>H)return false;const d=document.elementFromPoint(x,y);return !!d&&(e.contains(d)||d.contains(e))};
  const b=[...R.querySelectorAll('button,select')];
  const dehors=b.filter(e=>{const r=e.getBoundingClientRect();return r.width&&!glisse(e)&&(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)}).map(nom);
  const petits=b.filter(vu).filter(e=>{const r=e.getBoundingClientRect();return r.height<34||r.width<34}).map(e=>nom(e)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height));
  const pales=[];
  const tous=document.createTreeWalker(R,NodeFilter.SHOW_TEXT);
  for(let x;x=tous.nextNode();){const s=x.textContent.trim();const e=x.parentElement;if(!s||!vu(e))continue;const st=getComputedStyle(e);if(+st.opacity<.2||st.textShadow!=='none')continue;
    let f=null;for(let p=e;p;p=p.parentElement){const c=getComputedStyle(p);if(p.tagName==='IMG'||p.tagName==='CANVAS')break;if(c.backgroundImage!=='none'){const m=c.backgroundImage.match(/rgba?\\([^)]*\\)/g);if(m&&lire(m[0])[3]>.95){f=lire(m[m.length-1]);break}f='image';break}const g=lire(c.backgroundColor);if(g[3]>.95){f=g;break}if(g[3]>.3){f='voile';break}}
    if(!Array.isArray(f))continue;const a=lire(st.color),q=a[3],m=a.slice(0,3).map((v,i)=>v*q+f[i]*(1-q));const l1=lum(m),l2=lum(f),k=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
    const gros=parseFloat(st.fontSize)>=18.5&&+st.fontWeight>=700;if(k<(gros?3:4.5))pales.push(s.slice(0,24)+' '+k.toFixed(1));}
  const coupes=[...R.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).textOverflow==='ellipsis'&&vu(e)).map(nom);
  const defile=[...R.querySelectorAll('*')].filter(e=>{const o=getComputedStyle(e).overflowY;return (o==='auto'||o==='scroll')&&e.scrollHeight>e.clientHeight+1&&vu(e)}).map(e=>e.scrollHeight-e.clientHeight);
  return {dehors,petits,pales:[...new Set(pales)],coupes,defile,verts:[...R.querySelectorAll('.cc-go')].filter(vu).length};
})()`).then(r => {
  if (!r || r.absent) return verifier(`${racine} present`, false);
  return r;
});
const controle = async (n, nom, racine, { sansGlisser = false } = {}) => {
  const r = await defauts(n, racine); if (!r) return;
  verifier(`${nom} : rien ne sort de l'ecran`, !r.dehors.length, r.dehors.join(' | '));
  verifier(`${nom} : un bouton vert au plus`, r.verts <= 1, String(r.verts));
  verifier(`${nom} : les textes se lisent`, !r.pales.length, r.pales.join(' | '));
  if (sansGlisser) verifier(`${nom} : rien a faire glisser`, !r.defile.length, r.defile.join(','));
  if (r.petits.length) console.log('      petits boutons :', r.petits.join(' | '));
  if (r.coupes.length) console.log('      textes coupes :', r.coupes.join(' | '));
};

/** Une partie riche : des messages, un compte, des courses, des amis. */
function vecue() {
  const a = partie();
  a.messages = [
    { de: 'coach', j: 1, h: 17 * 60 + 5, fr: 'Séance de force à 18 h. Pense à tes chaussures plates.', en: 'Strength session at 6 pm. Bring flat shoes.', lu: false },
    { de: 'maman', j: 1, h: 12 * 60 + 20, fr: 'Bon appétit ! On mange à 20 h ce soir.', en: 'Enjoy your lunch! Dinner is at 8 tonight.', lu: false },
    { de: 'banque', j: 0, h: 9 * 60, fr: 'Virement reçu : 40 BC.', en: 'Transfer received: 40 BC.', lu: true },
    { de: 'rival', j: 0, h: 8 * 60 + 15, fr: 'On se voit dimanche sur la ligne.', en: 'See you on the start line on Sunday.', lu: true }];
  a.compte = [{ s: 5, j: 1, m: -6, fr: 'Bus', en: 'Bus' }, { s: 5, j: 0, m: 40, fr: 'Argent de poche', en: 'Pocket money' }, { s: 4, j: 6, m: 60, fr: 'Prime de course', en: 'Race bonus' }, { s: 4, j: 2, m: -35, fr: 'Pointes', en: 'Spikes' }];
  a.records = { 100: 12.41, 200: 25.6 };
  a.palmares = [{ s: 4, niveau: 0, epreuve: '100', chrono: 12.41, place: 2 }, { s: 2, niveau: 0, epreuve: '200', chrono: 25.6, place: 5 }];
  return a;
}
const erreurs = async (n, nom) => { const l = [...new Set(n.erreurs)].filter(x => !/Failed to (fetch|load)|ERR_CONNECTION|404|502|500/.test(x)); if (l.length) { rates++; console.log('ERREURS', nom, l); } rates += n.manques(); await n.fermer(); };

if (quoi === 'telephone') {
  const n = await ouvrir({ w: +W, h: +H, url: `${base}apercu-carriere.html${en ? '?langue=en' : ''}`, stock: { sprinter_athlete_v1: JSON.stringify(vecue()), sprinter_athlete_leger: '1' }, dossier });
  await n.attendre(`document.querySelector('#root button')`, 100000); await dors(600);
  await n.clic(t('OUVRIR', 'OPEN')); await n.attendre(`document.querySelector('.cc-dock')`, 60000); await dors(2500);
  await n.clic(t('Téléphone', 'Phone')); await dors(6000); await n.photo('tel-0-accueil');
  const R = '[data-tel]';
  await controle(n, 'accueil du telephone', R, { sansGlisser: true });
  for (const [k, fr, an] of [['messages', 'Messages', 'Messages'], ['actus', 'Actus', 'News'], ['agenda', 'Agenda', 'Calendar'], ['carriere', 'Carrière', 'Career'], ['classement', 'Classement', 'Rankings'], ['banque', 'Banque', 'Bank'], ['contacts', 'Contacts', 'Contacts'], ['carte', 'Carte', 'Map']]) {
    // les applis portent leur nom : on vise celle du telephone, pas le bouton de la ville dessous
    const p = await n.js(`(()=>{const l=[...document.querySelectorAll('[data-app="${k}"]')];const b=l[0]||[...document.querySelectorAll('.fixed.z-\\\\[90\\\\] button')].find(x=>x.textContent.trim().replace(/^\\d+/,'')===${JSON.stringify(t(fr, an))});if(!b)return null;const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
    if (!p) { verifier(`appli ${k}`, false, 'introuvable'); continue; }
    await n.tap(...p); await dors(900); await n.photo(`tel-${k}`); await controle(n, k, R);
    if (k === 'contacts') { await n.js(`document.querySelector('[aria-label^="${t('Appeler', 'Call')}"]')?.click()`); await dors(400); await n.photo('tel-contacts-appel'); }
    await n.js(`(document.querySelector('[data-tel-retour]')||document.querySelector('.fixed.z-\\\\[90\\\\] [aria-label="${t('Retour', 'Back')}"]')).click()`); await dors(400);
  }
  await erreurs(n, 'telephone');
}

if (quoi === 'seances') {
  const jouer = async (ex, club, jusquAuBout) => {
    const n = await ouvrir({ w: +W, h: +H, url: `${base}apercu-seances.html?ex=${ex}${club ? '&club=1' : ''}${en ? '&langue=en' : ''}`, dossier });
    const R = '[data-seance]', nom = `seance-${ex}${club ? '' : '-seul'}`;
    await n.attendre(`[...document.querySelectorAll('button')].length`, 100000); await dors(3500); await n.photo(`${nom}-1-pret`); await controle(n, `${ex}, avant`, R, { sansGlisser: true });
    await n.js(`(document.querySelector('.cc-go')||[...document.querySelectorAll('button')].pop()).click()`);
    const deux = await n.js(`(()=>{const b=[...document.querySelectorAll('button')].filter(x=>x.getBoundingClientRect().top>innerHeight*.6||x.getBoundingClientRect().left>innerWidth*.5);const l=b.slice(-2).map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]});return l})()`);
    const debut = Date.now(), limite = jusquAuBout ? 45000 : 4200; let i = 0, pris = false;
    const fini = () => n.js(`!document.querySelector('[data-zones]')&&/${t('Continuer|CONTINUER', 'Continue|CONTINUE')}/.test(document.body.innerText)`);
    while (Date.now() - debut < limite) {
      const p = deux[i++ % deux.length];
      if (p && ex === 'muscu') {   // le squat se tient : descendre, relacher dans le vert
        await n.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p[0], y: p[1] }] });
        if (!pris && Date.now() - debut > 1500) { await dors(1150); pris = true; await n.photo(`${nom}-2-jeu`); await controle(n, `${ex}, en jeu`, R, { sansGlisser: true }); } else await dors(1220);
        await n.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await dors(900); continue;
      }
      if (p) await n.tap(...p);
      await dors(ex === 'gainage' ? 500 : 95);
      if (!pris && Date.now() - debut > 3400) { pris = true; await n.photo(`${nom}-2-jeu`); await controle(n, `${ex}, en jeu`, R, { sansGlisser: true }); }
      if (jusquAuBout && i % 12 === 0 && await fini()) break;
    }
    if (jusquAuBout) { await dors(1300); await n.photo(`${nom}-3-fini`); await controle(n, `${ex}, bilan`, R, { sansGlisser: true }); }
    await erreurs(n, ex);
  };
  const lots = [[['lancee', 1, 1], ['virage', 0, 1]], [['gammes', 1, 1], ['muscu', 1, 0]], [['cotes', 1, 1], ['muscu', 0, 0]], [['bonds', 1, 0], ['gainage', 1, 0], ['tempo', 0, 0], ['fractionne', 1, 0]]];
  const voulu = seulement && seulement.split(',');
  await Promise.all(lots.map(async l => { for (const x of l) if (!voulu || voulu.includes(x[0])) await jouer(...x); }));
}

if (quoi === 'accueil') {
  for (const [nom, stock] of [['neuf', {}], ['commencee', { sprinter_athlete_v1: JSON.stringify(vecue()) }]]) {
    const n = await ouvrir({ w: +W, h: +H, url: `${base}apercu-carriere.html?accueil=1${en ? '&langue=en' : ''}`, stock, dossier });
    await n.attendre(`document.querySelector('#root button')`, 100000); await dors(1500); await n.photo(`accueil-${nom}`); await controle(n, `accueil, ${nom}`, '#root', { sansGlisser: true });
    await erreurs(n, nom);
  }
}
// LE VRAI JEU, PAR SA VRAIE PORTE : l'onglet dans le menu, puis (piste) cinq departs en blocs sur la vraie piste
// (sixieme argument « virage » : le virage avec un club, sur la meme piste, sans faux depart voulu)
const virage = seulement === 'virage', essais = virage ? 4 : 5;
if (quoi === 'menu' || quoi === 'piste') {
  const n = await ouvrir({ w: +W, h: +H, url: 'about:blank', dossier });
  // la porte de la version de test, en local seulement : meme methode que tools/musique-accueil-test.mjs (le serveur n'est jamais joint)
  const stock = { sprinter_athlete_v1: JSON.stringify(vecue()), sprinter_athlete_leger: '1', sprinter_acces_test: 'LOCAL', sprinter_premiers_pas: 'fait', sprinter_legende_decouverte_v1: '1' };
  await n.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(navigator,'languages',{get:()=>['${langue}']});if(location.protocol==='http:'){const brut=window.fetch;window.fetch=(e,i)=>String(e&&e.url||e).includes('/test/entrer')?Promise.resolve(new Response(JSON.stringify({ok:true,nom:'Local'}),{status:200,headers:{'Content-Type':'application/json'}})):brut(e,i);if(!sessionStorage.__fait2){sessionStorage.__fait2=1;for(const [k,v] of Object.entries(${JSON.stringify(stock)}))localStorage.setItem(k,v)}}` });
  await n.aller(`http://localhost:${port}/`);
  await n.attendre(`document.querySelectorAll('button').length>3`, 60000); await dors(4000); await n.photo(`${quoi}-0`);
  if (quoi === 'menu') {
    await n.photo('menu-1-choix');
    await n.clic(t('Carrière d’athlète', 'Athlete career')); await dors(1800); await n.photo('menu-2-panneau');
    await controle(n, 'onglet dans le menu', '.carriere-clair + .carriere-clair');
  } else {
    await n.clic(t('Carrière d’athlète', 'Athlete career')); await dors(1200);
    await n.js(`import('/src/game/athlete/departs.ts').then(async d=>{const c=await import('/src/game/athlete/carriere.ts');d.ouvrirLesDeparts(c.charger(),${virage ? "'vendredi','virage'" : "'lundi','departs'"})})`);
    await n.attendre(`document.querySelector('[data-seance]')`, 40000); await dors(3500); await n.photo('piste-1-attente'); await controle(n, 'departs, attente', '[data-seance]');
    const fin = Date.now() + (virage ? 110000 : 70000); let k = 0, vu = 0;
    await n.js(`import('/src/game/engine.ts').then(m=>{window.__feu=()=>m.SprinterApp.G.state==='race'})`);
    while (Date.now() < fin && !(await n.js(`!!document.querySelector('[data-seance] .cc-go')`))) {
      // attendre le coup de feu, sauf au 2e essai : un faux depart, pour voir ce que l'ecran en dit
      const e = await n.js(`(()=>{const m=document.querySelector('[data-seance]').innerText.match(/(\\d) \\/ ${essais}/);return {n:m?+m[1]:0,feu:window.__feu?window.__feu():false,over:/RECOMMENCER|TRY AGAIN|PLAY AGAIN/i.test(document.body.innerText)}})()`);
      if (e.over) { rates++; console.log('RATE  « Recommencer ? » pendant la seance'); }
      if (e.feu || (e.n === 2 && !virage)) await n.tap(+W * (k++ % 2 ? .75 : .25), +H * .85);
      if (e.n !== vu) { vu = e.n; if (vu === 2 || vu === 3) await n.photo(`piste-2-essai-${vu}`); }
      await dors(110);
    }
    await dors(1500); await n.photo('piste-3-bilan'); await controle(n, 'departs, bilan', '[data-seance]', { sansGlisser: true });
    await n.clic(t('Continuer', 'Continue')); await dors(6000); await n.photo('piste-4-retour');
  }
  await erreurs(n, quoi);
}
console.log(rates ? `${rates} point(s) rate(s)` : 'tout est bon'); process.exit(rates ? 1 : 0);
