/* -----------------------------------------------------------------------
   LES COULEURS 3D DU STADE ORDINAIRE ET DES MONDIAUX (couleurs-stade.js).
   On verifie, sans ecran, ce qui ne doit pas bouger et ce qui doit etre vu :
     - THEMES (donc le dessin 2D) n'est jamais modifie ;
     - aucun autre lieu ne change ;
     - le soir et la nuit gardent leurs drapeaux, mais pas des couleurs assombries deux fois ;
     - a l'ecran (courbe ACES de three r180), piste et pelouse restent lisibles a toute heure.
     node tools/couleurs-stade-test.mjs
   ----------------------------------------------------------------------- */
import '../src/game/sprinter-core.js';
import '../src/game/heure-du-jour.js';
import { readFileSync } from 'node:fs';
import { couleurs3D, stadeClair, lampesClaires } from '../src/game/course-3d/couleurs-stade.js';

let faux = 0, vrai = 0;
const dit = (ok, quoi) => { if (ok) vrai++; else { faux++; console.log('  FAUX  ' + quoi); } };

// THEMES vit dans sprinter-app.js, qui demande un navigateur : on ne lit que la table
const src = readFileSync(new URL('../src/game/sprinter-app.js', import.meta.url), 'utf8');
const debut = src.indexOf('const THEMES = {') + 'const THEMES = '.length;
let n = 0, fin = debut;
for (let commentaire = false; fin < src.length; fin++) {
  if (commentaire) { if (src[fin] === '\n') commentaire = false; continue; }
  if (src[fin] === '/' && src[fin + 1] === '/') { commentaire = true; continue; }
  if (src[fin] === '{') n++; else if (src[fin] === '}' && !--n) break;
}
const THEMES = new Function('return ' + src.slice(debut, fin + 1))();
const temoin = JSON.stringify(THEMES);
const H = globalThis.SprinterHeure;
dit(!!THEMES.day && !!THEMES.mondiaux && !!H, 'THEMES et SprinterHeure se lisent');

// la courbe du moteur (scene.ts : ACES, exposition 1,12) sur un sol mat
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const srgb = (v) => { v = Math.min(1, Math.max(0, v)); return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055); };
const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255].map(lin);
const I = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
const O = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
const mul = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
const vu = (c, l) => {
  const cos = l.decal[2] / Math.hypot(...l.decal), h = hex(l.hemi[0]), s = hex(l.soleil[0]);
  return mul(O, mul(I, c.map(lin).map((a, i) => a * (h[i] * l.hemi[2] + s[i] * l.soleil[1] * cos) / Math.PI * 1.12 / 0.6)).map(fit)).map(srgb);
};
const clarte = (c) => { const y = 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]); return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y; };

// les heures se distinguent : le soir un cran sous le jour, et un horizon qui tient dans la part visible du ciel
{
  const de = (m) => { H.forcer(m); return couleurs3D(H.eclairer(THEMES.day, null), THEMES); };
  const j = de('jour'), a = de('apres-midi'), s = de('soir'), L = (d) => clarte(vu(d.grass, lampesClaires(d)));
  dit(L(j) - L(s) > 5, 'le soir est un cran sous le jour');
  dit(a.horizon < 0.4 && s.horizon < 0.4, 'l or et l orange du ciel restent au-dessus des tribunes');
  dit(a.skyBot[0] > a.skyBot[2] + 60 && s.skyBot[0] > s.skyBot[2] + 120, 'horizon dore l apres-midi, orange le soir');
  dit(j.siege && Math.max(...j.siege) - Math.min(...j.siege) < 90, 'les sieges du stade ordinaire ne sont plus un bleu pur');
}
for (const nom of ['day', 'mondiaux']) {
  let jour = null;
  for (const m of ['jour', 'apres-midi', 'soir', 'nuit']) {
    H.forcer(m);
    const th = H.eclairer(THEMES[nom], null), d = couleurs3D(th, THEMES), l = lampesClaires(d), ici = nom + ' ' + m;
    dit(stadeClair(th, THEMES) === nom, ici + ' : reconnu');
    dit(d !== th && (d.base || THEMES[nom]) === THEMES[nom], ici + ' : une copie, et sa base reste le theme d origine');
    if (!jour) jour = d;
    dit(['trackA', 'trackB', 'grass', 'tread', 'roof', 'lane'].every(k => String(d[k]) === String(jour[k])), ici + ' : la palette n est pas assombrie');
    if (m === 'nuit') dit(d.stars > 0 && d.projecteurs && d.clouds === false, ici + ' : etoiles et projecteurs gardes');
    if (m === 'soir') dit(d.pubsLed === true, ici + ' : ecrans allumes');
    for (const k of ['trackA', 'trackB', 'grass']) {
      const c = vu(d[k], l);
      dit(clarte(c) > 33, `${ici} : ${k} lisible (clarte ${clarte(c).toFixed(0)}, rgb ${c.map(Math.round)})`);
      dit(Math.min(...c) > 25, `${ici} : ${k} n est plus une couleur pure (rgb ${c.map(Math.round)})`);
    }
    const g = vu(d.grass, l), t = vu(d.trackA, l);
    dit(g[1] > g[0] * 1.25, `${ici} : l herbe reste verte (rgb ${g.map(Math.round)})`);
    dit(nom === 'day' ? t[0] > t[2] * 1.8 : t[2] > t[0] * 1.8, `${ici} : la piste garde sa couleur (rgb ${t.map(Math.round)})`);
  }
}
for (const nom in THEMES) {
  if (nom === 'day' || nom === 'mondiaux') continue;
  for (const m of ['jour', 'soir', 'nuit']) { H.forcer(m); const th = H.eclairer(THEMES[nom], null); dit(couleurs3D(th, THEMES) === th, nom + ' ' + m + ' : inchange'); }
}
// les stades de la Legende sont des copies de `day` et `mondiaux` sous leur propre nom : ils ne changent pas
for (const nom of ['day', 'mondiaux']) { const copie = { ...THEMES[nom] }; dit(couleurs3D(copie, THEMES) === copie, 'une copie de ' + nom + ' (Legende) : inchangee'); }
// le vignettage se repose a chaque stade, avant toute sortie anticipee : il ne passe pas d'un lieu a l'autre
const st = readFileSync(new URL('../src/game/course-3d/stade.ts', import.meta.url), 'utf8');
const corps = st.slice(st.indexOf('function construireLeStadeNeuf('));
const coins = corps.indexOf('assombrirLesCoins(clair ? COINS_CLAIRS : COINS)');
dit(coins > 0 && coins < corps.search(/\breturn\b/), 'les coins sont reposes avant toute sortie de construireLeStadeNeuf');
dit(couleurs3D(null, THEMES) === null && couleurs3D(THEMES.day, null) === THEMES.day, 'sans theme ou sans table : rien');
dit(JSON.stringify(THEMES) === temoin, 'THEMES n a pas ete modifie');
globalThis.location = { search: '?couleurs=avant' };
dit(couleurs3D(THEMES.day, THEMES) === THEMES.day, '?couleurs=avant rend l ancien rendu');

console.log(faux ? `${faux} FAUX, ${vrai} justes` : `${vrai} verifications justes`);
process.exit(faux ? 1 : 0);
