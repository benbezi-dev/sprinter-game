// LES CAS PARTICULIERS DE LA CARRIERE (24/12/2026) : blessure, jour de course, tour en attente, activite, retraite, marche.
//   node tools/carriere-cas.mjs <dossier>   (serveur : voir tools/carriere-ecrans.mjs)
import { ouvrir, partie, dors } from './carriere-nav.mjs';
const dossier = process.argv[2], url = 'http://localhost:5573/tools/apercu-carriere.html';
let rates = 0; const verifier = (nom, ok) => { if (!ok) rates++; console.log(ok ? 'ok   ' : 'RATE ', nom); };
const entrer = async (o, signe = '.cc-dock', plus = {}) => {
  const n = await ouvrir({ url, dossier, stock: { ...plus, sprinter_athlete_v1: JSON.stringify(partie(o)) } });
  await n.attendre(`document.querySelector('#root button')`, 100000); await dors(800); await n.clic('OUVRIR');
  verifier(`${JSON.stringify(o).slice(0, 60)} : s'ouvre`, await n.attendre(signe.startsWith('.') ? `document.querySelector('${signe}')` : `document.body.innerText.includes('${signe}')`, 60000)); await dors(5000); return n;
};
const sortir = async (n, nom) => { verifier(`${nom} : sans erreur`, !n.erreurs.length && !n.manques()); if (n.erreurs.length) console.log([...new Set(n.erreurs)]); await n.fermer(); };
const sauve = n => n.js(`JSON.parse(localStorage.getItem('sprinter_athlete_v1')||'null')`);
let n = await entrer({ blessure: 2 }); await n.photo('blesse-ville'); await n.clic('Ma semaine'); await dors(2500); await n.photo('blesse-semaine'); await sortir(n, 'blesse');
n = await entrer({ jour: 6, heure: 10 * 60, prochaine: 5, faites: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] }); await n.photo('course-ville'); await n.clic('Ma semaine'); await dors(2500); await n.photo('course-semaine'); await n.clic('Course'); await dors(600); await n.photo('course-detail'); await sortir(n, 'jour de course');
n = await entrer({ jour: 6, heure: 10 * 60, prochaine: 5, tourAttendu: { epreuve: '100', tour: 'finale', semaine: 5 } }); await n.clic('Ma semaine'); await dors(2500); await n.photo('tour-semaine');
verifier('tour en attente : le bouton vert reprend la finale', await n.js(`document.querySelector('.cc-go').innerText.includes('Finale')`)); await sortir(n, 'tour');
n = await entrer({ retraite: { s: 900, age: 36 }, age: 36, semaine: 900 }, 'NOVA'); await n.photo('retraite'); await sortir(n, 'retraite');
// le bouton vert ne saute jamais un championnat, et tourne la page d'un dimanche libre (relecture du 24/12)
const TOUT = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], vert = n => n.js(`document.querySelector('.cc-ecran .cc-go').innerText`);
n = await entrer({ jour: 6, heure: 600, prochaine: 5, faites: TOUT }); await n.clic('Ma semaine'); await dors(1500); await n.clic('Lundi'); await dors(400);
verifier('championnat : toucher lundi mene encore au stade', (await vert(n)).includes('stade')); await sortir(n, 'championnat, lundi');
n = await entrer({ jour: 6, heure: 600, prochaine: 9, faites: TOUT }); await n.clic('Ma semaine'); await dors(1500); await n.photo('dimanche-libre');
verifier('dimanche libre : semaine suivante', (await vert(n)).includes('Semaine suivante')); await n.clic('Semaine suivante'); await dors(1200);
verifier('la semaine a tourne', (await sauve(n)).semaine === 6); await sortir(n, 'dimanche libre');
// sans 3D : choisir un lieu sur la carte, et partir en bus d'un vrai toucher
for (const [w, h] of [[390, 844], [360, 640], [844, 390]]) {
  n = await entrer({}, '.cc-dock', { sprinter_athlete_leger: '1' }); await n.taille(w, h); await dors(800);
  await n.js(`(()=>{const s=document.querySelector('.cc-ville select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,'stade');s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await dors(700); await n.photo(`legere-trajet-${w}`);
  await n.clic('Bus'); await dors(1200); verifier(`sans 3D ${w}x${h} : le bus mene au stade`, await n.js(`document.body.innerText.includes('Stade Bernard Amsalem')&&document.body.innerText.includes('LES COINS')`)); await sortir(n, `sans 3D ${w}`);
}
// marcher jusqu'au but, puis une seance : du bouton vert au mini-jeu
n = await entrer({ faites: [], jour: 0, heure: 17 * 60 + 40 }); await n.photo('marche-a');
const p0 = (await sauve(n)).position; await n.js(`document.querySelector('.cc-go').click()`); await dors(6000); await n.photo('marche-b');
const etat = await n.js(`({carte:!!document.querySelector('canvas')&&document.body.innerText.includes('À pied'),texte:document.body.innerText.slice(0,300)})`); console.log(JSON.stringify(etat));
if (etat.carte) { await n.clic('Bus'); await dors(3500); await n.photo('arrivee'); }
await sortir(n, 'marche');
console.log(rates ? `${rates} rate(s)` : 'tout est bon'); process.exit(rates ? 1 : 0);
