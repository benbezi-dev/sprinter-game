// LES SONS DU PIERRE-FEUILLE-CISEAUX DE DION (26/12/2026) : le poing qui tombe, et le tonnerre quand les mains s'ouvrent.
// Fabriques ici, comme ceux du menu (ui-son.ts) : aucun fichier a charger, et `Audio_.sfx` respecte le son coupe.
import { SprinterApp } from '../engine';

const COUP = 'chifoumi-coup', TONNERRE = 'chifoumi-tonnerre';
const moteur = (): any => (SprinterApp as any)?.Audio_ || null;

function fabriquer(ctx: AudioContext, duree: number, une: (t: number, bruit: number) => number): AudioBuffer {
  const sr = ctx.sampleRate, n = Math.floor(duree * sr), buf = ctx.createBuffer(1, n, sr), out = buf.getChannelData(0);
  let g = 4321, haut = 0;
  for (let i = 0; i < n; i++) {
    g = (g * 16807) % 2147483647;
    out[i] = une(i / sr, (g / 2147483647) * 2 - 1);
    haut = Math.max(haut, Math.abs(out[i]));
  }
  // (la fin s'eteint tout a fait : pas de clic)
  for (let i = 0; i < n; i++) out[i] *= (0.9 / (haut || 1)) * Math.min(1, (n - i) / (0.02 * sr));
  return buf;
}

export function preparerLesSons() {
  const A = moteur();
  if (!A?.ctx || !A.buf || A.buf[TONNERRE]) return;
  try {
    let ph = 0, lp = 0;
    const sr = A.ctx.sampleRate;
    A.buf[COUP] = fabriquer(A.ctx, 0.24, (t, b) => {
      ph += (2 * Math.PI * (62 + 95 * Math.exp(-t * 42))) / sr;
      lp += 0.28 * (b - lp);
      return Math.sin(ph) * Math.exp(-t * 20) + lp * 0.9 * Math.exp(-t * 75);
    });
    let p2 = 0, a = 0, c = 0;
    A.buf[TONNERRE] = fabriquer(A.ctx, 1.9, (t, b) => {
      p2 += (2 * Math.PI * (38 + 70 * Math.exp(-t * 14))) / sr;
      a += 0.30 * (b - a); c += 0.022 * (b - c);
      const roule = 1 + 0.55 * Math.sin(t * 23) * Math.sin(t * 9.1);
      return Math.sin(p2) * 0.9 * Math.exp(-t * 6) + a * 0.8 * Math.exp(-t * 26) + c * 5.2 * roule * Math.min(1, t * 14) * Math.exp(-t * 2.3);
    });
  } catch { /* muet */ }
}

const jouer = (nom: string, gain: number, rate = 1) => { try { moteur()?.sfx(nom, { gain, rate }); } catch { /* muet */ } };
export const sonDuCoup = (k: number) => jouer(COUP, 0.5, 0.96 + 0.07 * k);
export const sonDesMains = () => { jouer(COUP, 0.7, 0.82); jouer(TONNERRE, 0.6); };
export const sonDuPerdant = () => jouer('lose', 0.28, 0.9);
export const sonDuDepart = () => { jouer(TONNERRE, 0.45, 0.85); jouer('go', 0.3, 0.6); };
