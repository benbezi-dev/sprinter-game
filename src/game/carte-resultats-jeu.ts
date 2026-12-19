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
import { tailler } from './pinceau-film';
import { lireLaCourse, ecartTxt } from './carte-accroche';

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

  // --- LE FOND : nuit, lueur en haut, traits de vitesse. Pas d'illustration :
  // la carte des resultats est un document officiel (19/12).
  ctx.save();
  ctx.imageSmoothingQuality = 'high';
  rect(0, 0, L, H, S.nuit);
  rect(0, 0, L, 1000, grad(0, 0, 0, 1000, finale ? '#40203e' : '#0b2a52', S.nuit));
  // La lueur des deux couloirs (or a gauche, bleu a droite), figee.
  for (let i = 0; i < 2; i++) {
    const x = i * L, y = 520;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 421);
    g.addColorStop(0, i ? 'rgba(38,237,255,0.08)' : 'rgba(255,176,35,0.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    rect(0, 0, L, 1500, g);
  }
  for (let i = 0; i < 24; i++) {
    const yy = 95 + (i * 283) % 1730, xx = ((1.3 * (665 + i * 19) + i * 316) % 1830) - 390;
    ctx.save(); ctx.translate(xx, yy); ctx.rotate(-0.17);
    rect(-260, 0, 260, 2 + i % 4, grad(-260, 0, 0, 0, S.or + '00', S.or + (yy > 595 && yy < 1175 ? '14' : '31')));
    ctx.restore();
  }

  // --- LE BANDEAU : drapeau, competition, epreuve dans sa pastille.
  ctx.save(); ctx.translate(L / 2, 221);
  const comp = (c.competition || (fr ? 'Championnats de France' : 'French Championships')).toUpperCase();
  const ep = (c.epreuve || '').toUpperCase();
  const lComp = Math.min(560, larg(comp, 32, 900, 1));
  const lEp = ep ? Math.max(120, larg(ep, 32, 900, 3) + 46) : 0;
  const tot = 3 * 32 + 22 + lComp + (ep ? 22 + lEp : 0);
  let x0 = -tot / 2;
  for (let i = 0; i < 3; i++) {
    ctx.save(); ctx.translate(x0 + 14 + i * 32, 0); ctx.transform(1, 0, -0.36, 1, 0, 0);
    rect(-14, -14, 28, 28, ['#2966ff', S.blanc, S.rouge][i]); ctx.restore();
  }
  x0 += 3 * 32 + 22;
  txt(comp, x0, 1, 32, 560, S.blanc, 'left', 1);
  x0 += lComp + 22;
  if (ep) { rect(x0, -26, lEp, 52, S.or, 26); txt(ep, x0 + lEp / 2, 1, 32, lEp - 20, S.nuit, 'center', 3); }
  ctx.restore();

  // --- LE TOUR ET L'HEURE.
  const nomTour = finale ? (fr ? 'FINALE' : 'FINAL')
    : `${(c.phase === 'series' ? (fr ? 'SÉRIE' : 'HEAT') : (fr ? 'DEMI-FINALE' : 'SEMI-FINAL'))} ${c.numero} / ${COURSES[c.phase] ?? 1}`;
  const { jour, heure } = jourHeure(c.quand, fr);
  const kicker = jour ? `${nomTour}   •   ${jour} ${heure}`.toUpperCase() : nomTour;
  txt(kicker, L / 2, 300, 34, 900, S.or, 'center', 5);

  // --- LE TITRE : Anton penche, en degrade, la seconde ligne en or.
  const titre = (s: string, cy: number, maxW: number, h: number, col: string) => {
    ctx.save();
    ctx.font = `normal 140px ${ANTON}`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    const m = ctx.measureText(s);
    const hautT = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) || 140;
    const largT = (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) || m.width;
    const k = Math.min(h / hautT, maxW / largT);
    ctx.translate(L / 2, cy);
    ctx.transform(1, 0, -0.098, 1, 0, 0);
    ctx.scale(k, k);
    const ox = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, oy = m.actualBoundingBoxAscent - hautT / 2;
    ctx.fillStyle = '#01051499'; ctx.fillText(s, ox, oy + 6 / k);
    ctx.fillStyle = grad(0, -hautT / 2, 0, hautT / 2, col, col === S.blanc ? S.bleuClair : S.or2);
    ctx.fillText(s, ox, oy);
    ctx.restore();
  };
  titre(l1.toUpperCase(), 408, 860, 112, S.blanc);
  titre(l2.toUpperCase(), 532, 900, 112, S.or);

  // --- LE SURTITRE (l'histoire de la course), en ruban sous le titre.
  const sur = `${fr ? 'RÉSULTATS' : 'RESULTS'}  •  ${lu.sur}`;
  const lSur = Math.min(920, larg(sur, 30, 900, 3) + 70);
  ctx.save(); ctx.translate(L / 2, 650); ctx.rotate(-0.02); ctx.transform(1, 0, -0.12, 1, 0, 0);
  rect(-lSur / 2, -30, lSur, 60, S.or, 8);
  txt(sur, 0, 2, 30, lSur - 50, S.nuit, 'center', 3);
  ctx.restore();

  // --- LA PHRASE, centree, gras en blanc.
  const morceaux = lu.morceaux;
  const tP = 31, ilP = 42, maxP = 900;
  // Les mots, et les GROUPES qu'on ne coupe pas : « zeze » et le point qui
  // le suit sont deux morceaux (gras, maigre) mais un seul mot a l'oeil.
  type Mot = { t: string; b: boolean; w: number };
  const groupes: { mots: Mot[]; espace: boolean }[] = [];
  for (const mo of morceaux) for (const t of mo.t.split(/(\s+)/)) {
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
  let y = 740;
  for (const lg of lignesP) {
    const tw = lg.reduce((s, w) => s + w.w, 0);
    let x = (L - tw) / 2;
    for (const w of lg) { if (!/^\s+$/.test(w.t)) txt(w.t, x, y, tP, 2000, w.b ? S.blanc : S.doux, 'left', 0, w.b ? 900 : 500); x += w.w; }
    y += ilP;
  }

  // --- LE DUEL DES DEUX PREMIERS : le panneau « VICTOIRE » des publications.
  const MXp = 84, wP = L - MXp * 2;
  if (p1) {
    y += 8;
    const hv = 168;
    rect(MXp, y, wP, hv, grad(MXp, y, 940, y + hv, S.panneau1, S.panneau2), 30);
    rect(MXp + 44, y, wP - 88, 8, S.or);
    const px = 44, col = wP * 0.38;
    txt(finale ? (fr ? 'CHAMPION' : 'CHAMPION') : (fr ? 'VAINQUEUR' : 'WINNER'), MXp + px, y + 44, 22, col, S.or, 'left', 4);
    txt(tailler(ctx, p1.nom, col, { taille: 42, gras: 900, police: OUTFIT }), MXp + px, y + 86, 42, col, S.blanc, 'left');
    txt(`${chronoTxt(p1.ms!, fr)} s`, MXp + px, y + 136, 56, col, S.or, 'left');
    if (p2) {
      const xr = L - MXp - px;
      txt(fr ? '2E' : '2ND', xr, y + 44, 22, col, S.gris, 'right', 4);
      txt(tailler(ctx, p2.nom, col, { taille: 36, gras: 900, police: OUTFIT }), xr, y + 86, 36, col, S.blanc, 'right');
      txt(`${chronoTxt(p2.ms!, fr)} s`, xr, y + 136, 44, col, S.blanc, 'right');
      ctx.save(); ctx.font = `normal 64px ${ANTON}`; ctx.fillStyle = S.or; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('VS', L / 2, y + 76); ctx.restore();
      txt(`${ec === 0 ? '' : '+'}${ecartTxt(ec!, fr)} s`, L / 2, y + 130, 24, 160, S.blanc, 'center', 1);
    }
    y += hv;
  }

  // --- LE CLASSEMENT : lignes alternees, place en or, Q en menthe.
  const yFinTableau = 1752 - (directs ? 26 : 0) - 46;
  const n = Math.max(1, c.lignes.length);
  y += 18;
  const pad = 14;
  const hl = Math.max(40, Math.min(72, Math.floor((yFinTableau - y - pad * 2) / n)));
  const hT = n * hl + pad * 2;
  rect(65, y, 950, hT, S.tableau, 26);
  let ry = y + pad;
  const tNom = Math.min(38, Math.round(hl * 0.6));
  const ligne = (rang: string, nom: string, chrono: string, i: number, q: boolean, vainqueur: boolean, marque: string | null) => {
    const cy = ry + hl / 2;
    rect(91, ry + 4, 898, hl - 8, i % 2 ? S.ligneB : S.ligneA, 10);
    if (vainqueur) rect(91, ry + 4, 6, hl - 8, S.or);
    const cote = hl - 18;
    rect(105, cy - cote / 2, cote + 6, cote, marque ? '#435372' : S.or, 7);
    txt(rang, 108 + cote / 2, cy + 2, Math.round(cote * 0.62), cote, S.nuit);
    const xNom = 105 + cote + 30, xCh = 880;
    const eCh = Math.round(tNom * 1.02);
    const lCh = larg(chrono, eCh);
    txt(tailler(ctx, dr + nom, xCh - lCh - 24 - xNom, { taille: tNom, gras: 900, police: OUTFIT }), xNom, cy + 2, tNom, 2000,
        marque ? S.gris : S.blanc, 'left');
    txt(chrono, xCh, cy + 2, eCh, 400, marque ? S.gris : vainqueur ? S.or : q ? S.blanc : S.doux, 'right');
    if (q) {
      const hq = Math.min(40, hl - 12);
      rect(905, cy - hq / 2, 62, hq, S.menthe, 9);
      txt('Q', 936, cy + 2, Math.round(hq * 0.7), 50, S.nuit);
    } else if (marque) {
      txt(marque, 936, cy + 2, 22, 70, S.rouge, 'center', 1);
    }
    ry += hl;
  };
  arr.forEach((l, i) => ligne(String(i + 1), l.nom, chronoTxt(l.ms!, fr), i, !!directs && i < directs, i === 0, null));
  hors.forEach((l, j) => ligne('—', l.nom, '—', arr.length + j, false, false, MOTIF[l.motif || ''] || ''));
  y += hT;

  // --- LA JAUGE DES PLACES DIRECTES, puis la regle.
  if (directs) {
    y += 26;
    const on = Math.min(directs, arr.length);
    const total = c.lignes.length || PAR_COURSE;
    const txtJ = `${on} ${fr ? 'QUALIFIÉS DIRECTS' : 'DIRECT QUALIFIERS'}`;
    const lJ = larg(txtJ, 24, 900, 3);
    const wB = 950 - 130 - lJ - 24, lb = (wB - (total - 1) * 8) / total;
    for (let i = 0; i < total; i++) rect(65 + 65 + i * (lb + 8) - 65, y - 4, lb, 8, i < on ? S.menthe : '#435372', 4);
    txt(txtJ, 1015, y, 24, lJ + 10, S.menthe, 'right', 3);
  }
  const rep = c.phase === 'series' ? PAR_COURSE * 2 - 2 * 4 : c.phase === 'demies' ? PAR_COURSE - 2 * 2 : 0;
  let regle: string;
  if (finale) {
    regle = fr ? 'Titre porté trois mois, remis en jeu au prochain championnat.' : 'Title held for three months, back at stake at the next championship.';
  } else {
    // Sans heure de revelation : elle changeait d'une edition a l'autre et la
    // valeur figee (20 h pour les series) aurait ete fausse le 19/12.
    const tour = c.phase === 'series' ? (fr ? 'des séries' : 'heats') : (fr ? 'des demies' : 'semi-finals');
    regle = fr ? `Q : qualifié d'office  •  ${rep} repêchés au chrono sur l'ensemble ${tour}. Heures de Paris.`
               : `Q: qualified directly  •  ${rep} fastest losers across all ${tour}. Paris time.`;
  }
  txt(regle, L / 2, y + 46, 24, 940, S.gris, 'center', 0, 700);

  // --- LA SIGNATURE.
  txt('SPRINTER GAME', L / 2, 1812, 29, 400, S.blanc, 'center', 6);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 7; j++) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.6 * (1 + Math.sin(j * 0.7)) / 2;
    ctx.translate(224 + 544 * i + 15 * j, 1812); ctx.transform(1, 0, -0.3, 1, 0, 0);
    rect(-3, -10, 6, 20, S.or);
    ctx.restore();
  }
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
