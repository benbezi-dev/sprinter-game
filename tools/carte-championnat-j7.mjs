/* ===========================================================================
   LA CARTE DE TENSION D'UN CHAMPIONNAT — une semaine avant, en mouvement.

     node tools/carte-championnat-j7.mjs                       (maintenant)
     node tools/carte-championnat-j7.mjs --le 2026-12-12T12:00 (le jour ou l'on poste)
     node tools/carte-championnat-j7.mjs --edition 8FSNUVQP --zone FR

   Sort dans communication/championnat/<edition>/tension/ :
     tension-story.mp4   1080 x 1920, 9 s, 30 i/s
     tension-feed.mp4    1080 x 1350, la meme
     tension-story.png   l'image finale, pour qui ne poste pas de video
     tension-feed.png

   AUX COULEURS DES CHAMPIONNATS : la voix des jours de competition (bleu nuit,
   flamme orange, pastille), prise dans src/game/voix-competition.js comme les
   autres cartes du championnat. Pas de valeur recopiee ici.

   ELLE PARLE A CEUX QUI NE SONT PAS ENCORE DEDANS. Une carte de decompte dit
   d'ordinaire « ils sont 32, l'un d'eux gagnera ». Celle-ci montre la grille
   des 32 couloirs se remplir, et laisse le dernier vide, qui clignote : c'est
   la place que le lecteur peut encore prendre avant la cloture. La ligne qui
   l'accompagne vient du serveur : si la 32e place se tient au premier palier
   du classement (`/champ/qualifiables`), la carte le dit, parce que c'est ce
   qui fait qu'un nouveau joueur peut y croire. Sinon elle se tait sur ce point.

   RIEN N'EST ECRIT A LA MAIN : epreuve, lieu, dates, places, cloture, palier
   de la derniere place viennent de l'API. Elle ne nomme aucun joueur.

   LE DECOMPTE SE COMPTE EN JOURS DE CALENDRIER (minuit a Paris), comme la
   story de carte-championnat.mjs ; la minuterie, elle, tourne vraiment pendant
   la video, a partir de l'instant `--le`.
   =========================================================================== */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { trouverChrome, enTetePolices } from './chrome.mjs';
import { echappe } from './voix-competition.mjs';
import { NUIT, HALO, FLAMME, ENCRE } from '../src/game/voix-competition.js';
import { EPREUVE } from '../src/game/trace-affiche.js';

const ICI = path.dirname(new URL(import.meta.url).pathname);
const RACINE = path.resolve(ICI, '..');
const API = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev';
const SITE = 'sprinter-game.com';
const TZ = 'Europe/Paris';
const DUREE = 9;      // secondes
const IPS = 30;       // images par seconde

const FORMATS = [
  { cle: 'story', w: 1080, h: 1920 },
  { cle: 'feed', w: 1080, h: 1350 },
];

/* ------------------------------------------------------------- arguments */

function lireArgs(argv) {
  const a = { edition: null, zone: 'FR', epreuve: '60', le: null };
  for (let i = 0; i < argv.length; i++) {
    const v = () => String(argv[++i] || '');
    if (argv[i] === '--edition') a.edition = v().toUpperCase();
    else if (argv[i] === '--zone') a.zone = v().toUpperCase();
    else if (argv[i] === '--epreuve') a.epreuve = v();
    else if (argv[i] === '--le') a.le = v();
  }
  return a;
}

/** « 2026-12-12T12:00 » lu comme une heure de Paris. */
function instantParis(s) {
  if (!s) return Date.now();
  const [d, h = '12:00'] = s.split('T');
  const naif = Date.parse(`${d}T${h}:00Z`);
  // Le decalage de Paris a cet instant-la (heure d'hiver ou d'ete).
  const vu = new Date(new Intl.DateTimeFormat('en-US', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(naif)).replace(/(\d+)\/(\d+)\/(\d+), /, '$3-$1-$2T') + ':00Z');
  return naif - (vu.getTime() - naif);
}

const json = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} → ${r.status}`);
  return r.json();
};

const fmt = (ms, o) => new Intl.DateTimeFormat('fr-FR', { timeZone: TZ, ...o }).format(new Date(ms));
const jourLong = ms => fmt(ms, { weekday: 'long', day: 'numeric', month: 'long' });
const heureFr = ms => fmt(ms, { hour: 'numeric', minute: '2-digit' }).replace(':', ' h ');
const cleDuJour = ms => new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

/* ------------------------------------------------------------- les donnees */

async function lire(args) {
  let id = args.edition;
  if (!id) {
    const monde = await json(`${API}/champ/monde?epreuve=${encodeURIComponent(args.epreuve)}`);
    const l = [...(monde.encours || []), ...(monde.annoncees || [])].find(x => x.zone === args.zone);
    if (!l) throw new Error(`Aucune édition annoncée pour ${args.zone} sur le ${args.epreuve} m.`);
    id = l.edition;
  }
  const ed = await json(`${API}/champ/edition/${id}`);
  const q = await json(`${API}/champ/qualifiables?name=${encodeURIComponent('__carte__')}&edition=${id}`);
  const rdv = (ed.calendrier || []).filter(r => r.course);
  const premier = rdv[0];
  const finale = rdv.find(r => r.phase === 'finale');
  const places = q.places || (ed.courses * ed.parCourse);
  const derniere = (q.lignes || []).find(l => l.rang === places);
  const maintenant = instantParis(args.le);
  const jours = Math.max(0, Math.round(
    (Date.parse(cleDuJour(premier.at)) - Date.parse(cleDuJour(maintenant))) / 86400000));
  return {
    id, ed, premier, finale, places, maintenant, jours,
    parCourse: ed.parCourse || 8,
    // La ligne qui fait croire un nouveau joueur — seulement si elle est vraie.
    premierPalier: derniere ? derniere.palier === 0 : false,
    candidats: (q.lignes || []).length,
  };
}

/* ------------------------------------------------------------- la page */

function page(d, { w, h }) {
  const story = h > 1500;
  const U = n => Math.round(n * (story ? 1 : 0.8));   // la story a de la place a perdre
  const flammeCss = m => `linear-gradient(100deg,${FLAMME.haut} 4%,${FLAMME.milieu} ${m}%,${FLAMME.bas} 96%)`;
  const ep = EPREUVE(d.ed.epreuve).toUpperCase();
  const lieu = d.ed.lieu === 'salle' ? 'en salle' : 'en plein air';
  const titre = `${d.ed.titre || 'Championnat'}`.toUpperCase();
  const compte = d.jours === 0 ? 'AUJOURD’HUI' : d.jours === 1 ? 'DEMAIN' : `J−${d.jours}`;
  const rangs = Math.ceil(d.places / d.parCourse);
  const cases = Array.from({ length: d.places }, (_, i) =>
    `<div class="c" data-i="${i}"><span>${(i % d.parCourse) + 1}</span></div>`).join('');

  const ligneToi = d.premierPalier
    ? `La ${d.places}<sup>e</sup> place se joue au tout premier palier.`
    : `Chaque duel gagné te rapproche de la ${d.places}<sup>e</sup> place.`;

  return `<!doctype html><meta charset="utf-8"><style>
  ${enTetePolices()}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${w}px;height:${h}px;overflow:hidden}
  body{position:relative;background:${NUIT};color:${ENCRE.vif};
       font:500 16px/1.2 Outfit,"Helvetica Neue",Arial,sans-serif}
  .fond{position:absolute;inset:0;background-image:radial-gradient(ellipse 88% 62% at 50% 40%,
        ${HALO.coeur} 0%,${HALO.bord} 46%,${NUIT} 100%)}
  .lueur{position:absolute;left:50%;top:${story ? 24 : 22}%;width:${w * 1.1}px;height:${w * 1.1}px;
         transform:translate(-50%,-50%);border-radius:50%;
         background:radial-gradient(circle,rgba(247,160,60,.20) 0%,rgba(247,160,60,0) 62%)}
  .pile{position:absolute;inset:${U(110)}px ${U(76)}px ${U(96)}px;display:flex;
        flex-direction:column;align-items:center;text-align:center}
  .kicker{font-weight:700;font-size:${U(30)}px;letter-spacing:.34em;text-indent:.34em;
          color:${ENCRE.kicker}}
  .compte{font-weight:900;font-size:${U(story ? 300 : 250)}px;line-height:.95;letter-spacing:-.03em;
          background:${flammeCss(48)};-webkit-background-clip:text;background-clip:text;
          color:transparent;margin-top:${U(story ? 40 : 18)}px;white-space:nowrap}
  .quand{font-size:${U(40)}px;color:${ENCRE.sous};margin-top:${U(10)}px}
  .quand b{color:${ENCRE.vif};font-weight:700}
  .minuterie{font-family:'Space Mono',Menlo,monospace;font-weight:700;font-size:${U(46)}px;
             letter-spacing:.06em;color:${ENCRE.vif};margin-top:${U(20)}px}
  .minuterie i{font-style:normal;color:${ENCRE.doux};font-size:.6em;margin:0 .25em 0 .1em}
  .epreuve{margin-top:${U(story ? 70 : 38)}px;display:flex;flex-direction:column;align-items:center}
  .etiquette{font-weight:700;font-size:${U(26)}px;letter-spacing:.34em;text-indent:.34em;
             color:${ENCRE.etiquette};margin-bottom:${U(18)}px}
  .pastille{background:${flammeCss(50)};color:${ENCRE.surPastille};border-radius:${U(26)}px;
            padding:${U(10)}px ${U(56)}px ${U(14)}px;font-weight:900;font-size:${U(150)}px;
            line-height:1;letter-spacing:-.02em;white-space:nowrap}
  .lieu{font-size:${U(34)}px;color:${ENCRE.sous};margin-top:${U(16)}px}
  .grille{margin-top:${U(story ? 76 : 40)}px;display:grid;
          grid-template-columns:repeat(${d.parCourse},1fr);gap:${U(12)}px;width:${U(story ? 760 : 700)}px}
  .c{aspect-ratio:1/1;border-radius:${U(12)}px;border:2px solid ${ENCRE.filet};
     display:flex;align-items:center;justify-content:center;
     font-family:'Space Mono',Menlo,monospace;font-weight:700;font-size:${U(24)}px;color:${ENCRE.doux}}
  .c.pris{background:rgba(247,160,60,.16);border-color:rgba(247,160,60,.55);color:${FLAMME.haut}}
  .c.toi{border:${U(4)}px solid ${FLAMME.haut};color:${ENCRE.vif};background:transparent}
  .toi-texte{margin-top:${U(30)}px}
  .toi-titre{font-weight:900;font-size:${U(64)}px;color:${ENCRE.vif};letter-spacing:-.01em}
  .toi-titre em{font-style:normal;background:${flammeCss(48)};-webkit-background-clip:text;
                background-clip:text;color:transparent}
  .toi-sous{font-size:${U(34)}px;color:${ENCRE.sous};margin-top:${U(10)}px}
  .toi-sous sup{font-size:.6em}
  .pied{margin-top:auto;display:flex;flex-direction:column;align-items:center;gap:${U(18)}px}
  .cloture{font-size:${U(34)}px;color:${ENCRE.vif};font-weight:700}
  .cloture span{color:${ENCRE.doux};font-weight:500}
  .site{background:${flammeCss(50)};color:${ENCRE.surPastille};font-weight:700;
        font-size:${U(32)}px;padding:${U(12)}px ${U(36)}px;border-radius:999px;letter-spacing:.02em}
  </style>
  <div class="fond"></div><div class="lueur" id="lueur"></div>
  <div class="pile">
    <div class="kicker" id="kicker">${echappe(titre)}</div>
    <div class="compte" id="compte">${echappe(compte)}</div>
    <div class="quand" id="quand">${echappe(jourLong(d.premier.at))} · <b>${echappe(heureFr(d.premier.at))}</b></div>
    <div class="minuterie" id="minuterie"></div>
    <div class="epreuve" id="epreuve">
      <div class="etiquette">L’ÉPREUVE RETENUE</div>
      <div class="pastille" id="pastille">${echappe(ep)}</div>
      <div class="lieu">${echappe(lieu)} · ${d.places} places · un seul titre</div>
    </div>
    <div class="grille" id="grille">${cases}</div>
    <div class="toi-texte" id="toi">
      <div class="toi-titre">Et si la dernière, <em>c’était toi&nbsp;?</em></div>
      <div class="toi-sous">${ligneToi}</div>
    </div>
    <div class="pied" id="pied">
      <div class="cloture">Qualifs closes le ${echappe(jourLong(d.ed.cloture))} <span>· ${echappe(heureFr(d.ed.cloture))}</span></div>
      <div class="cloture"><span>Duels sur le ${echappe(EPREUVE(d.ed.epreuve))} · onglet DÉFI</span></div>
      <div class="site">${SITE}</div>
    </div>
  </div>
  <script>
  const DEPART = ${d.maintenant}, CIBLE = ${d.premier.at}, N = ${d.places};
  const $ = id => document.getElementById(id);
  const cases = [...document.querySelectorAll('.c')];
  const borne = x => Math.max(0, Math.min(1, x));
  const entre = (t, a, b) => borne((t - a) / (b - a));
  const sortie = x => 1 - Math.pow(1 - x, 3);
  const rebond = x => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const deux = n => String(n).padStart(2, '0');
  function montre(el, x, dy = 40) {
    const e = sortie(x);
    el.style.opacity = e; el.style.transform = 'translateY(' + ((1 - e) * dy) + 'px)';
  }
  // Un battement de coeur : deux coups rapproches, puis un silence.
  function battement(t) {
    const p = (t % 0.95) / 0.95;
    const coup = c => Math.exp(-Math.pow((p - c) / 0.045, 2));
    return coup(0.08) + 0.6 * coup(0.30);
  }
  window.poser = function (t) {
    montre($('kicker'), entre(t, 0.1, 0.7), 24);
    // LE DECOMPTE TOMBE, puis bat.
    const s = entre(t, 0.35, 1.05);
    const b = t > 1.05 ? battement(t - 1.05) : 0;
    $('compte').style.opacity = sortie(s);
    $('compte').style.transform = 'scale(' + ((s < 1 ? 1.7 - 0.7 * rebond(s) : 1) + 0.05 * b) + ')';
    $('lueur').style.opacity = 0.55 + 0.45 * b;
    montre($('quand'), entre(t, 0.95, 1.45), 20);
    montre($('minuterie'), entre(t, 1.15, 1.65), 20);
    // La minuterie tourne vraiment : chaque seconde de video en est une.
    const r = Math.max(0, Math.floor((CIBLE - DEPART) / 1000 - t));
    const j = Math.floor(r / 86400), hh = Math.floor(r % 86400 / 3600),
          mm = Math.floor(r % 3600 / 60), ss = r % 60;
    $('minuterie').innerHTML = j + '<i>J</i>' + deux(hh) + '<i>H</i>' + deux(mm) + '<i>MIN</i>' + deux(ss) + '<i>S</i>';
    // L'EPREUVE : la pastille s'ouvre de gauche a droite.
    const e = entre(t, 1.7, 2.5);
    montre($('epreuve'), entre(t, 1.6, 2.0), 16);
    $('pastille').style.clipPath = 'inset(0 ' + (100 - 100 * sortie(e)) + '% 0 0 round 26px)';
    // LA GRILLE se remplit, couloir par couloir. La derniere reste vide.
    montre($('grille'), entre(t, 2.7, 3.0), 20);
    cases.forEach((c, i) => {
      const toi = i === N - 1;
      const x = entre(t, 2.9 + i * 0.05, 3.1 + i * 0.05);
      c.classList.toggle('pris', !toi && x > 0.5);
      c.classList.toggle('toi', toi && t > 2.9 + i * 0.05);
      c.style.transform = 'scale(' + (0.6 + 0.4 * rebond(x)) + ')';
      c.style.opacity = toi ? (t > 2.9 + i * 0.05 ? 0.35 + 0.65 * Math.abs(Math.sin((t - 4.5) * 3.4)) : 0) : x;
      if (toi) c.firstElementChild.textContent = t > 4.6 ? '?' : String(((N - 1) % 8) + 1);
    });
    montre($('toi'), entre(t, 4.7, 5.3), 26);
    montre($('pied'), entre(t, 5.6, 6.3), 26);
  };
  </script>`;
}

/* ------------------------------------------------- Chrome, image par image */

function attendreAdresse(proc) {
  return new Promise((ok, ko) => {
    let tampon = '';
    const fin = setTimeout(() => ko(new Error('Chrome muet')), 20000);
    proc.stderr.on('data', b => {
      tampon += b; const m = /ws:\/\/[^\s]+/.exec(tampon);
      if (m) { clearTimeout(fin); ok(m[0]); }
    });
  });
}

async function filmer({ html, w, h, dossier, chrome }) {
  const atelier = fs.mkdtempSync(path.join(os.tmpdir(), 'tension-'));
  const fichier = path.join(atelier, 'page.html');
  fs.writeFileSync(fichier, html);
  const images = path.join(atelier, 'images');
  fs.mkdirSync(images);
  const proc = spawn(chrome, ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
    '--force-color-profile=srgb', '--font-render-hinting=none', '--disable-lcd-text',
    `--user-data-dir=${path.join(atelier, 'profil')}`, '--remote-debugging-port=0', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  try {
    const ws = new WebSocket(await attendreAdresse(proc));
    await new Promise(ok => ws.addEventListener('open', ok, { once: true }));
    let n = 0; const att = new Map(); const guets = [];
    ws.addEventListener('message', ev => {
      const m = JSON.parse(ev.data);
      if (m.id && att.has(m.id)) { const a = att.get(m.id); att.delete(m.id); m.error ? a.ko(new Error(m.error.message)) : a.ok(m.result); }
      else if (m.method) for (let i = guets.length - 1; i >= 0; i--) if (guets[i].q === m.method) guets.splice(i, 1)[0].ok();
    });
    const env = (method, params = {}, sessionId) => new Promise((ok, ko) => {
      const id = ++n; att.set(id, { ok, ko });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
    const { targetId } = await env('Target.createTarget', { url: 'about:blank' });
    const { sessionId: s } = await env('Target.attachToTarget', { targetId, flatten: true });
    await env('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false }, s);
    await env('Page.enable', {}, s);
    const charge = new Promise(ok => guets.push({ q: 'Page.loadEventFired', ok }));
    await env('Page.navigate', { url: `file://${fichier}` }, s);
    await charge;
    await env('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true }, s);
    const total = DUREE * IPS;
    for (let i = 0; i < total; i++) {
      await env('Runtime.evaluate', { expression: `poser(${i / IPS})` }, s);
      const { data } = await env('Page.captureScreenshot', { format: 'png' }, s);
      fs.writeFileSync(path.join(images, `${String(i).padStart(4, '0')}.png`), Buffer.from(data, 'base64'));
    }
    ws.close();
  } finally { proc.kill(); }
  return { images, total: DUREE * IPS };
}

/* ------------------------------------------------------------------ l'outil */

const args = lireArgs(process.argv.slice(2));
const d = await lire(args);
const chrome = trouverChrome();
const dossier = path.join(RACINE, 'communication/championnat', d.id, 'tension');
fs.mkdirSync(dossier, { recursive: true });

for (const f of FORMATS) {
  const { images, total } = await filmer({ html: page(d, f), ...f, dossier, chrome });
  const mp4 = path.join(dossier, `tension-${f.cle}.mp4`);
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(IPS),
    '-i', path.join(images, '%04d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
    '-crf', '16', '-preset', 'slow', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error('ffmpeg a échoué');
  fs.copyFileSync(path.join(images, `${String(total - 1).padStart(4, '0')}.png`),
                  path.join(dossier, `tension-${f.cle}.png`));
  console.log(path.relative(RACINE, mp4));
}

console.log(`\n${d.ed.titre} — ${EPREUVE(d.ed.epreuve)}, édition ${d.id}.`);
console.log(`Décompte : J−${d.jours} (instant ${new Date(d.maintenant).toISOString()}).`);
console.log(`${d.places} places, ${d.candidats} candidats, dernière place au premier palier : ${d.premierPalier ? 'oui' : 'non'}.`);
