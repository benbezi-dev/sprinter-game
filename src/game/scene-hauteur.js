// Ce module reste derrière HAUTEUR_OUVERTE, comme le concours.
import { SprinterApp as A, SprinterCore as Core } from './engine';
import { cameraPour } from './cadrage';
import { BARRE_X, BARRE_Y, CAP_FINAL, REPERES, bassinRelatif, chemin } from './hauteur-course.js';
import { ANGLE_JUSTE, VITESSE_JUSTE, AVANCE_PIED, DISTANCE_ENVOL, instantsJustes, vol } from './hauteur-jeu.js';
import { TAPIS } from './hauteur.js';
import { dessinerSol, dessinerPiece, piecesDebout, postureDe } from './hauteur-rendu.js';
import { creerVue, PROFIL } from './sauts-vue.js';
import { boucleSaut, dessinerSauteur } from './scene-sauts.js';

export function creerSceneHauteur(reduit) {
  const laneW = Core.C.LANE_W;
  const dir = [Math.cos(CAP_FINAL), Math.sin(CAP_FINAL)];
  const sautoir = { ...REPERES, x: BARRE_X, y: BARRE_Y, laneW, dir, alpha: -CAP_FINAL };
  const vue = creerVue({ rot: PROFIL + 25 * Math.PI / 180, pivotLocal: [BARRE_X, BARRE_Y],
    pivotMonde: [55, -10], laneW });
  const j = { look: Object.values(Core.ZEZE)[2], maxSpeed: VITESSE_JUSTE, fallAnim: 0, celebrate: 0 };
  const api = vue.api({ ...A, G: { player: j } });
  // Trois derniers mètres rectilignes après la courbe en J.
  const s = REPERES.L1 + REPERES.L2 + 3;
  const appui = chemin(s);
  const pointe = [appui.x + AVANCE_PIED * dir[0], appui.y + AVANCE_PIED * dir[1]];
  const V = vol(VITESSE_JUSTE, ANGLE_JUSTE, BARRE_X - pointe[0]);
  const juste = instantsJustes(V);
  const envol = { V, tCambre: juste.cambre, tJambes: juste.jambes };
  const e = { sautoir, hauteur: 2.25, barre: {}, vol: envol, pieces: [] };
  const fin = V.sommetT + Math.sqrt(2 * (V.sommet - TAPIS.hauteur - 0.28) / V.g);
  const appel = 0.13;

  return boucleSaut(reduit, appel + V.sommetT, appel + fin, (ctx, th, m, cx, cy, w, h, t) => {
    const age = Math.max(0, t - appel - fin);
    let { x, y, cap } = chemin(s + Math.min(t, 0) * VITESSE_JUSTE);
    e.impact = null;
    j.v = VITESSE_JUSTE;
    j.stride = t * 13;
    if (t < 0) {
      e.phase = 'elan';
      e.t = 1;
    } else if (t < appel) {
      e.phase = 'appel';
      const u = t / appel;
      e.appel = { u, charge: 0, pointe };
      x += dir[0] * u * (AVANCE_PIED + DISTANCE_ENVOL);
      y += dir[1] * u * (AVANCE_PIED + DISTANCE_ENVOL);
    } else {
      e.phase = age ? 'reception' : 'vol';
      const a = envol.t = Math.min(t - appel, fin);
      const d = DISTANCE_ENVOL + V.vh * a;
      x = pointe[0] + dir[0] * d + bassinRelatif(envol, a);
      y = pointe[1] + dir[1] * d;
      cap += (-Math.PI - CAP_FINAL) * Math.min(1, a / 0.32);
      if (age) {
        e.impact = { x: x + 0.3, y, t: age };
        e.reception = { t: age, phi0: V.rotation(fin) };
        e.resultat = { franchi: true };
        j.v = 0;
      }
    }
    j.d = x;
    j.demi = y - laneW / 2;
    j.sansOmbre = t >= appel;
    j.posture = postureDe(e, j, Core.C.MODEL_H / j.look.h);
    [A.G.camX, A.G.camY] = cameraPour(A, vue.monde(BARRE_X, BARRE_Y), [cx, cy + h * 0.23]);
    A.drawWorld(ctx, th);
    dessinerSol(ctx, api, e, th);
    const pieces = piecesDebout(e, api, e.pieces);
    pieces.push({ sorte: 'athlete', profondeur: api.depthOf(x, y) });
    pieces.sort((a, b) => b.profondeur - a.profondeur);
    for (const pc of pieces) {
      if (pc.sorte === 'athlete') dessinerSauteur(ctx, j, th, api.ground(x, y), m, cap + vue.rot, !j.sansOmbre);
      else if (pc.sorte !== 'angle') dessinerPiece(ctx, api, e, pc, th, A);
    }
  });
}
