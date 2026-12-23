// LE PROTOTYPE DE LA CARRIERE V3 (23/12/2026, l'auteur : « il faut un effet wow, je veux y jouer, je veux que mes potes y
// jouent »). Rien n'est branche au jeu : les chiffres et les autres joueurs sont fictifs, les corps, les gestes et la ville
// sont ceux du jeu. Se joue au doigt (tools/carriere-v3/), et se filme avec ?film (filmer.mjs).
import { SceneAthlete, PLANS, type Jeu, type Plan } from '/src/game/athlete/scene-athlete.ts';
import { Ville } from '/src/game/athlete/ville.ts';
import { ATHLETES_PRO } from '/src/game/athlete/athletes-pro.ts';
import { APPARENCE } from '/src/game/athlete/regles.ts';
import { lookDe } from '/src/game/athlete/apparence.ts';
import { __iconNode as zap } from 'lucide-react/dist/esm/icons/zap.js';
import { __iconNode as dumbbell } from 'lucide-react/dist/esm/icons/dumbbell.js';
import { __iconNode as crosshair } from 'lucide-react/dist/esm/icons/crosshair.js';
import { __iconNode as wind } from 'lucide-react/dist/esm/icons/wind.js';
import { __iconNode as flag } from 'lucide-react/dist/esm/icons/flag.js';
import { __iconNode as moon } from 'lucide-react/dist/esm/icons/moon.js';
import { __iconNode as trophy } from 'lucide-react/dist/esm/icons/trophy.js';
import { __iconNode as house } from 'lucide-react/dist/esm/icons/house.js';
import { __iconNode as route } from 'lucide-react/dist/esm/icons/route.js';
import { __iconNode as shirt } from 'lucide-react/dist/esm/icons/shirt.js';
import { __iconNode as chevron } from 'lucide-react/dist/esm/icons/chevron-right.js';
import { __iconNode as reglages } from 'lucide-react/dist/esm/icons/settings.js';
import { __iconNode as minuteur } from 'lucide-react/dist/esm/icons/timer.js';
import { __iconNode as fleche } from 'lucide-react/dist/esm/icons/arrow-up.js';
import { __iconNode as main } from 'lucide-react/dist/esm/icons/hand.js';
import { __iconNode as duo } from 'lucide-react/dist/esm/icons/users.js';
import { __iconNode as epees } from 'lucide-react/dist/esm/icons/swords.js';

const FILM = new URLSearchParams(location.search).has('film');
const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;
const ic = (n: any[], t = 24, e = 2.6) => `<svg width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${e}" stroke-linecap="round" stroke-linejoin="round">${n.map(([g, a]) => `<${g} ${Object.entries(a).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
const attendre = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const doux = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** Le film note chaque bruit et son heure ; son.mjs les pose sur la musique. */
const son = (nom: string, force = 1) => { (window as any).PROTO?.sons.push([nom, performance.now(), force]); };
const jeu = $('#jeu'), L = () => jeu.clientWidth, H = () => jeu.clientHeight;

/* ------------------------------------------------------------- les deux coureurs */
const pro = (prenom: string) => { const a = ATHLETES_PRO.find(x => x.prenom === prenom)!; return { build: a.genre === 'female' ? 'f' : 'm', skin: a.peau, h: a.tailleCm / 100, pro: a.id, shoe: [255, 255, 255] }; };
const TOI = 'Diego', ELLE = 'Maya';
const A = new SceneAthlete($('#coteA'), pro(TOI)), B = new SceneAthlete($('#coteB'), pro(ELLE));
const JEUX: Record<string, Jeu> = {
  court: { nom: 'Running', boucle: true, vitesse: 1.12 }, marche: { nom: 'Walking', boucle: true },
  // les poses de face, relevees sur la planche des clips : bras leves (0,9 s) et biceps (1,2 s)
  bras: { nom: 'Cheer_with_Both_Hands_Up', de: .25, a: .9, boucle: false, respire: .16 }, biceps: { nom: 'Show_Both_Arm_Muscles', de: .55, a: 1.25, boucle: false, respire: .12, vitesse: 1.3 },
  pret: { nom: 'Victory_Fist_Pump', de: 0, a: .14, boucle: false, respire: .8, vitesse: .7 }, poing: { nom: 'Victory_Fist_Pump', boucle: true, vitesse: .8 },
};
const plan = (p: Partial<Plan>, base: Plan = PLANS.piste): Plan => ({ ...structuredClone(base), ...p });

/* ------------------------------------------------------------- les effets : poussiere d'or, vitesse, confettis */
const fx = $<HTMLCanvasElement>('#effets'), c = fx.getContext('2d')!;
type Bout = { x: number; y: number; vx: number; vy: number; r: number; vr: number; t: number; d: number; c: string; f: 'or' | 'conf' | 'eclat' };
let bouts: Bout[] = [], defile = 0, vitesse = 0, vitesseVue = 0, secousse = 0;
const alea = (a: number, b: number) => a + Math.random() * (b - a);
const COUL = ['#FFD23F', '#FF7A3D', '#FFFDF4', '#5FF0A0', '#4DB5FF', '#FF5C8A'];
const confettis = (n = 130) => { if (n > 60) son('foule', n / 170); for (let i = 0; i < n; i++) { const g = i % 2; bouts.push({ x: g ? -10 : L() + 10, y: H() * alea(.3, .6), vx: (g ? 1 : -1) * alea(120, 560), vy: alea(-820, -240), r: alea(0, 6), vr: alea(-9, 9), t: 0, d: alea(2.2, 4.2), c: COUL[i % 6], f: 'conf' }); } };
const eclats = (x: number, y: number, n = 34, col = '#FFE08A') => { for (let i = 0; i < n; i++) { const a = alea(0, 6.3), v = alea(80, 560); bouts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: a, vr: 0, t: 0, d: alea(.3, .75), c: col, f: 'eclat' }); } };
const eclair = () => { son('impact'); const e = $('#eclair'); e.classList.remove('va'); void e.offsetWidth; e.classList.add('va'); };
const sol = $<HTMLCanvasElement>('#sol'), g = sol.getContext('2d')!;
const hasard = (i: number, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
let chemin = 0;
/** Sous les athletes : la piste file vers l'horizon quand la camera recule devant eux, et le public prend des photos. */
function dessinerSol(ms: number, dt: number, dpr: number) {
  const l = L(), h = H(), hz = h * .538, f = h * 2.255, cx = l / 2;
  if (sol.width !== fx.width || sol.height !== fx.height) { sol.width = fx.width; sol.height = fx.height; }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, l, h);
  if (jeu.dataset.or !== '1') return;
  for (let i = 0; i < 26; i++) { // les flashs
    const n = Math.floor(ms / 210 + i * .37), a = hasard(n, i); if (a > .3) continue;
    const u = (ms / 210 + i * .37) % 1, gauche = hasard(n, i + 50) < .5, d = .06 + .4 * hasard(n, i + 90), x = gauche ? l * (.5 - d) - 14 : l * (.5 + d) + 14, y = h * (.505 - .035 * hasard(n, i + 7) - .06 * Math.max(0, d - .2)), t = 9 * (1 - u) * (.5 + d);
    g.globalAlpha = 1 - u; g.fillStyle = '#fffbe8'; g.beginPath(); for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4, z = k % 2 ? t * .22 : t; g.lineTo(x + Math.cos(q) * z, y + Math.sin(q) * z); } g.fill();
  }
  if (defile > .02) {
    chemin += dt * 15 * defile;
    for (let i = 0; i < 130; i++) {
      const z = 2.2 + ((hasard(i) * 38 + chemin) % 38), x = (hasard(i, 1) - .5) * 7.5, lg = .7 + z * .05, y1 = hz + f * .5 / z, y2 = hz + f * .5 / (z + lg), w = .006 + .014 * hasard(i, 2);
      g.globalAlpha = defile * Math.min(1, (z - 2.2) * 1.4) * Math.max(0, 1 - z / 38) * .55; g.fillStyle = hasard(i, 3) < .45 ? '#ffd2a8' : '#b8431f';
      g.beginPath(); g.moveTo(cx + f * (x - w) / z, y1); g.lineTo(cx + f * (x + w) / z, y1); g.lineTo(cx + f * (x + w) / (z + lg), y2); g.lineTo(cx + f * (x - w) / (z + lg), y2); g.fill();
    }
  }
  g.globalAlpha = 1;
}
let avant = performance.now();
function effets(ms: number) {
  requestAnimationFrame(effets);
  const dt = Math.min(.05, Math.max(0, (ms - avant) / 1000)), l = L(), h = H(), dpr = Math.min(3, devicePixelRatio || 1); avant = ms;
  if (fx.width !== Math.round(l * dpr)) { fx.width = Math.round(l * dpr); fx.height = Math.round(h * dpr); }
  c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, l, h);
  vitesseVue += (vitesse - vitesseVue) * (1 - Math.exp(-dt * 6));
  dessinerSol(ms, dt, dpr);
  // les traits de vitesse : des coins blancs qui entrent par les bords, retires douze fois par seconde
  if (vitesseVue > .02) for (let i = 0; i < 38; i++) {
    const n = Math.floor(ms / 83), a = (i + hasard(n, i)) / 38 * Math.PI * 2, k = 1.12 - vitesseVue * (.16 + .34 * hasard(n, i + 40)), e = .007 + .016 * hasard(n, i + 80), X = l * .62, Y = h * .6, x = l / 2, y = h * .52;
    c.globalAlpha = .5 * vitesseVue; c.fillStyle = '#fffdf0'; c.beginPath(); c.moveTo(x + Math.cos(a) * X * k, y + Math.sin(a) * Y * k); c.lineTo(x + Math.cos(a - e) * X * 1.7, y + Math.sin(a - e) * Y * 1.7); c.lineTo(x + Math.cos(a + e) * X * 1.7, y + Math.sin(a + e) * Y * 1.7); c.fill(); c.globalAlpha = 1;
  }
  if (bouts.filter(b => b.f === 'or').length < 20 && jeu.dataset.or === '1') bouts.push({ x: alea(0, l), y: alea(h * .3, h), vx: alea(-9, 14), vy: alea(-26, -8), r: alea(.6, 1.7), vr: 0, t: 0, d: alea(2, 5), c: '#FFE7A8', f: 'or' });
  bouts = bouts.filter(b => (b.t += dt) < b.d);
  for (const b of bouts) {
    if (b.f === 'conf') { b.vy += 620 * dt; b.vx *= Math.exp(-dt * 1.5); b.vy = Math.min(b.vy, 190); }
    if (b.f === 'eclat') { b.vx *= Math.exp(-dt * 4); b.vy *= Math.exp(-dt * 4); }
    b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; const v = b.t / b.d; c.globalAlpha = b.f === 'or' ? Math.sin(v * 3.14) * .8 : Math.min(1, (1 - v) * 3); c.fillStyle = b.c;
    if (b.f === 'conf') { c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.scale(1, Math.cos(b.t * 9 + b.r)); c.fillRect(-5, -3.5, 10, 7); c.restore(); }
    else { c.beginPath(); c.arc(b.x, b.y, b.f === 'or' ? b.r : 3.2 * (1 - v), 0, 7); c.fill(); }
  }
  c.globalAlpha = 1;
  secousse *= Math.exp(-dt * 9);
  jeu.style.transform = secousse > .3 ? `translate(${Math.sin(ms * .09) * secousse}px,${Math.cos(ms * .11) * secousse}px)` : '';
}

/* ------------------------------------------------------------- les ecrans */
const JOURS: [string, number, number, string, any, string][] = [['LUN', 650, 1150, 'vitesse', zap, 'Vitesse'], ['MAR', 868, 985, '', moon, ''], ['MER', 622, 850, 'force', dumbbell, 'Force'], ['JEU', 330, 800, '', moon, ''], ['VEN', 175, 640, 'technique', crosshair, 'Technique'], ['SAM', 560, 540, 'endurance', wind, 'Endurance'], ['DIM', 492, 322, 'or', flag, 'Course']];
const CHEMIN: [number, number][] = [[415, 1330], [500, 1255], [650, 1175], [790, 1105], [855, 1010], [800, 920], [622, 868], [460, 832], [290, 805], [130, 745], [105, 680], [210, 615], [400, 575], [560, 545], [700, 480], [735, 435], [640, 385], [520, 362], [490, 338]];
const choix = (id: string, col: string, i: any, k: string, v: string, large = false) => `<button class="carte choix vient ${large ? 'large' : ''}" id="${id}" style="--c:var(--${col})"><span class="pastille">${ic(i)}</span><div><small>${k}</small><b>${v}</b></div><span class="f">${ic(chevron, 20, 3)}</span></button>`;
const dockIcone = (n: string, t: string, i: number, m = '') => `<span class="vient" style="--i:${i}"><img src="img/ic-${n}.png">${m ? `<em>${m}</em>` : ''}${t}</span>`;
$('#ecrans').innerHTML = `
<section class="ecran" id="e-ouverture"><div class="titre claque">TA VIE<br>D’ATHLÈTE</div><div class="sous vient" style="--i:4">De ton quartier au toit du monde.</div><button class="go vient" style="--i:6">COMMENCER</button></section>
<section class="ecran" id="e-creation"><div class="titre tombe">QUI SERAS-TU ?</div><div class="panneau vient">
 ${choix('look', 'force', shirt, 'TON ATHLÈTE', 'Turquoise', true)}${choix('famille', 'vitesse', house, 'FAMILLE', 'Modeste')}${choix('voie', 'technique', route, 'VOIE', 'Sprint')}${choix('reve', 'or', trophy, 'TON RÊVE', 'Aller au sommet', true)}
 <button class="go" id="partir">COMMENCER L’HISTOIRE</button></div></section>
<section class="ecran" id="e-semaine"><div class="titre tombe">MA SEMAINE</div><div class="sous tombe" style="--i:1">Course dans 6 jours</div>
 ${JOURS.map(([j, , , col, i], k) => `<div class="jour vient ${col ? '' : 'repos'}" data-k="${k}" style="--i:${k + 2};--c:${col ? `var(--${col})` : '#8FA6C8'}"><b>${j}</b><span class="bille">${ic(i, col ? 21 : 12, 2.9)}</span></div>`).join('')}
 <button class="go vient" id="seance" style="position:absolute;left:12px;right:12px;bottom:20px;width:auto;--i:10"></button></section>
<section class="ecran" id="e-ville"><div class="haut"><span class="pilule tombe">${ic(minuteur, 18, 3)}Lun. 17:40</span><span class="pilule tombe" style="--i:1;padding:4px 13px 4px 6px"><img src="img/ic-argent.png" width="32" height="32">26 B$</span><span class="rond tombe" style="--i:2">${ic(reglages, 23)}</span></div>
 <button class="go afaire vient" id="afaire"><span class="cercle">${ic(fleche, 30, 3)}</span><span><small>À FAIRE</small>Va au stade</span><span class="bout" id="metres">362 m</span></button>
 <div class="carte rencontre" id="rencontre" hidden><div class="qui"><span class="pastille" style="--c:var(--vitesse);width:54px;height:54px;border-radius:50%;font-weight:900;font-size:25px">4</span><div style="flex:1"><span class="direct">JOUE EN CE MOMENT</span><b>MAYA te croise</b></div></div>
  <div class="actes"><button class="acte">${ic(main, 25)}Saluer</button><button class="acte">${ic(duo, 25)}S’entraîner</button><button class="acte defi" id="defier">${ic(epees, 25)}DÉFIER</button></div></div>
 <div class="dock vient">${dockIcone('carte', 'Carte', 1)}${dockIcone('semaine', 'Ma semaine', 2)}${dockIcone('athlete', 'Mon athlète', 3)}${dockIcone('telephone', 'Téléphone', 4, '2')}</div></section>
<section class="ecran" id="e-duel"><div class="titre nom tombe" style="left:18px;top:24px">TOI<span>Niveau 3 · 7"84</span></div><div class="titre nom vient" style="right:16px;bottom:112px;text-align:right">MAYA<span>Niveau 4 · 7"79</span></div><div class="titre vs claque" style="--i:5">VS</div>
 <div class="carte enjeu vient" style="--i:7"><small>AU GAGNANT</small><span class="gain"><img src="img/ic-trophee.png">+60 XP</span><span class="gain"><img src="img/ic-argent.png">+4 B$</span></div></section>
<section class="ecran" id="e-course"><div class="titre compte" id="compte"></div><div class="titre chrono" id="chrono"></div></section>
<section class="ecran" id="e-gagne"><div class="titre claque">GAGNÉ !</div><div class="panneau vient"><div class="duo"><div class="carte"><img src="img/ic-trophee.png"><span id="xp">+0 XP</span></div><div class="carte"><img src="img/ic-argent.png"><span id="bb">26 B$</span></div></div>
 <div class="carte" style="padding:13px 14px;--c:var(--or)"><div style="display:flex;justify-content:space-between;font-weight:900;margin-bottom:7px"><span>Cadet</span><span id="reste" style="color:var(--encre2);font-weight:700">encore 60 XP</span><span>Junior</span></div><div class="barre" style="height:17px"><u id="niveau" style="--v:62%"></u></div></div><button class="go" id="suite">VOIR MA CARTE</button></div></section>
<section class="ecran" id="e-carte"><div class="collec bronze" id="collec"><div class="dos"><img src="img/ic-trophee.png"></div><div class="face"><div class="photo" id="photo"></div><div class="reflet"></div><div class="rang"><b id="note">41</b><span id="rang">CADET</span></div>
 <div class="bas"><div class="titre">TOI</div><div class="quatre">${[['vitesse', 'VITESSE', 44], ['force', 'FORCE', 38], ['technique', 'TECHNIQUE', 41], ['endurance', 'ENDURANCE', 40]].map(([k, t, v]) => `<div style="--c:var(--${k})"><b data-v="${v}">${v}</b><i>${t}</i></div>`).join('')}</div></div></div></div><button class="go vient" id="pote" style="--i:4">DÉFIER UN POTE</button></section>
<section class="ecran" id="e-monde"><div class="titre claque">DE TON QUARTIER<br>AU TOIT DU MONDE</div><div class="titre signature vient" style="--i:9">SPRINTERGAME<span>Carrière d’athlète</span></div></section>`;

const LONG = ['LUNDI · 18 H', 'MARDI', 'MERCREDI · 18 H', 'JEUDI', 'VENDREDI · 18 H', 'SAMEDI · 10 H', 'DIMANCHE · 15 H'], QUOI = ['Séance de vitesse', 'Repos', 'Muscu', 'Repos', 'Technique', 'Endurance', 'Jour de course !'];
const carteJour = (k: number) => { $('#seance').innerHTML = `<span class="cercle">${ic(JOURS[k][4], 28, 2.8)}</span><span><small>${LONG[k]}</small>${QUOI[k]}</span>${JOURS[k][3] && k < 6 ? '<span class="bout">+3</span>' : ''}`; };
carteJour(0);
const montrer = (ecran: string, decor: string) => {
  document.querySelectorAll('.ecran').forEach(e => e.classList.toggle('la', e.id === 'e-' + ecran));
  document.querySelectorAll('.decor').forEach(e => e.classList.toggle('la', e.id === decor));
  $('.voile').classList.toggle('non', /^$|ouverture|duel|carte/.test(ecran));
  jeu.dataset.or = /stade|monde/.test(decor) ? '1' : '0';
};
const cotes = (a: boolean, b: boolean, clip = false) => { for (const [s, v] of [['#coteA', a], ['#coteB', b]] as const) { const e = $(s); e.style.opacity = v ? '1' : '0'; e.style.clipPath = clip ? '' : 'none'; } };
const toucher = async (sel: string) => { // le doigt du film
  const e = $(sel), r = e.getBoundingClientRect(), j = jeu.getBoundingClientRect(), d = $('#doigt');
  d.style.left = r.left - j.left + r.width * .62 + 'px'; d.style.top = r.top - j.top + r.height * .55 + 'px'; d.classList.remove('va'); void d.offsetWidth; d.classList.add('va'); setTimeout(() => son('touche'), 220);
  await attendre(230); e.classList.add('touche'); await attendre(130); e.classList.remove('touche');
};
/** Attendre un toucher sur `sel` ; le film le donne au bout de `ms`. */
const appui = async (sel: string, ms: number) => FILM ? (await attendre(ms), toucher(sel)) : new Promise<void>(r => $(sel).addEventListener('click', () => r(), { once: true }));
const compter = (el: HTMLElement, a: number, b: number, ms: number, f: (v: number) => string) => { const t0 = performance.now(); const pas = () => { const u = doux((performance.now() - t0) / ms); el.textContent = f(Math.round(a + (b - a) * u)); if (u < 1) requestAnimationFrame(pas); }; pas(); };

/* ------------------------------------------------------------- la ville, la vraie */
let ville: Ville | null = null, villePrete = false;
const voisins: { nom: string; x: number; z: number; cap: number; style: number; look: any }[] = [];
const enRue = (prenom: string) => ({ ...lookDe({ ...APPARENCE, corps: pro(prenom).build } as any, false), ...pro(prenom) });
const RUE: [number, number] = [-211, -30.6];
function ouvrirVille(depart: [number, number] | null = RUE) {
  ville = new Ville($('#ville'), { look: enRue(TOI), depart, nom: l => l, surLieu: () => {}, surPret: () => { villePrete = true; } });
  ville.heure(17 * 60 + 10);
}

/* ------------------------------------------------------------- le deroule */
async function ouverture() {
  montrer('', 'd-stade'); cotes(true, false); A.decalage = { x: 0, y: .038 };
  A.viser(plan({ dist: 8.2 }), .001); A.place.set(0, 0, -27); A.cap = 0; A.jouer(JEUX.court, .01);
  const t0 = A.temps, D = 2.7; let pas = 0; vitesse = .55;
  A.surImage = t => {
    const u = Math.min(1, (t - t0) / D); A.place.z = -27 + 27 * (1 - (1 - u) ** 1.35);
    const p = Math.floor((t - t0) / .28); if (p !== pas && u < 1) { pas = p; son('pas', .25 + .75 * u); A.souffler((p % 2 - .5) * .3, A.place.z, 5, 1.1); if (u > .45) secousse = 5 * u; }
  };
  await attendre(D * 1000 - 120); A.surImage = undefined; vitesse = 0; eclair(); secousse = 12; A.souffler(0, .3, 26, 2.2); A.jouer(JEUX.biceps, .16); A.place.z = 0;
  montrer('ouverture', 'd-stade'); eclats(L() / 2, H() * .42, 40);
  await appui('#e-ouverture .go', 2100);
}
async function creation() {
  montrer('creation', 'd-stade'); A.viser(plan({ vise: [0, 1, 0], dist: 7, angle: -.2, plongee: -.05 }), .7); A.decalage = { x: 0, y: -.095 }; A.jouer(JEUX.pret, .25);
  const looks: [string, string, string][] = [['Marcus', 'Jaune éclair', 'Sprint'], ['Inès', 'Vert menthe', 'Sprint'], [TOI, 'Turquoise', 'Sprint']];
  if (FILM) {
    await attendre(1150);
    for (const [p, nom] of looks) { await toucher('#look'); $('#look').classList.add('vif'); $('#look b').textContent = nom; son('pop'); A.habiller(pro(p)); eclats(L() * .5, H() * .32, 34); A.jouer(p === 'Inès' ? JEUX.bras : JEUX.biceps, .12); await attendre(p === TOI ? 900 : 760); }
    $('#look').classList.remove('vif'); await attendre(250);
  } else { let i = 0; $('#look').onclick = () => { const [p, nom] = looks[i++ % 3]; $('#look b').textContent = nom; A.habiller(pro(p)); eclats(L() * .5, H() * .32, 34); A.jouer(JEUX.biceps, .12); }; }
  await appui('#partir', 200);
}
const enPx = ([x, y]: [number, number]): [number, number] => { const k = H() / 1659; return [x * k + (L() - 948 * k) / 2, y * k]; };
const surChemin = (u: number) => { const s = CHEMIN.map(enPx), d = s.slice(1).map((p, i) => Math.hypot(p[0] - s[i][0], p[1] - s[i][1])), T = d.reduce((a, b) => a + b); let r = u * T, i = 0; while (i < d.length - 1 && r > d[i]) r -= d[i++]; const k = r / d[i]; return { x: s[i][0] + (s[i + 1][0] - s[i][0]) * k, y: s[i][1] + (s[i + 1][1] - s[i][1]) * k, dx: s[i + 1][0] - s[i][0], dy: s[i + 1][1] - s[i][1] }; };
async function semaine() {
  eclair(); montrer('semaine', 'd-carte'); cotes(true, false);
  document.querySelectorAll<HTMLElement>('.jour').forEach(e => { const [, x, y] = JOURS[+e.dataset.k!], p = enPx([x, y]); e.style.left = Math.max(26, Math.min(L() - 26, p[0])) + 'px'; e.style.top = p[1] + 'px'; });
  A.viser(plan({ vise: [0, .9, 0], dist: 8, plongee: .35, champ: 22 }), .001); A.decalage = { x: 0, y: 0 }; A.jouer(JEUX.court, .1);
  const el = $('#coteA'); let u = 0, but = .16, vu = 0, t0 = A.temps;
  A.surImage = t => {
    const dt = t - t0; t0 = t; u += Math.min(dt * .3, (but - u) * Math.min(1, dt * 5)); const p = surChemin(u), k = .4 - .2 * u; vu = Math.atan2(p.dx, p.dy);
    if (Math.abs(but - u) < .004 && A.cap !== 0) { A.cap = 0; A.jouer(u > .5 ? JEUX.bras : JEUX.pret, .2); } else if (Math.abs(but - u) >= .004) A.cap = vu;
    const pied = A.ecran(0, 0, 0); el.style.transformOrigin = '0 0'; el.style.transform = `translate(${p.x - pied.x * k}px,${p.y - pied.y * k}px) scale(${k})`;
  };
  document.querySelector('.jour[data-k="0"]')!.classList.add('ici');
  if (FILM) { await attendre(1500); but = .95; A.jouer(JEUX.court, .1); // la semaine entiere, d'un trait
    for (let k = 1; k < 7; k++) { while (u < [0, .28, .42, .55, .68, .84, .935][k]) await attendre(16); const j = document.querySelectorAll('.jour'); j[k - 1].classList.replace('ici', 'fait') || j[k - 1].classList.add('fait'); j[k].classList.add('ici'); carteJour(k); const [, x, y] = JOURS[k], q = enPx([x, y]); eclats(q[0], q[1] - 25, 14); son('note', k); }
    eclats(enPx([492, 322])[0], enPx([492, 322])[1], 50); await attendre(750); }
  else await appui('#seance', 0);
  A.surImage = undefined; el.style.transform = ''; A.cap = 0;
}
async function enVille() {
  eclair(); montrer('ville', 'ville'); cotes(false, false); vitesse = 0;
  const v = ville!; v.changerDeVue('derriere'); v.courir(true); v.allerA('stade');
  const t0 = performance.now(); let arret = false, elle: any = null;
  const boucle = () => {
    const e = v.etatRue(); if (!e || !ville) return;
    const s = (performance.now() - t0) / 1000, ux = Math.cos(e.cap), uz = Math.sin(e.cap);
    $('#metres').textContent = Math.max(12, Math.round(362 - s * 9)) + ' m';
    const la = (d: number, cote: number) => ({ x: e.x + ux * d - uz * cote, z: e.z + uz * d + ux * cote });
    if (!voisins.length && s > .15) voisins.push({ nom: 'LUCAS', ...la(15, 2.3), cap: e.cap, style: 3, look: enRue('Lucas') }, { nom: 'INÈS', ...la(23, -1.8), cap: e.cap + 3.14, style: 8, look: enRue('Inès') }, { nom: 'KOFI', ...la(32, 3), cap: e.cap + 3.14, style: 9, look: enRue('Kofi') });
    if (s > 1.5 && !elle) { elle = { nom: 'MAYA', ...la(16, .9), cap: e.cap + 3.14, style: 5, look: enRue(ELLE) }; voisins.push(elle); }
    if (s > 2.6 && elle && !arret) { arret = true; (v as any).stop(); Object.assign(elle, la(2.7, .78)); }
    v.joueursRue(voisins); requestAnimationFrame(boucle);
  };
  boucle();
  await attendre(3500); $('#afaire').hidden = true; $('#afaire').style.display = 'none'; const r = $('#rencontre'); r.hidden = false; r.classList.add('vient'); son('alerte'); r.style.setProperty('--i', '0');
  await appui('#defier', 1900); ville = null; setTimeout(() => v.detruire(), 700);
}
async function duel() {
  eclair(); secousse = 14; montrer('duel', 'd-duel'); cotes(true, true, true);
  A.place.set(0, 0, 0); B.place.set(0, 0, 0); A.cap = B.cap = 0;
  for (const [S, a] of [[A, .42], [B, -.42]] as const) { S.viser(plan({ vise: [0, 1.12, 0], dist: 4.3, angle: a, plongee: -.08, champ: 27 }), .001); S.viser(plan({ vise: [0, 1.12, 0], dist: 3.7, angle: a * .7, plongee: -.08, champ: 27 }), 2.8); }
  A.decalage = { x: -.13, y: -.02 }; B.decalage = { x: .17, y: .27 }; A.jouer(JEUX.biceps, .01); B.jouer(JEUX.biceps, .01);
  await attendre(350); eclats(L() / 2, H() * .486, 60, '#FFF3B0'); secousse = 10; await attendre(2400);
}
async function course() {
  eclair(); montrer('course', 'd-stade'); cotes(true, true); A.decalage = { x: 0, y: .038 }; B.decalage = { x: 0, y: .038 };
  const p = plan({ dist: 8.6 }); A.viser(p, .001); B.viser(p, .001); A.place.set(-.43, 0, 0); B.place.set(.43, 0, 0); A.jouer(JEUX.pret, .01); B.jouer(JEUX.pret, .01);
  for (const n of ['3', '2', '1']) { const e = $('#compte'); e.textContent = n; e.classList.remove('claque'); void e.offsetWidth; e.classList.add('claque'); son('bip'); await attendre(430); }
  $('#compte').textContent = ''; son('depart'); secousse = 9; vitesse = 1; defile = 1; A.jouer({ ...JEUX.court, vitesse: 1.5 }, .1); B.jouer({ ...JEUX.court, vitesse: 1.42 }, .1);
  const t0 = performance.now(), D = 3300, img = $('#d-stade img'); let pas = 0;
  const suivre = () => {
    const s = (performance.now() - t0) / 1000, u = Math.min(1, s * 1000 / D); $('#chrono').textContent = (u * 7.72).toFixed(2).replace('.', '"');
    A.place.z = -1.1 * doux(u * 3) + 2.1 * doux((u - .4) / .6) + Math.sin(s * 5) * .08; B.place.z = .5 * doux(u * 2) - .8 * doux((u - .6) / .4);
    img.style.scale = String(1 + .22 * u); const q = Math.floor(s / .2); if (q !== pas) { pas = q; son('pas', .8); A.souffler(-.43, A.place.z, 4, 1.3); B.souffler(.43, B.place.z, 4, 1.3); secousse = Math.max(secousse, 3.5); }
    if (u < 1) requestAnimationFrame(suivre);
  };
  suivre(); await attendre(D); vitesse = 0; defile = 0; img.style.scale = '';
}
async function gagne() {
  eclair(); secousse = 16; montrer('gagne', 'd-stade'); cotes(true, false); confettis(170); A.viser(plan({ vise: [0, .95, 0], dist: 6.5, angle: -.14, plongee: -.07 }), .5); A.place.set(0, 0, 0); A.decalage = { x: 0, y: .02 }; A.jouer(JEUX.bras, .15);
  await attendre(550); compter($('#xp'), 0, 60, 800, v => `+${v} XP`); compter($('#bb'), 26, 30, 800, v => `${v} B$`); $('#niveau').style.setProperty('--v', '100%'); son('pieces'); await attendre(850); $('#reste').textContent = 'NIVEAU SUPÉRIEUR'; $('#reste').style.color = '#C77800'; son('niveau'); eclats(L() * .8, H() * .8, 40); confettis(70);
  await appui('#suite', 750);
}
async function carteAthlete() {
  montrer('carte', 'd-stade'); cotes(false, false); A.loger($('#photo')); A.viser(plan({ vise: [0, 1.14, 0], dist: 4.9, angle: -.16, plongee: -.06, champ: 27 }), .001); A.decalage = { x: 0, y: .03 }; A.jouer(JEUX.biceps, .01);
  const k = $('#collec'), t0 = performance.now(); let tour = 0, fini = false;
  const pencher = () => { if (fini) return; const s = (performance.now() - t0) / 1000, y = Math.sin(s * 1.5) * 13 + tour, x = Math.cos(s * 1.15) * 6; k.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`; k.style.setProperty('--r', 50 + y * 3 + '%'); requestAnimationFrame(pencher); };
  pencher(); await attendre(FILM ? 1300 : 2200);
  son('souffle'); const d0 = performance.now(); let change = false; // le tour complet : elle revient en or
  while (true) { const u = (performance.now() - d0) / 900; tour = 360 * doux(u); if (u > .27 && !change) { change = true; k.classList.replace('bronze', 'or'); $('#rang').textContent = 'ÉLITE'; $('#note').textContent = '94'; A.jouer(JEUX.bras, .01); [97, 92, 94, 90].forEach((v, i) => { document.querySelectorAll<HTMLElement>('.quatre b')[i].textContent = String(v); }); } if (u >= 1) break; await attendre(16); }
  tour = 0; eclair(); eclats(L() / 2, H() * .47, 80); confettis(90); secousse = 8;
  await appui('#pote', 1600); fini = true; A.loger($('#coteA'));
}
async function monde() {
  eclair(); montrer('monde', 'd-monde'); cotes(true, false); confettis(160); A.viser(plan({ dist: 12.5 }), .001); A.viser(plan({ dist: 8.9 }), 4.2); A.decalage = { x: 0, y: .085 }; A.jouer(JEUX.bras, .01);
  const pluie = setInterval(() => { confettis(24); son('feu', alea(.4, .8)); eclats(alea(.15, .85) * L(), alea(.08, .3) * H(), 46, COUL[Math.floor(alea(0, 6))]); }, 520);
  await attendre(4600); clearInterval(pluie); if (!FILM) await new Promise<void>(r => jeu.addEventListener('click', () => r(), { once: true }));
}

async function jouer(depuis = 0) {
  const etapes = [ouverture, creation, semaine, enVille, duel, course, gagne, carteAthlete, monde];
  for (let i = depuis; i < etapes.length; i++) { (window as any).PROTO.scenes.push([etapes[i].name, performance.now()]); await etapes[i](); }
  (window as any).PROTO.fini = true; if (!FILM) location.reload();
}
(window as any).PROTO = { A, B, pro, scenes: [], sons: [], fini: false, jouer, get ville() { return ville; }, pret: () => villePrete, villeA(d?: any) { ville?.detruire(); villePrete = false; voisins.length = 0; ouvrirVille(Array.isArray(d) ? d : null); } };
// tout est charge avant de commencer : corps, gestes, decors, ville
for (const p of ['Marcus', 'Inès']) { const s = new SceneAthlete(document.createElement('div'), pro(p)); const id = setInterval(() => { if (s.pret()) { clearInterval(id); s.detruire(); } }, 100); }
ouvrirVille(); requestAnimationFrame(effets); A.demarrer(); B.demarrer(); addEventListener('resize', () => { A.tailler(); B.tailler(); });
cotes(false, false);
const attente = setInterval(() => { if (A.pret() && B.pret() && villePrete && [...document.images].every(i => i.complete)) { clearInterval(attente); (window as any).PROTO.charge = true; if (!FILM) void jouer(+(new URLSearchParams(location.search).get('de') || 0)); } }, 120);
