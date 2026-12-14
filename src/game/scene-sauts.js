// Démonstration du menu. Les trajectoires, les postures et le sautoir sont
// ceux du concours. Le sauteur de démonstration ne touche ni au joueur, ni
// aux commandes, au chrono ou aux résultats.
import { SprinterApp as A, SprinterCore as Core } from './engine';
import { cameraPour } from './cadrage';
import { LIGNE, FOSSE_X, avanceDuPivot } from './longueur-course.js';
import { AVANCE_PIED, ANGLE_VISE, DISTANCE_ENVOL, RAMENE_VISE, RECEPTION, vol, hauteurA } from './longueur-jeu.js';
import { ANGLES_VISES, BONDS_JEU, GARDE_POSE, bond, hauteurBond } from './triple-jeu.js';
import { plancheDe } from './triple.js';
import { RAMENE } from './sauts-ramene.js';
import { dessinerSol, dessinerPiece, piecesDebout, postureDe, prechargerSable } from './longueur-rendu.js';

const APPUI = 0.105;
const VITESSE = 10.6;
const lisse = x => { const u = Math.max(0, Math.min(1, x)); return u * u * (3 - 2 * u); };

// Un seul envol en longueur. Au triple, le cloche-pied et la foulée
// se posent sur la piste, la dernière impulsion change de jambe.
function trajectoire(triple, ligne) {
  let vitesse = VITESSE, pointe = ligne - 0.04, temps = 0;
  const vols = [];
  for (const [i, angle] of (triple ? ANGLES_VISES : [ANGLE_VISE]).entries()) {
    const pose = triple && i < 2;
    const b = pose ? bond(i, vitesse, angle) : vol(vitesse, angle);
    const x = pointe + (pose ? BONDS_JEU[i].envol : DISTANCE_ENVOL);
    const debut = temps + APPUI;
    temps = debut + b.duree;
    vols.push({ debut, fin: temps, pointe, x, vx: b.vx, duree: b.duree, pose, bond: i,
      hauteur: t => pose ? hauteurBond(b, t) : hauteurA(b, t),
      tRamene: pose ? null : b.duree - RAMENE_VISE });
    if (pose) {
      pointe += b.longueur;
      vitesse = b.vApres * GARDE_POSE.actif;
    }
  }
  return vols;
}

export function creerSceneSauts(epreuve, reduit) {
  const triple = epreuve === 'triple';
  const ligne = triple ? FOSSE_X - plancheDe(0) : LIGNE;
  const vols = trajectoire(triple, ligne);
  const dernier = vols[vols.length - 1];
  const contact = dernier.x + dernier.vx * dernier.duree;
  const talonX = contact + RECEPTION.parfait;
  const j = { look: Object.values(Core.ZEZE)[2], maxSpeed: VITESSE, fallAnim: 0, celebrate: 0 };
  const ech = Core.C.MODEL_H / j.look.h;
  const e = { ligne, fosseX: FOSSE_X, depart: ligne - 40, pieces: [] };
  prechargerSable(A.theme());
  const depart = vols[0].pointe - AVANCE_PIED;
  // La posture de fin du vol reste disponible même si une image saute le contact.
  const poseFinale = postureDe({ phase: 'vol', jambeAppel: triple ? 1 : 0,
    vol: { ...dernier, t: dernier.duree } }, j, ech);

  function animer(t) {
    const v = vols.find(v => t <= v.fin) || dernier;
    const age = t - dernier.fin;
    e.jambeAppel = v.bond === 2 ? 1 : 0;
    e.empreinte = null;
    j.v = j.maxSpeed;
    j.stride = t * 14;
    if (t < 0) {
      e.phase = 'elan';
      e.t = 1;
      j.d = depart + t * j.v;
    } else if (t < v.debut) {
      e.phase = 'appel';
      const u = 1 - (v.debut - t) / APPUI;
      const pose = v.bond ? BONDS_JEU[v.bond - 1].pose : AVANCE_PIED;
      e.t = u * APPUI;
      e.appel = { orteil: v.pointe, u, charge: 0 };
      j.d = (v.pointe - pose) * (1 - u) + v.x * u;
    } else if (age <= 0) {
      e.phase = 'vol';
      v.t = t - v.debut;
      e.vol = v;
      j.d = v.x + v.t * v.vx;
    } else {
      e.phase = 'reception';
      e.reception = { t: age, variante: 'avant', talonX, depart: poseFinale, hz0: (dernier.hauteur(dernier.duree) - 0.08) * ech };
      e.empreinte = { x: talonX, y: e.pisteY, variante: 'avant', age };
      j.v = 0;
      j.d = contact + RAMENE.reception.glisse.avant * lisse(age / RAMENE.sequence.absorbe) + avanceDuPivot(age);
    }
    j.posture = postureDe(e, j, ech);
  }

  return boucleSaut(reduit, dernier.debut + dernier.duree * 0.54, dernier.fin,
    (ctx, th, m, cx, cy, w, h, temps) => {
      e.pisteY = A.G.track.lanes * A.C.LANE_W + 3.4;
      animer(temps);
      A.G.ecartTribune = 7;

      // Laisser de l'air devant le sauteur et arrêter le travelling à la réception.
      const u = lisse((j.d - ligne + 6) / (contact - ligne + 6));
      const cible = [cx + w * (0.18 - 0.26 * u), cy + h * (0.30 - 0.10 * u)];
      [A.G.camX, A.G.camY] = cameraPour(A, [Math.min(j.d, contact), e.pisteY], cible);
      A.drawWorld(ctx, th);
      dessinerSol(ctx, A, e, th);
      for (const pc of piecesDebout(e, A, e.pieces)) {
        if (pc.sorte === 'panneau' || pc.sorte === 'officiel' || pc.sorte === 'cameraman')
          dessinerPiece(ctx, A, e, pc, th, A);
      }
      dessinerSauteur(ctx, j, th, A.ground(j.d, e.pisteY), m);
      if (e.empreinte && e.empreinte.age < 0.7) {
        dessinerPiece(ctx, A, e, { sorte: 'gerbe', g: { x: talonX, y: e.pisteY, t: e.empreinte.age, force: 1 } }, th, A);
      }
    });
}

export function dessinerSauteur(ctx, j, th, [x, y], m, cap = 0, ombre = true) {
  const k = m * j.look.h / Core.C.MODEL_H;
  if (ombre) globalThis.RenduPremium?.ombre(ctx, x, y, m, k / m, j.stride, th.projecteurs, th);
  const corps = A.personCapsules(j, cap, 0, false, false, A.niveauDetail(k));
  A.drawFacetFigure(ctx, corps, x, y, k);
}

// Le sautoir est rectiligne, même si on arrive d'un 200 ou d'un 400 m.
// La boucle du menu prête sa caméra pour la durée du dessin uniquement.
export function boucleSaut(reduit, sommet, fin, dessiner) {
  const piste = new Core.Track(Core.RACES['100']);
  let temps = -0.36, fondu = null;
  return (ctx, zone, dt) => {
    const { G } = A;
    const { camX, camY, zoomMode, ecartTribune, track } = G;
    if (reduit) temps = sommet;
    else temps += dt * (temps > fin + 0.42 ? 1 : 0.52);
    ctx.save();
    try {
      G.track = piste;
      const h = Math.max(64, zone.b - zone.h), w = zone.d - zone.g;
      const m = Math.min(h / 4.1, w / 8, A.ui() * 62);
      G.zoomMode = m / A.scaleM() * (zoomMode || 1);
      dessiner(ctx, A.theme(), m, (zone.g + zone.d) / 2, (zone.h + zone.b) / 2, w, h, temps);

      // Fondu de la dernière image vers le prochain élan. Une seule copie
      // par saut, à la résolution de l'écran en pixels CSS.
      if (temps >= fin + 1.7) {
        fondu = document.createElement('canvas');
        fondu.width = G.VW;
        fondu.height = G.VH;
        fondu.getContext('2d')?.drawImage(ctx.canvas, 0, 0, G.VW, G.VH);
        temps = -0.85;
      } else if (fondu) {
        ctx.globalAlpha = 1 - lisse((temps + 0.85) / 0.24);
        ctx.drawImage(fondu, 0, 0, G.VW, G.VH);
        if (!ctx.globalAlpha) fondu = null;
      }
    } finally {
      Object.assign(G, { camX, camY, zoomMode, ecartTribune, track });
      ctx.restore();
    }
  };
}
