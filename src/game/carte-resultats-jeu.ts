/* ===========================================================================
   LA CARTE « RÉSULTATS » D'UNE COURSE DE CHAMPIONNAT, DESSINEE DANS LE JEU.

   L'image que le jeu faisait sortir (« L'image du résultat ») avait sa propre
   voix — titre en flamme orange, Outfit, pastille — alors que les cartes
   publiees pour le championnat en ont une autre : fond de nuit a diagonales
   dorees, titres en Oswald dont la seconde ligne est en or, surtitre rouge,
   tableau a filets, jauge des places directes, pied explicatif et SPRINTER en
   or (tools/carte-resultats.mjs, dans sprinter-game-ceremonie). L'organisateur
   veut une seule voix (26/09) : c'est celle des cartes, reproduite ici au
   pinceau, dans le meme format story (1080 x 1920) et avec les memes regles.

   Memes couleurs, memes polices (Oswald, Space Mono, Work Sans). L'accroche
   (titre, surtitre, phrase) est tiree de TOUTE la course par carte-accroche.ts :
   ecart 1er-2e rapporte au chrono, bataille pour la qualification ou pour le
   podium, peloton groupe, faux depart (19/12 : plus de « sans appel » sur une
   course serree).
=========================================================================== */
import { lireLaCourse } from './carte-accroche';

/* Les couleurs des cartes (`:root` de carte-resultats.mjs). */
export const C = {
  fond: '#060913', or: '#F8CD4A', or2: '#C9A43A', texte: '#F1F2F6', gris: '#8E97AE',
  carte: '#0C1324', bord: '#1F2A45', bleu: '#1B2745', rouge: '#E5484D', acc: '#C7CDDB',
};
export const OSWALD = 'Oswald, "Arial Narrow", sans-serif';
export const MONO = '"Space Mono", ui-monospace, monospace';
export const WORK = '"Work Sans", system-ui, sans-serif';

/* Le format story et ses mesures (`V` de carte-resultats.mjs, STORY). */
const L = 1080, H = 1920;

export type LigneCarte = {
  nom: string; ms: number | null;
  /** 'faux_depart' | 'forfait' | 'abandon' pour qui n'a pas de chrono. */
  motif?: string | null;
};

export type Carte = {
  /** 'series' | 'demies' | 'finale'. */
  phase: string;
  numero: number;
  /** L'heure de la course (calendrier de l'edition). */
  quand: number | null;
  /** « Champion de France », pour la finale. */
  titreChampion?: string;
  /** Le drapeau de la zone, pose devant chaque nom (edition nationale). */
  drapeau?: string;
  /** « Championnats de France », pour le bandeau. */
  competition?: string;
  /** « 60 m », dans la pastille du bandeau. */
  epreuve?: string;
  lignes: LigneCarte[];
};

const COURSES: Record<string, number> = { series: 4, demies: 2, finale: 1 };
const DIRECTS: Record<string, number> = { series: 2, demies: 2, finale: 0 };
const PAR_COURSE = 8;
const MOTIF: Record<string, string> = { faux_depart: 'DQ', forfait: 'DNS', abandon: 'DNF' };

export const deux = (n: number) => String(n).padStart(2, '0');
export const chronoTxt = (ms: number, fr: boolean) => {
  const s = (ms / 1000).toFixed(3);
  return fr ? s.replace('.', ',') : s;
};
export function jourHeure(t: number | null, fr: boolean): { jour: string; heure: string } {
  if (t == null) return { jour: '', heure: '' };
  try {
    const lang = fr ? 'fr-FR' : 'en-GB';
    return {
      jour: new Date(t).toLocaleDateString(lang, { weekday: 'long', timeZone: 'Europe/Paris' }),
      heure: new Date(t).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }),
    };
  } catch { return { jour: '', heure: '' }; }
}

/* ------------------------------------------------------------- le fond */

export function peindreFond(ctx: CanvasRenderingContext2D, L = 1080, H = 1920) {
  ctx.fillStyle = C.fond;
  ctx.fillRect(0, 0, L, H);
  // Le halo dore en haut, le bleu de nuit en bas (les deux radial-gradient).
  const halo = (cx: number, cy: number, rx: number, ry: number, couleur: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, couleur);
    g.addColorStop(0.7, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();
  };
  halo(L / 2, H * 0.06, 1000, 620, 'rgba(248,205,74,0.17)');
  halo(L / 2, H * 1.2, 1200, 700, 'rgba(27,39,69,0.55)');
  // Les diagonales : repeating-linear-gradient(-62deg, … 118px, or .035 3px).
  ctx.save();
  ctx.strokeStyle = 'rgba(248,205,74,0.035)';
  ctx.lineWidth = 3;
  const a = (-62 + 90) * Math.PI / 180;
  const dx = Math.cos(a), dy = Math.sin(a);
  const pas = 121 / Math.abs(Math.sin((62) * Math.PI / 180));
  // Les raies montent vers la droite, comme sur les cartes.
  for (let x = -H * 2; x < L + H * 2; x += pas) {
    ctx.beginPath();
    ctx.moveTo(x, H);
    ctx.lineTo(x + dx / dy * H, 0);
    ctx.stroke();
  }
  ctx.restore();
}

/* ------------------------------------------------------- le texte riche */

export function arrondi(ctx: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + l, y, x + l, y + h, r);
  ctx.arcTo(x + l, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + l, y, r);
  ctx.closePath();
}

/* ----------------------------------------------------------- la carte */

/* --------------------------------------------- la voix des publications */

/* Les couleurs des cartes publiees en decembre (soiree-visuel.js de Codex,
   « France - Soirée ») : bleu nuit, or, blanc, menthe pour le qualifie. */
const S = {
  nuit: '#040b1e', or: '#ffda65', or2: '#ffaf1e', blanc: '#fbfbff', bleuClair: '#dceaff',
  menthe: '#58ffda', rouge: '#ff3853', gris: '#a7b6ce', doux: '#c9d4ea',
  panneau1: '#1b2d53', panneau2: '#0b152d', tableau: '#08132af7', ligneA: '#1c2b49', ligneB: '#101e3b',
};
const ANTON = 'Anton, Oswald, "Arial Narrow", sans-serif';
const OUTFIT = 'Outfit, system-ui, sans-serif';

/* ----------------------------------------------------------- la carte */

export function dessinerCarte(cv: HTMLCanvasElement, c: Carte, fr: boolean) {
  cv.width = L; cv.height = H;
  const ctx = cv.getContext('2d');
  if (!ctx) return;

  const finale = c.phase === 'finale';
  const directs = DIRECTS[c.phase] ?? 0;
  const arr = c.lignes.filter(l => l.ms != null).sort((a, b) => a.ms! - b.ms!);
  const hors = c.lignes.filter(l => l.ms == null);
  const [p1, p2] = arr;
  const ec = p1 && p2 ? p2.ms! - p1.ms! : null;
  const dr = c.drapeau ? c.drapeau + ' ' : '';

  // L'ACCROCHE, tiree de toute la course (carte-accroche.ts).
  const lu = lireLaCourse({
    phase: c.phase, directs,
    arr: arr.map(l => ({ nom: l.nom, ms: l.ms! })),
    fauxDeparts: hors.filter(h => h.motif === 'faux_depart').length,
    forfaits: hors.filter(h => h.motif === 'forfait').length,
  }, fr);
  const champion = (c.titreChampion || (fr ? 'Champion de France' : 'French Champion')).split(' ');
  const [l1, l2] = finale ? [champion[0], champion.slice(1).join(' ')] : [lu.l1, lu.l2];

  const grad = (x: number, y: number, X: number, Y: number, ...cs: string[]) => {
    const g = ctx.createLinearGradient(x, y, X, Y);
    cs.forEach((v, i) => g.addColorStop(i / (cs.length - 1), v));
    return g;
  };
  const rect = (x: number, y: number, w: number, h: number, col: string | CanvasGradient, r = 0) => {
    ctx.fillStyle = col;
    if (!r) ctx.fillRect(x, y, w, h);
    else { arrondi(ctx, x, y, w, h, r); ctx.fill(); }
  };
  const txt = (s: string, x: number, y: number, taille: number, max: number, col = S.blanc,
               align: CanvasTextAlign = 'center', esp = 0, gras = 900) => {
    ctx.save();
    ctx.font = `${gras} ${taille}px ${OUTFIT}`;
    ctx.fillStyle = col; ctx.textAlign = align; ctx.textBaseline = 'middle';
    (ctx as any).letterSpacing = esp + 'px';
    ctx.fillText(s, x, y, max);
    ctx.restore();
  };
  const larg = (s: string, taille: number, gras = 900, esp = 0) => {
    ctx.save(); ctx.font = `${gras} ${taille}px ${OUTFIT}`; (ctx as any).letterSpacing = esp + 'px';
    const w = ctx.measureText(s).width; ctx.restore(); return w;
  };
  // UN NOM S'ECRIT EN ENTIER (19/12, demande de l'auteur) : jamais coupe par
  // « … ». Trop long, il descend en taille jusqu'a 55 % ; au-dela seulement,
  // fillText le resserre a peine pour tenir dans sa colonne.
  const nomEntier = (s: string, x: number, y: number, taille: number, max: number, col: string) => {
    let t = taille;
    while (t > Math.round(taille * 0.55) && larg(s, t) > max) t--;
    txt(s, x, y, t, max, col, 'left');
  };

  // --- LE FOND : nuit unie, a peine eclaircie en haut. Ni illustration, ni
  // traits de vitesse, ni titre penche : une feuille de resultats (19/12).
  ctx.save();
  rect(0, 0, L, H, S.nuit);
  rect(0, 0, L, 1100, grad(0, 0, 0, 1100, finale ? '#2a1a36' : '#0a2246', S.nuit));
  const X = 84, R = L - 84, W = R - X;
  const filet = (yy: number, col: string = '#22314f', h = 2) => rect(X, yy, W, h, col);

  // --- L'EN-TETE : drapeau, competition, epreuve.
  let y = 214;
  const bande = 14;
  ['#2966ff', S.blanc, S.rouge].forEach((col, i) => rect(X + i * bande, y - 22, bande, 44, col));
  const comp = (c.competition || (fr ? 'Championnats de France' : 'French Championships')).toUpperCase();
  const ep = (c.epreuve || '').toUpperCase();
  const lEp = ep ? Math.max(110, larg(ep, 30, 900, 3) + 40) : 0;
  txt(comp, X + 3 * bande + 22, y + 1, 34, W - 3 * bande - 22 - lEp - 24, S.blanc, 'left', 1);
  if (ep) { rect(R - lEp, y - 24, lEp, 48, S.or, 8); txt(ep, R - lEp / 2, y + 1, 30, lEp - 16, S.nuit, 'center', 3); }
  y += 50;
  filet(y, S.or, 3);

  // --- « RÉSULTATS OFFICIELS » et l'heure.
  y += 46;
  txt(fr ? 'RÉSULTATS OFFICIELS' : 'OFFICIAL RESULTS', X, y, 26, W * 0.6, S.or, 'left', 7);
  const { jour, heure } = jourHeure(c.quand, fr);
  if (jour) txt(`${jour} ${heure}`.toUpperCase(), R, y, 26, W * 0.4, S.gris, 'right', 4);

  // --- LE TOUR, en grand, puis l'histoire de la course.
  const anton = (s: string, x: number, yb: number, taille: number, max: number, col: string | CanvasGradient) => {
    ctx.save();
    ctx.font = `normal ${taille}px ${ANTON}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const w = ctx.measureText(s).width;
    if (w > max) { ctx.translate(x, yb); ctx.scale(max / w, 1); ctx.translate(-x, -yb); }
    ctx.fillStyle = col; ctx.fillText(s, x, yb);
    ctx.restore();
  };
  const nomTour = finale ? (fr ? 'FINALE' : 'FINAL')
    : `${(c.phase === 'series' ? (fr ? 'SÉRIE' : 'HEAT') : (fr ? 'DEMI-FINALE' : 'SEMI-FINAL'))} ${c.numero}`;
  const surTour = finale ? '' : ` / ${COURSES[c.phase] ?? 1}`;
  y += 172;
  anton(nomTour, X, y, 132, W - 160, S.blanc);
  if (surTour) {
    ctx.save(); ctx.font = `normal 132px ${ANTON}`; const lT = Math.min(W - 160, ctx.measureText(nomTour).width); ctx.restore();
    anton(surTour, X + lT + 14, y, 64, 160, S.gris);
  }
  y += 82;
  const histoire = finale ? `${champion.join(' ').toUpperCase()}  •  ${lu.sur}` : `${l1} ${l2}`.toUpperCase();
  anton(histoire, X, y, 62, W, grad(0, y - 60, 0, y, S.or, S.or2));

  // --- LA PHRASE, alignee a gauche.
  const tP = 30, ilP = 41, maxP = W;
  type Mot = { t: string; b: boolean; w: number };
  const groupes: { mots: Mot[]; espace: boolean }[] = [];
  for (const mo of lu.morceaux) for (const t of mo.t.split(/(\s+)/)) {
    if (!t) continue;
    if (/^\s+$/.test(t)) { groupes.push({ mots: [{ t, b: false, w: larg(t, tP, 500) }], espace: true }); continue; }
    const mot = { t, b: !!mo.b, w: larg(t, tP, mo.b ? 900 : 500) };
    const der = groupes[groupes.length - 1];
    if (der && !der.espace) der.mots.push(mot); else groupes.push({ mots: [mot], espace: false });
  }
  const lignesP: Mot[][] = [[]];
  let lx = 0;
  for (const g of groupes) {
    const gw = g.mots.reduce((a, m) => a + m.w, 0);
    const cur = lignesP[lignesP.length - 1];
    if (g.espace) { if (cur.length) { cur.push(...g.mots); lx += gw; } continue; }
    if (lx + gw > maxP && cur.length) {
      while (cur.length && /^\s+$/.test(cur[cur.length - 1].t)) lx -= cur.pop()!.w;
      lignesP.push([]); lx = 0;
    }
    lignesP[lignesP.length - 1].push(...g.mots); lx += gw;
  }
  y += 52;
  for (const lg of lignesP) {
    let x = X;
    for (const w of lg) { if (!/^\s+$/.test(w.t)) txt(w.t, x, y, tP, 2000, w.b ? S.blanc : S.doux, 'left', 0, w.b ? 900 : 500); x += w.w; }
    y += ilP;
  }

  // --- LE VAINQUEUR : son nom et son chrono, sans mise en scene.
  if (p1) {
    y += 10;
    const hv = 168;
    rect(X, y, W, hv, grad(X, y, R, y + hv, S.panneau1, S.panneau2), 18);
    rect(X, y, 10, hv, S.or);
    txt(finale ? (fr ? 'CHAMPION DE FRANCE' : 'FRENCH CHAMPION') : (fr ? 'VAINQUEUR' : 'WINNER'), X + 44, y + 50, 22, W * 0.5, S.or, 'left', 5);
    nomEntier(dr + p1.nom, X + 44, y + 112, 48, W * 0.54, S.blanc);
    txt(`${chronoTxt(p1.ms!, fr)} s`, R - 40, y + 92, 80, W * 0.42, S.or, 'right');
    if (p2 && ec != null) txt(`${fr ? '2E' : '2ND'}  ${ec === 0 ? '=' : '+' + chronoTxt(ec, fr) + ' s'}`, R - 40, y + 146, 22, W * 0.42, S.gris, 'right', 2);
    y += hv;
  }

  // --- LE CLASSEMENT, en colonnes : place, athlete, temps, ecart, Q.
  y += 34;
  const xNom = X + 86, xTemps = R - 250, xEcart = R - 100, xQ = R - 34;
  const eH = 20;
  txt(fr ? 'PL.' : 'PL.', X + 8, y, eH, 80, S.gris, 'left', 3);
  txt(fr ? 'ATHLÈTE' : 'ATHLETE', xNom, y, eH, 300, S.gris, 'left', 3);
  txt(fr ? 'TEMPS' : 'TIME', xTemps, y, eH, 160, S.gris, 'right', 3);
  txt(fr ? 'ÉCART' : 'GAP', xEcart, y, eH, 130, S.gris, 'right', 3);
  y += 22;
  filet(y, S.or, 2);
  y += 6;
  const yFinTableau = 1752 - (directs ? 26 : 0) - 46;
  const n = Math.max(1, c.lignes.length);
  const hl = Math.max(40, Math.min(78, Math.floor((yFinTableau - y) / n)));
  const tNom = Math.min(36, Math.round(hl * 0.56));
  let ry = y;
  const ligne = (rang: string, nom: string, chrono: string, ecart: string, i: number, q: boolean, vainqueur: boolean, marque: string | null) => {
    const cy = ry + hl / 2;
    rect(X, ry + 2, W, hl - 4, vainqueur ? grad(X, 0, R, 0, '#4a3c12', S.ligneA) : i % 2 ? S.ligneB : S.ligneA, 6);
    txt(rang, X + 28, cy + 2, Math.round(tNom * 0.95), 60, marque ? S.gris : vainqueur ? S.or : S.blanc, 'center');
    nomEntier(dr + nom, xNom, cy + 2, tNom, xTemps - 150 - xNom, marque ? S.gris : S.blanc);
    txt(chrono, xTemps, cy + 2, tNom, 200, marque ? S.gris : vainqueur ? S.or : S.blanc, 'right');
    txt(ecart, xEcart, cy + 2, Math.round(tNom * 0.72), 140, S.gris, 'right', 0, 700);
    if (q) {
      const hq = Math.min(36, hl - 14);
      rect(xQ - 22, cy - hq / 2, 44, hq, S.menthe, 6);
      txt('Q', xQ, cy + 2, Math.round(hq * 0.7), 40, S.nuit);
    } else if (marque) {
      txt(marque, xQ, cy + 2, 20, 70, S.rouge, 'center', 1);
    }
    ry += hl;
  };
  arr.forEach((l, i) => ligne(String(i + 1), l.nom, chronoTxt(l.ms!, fr),
    i === 0 ? '' : `+${chronoTxt(l.ms! - p1!.ms!, fr)}`, i, !!directs && i < directs, i === 0, null));
  hors.forEach((l, j) => ligne('—', l.nom, '—', '', arr.length + j, false, false, MOTIF[l.motif || ''] || ''));
  y = ry;
  filet(y + 4, '#22314f', 2);

  // --- LA JAUGE DES PLACES DIRECTES, puis la regle.
  if (directs) {
    y += 34;
    const on = Math.min(directs, arr.length);
    const total = c.lignes.length || PAR_COURSE;
    const txtJ = `${on} ${fr ? 'QUALIFIÉS DIRECTS' : 'DIRECT QUALIFIERS'}`;
    const lJ = larg(txtJ, 22, 900, 3);
    const wB = W - lJ - 30, lb = (wB - (total - 1) * 8) / total;
    for (let i = 0; i < total; i++) rect(X + i * (lb + 8), y - 4, lb, 8, i < on ? S.menthe : '#2c3b5a', 4);
    txt(txtJ, R, y, 22, lJ + 10, S.menthe, 'right', 3);
  }
  const rep = c.phase === 'series' ? PAR_COURSE * 2 - 2 * 4 : c.phase === 'demies' ? PAR_COURSE - 2 * 2 : 0;
  let regle: string;
  if (finale) {
    regle = fr ? 'Titre porté trois mois, remis en jeu au prochain championnat.' : 'Title held for three months, back at stake at the next championship.';
  } else {
    const tour = c.phase === 'series' ? (fr ? 'des séries' : 'heats') : (fr ? 'des demies' : 'semi-finals');
    regle = fr ? `Q : qualifié d'office  •  ${rep} repêchés au chrono sur l'ensemble ${tour}.`
               : `Q: qualified directly  •  ${rep} fastest losers across all ${tour}.`;
  }
  txt(regle, X, y + 44, 23, W, S.gris, 'left', 0, 700);

  // --- LE PIED : la mention officielle et la signature.
  filet(1770, '#22314f', 2);
  txt(fr ? 'CHRONOMÉTRAGE AU MILLIÈME  •  HEURES DE PARIS' : 'TIMED TO THE THOUSANDTH  •  PARIS TIME', X, 1812, 20, W * 0.62, S.gris, 'left', 3);
  anton('SPRINTER GAME', R - (() => { ctx.save(); ctx.font = `normal 40px ${ANTON}`; const w = ctx.measureText('SPRINTER GAME').width; ctx.restore(); return w; })(), 1828, 40, 400, S.or);
  ctx.restore();
}

/** Les polices de la carte, chargees avant de dessiner. */
export async function policesDeLaCarte(): Promise<void> {
  const f = (document as any).fonts;
  if (!f) return;
  try {
    await Promise.all([
      f.load('700 100px Oswald'), f.load('600 36px Oswald'),
      f.load('700 26px "Space Mono"'), f.load('400 18px "Space Mono"'),
      f.load('400 31px "Work Sans"'), f.load('700 31px "Work Sans"'), f.load('600 32px "Work Sans"'),
      f.load('400 140px Anton'), f.load('900 40px Outfit'), f.load('700 24px Outfit'), f.load('500 31px Outfit'),
    ]);
  } catch { /* on dessinera avec ce qu'on a */ }
}
