// TOUS LES RESULTATS POSSIBLES A L'ECRAN DE FIN DE COURSE (24/12/2026) : les vraies regles, une course posee toute faite.
//   node tools/carriere-resultats.mjs <dossier> [w] [h] [fr|en]   (serveur : voir tools/carriere-ecrans.mjs)
// Verifie : rien a faire defiler, rien de coupe, un seul bouton vert, la tete entre le titre et le panneau.
import { ouvrir, partie, dors } from './carriere-nav.mjs';
const [dossier, w = 390, h = 844, langue = 'fr'] = process.argv.slice(2), seul = process.env.CAS;
let rates = 0; const verifier = (nom, ok, plus = '') => { if (!ok) rates++; console.log(ok ? 'ok   ' : 'RATE ', nom, ok ? '' : plus); };
const S = n => ({ vitesse: n, force: n, technique: n, endurance: n }), T = { jour: 6, heure: 600, faites: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], argent: 9000, benbedollars: 9000, prochaine: 5 };
const grand = { ...T, age: 25, stats: S(95), certificat: 0 }, mal = { usure: { ischio: 84, periostite: 0, achille: 0, cheville: 0 } }, saison4 = 36 * 3 + 5, M = o => ({ ...grand, niveau: 5, ...o });
const CAS = {
  victoire: [{ ...T, niveau: 1, stats: S(44) }, 'place=1&temps=11.84&vent=1.2', ['1re place', 'Record', 'Qualifié·e pour la suite']],
  perdu: [{ ...T, niveau: 1 }, 'place=5&temps=12.31&vent=-0.6', ['5e place', 'Pas de podium']],
  'pas-pret': [{ ...T, niveau: 1 }, 'place=2&temps=11.95&vent=0.3', ['2e place', 'Pas encore prêt·e']],
  'trop-jeune': [{ ...T, niveau: 2, stats: S(60) }, 'place=3&temps=11.40&vent=2.6', ['3e place', 'plus haut championnat', 'Vent trop fort']],
  'faux-depart': [{ ...T, niveau: 1 }, 'vent=1', ['Faux départ']],
  serie: [{ ...grand, niveau: 3 }, 'place=1&temps=10.60&vent=0.5', ['Qualifié·e !', 'demi-finale', 'Reprendre plus tard']],
  'serie-temps': [{ ...grand, niveau: 3 }, 'place=3&temps=9.95&vent=0.5&autres=0.01', ['Qualifié·e au temps', 'Repêchage']],
  'serie-dehors': [{ ...grand, niveau: 3 }, 'place=7&temps=11.90&vent=0.5', ['Éliminé·e en série']],
  'demie-dehors': [{ ...grand, niveau: 3, tourAttendu: { epreuve: '100', tour: 'demie', semaine: 5 } }, 'tour=demie&place=6&temps=11.50&vent=0.5', ['Éliminé·e en demi-finale']],
  finale: [{ ...grand, niveau: 3, tourAttendu: { epreuve: '100', tour: 'finale', semaine: 5 } }, 'tour=finale&place=1&temps=10.20&vent=0.5', ['1re place', 'Europe']],
  blesse: [{ ...T, niveau: 1, ...mal }, 'place=4&temps=12.40&vent=2.6', ['Claquage', 'médecin']],
  'qualifie-blesse': [{ ...grand, niveau: 3, ...mal }, 'place=1&temps=10.60&vent=0.5', ['Qualifié·e', 'mais blessé·e', 'Claquage']],
  'repeche-blesse': [{ ...grand, niveau: 3, ...mal }, 'place=3&temps=9.95&vent=2.6&autres=0.01', ['Qualifié·e au temps', 'mais blessé·e', 'Repêchage']],
  mondial: [M({ tourAttendu: { epreuve: '100', tour: 'finale', semaine: 5 } }), 'tour=finale&place=1&temps=9.80&vent=0.5', ['Champion·ne du monde', 'Prochains 0.Games']],
  selection: [M({ certificat: 3, semaine: saison4, prochaine: saison4, tourAttendu: { epreuve: '100', tour: 'finale', semaine: saison4 } }), 'tour=finale&place=2&temps=9.85&vent=0.5', ['2e place', 'Qualifié·e pour les 0.Games']],
  sommet: [M({ niveau: 6, tourAttendu: { epreuve: '100', tour: 'finale', semaine: 5 } }), 'tour=finale&place=1&temps=9.79&vent=0.5', ['Champion·ne des 0.Games', 'sont passés']],
  meeting: [{ ...T, niveau: 2, prochaine: 9 }, 'meeting=1&place=2&temps=11.70&vent=0.5', ['Meeting', '2e place', 'Prime']],
  '400': [{ ...T, niveau: 1 }, 'ep=400&place=8&temps=58.20', ['8e place', '58.20']],
};
for (const [nom, [o, q, mots]] of Object.entries(CAS)) {
  if (seul && !seul.split(',').includes(nom)) continue;
  const n = await ouvrir({ url: `http://localhost:5573/tools/apercu-resultat.html?langue=${langue}&${q}`, dossier, w: +w, h: +h, stock: { sprinter_athlete_v1: JSON.stringify(partie(o)) } });
  await n.attendre(`document.querySelector('.cc-ecran .cc-go')`, 120000); await n.attendre(`document.querySelector('.cc-scene canvas')`, 30000); await dors(4500);
  const e = await n.js(`(()=>{const p=document.querySelector('.cc-panneau'),H=innerHeight,W=innerWidth,t=document.querySelector('header').getBoundingClientRect(),r=p.getBoundingClientRect();
    const debord=[...document.querySelectorAll('header *,.cc-panneau *')].filter(x=>{const b=x.getBoundingClientRect();return b.width&&(b.left<-1||b.right>W+1||b.bottom>H+1||b.top<-1)}).map(x=>x.textContent.slice(0,30));
    return {pret:window.__pret,texte:document.querySelector('.cc-ecran').innerText,defile:p.scrollHeight-p.clientHeight,verts:document.querySelectorAll('.cc-go').length,debord,bas:Math.round(t.bottom),haut:Math.round(r.top),H,W}})()`);
  await n.photo(nom);
  verifier(`${nom} : la course est partie`, e.pret);
  if (langue === 'fr') for (const m of mots) verifier(`${nom} : dit « ${m} »`, e.texte.replace(/\s+/g, ' ').includes(m), e.texte.replace(/\s+/g, ' '));
  verifier(`${nom} : tout a vue, un bouton vert`, e.defile <= 1 && e.verts === 1 && !e.debord.length, JSON.stringify(e));
  if (h > w) verifier(`${nom} : place pour l'athlete`, e.haut - e.bas > e.H * 0.3, `${e.bas} -> ${e.haut} sur ${e.H}`);
  if (nom === 'serie-temps' && langue === 'fr') { await n.clic('Repêchage'); await dors(500); await n.photo(nom + '-detail'); await n.clic('Retour'); await n.clic('Courir la demi-finale'); verifier('le bouton vert lance la demi-finale', await n.js('window.__parti===2')); }
  if (nom === 'serie') { await n.clic(langue === 'fr' ? 'Reprendre plus tard' : 'Resume later'); verifier('reprendre plus tard : la demi-finale attend', await n.js(`window.__accueil&&JSON.parse(localStorage.getItem('sprinter_athlete_v1')).tourAttendu?.tour==='demie'`)); }
  if (nom === 'victoire') { await n.clic(langue === 'fr' ? 'Retour à la carrière' : 'Back to career'); verifier('retour a la carriere', await n.js('window.__accueil&&!document.querySelector(".cc-ecran")')); }
  verifier(`${nom} : sans erreur`, !n.erreurs.length && !n.manques(), [...new Set(n.erreurs)].join('\n')); await n.fermer();
}
console.log(rates ? `${rates} rate(s)` : 'tout est bon'); process.exit(rates ? 1 : 0);
