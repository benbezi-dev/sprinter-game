// LES MUSIQUES DES SIX ETAPES, RETRAVAILLEES (24/12/2026).
//
// L'auteur : « les musiques qui existent deja, tu reprends ca, mais tu mets un
// effet plus travaille. Tu gardes la meme musique, mais tu la travailles. »
//
// CE QUI NE CHANGE PAS : les notes, leur place, leur duree, l'harmonie, le
// tempo. Elles ne sont pas recopiees ici : on lit les reglages de race0 a race3
// dans src/game/sprinter-app.js, et `partition()` deroule la meme boucle que
// `fabriquerCourse`. Aucune note ajoutee, aucun roulement, aucune cymbale.
//
// CE QUI CHANGE : le son de chaque piste (voix desaccordees, filtres, sature,
// grave), l'espace (reverberation a la taille du stade, echo en rythme), la
// stereo, la respiration avec la grosse caisse, et une ouverture lente sur
// seize mesures au lieu de quatre mesures identiques en boucle.
//
//   node tools/musique/etapes.mjs <dossier> [niveau...]     (WAV 48 kHz, 24 bits)
//   node tools/musique/etapes.mjs <dossier> --pistes        (en plus : chaque piste seule)
//
// HURDLERS ET JUMPER (meme jour) : meme travail sur h_race0-3 et s_race0-3, qui sortent de `fabriquerHaies`. Leurs
// niveaux s'appellent h1-scolaire a h6-zeze et j1-scolaire a j6-zeze (`--jeu hurdlers`, `--jeu jumper` : les six).
//   --mains : Jumper avec les mains du public. Ses reglages les decrivent (`claps`), mais la boucle qui les joue est
//   dans `fabriquerCourse` et non dans `fabriquerHaies` : le jeu ne les a jamais fait entendre. Sans l'option, elles
//   restent donc absentes, comme dans le jeu.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Audio_, tampon } from './moteur.mjs';

export const SR = 48000;
const TAU = Math.PI * 2;
const MESURES = 16;

// ------------------------------------------------------------ la partition
const MOTEUR = fileURLToPath(new URL('../../src/game/sprinter-app.js', import.meta.url));
let source = null;
/** Les reglages d'une musique de course, lus dans le code du jeu. */
export function reglagesDuJeu(nom) {
  source = source || fs.readFileSync(MOTEUR, 'utf8');
  if (/^[hs]_/.test(nom)) return haiesDuJeu().tables[nom];
  const m = source.match(new RegExp(`this\\.buf\\.${nom} = yield\\* this\\.fabriquerCourse\\((\\{[\\s\\S]*?\\n {6}\\})\\)`));
  if (!m) throw new Error(`${nom} introuvable dans sprinter-app.js`);
  return Function('MIN', 'MAJ', 'AUG', 'DIM', `return (${m[1]});`)([0, 3, 7], [0, 4, 7], [0, 4, 8], [0, 3, 6]);
}

/** Hurdlers et Jumper : les tables et la fabrique du jeu elles-memes, decoupees dans son code. */
let haies = null;
function haiesDuJeu() {
  if (haies) return haies;
  source = source || fs.readFileSync(MOTEUR, 'utf8');
  const bout = (a, b) => { const i = source.indexOf(a), j = source.indexOf(b, i); if (i < 0 || j < 0) throw new Error('introuvable dans sprinter-app.js : ' + a); return source.slice(i, j); };
  return haies = Function('Audio_', 'TAU', `${bout('  const SUS2 =', '  const MUSIQUES_HAIES')}${bout('  const MUSIQUES_HAIES', '  // LES MORCEAUX DE JUMPER')}
    ${bout('  const m7 =', '  /** Mener une fabrique')}
    const A = { __proto__: Audio_, *normaliser(d) { return this.norm(d); }, ${bout('    *fabriquerHaies(cfg)', '    /**\n     * DES MAINS')} ${bout('    envol(d, t0', '    build()')} };
    return { tables: { ...MUSIQUES_HAIES, ...MUSIQUES_SAUTS }, A };`)(Audio_, TAU);
}

/** La boucle de `fabriquerHaies`, en liste de notes. `envol` : la frequence est [depart, arrivee]. */
export function partitionHaies(cfg, mains = false) {
  const F = (s, o) => Audio_.semi(s + cfg.cle, o), n = [], croche = i => (i + (i % 2 ? cfg.swing : 0)) / 2;
  cfg.prog.forEach(([root, acc], b) => {
    const t = b * 4, haut = acc[acc.length - 1];
    for (const x of cfg.kick) n.push(['kick', t + x, 0, 0, 1]);
    for (const x of cfg.snare) n.push(['snare', t + x, 0, 0, 1]);
    if (mains) for (const x of cfg.claps || []) n.push(['mains', t + x, 0, 0, cfg.clapAmp || 1]);
    for (let i = 0; i < cfg.hats; i++) {
      const k = cfg.hats === 8 ? i % 2 * 2 : i % 4;
      n.push(['hat', t + (cfg.hats === 8 ? croche(i) : i * 4 / cfg.hats), 0, 0, k === 2 ? 1 : k ? 0.5 : 0.75]);
    }
    cfg.bassPat.forEach((st, i) => { if (st !== null) n.push(['bass', t + croche(i), 0.42, F(root + st, 2), cfg.bassAmp]); });
    for (const a of acc) n.push(['pad', t, 4 * 0.96, F(root + a, 3), cfg.padAmp]);
    for (let i = 0; i < cfg.arp; i++)
      n.push(['arp', t + (cfg.arp === 8 ? croche(i) : i * 4 / cfg.arp), 4 / cfg.arp * 0.6, F(root + acc[cfg.motif[i % cfg.motif.length] % acc.length], cfg.arpOct), cfg.arpAmp]);
    if (cfg.envol) n.push(['envol', t + 3, 0.9, [F(root + haut, 3), F(root + haut, 5)], cfg.envol]);
    if (cfg.drone > 0) n.push(['drone', t, 4 * 0.99, F(root, 1), cfg.drone]);
  });
  return n;
}

/** La boucle de `fabriquerCourse`, en liste de notes : [piste, temps, duree (en temps), frequence, force]. */
export function partition(cfg) {
  const F = (s, o) => Audio_.semi(s, o), n = [];
  cfg.prog.forEach(([root, tri], b) => {
    const t = b * 4;
    for (const x of cfg.kick) n.push(['kick', t + x, 0, 0, 1]);
    for (const x of cfg.snare) n.push(['snare', t + x, 0, 0, 1]);
    for (let i = 0; i < cfg.hats; i++) n.push(['hat', t + i * 4 / cfg.hats, 0, 0, 1]);
    const bl = 4 / cfg.bassDiv;
    for (let i = 0; i < cfg.bassDiv; i++)
      n.push(['bass', t + i * bl, bl * 0.92, F(root + cfg.bassPat[i % cfg.bassPat.length], 2), cfg.bassAmp]);
    for (const s of tri) n.push(['pad', t, 4 * 0.94, F(root + s, 3), cfg.padAmp]);
    if (cfg.drone > 0) {
      n.push(['drone', t, 4 * 0.99, F(cfg.droneSemi, 1), cfg.drone]);
      n.push(['drone', t, 4 * 0.99, F(cfg.droneSemi + 0.14, 1), cfg.drone * 0.7]);
    }
    for (let i = 0; i < cfg.arp; i++)
      n.push(['arp', t + i * 4 / cfg.arp, 4 / cfg.arp * 0.55, F(root + tri[i % tri.length], 5), cfg.arpAmp]);
    if (cfg.stab) n.push(['stab', t + 3.5, 0.45, F(root + (cfg.stabSemi ?? 6), 4), cfg.stab]);
  });
  return n;
}

/** La musique d'aujourd'hui, telle que le jeu la fabrique (mono, quatre mesures) : pour comparer. */
export function ancienne(cfg) {
  if (cfg.motif) {   // Hurdlers, Jumper : la fabrique du jeu, telle quelle
    const { A } = haiesDuJeu();
    const g = Object.assign(Object.create(A), { ctx: { sampleRate: SR, createBuffer: (_, n) => tampon(n / SR, SR) } }).fabriquerHaies(cfg);
    let x = g.next(); while (!x.done) x = g.next();
    return x.value.getChannelData(0);
  }
  const beat = 60 / cfg.bpm, d = tampon(beat * 16, SR);
  const SON = { bass: ['saw', 5], pad: ['tri', 1.1], drone: ['sin', 0.22], arp: ['pulse', 9], stab: ['saw', 7] };
  for (const [p, t, l, f, a] of partition(cfg)) {
    if (SON[p]) Audio_.tone(d, t * beat, l * beat, f, a, ...SON[p]);
    else Audio_.drum(d, t * beat, { kick: 'k', snare: 's', hat: 'h' }[p]);
  }
  return Audio_.norm(d).getChannelData(0);
}

// ------------------------------------------------------------- les briques
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, x) => a + (b - a) * x;
const dB = x => 10 ** (x / 20);
/** Un hasard qui rend toujours le meme nombre pour les memes clefs : la boucle se referme. */
function hasard(...k) {
  let h = 2166136261;
  for (const c of k.join('/')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function bruit(graine) {
  let s = (hasard(graine) * 4294967295) | 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 2147483648 - 1; };
}
class Piste { constructor(n) { this.g = new Float32Array(n); this.d = new Float32Array(n); } }

/** Filtre a etats (passe-bas, bande, haut), stable meme quand la coupure bouge vite. */
class Filtre {
  constructor() { this.x = 0; this.y = 0; this.regler(1000, 0.7); }
  regler(fc, q) {
    const g = Math.tan(Math.PI * clamp(fc, 20, SR * 0.45) / SR);
    this.k = 1 / q; this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2;
  }
  pas(v) {
    const v3 = v - this.y, v1 = this.a1 * this.x + this.a2 * v3, v2 = this.y + this.a2 * this.x + this.a3 * v3;
    this.x = 2 * v1 - this.x; this.y = 2 * v2 - this.y;
    this.bande = v1; this.bas = v2; this.haut = v - this.k * v1 - v2;
    return v2;
  }
}
/** L'angle d'une onde en dents de scie, arrondi : sans cela, l'aigu se replie en faux sons. */
function coin(p, dt) {
  if (p < dt) { p /= dt; return p + p - p * p - 1; }
  if (p > 1 - dt) { p = (p - 1) / dt; return p * p + p + p + 1; }
  return 0;
}
const scie = (p, dt) => 2 * p - 1 - coin(p, dt);
const creneau = (p, dt, l) => { const q = p + l >= 1 ? p + l - 1 : p + l; return scie(p, dt) - scie(q, dt); };

/**
 * Une note : plusieurs voix desaccordees et etalees en stereo, un filtre qui
 * s'ouvre et se referme, une enveloppe.
 *   onde    'scie' | 'creneau' | 'sinus' | 'triangle'
 *   voix, ecart (centiemes de demi-ton), large (0 a 1), place (-1 a 1)
 *   coupe   [au depart, au plus fort, a la fin] en Hz ; montee et chute du filtre en s ; q
 *   env     [attaque, chute, tenue 0-1, relache] en s
 */
function note(p, i0, duree, f, o, amp, clef) {
  const V = o.voix || 1, [att, chu, ten, rel] = o.env, tot = duree + rel;
  const n = Math.min((tot * SR) | 0, p.g.length - i0);
  const ph = [], dt = [], gg = [], gd = [];
  for (let v = 0; v < V; v++) {
    const x = V > 1 ? v / (V - 1) * 2 - 1 : 0;
    ph.push(V > 1 ? hasard(clef, v) : 0);
    dt.push(f * 2 ** (x * (o.ecart || 0) / 1200) / SR);
    const pan = clamp((o.place || 0) + x * (o.large || 0) * (v % 2 ? -1 : 1), -1, 1), a = (pan + 1) * Math.PI / 4;
    gg.push(Math.cos(a) / Math.sqrt(V)); gd.push(Math.sin(a) / Math.sqrt(V));
  }
  const fg = new Filtre(), fd = new Filtre(), c = o.coupe, [cm, cc] = o.temps || [0.004, 0.15];
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    if (c && i % 8 === 0) {
      const e = t < cm ? t / cm : Math.exp(-(t - cm) / cc);
      const fc = (t < cm ? lerp(c[0], c[1], e) : lerp(c[2], c[1], e)) * (o.ouvert || 1);
      fg.regler(fc, o.q || 0.8); fd.k = fg.k; fd.a1 = fg.a1; fd.a2 = fg.a2; fd.a3 = fg.a3;
    }
    let g = 0, d = 0;
    for (let v = 0; v < V; v++) {
      let q = ph[v] += dt[v]; if (q >= 1) q = ph[v] = q - 1;
      const s = o.onde === 'scie' ? scie(q, dt[v]) : o.onde === 'creneau' ? creneau(q, dt[v], o.largeur || 0.25)
        : o.onde === 'triangle' ? 4 * Math.abs(q - 0.5) - 1 : Math.sin(TAU * q);
      g += s * gg[v]; d += s * gd[v];
    }
    if (c) { g = fg.pas(g); d = fd.pas(d); }
    let e = t < att ? t / att : ten + (1 - ten) * Math.exp(-(t - att) / chu);
    if (t > duree) { const r = (t - duree) / rel; e *= (1 - r) * (1 - r); }
    p.g[i0 + i] += g * e * amp; p.d[i0 + i] += d * e * amp;
  }
}

function grosseCaisse(p, i0, o, amp) {
  const n = Math.min((0.34 * SR) | 0, p.g.length - i0), b = bruit('kick'), h = new Filtre(); h.regler(2500, 0.7);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (o.bas + (o.haut - o.bas) * Math.exp(-t / 0.018) + 40 * Math.exp(-t / 0.06)) / SR;
    h.pas(b());
    let s = Math.sin(TAU * ph) * Math.exp(-Math.max(0, t - 0.02) / o.long) + h.haut * 0.5 * o.clic * Math.exp(-t / 0.0022);
    s = Math.tanh(s * o.sature) / Math.tanh(o.sature);
    if (i < 24) s *= i / 24;
    const fin = n - i; if (fin < 480) s *= fin / 480;
    p.g[i0 + i] += s * amp; p.d[i0 + i] += s * amp;
  }
}

function caisseClaire(p, i0, o, amp, clef) {
  const n = Math.min((0.4 * SR) | 0, p.g.length - i0), bg = bruit(clef + 'g'), bd = bruit(clef + 'd');
  const fg = new Filtre(), fd = new Filtre(); fg.regler(o.bruit, 0.6); fd.regler(o.bruit * 1.04, 0.6);
  const cg = new Filtre(), cd = new Filtre(); cg.regler(1350, 1.5); cd.regler(1500, 1.5);
  let a = 0, c = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    a += (o.corps + 90 * Math.exp(-t / 0.012)) / SR; c += (o.corps * 1.62 + 60 * Math.exp(-t / 0.01)) / SR;
    const corps = (Math.sin(TAU * a) * Math.exp(-t / 0.07) + 0.45 * Math.sin(TAU * c) * Math.exp(-t / 0.04)) * 0.75;
    const ng = bg(), nd = bd(); fg.pas(ng); fd.pas(nd);
    const queue = Math.exp(-t / o.long);
    // les mains : trois coups serres, puis la salle
    let m = 0;
    if (o.mains) for (const x of [0, 0.011, 0.021]) if (t >= x) m = Math.max(m, Math.exp(-(t - x) / (x === 0.021 ? 0.055 : 0.0045)));
    cg.pas(ng); cd.pas(nd);
    let g = corps + fg.bande * 0.9 * queue + cg.bande * o.mains * m, d = corps + fd.bande * 0.9 * queue + cd.bande * o.mains * m;
    const e = (i < 12 ? i / 12 : 1) * (n - i < 960 ? (n - i) / 960 : 1);
    p.g[i0 + i] += Math.tanh(g * 1.4) * 0.72 * e * amp; p.d[i0 + i] += Math.tanh(d * 1.4) * 0.72 * e * amp;
  }
}

function charleston(p, i0, amp, place, clef) {
  const n = Math.min((0.07 * SR) | 0, p.g.length - i0), b = bruit(clef), h = new Filtre(), l = new Filtre();
  h.regler(6500, 0.7); l.regler(11000, 0.7);
  const a = (place + 1) * Math.PI / 4;
  for (let i = 0; i < n; i++) {
    h.pas(b()); const s = l.pas(h.haut) * Math.exp(-i / SR / 0.016) * (i < 8 ? i / 8 : 1) * (n - i < 400 ? (n - i) / 400 : 1) * amp;
    p.g[i0 + i] += s * Math.cos(a); p.d[i0 + i] += s * Math.sin(a);
  }
}

/** L'envol de Hurdlers et Jumper : le meme glissando, a trois voix, qui s'elargit en montant. */
function glissando(p, i0, duree, [f0, f1], amp) {
  const n = Math.min((duree * SR) | 0, p.g.length - i0), ph = [0, 0.33, 0.67];
  for (let i = 0; i < n; i++) {
    const q = i / n, f = f0 * (f1 / f0) ** q / SR, e = Math.sin(Math.PI * Math.min(1, q * 1.15)) ** 2 * amp, l = 0.25 + 0.6 * q;
    const v = ph.map((x, k) => { ph[k] = x + f * (1 + (k - 1) * 0.004); return Math.sin(TAU * ph[k]) + 0.12 * Math.sin(2 * TAU * ph[k]); });
    p.g[i0 + i] += (v[0] * 0.5 + v[1] * (0.5 + l / 2) * 0.5 + v[2] * (1 - l) * 0.5) * e;
    p.d[i0 + i] += (v[0] * 0.5 + v[2] * (0.5 + l / 2) * 0.5 + v[1] * (1 - l) * 0.5) * e;
  }
}
/** Les mains d'une tribune : quatorze personnes, jamais tout a fait ensemble, de gauche a droite. */
function tribune(p, i0, amp, clef) {
  for (let c = 0; c < 14; c++) {
    const i1 = i0 + Math.round(hasard(clef, c) * 0.022 * SR), b = bruit(clef + c), f = new Filtre();
    f.regler(900 + 1300 * hasard(clef, c, 'f'), 1.6);
    const a = hasard(clef, c, 'p') * Math.PI / 2, v = amp * (0.35 + 0.35 * hasard(clef, c, 'v')), n = Math.min((0.09 * SR) | 0, p.g.length - i1);
    for (let i = 0; i < n; i++) {
      f.pas(b()); const s = f.bande * v * Math.exp(-i / SR / 0.016) * (i < 10 ? i / 10 : 1) * (n - i < 480 ? (n - i) / 480 : 1);
      p.g[i1 + i] += s * Math.cos(a); p.d[i1 + i] += s * Math.sin(a);
    }
  }
}

// ------------------------------------------------------- les effets de piste
function saturer(p, gain, melange) {
  const k = 1 / Math.tanh(gain);
  for (const ch of [p.g, p.d]) for (let i = 0; i < ch.length; i++) ch[i] = lerp(ch[i], Math.tanh(ch[i] * gain) * k, melange);
}
function filtrer(p, type, fc, q = 0.707) {
  for (const ch of [p.g, p.d]) { const f = new Filtre(); f.regler(fc, q); for (let i = 0; i < ch.length; i++) { f.pas(ch[i]); ch[i] = f[type]; } }
}
/** La respiration : tout s'efface un instant sous chaque coup de grosse caisse. */
function creux(n, coups, prof, tau) {
  const g = new Float32Array(n).fill(1), a = (0.004 * SR) | 0;
  for (const c of coups) for (let i = 0; i < tau * 6 * SR && c + i < n; i++) {
    const e = 1 - prof * (i < a ? i / a : Math.exp(-(i - a) / SR / tau));
    if (e < g[c + i]) g[c + i] = e;
  }
  return g;
}
/** L'echo en rythme, d'un cote puis de l'autre. */
function echo(entree, pas, retour, n) {
  const s = new Piste(n), D = Math.round(pas * SR), bg = new Filtre(), bd = new Filtre(), hg = new Filtre(), hd = new Filtre();
  bg.regler(3600, 0.7); bd.regler(3600, 0.7); hg.regler(320, 0.7); hd.regler(320, 0.7);
  for (let i = D; i < n; i++) {
    const m = (entree.g[i - D] + entree.d[i - D]) * 0.5;
    hg.pas(bg.pas(m + s.d[i - D] * retour)); hd.pas(bd.pas(s.g[i - D] * 0.8));
    s.g[i] = hg.haut; s.d[i] = hd.haut;
  }
  return s;
}
/** Le stade : huit lignes a retard croisees ; `rt` = duree de la resonance en s, `taille` 0,5 a 1,6. */
function salle(entree, rt, taille, avant, n) {
  const L = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map(x => Math.round(x * taille));
  const buf = L.map(x => new Float32Array(x)), g = L.map(x => 10 ** (-3 * x / SR / rt)), amort = new Float32Array(8), pos = new Int32Array(8);
  const s = new Piste(n), P = Math.round(avant * SR), hg = new Filtre(), hd = new Filtre(); hg.regler(260, 0.7); hd.regler(260, 0.7);
  const o = new Float32Array(8);
  for (let i = 0; i < n; i++) {
    let xg = 0, xd = 0;
    if (i >= P) { hg.pas(entree.g[i - P]); hd.pas(entree.d[i - P]); xg = hg.haut; xd = hd.haut; }
    let som = 0;
    for (let k = 0; k < 8; k++) { const v = buf[k][pos[k]]; amort[k] += (v - amort[k]) * 0.52; o[k] = amort[k] * g[k]; som += o[k]; }
    som *= 0.25;
    for (let k = 0; k < 8; k++) { buf[k][pos[k]] = o[k] - som + (k % 2 ? xd : xg) * 0.35; if (++pos[k] >= L[k]) pos[k] = 0; }
    s.g[i] = o[0] - o[2] + o[4] - o[6] + 0.3 * (o[1] - o[5]); s.d[i] = o[1] - o[3] + o[5] - o[7] + 0.3 * (o[2] - o[6]);
  }
  return s;
}

// --------------------------------------------------------------- la finition
/** Le volume percu (norme BS.1770, avec ses deux seuils), en LUFS. */
export function lufs(g, d) {
  const K = ch => {
    const y = new Float32Array(ch.length); let a1 = 0, a2 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < ch.length; i++) {
      const w = ch[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2;
      const v = 1.53512485958697 * w - 2.69169618940638 * a1 + 1.19839281085285 * a2; a2 = a1; a1 = w;
      const u = v + 1.99004745483398 * b1 - 0.99007225036621 * b2; y[i] = u - 2 * b1 + b2; b2 = b1; b1 = u;
    }
    return y;
  };
  const kg = K(g), kd = K(d), B = (0.4 * SR) | 0, H = B / 4, z = [];
  for (let i = 0; i + B <= kg.length; i += H) { let s = 0; for (let k = i; k < i + B; k++) s += kg[k] * kg[k] + kd[k] * kd[k]; z.push(s / B); }
  const L = x => -0.691 + 10 * Math.log10(x + 1e-15), moy = t => t.reduce((a, b) => a + b, 0) / Math.max(1, t.length);
  const z1 = z.filter(x => L(x) > -70), seuil = L(moy(z1)) - 10;
  return L(moy(z1.filter(x => L(x) > seuil)));
}
function coller(p, seuil, taux, att, rel) {
  let e = 0; const ka = Math.exp(-1 / att / SR), kr = Math.exp(-1 / rel / SR);
  const det = new Filtre(); det.regler(110, 0.7);   // le grave ne commande pas : sinon tout pompe
  for (let i = 0; i < p.g.length; i++) {
    det.pas((p.g[i] + p.d[i]) * 0.5); const x = Math.abs(det.haut);
    e = x > e ? x + (e - x) * ka : x + (e - x) * kr;
    const d = 20 * Math.log10(e + 1e-9) - seuil, g = d > 0 ? dB(-d * (1 - 1 / taux)) : 1;
    p.g[i] *= g; p.d[i] *= g;
  }
}
/** Le plafond : regarde 3 ms en avance, ne coupe jamais une onde. */
function plafonner(p, max) {
  const n = p.g.length, A = (0.003 * SR) | 0, r = new Float32Array(n), s = new Piste(n), kr = Math.exp(-1 / 0.09 / SR);
  for (let i = 0; i < n; i++) {
    // la crete entre deux echantillons, estimee au milieu
    const c = ch => { const a = ch[i - 1] || 0, b = ch[i], c1 = ch[i + 1] || 0, z = ch[i - 2] || 0; return Math.max(Math.abs(b), Math.abs((9 * (a + b) - z - c1) / 16)); };
    r[i] = Math.min(1, max / Math.max(c(p.g), c(p.d), 1e-9));
  }
  const min = new Float32Array(n), file = []; let tete = 0;
  for (let i = 0; i < n + A; i++) {
    if (i < n) { while (file.length > tete && r[file[file.length - 1]] >= r[i]) file.pop(); file.push(i); }
    const k = i - A; if (k < 0) continue;
    while (file[tete] < k) tete++;
    min[k] = r[file[tete]];
  }
  let som = 0, rel = 1; const lis = new Float32Array(n);
  for (let i = 0; i < n; i++) { rel = min[i] < rel ? min[i] : min[i] + (rel - min[i]) * kr; lis[i] = rel; }
  for (let i = 0; i < n; i++) {
    som += lis[i]; if (i >= A) som -= lis[i - A];
    const g = som / Math.min(i + 1, A); s.g[i] = p.g[i] * Math.min(g, 1); s.d[i] = p.d[i] * Math.min(g, 1);
  }
  return s;
}

// --------------------------------------------------------------- les niveaux
// Les trois premieres etapes jouent la meme musique dans le jeu. Elles la
// gardent, mais le son grandit avec le stade : deux rangs de bancs, trois, puis
// quatre avec un toit (TRIBUNE_ETAPE, sprinter-app.js).
const COMMUN = {
  mix: { kick: 0.55, snare: 0.88, hat: 0.46, bass: 0.34, sub: 0.20, pad: 0.46, arp: 1.08, drone: 0.15, stab: 0.52, salle: 0.8, echo: 0.6 },
  kick: { bas: 47, haut: 210, long: 0.105, clic: 1, sature: 1.7 },
  snare: { corps: 185, bruit: 3200, long: 0.085, mains: 0.8 },
  creux: 0.55, bassSature: 2.2, bassCoupe: 2600, padCoupe: 3000, padVoix: 5, padEcart: 14, arpCoupe: 7600, ouverture: [0.74, 0.85, 0.96, 1.1],
};
// (`mix` d'un niveau : des coefficients, a multiplier par ceux du dessus)
export const NIVEAUX = {
  '1-scolaire': { musique: 'race0', rt: 0.55, taille: 0.55, avant: 0.004, padLarge: 0.5, padVoix: 3,
    mix: { pad: 0.75, sub: 0.8, salle: 0.75, echo: 0.55 }, snare: { mains: 1.3, long: 0.06 }, kick: { long: 0.085, sature: 1.4 }, bassSature: 1.6, bassCoupe: 2000, padCoupe: 2400, creux: 0.4 },
  '2-regional': { musique: 'race0', rt: 0.95, taille: 0.8, avant: 0.010, padLarge: 0.7,
    mix: { pad: 0.9, salle: 0.9, echo: 0.8 }, snare: { mains: 0.9 }, creux: 0.5 },
  '3-national': { musique: 'race0', rt: 1.5, taille: 1.1, avant: 0.018, padLarge: 0.95, padVoix: 7, padEcart: 18,
    mix: { pad: 1.12, sub: 1.1 }, kick: { long: 0.115, sature: 1.9 }, bassSature: 2.5, bassCoupe: 3000, padCoupe: 3600, creux: 0.6 },
  '4-monde': { musique: 'race1', rt: 1.8, taille: 1.25, avant: 0.022, padLarge: 0.95, padVoix: 7, padEcart: 17,
    mix: { pad: 1.1 }, kick: { long: 0.11, sature: 2 }, snare: { corps: 175, mains: 0.7 }, bassSature: 2.8, bassCoupe: 3000, padCoupe: 3600, creux: 0.6 },
  '5-0games': { musique: 'race2', rt: 1.9, taille: 1.35, avant: 0.024, padLarge: 1, padVoix: 7, padEcart: 19,
    mix: { pad: 1.1, hat: 0.75, sub: 0.9 }, kick: { long: 0.09, sature: 2.2, haut: 230 }, snare: { corps: 190, mains: 0.6, long: 0.075 }, bassSature: 3, bassCoupe: 3200, padCoupe: 3800, creux: 0.6 },
  '6-zeze': { musique: 'race3', rt: 2.4, taille: 1.6, avant: 0.03, padLarge: 1, padVoix: 7, padEcart: 24, tournoie: 0.6,
    mix: { pad: 1.15, hat: 0.7, sub: 0.9, drone: 1.15, stab: 1.2, salle: 1.1 }, kick: { long: 0.085, sature: 2.6, haut: 240, bas: 45 }, snare: { corps: 170, mains: 0.5, long: 0.08 }, bassSature: 4, bassCoupe: 3400, padCoupe: 4000, creux: 0.62 },
};

// HURDLERS : la basse carree rebondit, l'arpege en triangle reste pince, l'envol s'entend. JUMPER : plus lent, plus rond,
// un peu funk. Le stade autour (salle, largeur, creux) est celui de l'etape de meme rang dans Sprinter.
const DES_HAIES = { mix: { bass: 1.1, pad: 0.95, arp: 1.05, hat: 1.7 }, timbre: { basse: 'creneau', q: 1.3, chute: 0.16, tenue: 0.4 } };
const DES_SAUTS = { mix: { bass: 1.2, sub: 1.15, pad: 1.05, arp: 1, hat: 2 }, timbre: { basse: 'creneau', q: 2.1, chute: 0.13, tenue: 0.35 }, coupe: 0.8 };
const decliner = (lettre, prefixe, G) => Object.fromEntries(Object.entries(NIVEAUX).map(([nom, N]) => [lettre + nom, {
  ...N, musique: prefixe + N.musique, timbre: G.timbre, bassCoupe: N.bassCoupe && N.bassCoupe * (G.coupe || 1), bassSature: 1 + ((N.bassSature || COMMUN.bassSature) - 1) * 0.7,
  mix: Object.fromEntries(Object.keys(COMMUN.mix).map(k => [k, ((N.mix || {})[k] ?? 1) * (G.mix[k] ?? 1)])),
}]));
export const NIVEAUX_HAIES = decliner('h', 'h_', DES_HAIES), NIVEAUX_SAUTS = decliner('j', 's_', DES_SAUTS);
for (const N of [...Object.values(NIVEAUX_HAIES), ...Object.values(NIVEAUX_SAUTS)]) if (!N.bassCoupe) delete N.bassCoupe;
export const TOUS = { ...NIVEAUX, ...NIVEAUX_HAIES, ...NIVEAUX_SAUTS };

/** Fabriquer un niveau. Rend { g, d, sr, bpm, pistes } : une boucle de seize mesures qui se referme. */
export function fabriquer(nom, cible, garderPistes = false, mains = false) {
  const N = TOUS[nom], T = N.timbre, C = { ...COMMUN, ...N, mix: Object.fromEntries(Object.entries(COMMUN.mix).map(([k, v]) => [k, v * ((N.mix || {})[k] ?? 1)])), kick: { ...COMMUN.kick, ...N.kick }, snare: { ...COMMUN.snare, ...N.snare } };
  const cfg = reglagesDuJeu(N.musique), notes = T ? partitionHaies(cfg, mains) : partition(cfg), beat = 60 / cfg.bpm;
  const boucle = Math.round(MESURES * 4 * beat * SR), n = boucle * 2 + SR;
  // deux tours : on garde le second, qui porte deja les queues du premier
  const P = {}; for (const k of ['kick', 'snare', 'hat', 'bass', 'sub', 'pad', 'arp', 'drone', 'stab', ...(T ? ['envol', 'mains'] : [])]) P[k] = new Piste(n);
  if (T) Object.assign(C.mix, { envol: 0.85, mains: 0.5 });
  const coups = [], cycles = MESURES / cfg.prog.length;
  for (let tour = 0; tour < 2; tour++) for (let c = 0; c < cycles; c++) notes.forEach(([p, t, l, f, a], j) => {
    const x = c * cfg.prog.length * 4 + t, i0 = Math.round((x * beat) * SR) + tour * boucle, clef = `${p}/${c}/${j}`, dur = l * beat;
    // l'ouverture : d'un tour a l'autre le filtre s'ouvre, puis revient dans les deux derniers temps
    const O = C.ouverture, q = x / (MESURES * 4) * O.length, k0 = Math.min(O.length - 1, q | 0), k1 = (k0 + 1) % O.length;
    const ouvert = lerp(O[k0], O[k1], Math.max(0, (q - k0) * 4 - 3));
    if (p === 'kick') { grosseCaisse(P.kick, i0, C.kick, 1); coups.push(i0); }
    else if (p === 'snare') caisseClaire(P.snare, i0, C.snare, t % 1 ? 0.8 : 1, clef);
    else if (p === 'hat') charleston(P.hat, i0, T ? a : t % 1 === 0.5 ? 1 : t % 1 ? 0.5 : 0.75, (j % 2 ? 0.3 : -0.3), clef);
    else if (p === 'envol') glissando(P.envol, i0, dur, f, a / 0.1);
    else if (p === 'mains') tribune(P.mains, i0, a, clef);
    else if (p === 'bass' && T) {
      const v = a / 0.44;
      note(P.bass, i0, dur, f, { onde: T.basse, largeur: 0.5, voix: 2, ecart: 6, large: 0.12, coupe: [350, C.bassCoupe, C.bassCoupe * 0.22], temps: [0.003, 0.09], q: T.q, ouvert, env: [0.003, T.chute, T.tenue, 0.03] }, 0.8 * v, clef);
      note(P.sub, i0, dur, f / 2, { onde: 'sinus', env: [0.006, 0.3, 0.7, 0.03] }, v, clef);
    } else if (p === 'pad' && T) {
      const v = a / 0.09 * Math.sqrt(3 / cfg.prog[0][1].length);
      note(P.pad, i0, dur, f, { onde: 'scie', voix: C.padVoix, ecart: C.padEcart, large: C.padLarge, coupe: [C.padCoupe * 0.3, C.padCoupe * 0.75, C.padCoupe * 0.5], temps: [0.25, 1.2], q: 0.7, ouvert: ouvert * ouvert, env: [0.03, 1.2, 0.7, 0.09] }, 0.42 * v, clef);
      note(P.pad, i0, dur, f, { onde: 'sinus', voix: 2, ecart: 5, large: 0.6, env: [0.01, 1.1, 0.5, 0.08] }, 0.6 * v, clef);
    } else if (p === 'arp' && T) {
      const v = a / 0.115 * (j % 2 ? 0.88 : 1), place = (j % 2 ? 0.36 : -0.36) * (N.padLarge || 0.7);
      const F = { coupe: [1600, C.arpCoupe * 0.8, 1500], temps: [0.002, 0.09], q: 1, ouvert, env: [0.002, 0.11, 0.22, 0.07] };
      note(P.arp, i0, dur, f, { onde: 'triangle', voix: 2, ecart: 8, large: 0.35, place, ...F }, 0.85 * v, clef);
      note(P.arp, i0, dur, f / 2, { onde: 'scie', voix: 3, ecart: 10, large: 0.4, place: place * 0.5, ...F, coupe: [900, C.arpCoupe * 0.5, 1100] }, 0.5 * v, clef + 'b');
    } else if (p === 'bass') {
      const v = a / 0.44;
      note(P.bass, i0, dur, f, { onde: 'scie', voix: 2, ecart: 7, large: 0.12, coupe: [400, C.bassCoupe, C.bassCoupe * 0.3], temps: [0.003, 0.11], q: 1.5, ouvert, env: [0.003, 0.25, 0.55, 0.018] }, v, clef);
      note(P.sub, i0, dur, f / 2, { onde: 'sinus', env: [0.006, 0.4, 0.8, 0.025] }, v, clef);
    } else if (p === 'pad') {
      const v = a / 0.09;
      note(P.pad, i0, dur, f, { onde: 'scie', voix: C.padVoix, ecart: C.padEcart, large: C.padLarge, coupe: [C.padCoupe * 0.4, C.padCoupe, C.padCoupe * 0.7], temps: [0.2, 1.2], q: 0.75, ouvert: ouvert * ouvert, env: [0.02, 1.2, 0.7, 0.09] }, 0.55 * v, clef);
      note(P.pad, i0, dur, f, { onde: 'triangle', env: [0.01, 0.9, 0.5, 0.06] }, 0.45 * v, clef);
    } else if (p === 'arp') {
      const v = a / 0.115 * (t % 1 === 0 ? 1 : 0.84), place = (j % 2 ? 0.38 : -0.38) * (N.padLarge || 0.7);
      const F = { coupe: [2000, C.arpCoupe, 2400], temps: [0.002, 0.08], q: 1.1, ouvert, env: [0.002, 0.09, 0.25, 0.05] };
      note(P.arp, i0, dur, f, { onde: 'creneau', voix: 2, ecart: 9, large: 0.35, place, ...F }, 0.5 * v, clef);
      // le meme dessin, une octave dessous : le corps que l'aigu seul n'a pas
      note(P.arp, i0, dur, f / 2, { onde: 'scie', voix: 3, ecart: 11, large: 0.4, place: place * 0.5, ...F, coupe: [1200, C.arpCoupe * 0.7, 1600] }, 0.62 * v, clef + 'b');
    } else if (p === 'drone') {
      const v = a / 0.15;
      note(P.drone, i0, dur, f, { onde: 'scie', voix: 2, ecart: 4, large: 0.6, coupe: [120, 260, 170], temps: [0.6, 1.5], q: 0.9, env: [0.03, 2, 0.8, 0.12] }, 0.8 * v, clef);
    } else if (p === 'stab') {
      const v = a / 0.17, F = { coupe: [700, 4200, 900], temps: [0.004, 0.09], q: 1, env: [0.002, 0.14, 0.35, 0.09] };
      note(P.stab, i0, dur, f, { onde: 'scie', voix: 7, ecart: 22, large: 0.9, ...F }, 0.7 * v, clef);
      note(P.stab, i0, dur, f / 2, { onde: 'scie', voix: 5, ecart: 16, large: 0.5, ...F }, 0.6 * v, clef + 'b');
    }
  });

  // --- la matiere de chaque piste
  saturer(P.bass, C.bassSature, 0.75); filtrer(P.bass, 'haut', 70);
  saturer(P.sub, 1.3, 0.5); saturer(P.drone, 2, 0.6); filtrer(P.pad, 'haut', 160); filtrer(P.arp, 'haut', 260); filtrer(P.stab, 'haut', 170);
  // le stade des ZEZE tourne : la nappe passe lentement d'un cote a l'autre, deux tours par boucle
  if (C.tournoie) for (let i = 0; i < n; i++) {
    const w = Math.sin(TAU * 2 * i / boucle) * C.tournoie * 0.5, g = P.pad.g[i], d = P.pad.d[i];
    P.pad.g[i] = g * (1 - Math.max(0, w)) + d * Math.max(0, w) * 0.5; P.pad.d[i] = d * (1 + Math.min(0, w)) - g * Math.min(0, w) * 0.5;
  }

  // --- l'espace
  const M = C.mix, envoi = new Piste(n), versEcho = new Piste(n);
  const ENVOI = { snare: 0.5, arp: 0.35, pad: 0.25, stab: 0.7, hat: 0.1, ...(T ? { envol: 0.6, mains: 0.45 } : {}) }, VERS_ECHO = { arp: 0.75, stab: 0.5 };
  for (const [k, v] of Object.entries(VERS_ECHO)) for (let i = 0; i < n; i++) { versEcho.g[i] += P[k].g[i] * M[k] * v; versEcho.d[i] += P[k].d[i] * M[k] * v; }
  P.echo = echo(versEcho, beat * (cfg.swing ? 1 : 0.75), 0.36, n);
  for (const [k, v] of Object.entries(ENVOI)) for (let i = 0; i < n; i++) { envoi.g[i] += P[k].g[i] * M[k] * v; envoi.d[i] += P[k].d[i] * M[k] * v; }
  for (let i = 0; i < n; i++) { envoi.g[i] += P.echo.g[i] * 0.25; envoi.d[i] += P.echo.d[i] * 0.25; }
  P.salle = salle(envoi, C.rt, C.taille, C.avant, n);

  // --- la respiration, puis la somme
  const c1 = creux(n, coups, C.creux, 0.075), c2 = creux(n, coups, C.creux * 0.45, 0.06), c3 = creux(n, coups, Math.min(0.9, C.creux * 1.35), 0.07);
  const RESPIRE = { bass: c1, sub: c3, pad: c1, drone: c3, salle: c2, echo: c2, arp: c2 };
  const mixe = new Piste(n), sorties = {};
  for (const k of Object.keys(P)) {
    const r = RESPIRE[k], m = M[k];
    for (let i = 0; i < n; i++) { const x = m * (r ? r[i] : 1); P[k].g[i] *= x; P[k].d[i] *= x; mixe.g[i] += P[k].g[i]; mixe.d[i] += P[k].d[i]; }
  }
  filtrer(mixe, 'haut', 30);
  coller(mixe, -13, 2, 0.012, 0.14);
  const tour = p => ({ g: p.g.slice(boucle, 2 * boucle), d: p.d.slice(boucle, 2 * boucle) });
  // --- le volume : celui de la musique d'aujourd'hui, ni plus ni moins
  let gain = 1, fini = null;
  for (let k = 0; k < 5; k++) {
    const e = new Piste(n);
    for (let i = 0; i < n; i++) { e.g[i] = Math.tanh(mixe.g[i] * gain * 0.9) / 0.9; e.d[i] = Math.tanh(mixe.d[i] * gain * 0.9) / 0.9; }
    fini = tour(plafonner(e, dB(-1.3)));
    const ecart = cible - lufs(fini.g, fini.d); if (Math.abs(ecart) < 0.05) break; gain *= dB(ecart);
  }
  if (garderPistes) for (const k of Object.keys(P)) sorties[k] = tour(P[k]);
  return { ...fini, sr: SR, bpm: cfg.bpm, boucle, pistes: sorties };
}

/** Le volume de la musique d'aujourd'hui, une fois jouee sur les deux haut-parleurs. */
export function volumeActuel(cfg) {
  const a = ancienne(cfg), x = new Float32Array(a.length * 3); for (let k = 0; k < 3; k++) x.set(a, k * a.length);
  return lufs(x, x);
}

export function ecrire(chemin, g, d) {
  const n = g.length, b = Buffer.alloc(44 + n * 6);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 6, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 6, 28); b.writeUInt16LE(6, 32); b.writeUInt16LE(24, 34); b.write('data', 36); b.writeUInt32LE(n * 6, 40);
  const v = x => Math.round(clamp(x, -1, 1) * 8388607);
  for (let i = 0; i < n; i++) { b.writeIntLE(v(g[i]), 44 + i * 6, 3); b.writeIntLE(v(d[i]), 47 + i * 6, 3); }
  fs.writeFileSync(chemin, b);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), pistes = args.includes('--pistes'), mains = args.includes('--mains'), jeu = args.includes('--jeu') ? args[args.indexOf('--jeu') + 1] : 'sprinter';
  const [dossier, ...noms] = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--jeu');
  const DU_JEU = { sprinter: NIVEAUX, hurdlers: NIVEAUX_HAIES, jumper: NIVEAUX_SAUTS }[jeu];
  if (!DU_JEU) throw new Error('jeu inconnu : ' + jeu);
  if (!dossier) { console.error('usage : node tools/musique/etapes.mjs <dossier> [niveau...] [--pistes]'); process.exit(1); }
  fs.mkdirSync(dossier, { recursive: true });
  for (const nom of noms.length ? noms : Object.keys(DU_JEU)) {
    const cfg = reglagesDuJeu(TOUS[nom].musique), cible = volumeActuel(cfg), r = fabriquer(nom, cible, pistes, mains);
    ecrire(`${dossier}/${nom}.wav`, r.g, r.d);
    const a = ancienne(cfg); ecrire(`${dossier}/avant-${TOUS[nom].musique}.wav`, a, a);
    if (pistes) for (const [k, p] of Object.entries(r.pistes)) ecrire(`${dossier}/${nom}.${k}.wav`, p.g, p.d);
    let c = 0; for (let i = 0; i < r.g.length; i++) c = Math.max(c, Math.abs(r.g[i]), Math.abs(r.d[i]));
    console.log(nom.padEnd(12), `${r.bpm} BPM`, `${(r.g.length / SR).toFixed(3)} s`, `avant ${cible.toFixed(1)} LUFS`, `apres ${lufs(r.g, r.d).toFixed(1)}`, `crete ${(20 * Math.log10(c)).toFixed(1)} dB`);
  }
}
