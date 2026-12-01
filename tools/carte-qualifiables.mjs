/* ===========================================================================
   LA CARTE DES QUALIFIABLES — qui serait au départ si la sélection
   tombait maintenant
   ---------------------------------------------------------------------------
   Le championnat a ses places (32 pour un 60 m), et la liste de ceux qui les
   tiennent bouge jusqu'à la clôture. Cette carte la photographie : les
   retenus, les premiers qui attendent derrière la ligne, l'heure où tout se
   fige.

   TOUT VIENT DE L'API, AU MOMENT DU RENDU. La même route que la feuille des
   qualifiables du jeu (`/champ/qualifiables`), donc la même liste : aucune
   règle de sélection n'est recopiée ici.

   LES NOMS SONT DES PSEUDOS DE JOUEURS. La charte interdit d'en publier un
   sans son accord, capture de classement comprise (§5.4). La carte se
   fabrique ; la poster suppose d'avoir l'accord de chacun des noms qu'elle
   montre. `--sans-noms` sort la même carte avec les rangs et l'effectif
   seulement.

     node tools/carte-qualifiables.mjs                      (le prochain championnat de France)
     node tools/carte-qualifiables.mjs --edition 8FSNUVQP
     node tools/carte-qualifiables.mjs --suivants 8         (premiers non retenus affichés)
     node tools/carte-qualifiables.mjs --sans-noms
     node tools/carte-qualifiables.mjs --api http://127.0.0.1:8788

   Sort trois PNG dans communication/championnat/<edition>/ :
     qualifiables-feed.png    1080x1350  Instagram, fil
     qualifiables-story.png   1080x1920  story, Reels, TikTok
     qualifiables-x.png       1600x900   X
   =========================================================================== */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trouverChrome, capturer } from './chrome.mjs';
import { ENCRE, FLAMME, FORMATS, drapeau, echappe, echelle, flamme, fond } from './voix-competition.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '..');
const SITE = 'sprinter-game.com';

function lireArgs(argv) {
  const a = { edition: null, zone: 'FR', suivants: 6, sansNoms: false,
              api: 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev' };
  for (let i = 0; i < argv.length; i++) {
    const v = () => String(argv[++i] || '');
    switch (argv[i]) {
      case '--edition': a.edition = v().trim(); break;
      case '--zone': a.zone = v().toUpperCase().replace(/[^A-Z]/g, ''); break;
      case '--suivants': a.suivants = Math.max(0, Math.min(12, parseInt(v(), 10) || 0)); break;
      case '--sans-noms': a.sansNoms = true; break;
      case '--api': a.api = v().replace(/\/$/, ''); break;
      default:
        console.error(`Argument inconnu : ${argv[i]}`);
        process.exit(1);
    }
  }
  return a;
}
const args = lireArgs(process.argv.slice(2));

async function lire(chemin) {
  const u = args.api + chemin;
  try {
    const res = await fetch(u);
    if (!res.ok) throw new Error(`le serveur répond ${res.status}`);
    const d = await res.json();
    if (d.error) throw new Error(d.error);
    return d;
  } catch (e) {
    console.error(`Impossible de lire ${u} : ${e.message}`);
    process.exit(1);
  }
}

/* ------------------------------------------------------------------ la liste */

// L'édition : celle qu'on donne, sinon la prochaine du pays. Le calendrier ne
// vient que de /champ/prochain ; sans lui, la carte ne dit pas la date.
const prochain = (await lire(`/champ/prochain?zone=${args.zone}`)).edition || null;
const edition = args.edition || prochain?.id;
if (!edition) { console.error(`Aucun championnat annoncé pour ${args.zone}.`); process.exit(1); }
const cal = prochain && prochain.id === edition ? prochain : null;

// Le nom demandé ne sert qu'à placer « moi » : un nom absent rend la liste seule.
const q = await lire(`/champ/qualifiables?name=-carte-&edition=${encodeURIComponent(edition)}`);
if (!q.edition || !q.lignes?.length) { console.error(`Pas de liste pour l'édition ${edition}.`); process.exit(1); }

const retenus = q.lignes.filter(l => l.retenu);
const suivants = q.lignes.filter(l => !l.retenu).slice(0, args.suivants);
const places = q.places || retenus.length;
const effectif = q.moi?.total ?? null;
const epreuve = `${q.epreuve} m`;
const salle = ['60', '200s', '400s'].includes(String(q.epreuve)) ? ' en salle' : '';
const epreuveDite = `${String(q.epreuve).replace(/s$/, '')} m${salle}`;

const PARIS = { timeZone: 'Europe/Paris' };
const jour = t => new Date(t).toLocaleDateString('fr-FR', { ...PARIS, weekday: 'long', day: 'numeric', month: 'long' });
const heure = t => new Date(t).toLocaleTimeString('fr-FR', { ...PARIS, hour: 'numeric', minute: '2-digit' }).replace(':00', ' h').replace(':', ' h ');

/** « samedi 19 et dimanche 20 décembre » — les jours où l'on court. */
function weekend() {
  if (!cal?.calendrier?.length) return null;
  const courses = cal.calendrier.filter(c => c.course);
  const a = new Date(courses[0].at), b = new Date(courses[courses.length - 1].at);
  const j = (d, o) => d.toLocaleDateString('fr-FR', { ...PARIS, ...o });
  if (j(a, { day: 'numeric' }) === j(b, { day: 'numeric' })) return j(a, { weekday: 'long', day: 'numeric', month: 'long' });
  return `${j(a, { weekday: 'long', day: 'numeric' })} et ${j(b, { weekday: 'long', day: 'numeric', month: 'long' })}`;
}
const dates = weekend();
const gele = !!q.gele || (q.cloture && Date.now() >= q.cloture);
const cloture = q.cloture ? `${jour(q.cloture)} à ${heure(q.cloture)}` : null;

const nomDe = l => args.sansNoms ? `Qualifiable n° ${l.rang}` : l.nom;

/* ---------------------------------------------------------------- la maquette */

function page({ w, h }) {
  const horizontal = w > h;
  const k = echelle(w, h);
  // Deux colonnes en hauteur, quatre en largeur : 32 noms tiennent sans scroll.
  const colonnes = horizontal ? 4 : 2;
  const parCol = Math.ceil(retenus.length / colonnes);
  const ligneH = horizontal ? 60 : (h > 1500 ? 54 : 41);
  const police = horizontal ? 34 : (h > 1500 ? 28 : 25);

  const cellule = l => `
    <div class="q${l.doffice ? ' doffice' : ''}">
      <span class="rang">${l.rang}</span>
      <span class="nom">${echappe(nomDe(l))}</span>
      ${l.doffice ? '<span class="etoile" title="qualifié d\'office">★</span>' : ''}
    </div>`;

  const cols = [];
  for (let c = 0; c < colonnes; c++) cols.push(retenus.slice(c * parCol, (c + 1) * parCol));
  const grille = cols.map(c => `<div class="col">${c.map(cellule).join('')}</div>`).join('');

  const attente = suivants.length ? `
    <div class="attente">
      <div class="etiq">Juste derrière la ligne</div>
      <div class="noms">${suivants.map(l =>
        `<span><b>${l.rang}</b> ${echappe(nomDe(l))}</span>`).join('')}</div>
    </div>` : '';

  return `<!doctype html><meta charset="utf-8"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{width:${w}px;height:${h}px;overflow:hidden}
  body{${fond()};
       font:400 16px/1.2 "Helvetica Neue",Helvetica,Arial,"Liberation Sans",sans-serif,"Noto Color Emoji";
       display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;
       padding:${Math.round(60 * k)}px ${Math.round(64 * k)}px ${Math.round(56 * k)}px}
  .kicker{font-family:Menlo,"DejaVu Sans Mono",monospace;font-size:${Math.round(26 * k)}px;
          letter-spacing:.22em;color:${ENCRE.kicker};text-transform:uppercase;white-space:nowrap;
          margin-bottom:${Math.round(16 * k)}px}
  .titre{display:flex;align-items:center;justify-content:center;gap:${Math.round(22 * k)}px;
         margin-bottom:${Math.round(12 * k)}px}
  .titre .d{font-size:${Math.round(72 * k)}px;line-height:1}
  h1{font-size:${Math.round(84 * k)}px;font-weight:700;line-height:1.05;letter-spacing:-.02em;white-space:nowrap;
     background:${flamme(48)};-webkit-background-clip:text;background-clip:text;color:transparent}
  .sous{font-size:${Math.round(30 * k)}px;color:${ENCRE.sous};line-height:1.35;
        max-width:${Math.round(900 * k)}px}
  .sous b{color:${ENCRE.vif};font-weight:700}

  .grille{width:100%;display:flex;gap:${Math.round(28 * k)}px;
          margin:${Math.round((horizontal ? 22 : 30) * k)}px 0 ${Math.round((horizontal ? 16 : 24) * k)}px}
  .col{flex:1 1 0;min-width:0;border-top:1px solid ${ENCRE.filet}}
  .q{display:flex;align-items:center;gap:${Math.round(14 * k)}px;height:${Math.round(ligneH * k)}px;
     padding:0 ${Math.round(8 * k)}px;border-bottom:1px solid ${ENCRE.filet};text-align:left}
  .rang{font-family:Menlo,"DejaVu Sans Mono",monospace;font-size:${Math.round((police - 4) * k)}px;
        color:${ENCRE.rang};flex:0 0 ${Math.round(42 * k)}px;text-align:right}
  .nom{font-size:${Math.round(police * k)}px;font-weight:700;color:${ENCRE.vif};
       flex:1 1 auto;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
  .doffice{background:rgba(251,196,78,.10);box-shadow:inset 3px 0 0 ${FLAMME.milieu}}
  .etoile{color:${FLAMME.haut};font-size:${Math.round(police * k)}px;flex:0 0 auto}

  .attente{width:100%;margin-bottom:${Math.round(14 * k)}px}
  .etiq{font-family:Menlo,"DejaVu Sans Mono",monospace;font-size:${Math.round(20 * k)}px;
        letter-spacing:.24em;text-transform:uppercase;color:${ENCRE.etiquette};
        margin-bottom:${Math.round(10 * k)}px}
  .noms{display:flex;flex-wrap:wrap;justify-content:center;gap:${Math.round(8 * k)}px ${Math.round(26 * k)}px;
        font-size:${Math.round(24 * k)}px;color:${ENCRE.doux}}
  .noms b{font-family:Menlo,"DejaVu Sans Mono",monospace;font-weight:400;color:${ENCRE.rang};
          margin-right:${Math.round(4 * k)}px}

  .regle{font-size:${Math.round(23 * k)}px;color:${ENCRE.etiquette};margin-top:${Math.round(6 * k)}px}
  .pied{margin-top:${Math.round(22 * k)}px;display:inline-block;background:${flamme(50)};
        color:${ENCRE.surPastille};font-weight:700;font-size:${Math.round(32 * k)}px;
        padding:${Math.round(20 * k)}px ${Math.round(46 * k)}px;border-radius:999px}
  </style>
  <div class="kicker">${echappe(q.titre || 'Championnat')} · ${echappe(epreuveDite)}</div>
  <div class="titre"><span class="d">${drapeau(q.zone)}</span>
    <h1>${gele ? `Les ${places} sélectionnés` : `Les ${places} qualifiables`}</h1></div>
  <div class="sous">${gele
      ? 'La sélection est close.'
      : `Liste provisoire${cloture ? `, figée le <b>${echappe(cloture)}</b>` : ''}.`}
    ${dates ? `<br>Courses ${echappe(dates)}.` : ''}</div>

  <div class="grille">${grille}</div>
  ${attente}
  ${retenus.some(l => l.doffice) ? '<div class="regle">★ qualifié d\'office</div>' : ''}
  ${effectif ? `<div class="regle">${places} places pour ${effectif} classés au ${echappe(epreuve)}${q.zoneNom ? ` en ${echappe(q.zoneNom)}` : ''}.</div>` : ''}
  <div class="pied">${SITE}</div>`;
}

/* ------------------------------------------------------------------- le rendu */

const SORTIE = path.join(RACINE, 'communication/championnat', q.edition);
const chrome = trouverChrome();
fs.mkdirSync(SORTIE, { recursive: true });
const suffixe = args.sansNoms ? '-sans-noms' : '';

for (const f of FORMATS) {
  const chemin = path.join(SORTIE, `qualifiables${suffixe}-${f.cle}.png`);
  try {
    await capturer({ html: page(f), w: f.w, h: f.h, sortie: chemin, chrome });
  } catch (e) {
    console.error(`Rendu ${f.cle} : ${e.message}`);
    process.exit(1);
  }
  console.log(`  ${path.relative(RACINE, chemin)}`);
}

console.log(`
${q.titre} · ${epreuveDite} — édition ${q.edition}${gele ? ' (sélection close)' : ''}
${places} places, ${effectif ?? '?'} classés.${cloture ? ` Clôture : ${cloture}.` : ''}
${retenus.map(l => `  ${String(l.rang).padStart(2)}. ${l.nom}${l.doffice ? '  ★ d\'office' : ''}`).join('\n')}
${suivants.length ? `  — derrière la ligne —\n${suivants.map(l => `  ${String(l.rang).padStart(2)}. ${l.nom}`).join('\n')}` : ''}
${args.sansNoms ? '' : `
Ces noms sont des pseudos de joueurs : leur accord se demande AVANT de poster
(charte §5.4). --sans-noms sort la carte avec les rangs seuls.`}
`);
