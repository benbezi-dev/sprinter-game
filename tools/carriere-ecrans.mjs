// PHOTOGRAPHIER ET PARCOURIR LES ECRANS DE LA CARRIERE (24/12/2026)
//   VITE_CANAL=test npx vite --port 5573, puis : node tools/carriere-ecrans.mjs <dossier> [largeur] [hauteur] [fr|en] [legere]
// Touche les vrais boutons, au vrai point de l'ecran : dit ceux qui manquent, ceux qui sont couverts, ce qui deborde.
import { ouvrir, partie, dors } from './carriere-nav.mjs';
const [dossier, W = 390, H = 844, langue = 'fr', vue] = process.argv.slice(2);
if (!dossier) { console.error('node tools/carriere-ecrans.mjs <dossier> [largeur] [hauteur] [fr|en] [legere]'); process.exit(2); }
const en = langue === 'en', t = (fr, an) => (en ? an : fr), stock = vue === 'legere' ? { sprinter_athlete_leger: '1' } : {};
const url = `http://localhost:5573/tools/apercu-carriere.html${en ? '?langue=en' : ''}`;
let rates = 0;
const verifier = (nom, ok) => { if (!ok) rates++; console.log(ok ? 'ok   ' : 'RATE ', nom); };
/** Ce qui sort de l'ecran, et les boutons verts visibles. */
const cadre = async (n, nom) => {
  const r = await n.js(`(()=>{const W=innerWidth,H=innerHeight,vu=e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return false;const x=Math.min(W-1,Math.max(0,r.x+r.width/2)),y=Math.min(H-1,Math.max(0,r.y+r.height/2)),d=document.elementFromPoint(x,y);return !!d&&(e.contains(d)||d.contains(e))};
    const glisse=e=>{for(let p=e.parentElement;p;p=p.parentElement){const o=getComputedStyle(p).overflowY;if(o==='auto'||o==='scroll')return p.scrollHeight>p.clientHeight+1}return false};
    const b=[...document.querySelectorAll('.cc-ville button,.cc-ecran button')];
    return {dehors:b.filter(e=>{const r=e.getBoundingClientRect();return r.width&&!glisse(e)&&(r.left<-1||r.right>W+1||r.top<-1||r.bottom>H+1)}).map(e=>e.textContent.slice(0,24)||e.ariaLabel),
      verts:[...document.querySelectorAll('.cc-go')].filter(vu).length,petits:b.filter(vu).filter(e=>{const r=e.getBoundingClientRect();return r.height<32||r.width<32}).map(e=>(e.textContent||e.ariaLabel).slice(0,24)+' '+Math.round(e.getBoundingClientRect().height))}})()`);
  verifier(`${nom} : rien ne sort de l'ecran${r.dehors.length ? ' — ' + r.dehors.join(' | ') : ''}`, !r.dehors.length);
  verifier(`${nom} : un bouton vert au plus (${r.verts})`, r.verts <= 1);
  if (r.petits.length) console.log('      petits boutons :', r.petits.join(' | '));
};
const sauvegarde = n => n.js(`JSON.parse(localStorage.getItem('sprinter_athlete_v1')||'null')`);

// 1. LA CREATION
let n = await ouvrir({ w: +W, h: +H, url, stock, dossier });
await n.attendre(`document.querySelector('#root button')`, 240000); await dors(1200);
await n.clic(t('CRÉER', 'CREATE')); await dors(6500); await n.photo('1-creation'); await cadre(n, 'creation');
for (const [k, fr, an] of [['corps', 'Ton athlète', 'Your athlete'], ['age', 'Ton âge', 'Your age'], ['famille', 'Ta famille', 'Your family'], ['departement', 'Département', 'County'], ['voie', 'Ta voie', 'Your path'], ['reve', 'Ton rêve', 'Your dream']]) {
  await n.clic(t(fr, an)); await dors(700); await n.photo(`1-creation-${k}`); await cadre(n, `creation, ${k}`);
  if (k === 'famille') await n.clic(t('aisée', 'Well-off'));
  if (k === 'voie') { await n.clic(t('Se spécialiser', 'Specialise now')); await n.clic('200 m'); }
  await n.clic(t('Retour', 'Back')); await dors(300);
}
await n.photo('1-creation-remplie');
await n.clic(t('COMMENCER', 'START THE')); await dors(1500);
const cree = await sauvegarde(n);
verifier('la partie creee porte les choix', cree?.origine === 'aisee' && cree?.specialite === '200' && cree?.aspiration === 'sommet' && cree?.age === 14 && cree?.nee > 0);
await n.photo('1-histoire'); console.log('erreurs', [...new Set(n.erreurs)]); rates += n.manques() + n.erreurs.length; await n.fermer();

// 2. UNE PARTIE DEJA COMMENCEE
n = await ouvrir({ w: +W, h: +H, url, stock: { ...stock, sprinter_athlete_v1: JSON.stringify(partie()) }, dossier });
await n.attendre(`document.querySelector('#root button')`, 100000); await dors(800);
await n.clic(t('OUVRIR', 'OPEN')); await n.attendre(`document.querySelector('.cc-dock')`, 100000); await dors(9000);
await n.photo('2-ville'); await cadre(n, 'ville');
await n.clic(t('Réglages', 'Settings')); await dors(700); await n.photo('2-reglages'); await n.clic('×3'); await n.clic(t('Fermer', 'Close')); await dors(400);
verifier('la vitesse du temps est gardee', await n.js(`document.body.innerText.includes('×3')`));
await n.clic(t('Réglages', 'Settings')); await n.clic('Pause'); await n.clic(t('Fermer', 'Close')); await dors(400);
await n.clic(t('Ma semaine', 'My week')); await dors(3500); await n.photo('3-semaine'); await cadre(n, 'semaine');
verifier('sept jours visibles', await n.js(`[...document.querySelectorAll('.cc-jour')].filter(e=>{const r=e.getBoundingClientRect(),d=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.left>=0&&r.right<=innerWidth&&r.top>=0&&e.contains(d)}).length`) === 7);
for (const [j, fr, an] of [['jeudi', 'Jeudi', 'Thursday'], ['dimanche', 'Dimanche', 'Sunday'], ['lundi', 'Lundi', 'Monday']]) { await n.clic(t(fr, an)); await dors(500); await n.photo(`3-semaine-${j}`); await cadre(n, `semaine, ${j}`); }
await n.js(`document.querySelectorAll('.cc-ecran .cc-pilule')[0].click()`); await dors(600); await n.photo('3-competition'); await n.clic(t('Fermer', 'Close')); await dors(300);
await n.js(`document.querySelectorAll('.cc-ecran .cc-pilule')[1].click()`); await dors(600); await n.photo('3-coach'); await n.clic(t('Fermer', 'Close')); await dors(300);
await n.clic(t('Mercredi', 'Wednesday')); await n.js(`document.querySelector('.cc-go').click()`); await dors(1800); await n.photo('4-carte');
await n.clic(t('Retour en ville', 'Back to town')); await dors(500);
await n.clic(t('Mon athlète', 'My athlete')); await dors(3500); await n.photo('5-athlete'); await cadre(n, 'athlete');
for (const [k, fr, an] of [['forme', 'Forme', 'Shape'], ['sante', 'Santé', 'Health'], ['niveau', 'Niveau', 'Level'], ['reve', 'Ton rêve', 'Dream'], ['club', 'Club', 'Club'], ['argent', 'Argent', 'Money'], ['statut', 'Statut', 'Status'], ['palmares', 'Palmarès', 'Results'], ['proches', 'Proches', 'People']]) {
  await n.clic(t(fr, an)); await dors(600); await n.photo(`5-athlete-${k}`); await n.clic(t('Retour', 'Back'), 1); await dors(250);
}
await n.clic(t('Retour en ville', 'Back to town')); await dors(500);
await n.clic(t('Téléphone', 'Phone')); await dors(900); await n.photo('6-telephone');
console.log('erreurs', [...new Set(n.erreurs)]); if (n.erreurs.length) rates++;
if (n.manques()) { rates += n.manques(); console.log('RATE  boutons introuvables ou couverts :', n.manques()); }
await n.fermer();
console.log(rates ? `${rates} point(s) rate(s)` : 'tout est bon'); process.exit(rates ? 1 : 0);
