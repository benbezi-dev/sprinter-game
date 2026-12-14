// CE QUE LE COUREUR SENT SANS LE VOIR (vue du coureur, camera.ts vuePOV ; l'auteur, 8/12).
//
// Par ses yeux, le joueur ne voit que devant lui : celui qui revient a sa hauteur, dans le couloir d'a cote, est hors
// du champ jusqu'a ce qu'il le passe. Dans une vraie course, on l'entend et on le devine du coin de l'oeil. Deux
// indices, l'un pour l'oreille, l'autre pour l'oeil, et tous deux du cote ou il arrive :
// - SES APPUIS : des pas synthetises, a sa cadence, places a gauche ou a droite, plus forts a mesure qu'il approche ;
// - LE COIN DE L'OEIL : une lueur discrete sur le bord de l'ecran, de ce cote-la.
// C'est le repere de celui qui mene : devant lui la piste est vide, et c'est par la qu'il sait qu'on revient.
// Un coureur deja passe (plus de 2,5 m devant) se voit : il ne compte plus. Rien hors de la course.
import * as THREE from 'three';
import { zSol } from '../salle-3d';
import { LANE_W } from './reglages';
import { capIci, ici, milieu, salleActive } from './repere';
import { monde, toile } from './scene';

let bords: { g: HTMLDivElement; d: HTMLDivElement } | null = null;
const niveau = { g: 0, d: 0 };
const prochain = { g: 0, d: 0 };

function poserLesBords() {
  if (bords || !toile || !toile.parentElement) return bords;
  const bord = (cote: 'left' | 'right') => {
    const e = document.createElement('div');
    e.style.cssText = `position:fixed;top:0;bottom:0;${cote}:0;width:16vw;pointer-events:none;z-index:0;opacity:0;`
      + `background:linear-gradient(to ${cote === 'left' ? 'right' : 'left'},rgba(255,236,210,.42),rgba(255,236,210,0))`;
    toile.parentElement!.insertBefore(e, toile.nextSibling);
    return e;
  };
  bords = { g: bord('left'), d: bord('right') };
  return bords;
}

/** La pression d'un cote : le plus proche de ceux qu'on ne voit pas, pondere par l'ecart de couloir et sa vitesse. */
export function pressions(G: any) {
  const pl = G.player, p = { g: 0, d: 0, vg: 0, vd: 0, lg: 0, ld: 0 };
  for (const r of G.runners || []) {
    if (!r || r === pl || !r.look || r.retour) continue;
    const ecart = (r.d || 0) - (pl.d || 0);                  // > 0 : devant le joueur
    if (ecart > 2.5 || ecart < -4) continue;
    let f = ecart <= 0 ? 1 + ecart / 4 : ecart < 1.5 ? 1 : (2.5 - ecart);
    const couloirs = Math.abs((r.lane | 0) - (pl.lane | 0));
    f *= couloirs <= 1 ? 1 : couloirs === 2 ? 0.6 : 0.35;
    if ((r.v || 0) < (pl.v || 0)) f *= 0.6;                  // qui revient compte plus que qui recule
    const cote = (r.lane | 0) < (pl.lane | 0) ? 'g' : 'd';
    // la lueur s'eteint quand il entre dans l'image (couloir voisin : un metre derriere le joueur ; plus loin de cote, plus tard) :
    // au-dela, elle delavait le coureur qu'elle annoncait
    const cache = Math.min(1, Math.max(0, couloirs * LANE_W - 2.2 - ecart));
    const l = cote === 'g' ? 'lg' : 'ld'; p[l] = Math.max(p[l], f * cache);
    if (f > p[cote]) { p[cote] = f; p[cote === 'g' ? 'vg' : 'vd'] = r.v || 0; }
  }
  return p;
}

// SA LIGNE, AU SOL (l'auteur, 13/12 : voir les concurrents a gauche et a droite). L'oeil est deux metres et demi
// derriere le coureur, qui n'est pas dessine : un adversaire a sa hauteur se voit donc DEVANT, et rien ne disait qui
// menait vraiment. Une fine ligne jaune traverse la piste a sa hauteur, comme dans les retransmissions : au-dela, on
// est devant lui ; en deca, derriere. Un trait par couloir, a la meme distance de course : juste en virage aussi.
const COULOIRS_MAX = 10;
let ligne: THREE.InstancedMesh | null = null;
const _l = new THREE.Matrix4(), _r = new THREE.Matrix4();
export function poserSaLigne(G: any, T: any, pov: boolean) {
  const pl = G.player, d = pov ? pl.d || 0 : 0;
  const force = pov && G.state === 'race' ? Math.min(1, Math.max(0, (d - 4) / 4)) * Math.min(1, Math.max(0, (T.total - d) / 2)) : 0;
  if (force <= 0) { if (ligne) ligne.visible = false; return; }
  if (!ligne) {
    ligne = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      color: 0xffd633, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }), COULOIRS_MAX);
    ligne.frustumCulled = false;
  }
  if (ligne.parent !== monde) monde.add(ligne);
  ligne.visible = true;
  (ligne.material as THREE.MeshBasicMaterial).opacity = 0.75 * force;
  const n = Math.min(COULOIRS_MAX, T.lanes || 8), large = (T.salle && T.salle.couloir) || LANE_W;
  for (let k = 0; k < n; k++) {
    const p = ici(T.posDemi(d, k, milieu(T, k)));
    _l.makeTranslation(p[0], p[1], (salleActive ? zSol(p[0], p[1]) : 0) + 0.025);
    _l.multiply(_r.makeRotationZ(capIci(T.heading(d, k)))).multiply(_r.makeScale(0.07, large, 1));
    ligne.setMatrixAt(k, _l);
  }
  ligne.count = n; ligne.instanceMatrix.needsUpdate = true;
}

function audio() {
  const A = (globalThis as any).SprinterApp?.Audio_;
  return A && A.ok && A.on && A.ctx && A.sortie ? A : null;
}

/** Un appui : un claquement sourd sur le tartan, place a gauche ou a droite. */
function appui(A: any, t: number, pan: number, force: number) {
  const ctx: AudioContext = A.ctx;
  const b = ctx.createBuffer(1, (0.06 * ctx.sampleRate) | 0, ctx.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.012));
  const s = ctx.createBufferSource(); s.buffer = b;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700 + Math.random() * 250; f.Q.value = 0.9;
  const g = ctx.createGain(); g.gain.value = 0.32 * force;
  const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  if (p) { p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(A.sortie); } else s.connect(f).connect(g).connect(A.sortie);
  s.start(t);
}

export function indicesPOV(G: any, pov: boolean, dt: number) {
  const enCourse = pov && G && G.player && G.state === 'race';
  const p = enCourse ? pressions(G) : { g: 0, d: 0, vg: 0, vd: 0, lg: 0, ld: 0 };
  const k = 1 - Math.exp(-(dt || 0.016) * 8);
  niveau.g += (p.lg - niveau.g) * k; niveau.d += (p.ld - niveau.d) * k;
  const b = enCourse || niveau.g > 0.01 || niveau.d > 0.01 ? poserLesBords() : bords;
  if (b) { b.g.style.opacity = (niveau.g * 0.9).toFixed(3); b.d.style.opacity = (niveau.d * 0.9).toFixed(3); }
  const A = enCourse ? audio() : null;
  if (!A) { prochain.g = prochain.d = 0; return; }
  const now = A.ctx.currentTime;
  for (const cote of ['g', 'd'] as const) {
    const f = cote === 'g' ? p.g : p.d;
    if (f < 0.15) { prochain[cote] = 0; continue; }
    // sa cadence : ~2,1 m par appui (deux par foulee), entre 3 et 5 appuis par seconde
    const v = cote === 'g' ? p.vg : p.vd, periode = 1 / Math.max(3, Math.min(5, v / 2.1));
    if (prochain[cote] < now) prochain[cote] = now + 0.01;
    while (prochain[cote] < now + 0.08) { appui(A, prochain[cote], cote === 'g' ? -0.75 : 0.75, f); prochain[cote] += periode; }
  }
}
