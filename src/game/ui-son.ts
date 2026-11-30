// LES SONS DU MENU (l'auteur, 02/11/2026) : « un son pour le choix et un son pour la selection ».
//
// Fabriques ici echantillon par echantillon, comme ceux du Duel des marques (marques-son.ts),
// et ranges dans la table du moteur (`Audio_.buf`) : aucun fichier a charger, et `Audio_.sfx`
// respecte le son coupe par le joueur.
//
//   - LE CHOIX : basculer plein air / salle. Un « tchk » court et feutre — un bruit filtre
//     tres bref et une note haute qui s'eteint en 60 ms. On le joue souvent : il doit s'oublier.
//   - LA SELECTION : cocher une epreuve. Un « pop » rond qui monte (520 -> 880 Hz) avec une
//     quinte legere par-dessus. Decocher rejoue le meme, plus bas (rate 0,75).

import { SprinterApp } from './engine';

export const SON_CHOIX = 'ui-choix';
export const SON_SELECTION = 'ui-selection';
export const SON_ARENE = 'ui-arene';
export const SON_DEFI = 'ui-defi';
export const SON_DEFIANCE = 'ui-defiance';

function moteur(): any {
  const A = SprinterApp as any;
  return A && A.Audio_ ? A.Audio_ : null;
}

function choix(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(0.09 * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  let g = 12345, lp = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    g = (g * 16807) % 2147483647;
    const bruit = (g / 2147483647) * 2 - 1;
    lp += 0.35 * (bruit - lp);                       // bruit adouci
    const clic = (bruit - lp) * Math.exp(-t * 180);  // l'attaque, tres breve
    const note = Math.sin(2 * Math.PI * 1760 * t) * Math.exp(-t * 55) * 0.5;
    out[i] = (clic * 0.6 + note) * Math.min(1, t * 2000);
  }
  return buf;
}

function selection(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(0.16 * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  let phase = 0, phase2 = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const f = 520 + 360 * (1 - Math.exp(-t * 40));    // glisse vers le haut
    phase += (2 * Math.PI * f) / sr;
    phase2 += (2 * Math.PI * f * 1.5) / sr;
    const env = Math.min(1, t * 900) * Math.exp(-t * 26);
    out[i] = (Math.sin(phase) + 0.22 * Math.sin(phase2)) * env * 0.8;
  }
  return buf;
}

/*
 * LES SONS D'ARCADE DU BLOC DES DUELS (30/11, « un bruitage type arcade lorsque le bouton est
 * selectionne »). Des ondes CARREES, comme les puces sonores des bornes : c'est la forme d'onde
 * qui fait « 8 bits », pas la note.
 *
 *   - L'ARENE (ouvrir le classement) : deux bips qui montent d'une quarte, si puis mi — le
 *     « credit » d'une borne. 150 ms.
 *   - LE DEFI (l'epee) : un arpege montant do-mi-sol-do, tres serre, puis un coup de bruit bref
 *     dessous — le « FIGHT » avant le combat. 330 ms.
 */
function carre(phase: number, cycle = 0.5): number {
  return (phase / (2 * Math.PI)) % 1 < cycle ? 1 : -1;
}

/** Une suite de notes carrees ; chaque note a sa duree et son enveloppe propres. */
function arpege(ctx: AudioContext, notes: { f: number; d: number }[], fin = 0, bruitFinal = 0): AudioBuffer {
  const sr = ctx.sampleRate;
  const total = notes.reduce((a, n) => a + n.d, 0) + fin;
  const n = Math.floor(total * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  let i0 = 0, g = 9876;
  notes.forEach((note, k) => {
    const last = k === notes.length - 1;
    const len = Math.floor((note.d + (last ? fin : 0)) * sr);
    let phase = 0;
    for (let j = 0; j < len && i0 + j < n; j++) {
      const t = j / sr;
      phase += (2 * Math.PI * note.f) / sr;
      const env = Math.min(1, t * 1500) * (last ? Math.exp(-t * 9) : Math.exp(-t * 14));
      out[i0 + j] += carre(phase, last ? 0.25 : 0.5) * env * 0.32;
    }
    i0 += Math.floor(note.d * sr);
  });
  if (bruitFinal > 0) {
    const debut = Math.floor((total - fin) * sr) - Math.floor(notes[notes.length - 1].d * sr);
    for (let j = 0; j < Math.floor(0.12 * sr) && debut + j < n; j++) {
      const t = j / sr;
      g = (g * 16807) % 2147483647;
      out[debut + j] += ((g / 2147483647) * 2 - 1) * Math.exp(-t * 40) * bruitFinal;
    }
  }
  return buf;
}

function arene(ctx: AudioContext): AudioBuffer {
  return arpege(ctx, [{ f: 987.8, d: 0.055 }, { f: 1318.5, d: 0.05 }], 0.05);
}

function defi(ctx: AudioContext): AudioBuffer {
  return arpege(ctx, [
    { f: 523.3, d: 0.04 }, { f: 659.3, d: 0.04 }, { f: 784.0, d: 0.04 }, { f: 1046.5, d: 0.06 },
  ], 0.15, 0.22);
}

/*
 * LA DEFIANCE (30/11, « un son de defiance lorsque tu selectionnes un nom pour un defi », puis
 * « plus impetueux, qu'on sente plus la defiance ») : on pointe quelqu'un du doigt, et on le
 * provoque. Toujours des ondes carrees pour rester dans la famille d'arcade, mais saturees :
 *   - L'IMPACT : un coup sourd (sinus 120 -> 45 Hz) et un claquement de bruit — le pied qui frappe ;
 *   - « DAN-DAN ! » : deux accords de puissance carres et un peu desaccordes (mi + si, puis
 *     la diese + mi diese, un TRITON plus haut — l'intervalle de la menace), le second plus long
 *     et qui monte encore d'un demi-ton ;
 *   - LE « SHIIING » : une lame qu'on tire, longue — un souffle filtre qui monte de 2 a 8 kHz et
 *     deux partiels metalliques (3,2 et 4,7 kHz) qui sonnent ;
 *   - le tout passe dans une saturation douce (tanh) : ca mord au lieu de tinter.
 * 420 ms. Retirer quelqu'un rejoue le meme, plus grave et plus doux (rate 0,75).
 */
function defiance(ctx: AudioContext): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(0.42 * sr);
  const buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  // phases : coup sourd, accord 1 (2 voix + desaccord), accord 2, partiels de la lame
  let pk = 0, a1 = 0, a2 = 0, a3 = 0, b1 = 0, b2 = 0, b3 = 0, m1 = 0, m2 = 0;
  let g = 31337, lpA = 0, lpB = 0;
  const pas = (f: number) => (2 * Math.PI * f) / sr;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    g = (g * 16807) % 2147483647;
    const bruit = (g / 2147483647) * 2 - 1;
    let v = 0;

    // L'IMPACT
    pk += pas(45 + 75 * Math.exp(-t * 30));
    v += Math.sin(pk) * Math.exp(-t * 22) * 0.55;
    v += bruit * Math.exp(-t * 90) * 0.35;

    // « DAN » : mi (164,8) + si (246,9), 0 -> 90 ms
    if (t < 0.09) {
      a1 += pas(164.8); a2 += pas(246.9); a3 += pas(166.2);
      const e = Math.min(1, t * 2000) * Math.exp(-t * 18);
      v += (carre(a1) + carre(a2) * 0.8 + carre(a3, 0.3) * 0.6) * e * 0.16;
    }
    // « DAN ! » : la diese (233,1) + mi diese (349,2), un triton plus haut, qui monte d'un demi-ton
    const t2 = t - 0.11;
    if (t2 > 0) {
      const monte = Math.pow(2, Math.min(1, t2 / 0.18) / 12);
      b1 += pas(233.1 * monte); b2 += pas(349.2 * monte); b3 += pas(235.0 * monte);
      const e = Math.min(1, t2 * 2000) * Math.exp(-t2 * 7.5);
      v += (carre(b1) + carre(b2) * 0.8 + carre(b3, 0.3) * 0.6) * e * 0.17;
    }
    // LE « SHIIING » : le souffle balaye vers l'aigu (passe-bande grossier), la lame sonne
    const t3 = t - 0.12;
    if (t3 > 0) {
      const coupe = Math.min(0.95, 0.25 + t3 * 2.6);         // le filtre s'ouvre : le souffle monte
      lpA += coupe * (bruit - lpA);
      lpB += 0.08 * (lpA - lpB);
      const souffle = (lpA - lpB) * Math.min(1, t3 * 60) * Math.exp(-t3 * 9) * 0.32;
      m1 += pas(3200); m2 += pas(4700);
      const lame = (carre(m1, 0.25) * 0.09 + Math.sin(m2) * 0.10) * Math.min(1, t3 * 400) * Math.exp(-t3 * 8);
      v += souffle + lame;
    }

    out[i] = Math.tanh(v * 1.9) * 0.62;
  }
  return buf;
}

function preparer(): any {
  const A = moteur();
  if (!A || !A.ctx || !A.buf) return null;
  try {
    if (!A.buf[SON_CHOIX]) A.buf[SON_CHOIX] = choix(A.ctx);
    if (!A.buf[SON_SELECTION]) A.buf[SON_SELECTION] = selection(A.ctx);
    if (!A.buf[SON_ARENE]) A.buf[SON_ARENE] = arene(A.ctx);
    if (!A.buf[SON_DEFI]) A.buf[SON_DEFI] = defi(A.ctx);
    if (!A.buf[SON_DEFIANCE]) A.buf[SON_DEFIANCE] = defiance(A.ctx);
    return A;
  } catch { return null; }
}

/** Le « tchk » du choix (plein air / salle). Muet si le son est coupe. */
export function sonChoix() {
  const A = preparer();
  try { A?.sfx(SON_CHOIX, { gain: 0.32 }); } catch { /* muet */ }
}

/** Le « pop » de la selection ; `oui` a false = on decoche (plus bas). */
export function sonSelection(oui = true) {
  const A = preparer();
  try { A?.sfx(SON_SELECTION, { gain: 0.4, rate: oui ? 1 : 0.75 }); } catch { /* muet */ }
}

/** Le « credit » d'arcade : on ouvre l'arene des duels. Muet si le son est coupe. */
export function sonArene() {
  const A = preparer();
  try { A?.sfx(SON_ARENE, { gain: 0.38 }); } catch { /* muet */ }
}

/** Le « FIGHT » d'arcade : on part en duel depuis l'accueil. Muet si le son est coupe. */
export function sonDefi() {
  const A = preparer();
  try { A?.sfx(SON_DEFI, { gain: 0.42 }); } catch { /* muet */ }
}

/** La defiance : on vient de choisir quelqu'un a defier ; `oui` a false = on le retire (plus grave). */
export function sonDefiance(oui = true) {
  const A = preparer();
  try { A?.sfx(SON_DEFIANCE, { gain: oui ? 0.5 : 0.3, rate: oui ? 1 : 0.75 }); } catch { /* muet */ }
}
