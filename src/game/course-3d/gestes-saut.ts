// LES GESTES DU SAUTEUR EN 3D (2/12/2026, etape 2) : ce que le corps premium joue en clips animes
// (course-3d/gestes.ts) pendant la longueur et le triple. Le moteur (longueur-course.js) decide de tout ;
// ici on ne fait que lire sa phase et son horloge pour choisir le clip, son instant et son poids.
//
// Premier lot (gratuit) : les clips de la bibliotheque Tripo deja reciblés pour la mascotte, sur le meme
// squelette UE5 — la marche de sortie de fosse, le poing leve d'un record, la deception d'un essai nul.
// L'appel, le vol et la reception viendront de clips dedies (Tripo, animation sur mesure).
import type { Geste } from './gestes';
import { dureeDuGeste, sourceDe } from './gestes';
import { RAMENE } from '../sauts-ramene.js';
import { CELEBRATION } from '../sauts-gestes.js';

const SOURCE = 'modeles/mascotte/anime/heros-gestes.glb';
/** Le pas du clip de marche, ramene a la marche du moteur (1,25 m/s en sortie de fosse). */
const CADENCE_MARCHE = 1.0;
const lisse = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/** Un geste qui entre en `entree` s, dure `d` s (le clip, s'il est connu) et sort en `sortie` s. */
function enveloppe(t: number, d: number, entree = 0.4, sortie = 0.5): number {
  return lisse(t / entree) * (1 - lisse((t - d) / sortie));
}

/** `cel` : la celebration de l'essai, meme avant son debut (saut3D.celebration, longueur-course.js). */
export function gestesDuSaut(e: any, r: any, cel: string | null = null): Geste[] | null {
  if (!e) return null;
  // (la hauteur, qui a une barre : sa reception est toute dans sa posture, hauteur-rendu.js — couche, assis, releve.
  //  Le 8/12, la marche de sortie de fosse de la longueur s'y posait des 1,75 s : il « marchait » assis sur le tapis.)
  if (e.barre) return null;
  // (le gros plan sur la planche rejoue l'appel : le corps est celui du film, sans clip par-dessus)
  if (e.verdict && !e.verdict.fini) return null;
  // LES CLIPS SE CHARGENT PENDANT L'ELAN, pas a la sortie du sable (22/12) : la marche arrivait au beau milieu de son
  // entree, et le corps sautait de trente centimetres. S'ils tardent, l'entree attend qu'ils soient la.
  const la = !!sourceDe(SOURCE);
  const res = e.resultat;
  if (e.phase === 'reception' && e.reception) {
    const tc = e.reception.t - RAMENE.sequence.sortie;
    if (tc <= 0) return null;                       // assis puis releve : la pose du jeu (le ramene)
    if (!la) { e.reception.clip = e.reception.t; return null; }
    const retard = e.reception.clip ? e.reception.clip - RAMENE.sequence.sortie : 0;
    const out: Geste[] = [];
    // LA CELEBRATION DE MAIN (sauts-gestes.js, 07-09/12) : 'poing' (prise de tete), 'record', 'monde'.
    // Record et record du monde : il s'arrete et bondit sur place, poings au ciel — c'est la pose du jeu
    // (criHaut, criBond : sprinter-core.js), aucun clip par-dessus ; la marche reprend une fois les bonds finis.
    const tcel = e.reception.t - CELEBRATION.debut;
    let marche = tc;
    if (cel === 'record' || cel === 'monde') {
      const repart = (CELEBRATION as any)[cel].duree - 0.3;
      if (tcel < repart) return null;
      marche = tcel - repart;
    }
    const dm = dureeDuGeste(SOURCE, 'demarche') || 1;
    out.push({ source: SOURCE, nom: 'demarche', t: (marche * CADENCE_MARCHE) % dm, w: lisse((marche - retard) / 0.5) * (1 - lisse(r.debout || 0)) });   // (`debout` : arrete, la roue des danses ouverte)
    // par-dessus la marche, le haut du corps : le poing de la prise de tete, ou la deception d'un essai nul
    if (cel === 'poing') {
      if (tcel > 0) {
        const d = Math.min(dureeDuGeste(SOURCE, 'numero1') || 2.5, CELEBRATION.poing.duree);
        out.push({ source: SOURCE, nom: 'numero1', t: tcel, w: enveloppe(tcel, d, 0.25, 0.35), masque: 'haut' });
      }
    } else if (cel === 'record' || cel === 'monde') {
      // (deja celebre : il repart les bras libres)
    } else if (e.celebre && !cel) {
      // l'ancien geste du record personnel (gestes du saut fermes)
      const d = dureeDuGeste(SOURCE, 'numero1') || 2.5;
      out.push({ source: SOURCE, nom: 'numero1', t: tc, w: enveloppe(tc, d), masque: 'haut' });
    } else if (res && res.mordu) {
      const d = dureeDuGeste(SOURCE, 'frustre') || 2.5;
      out.push({ source: SOURCE, nom: 'frustre', t: tc, w: enveloppe(tc, d), masque: 'haut' });
    } else if (tc > 0.6) {
      // un saut ordinaire : il chasse le sable de ses cuisses en sortant
      const d = dureeDuGeste(SOURCE, 'depoussiere') || 2.5;
      out.push({ source: SOURCE, nom: 'depoussiere', t: tc - 0.6, w: 0.85 * enveloppe(tc - 0.6, d), masque: 'haut' });
    }
    return out;
  }
  // LE BOND CASSE : il trebuche, court, s'arrete — puis la deception, tout le corps, une fois arrete
  if (e.phase === 'casse' && r && !(r.v > 0.05)) {
    const t = e.t - 1.2;
    if (t <= 0) return null;
    const d = dureeDuGeste(SOURCE, 'frustre') || 2.5;
    return [{ source: SOURCE, nom: 'frustre', t, w: enveloppe(t, d, 0.4, 0.6) }];
  }
  return null;
}
